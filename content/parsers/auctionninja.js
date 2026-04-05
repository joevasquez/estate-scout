/* Estate Scout - AuctionNinja Parser
 *
 * Site-specific parser for auctionninja.com
 * Built from actual DOM inspection of the site (April 2026).
 *
 * DOM structure (listing page):
 *   .search-catalog-item (outer container, may contain multiple boxes)
 *     .search-catalog-item-box#MainItmID{id} (one per lot)
 *       .search-catalog-item-box-top > span#CURBIDID_{id} > span (bid label)
 *       .ci-price (current bid)
 *       #prdCdContainer_{id} (time left)
 *       .cstm-img-center img (product image)
 *       .hot-items-title a (item name + link)
 *       .lot-number span (lot number)
 *
 * DOM structure (detail page):
 *   .item-detail-main
 *     .item-detail-box-title (h1, item name)
 *     #curbiddiv (bid value), #curbiddivtxt (bid label)
 *     .lot-box (item number)
 *     .item-description-title (section headers: Description, Condition, Estimate, etc.)
 *       + nextElementSibling (section content)
 *     a[href*="pictureserver"] (full-size images)
 */

const AuctionNinjaParser = {
  name: 'AuctionNinja',
  hostname: 'auctionninja.com',
  // Sites using the same AuctionNinja platform
  aliasHostnames: ['blackrockgalleries.com'],

  matches(url) {
    try {
      const hostname = new URL(url).hostname.replace('www.', '');
      return hostname === this.hostname || this.aliasHostnames.includes(hostname);
    } catch (e) {
      return false;
    }
  },

  getPageType() {
    const path = window.location.pathname;
    if (path.includes('/product/')) return 'detail';
    if (path.includes('/sales/details/') || path.includes('/sales/')) return 'listing';
    if (document.querySelector('.item-detail-main')) return 'detail';
    if (document.querySelectorAll('.search-catalog-item-box').length > 0) return 'listing';
    return 'unknown';
  },

  /**
   * Extract all items from a listing page.
   * Each lot is a .search-catalog-item-box with id MainItmID{id}
   */
  extractItems() {
    const items = [];
    // The real selector is .search-catalog-item-box (each is one lot)
    const elements = document.querySelectorAll('.search-catalog-item-box[id^="MainItmID"]');

    elements.forEach((el, index) => {
      try {
        const itemId = el.id.replace('MainItmID', '');

        // Item name
        const nameEl = el.querySelector('.hot-items-title a') || el.querySelector('.hot-items-title');
        const name = nameEl ? nameEl.textContent.trim() : '';

        // Link to detail page
        const linkEl = el.querySelector('.hot-items-title a') || el.querySelector('a[href*="/product/"]');
        const url = linkEl ? linkEl.href : '';

        // Current bid
        const priceEl = el.querySelector('.ci-price');
        const currentBid = priceEl ? this._parsePrice(priceEl.textContent) : 0;

        // Bid label (Current Bid / Starting Bid / Sold)
        const bidLabelSpan = el.querySelector(`#CURBIDID_${itemId} > span`) ||
                             el.querySelector('.search-catalog-item-box-top > span > span');
        const bidLabel = bidLabelSpan ? bidLabelSpan.textContent.trim() : '';

        // Image
        const imgEl = el.querySelector('.cstm-img-center img, .single-item img, .thumb');
        let imgSrc = '';
        if (imgEl) {
          imgSrc = imgEl.src || '';
          if (imgSrc.includes('box-img.png') || imgSrc.includes('no-image')) imgSrc = '';
        }

        // Lot number
        const lotEl = el.querySelector('.lot-number span') || el.querySelector('.lot-number');
        const lot = lotEl ? lotEl.textContent.trim() : '';

        // Time left
        const timeEl = document.getElementById('prdCdContainer_' + itemId);
        const timeLeft = timeEl ? timeEl.textContent.trim() : '';

        if (name) {
          items.push({
            id: itemId || `item-${index}`,
            name,
            description: '',
            currentBid,
            bidLabel,
            condition: '',
            dimensions: '',
            images: imgSrc ? [imgSrc] : [],
            url,
            lot,
            timeLeft,
            source: 'auctionninja',
            // Store reference to DOM element for inline badge injection
            _element: el
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing item', e);
      }
    });

    return items;
  },

  /**
   * Extract a single item from a detail/product page.
   */
  extractSingleItem() {
    const main = document.querySelector('.item-detail-main');
    if (!main) return null;

    try {
      const titleEl = main.querySelector('.item-detail-box-title, h1');
      const name = titleEl ? titleEl.textContent.trim() : document.title.split('|')[0].trim();

      const bidValEl = main.querySelector('#curbiddiv');
      const currentBid = bidValEl ? this._parsePrice(bidValEl.textContent) : 0;

      const bidLabelEl = main.querySelector('#curbiddivtxt');
      const bidLabel = bidLabelEl ? bidLabelEl.textContent.trim() : '';

      const lotEl = main.querySelector('.lot-box');
      const lot = lotEl ? lotEl.textContent.trim() : '';

      const descSections = this._extractDescriptionSections(main);
      const images = this._extractImages(main);

      const urlMatch = window.location.pathname.match(/(\d+)\.html$/);
      const itemId = urlMatch ? urlMatch[1] : lot.replace(/\D/g, '') || 'detail-item';

      return {
        id: itemId,
        name,
        description: descSections.description || '',
        currentBid,
        bidLabel,
        condition: descSections.condition || '',
        dimensions: descSections.dimensions || '',
        estimate: descSections.estimate || '',
        buyersPremium: descSections.buyersPremium || '',
        images,
        url: window.location.href,
        lot,
        source: 'auctionninja'
      };
    } catch (e) {
      console.error('Estate Scout: Error extracting item detail', e);
      return null;
    }
  },

  _extractDescriptionSections(container) {
    const result = { description: '', condition: '', dimensions: '', estimate: '', buyersPremium: '' };
    const titles = container.querySelectorAll('.item-description-title');
    titles.forEach(titleEl => {
      const label = titleEl.textContent.trim().toLowerCase();
      const valueEl = titleEl.nextElementSibling;
      const value = valueEl ? valueEl.textContent.trim() : '';
      if (label.includes('item description') || label === 'description') result.description = value;
      else if (label.includes('condition')) result.condition = value;
      else if (label.includes('dimension')) result.dimensions = value;
      else if (label.includes('estimate')) result.estimate = value;
      else if (label.includes('premium')) result.buyersPremium = value;
    });
    return result;
  },

  _extractImages(container) {
    const images = [];
    const seen = new Set();
    const sliderLinks = container.querySelectorAll('a[href*="pictureserver"]');
    sliderLinks.forEach(link => {
      const src = link.href;
      if (src && !seen.has(src) && !src.includes('Thumb_Small') && !src.includes('Thumbs/')) {
        seen.add(src);
        images.push(src);
      }
    });
    if (images.length === 0) {
      container.querySelectorAll('img[src*="pictureserver"]').forEach(img => {
        if (img.src && !seen.has(img.src)) { seen.add(img.src); images.push(img.src); }
      });
    }
    return images.slice(0, 10);
  },

  _parsePrice(text) {
    if (!text) return 0;
    const cleaned = text.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
};

// ─── Parser Registry ───
const ParserRegistry = {
  parsers: [AuctionNinjaParser],
  register(parser) { this.parsers.push(parser); },
  getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
};

if (typeof window !== 'undefined') {
  window.AuctionNinjaParser = AuctionNinjaParser;
  window.ParserRegistry = ParserRegistry;
}
