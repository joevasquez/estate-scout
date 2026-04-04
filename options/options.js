/* Estate Scout - Options Page Script */

document.addEventListener('DOMContentLoaded', async () => {
  const radioClaude = document.getElementById('radio-claude');
  const radioOpenAI = document.getElementById('radio-openai');
  const apiKeyInput = document.getElementById('api-key');
  const apiMsg = document.getElementById('api-msg');
  const dealThresholdSlider = document.getElementById('deal-threshold');
  const dealThresholdValue = document.getElementById('deal-threshold-value');
  const maxItemsSlider = document.getElementById('max-items');
  const maxItemsValue = document.getElementById('max-items-value');
  const autoScanCheckbox = document.getElementById('auto-scan');

  let keyVisible = false;

  // ─── Load Settings ───
  const settings = await new Promise(resolve => {
    chrome.storage.local.get({
      apiKey: '',
      apiProvider: 'claude',
      dealThreshold: 50,
      autoScan: false,
      maxItems: 20,
      scanHistory: []
    }, resolve);
  });

  // Populate
  if (settings.apiProvider === 'openai') {
    radioOpenAI.checked = true;
  } else {
    radioClaude.checked = true;
  }
  apiKeyInput.value = settings.apiKey;
  dealThresholdSlider.value = settings.dealThreshold;
  dealThresholdValue.textContent = settings.dealThreshold + '%';
  maxItemsSlider.value = settings.maxItems;
  maxItemsValue.textContent = settings.maxItems;
  autoScanCheckbox.checked = settings.autoScan;
  renderHistory(settings.scanHistory);

  // ─── Slider Updates ───
  dealThresholdSlider.addEventListener('input', () => {
    dealThresholdValue.textContent = dealThresholdSlider.value + '%';
  });
  dealThresholdSlider.addEventListener('change', () => {
    chrome.storage.local.set({ dealThreshold: parseInt(dealThresholdSlider.value) });
  });

  maxItemsSlider.addEventListener('input', () => {
    maxItemsValue.textContent = maxItemsSlider.value;
  });
  maxItemsSlider.addEventListener('change', () => {
    chrome.storage.local.set({ maxItems: parseInt(maxItemsSlider.value) });
  });

  // ─── Auto-scan Toggle ───
  autoScanCheckbox.addEventListener('change', () => {
    chrome.storage.local.set({ autoScan: autoScanCheckbox.checked });
  });

  // ─── Key Visibility ───
  document.getElementById('toggle-vis').addEventListener('click', () => {
    keyVisible = !keyVisible;
    apiKeyInput.type = keyVisible ? 'text' : 'password';
  });

  // ─── Save API Settings ───
  document.getElementById('save-api').addEventListener('click', () => {
    const provider = document.querySelector('input[name="provider"]:checked').value;
    const key = apiKeyInput.value.trim();
    chrome.storage.local.set({ apiProvider: provider, apiKey: key }, () => {
      showMsg('Settings saved successfully.', 'success');
    });
  });

  // ─── Test API ───
  document.getElementById('test-api').addEventListener('click', async () => {
    const provider = document.querySelector('input[name="provider"]:checked').value;
    const key = apiKeyInput.value.trim();
    if (!key) {
      showMsg('Please enter an API key first.', 'error');
      return;
    }

    showMsg('Testing connection...', 'info');

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'TEST_API',
        apiKey: key,
        apiProvider: provider
      });

      if (response && response.success) {
        showMsg('Connection successful! Your API key is valid.', 'success');
      } else {
        showMsg(`Connection failed: ${response?.error || 'Unknown error'}`, 'error');
      }
    } catch (err) {
      showMsg(`Error: ${err.message}`, 'error');
    }
  });

  // ─── Clear History ───
  document.getElementById('clear-history').addEventListener('click', () => {
    if (confirm('Clear all scan history?')) {
      chrome.storage.local.set({ scanHistory: [] }, () => {
        renderHistory([]);
      });
    }
  });

  // ─── Export History ───
  document.getElementById('export-history').addEventListener('click', () => {
    chrome.storage.local.get({ scanHistory: [] }, (result) => {
      const history = result.scanHistory;
      if (history.length === 0) {
        showMsg('No history to export.', 'info');
        return;
      }

      const headers = ['URL', 'Title', 'Items', 'Hot Deals', 'Date'];
      const rows = history.map(scan => {
        const date = new Date(scan.scannedAt).toLocaleString();
        return [scan.url, scan.title, scan.itemCount, scan.hotDeals, date]
          .map(v => `"${String(v || '').replace(/"/g, '""')}"`);
      });

      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `estate-scout-history-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    });
  });

  // ─── Helpers ───
  function showMsg(text, type) {
    apiMsg.textContent = text;
    apiMsg.className = `form-message ${type}`;
    if (type === 'success') {
      setTimeout(() => { apiMsg.textContent = ''; apiMsg.className = 'form-message'; }, 4000);
    }
  }

  function renderHistory(history) {
    const container = document.getElementById('history-container');
    if (!history || history.length === 0) {
      container.innerHTML = '<div class="empty-state">No scan history yet. Visit an auction page and click Scan!</div>';
      return;
    }

    container.innerHTML = history.map(scan => {
      const date = new Date(scan.scannedAt);
      const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const title = scan.title || scan.url;
      return `
        <div class="history-row">
          <div class="history-row-left">
            <div class="history-row-title">${escHTML(title)}</div>
            <div class="history-row-meta">${scan.itemCount} items · ${dateStr}</div>
          </div>
          ${scan.hotDeals > 0 ? `<div class="history-row-deals">🔥 ${scan.hotDeals} deals</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function escHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str || '');
    return div.innerHTML;
  }
});
