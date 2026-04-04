/* Estate Scout - Popup Script */

document.addEventListener('DOMContentLoaded', async () => {
  const apiKeyInput = document.getElementById('api-key-input');
  const apiMessage = document.getElementById('api-message');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const toggleClaude = document.getElementById('toggle-claude');
  const toggleOpenAI = document.getElementById('toggle-openai');

  let currentProvider = 'claude';
  let keyVisible = false;

  // ─── Load Settings ───
  const settings = await new Promise(resolve => {
    chrome.storage.local.get({
      apiKey: '',
      apiProvider: 'claude',
      scanHistory: []
    }, resolve);
  });

  currentProvider = settings.apiProvider;
  apiKeyInput.value = settings.apiKey;
  updateProviderToggle();
  updateStatus(settings.apiKey);
  renderHistory(settings.scanHistory);

  // ─── Provider Toggle ───
  toggleClaude.addEventListener('click', () => {
    currentProvider = 'claude';
    updateProviderToggle();
    chrome.storage.local.set({ apiProvider: 'claude' });
  });

  toggleOpenAI.addEventListener('click', () => {
    currentProvider = 'openai';
    updateProviderToggle();
    chrome.storage.local.set({ apiProvider: 'openai' });
  });

  function updateProviderToggle() {
    toggleClaude.classList.toggle('active', currentProvider === 'claude');
    toggleOpenAI.classList.toggle('active', currentProvider === 'openai');
    apiKeyInput.placeholder = currentProvider === 'claude'
      ? 'sk-ant-api03-...'
      : 'sk-...';
  }

  // ─── API Key Visibility ───
  document.getElementById('toggle-key-vis').addEventListener('click', () => {
    keyVisible = !keyVisible;
    apiKeyInput.type = keyVisible ? 'text' : 'password';
  });

  // ─── Save Key ───
  document.getElementById('btn-save-key').addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    chrome.storage.local.set({ apiKey: key }, () => {
      showMessage('API key saved.', 'success');
      updateStatus(key);
    });
  });

  // ─── Test Connection ───
  document.getElementById('btn-test-key').addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showMessage('Please enter an API key first.', 'error');
      return;
    }

    showMessage('Testing connection...', 'info');

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'TEST_API',
        apiKey: key,
        apiProvider: currentProvider
      });

      if (response && response.success) {
        showMessage('Connection successful! API is working.', 'success');
        chrome.storage.local.set({ apiKey: key });
        updateStatus(key);
      } else {
        showMessage(`Failed: ${response?.error || 'Unknown error'}`, 'error');
      }
    } catch (err) {
      showMessage(`Error: ${err.message}`, 'error');
    }
  });

  // ─── Scan Current Page ───
  document.getElementById('btn-scan').addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_SCAN' });
        window.close();
      }
    } catch (err) {
      showMessage('Navigate to an auction page first.', 'error');
    }
  });

  // ─── Toggle Sidebar ───
  document.getElementById('btn-toggle-sidebar').addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_SIDEBAR' });
        window.close();
      }
    } catch (err) {
      showMessage('Navigate to an auction page first.', 'error');
    }
  });

  // ─── Open Options ───
  document.getElementById('open-options').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // ─── Helpers ───
  function updateStatus(apiKey) {
    if (apiKey) {
      statusDot.className = 'status-dot connected';
      statusText.textContent = `${currentProvider === 'claude' ? 'Claude' : 'OpenAI'} API key configured`;
    } else {
      statusDot.className = 'status-dot warning';
      statusText.textContent = 'No API key — set one below';
    }
  }

  function showMessage(text, type) {
    apiMessage.textContent = text;
    apiMessage.className = `form-message ${type}`;
    if (type === 'success') {
      setTimeout(() => { apiMessage.textContent = ''; }, 3000);
    }
  }

  function renderHistory(history) {
    const list = document.getElementById('history-list');
    if (!history || history.length === 0) {
      list.innerHTML = '<div class="empty-history">No scans yet</div>';
      return;
    }

    list.innerHTML = history.slice(0, 10).map(scan => {
      const date = new Date(scan.scannedAt);
      const timeStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="history-item">
          <div class="history-item-left">
            <div class="history-item-title">${escHTML(scan.title || scan.url)}</div>
            <div class="history-item-meta">${scan.itemCount} items · ${timeStr}</div>
          </div>
          ${scan.hotDeals > 0
            ? `<div class="history-item-deals">🔥 ${scan.hotDeals}</div>`
            : ''
          }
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
