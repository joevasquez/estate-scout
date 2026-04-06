# 🔍 Estate Scout — Chrome Extension

AI-powered research assistant for estate sale and auction browsing. Analyzes items in real-time, estimates market value, and identifies undervalued deals with flip potential.

## What It Does

When you browse auction and estate sale sites, Estate Scout:

- **Scans listings** and extracts item data (name, bid, description, images)
- **Analyzes each item** via AI (Claude or OpenAI) — identifies maker, era, style, rarity
- **Estimates market value** with comparable sales data
- **Color-codes deals** with priority badges directly on the page
- **Saves finds** to your personal dashboard for tracking

## Supported Sites (8)

| Site | Type | What It Parses |
|------|------|----------------|
| [AuctionNinja](https://www.auctionninja.com) | Estate Auctions | Listing grids + detail pages |
| [LiveAuctioneers](https://www.liveauctioneers.com) | Auction Aggregator | Item cards + detail pages |
| [Invaluable](https://www.invaluable.com) | Auction Aggregator | Search results + lot details |
| [Catawiki](https://www.catawiki.com) | Curated Auctions | Lot card grids + detail pages |
| [Chairish](https://www.chairish.com) | Fixed-Price Marketplace | Product grids + detail pages |
| [1stDibs](https://www.1stdibs.com) | Luxury Marketplace | Search tiles + product pages |
| [EstateSales.net](https://www.estatesales.net) | Sale Directory | Sale listings + photo galleries |
| [BlackRock Galleries](https://www.blackrockgalleries.com) | Estate Auctions | Same platform as AuctionNinja |

Adding a new site = adding one parser file in `content/parsers/`.

## Features

### Sidebar Panel
- **Scan All Items** on listing pages or **Analyze Item** on detail pages
- Dark-themed slide-in sidebar with item cards
- Expand any item for full AI research report
- Comparable sales, eBay research links
- Export to CSV

### Inline Priority Badges
Badges injected directly onto listing page cards:
- 🟢 **BUY NOW** — 200%+ flip potential, high confidence
- 🟢 **HOT DEAL** — 100%+ flip potential
- 🟡 **GOOD FIND** — 50%+ flip potential
- ⚪ **FAIR** — Low margin
- 🔴 **SKIP** — Overpriced

### Listing Page Controls
- **Sort by Value** — Reorders cards by flip potential
- **Show Hot Only** — Hides everything except deals
- **Dim Skips** — Fades low-value items to 30% opacity

### Dashboard Integration
- **Save to Dashboard** button on each item
- **Save All** button saves all good finds at once
- Integrates with [Athena Dashboard](https://github.com/joevasquez/athena-dashboard) for portfolio tracking
- Status management: Watching → Bid → Won / Passed

## Install

1. Clone this repo
2. Open Chrome → `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** → select the repo folder
5. Click the Estate Scout icon → enter your Claude or OpenAI API key
6. Browse any supported site and click **Scout Deals**

## Project Structure

```
estate-scout/
├── manifest.json                         # Manifest V3 config (8 sites)
├── background/
│   └── service-worker.js                 # AI API calls, dashboard saves
├── content/
│   ├── content.js                        # Sidebar, FAB, inline badges, scan logic
│   ├── content.css                       # Dark theme styles
│   └── parsers/
│       ├── auctionninja.js               # AuctionNinja + BlackRock Galleries
│       ├── liveauctioneers.js            # LiveAuctioneers
│       ├── invaluable.js                 # Invaluable
│       ├── catawiki.js                   # Catawiki
│       ├── chairish.js                   # Chairish
│       ├── firstdibs.js                  # 1stDibs
│       └── estatesales.js               # EstateSales.net
├── popup/
│   ├── popup.html / popup.js / popup.css # Settings (API key, provider)
├── options/
│   ├── options.html / options.js / options.css  # Advanced settings
├── shared/
│   ├── utils.js                          # Formatting, CSV export, deal ratings
│   ├── ai-research.js                    # AI prompt construction
│   └── comp-search.js                    # Price comparison helpers
└── icons/
    ├── icon16.png / icon48.png / icon128.png
```

## How It Works

1. **Content script** loads on supported sites, detects the site via `ParserRegistry`
2. **Parser** extracts items from the page DOM (each site has its own parser)
3. **User clicks Scout Deals** → items sent to background service worker
4. **Service worker** calls Claude/OpenAI API with item details
5. **AI returns** maker ID, estimated value range, confidence, comparable sales
6. **Content script** renders results in sidebar + injects inline badges on cards
7. **Save button** sends finds to dashboard API via service worker

## Adding a New Site

Create `content/parsers/yoursite.js`:

```javascript
const YourSiteParser = {
  name: 'YourSite',
  hostname: 'yoursite.com',
  matches(url) { /* return true if URL matches */ },
  getPageType() { /* return 'listing' | 'detail' | 'unknown' */ },
  extractItems() { /* return array of item objects from listing page */ },
  extractSingleItem() { /* return single item object from detail page */ }
};

// Register
if (typeof window !== 'undefined') {
  window.YourSiteParser = YourSiteParser;
  if (!window.ParserRegistry) {
    window.ParserRegistry = {
      parsers: [],
      register(p) { this.parsers.push(p); },
      getParser(url) { return this.parsers.find(p => p.matches(url)) || null; }
    };
  }
  window.ParserRegistry.register(YourSiteParser);
}
```

Then add your site to `manifest.json` content_scripts and host_permissions.

## Tech Stack

- Chrome Extension Manifest V3
- Vanilla JavaScript (no frameworks)
- Claude API or OpenAI API (user provides key)
- Dark theme UI with CSS custom properties

## Privacy

- API keys stored locally in Chrome storage only
- No data sent anywhere except the AI API you configure
- No tracking, no analytics
- Dashboard saves go to your self-hosted dashboard only

## License

MIT
