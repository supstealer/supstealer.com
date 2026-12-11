/* ==========================================================================
   SUPSTEALER // START — Interactive 3D CD Collection (Three.js + WebGL Shader)
   Inspired by yi.xiang's "3D CD Collection" (recent.design/i/vzs43d0)
   4 Animated Layouts (Skewed | Wave | Shelf | Arc), 180° Hinged Jewel Cases,
   360° Free Inspect Orbit, and WebGL Anisotropic Rainbow Iridescence Shader.
   ========================================================================== */

import * as THREE from "./vendor/three.module.js";

export const CD_ALBUMS = [
  {
    id: "pablo-honey",
    artist: "RADIOHEAD",
    title: "PABLO HONEY",
    year: "1993",
    style: "sunburst",
    spineBg: "#e8d6a8",
    spineFg: "#1a1714",
  },
  {
    id: "the-bends",
    artist: "RADIOHEAD",
    title: "THE BENDS",
    year: "1995",
    style: "bends",
    spineBg: "#1b1718",
    spineFg: "#f2ece4",
  },
  {
    id: "ok-computer",
    artist: "RADIOHEAD",
    title: "OK COMPUTER",
    year: "1997",
    style: "okcomputer",
    spineBg: "#e6edf2",
    spineFg: "#16202a",
  },
  {
    id: "kid-a",
    artist: "RADIOHEAD",
    title: "KID A",
    year: "2000",
    style: "kida",
    spineBg: "#14161a",
    spineFg: "#e6eef8",
  },
  {
    id: "amnesiac",
    artist: "RADIOHEAD",
    title: "AMNESIAC",
    year: "2001",
    style: "amnesiac",
    spineBg: "#a92424",
    spineFg: "#111111",
  },
  {
    id: "hail-to-the-thief",
    artist: "RADIOHEAD",
    title: "HAIL TO THE THIEF",
    year: "2003",
    style: "thief",
    spineBg: "#1c2026",
    spineFg: "#f5f7fa",
  },
  {
    id: "in-rainbows",
    artist: "RADIOHEAD",
    title: "IN RAINBOWS",
    year: "2007",
    style: "rainbows",
    spineBg: "#111014",
    spineFg: "#ff8c42",
  },
  {
    id: "king-of-limbs",
    artist: "RADIOHEAD",
    title: "THE KING OF LIMBS",
    year: "2011",
    style: "limbs",
    spineBg: "#2a241f",
    spineFg: "#efe6d8",
  },
  {
    id: "moon-shaped-pool",
    artist: "RADIOHEAD",
    title: "A MOON SHAPED POOL",
    year: "2016",
    style: "moonpool",
    spineBg: "#dcdfe3",
    spineFg: "#181a1d",
  },
];

/* --------------------------------------------------------------------------
   Custom WebGL Anisotropic Rainbow Iridescence Shader (CD Underside Data Side)
   -------------------------------------------------------------------------- */
