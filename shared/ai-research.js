/* Estate Scout - AI Research Module */

const AIResearch = {
  buildPrompt(item) {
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
  },

  async callClaude(apiKey, item) {
    const prompt = this.buildPrompt(item);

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
          content: prompt
        }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Claude API error (${response.status}): ${err}`);
    }

    const data = await response.json();
    const text = data.content[0].text;
    return this.parseResponse(text);
  },

  async callOpenAI(apiKey, item) {
    const prompt = this.buildPrompt(item);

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
          content: prompt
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
    const text = data.choices[0].message.content;
    return this.parseResponse(text);
  },

  parseResponse(text) {
    let cleaned = text.trim();
    // Strip markdown code fences if present
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

    try {
      const parsed = JSON.parse(cleaned);
      // Validate and normalize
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
    } catch (e) {
      throw new Error('Failed to parse AI response: ' + e.message);
    }
  },

  computeFlipPotential(currentBid, analysis) {
    if (!currentBid || !analysis.estimatedValueLow) return null;
    const midEstimate = (analysis.estimatedValueLow + analysis.estimatedValueHigh) / 2;
    return Math.round(((midEstimate - currentBid) / currentBid) * 100);
  }
};

if (typeof window !== 'undefined') {
  window.AIResearch = AIResearch;
}
