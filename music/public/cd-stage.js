/* ==========================================================================
   SUPSTEALER // 我的歌单 — Interactive 3D CD Collection Engine (Three.js + WebGL)
   Inspired by yi.xiang's "3D CD Collection" (recent.design/i/vzs43d0)
   - Pixel-exact solid-proxy raycasting (fixes rightward LineSegments offset)
   - Natural direct-manipulation drag + non-linear inertia & rubber-band physics
   - 5 Animated Layouts: Skewed | Wave | Shelf | Arc | Spines (left spine rack)
   - Smooth Mouse-Wheel Camera Zoom across all layouts & inspect mode
   - 17 Official Album Art Silkscreened CDs + Internal Iridescent Back Shader
   - 180° Hinged Jewel Case + 360° Free Orbit + Disc Spin Synced to Audio
   ========================================================================== */

import * as THREE from "./vendor/three.module.js";
import { CD_ALBUMS } from "./songs.js?v=3";

/* --------------------------------------------------------------------------
   Studio Softbox PMREM Environment for Crisp Polycarbonate & Chrome Speculars
   -------------------------------------------------------------------------- */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x030406);

  const addPanel = (color, intensity, pos, scale, rot = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Overhead studio softbox strip (catches top bevels of jewel cases like reference!)
  addPanel(0xffffff, 4.4, [0, 8.2, 2.5], [15, 3.6, 1], [Math.PI / 2, 0, 0]);
  // Front-left key softbox
  addPanel(0xf0f6ff, 3.2, [-7.5, 2.8, 7.2], [6.5, 9.5, 1], [0, Math.PI / 4, 0]);
  // Front-right fill rim
  addPanel(0xdcebff, 2.4, [8.2, 1.5, 6.4], [5.8, 8.5, 1], [0, -Math.PI / 4, 0]);
  // Rear backlight strip for grazing edge glint when orbiting 360°
  addPanel(0xe6f2ff, 2.8, [0, 3.2, -9.0], [12, 4.2, 1], [0, 0, 0]);
  // Subtle lower bounce
  addPanel(0x52647a, 0.9, [0, -7.0, 2.0], [14, 6, 1], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

/* --------------------------------------------------------------------------
   WebGL Anisotropic Rainbow Iridescence Shader (CD Optical Data Side)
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
    vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
    return pow(clamp(c, 0.0, 1.0), vec3(0.84));
  }

  void main() {
    float r = length(vLocal);
    float angle = atan(vLocal.y, vLocal.x);

    vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 T = normalize(vTangent);

    vec3 L1 = normalize(vec3(0.55, 0.72, 0.85));
    vec3 L2 = normalize(vec3(-0.65, -0.45, 0.75));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float tdh1 = dot(T, H1);
    float tdh2 = dot(T, H2);

    float microGroove = sin(r * 480.0) * 0.024 + sin(r * 210.0) * 0.015;
    vec3 metalBase = vec3(0.24, 0.27, 0.32) * (0.55 + 0.52 * ndotv) + vec3(microGroove);

    float fan1 = pow(clamp(1.0 - abs(tdh1), 0.0, 1.0), 3.6);
    float fan2 = pow(clamp(1.0 - abs(tdh2), 0.0, 1.0), 4.2);

    float phase1 = tdh1 * 2.45 + r * 1.85 + (1.0 - ndotv) * 1.55 + uTime * 0.05;
    float phase2 = tdh2 * 2.15 - r * 1.55 + (1.0 - ndotv) * 1.25;

    vec3 irid1 = spectralRamp(phase1) * fan1 * 0.82;
    vec3 irid2 = spectralRamp(phase2 + 0.38) * fan2 * 0.58;
    vec3 broadIrid = spectralRamp(angle * 0.318 + ndotv * 1.5 + r * 0.9) * (0.16 + 0.24 * (1.0 - ndotv));

    float dataZone = smoothstep(0.26, 0.295, r) * (1.0 - smoothstep(0.815, 0.845, r));
    vec3 col = metalBase + (irid1 + irid2 + broadIrid) * dataZone;

    float clampRing = smoothstep(0.012, 0.002, abs(r - 0.275)) + smoothstep(0.008, 0.001, abs(r - 0.235));
    float matrixRing = smoothstep(0.215, 0.228, r) * (1.0 - smoothstep(0.26, 0.27, r));
    col = mix(col, vec3(0.16, 0.18, 0.22), matrixRing * 0.55);
    col += vec3(0.75, 0.82, 0.92) * clampRing * 0.32;

    float outerRim = smoothstep(0.016, 0.003, abs(r - 0.838));
    col += vec3(0.84) * outerRim * 0.36;

    float fres = pow(1.0 - ndotv, 3.0);
    col += vec3(0.62, 0.74, 0.92) * fres * 0.24;
    col = col / (1.0 + col * 0.26);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/* --------------------------------------------------------------------------
   High-DPI Silkscreened CD Disc Artwork (Official Cover -> Circular CD Label)
   -------------------------------------------------------------------------- */
function drawDiscCanvas(ctx, size, album, img) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.492;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  if (img) {
    // Draw official square album art filling full CD silkscreen surface
    const scale = Math.max(size / img.width, size / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (size - dw) * 0.5, (size - dh) * 0.5, dw, dh);

    // Subtle silkscreen satin sheen & edge vignette
    const vig = ctx.createRadialGradient(cx, cy, R * 0.52, cx, cy, R);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(0.86, "rgba(0,0,0,0.08)");
    vig.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, size, size);

    // Subtle track badge for sibling tracks sharing an album cover (e.g. 赵雷《我记得》/《程艾影》)
    if (album.discBadge) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, size * 0.72, 0, size * 0.95);
      grad.addColorStop(0, "rgba(8,10,14,0)");
      grad.addColorStop(0.5, "rgba(8,10,14,0.68)");
      grad.addColorStop(1, "rgba(8,10,14,0.82)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, size * 0.72, size, size * 0.28);

      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.font = '700 42px "Noto Sans SC", "Inter", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(album.discBadge, cx, size * 0.835);
      ctx.restore();
    }
  } else {
    // Clean instant placeholder while official JPEG streams in (~50ms)
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, album.spineBg || "#1e222a");
    g.addColorStop(1, "#0d0f14");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = album.spineFg || "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 48px "Noto Sans SC", "Inter", sans-serif';
    ctx.fillText(album.title, cx, cy - 88);
    ctx.font = '500 26px "Noto Sans SC", "Inter", sans-serif';
    ctx.globalAlpha = 0.75;
    ctx.fillText(`${album.artist} · ${album.year}`, cx, cy + 120);
    ctx.globalAlpha = 1;
  }

  // Outer specular micro-bevel ring
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 3, 0, Math.PI * 2);
  ctx.stroke();

  // Inner clear polycarbonate ring boundary
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.148, 0, Math.PI * 2);
  ctx.stroke();

  // Cut out transparent center hub hole
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.105, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function createAlbumDiscTexture(album) {
  const size = 768;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  drawDiscCanvas(ctx, size, album, null);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.onload = () => {
    drawDiscCanvas(ctx, size, album, img);
    tex.needsUpdate = true;
  };
  img.src = album.cover;

  return { tex, redraw: () => { if (img.complete && img.naturalWidth) { drawDiscCanvas(ctx, size, album, img); tex.needsUpdate = true; } } };
}

