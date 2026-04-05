/* Estate Scout - LiveAuctioneers Parser
 *
 * Site-specific parser for liveauctioneers.com
 * Built from actual DOM inspection (April 2026).
 *
 * Listing pages: .hui-item-card (article) with data-card-key={id}
 * Detail pages: h1 title, hui-text-h1 for current bid, description section
 */

const LiveAuctioneersParser = {
  name: 'LiveAuctioneers',
  hostname: 'liveauctioneers.com',

  matches(url) {
    try {
      const hostname = new URL(url).hostname.replace('www.', '');
      return hostname === this.hostname;
    } catch (e) {
      return false;
    }
  },

  getPageType() {
    const path = window.location.pathname;
    if (path.includes('/item/')) return 'detail';
    // Category, search, catalog pages all show card grids
    if (document.querySelectorAll('.hui-item-card').length > 0) return 'listing';
    return 'unknown';
  },

  /**
   * Extract all items from a listing/category/search page.
   * Each item card is an article.hui-item-card with data-card-key={id}
   */
  extractItems() {
    const items = [];
    const cards = document.querySelectorAll('.hui-item-card[data-card-key]');

    cards.forEach((card, index) => {
      try {
        const itemId = card.dataset.cardKey || `la-${index}`;

        // Title: find the longest meaningful text span that links to /item/
        const titleLink = card.querySelector('a[href*="/item/"]');
        let name = '';
        if (titleLink) {
          // The title is usually in a span inside the link area, or sibling
          const spans = [...card.querySelectorAll('span.hui-text-body-secondary')];
          const titleSpan = spans.find(s => {
            const t = s.textContent.trim();
            return t.length > 15 && !t.startsWith('Est.') && !t.includes('Ends in') &&
                   !t.includes('days Left') && !t.includes('hours') && !t.includes('(');
          });
          name = titleSpan ? titleSpan.textContent.trim() : titleLink.textContent.trim();
        }

        // URL
        const url = titleLink ? titleLink.href : '';

        // Estimate
        const estSpan = [...card.querySelectorAll('span')].find(s => s.textContent.trim().startsWith('Est.'));
        const estimate = estSpan ? estSpan.textContent.trim() : '';
        const estParsed = this._parseEstimate(estimate);

        // Current bid (price shown on card, after the estimate)
        const priceContainer = card.querySelector('.RegisterLinkOrPrice__CatalogCTAContainer-sc-a3c87790-4') ||
                               card.querySelector('[class*="RegisterLinkOrPrice"]');
        let currentBid = 0;
        if (priceContainer) {
          const priceText = priceContainer.textContent.trim();
          // Price appears after the estimate text, extract just the dollar amount at the end
          const priceMatch = priceText.match(/\$[\d,]+(?:\.\d+)?$/);
          if (priceMatch) {
            currentBid = this._parsePrice(priceMatch[0]);
          }
        }

        // Image
        const imgEl = card.querySelector('img[src*="liveauctioneers"]');
        const imgSrc = imgEl ? imgEl.src : '';

        // Time left
        const timeEl = card.querySelector('[data-testid="date-span"], [data-testid="timedPlusMyItemsCardInfo"]');
        const timeLeft = timeEl ? timeEl.textContent.trim() : '';

        // Auction house
        const auctionLink = card.querySelector('a[href*="/auctioneer/"]');
        const auctionHouse = auctionLink ? auctionLink.textContent.trim() : '';

        if (name) {
          items.push({
            id: itemId,
            name,
            description: '',
            currentBid,
            bidLabel: currentBid > 0 ? 'Current Bid' : 'No Bids',
            condition: '',
            dimensions: '',
            estimate,
            estimateLow: estParsed.low,
            estimateHigh: estParsed.high,
            images: imgSrc ? [imgSrc] : [],
            url,
            lot: '',
            timeLeft,
            auctionHouse,
            source: 'liveauctioneers',
            _element: card
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing LiveAuctioneers item', e);
      }
    });

    return items;
  },

  /**
   * Extract single item from a detail page.
   */
  extractSingleItem() {
    const h1 = document.querySelector('h1');
    if (!h1) return null;

    try {
      const name = h1.textContent.trim();

      // Current bid: largest price displayed (hui-text-h1 class)
      const bidEl = document.querySelector('.hui-text-h1.text-text-primary');
      const currentBid = bidEl ? this._parsePrice(bidEl.textContent) : 0;

      // Estimate
      const estEl = [...document.querySelectorAll('span, div')].find(s =>
        s.textContent.trim().startsWith('Estimate $') && s.textContent.length < 60 && s.children.length === 0
      );
      const estimate = estEl ? estEl.textContent.trim().replace('Estimate ', '') : '';
      const estParsed = this._parseEstimate(estimate);

      // Description - find the main description text block
      const descEls = [...document.querySelectorAll('p, div')].filter(e => {
        const t = e.textContent.trim();
        return t.length > 50 && t.length < 5000 && e.children.length < 5 &&
               !t.includes('cookie') && !t.includes('privacy');
      });
      const description = descEls.length > 0 ? descEls[0].textContent.trim() : '';

      // Condition
      const condHeader = [...document.querySelectorAll('h5, span, div')].find(e =>
        e.textContent.trim() === 'Condition'
      );
      let condition = '';
      if (condHeader) {
        const next = condHeader.closest('[class]')?.nextElementSibling;
        condition = next ? next.textContent.trim().substring(0, 500) : '';
      }

      // Lot number
      const lotEl = [...document.querySelectorAll('span, div')].find(e =>
        e.textContent.includes('Lot:') && e.textContent.length < 30
      );
      const lot = lotEl ? lotEl.textContent.trim() : '';

      // Images
      const imgs = [...document.querySelectorAll('img[src*="liveauctioneers.com"]')]
        .map(i => i.src)
        .filter(s => !s.includes('logo') && !s.includes('svg'))
        .slice(0, 10);

      const urlMatch = window.location.pathname.match(/\/item\/(\d+)/);
      const itemId = urlMatch ? urlMatch[1] : 'la-detail';

      return {
        id: itemId,
        name,
        description,
        currentBid,
        bidLabel: currentBid > 0 ? 'Current Bid' : 'Starting Bid',
        condition,
        dimensions: '',
        estimate,
        estimateLow: estParsed.low,
        estimateHigh: estParsed.high,
        images: imgs,
        url: window.location.href,
        lot,
        source: 'liveauctioneers'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting LiveAuctioneers detail', e);
      return null;
    }
  },

  /**
   * Parse estimate string like "Est. $14,000-$42,000" or "$8,000-$12,000"
   */
  _parseEstimate(text) {
    if (!text) return { low: 0, high: 0 };
    const matches = text.match(/\$([\d,]+)/g);
    if (!matches || matches.length < 2) return { low: 0, high: 0 };
    return {
      low: this._parsePrice(matches[0]),
      high: this._parsePrice(matches[1])
    };
  },

  _parsePrice(text) {
    if (!text) return 0;
    const cleaned = text.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
};

// ─── Parser Registry (create if not exists) ───
if (typeof window !== 'undefined') {
  window.LiveAuctioneersParser = LiveAuctioneersParser;

  // Create registry if it doesn't exist yet (when loaded without auctionninja.js)
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(LiveAuctioneersParser);
}
