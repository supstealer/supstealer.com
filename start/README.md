# SUPSTEALER // START

An interactive 3D cyber-HUD start page (`start.supstealer.com`) inspired by Frederico Ferreira's **Coin Flip** motion study ([Recent Design](https://recent.design/i/8rgmywx-coin-flip-motion-study)).

## Features
- **Real-Time 3D PBR Artifacts (Three.js)** rendered in a pitch-black void with studio softbox PMREM reflections:
  1. `01 BTC-2009` — Metallic silver coin with 120 physical reeded edge ridges, weathered relief, and dual-sided engraving (`₿ 2009` / `SUPSTEALER 1879`).
  2. `02 SD-256` — Angled 3D Extreme Pro 256GB SD card with chamfered geometry, experimental marker strokes, and rear metallic gold contact pins.
  3. `03 TORUS-CORE` — Concentric white-gold glowing portal rings with articulated metallic armor plates around a dark void center.
  4. `04 CUBE-NODE` — Double-nested metallic & iridescent wireframe glass cube enclosing a blazing spinning core.
- **Custom GLSL Post-Processing Shader**: Horizontal scanline tearing, chromatic aberration, electric cyan (`#66FFFF`) hologram glitch bursts, and white-flash strobe cut transitions.
- **3D-Projected HUD Telemetry Overlay**: Real-time projected corner brackets (`┌ ┐ └ ┘`), leader lines, and live normalized screen coordinates (`BREACH`, `PORT`, `CIPHER`, `FIREWALL`, `KERNEL`, `ROOTKIT`, `NODE`, `PAYLOAD`).
- **Functional Start Page Dock**: Multi-engine command bar (`Google`, `Kimi`, `GitHub`, `Bing`, direct URL launch), customizable quick-access links (`localStorage`), and full keyboard shortcuts (`/`, `⌘K`, `Space`, `G`, `1–4`).

## Local Preview
Serve the project directory with any static HTTP server (zero build step required):
```bash
npx serve .
```
