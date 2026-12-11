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

## Standalone Sub-Projects
- **Crypto Trading Analytics (`https://coin.supstealer.com`)**: Maintained in its own standalone project directory (`D:\coin.supstealer.com`, Cloudflare Worker `supstealer-coin`).
