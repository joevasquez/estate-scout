# Dashboard Integration Brief

## Part 1: Extension Sidebar Spacing Fix
File: `content/content.css`

Increase padding/spacing throughout the sidebar:
- Sidebar overall padding: increase from current to 16px
- Card items: add more padding (12px -> 16px), increase gap between cards
- Stats bar: more breathing room
- Header: slightly more padding
- Item summary thumbnails: bit more margin
- Detail sections: more line spacing
- Footer: more padding
- FAB button: slightly larger

## Part 2: Save to Dashboard Button
File: `content/content.js`

Add a "Save to Dashboard" button on each item card (next to Copy Report).
When clicked, sends the item data to the dashboard API via POST.

Also add a "Save All Deals" button in the sidebar header that saves all hot deals at once.

## Part 3: Dashboard API Endpoint
File: `~/projects/openclaw-dashboard/server.py`

Add these endpoints:
- `POST /api/estate-scout/save` — Save an item find
- `GET /api/estate-scout/finds` — Get all saved finds
- `DELETE /api/estate-scout/finds/<id>` — Delete a saved find
- `PUT /api/estate-scout/finds/<id>` — Update status (watching/bid/won/passed)

Storage: JSON file at `memory/estate-scout-finds.json`

Item schema:
```json
{
  "id": "unique-id",
  "name": "Item name",
  "currentBid": 99,
  "estimatedValueLow": 800,
  "estimatedValueHigh": 1200,
  "flipPotential": 450,
  "confidence": "high",
  "maker": "Yayoi Kusama",
  "source": "auctionninja",
  "url": "https://...",
  "image": "https://...",
  "notes": "AI analysis notes",
  "status": "watching",
  "savedAt": "2026-04-05T10:00:00Z",
  "auctionEnds": ""
}
```

## Part 4: Dashboard UI - Estate Scout Finds Panel
File: `~/projects/openclaw-dashboard/templates/index.html` and `static/js/app.js`

Replace the existing "Art Scout — Auction Finds" card content with an upgraded
"Estate Scout" panel that shows saved finds from the extension.

Features:
- Grid of saved finds with images, prices, flip potential badges
- Status filters: All / Watching / Bid / Won / Passed
- Sort by: flip potential, price, date saved
- Click to open listing URL
- Status toggle buttons (watching → bid → won/passed)
- Delete button
- Total portfolio value estimate
