/* Estate Scout - AuctionNinja Parser
 *
 * Site-specific parser for auctionninja.com
 * Built from actual DOM inspection of the site (April 2026).
 *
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
    try {
      const hostname = new URL(url).hostname.replace('www.', '');
      return hostname === this.hostname;
    } catch (e) {
      return false;
    }
  },

  getPageType() {
    const path = window.location.pathname;

    // Detail/product pages: /seller-name/product/item-name-12345.html
    if (path.includes('/product/')) return 'detail';

    // Listing/sale pages: /seller-name/sales/details/sale-name-12345.html
    if (path.includes('/sales/details/') || path.includes('/sales/')) return 'listing';

    // Regional browse pages: /ny/brooklyn, /ny/new-york
    if (document.querySelectorAll('.search-catalog-item').length > 0) return 'listing';

    // Check for single item detail view
    if (document.querySelector('.item-detail-main')) return 'detail';

    return 'unknown';
  },

  /**
   * Extract all items from a listing/catalog page.
   * AuctionNinja uses .search-catalog-item for each lot on listing pages.
   */
  extractItems() {
    const items = [];
    const elements = document.querySelectorAll('.search-catalog-item');

    elements.forEach((el, index) => {
      try {
        // Item name from .hot-items-title
        const nameEl = el.querySelector('.hot-items-title');
        const name = nameEl ? nameEl.textContent.trim() : '';

        // Link to detail page
        const linkEl = el.querySelector('a[href*="/product/"]');
        const url = linkEl ? linkEl.href : '';

        // Current bid from .ci-price
        const priceEl = el.querySelector('.ci-price');
        const priceText = priceEl ? priceEl.textContent.trim() : '';
        const currentBid = this._parsePrice(priceText);

        // Bid label (Current Bid vs Starting Bid)
        const bidLabelEl = el.querySelector('#CURBIDID_' + this._getItemId(el) + ' span');
        const bidLabel = bidLabelEl ? bidLabelEl.textContent.trim() : '';

        // Image - try the actual product image, not the placeholder
        const imgEl = el.querySelector('.cstm-img-center img, .single-item img');
        let imgSrc = '';
        if (imgEl) {
          imgSrc = imgEl.src || '';
          // Skip placeholder images
          if (imgSrc.includes('box-img.png') || imgSrc.includes('no-image')) {
            imgSrc = '';
          }
        }
        const images = imgSrc ? [imgSrc] : [];

        // Lot number
        const lotEl = el.querySelector('.lot-number');
        const lot = lotEl ? lotEl.textContent.trim() : '';

        // Time left
        const itemId = this._getItemId(el);
        const timeEl = el.querySelector('#prdCdContainer_' + itemId) || el.querySelector('[id^="prdCdContainer"]');
        const timeLeft = timeEl ? timeEl.textContent.trim() : '';

        if (name) {
          items.push({
            id: itemId || `item-${index}`,
            name,
            description: '', // Not available on listing pages
            currentBid,
            bidLabel,
            condition: '',
            dimensions: '',
            images,
            url,
            lot,
            timeLeft,
            source: 'auctionninja'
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
   * AuctionNinja uses .item-detail-main as the container.
   */
  extractSingleItem() {
    const main = document.querySelector('.item-detail-main');
    if (!main) return null;

    try {
      // Title from h1.item-detail-box-title
      const titleEl = main.querySelector('.item-detail-box-title, h1');
      const name = titleEl ? titleEl.textContent.trim() : document.title.split('|')[0].trim();

      // Current bid from #curbiddiv
      const bidValEl = main.querySelector('#curbiddiv');
      const currentBid = bidValEl ? this._parsePrice(bidValEl.textContent) : 0;

      // Bid label
      const bidLabelEl = main.querySelector('#curbiddivtxt');
      const bidLabel = bidLabelEl ? bidLabelEl.textContent.trim() : '';

      // Item number from .lot-box
      const lotEl = main.querySelector('.lot-box');
      const lot = lotEl ? lotEl.textContent.trim() : '';

      // Extract structured fields from .item-description-title sections
      const descSections = this._extractDescriptionSections(main);

      // Images from the slider
      const images = this._extractImages(main);

      // Build item ID from URL or lot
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

  /**
   * Extract structured sections from the detail page.
   * AuctionNinja uses .item-description-title as labels followed by sibling content.
   */
  _extractDescriptionSections(container) {
    const result = {
      description: '',
      condition: '',
      dimensions: '',
      estimate: '',
      buyersPremium: ''
    };

    const titles = container.querySelectorAll('.item-description-title');
    titles.forEach(titleEl => {
      const label = titleEl.textContent.trim().toLowerCase();
      const valueEl = titleEl.nextElementSibling;
      const value = valueEl ? valueEl.textContent.trim() : '';

      if (label.includes('item description') || label === 'description') {
        result.description = value;
      } else if (label.includes('condition')) {
        result.condition = value;
      } else if (label.includes('dimension')) {
        result.dimensions = value;
      } else if (label.includes('estimate')) {
        result.estimate = value;
      } else if (label.includes('premium')) {
        result.buyersPremium = value;
      }
    });

    return result;
  },

  /**
   * Extract images from the detail page slider.
   */
  _extractImages(container) {
    const images = [];
    const seen = new Set();

    // Get full-size images from the slider links
    const sliderLinks = container.querySelectorAll('a[href*="pictureserver"]');
    sliderLinks.forEach(link => {
      const src = link.href;
      if (src && !seen.has(src) && src.includes('pictureserver')) {
        // Skip thumbnail versions
        if (!src.includes('Thumb_Small') && !src.includes('Thumbs/')) {
          seen.add(src);
          images.push(src);
        }
      }
    });

    // Fallback: get from img tags
    if (images.length === 0) {
      const imgs = container.querySelectorAll('img[src*="pictureserver"]');
      imgs.forEach(img => {
        const src = img.src;
        if (src && !seen.has(src)) {
          seen.add(src);
          images.push(src);
        }
      });
    }

    return images.slice(0, 10); // Cap at 10 images
  },

  /**
   * Extract the numeric item ID from a catalog element.
   */
  _getItemId(el) {
    // Try from hidden input
    const hiddenInput = el.querySelector('input[id^="ItmHidID"]');
    if (hiddenInput) {
      return hiddenInput.id.replace('ItmHidID', '');
    }
    // Try from price span ID
    const priceSpan = el.querySelector('[id^="CURBIDID_"]');
    if (priceSpan) {
      return priceSpan.id.replace('CURBIDID_', '');
    }
    // Try from the main container ID
    const mainBox = el.querySelector('[id^="MainItmID"]');
    if (mainBox) {
      return mainBox.id.replace('MainItmID', '');
    }
    // Try from the product link
    const link = el.querySelector('a[href*="/product/"]');
    if (link) {
      const match = link.href.match(/(\d+)\.html/);
      if (match) return match[1];
    }
    return '';
  },

  /**
   * Parse a price string like "$350.00" or "350.00" to a number.
   */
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

  register(parser) {
    this.parsers.push(parser);
  },

  getParser(url) {
    return this.parsers.find(p => p.matches(url)) || null;
  }
};

// Expose globally for content script
if (typeof window !== 'undefined') {
  window.AuctionNinjaParser = AuctionNinjaParser;
  window.ParserRegistry = ParserRegistry;
}
