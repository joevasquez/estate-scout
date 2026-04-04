/* Estate Scout - Comparable Sales Search Module */

const CompSearch = {
  buildEbaySearchURL(query) {
    const encoded = encodeURIComponent(query);
    return `https://www.ebay.com/sch/i.html?_nkw=${encoded}&LH_Complete=1&LH_Sold=1&_sop=13`;
  },

  generateSearchLinks(analysis) {
    if (!analysis || !analysis.searchQueries) return [];

    return analysis.searchQueries.map(query => ({
      query,
      ebayUrl: this.buildEbaySearchURL(query),
      googleUrl: `https://www.google.com/search?q=${encodeURIComponent(query + ' sold price')}`,
      invaluableUrl: `https://www.invaluable.com/auction-lot/search/?keyword=${encodeURIComponent(query)}`
    }));
  },

  formatComparables(analysis) {
    if (!analysis || !analysis.comparables) return [];

    return analysis.comparables.map(comp => ({
      description: comp.description || 'Unknown item',
      soldPrice: comp.soldPrice || 0,
      source: comp.source || 'Unknown',
      formattedPrice: EstateScoutUtils.formatCurrency(comp.soldPrice)
    }));
  }
};

if (typeof window !== 'undefined') {
  window.CompSearch = CompSearch;
}
