# supstealer.com

Personal web presence for **supstealer.com**, deployed on Cloudflare Workers & Cloudflare Pages.

## Projects Included

### 1. Main Navigation Portal (`https://supstealer.com`)
- **Path**: `public/`, `src/worker.js`, `cloudflare.config.ts`
- **Style**: Minimalist pure-obsidian (`#000000`) dark navigation portal (`supstealer`).
- **Highlights**:
  - Real-time WebGL GLSL translucent organic 3D Worm optical refraction lens hero (inspired by *Worm Motion Study*) over scrolling `supstealer` typography, with cosmic `+` stars, seamless prismatic dispersion flares, and orbiting ASCII glyphs (`public/eclipse.js`).
  - Centered typewriter hero greeting (`你好，Hello！`) and interactive multi-engine command search box (`站内直达`, `Google`, `千问`, `Bing`, `GitHub`, `Perplexity`).
  - Connected Cloudflare spaces (`coin`, `不背日语`, `start`, `我的歌单`).
  - Interactive 3-slide vertical progress showcase with smooth-flattening hover cards and spotlight glow, 45 curated bookmarks across 6 categories with crawled real website favicons (`public/favicons/`) + Cloudflare Worker `/api/favicon` dynamic proxy for custom links, favorites/custom CRUD (`localStorage`), JSON import/export, 3 interactive Canvas widgets, and lunar horizon glow footer.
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

### 3. 我的歌单 — 3D CD Collection (`https://music.supstealer.com`)
- **Path**: `music/public/`, `music/src/worker.js`, `music/cloudflare.config.ts`
- **Style**: Pure-obsidian interactive 3D polycarbonate jewel case gallery inspired by yi.xiang's *3D CD Collection*.
- **Highlights**:
  - 17 curated Mandarin classic albums with self-hosted official 600×600 album covers (`music/public/covers/`), 4 animated layouts (`Skewed`, `Wave`, `Shelf`, `Arc`), pixel-exact solid-proxy raycasting, non-linear inertia + rubber-band drag/scroll physics, 180° hinged jewel cases, 360° free orbit with WebGL anisotropic rainbow iridescence underside shader, and automatic chorus highlight playback via `/api/audio/:trackId` edge-cached preview proxy.

## Standalone Sub-Projects
- **Crypto Trading Analytics (`https://coin.supstealer.com`)**: Maintained in its own standalone project directory (`D:\coin.supstealer.com`, Cloudflare Worker `supstealer-coin`).
