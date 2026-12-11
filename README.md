# supstealer.com

Personal web presence for **supstealer.com**, deployed on Cloudflare Workers & Cloudflare Pages.

## Projects Included

### 1. Main Navigation Portal (`https://supstealer.com`)
- **Path**: `public/`, `src/worker.js`, `cloudflare.config.ts`
- **Style**: Moonshot AI–inspired pure-obsidian (`#000000`) dark navigation portal.
- **Highlights**:
  - Real-time WebGL GLSL optical eclipse refraction lens hero with chromatic dispersion marquee (`public/eclipse.js`).
  - Interactive command & multi-engine search box (`站内直达`, `Google`, `Kimi`, `Bing`, `GitHub`, `Perplexity`) with live fuzzy bookmark suggestions and direct URL launch.
  - Connected Cloudflare spaces (`start.supstealer.com`, `jp.supstealer.com`, `jp-sync.supstealer.com`, `lecture-2-0.pages.dev`).
  - 3-slide vertical progress showcase with 3D perspective tilt panel, 46 curated bookmarks across 6 categories, favorites/custom CRUD (`localStorage`), JSON import/export, 3 interactive Canvas widgets, and lunar horizon glow footer.
- **Local preview**:
  ```bash
  npm run dev
  ```

### 2. Start Page (`https://start.supstealer.com`)
- **Path**: `start/`
- **Style**: Interactive 3D cyber-HUD start page inspired by Frederico Ferreira's *Coin Flip* motion study.
- **Highlights**:
  - Self-hosted Three.js PBR 3D stage with 4 sculpted artifacts (`01 BTC-2009` silver coin with 120 physical reeded rim ridges, `02 SD-256` angled Extreme Pro 256GB SD card, `03 TORUS-CORE` concentric void portal ring, `04 CUBE-NODE` iridescent wireframe cage + luminous core).
  - Custom GLSL post-processing shader (horizontal scanline tearing, chromatic aberration, electric cyan `#66FFFF` hologram glitch burst, white-flash strobe cut).
  - Real-time 3D-to-2D projected cyber-HUD tracking brackets and live coordinates (`start/scene.js`, `start/textures.js`).
  - Functional bottom command dock with multi-engine search, direct URL open, customizable quick links (`localStorage`), and keyboard shortcuts (`/`, `⌘K`, `Space`, `G`, `1–4`).

### 3. Crypto Trading Analytics (`https://coin.supstealer.com`)
- **Path**: `coin/` (`coin/public/`, `coin/src/worker.js`, `coin/cloudflare.config.ts`)
- **Style**: Pure-white (`#FFFFFF`) daylight twin of `supstealer.com`'s Moonshot aesthetic, built charts-first for Binance futures/spot trading review.
- **Highlights**:
  - Daylight WebGL optical crystal refraction lens banner (`coin/public/eclipse-light.js`) and light-mode Moonshot floating ring cursor.
  - Multi-timeframe analysis across **24H (`24小时`)**, **Week (`周`)**, **Month (`月`)**, **Quarter (`季度`)**, and **All (`全部`)**, with period stepping (`‹` / `›`), natural day/week/month/quarter selectors, and cross-chart symbol/sector filtering.
  - 8 self-hosted Apache ECharts panels: Cumulative Equity + Underwater Drawdown (with Gross vs Net toggle), Period PnL & Volume Dynamics, Asset Sector & Long/Short Attribution, Symbol Diverging Leaderboard (click-to-filter), 24H Intraday UTC+8 Profile, Daily PnL Calendar Heatmap (click-to-drill into 24H), Fee Friction & Maker/Taker Structure, and Per-Order PnL Distribution Histogram.
  - Client-side recurring Binance `.xlsx` / `.xls` / `.csv` / `.json` drag-and-drop import powered by self-hosted SheetJS (`coin/public/vendor/xlsx.full.min.js`), automatic Trade-ID deduplicated incremental merging, IndexedDB local persistence, and CSV/JSON export.
