/* Estate Scout - Content Script
 * Injects sidebar overlay and scan button on supported auction pages.
 */

(function () {
  'use strict';

  if (document.getElementById('estate-scout-sidebar')) return;

  const Utils = window.EstateScoutUtils;
  let parser = null;
  let sidebarOpen = false;
  let scannedItems = [];

  // ─── Detect Parser ───
  function detectParser() {
    if (window.ParserRegistry) {
      parser = window.ParserRegistry.getParser(window.location.href);
    }
    if (!parser && window.AuctionNinjaParser) {
      if (window.AuctionNinjaParser.matches(window.location.href)) {
        parser = window.AuctionNinjaParser;
      }
    }
    return parser;
  }

  // ─── Build Sidebar HTML ───
  function createSidebar() {
    const sidebar = document.createElement('div');
    sidebar.id = 'estate-scout-sidebar';
    sidebar.innerHTML = `
      <div class="es-header">
        <div class="es-header-left">
          <span class="es-logo">🔍</span>
          <div>
            <div class="es-title">Estate Scout</div>
            <div class="es-subtitle">AI Research Assistant</div>
          </div>
        </div>
        <div class="es-header-actions">
          <button class="es-btn es-btn-primary" id="es-scan-btn" title="Scan page items">
            <span>⚡</span> Scan
          </button>
          <button class="es-btn es-save-all-btn" id="es-save-all-btn" title="Save all deals to dashboard">
            <span>💾</span> Save All
          </button>
          <button class="es-btn" id="es-export-btn" title="Export to CSV">
            <span>📥</span> CSV
          </button>
          <button class="es-btn-close" id="es-close-btn" title="Close sidebar">✕</button>
        </div>
      </div>
      <div class="es-stats-bar" id="es-stats-bar" style="display:none;">
        <div class="es-stat">
          <div class="es-stat-value" id="es-stat-items">0</div>
          <div class="es-stat-label">Items</div>
        </div>
        <div class="es-stat">
          <div class="es-stat-value es-green" id="es-stat-deals">0</div>
          <div class="es-stat-label">Hot Deals</div>
        </div>
        <div class="es-stat">
          <div class="es-stat-value es-yellow" id="es-stat-avg-flip">—</div>
          <div class="es-stat-label">Avg Flip %</div>
        </div>
      </div>
      <div class="es-items-container" id="es-items-container">
        <div class="es-empty-state">
          <div class="es-empty-icon">🏛️</div>
          <div class="es-empty-title">Ready to Scout</div>
          <div class="es-empty-text">
            Click <strong>Scan</strong> to analyze items on this page,
            or use the floating button on any auction page.
          </div>
        </div>
      </div>
      <div class="es-footer">
        <span class="es-footer-text">Estate Scout v1.0</span>
        <a class="es-footer-link" id="es-settings-link">Settings</a>
      </div>
    `;
    document.body.appendChild(sidebar);
    return sidebar;
  }

  // ─── Floating Action Button ───
  function createFAB() {
    const fab = document.createElement('div');
    fab.id = 'estate-scout-fab';
    const pageType = parser ? parser.getPageType() : 'unknown';
    const label = pageType === 'detail' ? 'Analyze Item' : 'Scout Deals';
    fab.innerHTML = `<span class="es-fab-icon">🔍</span><span>${label}</span>`;
    document.body.appendChild(fab);
    return fab;
  }

  // ─── Toggle Sidebar ───
  function toggleSidebar(forceState) {
    const sidebar = document.getElementById('estate-scout-sidebar');
    if (!sidebar) return;
    sidebarOpen = forceState !== undefined ? forceState : !sidebarOpen;
    sidebar.classList.toggle('es-open', sidebarOpen);
  }

  // ─── Render Item Card ───
  function renderItemCard(item) {
    const card = document.createElement('div');
    card.className = 'es-item-card';
    card.dataset.itemId = item.id;

    if (item.analysis) {
      const fp = item.analysis.flipPotential;
      if (fp >= 100) card.classList.add('es-deal-hot');
      const rating = Utils.getDealRating(fp);
      const conf = Utils.getConfidenceInfo(item.analysis.confidence);
      const estLow = Utils.formatCurrency(item.analysis.estimatedValueLow);
      const estHigh = Utils.formatCurrency(item.analysis.estimatedValueHigh);
      const bid = Utils.formatCurrency(item.currentBid);

      card.innerHTML = `
        <div class="es-item-summary">
          ${item.images && item.images[0]
            ? `<img class="es-item-thumb" src="${item.images[0]}" alt="" />`
            : `<div class="es-item-thumb-placeholder">📦</div>`
          }
          <div class="es-item-info">
            <div class="es-item-name" title="${escHTML(item.name)}">${escHTML(Utils.truncate(item.name, 50))}</div>
            <div class="es-item-prices">
              <span class="es-item-bid">${bid}</span>
              <span class="es-item-arrow">→</span>
              <span class="es-item-estimate">${estLow} – ${estHigh}</span>
            </div>
            <div class="es-item-meta">
              <span class="es-badge es-badge-${rating.class}">${fp >= 100 ? '🔥 ' : ''}${rating.label}</span>
              <span class="es-flip-pct" style="color:${rating.color}">${Utils.formatPercentage(fp)}</span>
              <span class="es-confidence" style="color:${conf.color}" title="Confidence: ${conf.label}">${conf.icon}</span>
            </div>
          </div>
        </div>
        <div class="es-item-details">
          <div class="es-detail-section">
            <div class="es-detail-label">Identification</div>
            <div class="es-detail-grid">
              <div class="es-detail-item">
                <div class="es-detail-item-label">Maker/Artist</div>
                <div class="es-detail-item-value">${escHTML(item.analysis.maker)}</div>
              </div>
              <div class="es-detail-item">
                <div class="es-detail-item-label">Era</div>
                <div class="es-detail-item-value">${escHTML(item.analysis.era)}</div>
              </div>
              <div class="es-detail-item">
                <div class="es-detail-item-label">Style</div>
                <div class="es-detail-item-value">${escHTML(item.analysis.style)}</div>
              </div>
              <div class="es-detail-item">
                <div class="es-detail-item-label">Materials</div>
                <div class="es-detail-item-value">${escHTML(item.analysis.materials)}</div>
              </div>
            </div>
          </div>
          ${item.analysis.raritySignals && item.analysis.raritySignals.length > 0 ? `
          <div class="es-detail-section">
            <div class="es-detail-label">Rarity Signals</div>
            <div class="es-detail-notes">${item.analysis.raritySignals.map(s => escHTML(s)).join(' · ')}</div>
          </div>` : ''}
          <div class="es-detail-section">
            <div class="es-detail-label">Analysis</div>
            <div class="es-detail-notes">${escHTML(item.analysis.notes)}<br><em style="color:#666">Confidence: ${escHTML(item.analysis.confidenceReason)}</em></div>
          </div>
          ${item.analysis.comparables && item.analysis.comparables.length > 0 ? `
          <div class="es-detail-section">
            <div class="es-detail-label">Comparable Sales</div>
            <ul class="es-comps-list">
              ${item.analysis.comparables.map(c => `
                <li>
                  <span class="es-comp-desc">${escHTML(c.description)}</span>
                  <span class="es-comp-price">${Utils.formatCurrency(c.soldPrice)}</span>
                  <span class="es-comp-source">${escHTML(c.source)}</span>
                </li>
              `).join('')}
            </ul>
          </div>` : ''}
          ${item.analysis.searchQueries && item.analysis.searchQueries.length > 0 ? `
          <div class="es-detail-section">
            <div class="es-detail-label">Research Links</div>
            <div class="es-search-links">
              ${item.analysis.searchQueries.map(q => `
                <a class="es-search-link" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Complete=1&LH_Sold=1" target="_blank" rel="noopener">eBay: ${escHTML(Utils.truncate(q, 30))}</a>
              `).join('')}
            </div>
          </div>` : ''}
          <div class="es-detail-actions">
            <button class="es-btn es-btn-save" data-action="save" data-item-id="${item.id}">💾 Save to Dashboard</button>
            <button class="es-btn" data-action="copy" data-item-id="${item.id}">📋 Copy Report</button>
            <a class="es-btn" href="${escHTML(item.url)}" target="_blank" rel="noopener">🔗 View Listing</a>
          </div>
        </div>
      `;
    } else if (item.error) {
      card.innerHTML = `
        <div class="es-item-summary">
          ${item.images && item.images[0]
            ? `<img class="es-item-thumb" src="${item.images[0]}" alt="" />`
            : `<div class="es-item-thumb-placeholder">📦</div>`
          }
          <div class="es-item-info">
            <div class="es-item-name">${escHTML(Utils.truncate(item.name, 50))}</div>
            <div class="es-item-error">⚠ ${escHTML(item.error)}</div>
          </div>
        </div>
      `;
    } else {
      card.classList.add('es-loading');
      card.innerHTML = `
        <div class="es-item-summary">
          ${item.images && item.images[0]
            ? `<img class="es-item-thumb" src="${item.images[0]}" alt="" />`
            : `<div class="es-item-thumb-placeholder">📦</div>`
          }
          <div class="es-item-info">
            <div class="es-item-name">${escHTML(Utils.truncate(item.name, 50))}</div>
            <div style="color:#666;font-size:11px;">Analyzing...</div>
          </div>
        </div>
      `;
    }

    // Toggle expand on click
    card.querySelector('.es-item-summary')?.addEventListener('click', () => {
      card.classList.toggle('es-expanded');
    });

    // Save to dashboard
    card.querySelector('[data-action="save"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      saveItemToDashboard(item, e.target);
    });

    // Copy report
    card.querySelector('[data-action="copy"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      copyItemReport(item);
    });

    return card;
  }

  // ─── Render All Items ───
  function renderItems() {
    const container = document.getElementById('es-items-container');
    if (!container) return;
    container.innerHTML = '';

    if (scannedItems.length === 0) {
      container.innerHTML = `
        <div class="es-empty-state">
          <div class="es-empty-icon">🏛️</div>
          <div class="es-empty-title">Ready to Scout</div>
          <div class="es-empty-text">
            Click <strong>Scan</strong> to analyze items on this page.
          </div>
        </div>
      `;
      return;
    }

    // Sort: hot deals first, then by flip potential desc
    const sorted = [...scannedItems].sort((a, b) => {
      const fpA = a.analysis?.flipPotential ?? -999;
      const fpB = b.analysis?.flipPotential ?? -999;
      return fpB - fpA;
    });

    sorted.forEach(item => {
      container.appendChild(renderItemCard(item));
    });

    updateStats();
  }

  // ─── Update a Single Item Card ───
  function updateItemCard(item) {
    const existing = document.querySelector(`[data-item-id="${item.id}"]`);
    if (existing) {
      const newCard = renderItemCard(item);
      existing.replaceWith(newCard);
    }
    updateStats();
  }

  // ─── Update Stats Bar ───
  function updateStats() {
    const statsBar = document.getElementById('es-stats-bar');
    const analyzed = scannedItems.filter(i => i.analysis);
    if (analyzed.length === 0) {
      if (statsBar) statsBar.style.display = 'none';
      return;
    }
    if (statsBar) statsBar.style.display = 'flex';

    const hotDeals = analyzed.filter(i => i.analysis.flipPotential >= 100).length;
    const avgFlip = analyzed.reduce((sum, i) => sum + (i.analysis.flipPotential || 0), 0) / analyzed.length;

    const statItems = document.getElementById('es-stat-items');
    const statDeals = document.getElementById('es-stat-deals');
    const statAvg = document.getElementById('es-stat-avg-flip');

    if (statItems) statItems.textContent = analyzed.length;
    if (statDeals) statDeals.textContent = hotDeals;
    if (statAvg) statAvg.textContent = Utils.formatPercentage(avgFlip);
  }

  // ─── Scan Page ───
  async function scanPage() {
    if (!parser) {
      detectParser();
      if (!parser) {
        alert('Estate Scout: No parser found for this site.');
        return;
      }
    }

    const settings = await Utils.getSettings();
    if (!settings.apiKey) {
      alert('Estate Scout: Please set your API key in the extension popup (click the Estate Scout icon in the toolbar).');
      return;
    }

    // Set FAB to scanning state
    const fab = document.getElementById('estate-scout-fab');
    if (fab) fab.classList.add('es-scanning');

    const pageType = parser.getPageType();
    let items = [];

    if (pageType === 'detail') {
      const item = parser.extractSingleItem();
      if (item) items = [item];
    } else {
      items = parser.extractItems();
    }

    if (items.length === 0) {
      alert('Estate Scout: No items found on this page. Try navigating to an auction listing.');
      if (fab) fab.classList.remove('es-scanning');
      return;
    }

    // Limit items
    const maxItems = settings.maxItems || 20;
    items = items.slice(0, maxItems);

    scannedItems = items;
    toggleSidebar(true);
    renderItems();

    // Analyze each item via background service worker
    for (const item of items) {
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'ANALYZE_ITEM',
          item: {
            name: item.name,
            description: item.description,
            currentBid: item.currentBid,
            condition: item.condition,
            dimensions: item.dimensions,
            images: item.images,
            url: item.url
          }
        });

        if (response && response.success) {
          item.analysis = response.analysis;
          // Compute flip potential inline (avoid dependency on AIResearch in content script)
          const mid = (item.analysis.estimatedValueLow + item.analysis.estimatedValueHigh) / 2;
          item.analysis.flipPotential = item.currentBid && mid ? Math.round(((mid - item.currentBid) / item.currentBid) * 100) : null;
        } else {
          item.error = response?.error || 'Analysis failed';
        }
      } catch (err) {
        item.error = err.message || 'Failed to connect to background service';
      }

      updateItemCard(item);
      // Inject inline badge on the actual listing card
      injectInlineBadge(item);
    }

    // After all analyzed, sort inline badges by priority
    sortInlineBadges();

    // Save to scan history
    saveScanHistory(items);
    if (fab) fab.classList.remove('es-scanning');
  }

  // ─── Save Scan History ───
  async function saveScanHistory(items) {
    try {
      const result = await chrome.storage.local.get({ scanHistory: [] });
      const history = result.scanHistory;
      history.unshift({
        url: window.location.href,
        title: document.title,
        itemCount: items.length,
        hotDeals: items.filter(i => i.analysis?.flipPotential >= 100).length,
        scannedAt: Date.now()
      });
      // Keep last 50 scans
      await chrome.storage.local.set({ scanHistory: history.slice(0, 50) });
    } catch (e) {
      // Non-critical, ignore
    }
  }

  // ─── Copy Item Report ───
  function copyItemReport(item) {
    if (!item.analysis) return;
    const a = item.analysis;
    const report = [
      `📋 Estate Scout Report`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      `Item: ${item.name}`,
      `Current Bid: ${Utils.formatCurrency(item.currentBid)}`,
      `Estimated Value: ${Utils.formatCurrency(a.estimatedValueLow)} – ${Utils.formatCurrency(a.estimatedValueHigh)}`,
      `Flip Potential: ${Utils.formatPercentage(a.flipPotential)}`,
      `Confidence: ${a.confidence}`,
      ``,
      `Maker: ${a.maker}`,
      `Era: ${a.era}`,
      `Style: ${a.style}`,
      `Materials: ${a.materials}`,
      ``,
      `Notes: ${a.notes}`,
      ``,
      `Listing: ${item.url}`
    ].join('\n');

    navigator.clipboard.writeText(report).then(() => {
      const btn = document.querySelector(`[data-action="copy"][data-item-id="${item.id}"]`);
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = '✓ Copied!';
        setTimeout(() => { btn.innerHTML = orig; }, 1500);
      }
    });
  }

  // ─── Export CSV ───
  function exportCSV() {
    const analyzed = scannedItems.filter(i => i.analysis);
    if (analyzed.length === 0) {
      alert('Estate Scout: No analyzed items to export.');
      return;
    }
    const csv = Utils.itemsToCSV(analyzed);
    const dateStr = new Date().toISOString().slice(0, 10);
    Utils.downloadCSV(csv, `estate-scout-${dateStr}.csv`);
  }

  // ─── HTML Escape ───
  function escHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }

  // ─── Build Save Payload ───
  function buildSavePayload(item) {
    const a = item.analysis;
    return {
      id: `${item.source || 'unknown'}-${item.id}`,
      name: item.name,
      currentBid: item.currentBid,
      estimatedValueLow: a.estimatedValueLow,
      estimatedValueHigh: a.estimatedValueHigh,
      flipPotential: a.flipPotential,
      confidence: a.confidence,
      maker: a.maker,
      era: a.era,
      style: a.style,
      source: item.source,
      url: item.url,
      image: item.images?.[0] || '',
      notes: a.notes,
      status: 'watching',
      savedAt: new Date().toISOString(),
      auctionEnds: item.timeLeft || ''
    };
  }

  // ─── Save Item to Dashboard (via background service worker) ───
  async function saveItemToDashboard(item, btnEl) {
    if (!item.analysis) return;
    const payload = buildSavePayload(item);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SAVE_TO_DASHBOARD',
        payload
      });
      if (response && response.success) {
        if (btnEl) {
          btnEl.textContent = '✓ Saved!';
          btnEl.classList.add('es-saved');
        }
      } else {
        alert(`Save failed: ${response?.error || 'Unknown error'}`);
      }
    } catch (e) {
      alert(`Save error: ${e.message}`);
    }
  }

  // ─── Save All Hot Deals ───
  async function saveAllDeals() {
    const hotItems = scannedItems.filter(i => i.analysis && (i.analysis.flipPotential || 0) >= 50);
    if (hotItems.length === 0) {
      alert('No deals to save. Run a scan first.');
      return;
    }
    const payloads = hotItems.map(item => buildSavePayload(item));
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SAVE_ALL_TO_DASHBOARD',
        items: payloads
      });
      const btn = document.getElementById('es-save-all-btn');
      if (response && response.success) {
        if (btn) {
          btn.textContent = `✓ Saved ${response.saved} items!`;
          setTimeout(() => { btn.innerHTML = '<span>💾</span> Save All'; }, 2500);
        }
      } else {
        alert(`Save failed: ${response?.error || 'Unknown error'}`);
      }
    } catch (e) {
      alert(`Save error: ${e.message}`);
    }
  }

  // ─── Inject Inline Badge on Listing Card ───
  function injectInlineBadge(item) {
    if (!item.id) return;
    // Try all supported site selectors
    const el = document.querySelector(`#MainItmID${item.id}`) ||
               document.querySelector(`#card-${item.id}`) ||
               document.querySelector(`[data-card-key="${item.id}"]`) ||
               document.querySelector(`[data-product-id="${item.id}"]`) ||
               document.querySelector(`.c-lot-card__container:has(a[href*="/${item.id}"])`) ||
               item._element;
    if (!el) return;

    // Remove existing badge if re-scanning
    const existing = el.querySelector('.es-inline-badge');
    if (existing) existing.remove();

    if (item.error) {
      const badge = document.createElement('div');
      badge.className = 'es-inline-badge es-inline-error';
      badge.innerHTML = '⚠️ Analysis failed';
      el.style.position = 'relative';
      el.appendChild(badge);
      return;
    }

    if (!item.analysis) return;

    const fp = item.analysis.flipPotential;
    const conf = item.analysis.confidence;
    const estLow = item.analysis.estimatedValueLow;
    const estHigh = item.analysis.estimatedValueHigh;
    const mid = (estLow + estHigh) / 2;

    // Determine priority tier
    let tier, tierLabel, tierColor, tierBg, tierEmoji;
    if (fp >= 200 && conf === 'high') {
      tier = 1; tierLabel = 'BUY NOW'; tierColor = '#fff'; tierBg = '#16a34a'; tierEmoji = '🔥';
    } else if (fp >= 100) {
      tier = 2; tierLabel = 'HOT DEAL'; tierColor = '#fff'; tierBg = '#22c55e'; tierEmoji = '🔥';
    } else if (fp >= 50) {
      tier = 3; tierLabel = 'GOOD FIND'; tierColor = '#fff'; tierBg = '#eab308'; tierEmoji = '✨';
    } else if (fp >= 0) {
      tier = 4; tierLabel = 'FAIR'; tierColor = '#fff'; tierBg = '#6b7280'; tierEmoji = '';
    } else {
      tier = 5; tierLabel = 'SKIP'; tierColor = '#fff'; tierBg = '#ef4444'; tierEmoji = '';
    }

    const badge = document.createElement('div');
    badge.className = `es-inline-badge es-inline-tier-${tier}`;
    badge.dataset.flipPotential = fp || 0;
    badge.dataset.tier = tier;
    badge.innerHTML = `
      <div class="es-ib-header" style="background:${tierBg};color:${tierColor}">
        ${tierEmoji ? tierEmoji + ' ' : ''}${tierLabel}
        <span class="es-ib-flip">${fp != null ? (fp > 0 ? '+' : '') + fp + '%' : '?'}</span>
      </div>
      <div class="es-ib-body">
        <div class="es-ib-row">
          <span class="es-ib-label">Est. Value</span>
          <span class="es-ib-value">$${Math.round(estLow)} – $${Math.round(estHigh)}</span>
        </div>
        <div class="es-ib-row">
          <span class="es-ib-label">Confidence</span>
          <span class="es-ib-conf es-ib-conf-${conf}">${conf}</span>
        </div>
        ${item.analysis.maker && item.analysis.maker !== 'Unknown' ? `
        <div class="es-ib-row">
          <span class="es-ib-label">Maker</span>
          <span class="es-ib-value">${escHTML(item.analysis.maker)}</span>
        </div>` : ''}
        ${item.analysis.notes ? `
        <div class="es-ib-notes">${escHTML(item.analysis.notes.substring(0, 120))}${item.analysis.notes.length > 120 ? '...' : ''}</div>` : ''}
      </div>
    `;

    el.style.position = 'relative';
    el.appendChild(badge);

    // Add glow border for top-tier items
    if (tier <= 2) {
      el.style.boxShadow = `0 0 12px ${tierBg}40`;
      el.style.border = `2px solid ${tierBg}`;
      el.style.borderRadius = '8px';
    }
  }

  // ─── Sort/Highlight Inline Badges by Priority ───
  function sortInlineBadges() {
    // Add a summary bar at the top of the item grid
    const existingSummary = document.getElementById('es-priority-summary');
    if (existingSummary) existingSummary.remove();

    const analyzed = scannedItems.filter(i => i.analysis);
    if (analyzed.length === 0) return;

    const hotDeals = analyzed.filter(i => (i.analysis.flipPotential || 0) >= 100);
    const goodFinds = analyzed.filter(i => { const fp = i.analysis.flipPotential || 0; return fp >= 50 && fp < 100; });
    const skips = analyzed.filter(i => (i.analysis.flipPotential || 0) < 0);

    // Find the item grid container (AuctionNinja or LiveAuctioneers)
    const gridContainer = document.querySelector('.search-catalog-item') ||
                          document.querySelector('.search-catalog-item-box')?.parentElement ||
                          document.querySelector('.hui-item-card')?.parentElement;
    if (!gridContainer) return;

    const summary = document.createElement('div');
    summary.id = 'es-priority-summary';
    summary.innerHTML = `
      <div class="es-ps-inner">
        <span class="es-ps-logo">🔍 Estate Scout</span>
        <span class="es-ps-stat">📊 ${analyzed.length} analyzed</span>
        ${hotDeals.length > 0 ? `<span class="es-ps-stat es-ps-hot">🔥 ${hotDeals.length} hot deal${hotDeals.length > 1 ? 's' : ''}</span>` : ''}
        ${goodFinds.length > 0 ? `<span class="es-ps-stat es-ps-good">✨ ${goodFinds.length} good find${goodFinds.length > 1 ? 's' : ''}</span>` : ''}
        ${skips.length > 0 ? `<span class="es-ps-stat es-ps-skip">⏭ ${skips.length} skip${skips.length > 1 ? 's' : ''}</span>` : ''}
        <button class="es-ps-btn" id="es-ps-sort-btn">Sort by Value ↓</button>
        <button class="es-ps-btn" id="es-ps-filter-hot">Show Hot Only</button>
        <button class="es-ps-btn es-ps-btn-dim" id="es-ps-dim-skips">Dim Skips</button>
      </div>
    `;
    gridContainer.parentElement.insertBefore(summary, gridContainer);

    // Helper to find card element for any site
    function findCardEl(itemId) {
      const item = scannedItems.find(i => i.id === itemId);
      return document.querySelector(`#MainItmID${itemId}`) ||
             document.querySelector(`#card-${itemId}`) ||
             document.querySelector(`[data-card-key="${itemId}"]`) ||
             document.querySelector(`[data-product-id="${itemId}"]`) ||
             document.querySelector(`.c-lot-card__container:has(a[href*="/${itemId}"])`) ||
             item?._element;
    }

    // Dim skips button
    document.getElementById('es-ps-dim-skips')?.addEventListener('click', () => {
      const skipItems = scannedItems.filter(i => (i.analysis?.flipPotential || 0) < 0);
      skipItems.forEach(item => {
        const el = findCardEl(item.id);
        if (el) {
          el.style.opacity = el.style.opacity === '0.3' ? '1' : '0.3';
        }
      });
    });

    // Filter hot only
    document.getElementById('es-ps-filter-hot')?.addEventListener('click', () => {
      const btn = document.getElementById('es-ps-filter-hot');
      const isFiltered = btn.dataset.filtered === 'true';
      scannedItems.forEach(item => {
        const el = findCardEl(item.id);
        if (!el) return;
        if (isFiltered) {
          el.style.display = '';
        } else {
          const fp = item.analysis?.flipPotential || 0;
          el.style.display = fp >= 100 ? '' : 'none';
        }
      });
      btn.dataset.filtered = isFiltered ? 'false' : 'true';
      btn.textContent = isFiltered ? 'Show Hot Only' : 'Show All';
    });

    // Sort by value button
    document.getElementById('es-ps-sort-btn')?.addEventListener('click', () => {
      // Try each site's grid structure
      let parent, boxes;
      // AuctionNinja
      parent = document.querySelector('.search-catalog-item');
      if (parent) {
        boxes = [...parent.querySelectorAll('.search-catalog-item-box[id^="MainItmID"]')];
      }
      // LiveAuctioneers
      if (!boxes?.length) {
        parent = document.querySelector('.hui-item-card')?.parentElement;
        if (parent) boxes = [...parent.querySelectorAll('.hui-item-card[data-card-key]')];
      }
      // Invaluable
      if (!boxes?.length) {
        parent = document.querySelector('.search-lot')?.parentElement;
        if (parent) boxes = [...parent.querySelectorAll('.search-lot')];
      }
      // Catawiki
      if (!boxes?.length) {
        parent = document.querySelector('.c-lot-card__container')?.parentElement;
        if (parent) boxes = [...parent.querySelectorAll('.c-lot-card__container')];
      }
      // Chairish
      if (!boxes?.length) {
        parent = document.querySelector('.js-product[data-product-id]')?.parentElement;
        if (parent) boxes = [...parent.querySelectorAll('.js-product[data-product-id]')];
      }
      if (!parent || !boxes) return;
      function getCardId(el) {
        return el.dataset?.cardKey || el.dataset?.productId ||
               el.id?.replace('MainItmID', '') ||
               el.querySelector('a[href*="/l/"]')?.href?.match(/\/l\/(\d+)/)?.[1] ||
               el.querySelector('a[href*="auction-lot"]')?.href?.match(/-(\w+)$/)?.[1] || '';
      }
      boxes.sort((a, b) => {
        const aItem = scannedItems.find(i => i.id === getCardId(a));
        const bItem = scannedItems.find(i => i.id === getCardId(b));
        const aFp = aItem?.analysis?.flipPotential || -9999;
        const bFp = bItem?.analysis?.flipPotential || -9999;
        return bFp - aFp;
      });
      boxes.forEach(box => parent.appendChild(box));
    });
  }

  // ─── Initialize ───
  function init() {
    detectParser();
    if (!parser) return; // Not on a supported site

    const sidebar = createSidebar();
    const fab = createFAB();

    // FAB click → open sidebar & scan
    fab.addEventListener('click', () => {
      if (!sidebarOpen) toggleSidebar(true);
      scanPage();
    });

    // Sidebar buttons
    document.getElementById('es-close-btn')?.addEventListener('click', () => toggleSidebar(false));
    document.getElementById('es-scan-btn')?.addEventListener('click', scanPage);
    document.getElementById('es-export-btn')?.addEventListener('click', exportCSV);
    document.getElementById('es-save-all-btn')?.addEventListener('click', saveAllDeals);
    document.getElementById('es-settings-link')?.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' });
    });

    // Listen for messages from popup/background
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.type === 'TRIGGER_SCAN') {
        scanPage();
        sendResponse({ ok: true });
      } else if (msg.type === 'TOGGLE_SIDEBAR') {
        toggleSidebar();
        sendResponse({ ok: true });
      }
    });

    // Auto-scan if enabled
    Utils.getSettings().then(settings => {
      if (settings.autoScan) {
        setTimeout(scanPage, 1500);
      }
    });
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
