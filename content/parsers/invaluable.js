/* Estate Scout - Invaluable.com Parser
 *
 * Listing pages: .search-lot with .cat-lot-info-container, .lot-estimate, .amount
 * Detail pages: h1.main-lot-title, .bid-status (estimate + current bid), .auction-detail-section
 */

const InvaluableParser = {
  name: 'Invaluable',
  hostname: 'invaluable.com',

  matches(url) {
    try {
      return new URL(url).hostname.replace('www.', '') === this.hostname;
    } catch (e) { return false; }
  },

  getPageType() {
    const path = window.location.pathname;
    if (path.includes('/auction-lot/')) return 'detail';
    if (document.querySelectorAll('.search-lot').length > 0) return 'listing';
    if (path.includes('/catalog/') || path.includes('/fine-art/') || path.includes('/auctions')) return 'listing';
    return 'unknown';
  },

  extractItems() {
    const items = [];
    const lots = document.querySelectorAll('.search-lot');

    lots.forEach((el, index) => {
      try {
        // Name + link from the title anchor
        const nameEl = el.querySelector('.item-title, a[href*="/auction-lot/"]');
        const name = nameEl?.textContent?.trim() || el.querySelector('img')?.alt || '';
        const url = nameEl?.href || el.querySelector('a[href*="/auction-lot/"]')?.href || '';

        // ID from URL
        const idMatch = url.match(/auction-lot\/.*?-(\w+)$/);
        const itemId = idMatch ? idMatch[1] : `inv-${index}`;

        // Image
        const imgEl = el.querySelector('img.eg-rec-img, .cat-lot-img-container img');
        const imgSrc = imgEl?.src || '';

        // Estimate
        const estEl = el.querySelector('.lot-estimate');
        const estText = estEl?.textContent?.trim() || '';
        const estParsed = this._parseEstimate(estText);

        // Current bid
        const bidEl = el.querySelector('.amount');
        const currentBid = bidEl ? this._parsePrice(bidEl.textContent) : 0;

        // Bid count
        const bidCountEl = el.querySelector('.num-bids');
        const bidCount = bidCountEl?.textContent?.trim() || '';

        // Auction house
        const houseEl = el.querySelector('.short-house-name');
        const auctionHouse = houseEl?.textContent?.trim()?.replace(/^by\s+/i, '') || '';

        if (name && !name.includes('badge')) {
          items.push({
            id: itemId,
            name,
            description: '',
            currentBid,
            bidLabel: currentBid > 0 ? 'Current Bid' : 'No Bids',
            condition: '',
            dimensions: '',
            estimate: estText,
            estimateLow: estParsed.low,
            estimateHigh: estParsed.high,
            images: imgSrc ? [imgSrc] : [],
            url,
            lot: '',
            timeLeft: '',
            auctionHouse,
            bidCount,
            source: 'invaluable',
            _element: el
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing Invaluable item', e);
      }
    });

    return items;
  },

  extractSingleItem() {
    const h1 = document.querySelector('h1');
    if (!h1) return null;

    try {
      let name = h1.textContent.trim();
      // Remove "Lot X:" prefix
      name = name.replace(/^Lot\s+\d+:\s*/i, '');

      // Estimate from .bid-status
      const bidStatus = document.querySelector('.bid-status');
      const estText = bidStatus?.querySelector('p')?.textContent?.trim() || '';
      const estParsed = this._parseEstimate(estText);

      // Current bid from .text-large
      const bidEl = bidStatus?.querySelector('.text-large');
      const currentBid = bidEl ? this._parsePrice(bidEl.textContent) : 0;

      // Bid count
      const bidCountEl = document.querySelector('.bid-count');
      const bidCount = bidCountEl?.textContent?.trim() || '';

      // Lot title (may have more detail than h1)
      const lotTitle = document.querySelector('.lot-title');
      const description = lotTitle ? lotTitle.textContent.trim() : '';

      // Images
      const imgs = [...document.querySelectorAll('img[src*="invaluable.com"]')]
        .map(i => i.src)
        .filter(s => s.includes('housePhotos') || s.includes('lot'))
        .slice(0, 10);

      const idMatch = window.location.pathname.match(/-(\w+)$/);
      const itemId = idMatch ? idMatch[1] : 'inv-detail';

      return {
        id: itemId,
        name,
        description,
        currentBid,
        bidLabel: currentBid > 0 ? 'Current Bid' : 'Starting Bid',
        condition: '',
        dimensions: '',
        estimate: estText,
        estimateLow: estParsed.low,
        estimateHigh: estParsed.high,
        images: imgs,
        url: window.location.href,
        lot: '',
        bidCount,
        source: 'invaluable'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting Invaluable detail', e);
      return null;
    }
  },

  _parseEstimate(text) {
    if (!text) return { low: 0, high: 0 };
    const matches = text.match(/[\d,]+/g);
    if (!matches || matches.length < 2) return { low: 0, high: 0 };
    return {
      low: parseFloat(matches[0].replace(/,/g, '')) || 0,
      high: parseFloat(matches[1].replace(/,/g, '')) || 0
    };
  },

  _parsePrice(text) {
    if (!text) return 0;
    const cleaned = text.replace(/[^0-9.]/g, '');
    return parseFloat(cleaned) || 0;
  }
};

if (typeof window !== 'undefined') {
  window.InvaluableParser = InvaluableParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(InvaluableParser);
}
