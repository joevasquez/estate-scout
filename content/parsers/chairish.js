/* Estate Scout - Chairish.com Parser
 *
 * Chairish is a fixed-price marketplace (not auction), so "flip potential"
 * means: could you buy here and resell elsewhere for more?
 *
 * Listing pages: .js-product[data-product-id] with rich data attributes:
 *   data-product-id, data-product-title, data-product-price,
 *   data-product-url, data-taxonomy, data-is-newly-made
 *
 * Detail pages: /product/{id}/slug URLs
 */

const ChairishParser = {
  name: 'Chairish',
  hostname: 'chairish.com',

  matches(url) {
    try {
      return new URL(url).hostname.replace('www.', '') === this.hostname;
    } catch (e) { return false; }
  },

  getPageType() {
    const path = window.location.pathname;
    if (path.match(/\/product\/\d+/)) return 'detail';
    if (document.querySelectorAll('.js-product[data-product-id]').length > 0) return 'listing';
    if (path.includes('/collection/') || path.includes('/shop/') || path.includes('/search/')) return 'listing';
    return 'unknown';
  },

  extractItems() {
    const items = [];
    const products = document.querySelectorAll('.js-product[data-product-id]');

    products.forEach((el, index) => {
      try {
        const itemId = el.dataset.productId || `ch-${index}`;
        const name = el.dataset.productTitle || '';
        const price = parseFloat(el.dataset.productPrice) || 0;
        const relUrl = el.dataset.productUrl || '';
        const url = relUrl ? `https://www.chairish.com${relUrl}` : '';
        const taxonomy = el.dataset.taxonomy || '';
        const isNewlyMade = el.dataset.isNewlyMade === 'true';
        const isPurchasable = el.dataset.isPurchasable === 'true';

        // Image
        const imgEl = el.querySelector('img');
        const imgSrc = imgEl?.src || '';

        // Dimensions from the product card text
        const dimEl = el.querySelector('.product-dimensions, [class*="dimension"]');
        const dimensions = dimEl?.textContent?.trim() || '';

        if (name) {
          items.push({
            id: itemId,
            name,
            description: taxonomy ? `Category: ${taxonomy}` : '',
            currentBid: price, // Fixed price, not a bid
            bidLabel: isPurchasable ? 'Buy Now' : 'Sold',
            condition: isNewlyMade ? 'Newly Made' : 'Vintage/Used',
            dimensions,
            images: imgSrc ? [imgSrc] : [],
            url,
            lot: '',
            timeLeft: isPurchasable ? 'Available' : 'Sold',
            taxonomy,
            isNewlyMade,
            source: 'chairish',
            _element: el
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing Chairish item', e);
      }
    });

    return items;
  },

  extractSingleItem() {
    // Detail page parsing
    const titleEl = document.querySelector('h1, .product-title, [class*="product-name"]');
    if (!titleEl) return null;

    try {
      const name = titleEl.textContent.trim();

      // Price
      const priceEl = document.querySelector('.product-price, [class*="price"] [class*="amount"], [data-product-price]');
      let price = 0;
      if (priceEl) {
        price = this._parsePrice(priceEl.textContent);
      }
      // Also try from meta/data attributes
      const productDiv = document.querySelector('[data-product-price]');
      if (productDiv && !price) {
        price = parseFloat(productDiv.dataset.productPrice) || 0;
      }

      // Description
      const descEl = document.querySelector('.product-description, [class*="description"]');
      const description = descEl?.textContent?.trim()?.substring(0, 2000) || '';

      // Dimensions
      const dimEl = document.querySelector('.product-dimensions, [class*="dimension"]');
      const dimensions = dimEl?.textContent?.trim() || '';

      // Condition
      const condEl = document.querySelector('[class*="condition"]');
      const condition = condEl?.textContent?.trim() || '';

      // Images
      const imgs = [...document.querySelectorAll('img[src*="chairish-prod"]')]
        .map(i => i.src)
        .slice(0, 10);

      const idMatch = window.location.pathname.match(/\/product\/(\d+)/);
      const itemId = idMatch ? idMatch[1] : 'ch-detail';

      return {
        id: itemId,
        name,
        description,
        currentBid: price,
        bidLabel: 'Buy Now',
        condition,
        dimensions,
        images: imgs,
        url: window.location.href,
        lot: '',
        source: 'chairish'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting Chairish detail', e);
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
  window.ChairishParser = ChairishParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(ChairishParser);
}
