/* Estate Scout - Shared Utilities */

const EstateScoutUtils = {
  formatCurrency(amount) {
    if (amount == null || isNaN(amount)) return 'N/A';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  },

  formatPercentage(value) {
    if (value == null || isNaN(value)) return 'N/A';
    const sign = value > 0 ? '+' : '';
    return `${sign}${Math.round(value)}%`;
  },

  getDealRating(flipPotential) {
    if (flipPotential >= 100) return { label: 'Hot Deal', class: 'hot', color: '#00ff88' };
    if (flipPotential >= 50) return { label: 'Great Deal', class: 'great', color: '#00cc66' };
    if (flipPotential >= 20) return { label: 'Good Deal', class: 'good', color: '#88cc00' };
    if (flipPotential >= 0) return { label: 'Fair', class: 'fair', color: '#ffaa00' };
    return { label: 'Overpriced', class: 'overpriced', color: '#ff4444' };
  },

  getConfidenceInfo(level) {
    const map = {
      high: { label: 'High', icon: '●●●', color: '#00ff88' },
      medium: { label: 'Medium', icon: '●●○', color: '#ffaa00' },
      low: { label: 'Low', icon: '●○○', color: '#ff6644' }
    };
    return map[level] || map.low;
  },

  truncate(str, maxLen = 80) {
    if (!str) return '';
    return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
  },

  debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  generateId() {
    return `es_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  },

  async getSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get({
        apiKey: '',
        apiProvider: 'claude',
        dealThreshold: 50,
        autoScan: false,
        maxItems: 20,
        scanHistory: [],
        watchlist: []
      }, resolve);
    });
  },

  async saveSetting(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, resolve);
    });
  },

  itemsToCSV(items) {
    const headers = [
      'Item Name', 'Current Bid', 'Est. Market Value (Low)',
      'Est. Market Value (High)', 'Flip Potential %', 'Confidence',
      'Maker/Artist', 'Era', 'Style', 'Materials', 'Condition',
      'Dimensions', 'URL'
    ];

    const escapeCSV = (val) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = items.map(item => {
      const analysis = item.analysis || {};
      return [
        item.name,
        item.currentBid,
        analysis.estimatedValueLow,
        analysis.estimatedValueHigh,
        analysis.flipPotential,
        analysis.confidence,
        analysis.maker,
        analysis.era,
        analysis.style,
        analysis.materials,
        item.condition,
        item.dimensions,
        item.url
      ].map(escapeCSV);
    });

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  },

  downloadCSV(csvString, filename = 'estate-scout-export.csv') {
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
};

if (typeof window !== 'undefined') {
  window.EstateScoutUtils = EstateScoutUtils;
}
