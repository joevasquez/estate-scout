/* Estate Scout - Catawiki.com Parser
 *
 * Listing pages: article.c-lot-card__container with BEM classes
 *   .c-lot-card__title, .c-lot-card__price, .c-lot-card__status-text
 *   timer: [data-testid="timer-lot-count-down"]
 *   link: a.c-lot-card with href /en/l/{id}-...
 *
 * Detail pages: /en/l/{id} URLs (SPA rendered)
 */

const CatawikiParser = {
  name: 'Catawiki',
  hostname: 'catawiki.com',

  matches(url) {
    try {
      return new URL(url).hostname.replace('www.', '') === this.hostname;
    } catch (e) { return false; }
  },

  getPageType() {
    const path = window.location.pathname;
    // Detail page: /en/l/{id}-slug
    if (path.match(/\/en\/l\/\d+/)) return 'detail';
    // Listing/category pages
    if (document.querySelectorAll('.c-lot-card__container').length > 0) return 'listing';
    if (path.includes('/c/') || path.includes('/buyer/')) return 'listing';
    return 'unknown';
  },

  extractItems() {
    const items = [];
    const cards = document.querySelectorAll('.c-lot-card__container');

    cards.forEach((card, index) => {
      try {
        const link = card.querySelector('a.c-lot-card');
        const href = link?.href || '';
        const idMatch = href.match(/\/l\/(\d+)/);
        const itemId = idMatch ? idMatch[1] : `cw-${index}`;

        const titleEl = card.querySelector('.c-lot-card__title');
        const name = titleEl?.textContent?.trim() || '';

        const statusEl = card.querySelector('.c-lot-card__status-text');
        const bidLabel = statusEl?.textContent?.trim() || '';

        const priceEl = card.querySelector('.c-lot-card__price');
        const priceText = priceEl?.textContent?.trim() || '';
        const currentBid = this._parsePrice(priceText);

        const timerEl = card.querySelector('[data-testid="timer-lot-count-down"]');
        const timeLeft = timerEl?.textContent?.trim() || '';

        const imgEl = card.querySelector('.c-lot-card__image-element');
        const imgSrc = imgEl?.src || '';

        if (name) {
          items.push({
            id: itemId,
            name,
            description: '',
            currentBid,
            bidLabel,
            condition: '',
            dimensions: '',
            images: imgSrc ? [imgSrc] : [],
            url: href,
            lot: '',
            timeLeft,
            source: 'catawiki',
            _element: card
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing Catawiki item', e);
      }
    });

    return items;
  },

  extractSingleItem() {
    // Catawiki detail pages are fully SPA-rendered
    // Try multiple selector strategies
    const h1 = document.querySelector('h1');
    if (!h1) return null;

    try {
      const name = h1.textContent.trim();

      // Current bid
      const priceEls = [...document.querySelectorAll('[class*="price"], [class*="Price"]')];
      const priceEl = priceEls.find(e => e.textContent.match(/[€$£]\s*[\d,]+/) && e.children.length === 0);
      const currentBid = priceEl ? this._parsePrice(priceEl.textContent) : 0;

      // Description
      const descEl = document.querySelector('[class*="description"], [class*="Description"]');
      const description = descEl?.textContent?.trim()?.substring(0, 2000) || '';

      // Images
      const imgs = [...document.querySelectorAll('img[src*="catawiki"]')]
        .map(i => i.src)
        .filter(s => s.includes('assets') && !s.includes('avatar'))
        .slice(0, 10);

      const idMatch = window.location.pathname.match(/\/l\/(\d+)/);
      const itemId = idMatch ? idMatch[1] : 'cw-detail';

      return {
        id: itemId,
        name,
        description,
        currentBid,
        bidLabel: 'Current Bid',
        condition: '',
        dimensions: '',
        images: imgs,
        url: window.location.href,
        lot: '',
        source: 'catawiki'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting Catawiki detail', e);
      return null;
    }
  },

  _parsePrice(text) {
    if (!text) return 0;
    const cleaned = text.replace(/[^0-9.]/g, '');
    return parseFloat(cleaned) || 0;
  }
};

if (typeof window !== 'undefined') {
  window.CatawikiParser = CatawikiParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(CatawikiParser);
}