const CD_IRIDESCENCE_VERT = `
  varying vec2 vLocal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vTangent;

  void main() {
    vLocal = position.xy;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    // Circumferential groove tangent for anisotropic optical diffraction
    vec3 localTan = normalize(vec3(-position.y, position.x, 0.0) + vec3(1e-5, 0.0, 0.0));
    vTangent = normalize(mat3(modelMatrix) * localTan);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CD_IRIDESCENCE_FRAG = `
  precision highp float;
  varying vec2 vLocal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vTangent;
  uniform float uTime;

  vec3 spectralRamp(float x) {
    // Realistic optical disc rainbow diffraction spectrum (cyan -> blue -> violet -> magenta -> gold -> emerald)
    vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
    return pow(clamp(c, 0.0, 1.0), vec3(0.85));
  }

  void main() {
    float r = length(vLocal);
    // Disc normalized radius: inner hub ~0.18, clamping ring ~0.28, data tracks 0.28..0.84
    float angle = atan(vLocal.y, vLocal.x);

    vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 T = normalize(vTangent);

    // Two opposing studio light directions for rich dual-fan CD rainbow reflection
    vec3 L1 = normalize(vec3(0.55, 0.72, 0.85));
    vec3 L2 = normalize(vec3(-0.65, -0.45, 0.75));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float tdh1 = dot(T, H1);
    float tdh2 = dot(T, H2);

    // Deep brushed gunmetal-silver metallic base so rainbow diffraction bands stay vivid & never clip white
    float microGroove = sin(r * 480.0) * 0.025 + sin(r * 210.0) * 0.016;
    vec3 metalBase = vec3(0.24, 0.27, 0.32) * (0.55 + 0.52 * ndotv) + vec3(microGroove);

    // Anisotropic specular fan lobes along radial grooves
    float fan1 = pow(clamp(1.0 - abs(tdh1), 0.0, 1.0), 3.8);
    float fan2 = pow(clamp(1.0 - abs(tdh2), 0.0, 1.0), 4.4);

    // Vivid saturated spectral diffraction bands sweeping with view angle (cyan, magenta, gold, violet, emerald)
    float phase1 = tdh1 * 2.45 + r * 1.85 + (1.0 - ndotv) * 1.55 + uTime * 0.05;
    float phase2 = tdh2 * 2.15 - r * 1.55 + (1.0 - ndotv) * 1.25;

    vec3 irid1 = spectralRamp(phase1) * fan1 * 0.78;
    vec3 irid2 = spectralRamp(phase2 + 0.38) * fan2 * 0.56;

    // Secondary angle-wide chromatic sheen
    vec3 broadIrid = spectralRamp(angle * 0.318 + ndotv * 1.5 + r * 0.9) * (0.16 + 0.24 * (1.0 - ndotv));

    // Data zone mask vs glossy silver clamping matrix ring
    float dataZone = smoothstep(0.26, 0.295, r) * (1.0 - smoothstep(0.815, 0.845, r));
    vec3 col = metalBase + (irid1 + irid2 + broadIrid) * dataZone;

    // Realistic concentric inner clamping ring & matrix barcode ring
    float clampRing = smoothstep(0.012, 0.002, abs(r - 0.275)) + smoothstep(0.008, 0.001, abs(r - 0.235));
    float matrixRing = smoothstep(0.215, 0.228, r) * (1.0 - smoothstep(0.26, 0.27, r));
    col = mix(col, vec3(0.16, 0.18, 0.22), matrixRing * 0.55);
    col += vec3(0.75, 0.82, 0.92) * clampRing * 0.32;

    // Crisp outer specular rim
    float outerRim = smoothstep(0.016, 0.003, abs(r - 0.838));
    col += vec3(0.82) * outerRim * 0.35;

    // Grazing Fresnel sheen + smooth tone roll-off to preserve rich spectral color saturation
    float fres = pow(1.0 - ndotv, 3.0);
    col += vec3(0.62, 0.74, 0.92) * fres * 0.22;
    col = col / (1.0 + col * 0.28);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/* --------------------------------------------------------------------------
   Procedural High-DPI Silkscreened CD Disc Artwork + Spine Typography
   -------------------------------------------------------------------------- */
function createDiscTexture(album) {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.49;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  if (album.style === "sunburst") {
    ctx.fillStyle = "#f2efe8";
    ctx.fillRect(0, 0, size, size);
    const g = ctx.createRadialGradient(cx, cy + 40, 20, cx, cy + 20, 210);
    g.addColorStop(0, "#ffd24c");
    g.addColorStop(0.55, "#f29d38");
    g.addColorStop(0.85, "#e8c882");
    g.addColorStop(1, "rgba(242,239,232,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy + 22);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 224, 102, 0.55)" : "rgba(235, 138, 42, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, -110, 18, 65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#181512";
    ctx.font = '800 50px "Space Grotesk", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("radiohead", cx, 118);
    ctx.fillStyle = "rgba(24,21,18,0.68)";
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText("PABLO HONEY · 1993", cx, 420);
  } else if (album.style === "bends") {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, "#1c181a");
    g.addColorStop(0.55, "#3a2528");
    g.addColorStop(1, "#ece4db");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Warm cream spotlight face-like sculptural oval
    const fg = ctx.createRadialGradient(cx + 22, 165, 24, cx + 12, 185, 145);
    fg.addColorStop(0, "#fff4e6");
    fg.addColorStop(0.65, "#dfb9a2");
    fg.addColorStop(1, "rgba(60,30,30,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(cx + 12, 185, 118, 138, -0.18, 0, Math.PI * 2);
    ctx.fill();
    // Stylized dark contour eyes/mouth silhouette
    ctx.fillStyle = "#1e1617";
    ctx.beginPath();
    ctx.ellipse(cx + 4, 178, 38, 9, -0.12, 0, Math.PI * 2);
    ctx.fill();
    // Iconic crimson banner band
    ctx.fillStyle = "#d92b2b";
    ctx.fillRect(0, 326, size, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 44px "Space Grotesk", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("RADIOHEAD", cx, 369);
    ctx.fillStyle = "#d92b2b";
    ctx.font = '600 22px "Space Grotesk", sans-serif';
    ctx.fillText("the bends", cx + 68, 412);
  } else if (album.style === "okcomputer") {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "#f5f8fb");
    g.addColorStop(0.55, "#dde7f0");
    g.addColorStop(1, "#b4cde0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Technical highway overpasses & blueprint geometry
    ctx.strokeStyle = "rgba(42, 74, 102, 0.25)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(cx - 120 + i * 24, cy + 160, 160 + i * 26, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    // Signature pale cyan/red accents & crossed X mark
    ctx.fillStyle = "rgba(92, 152, 202, 0.28)";
    ctx.fillRect(280, 120, 170, 260);
    ctx.fillStyle = "rgba(220, 68, 55, 0.42)";
    ctx.fillRect(310, 220, 24, 96);
    ctx.strokeStyle = "#1a2a3a";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(392, 232);
    ctx.lineTo(436, 276);
    ctx.moveTo(436, 232);
    ctx.lineTo(392, 276);
    ctx.stroke();
    ctx.fillStyle = "#17202a";
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("OK COMPUTER", 92, 126);
    ctx.fillStyle = "rgba(23,32,42,0.52)";
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText("RADIOHEAD // 1997 // PARLOPHONE", 92, 148);
  } else if (album.style === "kida") {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, "#101216");
    g.addColorStop(0.45, "#1a1e26");
    g.addColorStop(1, "#dce8f4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Jagged alpine peaks across lower half
    ctx.fillStyle = "#e8f2fc";
    ctx.beginPath();
    ctx.moveTo(0, size);
    ctx.lineTo(0, 320);
    ctx.lineTo(95, 218);
    ctx.lineTo(175, 290);
    ctx.lineTo(275, 196);
    ctx.lineTo(355, 272);
    ctx.lineTo(445, 212);
    ctx.lineTo(size, 300);
    ctx.lineTo(size, size);
    ctx.closePath();
    ctx.fill();
    // Dark faceted mountain shadow ridges
    ctx.fillStyle = "rgba(22, 34, 52, 0.45)";
    ctx.beginPath();
    ctx.moveTo(95, 218);
    ctx.lineTo(145, 340);
    ctx.lineTo(50, 360);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(275, 196);
    ctx.lineTo(335, 360);
    ctx.lineTo(245, 390);
    ctx.closePath();
    ctx.fill();
    // Subtle ember crimson sky glow
    ctx.fillStyle = "rgba(218, 72, 46, 0.34)";
    ctx.fillRect(40, 175, 180, 48);
    ctx.fillStyle = "#ff5b42";
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText("RADIOHEAD", cx, 102);
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 54px "Space Grotesk", sans-serif';
    ctx.fillText("KID A", cx, 158);
  } else if (album.style === "amnesiac") {
    ctx.fillStyle = "#161416";
    ctx.fillRect(0, 0, size, size);
    // Striking coral-red lower split block (matches step_15_shot_8!)
    ctx.fillStyle = "#f26457";
    ctx.fillRect(0, 275, size, size - 275);
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 275);
    ctx.lineTo(size, 275);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = '700 32px "Space Grotesk", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("AMNESIAC", cx, 134);
    ctx.fillStyle = "#161416";
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText("RADIOHEAD // 2001", cx, 412);
  } else if (album.style === "thief") {
    // Iconic vibrant street-sign mosaic under icy blue brushstroke sky (matches step_81_shot_8!)
    const sky = ctx.createLinearGradient(0, 0, 0, 235);
    sky.addColorStop(0, "#75aacd");
    sky.addColorStop(0.6, "#b8d6ea");
    sky.addColorStop(1, "#dce8ef");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, size, 240);
    // Fine dark twig strokes in sky
    ctx.strokeStyle = "rgba(32, 46, 58, 0.42)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const sx = 120 + i * 18;
      ctx.beginPath();
      ctx.moveTo(sx, 225);
      ctx.lineTo(sx + Math.sin(i * 1.7) * 26, 55 + (i % 4) * 34);
      ctx.stroke();
    }
    const palette = ["#e24334", "#f0a738", "#2d9254", "#286bb5", "#d8642c", "#1f2429", "#d6c89d", "#187a7a"];
    const words = ["TV", "OIL", "GOD", "COIN", "WAR", "FEED", "FEAR", "EXIT", "SALE", "OPEN", "FREE", "GUNS", "CASH", "GOLD", "CODE", "VOID", "SYNC", "DATA"];
    let wi = 0;
    for (let row = 0; row < 6; row++) {
      const y = 196 + row * 50;
      let x = 22;
      while (x < size - 24) {
        const w = 52 + ((wi * 31) % 52);
        const bg = palette[wi % palette.length];
        ctx.save();
        ctx.translate(x + w * 0.5, y + 22);
        ctx.rotate(((wi % 5) - 2) * 0.045);
        ctx.fillStyle = bg;
        ctx.fillRect(-w * 0.5, -20, w - 4, 42);
        ctx.fillStyle = bg === "#d6c89d" || bg === "#f0a738" ? "#16181c" : "#f7f4ec";
        ctx.font = '800 18px "Space Grotesk", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(words[wi % words.length], 0, 1);
        ctx.restore();
        x += w;
        wi++;
      }
    }
  } else if (album.style === "rainbows") {
    ctx.fillStyle = "#111015";
    ctx.fillRect(0, 0, size, size);
    const rg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
    rg.addColorStop(0, "rgba(255, 118, 56, 0.35)");
    rg.addColorStop(0.5, "rgba(56, 180, 255, 0.16)");
    rg.addColorStop(1, "rgba(17, 16, 21, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    const lines = [
      { t: "IN RAINBOWS/", c: "#ff4d3b" },
      { t: "RADIOHEAD/", c: "#ffae2b" },
      { t: "IN_RAINBOWS", c: "#43d97c" },
      { t: "RADIO_HEAD/", c: "#3cb4ff" },
      { t: "IN RAINBOWS", c: "#ffd84d" },
      { t: "/2007/DISC/", c: "#ff6699" },
    ];
    ctx.font = '800 44px "Space Grotesk", sans-serif';
    ctx.textAlign = "center";
    lines.forEach((ln, idx) => {
      ctx.fillStyle = ln.c;
      ctx.fillText(ln.t, cx + (idx % 2 === 0 ? -10 : 12), 108 + idx * 62);
    });
  } else if (album.style === "limbs") {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "#241f1c");
    g.addColorStop(0.5, "#4a3b2e");
    g.addColorStop(1, "#1c2420");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 3 === 0 ? "rgba(220, 128, 72, 0.32)" : "rgba(180, 212, 168, 0.22)";
      ctx.lineWidth = 3 + (i % 4);
      ctx.beginPath();
      const bx = (i * 37) % size;
      ctx.moveTo(bx, size);
      ctx.quadraticCurveTo(bx + Math.sin(i) * 80, cy, bx + Math.cos(i) * 50, 20);
      ctx.stroke();
    }
    ctx.fillStyle = "#f4efe6";
    ctx.font = '800 42px "Space Grotesk", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("THE KING", cx, 138);
    ctx.fillText("OF LIMBS", cx, 405);
  } else {
    // A Moon Shaped Pool — monochrome ink marble wash
    ctx.fillStyle = "#ebedf0";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 36; i++) {
      const rx = (Math.sin(i * 12.7) * 0.5 + 0.5) * size;
      const ry = (Math.cos(i * 7.3) * 0.5 + 0.5) * size;
      const rr = 34 + (i % 6) * 24;
      const mg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
      mg.addColorStop(0, i % 2 === 0 ? "rgba(22, 25, 30, 0.58)" : "rgba(70, 76, 84, 0.32)");
      mg.addColorStop(1, "rgba(235, 237, 240, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#181a1e";
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText("A MOON SHAPED POOL", cx, 120);
  }

  // Subtle concentric CD silkscreen micro-ring & inner clear hub ring
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
  ctx.stroke();

  // Inner clear polycarbonate clamping band
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.105, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSpineTexture(album) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = album.spineBg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle metallic edge highlight
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, 0, 8, c.height);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(c.width - 8, 0, 8, c.height);

  ctx.save();
  ctx.translate(c.width * 0.5, c.height * 0.5);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = album.spineFg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(`${album.artist}   ${album.title}`, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createTrayTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  // Moulded smoky dark charcoal tray
  ctx.fillStyle = "#13151a";
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical spine ribs on far left strip
  ctx.fillStyle = "#1c1f26";
  for (let y = 14; y < h - 14; y += 12) {
    ctx.fillRect(10, y, 28, 4);
  }

  const discCx = w * 0.54;
  const discCy = h * 0.5;
  const wellR = h * 0.445;

  // Recessed circular CD well
  const wellGrad = ctx.createRadialGradient(discCx, discCy, wellR * 0.15, discCx, discCy, wellR);
  wellGrad.addColorStop(0, "#0b0c10");
  wellGrad.addColorStop(0.88, "#101217");
  wellGrad.addColorStop(1, "#1e222b");
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(discCx, discCy, wellR, 0, Math.PI * 2);
  ctx.fill();

  // Outer well bevel ring highlight
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(discCx, discCy, wellR, 0, Math.PI * 2);
  ctx.stroke();

  // 4 authentic rounded corner finger-grip cutouts framing the disc (signature detail in reference!)
  const corners = [
    [discCx - wellR * 0.78, discCy - wellR * 0.78],
    [discCx + wellR * 0.78, discCy - wellR * 0.78],
    [discCx - wellR * 0.78, discCy + wellR * 0.78],
    [discCx + wellR * 0.78, discCy + wellR * 0.78],
  ];
  corners.forEach(([x, y]) => {
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* --------------------------------------------------------------------------
   Build One Complete Articulated 3D Polycarbonate Jewel Case + Mounted CD
   -------------------------------------------------------------------------- */
function buildJewelCase(album, index, shared) {
  const root = new THREE.Group();
  root.userData.albumIndex = index;
  root.userData.album = album;

  const W = 2.18;
  const H = 1.94;
  const D = 0.15;
  const spineW = 0.22;
  const discCx = spineW * 0.42;

  // 1. Moulded dark smoky tray backplate (semi-transparent dark polycarbonate so back iridescence peeks through!)
  const trayFrameMat = shared.trayMat;
  const trayBackGeo = new THREE.BoxGeometry(W - 0.04, H - 0.04, 0.032);
  const trayBack = new THREE.Mesh(trayBackGeo, trayFrameMat);
  trayBack.position.z = -D * 0.36;
  trayBack.userData.albumIndex = index;
  root.add(trayBack);

  // Outer clear beveled shell rails (top, bottom, right, left)
  const railT = 0.042;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(W, railT, D), shared.clearRimMat);
  topRail.position.set(0, H * 0.5 - railT * 0.5, 0);
  root.add(topRail);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(W, railT, D), shared.clearRimMat);
  botRail.position.set(0, -H * 0.5 + railT * 0.5, 0);
  root.add(botRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(railT, H - railT * 2, D), shared.clearRimMat);
  rightRail.position.set(W * 0.5 - railT * 0.5, 0, 0);
  root.add(rightRail);

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(railT, H - railT * 2, D), shared.clearRimMat);
  leftRail.position.set(-W * 0.5 + railT * 0.5, 0, 0);
  root.add(leftRail);

  // 2. Printed vertical left spine inlay (visible from front AND from left edge!)
  const spineTex = createSpineTexture(album);
  const spineMat = new THREE.MeshStandardMaterial({
    map: spineTex,
    roughness: 0.38,
    metalness: 0.05,
  });
  const spineFront = new THREE.Mesh(new THREE.PlaneGeometry(spineW - 0.04, H - 0.1), spineMat);
  spineFront.position.set(-W * 0.5 + spineW * 0.5 + 0.02, 0, -D * 0.14);
  spineFront.userData.albumIndex = index;
  root.add(spineFront);

  const spineEdge = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.03, H - 0.08), spineMat);
  spineEdge.rotation.y = -Math.PI / 2;
  spineEdge.position.set(-W * 0.5 - 0.002, 0, 0);
  spineEdge.userData.albumIndex = index;
  root.add(spineEdge);

  // 3. Moulded 3D Circular Tray Lip + 12-Toothed Center Spindle Rosette
  const trayLip = new THREE.Mesh(new THREE.TorusGeometry(0.865, 0.018, 12, 64), shared.darkGlossMat);
  trayLip.position.set(discCx, 0, -D * 0.12);
  root.add(trayLip);

  const spindleGroup = new THREE.Group();
  spindleGroup.position.set(discCx, 0, -D * 0.05);
  const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.055, 24), shared.darkGlossMat);
  hubBase.rotation.x = Math.PI / 2;
  spindleGroup.add(hubBase);

  for (let t = 0; t < 10; t++) {
    const a = (t / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.08, 0.042), shared.spindleToothMat);
    tooth.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.016);
    tooth.rotation.z = a;
    spindleGroup.add(tooth);
  }
  root.add(spindleGroup);

  // 4. Mounted CD Disc (Front silkscreened artwork + Back WebGL Rainbow Iridescence Shader!)
  const discGroup = new THREE.Group();
  discGroup.position.set(discCx, 0, -D * 0.06);

  const discFrontTex = createDiscTexture(album);
  const discFrontMat = new THREE.MeshStandardMaterial({
    map: discFrontTex,
    roughness: 0.34,
    metalness: 0.22,
    envMapIntensity: 1.25,
    transparent: true,
  });
  const discFront = new THREE.Mesh(shared.discRingGeo, discFrontMat);
  discFront.position.z = 0.009;
  discFront.userData.albumIndex = index;
  discGroup.add(discFront);

  // Clear inner clamping ring on front
  const innerHubRing = new THREE.Mesh(shared.hubRingGeo, shared.clearHubMat);
  innerHubRing.position.z = 0.011;
  discGroup.add(innerHubRing);

  // Back side of CD: Custom WebGL Anisotropic Rainbow Iridescence Shader!
  // Positioned slightly behind tray backplane too so turning 180° reveals vivid iridescent disc through clear back case
  const discBack = new THREE.Mesh(shared.discRingGeo, shared.iridescenceMat);
  discBack.rotation.y = Math.PI;
  discBack.position.z = -D * 0.52;
  discBack.userData.albumIndex = index;
  discGroup.add(discBack);

  root.add(discGroup);

  // 5. Hinged Crystal-Clear Polycarbonate Front Lid (hinges cleanly along left spine x = -W/2)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-W * 0.5, 0, D * 0.44);

  const lidFace = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), shared.clearLidMat);
  lidFace.position.set(W * 0.5, 0, 0.014);
  lidFace.userData.albumIndex = index;
  lidPivot.add(lidFace);

  // Crisp bevelled white/clear specular border frame around lid (catches studio highlights!)
  const lidEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, 0.036));
  const lidEdgeLines = new THREE.LineSegments(lidEdgeGeo, shared.edgeHighlightMat);
  lidEdgeLines.position.set(W * 0.5, 0, 0);
  lidPivot.add(lidEdgeLines);

  // Clean dark matte interior lid panel visible only from the INSIDE when lid swings open 180° (final_step_81.png!)
  const innerLid = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.1), shared.innerLidMat);
  innerLid.rotation.y = Math.PI;
  innerLid.position.set(W * 0.5, 0, -0.004);
  lidPivot.add(innerLid);

  root.add(lidPivot);
  root.userData.lidPivot = lidPivot;
  root.userData.openAmount = 0;

  // Transparent outer case specular wireframe edges
  const outerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
    shared.caseEdgeMat
  );
  root.add(outerEdges);

  // Spring animation state per jewel case
  root.userData.targetPos = new THREE.Vector3();
  root.userData.targetRot = new THREE.Euler();
  root.userData.targetScale = 1;

  return root;
}

