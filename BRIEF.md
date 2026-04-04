# Estate Scout - Chrome Extension MVP

## What It Does
A Chrome extension that acts as an AI-powered research assistant for estate sale browsing. When a user is on AuctionNinja (and similar auction sites), it analyzes items on the page and provides real-time market value estimates, flip potential, and comparable sales data.

## Core MVP Features

### 1. Page Detection & Item Extraction
- Content script detects when user is on supported auction sites (AuctionNinja first, then expandable)
- Extracts item names, descriptions, current bid prices, images, condition, dimensions
- Works on both listing pages (multiple items) and individual item detail pages

### 2. AI-Powered Research (per item)
- Takes extracted item info and runs it through Claude API (or OpenAI)
- AI identifies: maker/artist, era, style, materials, rarity signals
- Generates search queries for comparable sales

### 3. Comp Research
- Searches eBay sold listings (via eBay Browse API or web scraping)
- Checks known price databases (Invaluable, LiveAuctioneers past results)
- Returns estimated market value range

### 4. UI Overlay
- Sidebar panel that slides in from the right
- Shows each item with:
  - Current bid vs estimated market value
  - Flip potential score (percentage gain)
  - Confidence level (high/medium/low based on comp quality)
  - Key comps found
  - "Hot Deal" badge for items significantly undervalued
- Click any item to expand full research report

### 5. Quick Actions
- "Analyze This Item" button on individual item pages
- "Scan All Items" on listing pages
- Copy research report to clipboard
- Export finds to CSV

## Tech Stack
- **Manifest V3** Chrome Extension
- **Content Script**: Parses auction pages, injects UI overlay
- **Background Service Worker**: Handles API calls to AI + comp sources
- **Popup**: Quick settings, API key input, scan history
- **Options Page**: Configure API keys, set alert thresholds, manage watchlist
- **Storage**: chrome.storage.local for settings, recent scans, watchlist

## Supported Sites (MVP)
- auctionninja.com (primary)
- Structure it so adding new sites = adding a new parser module

## API Strategy
- User provides their own API key (Claude or OpenAI) in extension settings
- AI does the heavy lifting: item identification + value estimation
- For comps: scrape publicly available sold prices or use free API tiers

## File Structure
```
estate-scout/
├── manifest.json
├── background/
│   └── service-worker.js      # API calls, comp research logic
├── content/
│   ├── content.js             # Page parsing + UI injection
│   ├── content.css            # Sidebar overlay styles
│   └── parsers/
│       └── auctionninja.js    # Site-specific parser
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── options/
│   ├── options.html
│   ├── options.js
│   └── options.css
├── shared/
│   ├── ai-research.js         # AI prompt construction + response parsing
│   ├── comp-search.js         # Price comparison logic
│   └── utils.js               # Shared utilities
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## Design Notes
- Dark theme sidebar to not clash with auction sites
- Minimal, clean UI - think Bloomberg terminal meets estate sale
- Color coding: green = great deal, yellow = decent, red = overpriced
- Loading states for each item as research completes
- Mobile-friendly popup for quick checks

## Privacy
- API keys stored locally only
- No data sent to any server except the AI API the user configures
- No tracking, no analytics
- All processing happens client-side except AI calls
