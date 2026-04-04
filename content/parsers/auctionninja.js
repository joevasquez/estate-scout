/* Estate Scout - AuctionNinja Parser
 *
 * Site-specific parser for auctionninja.com
 * To add a new site, create a new parser file following this interface:
 *   - matches(url): boolean
 *   - getPageType(): 'listing' | 'detail' | 'unknown'
 *   - extractItems(): Array<ItemData>
 *   - extractSingleItem(): ItemData | null
 */

const AuctionNinjaParser = {
  name: 'AuctionNinja',
  hostname: 'auctionninja.com',

  matches(url) {
    const hostname = new URL(url).hostname.replace('www.', '');
    return hostname === this.hostname;
  },

  getPageType() {
    const path = window.location.pathname;
    // Detail pages typically have /item/ or /lot/ in the URL
    if (path.match(/\/(item|lot)\//i)) return 'detail';
    // Auction listing pages
    if (path.match(/\/(auction|sale|estate|catalog)\//i)) return 'listing';
    // Check for item grid on the page
    if (document.querySelectorAll('[class*="lot-"], [class*="item-card"], [class*="auction-item"]').length > 0) return 'listing';
    // Check for single item detail view
    if (document.querySelector('[class*="lot-detail"], [class*="item-detail"], [class*="product-detail"]')) return 'detail';
    return 'unknown';
  },

  extractItems() {
    const items = [];
    // Try multiple possible selectors for AuctionNinja listing grids
    const selectors = [
      '.lot-card',
      '.lot-item',
      '.auction-item',
      '.item-card',
      '[class*="lot-card"]',
      '[class*="catalog-item"]',
      '[class*="auction-lot"]',
      '.grid-item',
      '.product-card'
    ];

    let elements = [];
    for (const sel of selectors) {
      elements = document.querySelectorAll(sel);
      if (elements.length > 0) break;
    }

    // Fallback: look for common card patterns
    if (elements.length === 0) {
      elements = document.querySelectorAll('a[href*="/lot/"], a[href*="/item/"]');
      // Get parent cards
      const cards = new Set();
      elements.forEach(el => {
        const card = el.closest('[class*="card"], [class*="lot"], [class*="item"]') || el.parentElement;
        if (card) cards.add(card);
      });
      elements = [...cards];
    }

    elements.forEach((el, index) => {
      const item = this._extractFromCard(el, index);
      if (item && item.name) items.push(item);
    });

    return items;
  },

  extractSingleItem() {
    // Try to extract from a detail page
    const nameSelectors = [
      'h1[class*="lot"]', 'h1[class*="item"]', 'h1[class*="title"]',
      '.lot-title', '.item-title', '.product-title',
      'h1', '.detail-title'
    ];

    let name = '';
    for (const sel of nameSelectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) {
        name = el.textContent.trim();
        break;
      }
    }

    if (!name) return null;

    const description = this._findText([
      '.lot-description', '.item-description', '.product-description',
      '[class*="description"]', '.detail-description'
    ]);

    const currentBid = this._findPrice([
      '[class*="current-bid"]', '[class*="price"]', '[class*="bid-amount"]',
      '.current-bid', '.bid-price', '.lot-price'
    ]);

    const images = this._findImages([
      '.lot-images img', '.item-images img', '.gallery img',
      '[class*="gallery"] img', '[class*="carousel"] img',
      '.detail-image img', 'img[class*="lot"]', 'img[class*="item"]'
    ]);

    const condition = this._findText([
      '[class*="condition"]', '.item-condition', '.lot-condition'
    ]);

    const dimensions = this._findText([
      '[class*="dimension"]', '[class*="size"]', '.item-dimensions'
    ]);

    return {
      id: EstateScoutUtils.generateId(),
      name,
      description,
      currentBid: currentBid,
      images: images.length > 0 ? images : this._findAllPageImages(),
      condition: condition || this._extractConditionFromDesc(description),
      dimensions: dimensions || this._extractDimensionsFromDesc(description),
      url: window.location.href,
      source: this.name,
      extractedAt: Date.now()
    };
  },

  _extractFromCard(el, index) {
    const nameEl = el.querySelector(
      '[class*="title"], [class*="name"], h3, h4, h2, a[href*="/lot/"], a[href*="/item/"]'
    );
    const name = nameEl ? nameEl.textContent.trim() : '';

    const descEl = el.querySelector('[class*="desc"], [class*="subtitle"], p');
    const description = descEl ? descEl.textContent.trim() : '';

    const priceEl = el.querySelector(
      '[class*="price"], [class*="bid"], [class*="amount"]'
    );
    const currentBid = priceEl ? this._parsePrice(priceEl.textContent) : null;

    const imgEl = el.querySelector('img');
    const images = imgEl ? [imgEl.src] : [];

    const linkEl = el.querySelector('a[href]');
    const url = linkEl ? linkEl.href : window.location.href;

    return {
      id: EstateScoutUtils.generateId(),
      name,
      description,
      currentBid,
      images,
      condition: this._extractConditionFromDesc(description),
      dimensions: this._extractDimensionsFromDesc(description),
      url,
      source: this.name,
      extractedAt: Date.now(),
      index
    };
  },

  _findText(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) return el.textContent.trim();
    }
    return '';
  },

  _findPrice(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const price = this._parsePrice(el.textContent);
        if (price !== null) return price;
      }
    }
    return null;
  },

  _parsePrice(text) {
    if (!text) return null;
    const match = text.match(/\$?\s*([\d,]+(?:\.\d{2})?)/);
    if (match) return parseFloat(match[1].replace(/,/g, ''));
    return null;
  },

  _findImages(selectors) {
    const images = [];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach(img => {
        const src = img.src || img.dataset.src || img.dataset.lazySrc;
        if (src && !src.includes('placeholder') && !src.includes('loading')) {
          images.push(src);
        }
      });
      if (images.length > 0) break;
    }
    return [...new Set(images)];
  },

  _findAllPageImages() {
    const images = [];
    document.querySelectorAll('img').forEach(img => {
      const src = img.src || img.dataset.src;
      if (src && img.naturalWidth > 100 && !src.includes('logo') && !src.includes('icon')) {
        images.push(src);
      }
    });
    return images.slice(0, 5);
  },

  _extractConditionFromDesc(desc) {
    if (!desc) return '';
    const patterns = [
      /condition[:\s]+([\w\s]+?)(?:\.|,|$)/i,
      /(excellent|good|fair|poor|mint|vintage|antique|used|new|like new)\s*condition/i,
      /(?:in\s+)(excellent|good|fair|poor|mint)\s+(?:condition|shape)/i
    ];
    for (const pat of patterns) {
      const m = desc.match(pat);
      if (m) return m[1] || m[0];
    }
    return '';
  },

  _extractDimensionsFromDesc(desc) {
    if (!desc) return '';
    const patterns = [
      /(\d+[\s"']*[x×]\s*\d+[\s"']*(?:[x×]\s*\d+[\s"']*)?(?:inches|in|cm|mm|"|'')?)/i,
      /(\d+(?:\.\d+)?["']\s*[HhWwDd]\s*[x×]\s*\d+(?:\.\d+)?["']\s*[HhWwDd])/i,
      /((?:\d+(?:\.\d+)?\s*(?:inches|in|cm|feet|ft)[\s,]*){2,})/i
    ];
    for (const pat of patterns) {
      const m = desc.match(pat);
      if (m) return m[1].trim();
    }
    return '';
  }
};

// Registry for multiple parsers
const ParserRegistry = {
  parsers: [AuctionNinjaParser],

  register(parser) {
    this.parsers.push(parser);
  },

  getParser(url) {
    return this.parsers.find(p => p.matches(url)) || null;
  }
};

if (typeof window !== 'undefined') {
  window.AuctionNinjaParser = AuctionNinjaParser;
  window.ParserRegistry = ParserRegistry;
}