/* --------------------------------------------------------------------------
   Interactive 3D CD Collection Controller (4 Layouts + Click-to-Open + 360° Orbit)
   -------------------------------------------------------------------------- */
export class CDCollectionRig {
  constructor(onStateChange) {
    this.group = new THREE.Group();
    this.onStateChange = onStateChange || (() => {});

    this.layout = "skewed"; // "skewed" | "wave" | "shelf" | "arc"
    this.scrollOffset = 0;
    this.targetScroll = 0;
    this.hoveredIndex = -1;
    this.inspectedIndex = -1;

    // 360° free orbit rotation in inspect mode
    this.inspectRotY = -0.28;
    this.inspectRotX = 0.08;
    this.targetInspectRotY = -0.28;
    this.targetInspectRotX = 0.08;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(-99, -99);

    // Shared materials & geometries
    const trayTex = createTrayTexture();
    this.iridescenceMat = new THREE.ShaderMaterial({
      vertexShader: CD_IRIDESCENCE_VERT,
      fragmentShader: CD_IRIDESCENCE_FRAG,
      uniforms: { uTime: { value: 0 } },
      side: THREE.DoubleSide,
    });

    this.shared = {
      discRingGeo: new THREE.RingGeometry(0.18, 0.845, 72),
      hubRingGeo: new THREE.RingGeometry(0.145, 0.255, 48),
      trayMat: new THREE.MeshStandardMaterial({
        map: trayTex,
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.22,
        envMapIntensity: 1.35,
      }),
      clearRimMat: new THREE.MeshPhysicalMaterial({
        color: 0xdce4ee,
        roughness: 0.08,
        metalness: 0.08,
        transparent: true,
        opacity: 0.36,
        envMapIntensity: 2.2,
      }),
      clearLidMat: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        metalness: 0.06,
        transparent: true,
        opacity: 0.13,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 2.4,
        depthWrite: false,
      }),
      clearHubMat: new THREE.MeshStandardMaterial({
        color: 0xe2eaf4,
        roughness: 0.14,
        metalness: 0.35,
        transparent: true,
        opacity: 0.38,
      }),
      darkGlossMat: new THREE.MeshStandardMaterial({
        color: 0x16181e,
        roughness: 0.22,
        metalness: 0.42,
        envMapIntensity: 1.5,
      }),
      spindleToothMat: new THREE.MeshStandardMaterial({
        color: 0x262a34,
        roughness: 0.2,
        metalness: 0.55,
      }),
      innerLidMat: new THREE.MeshStandardMaterial({
        color: 0x181a1f,
        roughness: 0.72,
        metalness: 0.08,
      }),
      edgeHighlightMat: new THREE.LineBasicMaterial({
        color: 0xeef5ff,
        transparent: true,
        opacity: 0.52,
      }),
      caseEdgeMat: new THREE.LineBasicMaterial({
        color: 0xb8c8dc,
        transparent: true,
        opacity: 0.34,
      }),
      iridescenceMat: this.iridescenceMat,
    };

    this.cases = CD_ALBUMS.map((album, i) => {
      const c = buildJewelCase(album, i, this.shared);
      this.group.add(c);
      return c;
    });

    // Snap immediately to initial Skewed positions
    this.computeTargets(0);
    this.cases.forEach((c) => {
      c.position.copy(c.userData.targetPos);
      c.rotation.copy(c.userData.targetRot);
      c.scale.setScalar(c.userData.targetScale);
    });
  }

  setLayout(layout) {
    if (!["skewed", "wave", "shelf", "arc"].includes(layout)) return;
    this.layout = layout;
    this.inspectedIndex = -1;
    this.targetScroll = 0;
    this.onStateChange(this.getState());
  }

  inspectCase(idx) {
    if (idx < 0 || idx >= this.cases.length) return;
    this.inspectedIndex = idx;
    this.targetInspectRotY = -0.34;
    this.targetInspectRotX = 0.06;
    this.onStateChange(this.getState());
  }

  exitInspect() {
    if (this.inspectedIndex === -1) return;
    this.inspectedIndex = -1;
    this.onStateChange(this.getState());
  }

  getState() {
    return {
      layout: this.layout,
      inspectedIndex: this.inspectedIndex,
      inspectedAlbum: this.inspectedIndex >= 0 ? CD_ALBUMS[this.inspectedIndex] : null,
    };
  }

  handleWheel(deltaY) {
    if (this.inspectedIndex >= 0) {
      this.targetInspectRotY += deltaY * 0.0028;
      return;
    }
    this.targetScroll = Math.max(-3.6, Math.min(3.6, this.targetScroll + deltaY * 0.0032));
  }

  handleDrag(dx, dy) {
    if (this.inspectedIndex >= 0) {
      // Full 360° free orbit around the opened jewel case!
      this.targetInspectRotY += dx * 0.011;
      this.targetInspectRotX = Math.max(-1.15, Math.min(1.15, this.targetInspectRotX + dy * 0.009));
    } else {
      this.targetScroll = Math.max(-3.6, Math.min(3.6, this.targetScroll - dx * 0.0075));
    }
  }

  handlePointerMove(ndcX, ndcY, camera) {
    this.pointerNdc.set(ndcX, ndcY);
    if (this.inspectedIndex >= 0) {
      this.hoveredIndex = -1;
      return false;
    }
    this.raycaster.setFromCamera(this.pointerNdc, camera);
    const hits = this.raycaster.intersectObjects(this.cases, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && obj.userData.albumIndex === undefined && obj.parent) {
        obj = obj.parent;
      }
      this.hoveredIndex = obj && obj.userData.albumIndex !== undefined ? obj.userData.albumIndex : -1;
    } else {
      this.hoveredIndex = -1;
    }
    return this.hoveredIndex >= 0;
  }

  handleClick(ndcX, ndcY, camera) {
    this.pointerNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNdc, camera);
    const hits = this.raycaster.intersectObjects(this.cases, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && obj.userData.albumIndex === undefined && obj.parent) {
        obj = obj.parent;
      }
      if (obj && obj.userData.albumIndex !== undefined) {
        if (this.inspectedIndex === -1) {
          this.inspectCase(obj.userData.albumIndex);
          return true;
        }
      }
    } else if (this.inspectedIndex >= 0) {
      // Clicking empty dark void outside the opened jewel case returns smoothly to collection
      this.exitInspect();
      return true;
    }
    return false;
  }

  computeTargets(elapsed) {
    const count = this.cases.length;
    const mid = (count - 1) * 0.5;

    for (let i = 0; i < count; i++) {
      const c = this.cases[i];
      const u = i - mid + this.scrollOffset; // centered index with browse offset
      const isHovered = this.inspectedIndex === -1 && this.hoveredIndex === i;

      if (this.inspectedIndex >= 0) {
        if (i === this.inspectedIndex) {
          // Hero centered open jewel case with generous margin from header & bottom dock
          c.userData.targetPos.set(0.38, 0.16, 0.42);
          c.userData.targetRot.set(this.inspectRotX, this.inspectRotY, 0);
          c.userData.targetScale = 0.88;
        } else {
          // Smoothly push non-selected cases out of frame
          const dir = i < this.inspectedIndex ? -1 : 1;
          c.userData.targetPos.set(dir * 9.5, (i - mid) * 1.4, -7.5);
          c.userData.targetRot.set(0.1, dir * 0.8, 0);
          c.userData.targetScale = 0.45;
        }
        continue;
      }

      if (this.layout === "skewed") {
        // Tight diagonal front-facing stack ascending bottom-left -> top-right (step_15_shot_1)
        const hoverPop = isHovered ? 0.46 : 0;
        c.userData.targetPos.set(
          u * 0.64,
          u * 0.34 + (isHovered ? 0.18 : 0) + Math.sin(elapsed * 1.1 + i * 0.45) * 0.025,
          -u * 0.46 + hoverPop
        );
        c.userData.targetRot.set(0.06, -0.28 + (isHovered ? 0.12 : 0), 0.02);
        c.userData.targetScale = isHovered ? 1.06 : 0.96;
      } else if (this.layout === "wave") {
        // Diagonal S-curve flowing top-left -> bottom-right with smooth undulating pitch/yaw (step_15_shot_8)
        const wavePhase = u * 0.72 + elapsed * 0.65;
        const hoverPop = isHovered ? 0.48 : 0;
        c.userData.targetPos.set(
          u * 0.62 + Math.sin(wavePhase) * 0.34,
          -u * 0.44 + Math.cos(wavePhase * 0.85) * 0.24 + (isHovered ? 0.15 : 0),
          Math.sin(wavePhase * 1.1) * 0.58 - Math.abs(u) * 0.22 + hoverPop
        );
        c.userData.targetRot.set(
          -0.22 + Math.sin(wavePhase) * 0.32,
          0.32 + Math.cos(wavePhase) * 0.36,
          -0.14 + Math.sin(wavePhase * 0.7) * 0.14
        );
        c.userData.targetScale = isHovered ? 1.04 : 0.92;
      } else if (this.layout === "shelf") {
        // Horizontal shelf lineup: center spine-first, flanking cases angle symmetrically inward
        const sign = Math.sign(u);
        const absU = Math.abs(u);
        const yaw = -sign * Math.min(0.95, absU * 0.26) + (Math.abs(u) < 0.35 ? 1.38 : 0);
        const hoverPop = isHovered ? 0.75 : 0;
        c.userData.targetPos.set(
          u * 0.84,
          (isHovered ? 0.2 : 0) + Math.sin(elapsed * 1.0 + i * 0.5) * 0.018,
          -absU * 0.32 + hoverPop
        );
        c.userData.targetRot.set(0.04, isHovered ? 0.08 : yaw, 0);
        c.userData.targetScale = isHovered ? 1.08 : 0.95;
      } else {
        // Arc: wide spacious curved fan sweeping bottom-left -> upper-right (step_15_shot_5)
        const a = u * 0.32;
        const hoverPop = isHovered ? 0.55 : 0;
        c.userData.targetPos.set(
          Math.sin(a) * 5.8,
          u * 0.38 + (isHovered ? 0.22 : 0) + Math.sin(elapsed * 1.05 + i * 0.5) * 0.025,
          (Math.cos(a) - 1.0) * 3.8 + hoverPop
        );
        c.userData.targetRot.set(-0.14, -a * 0.55 + (isHovered ? 0.08 : 0), 0.12 - a * 0.08);
        c.userData.targetScale = isHovered ? 1.08 : 0.98;
      }
    }
  }

  update(dt, elapsed) {
    this.iridescenceMat.uniforms.uTime.value = elapsed;

    const damp = 1 - Math.exp(-9.5 * dt);
    this.scrollOffset += (this.targetScroll - this.scrollOffset) * damp;
    this.inspectRotY += (this.targetInspectRotY - this.inspectRotY) * damp;
    this.inspectRotX += (this.targetInspectRotX - this.inspectRotX) * damp;

    this.computeTargets(elapsed);

    for (let i = 0; i < this.cases.length; i++) {
      const c = this.cases[i];
      c.position.lerp(c.userData.targetPos, damp);

      // Smooth angle lerp
      c.rotation.x += (c.userData.targetRot.x - c.rotation.x) * damp;
      c.rotation.y += (c.userData.targetRot.y - c.rotation.y) * damp;
      c.rotation.z += (c.userData.targetRot.z - c.rotation.z) * damp;

      const s = c.scale.x + (c.userData.targetScale - c.scale.x) * damp;
      c.scale.setScalar(s);

      // Smooth 180° hinged front lid opening when inspected!
      const targetOpen = i === this.inspectedIndex ? 1 : 0;
      c.userData.openAmount += (targetOpen - c.userData.openAmount) * (1 - Math.exp(-7.5 * dt));
      if (c.userData.lidPivot) {
        c.userData.lidPivot.rotation.y = -c.userData.openAmount * Math.PI * 0.96;
      }
    }
  }
}
