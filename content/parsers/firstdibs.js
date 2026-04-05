/* Estate Scout - 1stDibs.com Parser
 *
 * Fixed-price luxury marketplace for furniture, art, jewelry, fashion.
 * Listing pages: a[data-pk] tiles with data-tn="item-tile-title-anchor-*"
 *   [data-tn="price"] for price, h2 inside anchor for title
 * Detail pages: id-f_* URLs (path pattern)
 */

const FirstDibsParser = {
  name: '1stDibs',
  hostname: '1stdibs.com',

  matches(url) {
    try {
      return new URL(url).hostname.replace('www.', '') === this.hostname;
    } catch (e) { return false; }
  },

  getPageType() {
    const path = window.location.pathname;
    if (path.match(/\/id-f_\d+/)) return 'detail';
    // Any page with product tiles
    if (document.querySelectorAll('a[data-pk]').length > 0) return 'listing';
    if (path.includes('/search/') || path.includes('/art/') || path.includes('/furniture/')) return 'listing';
    return 'unknown';
  },

  extractItems() {
    const items = [];
    const tiles = document.querySelectorAll('a[data-pk]');
    const seen = new Set();

    tiles.forEach((anchor, index) => {
      try {
        const pk = anchor.dataset.pk || '';
        if (!pk || seen.has(pk)) return;
        seen.add(pk);

        // Title from h2 inside the anchor
        const h2 = anchor.querySelector('h2');
        const name = h2?.textContent?.trim() || '';

        // URL
        const url = anchor.href ? (anchor.href.startsWith('/') ? `https://www.1stdibs.com${anchor.href}` : anchor.href) : '';

        // Find the parent tile container
        const tile = anchor.closest('[class]')?.parentElement?.parentElement || anchor.parentElement;

        // Price - look for data-tn="price" in the tile
        const priceEl = tile?.querySelector('[data-tn="price"]');
        const priceText = priceEl?.textContent?.trim() || '';
        const currentBid = this._parsePrice(priceText);

        // Sale price
        const saleEl = tile?.querySelector('[data-tn="price-sale"]');
        const saleText = saleEl?.textContent?.trim() || '';

        // Discount
        const discountEl = tile?.querySelector('[data-tn="discount-amount"]');
        const discount = discountEl?.textContent?.trim() || '';

        // Image - from nearby img
        const imgEl = tile?.querySelector('img') || anchor.closest('[class*="dc-"]')?.parentElement?.querySelector('img');
        const imgSrc = imgEl?.src || '';

        // Dealer
        const dealerEl = tile?.querySelector('[data-tn*="dealer"]');
        const dealer = dealerEl?.textContent?.trim() || '';

        if (name) {
          items.push({
            id: pk,
            name,
            description: saleText ? `Sale: ${saleText}` : '',
            currentBid: currentBid, // Fixed price, not bid
            bidLabel: discount ? `${discount}` : 'Buy Now',
            condition: '',
            dimensions: '',
            images: imgSrc ? [imgSrc] : [],
            url,
            lot: '',
            timeLeft: 'Available',
            dealer,
            source: '1stdibs',
            _element: tile
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing 1stDibs item', e);
      }
    });

    return items;
  },

  extractSingleItem() {
    const h1 = document.querySelector('h1');
    if (!h1) return null;

    try {
      const name = h1.textContent.trim();

      // Price
      const priceEl = document.querySelector('[data-tn="pdp-price"], [data-tn="price"]');
      const currentBid = priceEl ? this._parsePrice(priceEl.textContent) : 0;

      // Description
      const descEl = document.querySelector('[data-tn*="description"], [class*="description"]');
      const description = descEl?.textContent?.trim()?.substring(0, 2000) || '';

      // Dimensions
      const dimEl = document.querySelector('[data-tn*="dimension"]');
      const dimensions = dimEl?.textContent?.trim() || '';

      // Condition
      const condEl = document.querySelector('[data-tn*="condition"]');
      const condition = condEl?.textContent?.trim() || '';

      // Dealer
      const dealerEl = document.querySelector('[data-tn*="dealer-name"]');
      const dealer = dealerEl?.textContent?.trim() || '';

      // Images
      const imgs = [...document.querySelectorAll('img[src*="1stdibs"]')]
        .map(i => i.src)
        .filter(s => s.includes('archiveItem') || s.includes('product'))
        .slice(0, 10);

      const idMatch = window.location.pathname.match(/id-(f_\d+)/);
      const itemId = idMatch ? idMatch[1] : '1d-detail';

      return {
        id: itemId,
        name,
        description,
        currentBid,
        bidLabel: 'Buy Now',
        condition,
        dimensions,
        images: imgs,
        url: window.location.href,
        lot: '',
        dealer,
        source: '1stdibs'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting 1stDibs detail', e);
      return null;
    }
  },

  _parsePrice(text) {
    if (!text) return 0;
    // Handle "$13,161 / item" or "$712Sale Price|20% Off"
    const match = text.match(/\$([\d,]+)/);
    if (match) return parseFloat(match[1].replace(/,/g, '')) || 0;
    return 0;
  }
};

if (typeof window !== 'undefined') {
  window.FirstDibsParser = FirstDibsParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(FirstDibsParser);
}
