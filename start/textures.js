/* ==========================================================================
   Procedural High-DPI PBR Textures for Coin Flip 3D Artifacts
   Generates Albedo, Bump, and Roughness CanvasTextures with zero external assets.
   ========================================================================== */

import * as THREE from "./vendor/three.module.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Deterministic pseudo-random for consistent pitted metallic relief
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 01. Metallic Silver Bitcoin 2009 Coin (Front) + Commemorative Silver Dollar (Back)
 * Matches the pitted silver surface, radial denticles, bold embossed ₿, and "2009" stamp.
 */
export function createCoinTextures(isBack = false) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const rand = mulberry32(isBack ? 1879 : 2009);

  // Albedo canvas
  const colorCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext("2d");

  // Bump canvas (grayscale heightfield)
  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext("2d");

  // Roughness canvas
  const roughCanvas = makeCanvas(size, size);
  const rctx = roughCanvas.getContext("2d");

  // Base brushed silver gradient
  const grad = ctx.createRadialGradient(cx * 0.72, cy * 0.65, 30, cx, cy, size * 0.52);
  grad.addColorStop(0, "#eef2f7");
  grad.addColorStop(0.55, "#c5ccd4");
  grad.addColorStop(0.88, "#9aa2ac");
  grad.addColorStop(1, "#d8dfe7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = "#6e6e6e";
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = "#525252";
  rctx.fillRect(0, 0, size, size);

  // Fine radial brushed metal lines
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const r0 = 40 + rand() * 340;
    const r1 = r0 + 30 + rand() * 140;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Weathered pitted craters on recessed field (iconic tactile feel in reference shot)
  for (let i = 0; i < 680; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 370;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    const rad = 1.5 + Math.pow(rand(), 2.6) * 16;

    const shade = rand() > 0.35 ? "rgba(40,45,52,0.18)" : "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();

    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fillStyle = rand() > 0.3 ? "rgba(35,35,35,0.45)" : "rgba(155,155,155,0.35)";
    bctx.fill();

    rctx.beginPath();
    rctx.arc(x, y, rad, 0, Math.PI * 2);
    rctx.fillStyle = "rgba(180,180,180,0.28)";
    rctx.fill();
  }

  // Outer raised bezel & deep radial reeding ticks (beaded / denticle rim)
  const drawRim = (targetCtx, rimCol, tickCol, innerRingCol) => {
    // Outer raised collar
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, 482, 0, Math.PI * 2);
    targetCtx.strokeStyle = rimCol;
    targetCtx.lineWidth = 48;
    targetCtx.stroke();

    // Radial reeded grooves inside collar
    const ticks = 136;
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      targetCtx.beginPath();
      targetCtx.moveTo(cx + Math.cos(a) * 412, cy + Math.sin(a) * 412);
      targetCtx.lineTo(cx + Math.cos(a) * 474, cy + Math.sin(a) * 474);
      targetCtx.strokeStyle = tickCol;
      targetCtx.lineWidth = 4.2;
      targetCtx.stroke();
    }

    // Inner raised step ring
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, 398, 0, Math.PI * 2);
    targetCtx.strokeStyle = innerRingCol;
    targetCtx.lineWidth = 14;
    targetCtx.stroke();

    // Delicate inner hairline ring
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, 368, 0, Math.PI * 2);
    targetCtx.strokeStyle = tickCol;
    targetCtx.lineWidth = 3;
    targetCtx.stroke();
  };

  drawRim(ctx, "#d8dfe7", "rgba(36,42,48,0.58)", "#edf2f8");
  drawRim(bctx, "#e8e8e8", "#202020", "#f2f2f2");
  drawRim(rctx, "#323232", "#a0a0a0", "#222222");

  // Center Embossed Emblem
  if (!isBack) {
    // FRONT: Bold metallic Bitcoin ₿ + "2009" stamp
    const drawBTC = (tctx, fill, stroke, lineW) => {
      tctx.save();
      tctx.translate(cx, cy - 26);

      // Bold vertical double bars
      tctx.fillStyle = fill;
      tctx.strokeStyle = stroke;
      tctx.lineWidth = lineW;

      const drawBar = (bx) => {
        tctx.beginPath();
        tctx.roundRect(bx, -238, 34, 468, 5);
        tctx.fill();
        if (lineW) tctx.stroke();
      };
      drawBar(-58);
      drawBar(26);

      // Bold geometric "B"
      tctx.font = '900 410px "Space Grotesk", "Arial Black", Impact, sans-serif';
      tctx.textAlign = "center";
      tctx.textBaseline = "middle";
      tctx.fillText("B", 6, 8);
      if (lineW) tctx.strokeText("B", 6, 8);

      // Clean center punches so the B counters stay recessed
      tctx.restore();

      // Stamped "2009" below emblem
      tctx.save();
      tctx.font = '700 66px "JetBrains Mono", monospace';
      tctx.textAlign = "center";
      tctx.textBaseline = "middle";
      tctx.fillStyle = fill;
      tctx.fillText("2009", cx, cy + 286);
      tctx.restore();
    };

    drawBTC(ctx, "#eef3f9", "rgba(55,62,70,0.5)", 6);
    drawBTC(bctx, "#ffffff", "#303030", 10);
    drawBTC(rctx, "#202020", "#858585", 6);
  } else {
    // BACK: Commemorative 1879 / SUPSTEALER Metallic Relief (Morgan Dollar homage)
    const drawBack = (tctx, fill, stroke) => {
      tctx.save();
      // Perimeter stars
      for (let i = 0; i < 13; i++) {
        const a = Math.PI * 0.72 + (i / 12) * Math.PI * 1.56;
        const sx = cx + Math.cos(a) * 326;
        const sy = cy + Math.sin(a) * 326;
        tctx.fillStyle = fill;
        tctx.font = "700 28px sans-serif";
        tctx.textAlign = "center";
        tctx.textBaseline = "middle";
        tctx.fillText("★", sx, sy);
      }

      // Segmented lunar eclipse emblem at center
      tctx.beginPath();
      tctx.arc(cx, cy - 18, 168, 0, Math.PI * 2);
      tctx.strokeStyle = fill;
      tctx.lineWidth = 14;
      tctx.stroke();

      tctx.font = '800 180px "Space Grotesk", sans-serif';
      tctx.textAlign = "center";
      tctx.textBaseline = "middle";
      tctx.fillStyle = fill;
      tctx.fillText("S", cx, cy - 10);

      tctx.font = '700 46px "JetBrains Mono", monospace';
      tctx.fillText("SUPSTEALER", cx, cy + 225);
      tctx.font = '600 34px "JetBrains Mono", monospace';
      tctx.fillText("1879 · 2026", cx, cy + 282);
      if (stroke) {
        tctx.strokeStyle = stroke;
        tctx.lineWidth = 2;
      }
      tctx.restore();
    };

    drawBack(ctx, "#eef3f9", "rgba(40,44,50,0.4)");
    drawBack(bctx, "#ffffff", "#252525");
    drawBack(rctx, "#242424", "#909090");
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  return { map, bumpMap, roughnessMap };
}

