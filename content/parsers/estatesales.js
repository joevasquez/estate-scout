/* Estate Scout - EstateSales.net Parser
 *
 * EstateSales.net is a directory of estate sales with photo galleries.
 * Items are shown as photos (not structured lots with names/prices).
 * Some items have "Bid" ribbons. Items don't have names - the AI
 * will identify them from images/alt text.
 *
 * Sale listing pages: .sale-row with sale info (dates, location, company)
 * Sale detail pages: .sale-picture-gallery__wrap with photo items
 */

const EstateSalesParser = {
  name: 'EstateSales.net',
  hostname: 'estatesales.net',

  matches(url) {
    try {
      return new URL(url).hostname.replace('www.', '') === this.hostname;
    } catch (e) { return false; }
  },

  getPageType() {
    const path = window.location.pathname;
    // Individual sale page with photos: /STATE/City/ZIP/saleId
    if (path.match(/\/[A-Z]{2}\/.+\/\d{5}\/\d+/)) return 'detail';
    // Also detail if we have the photo gallery
    if (document.querySelectorAll('.sale-picture-gallery__wrap').length > 0) return 'detail';
    // Sale directory pages
    if (document.querySelectorAll('.sale-row').length > 0) return 'listing';
    return 'unknown';
  },

  /**
   * Extract estate sales from directory listing pages.
   * These are sales (not individual items), but we can still analyze them.
   */
  extractItems() {
    const items = [];
    const rows = document.querySelectorAll('.sale-row');

    rows.forEach((el, index) => {
      try {
        const link = el.querySelector('a[href*="estatesales.net"]');
        const url = link?.href || '';
        const idMatch = url.match(/\/(\d+)(?:\?|$)/);
        const itemId = idMatch ? idMatch[1] : `es-${index}`;

        const titleEl = el.querySelector('h2, h3, .sale-row__content-inner a');
        const name = titleEl?.textContent?.trim() || '';

        const datesEl = el.querySelector('.sale-row__dates');
        const dates = datesEl?.textContent?.trim() || '';

        const addressEl = el.querySelector('.sale-row__address');
        const address = addressEl?.textContent?.trim() || '';

        const listedByEl = el.querySelector('.sale-row__listed-by');
        const listedBy = listedByEl?.textContent?.trim()?.replace(/^Listed by\s*/i, '') || '';

        const imgEl = el.querySelector('img');
        const imgSrc = imgEl?.src || '';

        const countEl = el.querySelector('.sale-row__img__count');
        const itemCount = countEl?.textContent?.trim() || '';

        if (name) {
          items.push({
            id: itemId,
            name: name + (itemCount ? ` (${itemCount} items)` : ''),
            description: `${address} | ${dates} | ${listedBy}`,
            currentBid: 0,
            bidLabel: 'Estate Sale',
            condition: '',
            dimensions: '',
            images: imgSrc ? [imgSrc] : [],
            url,
            lot: '',
            timeLeft: dates,
            source: 'estatesales',
            _element: el
          });
        }
      } catch (e) {
        console.warn('Estate Scout: Error parsing EstateSales.net item', e);
      }
    });

    return items;
  },

  /**
   * Extract items from a sale detail page (photo gallery).
   * Items are photos - some with "Bid" ribbons.
   */
  extractSingleItem() {
    // On sale detail pages, extract individual photo items
    const photos = document.querySelectorAll('.sale-picture-gallery__wrap');
    if (photos.length === 0) return null;

    // Return as a collection for the scanner
    return null; // Use extractItems for detail pages too
  },

  /**
   * Override: on detail pages, extract photo items as individual lots
   */
  extractDetailItems() {
    const items = [];
    const photos = document.querySelectorAll('.sale-picture-gallery__wrap');

    photos.forEach((el, index) => {
      try {
        const img = el.querySelector('img');
        const imgSrc = img?.src || '';
        const altText = img?.alt || '';

        const ribbon = el.querySelector('.sale-picture-gallery__ribbon');
        const hasBid = ribbon?.textContent?.trim()?.toLowerCase()?.includes('bid');

        const href = el.href || el.querySelector('a')?.href || '';

        // Use alt text or image number as name
        const name = altText || `Item ${index + 1}`;

        items.push({
          id: `es-photo-${index}`,
          name,
          description: hasBid ? 'Bidding available' : 'Photo listing',
          currentBid: 0,
          bidLabel: hasBid ? 'Bid' : 'Photo Only',
          condition: '',
          dimensions: '',
          images: imgSrc ? [imgSrc] : [],
          url: href,
          lot: `Photo ${index + 1}`,
          timeLeft: '',
          hasBid,
          source: 'estatesales',
          _element: el
        });
      } catch (e) {
        console.warn('Estate Scout: Error parsing EstateSales photo', e);
      }
    });

    return items;
  }
};

if (typeof window !== 'undefined') {
  window.EstateSalesParser = EstateSalesParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(parser) { this.parsers.push(parser); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(EstateSalesParser);
}