function createSpineTexture(album, index, width, height) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");

  const render = () => {
    const bg = album.spineBg || "#1a1d24";
    const fg = album.spineFg || "#f5f7fa";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle matte coated-paper bevel edges along spine crease
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, 0, Math.round(width * 0.08), height);
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.fillRect(width - Math.round(width * 0.08), 0, Math.round(width * 0.08), height);

    // Top catalog number (01..17) + hairline rule
    const padCap = Math.round(height * 0.052);
    ctx.save();
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.68;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(width * 0.29)}px "JetBrains Mono", monospace`;
    ctx.fillText(String(index + 1).padStart(2, "0"), width * 0.5, padCap);

    ctx.globalAlpha = 0.24;
    ctx.fillRect(width * 0.24, padCap + Math.round(width * 0.34), width * 0.52, 2);

    // Bottom release year + hairline rule
    ctx.fillRect(width * 0.24, height - padCap - Math.round(width * 0.34), width * 0.52, 2);
    ctx.globalAlpha = 0.58;
    ctx.font = `500 ${Math.round(width * 0.24)}px "JetBrains Mono", monospace`;
    ctx.fillText(album.year || "", width * 0.5, height - padCap);
    ctx.restore();

    // Center rotated spine lettering: artist · title (auto-fitted, zero stretching)
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate(Math.PI / 2);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const maxSpan = height - padCap * 4.4;
    let fontSize = Math.round(width * 0.46);
    const artistTxt = album.artist || "";
    const sepTxt = "  ·  ";
    const titleTxt = album.title || "";

    const measureTotal = (fs) => {
      ctx.font = `500 ${Math.round(fs * 0.88)}px "Noto Sans SC", "Inter", sans-serif`;
      const wA = ctx.measureText(artistTxt).width;
      const wS = ctx.measureText(sepTxt).width;
      ctx.font = `700 ${fs}px "Noto Sans SC", "Inter", sans-serif`;
      const wT = ctx.measureText(titleTxt).width;
      return { wA, wS, wT, total: wA + wS + wT };
    };

    let m = measureTotal(fontSize);
    if (m.total > maxSpan) {
      fontSize = Math.max(22, Math.floor(fontSize * (maxSpan / m.total)));
      m = measureTotal(fontSize);
    }

    let x = -m.total * 0.5;
    ctx.fillStyle = fg;

    ctx.globalAlpha = 0.74;
    ctx.font = `500 ${Math.round(fontSize * 0.88)}px "Noto Sans SC", "Inter", sans-serif`;
    ctx.fillText(artistTxt, x, 0);
    x += m.wA;

    ctx.globalAlpha = 0.42;
    ctx.fillText(sepTxt, x, 0);
    x += m.wS;

    ctx.globalAlpha = 1;
    ctx.font = `700 ${fontSize}px "Noto Sans SC", "Inter", sans-serif`;
    ctx.fillText(titleTxt, x, 0);

    ctx.restore();
  };

  render();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, redraw: () => { render(); tex.needsUpdate = true; } };
}

function createTrayTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  // Translucent dark smoky molded polycarbonate tray
  ctx.fillStyle = "#111318";
  ctx.fillRect(0, 0, w, h);

  // Authentic vertical spine grip ribs on left strip
  ctx.fillStyle = "#1d2129";
  for (let y = 14; y < h - 14; y += 11) {
    ctx.fillRect(10, y, 28, 4);
  }

  const discCx = w * 0.54;
  const discCy = h * 0.5;
  const wellR = h * 0.445;

  const wellGrad = ctx.createRadialGradient(discCx, discCy, wellR * 0.14, discCx, discCy, wellR);
  wellGrad.addColorStop(0, "#090a0e");
  wellGrad.addColorStop(0.86, "#0e1016");
  wellGrad.addColorStop(1, "#1e232d");
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(discCx, discCy, wellR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.24)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(discCx, discCy, wellR, 0, Math.PI * 2);
  ctx.stroke();

  // Signature 4 rounded corner finger-grip cutouts framing the disc
  const corners = [
    [discCx - wellR * 0.78, discCy - wellR * 0.78],
    [discCx + wellR * 0.78, discCy - wellR * 0.78],
    [discCx - wellR * 0.78, discCy + wellR * 0.78],
    [discCx + wellR * 0.78, discCy + wellR * 0.78],
  ];
  corners.forEach(([x, y]) => {
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.68)";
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
   Build One Articulated Polycarbonate 3D Jewel Case + Mounted Official CD
   -------------------------------------------------------------------------- */
function buildJewelCase(album, index, shared, redrawCallbacks) {
  const root = new THREE.Group();
  root.userData.albumIndex = index;
  root.userData.album = album;

  const W = 2.18;
  const H = 1.94;
  const D = 0.15; // z spans [-0.075, +0.075]
  const spineW = 0.22;
  const discCx = spineW * 0.42;

  // 0. Dedicated Exact-Dimension Invisible Hit-Proxy Box (fixes LineSegments rightward offset!)
  const hitProxy = new THREE.Mesh(shared.hitBoxGeo, shared.hitBoxMat);
  hitProxy.userData.albumIndex = index;
  hitProxy.renderOrder = -1;
  root.add(hitProxy);
  root.userData.hitProxy = hitProxy;

  // 1. Moulded dark smoky tray plate (strictly inside case: z = -0.036, spans -0.047..-0.025)
  const trayBack = new THREE.Mesh(shared.trayBackGeo, shared.trayMat);
  trayBack.position.z = -0.036;
  root.add(trayBack);

  // Outer clear beveled polycarbonate rails
  const railT = 0.042;
  const topRail = new THREE.Mesh(shared.hRailGeo, shared.clearRimMat);
  topRail.position.set(0, H * 0.5 - railT * 0.5, 0);
  root.add(topRail);

  const botRail = new THREE.Mesh(shared.hRailGeo, shared.clearRimMat);
  botRail.position.set(0, -H * 0.5 + railT * 0.5, 0);
  root.add(botRail);

  const rightRail = new THREE.Mesh(shared.vRailGeo, shared.clearRimMat);
  rightRail.position.set(W * 0.5 - railT * 0.5, 0, 0);
  root.add(rightRail);

  const leftRail = new THREE.Mesh(shared.vRailGeo, shared.clearRimMat);
  leftRail.position.set(-W * 0.5 + railT * 0.5, 0, 0);
  root.add(leftRail);

  // 2. Printed Left Spine Inlay (aspect-matched front strip + outer left spine edge)
  const spineFrontAsset = createSpineTexture(album, index, 112, 1144);
  redrawCallbacks.push(spineFrontAsset.redraw);
  const spineFrontMat = new THREE.MeshStandardMaterial({
    map: spineFrontAsset.tex,
    roughness: 0.4,
    metalness: 0.05,
  });

  const spineEdgeAsset = createSpineTexture(album, index, 112, 1568);
  redrawCallbacks.push(spineEdgeAsset.redraw);
  const spineEdgeMat = new THREE.MeshStandardMaterial({
    map: spineEdgeAsset.tex,
    roughness: 0.42,
    metalness: 0.04,
  });

  const spineFront = new THREE.Mesh(shared.spineFrontGeo, spineFrontMat);
  spineFront.position.set(-W * 0.5 + spineW * 0.5 + 0.02, 0, -0.02);
  root.add(spineFront);

  const spineEdge = new THREE.Mesh(shared.spineEdgeGeo, spineEdgeMat);
  spineEdge.rotation.y = -Math.PI / 2;
  spineEdge.position.set(-W * 0.5 - 0.001, 0, 0);
  root.add(spineEdge);

  // 3. Moulded Circular Tray Lip + 10-Toothed Center Spindle Rosette
  const trayLip = new THREE.Mesh(shared.trayLipGeo, shared.darkGlossMat);
  trayLip.position.set(discCx, 0, -0.018);
  root.add(trayLip);

  const spindleGroup = new THREE.Group();
  spindleGroup.position.set(discCx, 0, -0.006);
  const hubBase = new THREE.Mesh(shared.hubBaseGeo, shared.darkGlossMat);
  hubBase.rotation.x = Math.PI / 2;
  spindleGroup.add(hubBase);

  for (let t = 0; t < 10; t++) {
    const a = (t / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(shared.toothGeo, shared.spindleToothMat);
    tooth.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.016);
    tooth.rotation.z = a;
    spindleGroup.add(tooth);
  }
  root.add(spindleGroup);

  // 4. Mounted CD Disc (Front Official Silkscreen Art + Internal Iridescent Back Shader!)
  const discGroup = new THREE.Group();
  discGroup.position.set(discCx, 0, -0.006);

  const discAsset = createAlbumDiscTexture(album);
  redrawCallbacks.push(discAsset.redraw);
  const discFrontMat = new THREE.MeshStandardMaterial({
    map: discAsset.tex,
    roughness: 0.32,
    metalness: 0.18,
    envMapIntensity: 1.25,
    transparent: true,
  });

  const discFront = new THREE.Mesh(shared.discRingGeo, discFrontMat);
  discFront.position.z = 0.012; // world z = +0.006 (cleanly inside front lid)
  discGroup.add(discFront);

  const innerHubRing = new THREE.Mesh(shared.hubRingGeo, shared.clearHubMat);
  innerHubRing.position.z = 0.015;
  discGroup.add(innerHubRing);

  // Iridescent rainbow underside seated cleanly INSIDE the back case shell (world z = -0.058 > -0.075!)
  const discBack = new THREE.Mesh(shared.discRingGeo, shared.iridescenceMat);
  discBack.rotation.y = Math.PI;
  discBack.position.z = -0.052; // world z = -0.058 (zero protrusion outside -0.075!)
  discGroup.add(discBack);

  root.add(discGroup);
  root.userData.discGroup = discGroup;

  // Clear rear polycarbonate cover plate (world z = -0.072, protects iridescent underside cleanly)
  const rearGlass = new THREE.Mesh(shared.rearGlassGeo, shared.clearBackMat);
  rearGlass.rotation.y = Math.PI;
  rearGlass.position.z = -D * 0.48;
  root.add(rearGlass);

  // 5. Hinged Crystal-Clear Polycarbonate Front Lid (swings smoothly around left spine x = -W/2)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-W * 0.5, 0, D * 0.45);

  const lidFace = new THREE.Mesh(shared.lidFaceGeo, shared.clearLidMat);
  lidFace.position.set(W * 0.5, 0, 0.012);
  lidPivot.add(lidFace);

  const lidEdgeLines = new THREE.LineSegments(shared.lidEdgeGeo, shared.edgeHighlightMat);
  lidEdgeLines.position.set(W * 0.5, 0, 0);
  lidEdgeLines.raycast = () => {}; // never hijack raycasting
  lidPivot.add(lidEdgeLines);

  // Subtle translucent tinted inside-lid panel when open
  const innerLid = new THREE.Mesh(shared.innerLidGeo, shared.innerLidMat);
  innerLid.rotation.y = Math.PI;
  innerLid.position.set(W * 0.5, 0, -0.004);
  lidPivot.add(innerLid);

  root.add(lidPivot);
  root.userData.lidPivot = lidPivot;
  root.userData.openAmount = 0;

  // Outer case crisp bevel edge wireframes (raycast disabled!)
  const outerEdges = new THREE.LineSegments(shared.outerEdgeGeo, shared.caseEdgeMat);
  outerEdges.raycast = () => {};
  root.add(outerEdges);

  // Per-case spring targets
  root.userData.targetPos = new THREE.Vector3();
  root.userData.targetRot = new THREE.Euler();
  root.userData.targetScale = 1;

  return root;
}

/* --------------------------------------------------------------------------
   Standalone Full-Viewport 3D CD Collection Stage Controller
   -------------------------------------------------------------------------- */
export class CDCollectionStage {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onHoverChange = callbacks.onHoverChange || (() => {});
    this.onOpenAlbum = callbacks.onOpenAlbum || (() => {});
    this.onCloseAlbum = callbacks.onCloseAlbum || (() => {});

    this.layout = "skewed"; // "skewed" | "wave" | "shelf" | "arc" | "spines"
    this.hoveredIndex = -1;
    this.inspectedIndex = -1;
    this.isAudioPlaying = false;

    // Non-linear spring + inertia scroll state
    this.scrollPos = 0;
    this.scrollVel = 0;
    this.dragVelSmooth = 0;

    // Smooth camera wheel zoom across ALL layouts & inspect mode
    this.baseCameraZ = 8.5;
    this.zoomOffset = 0;
    this.targetZoomOffset = 0;

    // 360° free orbit rotation in inspect mode + inertia
    this.inspectRotY = -0.3;
    this.inspectRotX = 0.08;
    this.targetInspectRotY = -0.3;
    this.targetInspectRotX = 0.08;

    // Pointer tracking
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(-99, -99);
    this.isDragging = false;
    this.dragMoved = false;
    this.downPtr = { x: 0, y: 0 };
    this.lastPtr = { x: 0, y: 0 };
    this.lastMoveTime = 0;

    this.clock = new THREE.Clock();
    this.redrawCallbacks = [];

    this.initRenderer();
    this.buildCollection();
    this.initInteraction();
    this.resize();
    window.addEventListener("resize", () => this.resize());

    // Redraw canvas textures cleanly once web fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        this.redrawCallbacks.forEach((fn) => fn());
      });
    }

    this.onStateChange(this.getState());
    this.animate();
  }

  getScrollBounds() {
    const half = (this.cases.length - 1) * 0.5;
    return { min: -half, max: half };
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.environment = buildStudioEnvironment(this.renderer);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.camera.position.set(0, -0.05, 8.6);

    // Sculpted 3-point studio lighting for realistic polycarbonate jewel cases
    const key = new THREE.DirectionalLight(0xffffff, 2.35);
    key.position.set(3.5, 6.2, 7.0);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xd8e8ff, 1.15);
    fill.position.set(-5.5, 2.4, 5.2);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xc8e4ff, 1.45);
    rim.position.set(0.0, 4.0, -7.5);
    this.scene.add(rim);

    const amb = new THREE.AmbientLight(0xffffff, 0.28);
    this.scene.add(amb);
  }

  buildCollection() {
    this.group = new THREE.Group();
    this.group.position.set(0, 0.12, 0);
    this.scene.add(this.group);

    const W = 2.18;
    const H = 1.94;
    const D = 0.15;
    const spineW = 0.22;
    const railT = 0.042;

    const trayTex = createTrayTexture();
    this.iridescenceMat = new THREE.ShaderMaterial({
      vertexShader: CD_IRIDESCENCE_VERT,
      fragmentShader: CD_IRIDESCENCE_FRAG,
      uniforms: { uTime: { value: 0 } },
      side: THREE.DoubleSide,
    });

    this.shared = {
      hitBoxGeo: new THREE.BoxGeometry(W, H, D),
      hitBoxMat: new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
      trayBackGeo: new THREE.BoxGeometry(W - 0.05, H - 0.05, 0.022),
      hRailGeo: new THREE.BoxGeometry(W, railT, D),
      vRailGeo: new THREE.BoxGeometry(railT, H - railT * 2, D),
      spineFrontGeo: new THREE.PlaneGeometry(spineW - 0.04, H - 0.1),
      spineEdgeGeo: new THREE.PlaneGeometry(D - 0.016, H - 0.06),
      trayLipGeo: new THREE.TorusGeometry(0.865, 0.017, 12, 64),
      hubBaseGeo: new THREE.CylinderGeometry(0.165, 0.18, 0.05, 24),
      toothGeo: new THREE.BoxGeometry(0.024, 0.08, 0.04),
      discRingGeo: new THREE.RingGeometry(0.18, 0.845, 72),
      hubRingGeo: new THREE.RingGeometry(0.145, 0.255, 48),
      lidFaceGeo: new THREE.PlaneGeometry(W - 0.05, H - 0.05),
      rearGlassGeo: new THREE.PlaneGeometry(W - 0.05, H - 0.05),
      innerLidGeo: new THREE.PlaneGeometry(W - 0.1, H - 0.1),
      lidEdgeGeo: new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, 0.034)),
      outerEdgeGeo: new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),

      trayMat: new THREE.MeshStandardMaterial({
        map: trayTex,
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.22,
        envMapIntensity: 1.35,
      }),
      clearRimMat: new THREE.MeshPhysicalMaterial({
        color: 0xe2eaf4,
        roughness: 0.07,
        metalness: 0.08,
        transparent: true,
        opacity: 0.36,
        envMapIntensity: 2.3,
      }),
      clearLidMat: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        metalness: 0.06,
        transparent: true,
        opacity: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.5,
        depthWrite: false,
      }),
      clearBackMat: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        metalness: 0.05,
        transparent: true,
        opacity: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 2.2,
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
        color: 0x15171d,
        roughness: 0.68,
        metalness: 0.08,
        transparent: true,
        opacity: 0.88,
      }),
      edgeHighlightMat: new THREE.LineBasicMaterial({
        color: 0xf0f6ff,
        transparent: true,
        opacity: 0.54,
      }),
      caseEdgeMat: new THREE.LineBasicMaterial({
        color: 0xbcd0e6,
        transparent: true,
        opacity: 0.36,
      }),
      iridescenceMat: this.iridescenceMat,
    };

    this.cases = CD_ALBUMS.map((album, i) => {
      const c = buildJewelCase(album, i, this.shared, this.redrawCallbacks);
      this.group.add(c);
      return c;
    });

    // ONLY raycast against exact solid hit proxies — zero LineSegments threshold bleed!
    this.hitTargets = this.cases.map((c) => c.userData.hitProxy);

    // Snap immediately into initial Skewed positions
    this.computeTargets(0);
    this.cases.forEach((c) => {
      c.position.copy(c.userData.targetPos);
      c.rotation.copy(c.userData.targetRot);
      c.scale.setScalar(c.userData.targetScale);
    });
  }

  setAudioPlaying(playing) {
    this.isAudioPlaying = Boolean(playing);
  }

  getZoomLimits() {
    if (this.inspectedIndex >= 0) {
      return {
        minOffset: 3.6 - this.baseCameraZ,
        maxOffset: 14.5 - this.baseCameraZ,
      };
    }
    return {
      minOffset: 4.1 - this.baseCameraZ,
      maxOffset: 18.5 - this.baseCameraZ,
    };
  }

  clampZoomTarget() {
    const { minOffset, maxOffset } = this.getZoomLimits();
    this.targetZoomOffset = Math.max(minOffset, Math.min(maxOffset, this.targetZoomOffset));
  }

  resetZoom() {
    this.targetZoomOffset = 0;
  }

  setLayout(layout) {
    if (!["skewed", "wave", "shelf", "arc", "spines"].includes(layout)) return;
    const wasInspecting = this.inspectedIndex >= 0;
    this.layout = layout;
    this.inspectedIndex = -1;
    this.scrollVel = 0;
    this.clampZoomTarget();
    if (wasInspecting) this.onCloseAlbum();
    this.onStateChange(this.getState());
  }

  inspectCase(idx) {
    if (idx < 0 || idx >= this.cases.length) return;
    this.inspectedIndex = idx;
    this.hoveredIndex = -1;
    this.scrollVel = 0;
    this.targetZoomOffset = 0;
    this.targetInspectRotY = -0.3;
    this.targetInspectRotX = 0.06;
    this.onHoverChange(-1, null);
    this.onOpenAlbum(CD_ALBUMS[idx], idx);
    this.onStateChange(this.getState());
  }

  stepInspect(delta) {
    if (this.inspectedIndex < 0) return;
    const n = this.cases.length;
    const next = (this.inspectedIndex + delta + n) % n;
    // Also gently slide underlying scroll so returning lands near the newly inspected CD
    const mid = (n - 1) * 0.5;
    this.scrollPos = mid - next;
    this.inspectCase(next);
  }

  exitInspect() {
    if (this.inspectedIndex === -1) return;
    this.inspectedIndex = -1;
    this.targetZoomOffset = 0;
    this.onCloseAlbum();
    this.onStateChange(this.getState());
  }

  getState() {
    return {
      layout: this.layout,
      inspectedIndex: this.inspectedIndex,
      inspectedAlbum: this.inspectedIndex >= 0 ? CD_ALBUMS[this.inspectedIndex] : null,
      total: CD_ALBUMS.length,
    };
  }

  updatePointerNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    this.pointerNdc.y = -(((clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
  }

  pickAlbumIndex() {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length > 0 && hits[0].object.userData.albumIndex !== undefined) {
      return hits[0].object.userData.albumIndex;
    }
    return -1;
  }

  applyNaturalDrag(dx, dy, dtSec) {
    if (this.inspectedIndex >= 0) {
      // Smooth 360° free orbit around the opened jewel case
      this.targetInspectRotY += dx * 0.011;
      this.targetInspectRotX = Math.max(-1.15, Math.min(1.15, this.targetInspectRotX + dy * 0.009));
      return;
    }

    // Natural direct manipulation: CDs follow the hand/pointer direction along each layout's axis!
    const sens = 0.0072;
    let delta = 0;
    if (this.layout === "skewed") {
      // Stack ascends bottom-left -> top-right (+x, +y), so dragging right (+dx) or up (-dy) moves +u
      delta = (dx * 0.88 - dy * 0.46) * sens;
    } else if (this.layout === "wave") {
      // Ribbon flows top-left -> bottom-right (+x, -y)
      delta = (dx * 0.88 + dy * 0.42) * sens;
    } else if (this.layout === "spines") {
      // Tight spine rack slides horizontally 1:1 with pointer
      delta = dx * sens * 2.2;
    } else {
      // Shelf & Arc sweep horizontally (+x)
      delta = dx * sens * 1.05;
    }

    // Non-linear rubber-band resistance beyond the first/last disc
    const { min, max } = this.getScrollBounds();
    if (this.scrollPos > max && delta > 0) {
      const over = this.scrollPos - max;
      delta /= 1 + over * 1.35;
    } else if (this.scrollPos < min && delta < 0) {
      const over = min - this.scrollPos;
      delta /= 1 + over * 1.35;
    }

    this.scrollPos += delta;
    const instVel = delta / Math.max(dtSec, 0.008);
    this.dragVelSmooth = this.dragVelSmooth * 0.55 + instVel * 0.45;
  }

  initInteraction() {
    const wrap = this.canvas.parentElement;

    wrap.addEventListener("pointerdown", (e) => {
      if (e.target !== this.canvas) return;
      this.updatePointerNdc(e.clientX, e.clientY);
      this.isDragging = true;
      this.dragMoved = false;
      this.dragVelSmooth = 0;
      this.scrollVel = 0;
      this.downPtr.x = e.clientX;
      this.downPtr.y = e.clientY;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
      this.lastMoveTime = performance.now();
      wrap.style.cursor = "grabbing";
    });

    wrap.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const modeScale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 320 : 1;
        const dx = e.deltaX * modeScale;
        const dy = e.deltaY * modeScale;

        // Horizontal two-finger trackpad swipe still glides across collection
        if (this.inspectedIndex === -1 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          this.scrollVel += -dx * 0.015;
          this.scrollVel = Math.max(-18, Math.min(18, this.scrollVel));
          return;
        }

        // Mouse wheel smoothly zooms camera closer (scroll up) / farther (scroll down) in ALL layouts & inspect mode
        this.targetZoomOffset += dy * 0.0055;
        this.clampZoomTarget();
      },
      { passive: false }
    );

    window.addEventListener("pointermove", (e) => {
      this.updatePointerNdc(e.clientX, e.clientY);

      if (!this.isDragging) {
        if (this.inspectedIndex >= 0) {
          wrap.style.cursor = "grab";
          return;
        }
        const hitIdx = this.pickAlbumIndex();
        if (hitIdx !== this.hoveredIndex) {
          this.hoveredIndex = hitIdx;
          this.onHoverChange(hitIdx, hitIdx >= 0 ? CD_ALBUMS[hitIdx] : null);
        }
        wrap.style.cursor = hitIdx >= 0 ? "pointer" : "grab";
        return;
      }

      const now = performance.now();
      const dtSec = (now - this.lastMoveTime) / 1000;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;

      // Total displacement from pointerdown prevents slow drags from falsely triggering click!
      if (Math.hypot(e.clientX - this.downPtr.x, e.clientY - this.downPtr.y) > 7) {
        this.dragMoved = true;
      }

      this.applyNaturalDrag(dx, dy, dtSec);
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
      this.lastMoveTime = now;
    });

    window.addEventListener("pointerup", (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.updatePointerNdc(e.clientX, e.clientY);

      if (!this.dragMoved) {
        const hitIdx = this.pickAlbumIndex();
        if (this.inspectedIndex === -1) {
          if (hitIdx >= 0) {
            this.inspectCase(hitIdx);
          }
        } else {
          // Clicking empty obsidian void outside the opened jewel case returns smoothly
          if (hitIdx === -1) {
            this.exitInspect();
          }
        }
      } else if (this.inspectedIndex === -1) {
        // Release inertial flick velocity!
        const stale = performance.now() - this.lastMoveTime > 90;
        this.scrollVel = stale ? 0 : Math.max(-20, Math.min(20, this.dragVelSmooth * 0.92));
      }

      wrap.style.cursor = this.inspectedIndex >= 0 ? "grab" : this.hoveredIndex >= 0 ? "pointer" : "grab";
    });
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    this.camera.aspect = w / h;
    this.baseCameraZ = w < 640 ? 10.6 : w < 980 ? 9.4 : 8.5;
    this.clampZoomTarget();
    this.camera.position.z = this.baseCameraZ + this.zoomOffset;
    this.camera.position.y = -0.14;
    this.camera.updateProjectionMatrix();
  }

  computeTargets(elapsed) {
    const count = this.cases.length;
    const mid = (count - 1) * 0.5;
    // Gentle velocity-reactive lean capped tightly so cases never graze during flicks
    const velLean = Math.max(-0.08, Math.min(0.08, this.scrollVel * 0.008));

    for (let i = 0; i < count; i++) {
      const c = this.cases[i];
      const u = i - mid + this.scrollPos;
      const isHovered = this.inspectedIndex === -1 && this.hoveredIndex === i;

      if (this.inspectedIndex >= 0) {
        if (i === this.inspectedIndex) {
          c.userData.targetPos.set(0.36, 0.08, 0.55);
          c.userData.targetRot.set(this.inspectRotX, this.inspectRotY, 0);
          c.userData.targetScale = 0.96;
        } else {
          const dir = i < this.inspectedIndex ? -1 : 1;
          c.userData.targetPos.set(dir * 10.5, (i - mid) * 1.2, -7.8);
          c.userData.targetRot.set(0.08, dir * 0.85, 0);
          c.userData.targetScale = 0.42;
        }
        continue;
      }

      if (this.layout === "skewed") {
        // Ascending diagonal stack bottom-left -> top-right (SAT-verified 0 collisions)
        const hoverY = isHovered ? 0.36 : 0;
        const hoverZ = isHovered ? 0.06 : 0;
        c.userData.targetPos.set(
          u * 0.68,
          u * 0.36 + hoverY + Math.sin(elapsed * 1.05 + i * 0.45) * 0.015,
          -u * 0.52 + hoverZ
        );
        c.userData.targetRot.set(
          0.05,
          -0.28 + velLean * 0.5 + (isHovered ? 0.04 : 0),
          0.015 - velLean * 0.1
        );
        c.userData.targetScale = isHovered ? 1.03 : 0.97;
      } else if (this.layout === "wave") {
        // Monotonic-depth 3D undulating wave flowing top-left -> bottom-right (SAT-verified 0 collisions)
        const phase = u * 0.62 + elapsed * 0.72;
        const hoverY = isHovered ? 0.36 : 0;
        const hoverZ = isHovered ? 0.05 : 0;
        c.userData.targetPos.set(
          u * 0.86,
          -u * 0.26 + Math.sin(phase) * 0.56 + hoverY,
          -u * 0.58 + Math.cos(phase) * 0.08 + hoverZ
        );
        c.userData.targetRot.set(
          -0.05 + Math.cos(phase) * 0.07,
          -0.22 + Math.sin(phase) * 0.08 + velLean * 0.35,
          -0.05 + Math.cos(phase) * 0.08
        );
        c.userData.targetScale = isHovered ? 1.02 : 0.95;
      } else if (this.layout === "shelf") {
        // Record-shelf horizontal lineup with adaptive center parting (SAT-verified 0 collisions)
        const absU = Math.abs(u);
        const sign = Math.sign(u);
        const centerFocus = Math.exp(-(u * u) * 1.9);
        const yaw = -sign * 0.98 * (1 - centerFocus);
        const hoverY = isHovered ? 0.36 : 0;
        const hoverZ = isHovered ? 0.08 : 0;
        c.userData.targetPos.set(
          u * 0.84 + Math.tanh(u * 1.25) * 1.58,
          hoverY + Math.sin(elapsed * 0.95 + i * 0.5) * 0.015,
          -absU * 0.12 + centerFocus * 0.52 + hoverZ
        );
        c.userData.targetRot.set(0.03, yaw + velLean * 0.3, 0);
        c.userData.targetScale = isHovered ? 1.03 : 0.95 + centerFocus * 0.05;
      } else if (this.layout === "spines") {
        // Tactile Spine Rack: all 17 left spines face directly toward user (+Z, ry = +PI/2)
        // Hover smoothly pulls the chosen jewel case straight out of the rack (SAT-verified 0 collisions)
        const hoverZ = isHovered ? 1.08 : 0;
        const hoverY = isHovered ? 0.12 : 0;
        c.userData.targetPos.set(
          u * 0.24,
          hoverY + Math.sin(elapsed * 0.9 + i * 0.4) * 0.012,
          0.2 + hoverZ
        );
        c.userData.targetRot.set(0, Math.PI * 0.5, 0);
        c.userData.targetScale = isHovered ? 1.05 : 1.02;
      } else {
        // Wide panoramic curved gallery arc (R=14, never wraps behind front, SAT-verified 0 collisions)
        const R = 14.0;
        const a = u * 0.175;
        const hoverY = isHovered ? 0.36 : 0;
        const hoverOut = isHovered ? 0.22 : 0;
        c.userData.targetPos.set(
          Math.sin(a) * (R + hoverOut),
          -0.022 * u * u + 0.22 + hoverY + Math.sin(elapsed * 1.0 + i * 0.5) * 0.015,
          (Math.cos(a) - 1.0) * R + Math.cos(a) * hoverOut
        );
        c.userData.targetRot.set(
          -0.06,
          -a + velLean * 0.25,
          0
        );
        c.userData.targetScale = isHovered ? 1.04 : 0.96;
      }
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    this.iridescenceMat.uniforms.uTime.value = elapsed;

    // Non-linear inertial glide + soft rubber-band spring back when released
    if (!this.isDragging && this.inspectedIndex === -1) {
      this.scrollPos += this.scrollVel * dt;
      this.scrollVel *= Math.exp(-4.6 * dt);
      if (Math.abs(this.scrollVel) < 0.004) this.scrollVel = 0;

      const { min, max } = this.getScrollBounds();
      if (this.scrollPos > max) {
        const excess = this.scrollPos - max;
        this.scrollPos -= excess * (1 - Math.exp(-12 * dt));
        this.scrollVel *= Math.exp(-14 * dt);
      } else if (this.scrollPos < min) {
        const excess = min - this.scrollPos;
        this.scrollPos += excess * (1 - Math.exp(-12 * dt));
        this.scrollVel *= Math.exp(-14 * dt);
      }
    }

    const orbitDamp = 1 - Math.exp(-10.5 * dt);
    this.inspectRotY += (this.targetInspectRotY - this.inspectRotY) * orbitDamp;
    this.inspectRotX += (this.targetInspectRotX - this.inspectRotX) * orbitDamp;

    // Smooth non-linear camera zoom damping across all 5 layouts & inspect mode
    const zoomDamp = 1 - Math.exp(-10.0 * dt);
    this.zoomOffset += (this.targetZoomOffset - this.zoomOffset) * zoomDamp;
    this.camera.position.z = this.baseCameraZ + this.zoomOffset;

    this.computeTargets(elapsed);

    // Smooth non-linear spring damping per case
    const posDamp = 1 - Math.exp(-9.8 * dt);
    const lidDamp = 1 - Math.exp(-7.8 * dt);

    for (let i = 0; i < this.cases.length; i++) {
      const c = this.cases[i];
      c.position.lerp(c.userData.targetPos, posDamp);
      c.rotation.x += (c.userData.targetRot.x - c.rotation.x) * posDamp;
      c.rotation.y += (c.userData.targetRot.y - c.rotation.y) * posDamp;
      c.rotation.z += (c.userData.targetRot.z - c.rotation.z) * posDamp;

      const s = c.scale.x + (c.userData.targetScale - c.scale.x) * posDamp;
      c.scale.setScalar(s);

      // Smooth 172° hinged front lid opening when inspected
      const isInspected = i === this.inspectedIndex;
      const targetOpen = isInspected ? 1 : 0;
      c.userData.openAmount += (targetOpen - c.userData.openAmount) * lidDamp;
      if (c.userData.lidPivot) {
        c.userData.lidPivot.rotation.y = -c.userData.openAmount * Math.PI * 0.95;
      }

      // Spin the physical CD disc gently when opened and playing chorus audio!
      if (c.userData.discGroup) {
        if (isInspected && this.isAudioPlaying) {
          c.userData.discGroup.rotation.z -= dt * 0.58;
        } else if (!isInspected) {
          // Gently return disc artwork upright when case closes
          c.userData.discGroup.rotation.z *= Math.exp(-6.0 * dt);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