/**
 * 02. SanDisk Extreme Pro 256GB SD Card Front & Back PBR Textures
 * Captures the matte dark chassis, crisp red "256 GB", white/red lower label,
 * and raw experimental black marker scribbles seen in the motion study.
 */
export function createSDCardTextures() {
  const w = 768;
  const h = 1024;
  const rand = mulberry32(256);

  // Front Albedo
  const fCanvas = makeCanvas(w, h);
  const ctx = fCanvas.getContext("2d");

  // Front Bump
  const bCanvas = makeCanvas(w, h);
  const bctx = bCanvas.getContext("2d");

  // Matte dark graphite plastic chassis
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#1d2025");
  bg.addColorStop(0.5, "#111317");
  bg.addColorStop(1, "#0b0d10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = "#505050";
  bctx.fillRect(0, 0, w, h);

  // Subtle plastic micro-grain
  for (let i = 0; i < 4000; i++) {
    const gx = rand() * w;
    const gy = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Recessed label sticker area
  const padX = 56;
  const padY = 86;
  const lw = w - padX * 2;
  const lh = h - 160;

  ctx.fillStyle = "#14161a";
  ctx.fillRect(padX, padY, lw, lh);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 3;
  ctx.strokeRect(padX, padY, lw, lh);

  bctx.fillStyle = "#888888";
  bctx.fillRect(padX, padY, lw, lh);

  // Gold metallic header accent stripe
  const goldGrad = ctx.createLinearGradient(padX, padY, padX + lw, padY + 260);
  goldGrad.addColorStop(0, "#f5d78c");
  goldGrad.addColorStop(0.5, "#c59d45");
  goldGrad.addColorStop(1, "#806122");

  // Top brand small label
  ctx.fillStyle = "#d8dce2";
  ctx.font = '600 34px "Space Grotesk", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("SUP // EXTREME", padX + 34, padY + 62);

  // "Extreme Pro" brushed gold/silver typography
  ctx.fillStyle = goldGrad;
  ctx.font = '800 76px "Space Grotesk", sans-serif';
  ctx.fillText("Extreme Pro", padX + 32, padY + 150);

  // Spec strip: 200 MB/s  V30  U3  XC I
  ctx.fillStyle = "#d9dfe6";
  ctx.font = '700 48px "JetBrains Mono", monospace';
  ctx.fillText("200", padX + 34, padY + 236);
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillText("MB/s  V30  U3  XC I", padX + 140, padY + 232);

  // Horizontal precision divider
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(padX + 32, padY + 272, lw - 64, 2);

  // Iconic Bold Red "256 GB" Hero Number
  ctx.fillStyle = "#e62b38";
  ctx.font = '800 184px "Space Grotesk", sans-serif';
  ctx.fillText("256", padX + 28, padY + 468);
  ctx.font = '700 74px "Space Grotesk", sans-serif';
  ctx.fillText("GB", padX + 392, padY + 468);

  // Crisp White Lower Strip + Red Brand Footer (matching reference card contrast)
  const footY = padY + lh - 186;
  ctx.fillStyle = "#f2f4f7";
  ctx.fillRect(padX, footY, lw, 186);

  ctx.fillStyle = "#e62b38";
  ctx.font = '900 92px "Space Grotesk", sans-serif';
  ctx.fillText("SanDisk", padX + 34, footY + 114);

  ctx.fillStyle = "#181a1f";
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText("SDXC UHS-I · START.SUPSTEALER.COM", padX + 36, footY + 156);

  // Experimental black marker-style raw scribbles across label (homage to reference frame)
  ctx.save();
  ctx.strokeStyle = "rgba(5, 6, 8, 0.88)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(padX + 95, padY + 132);
  ctx.bezierCurveTo(padX + 260, padY + 110, padX + 410, padY + 185, padX + 540, padY + 145);
  ctx.moveTo(padX + 210, padY + 215);
  ctx.bezierCurveTo(padX + 330, padY + 250, padX + 440, padY + 205, padX + 575, padY + 260);
  ctx.moveTo(padX + 60, footY + 70);
  ctx.bezierCurveTo(padX + 240, footY + 130, padX + 390, footY + 60, padX + 580, footY + 110);
  ctx.stroke();
  ctx.restore();

  // Rear texture with metallic gold contact fingers
  const rCanvas = makeCanvas(w, h);
  const rctx = rCanvas.getContext("2d");
  rctx.fillStyle = "#101216";
  rctx.fillRect(0, 0, w, h);

  // 9 Gold SD contact pins along top edge
  const pinCount = 9;
  const pinW = 54;
  const pinGap = 18;
  const startX = (w - (pinCount * pinW + (pinCount - 1) * pinGap)) / 2;
  for (let i = 0; i < pinCount; i++) {
    const px = startX + i * (pinW + pinGap);
    const py = i === 0 ? 74 : 46;
    const ph = i === 0 ? 156 : 186;
    const pGrad = rctx.createLinearGradient(px, py, px + pinW, py + ph);
    pGrad.addColorStop(0, "#ffe49a");
    pGrad.addColorStop(0.5, "#d4a63f");
    pGrad.addColorStop(1, "#8d681b");
    rctx.fillStyle = pGrad;
    rctx.beginPath();
    rctx.roundRect(px, py, pinW, ph, 10);
    rctx.fill();
  }

  rctx.fillStyle = "rgba(255,255,255,0.22)";
  rctx.font = '500 24px "JetBrains Mono", monospace';
  rctx.textAlign = "center";
  rctx.fillText("SUP-SDXC-256G · CLASS 10 · UHS-I", w / 2, h - 180);
  rctx.fillText("SN 8RGMYWX-2026-CF", w / 2, h - 134);

  const frontMap = new THREE.CanvasTexture(fCanvas);
  frontMap.colorSpace = THREE.SRGBColorSpace;
  frontMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = 8;

  const backMap = new THREE.CanvasTexture(rCanvas);
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = 8;

  return { frontMap, bumpMap, backMap };
}
