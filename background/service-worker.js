/* Estate Scout - Background Service Worker (Manifest V3) */

// ─── AI Prompt Builder ───
function buildPrompt(item) {
  return `You are an expert antiques and estate sale appraiser. Analyze this auction item and provide a market value estimate.

ITEM DETAILS:
- Name: ${item.name || 'Unknown'}
- Description: ${item.description || 'No description'}
- Current Bid: ${item.currentBid ? '$' + item.currentBid : 'No bids yet'}
- Condition: ${item.condition || 'Not specified'}
- Dimensions: ${item.dimensions || 'Not specified'}

Respond in EXACTLY this JSON format (no markdown, no code blocks, just raw JSON):
{
  "maker": "identified maker/artist/brand or 'Unknown'",
  "era": "approximate era/decade",
  "style": "design style or category",
  "materials": "identified materials",
  "raritySignals": ["signal1", "signal2"],
  "estimatedValueLow": <number in dollars>,
  "estimatedValueHigh": <number in dollars>,
  "confidence": "high|medium|low",
  "confidenceReason": "brief explanation of confidence level",
  "comparables": [
    {"description": "comparable item 1", "soldPrice": <number>, "source": "source"},
    {"description": "comparable item 2", "soldPrice": <number>, "source": "source"}
  ],
  "searchQueries": ["eBay search query 1", "search query 2"],
  "notes": "brief analysis notes"
}`;
}

// ─── Claude API Call (via OpenClaw local proxy to avoid CORS) ───
async function callClaude(apiKey, item) {
  // Try OpenClaw local proxy first (no CORS issues), fall back to direct API
  const openclawUrl = 'http://127.0.0.1:18789/v1/chat/completions';
  const openclawToken = await getOpenClawToken();

  if (openclawToken) {
    try {
      const response = await fetch(openclawUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openclawToken}`
        },
        body: JSON.stringify({
          model: 'anthropic/claude-sonnet-4-20250514',
          max_tokens: 1024,
          messages: [{ role: 'user', content: buildPrompt(item) }]
        })
      });

      if (response.ok) {
        const data = await response.json();
        return data.choices[0].message.content;
      }
    } catch (e) {
      // OpenClaw not available, fall back to direct API
      console.log('OpenClaw proxy unavailable, falling back to direct API:', e.message);
    }
  }

  // Direct Anthropic API fallback
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: buildPrompt(item)
      }]
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Claude API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  return data.content[0].text;
}

// ─── Get OpenClaw Token ───
async function getOpenClawToken() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ openclawToken: '' }, (result) => {
      resolve(result.openclawToken || null);
    });
  });
}

// ─── OpenAI API Call ───
async function callOpenAI(apiKey, item) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{
        role: 'user',
        content: buildPrompt(item)
      }],
      max_tokens: 1024,
      temperature: 0.3
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// ─── Parse AI Response ───
function parseAIResponse(text) {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

  const parsed = JSON.parse(cleaned);
  return {
    maker: parsed.maker || 'Unknown',
    era: parsed.era || 'Unknown',
    style: parsed.style || 'Unknown',
    materials: parsed.materials || 'Unknown',
    raritySignals: Array.isArray(parsed.raritySignals) ? parsed.raritySignals : [],
    estimatedValueLow: Number(parsed.estimatedValueLow) || 0,
    estimatedValueHigh: Number(parsed.estimatedValueHigh) || 0,
    confidence: ['high', 'medium', 'low'].includes(parsed.confidence) ? parsed.confidence : 'low',
    confidenceReason: parsed.confidenceReason || '',
    comparables: Array.isArray(parsed.comparables) ? parsed.comparables : [],
    searchQueries: Array.isArray(parsed.searchQueries) ? parsed.searchQueries : [],
    notes: parsed.notes || ''
  };
}

// ─── Get Settings ───
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get({
      apiKey: '',
      apiProvider: 'claude',
      dealThreshold: 50,
      autoScan: false,
      maxItems: 20
    }, resolve);
  });
}

// ─── Message Handler ───
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'ANALYZE_ITEM') {
    handleAnalyzeItem(msg.item).then(sendResponse);
    return true; // Keep message channel open for async response
  }

  if (msg.type === 'OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage();
    return false;
  }

  if (msg.type === 'TEST_API') {
    handleTestAPI(msg.apiKey, msg.apiProvider).then(sendResponse);
    return true;
  }

  if (msg.type === 'GET_SETTINGS') {
    getSettings().then(sendResponse);
    return true;
  }

  if (msg.type === 'SAVE_TO_DASHBOARD') {
    handleSaveToDashboard(msg.payload).then(sendResponse);
    return true;
  }

  if (msg.type === 'SAVE_ALL_TO_DASHBOARD') {
    handleSaveAllToDashboard(msg.items).then(sendResponse);
    return true;
  }
});

// ─── Dashboard Save Handler ───
const DASHBOARD_API = 'https://dashboard.joevasquez.com/api/estate-scout';

async function handleSaveToDashboard(payload) {
  try {
    const resp = await fetch(`${DASHBOARD_API}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (resp.ok) {
      return { success: true };
    } else {
      const err = await resp.text();
      return { success: false, error: `Dashboard error (${resp.status}): ${err}` };
    }
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function handleSaveAllToDashboard(items) {
  let saved = 0, errors = 0;
  for (const payload of items) {
    const result = await handleSaveToDashboard(payload);
    if (result.success) saved++;
    else errors++;
  }
  return { success: true, saved, errors };
}

// ─── Analyze Item Handler ───
async function handleAnalyzeItem(item) {
  try {
    const settings = await getSettings();

    if (!settings.apiKey) {
      return { success: false, error: 'No API key configured. Open Estate Scout settings.' };
    }

    let rawResponse;
    if (settings.apiProvider === 'openai') {
      rawResponse = await callOpenAI(settings.apiKey, item);
    } else {
      rawResponse = await callClaude(settings.apiKey, item);
    }

    const analysis = parseAIResponse(rawResponse);
    return { success: true, analysis };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// ─── Test API Connection ───
async function handleTestAPI(apiKey, apiProvider) {
  try {
    const testItem = {
      name: 'Test Item - Victorian Side Table',
      description: 'Carved mahogany side table, circa 1880',
      currentBid: 50,
      condition: 'Good',
      dimensions: '24" x 18" x 28"'
    };

    let rawResponse;
    if (apiProvider === 'openai') {
      rawResponse = await callOpenAI(apiKey, testItem);
    } else {
      rawResponse = await callClaude(apiKey, testItem);
    }

    parseAIResponse(rawResponse); // Validate response
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// ─── Install Handler ───
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      apiKey: '',
      apiProvider: 'claude',
      dealThreshold: 50,
      autoScan: false,
      maxItems: 20,
      scanHistory: [],
      watchlist: [],
      openclawToken: 'e4d11a95dded4c80170ab3bbeee42a59c9f18b9d093554d8'
    });
  } else if (details.reason === 'update') {
    // Ensure OpenClaw token is set on updates too
    chrome.storage.local.get({ openclawToken: '' }, (result) => {
      if (!result.openclawToken) {
        chrome.storage.local.set({
          openclawToken: 'e4d11a95dded4c80170ab3bbeee42a59c9f18b9d093554d8'
        });
      }
    });
  }
});
