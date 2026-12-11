/* ==========================================================================
   SUPSTEALER // START â€?Coin Flip 3D Engine + Glitch Shader + HUD Tracker
   ========================================================================== */

import * as THREE from "./vendor/three.module.js";
import { createCoinTextures, createSDCardTextures } from "./textures.js?v=4";
import { CDCollectionRig } from "./cd-collection.js?v=4";

export const SUBJECTS = [
  {
    id: "coin",
    code: "01",
    name: "BTC-2009",
    subtitle: "SILVER SPECIMEN // REEDED RIM",
    status: "TRACKING ACTIVE",
    tags: [
      { label: "BREACH-6503", anchor: [-1.15, 1.18, 0.2], offset: [-92, -32], box: [68, 52] },
      { label: "BREACH-6677", anchor: [0.95, 1.05, 0.25], offset: [32, -24], box: [56, 44] },
      { label: "PORT-8637", anchor: [-1.38, -0.08, 0.18], offset: [-106, -12], box: [62, 54] },
      { label: "CIPHER-6679", anchor: [-0.55, -1.25, 0.22], offset: [-78, 22], box: [76, 46] },
      { label: "TRACE-6811", anchor: [1.18, -0.82, 0.16], offset: [38, 16], box: [54, 42] },
    ],
  },
  {
    id: "sdcard",
    code: "02",
    name: "SD-256",
    subtitle: "EXTREME PRO // 200 MB/S UHS-I",
    status: "LOCKED TARGET",
    tags: [
      { label: "FIREWALL-8768", anchor: [-0.88, 1.24, 0.2], offset: [-108, -26], box: [70, 52] },
      { label: "FIREWALL-6809", anchor: [1.05, 0.72, 0.16], offset: [42, -16], box: [66, 48] },
      { label: "TRACE-6701", anchor: [0.68, -0.35, 0.22], offset: [56, 12], box: [64, 52] },
      { label: "KERNEL-8778", anchor: [-0.72, -1.08, 0.22], offset: [-92, 24], box: [74, 48] },
    ],
  },
  {
    id: "torus",
    code: "03",
    name: "TORUS-CORE",
    subtitle: "CONCENTRIC PORTAL // VOID RING",
    status: "PHASE RESONANCE",
    tags: [
      { label: "ROOTKIT-6808", anchor: [-0.25, 1.56, 0.18], offset: [-66, -42], box: [78, 48] },
      { label: "ROOTKIT-8020", anchor: [1.15, 0.96, 0.2], offset: [46, -18], box: [64, 46] },
      { label: "FIREWALL-6809", anchor: [1.48, -0.22, 0.18], offset: [44, 6], box: [66, 52] },
      { label: "PROXY-6810", anchor: [0.22, -1.48, 0.2], offset: [-36, 26], box: [72, 46] },
    ],
  },
  {
    id: "cube",
    code: "04",
    name: "CUBE-NODE",
    subtitle: "IRIDESCENT CAGE // LUMINOUS CORE",
    status: "CORE CONTAINMENT",
    tags: [
      { label: "NODE-6876", anchor: [-1.12, 1.12, 1.12], offset: [-86, -26], box: [68, 52] },
      { label: "PAYLOAD-6867", anchor: [1.18, 0.16, 1.05], offset: [48, -10], box: [62, 50] },
      { label: "ROOTKIT-6808", anchor: [0.0, 0.0, 0.65], offset: [-42, -8], box: [74, 68] },
      { label: "EXPLOIT-6452", anchor: [-0.95, -1.12, 0.95], offset: [-84, 24], box: [70, 48] },
    ],
  },
  {
    id: "cdvault",
    code: "05",
    name: "CD-VAULT",
    subtitle: "3D JEWEL CASES // IRIDESCENT DISC",
    status: "COLLECTION ACTIVE",
    tags: [],
  },
];

/* --------------------------------------------------------------------------
   Procedural Studio PMREM Environment (Crisp Softboxes for Chrome Specular)
   -------------------------------------------------------------------------- */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x161a20);

  const makePanel = (w, h, color, pos, lookAt = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Bright frontal studio softboxes behind camera so flat metallic coin & card faces gleam like real silver
  makePanel(14, 12, 0xe8eff7, [0, 1.5, 11]);
  makePanel(10, 8, 0xffffff, [6, 5, 9]);
  makePanel(9, 8, 0xa8b4c4, [-7, -2, 9]);
  // Overhead & edge rim light strips for crisp metallic bevel highlights
  makePanel(18, 6, 0xffffff, [0, 10, 3]);
  makePanel(6, 16, 0xe8f4ff, [11, 2, 2]);
  makePanel(6, 14, 0xdce7f5, [-11, -1, 2]);
  makePanel(12, 4, 0xffd584, [5, -9, 4]);
  makePanel(6, 10, 0x66ffff, [-8, 6, -6]);
  makePanel(14, 6, 0xdce4ee, [0, 3, -11]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

/* --------------------------------------------------------------------------
   Build the 4 Sculpted 3D Artifacts
   -------------------------------------------------------------------------- */
function createCoinArtifact() {
  const group = new THREE.Group();
  const frontTex = createCoinTextures(false);
  const backTex = createCoinTextures(true);

  const radius = 1.56;
  const thickness = 0.22;

  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex.map,
    bumpMap: frontTex.bumpMap,
    bumpScale: 0.095,
    roughnessMap: frontTex.roughnessMap,
    emissiveMap: frontTex.map,
    emissive: 0xdbe4f0,
    emissiveIntensity: 0.34,
    metalness: 0.72,
    roughness: 0.34,
    envMapIntensity: 1.65,
  });

  const backMat = new THREE.MeshStandardMaterial({
    map: backTex.map,
    bumpMap: backTex.bumpMap,
    bumpScale: 0.095,
    roughnessMap: backTex.roughnessMap,
    emissiveMap: backTex.map,
    emissive: 0xdbe4f0,
    emissiveIntensity: 0.34,
    metalness: 0.72,
    roughness: 0.34,
    envMapIntensity: 1.65,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe8,
    metalness: 0.98,
    roughness: 0.18,
    envMapIntensity: 1.75,
  });

  // Main cylinder body rotated so circular caps face +Z / -Z and â‚?+ 2009 stand upright
  const cylGeo = new THREE.CylinderGeometry(radius, radius, thickness, 128, 1);
  cylGeo.rotateX(Math.PI / 2);
  cylGeo.rotateZ(Math.PI / 2);
  const cylMesh = new THREE.Mesh(cylGeo, [rimMat, frontMat, backMat]);
  group.add(cylMesh);

  // Raised beveled chrome rim rings on front & back
  const bevelGeo = new THREE.TorusGeometry(radius - 0.035, 0.058, 22, 128);
  const frontBevel = new THREE.Mesh(bevelGeo, rimMat);
  frontBevel.position.z = thickness * 0.5 - 0.025;
  group.add(frontBevel);

  const backBevel = new THREE.Mesh(bevelGeo, rimMat);
  backBevel.position.z = -thickness * 0.5 + 0.025;
  group.add(backBevel);

  // 120 physical reeded metallic edge ridges around circumference
  const ridgeCount = 120;
  const ridgeGeo = new THREE.BoxGeometry(0.026, 0.034, thickness * 0.92);
  const ridges = new THREE.InstancedMesh(ridgeGeo, rimMat, ridgeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (radius + 0.008), Math.sin(a) * (radius + 0.008), 0);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    ridges.setMatrixAt(i, dummy.matrix);
  }
  ridges.instanceMatrix.needsUpdate = true;
  group.add(ridges);

  return group;
}

function createSDCardArtifact() {
  const group = new THREE.Group();
  const { frontMap, bumpMap, backMap } = createSDCardTextures();

  // Authentic SD card silhouette with top-right 45-deg cut corner & left lock notch
  const w = 1.98;
  const h = 2.64;
  const hw = w / 2;
  const hh = h / 2;
  const cut = 0.42;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + 0.08, -hh);
  shape.lineTo(hw - 0.08, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + 0.08);
  shape.lineTo(hw, hh - cut);
  shape.lineTo(hw - cut, hh);
  shape.lineTo(-hw + 0.08, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - 0.08);
  // Left lock-switch notch
  shape.lineTo(-hw, 0.48);
  shape.lineTo(-hw + 0.09, 0.44);
  shape.lineTo(-hw + 0.09, 0.02);
  shape.lineTo(-hw, -0.02);
  shape.lineTo(-hw, -hh + 0.08);
  shape.quadraticCurveTo(-hw, -hh, -hw + 0.08, -hh);

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.032,
    bevelSegments: 4,
  });
  extrudeGeo.center();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    metalness: 0.72,
    roughness: 0.32,
    envMapIntensity: 1.4,
  });

  const body = new THREE.Mesh(extrudeGeo, bodyMat);
  group.add(body);

  // Front sticker plane clipped cleanly inside card bounds
  const faceGeo = new THREE.PlaneGeometry(w * 0.88, h * 0.86);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.03,
    emissiveMap: frontMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.22,
    metalness: 0.14,
    roughness: 0.42,
    envMapIntensity: 1.2,
  });
  const frontFace = new THREE.Mesh(faceGeo, frontMat);
  frontFace.position.set(-0.02, -0.06, 0.118);
  group.add(frontFace);

  // Rear contact pins face
  const backMat = new THREE.MeshStandardMaterial({
    map: backMap,
    emissiveMap: backMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
    metalness: 0.72,
    roughness: 0.28,
    envMapIntensity: 1.5,
  });
  const backFace = new THREE.Mesh(faceGeo, backMat);
  backFace.rotation.y = Math.PI;
  backFace.position.set(0.02, 0.02, -0.118);
  group.add(backFace);

  // Metallic silver/amber physical write-protect lock switch
  const switchMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.26, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xe6c164, metalness: 0.85, roughness: 0.25 })
  );
  switchMesh.position.set(-hw + 0.03, 0.28, 0);
  group.add(switchMesh);

  // Default dramatic studio angle matching reference shot
  group.userData.baseTilt = new THREE.Euler(-0.18, 0.32, -0.34);
  return group;
}

function createTorusPortalArtifact() {
  const group = new THREE.Group();

  // Pitch-black central void sphere blocking interior light
  const voidCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.04, 48, 48),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  group.add(voidCore);

  // Blazing white-silver inner glowing portal rim
  const innerGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.65,
    metalness: 0.9,
    roughness: 0.12,
  });
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.068, 28, 128), innerGlowMat);
  group.add(innerRing);

  // Concentric brushed chrome ring
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f8,
    metalness: 0.98,
    roughness: 0.12,
    envMapIntensity: 1.9,
  });
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.085, 28, 128), chromeMat);
  group.add(midRing);

  // Warm metallic gold segmented outer orbital armor plates (signature look in shot t2)
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c96b,
    emissive: 0x3b2606,
    emissiveIntensity: 0.45,
    metalness: 0.94,
    roughness: 0.2,
    envMapIntensity: 1.85,
  });

  const outerSegments = new THREE.Group();
  const arcConfigs = [
    { start: 0.22, len: 1.15, rad: 1.54, tube: 0.105, rz: 0.1 },
    { start: 2.02, len: 0.85, rad: 1.58, tube: 0.09, rz: -0.08 },
    { start: 3.35, len: 1.25, rad: 1.54, tube: 0.105, rz: 0.12 },
    { start: 5.05, len: 0.82, rad: 1.58, tube: 0.085, rz: -0.1 },
  ];
  arcConfigs.forEach((cfg) => {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(cfg.rad, cfg.tube, 20, 64, cfg.len), goldMat);
    seg.rotation.z = cfg.start;
    seg.rotation.x = cfg.rz;
    outerSegments.add(seg);
  });
  group.add(outerSegments);

  // Subtle diagonal chrome energy ring
  const diagRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.025, 16, 100),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x88f5ff,
      emissiveIntensity: 0.7,
      metalness: 0.95,
      roughness: 0.15,
    })
  );
  diagRing.rotation.set(0.32, 0.28, 0);
  group.add(diagRing);

  group.userData.update = (t) => {
    outerSegments.rotation.z = t * 0.42;
    diagRing.rotation.z = -t * 0.75;
    diagRing.rotation.x = 0.28 + Math.sin(t * 1.1) * 0.16;
  };

  return group;
}

function createWireframeCubeArtifact() {
  const group = new THREE.Group();

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4fa,
    metalness: 0.98,
    roughness: 0.1,
    envMapIntensity: 2.0,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf7d27a,
    emissive: 0x3a2a0a,
    emissiveIntensity: 0.4,
    metalness: 0.95,
    roughness: 0.16,
  });

  // Helper to build physical 3D metallic cube struts
  const buildCage = (size, thickness, mat) => {
    const cage = new THREE.Group();
    const h = size / 2;
    const cylH = new THREE.CylinderGeometry(thickness, thickness, size, 12);

    const offsets = [
      [-h, -h],
      [h, -h],
      [-h, h],
      [h, h],
    ];
    offsets.forEach(([a, b]) => {
      // Y-aligned edges
      const ey = new THREE.Mesh(cylH, mat);
      ey.position.set(a, 0, b);
      cage.add(ey);

      // X-aligned edges
      const ex = new THREE.Mesh(cylH, mat);
      ex.rotation.z = Math.PI / 2;
      ex.position.set(0, a, b);
      cage.add(ex);

      // Z-aligned edges
      const ez = new THREE.Mesh(cylH, mat);
      ez.rotation.x = Math.PI / 2;
      ez.position.set(a, b, 0);
      cage.add(ez);
    });

    // Crisp corner spheres
    const cornerGeo = new THREE.SphereGeometry(thickness * 1.45, 14, 14);
    for (const x of [-h, h]) {
      for (const y of [-h, h]) {
        for (const z of [-h, h]) {
          const c = new THREE.Mesh(cornerGeo, mat);
          c.position.set(x, y, z);
          cage.add(c);
        }
      }
    }
    return cage;
  };

  // Outer chrome cage + nested inner structural truss cage
  const outerCage = buildCage(2.38, 0.036, chromeMat);
  group.add(outerCage);

  const innerCage = buildCage(1.94, 0.022, goldTrimMat);
  group.add(innerCage);

  // Subtle iridescent translucent glass shell
  const glassCube = new THREE.Mesh(
    new THREE.BoxGeometry(2.32, 2.32, 2.32),
    new THREE.MeshPhysicalMaterial({
      color: 0xcceeff,
      metalness: 0.18,
      roughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
      iridescenceThicknessRange: [140, 520],
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      envMapIntensity: 1.9,
    })
  );
  group.add(glassCube);

  // Crisp glowing diagonal wire accents
  const wireEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.14, 2.14, 2.14)),
    new THREE.LineBasicMaterial({ color: 0x88f5ff, transparent: true, opacity: 0.55 })
  );
  group.add(wireEdges);

  // Blazing luminous white core inside the cube (signature focal point in shot t3)
  const coreGroup = new THREE.Group();
  const coreOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.66, 36, 36),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.9,
      metalness: 0.4,
      roughness: 0.15,
    })
  );
  coreGroup.add(coreOrb);

  const coreRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.036, 18, 84),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.15,
      metalness: 0.9,
      roughness: 0.12,
    })
  );
  coreGroup.add(coreRing1);

  const coreRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.024, 16, 72),
    new THREE.MeshStandardMaterial({
      color: 0x99ffff,
      emissive: 0x66ffff,
      emissiveIntensity: 1.0,
      metalness: 0.8,
      roughness: 0.15,
    })
  );
  coreRing2.rotation.x = Math.PI / 2;
  coreGroup.add(coreRing2);
  group.add(coreGroup);

  group.userData.update = (t) => {
    coreRing1.rotation.x = t * 1.4;
    coreRing1.rotation.y = t * 0.9;
    coreRing2.rotation.y = -t * 1.8;
    coreRing2.rotation.z = t * 0.7;
    const pulse = 1 + Math.sin(t * 3.2) * 0.045;
    coreOrb.scale.setScalar(pulse);
  };

  return group;
}

/* --------------------------------------------------------------------------
   Custom GLSL Post-Processing Glitch, Cyan Hologram & White Strobe Pass
   -------------------------------------------------------------------------- */
const POST_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAGMENT = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uGlitch;
  uniform float uCyan;
  uniform float uFlash;
  uniform vec2 uRes;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uRes.x / max(uRes.y, 1.0);

    // Quantized horizontal slice tearing during glitch bursts
    float tStep = floor(uTime * 22.0);
    float bandA = floor(uv.y * 18.0);
    float bandB = floor(uv.y * 54.0);

    float rndA = hash12(vec2(bandA, tStep));
    float rndB = hash12(vec2(bandB, tStep + 17.3));

    float tearMask = step(1.0 - uGlitch * 0.72, rndA);
    float microMask = step(1.0 - uGlitch * 0.55, rndB);

    float shiftX = (rndA - 0.5) * 0.16 * uGlitch * tearMask
                 + (rndB - 0.5) * 0.045 * uGlitch * microMask;

    // Subtle constant studio micro-slice accent (occasional crisp 1-band glitch)
    float ambientPulse = smoothstep(0.96, 1.0, sin(uTime * 2.1 + bandA * 1.7));
    shiftX += (rndB - 0.5) * 0.014 * ambientPulse;

    vec2 sampleUv = clamp(vec2(uv.x + shiftX, uv.y), 0.001, 0.999);

    // Chromatic aberration (refined hairline baseline + explosive burst during glitch/flip)
    vec2 fromCenter = uv - 0.5;
    float radial = length(fromCenter * vec2(aspect, 1.0));
    float chroma = 0.0007 + radial * 0.0012 + uGlitch * 0.022 + uCyan * 0.015;

    float r = texture2D(tDiffuse, clamp(sampleUv + vec2(chroma, 0.0), 0.001, 0.999)).r;
    float g = texture2D(tDiffuse, sampleUv).g;
    float b = texture2D(tDiffuse, clamp(sampleUv - vec2(chroma, 0.0), 0.001, 0.999)).b;
    vec3 col = vec3(r, g, b);

    // Subtle horizontal bloom smear on bright specular metallic highlights
    vec3 bloom = vec3(0.0);
    for (int i = -2; i <= 2; i++) {
      float fi = float(i);
      vec3 s = texture2D(tDiffuse, clamp(sampleUv + vec2(fi * 0.0045, 0.0), 0.001, 0.999)).rgb;
      bloom += max(s - 0.72, 0.0);
    }
    col += bloom * 0.14;

    // Electric Cyan Hologram / Wireframe Glitch Pulse (#66FFFF â€?reference shot t0)
    if (uCyan > 0.001) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      // Edge / contrast boost for high-energy cyber scan look
      float edgeL = dot(texture2D(tDiffuse, clamp(sampleUv + vec2(0.006, 0.0), 0.001, 0.999)).rgb, vec3(0.333));
      float edgeU = dot(texture2D(tDiffuse, clamp(sampleUv + vec2(0.0, 0.006), 0.001, 0.999)).rgb, vec3(0.333));
      float edge = abs(lum - edgeL) + abs(lum - edgeU);
      float scan = 0.78 + 0.22 * sin(uv.y * uRes.y * 0.75);
      vec3 cyanCol = vec3(0.38, 1.0, 0.98) * (pow(lum, 0.75) * 1.45 + edge * 3.8) * scan;
      // Preserve dark void background cleanly
      float objMask = smoothstep(0.03, 0.12, lum + edge);
      col = mix(col, cyanCol * objMask, uCyan * 0.88);
    }

    // White-Flash Inverted Horizontal Wipe Transition (reference shot t1)
    if (uFlash > 0.001) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      float band = smoothstep(0.28, 0.0, abs(uv.y - 0.52));
      vec3 inv = mix(col, vec3(1.0) - col * 0.92, uFlash * 0.72 * step(0.04, lum));
      col = inv + vec3(0.95, 0.98, 1.0) * (band * uFlash * 0.65);
    }

    // Subtle film grain on non-black regions
    float grain = (hash12(uv * uRes + fract(uTime * 19.7)) - 0.5) * 0.035;
    col += grain * smoothstep(0.0, 0.18, dot(col, vec3(0.333)));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/* --------------------------------------------------------------------------
   Main Interactive 3D Stage Controller
   -------------------------------------------------------------------------- */
export class CoinFlipStage {
  constructor(canvas, hudCanvas, onSubjectChange, onCDStateChange) {
    this.canvas = canvas;
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext("2d");
    this.onSubjectChange = onSubjectChange || (() => {});
    this.onCDStateChange = onCDStateChange || (() => {});

    this.currentIndex = 0;
    this.autoPlay = true;
    this.lastSwitchTime = performance.now();
    this.autoIntervalMs = 6400;

    // Interactive orbit & flip physics state
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPtr = { x: 0, y: 0 };
    this.rotY = 0;
    this.rotX = 0.08;
    this.velY = 0.0065;
    this.velX = 0;
    this.flipImpulseY = 0;
    this.flipImpulseX = 0;
    this.mouseNdc = { x: 0, y: 0 };

    // Post-process transient FX envelopes
    this.fx = { glitch: 0, cyan: 0, flash: 0 };
    this.nextAmbientGlitch = performance.now() + 2600;
    this.clock = new THREE.Clock();

    this.initRenderer();
    this.initScene();
    this.initPostProcess();
    this.initInteraction();
    this.resize();
    window.addEventListener("resize", () => this.resize());

    // Initial entry cyan glitch scan
    this.triggerGlitch(0.65, 0.72, 0.15);
    this.onSubjectChange(SUBJECTS[this.currentIndex], this.currentIndex);
    this.animate();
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
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.environment = buildStudioEnvironment(this.renderer);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.camera.position.set(0, 0, 7.6);

    // Dramatic studio key, frontal fill & rim lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(2.8, 4.2, 8.0);
    this.scene.add(keyLight);

    const frontFill = new THREE.DirectionalLight(0xe4eef8, 1.65);
    frontFill.position.set(-3.2, -1.2, 7.5);
    this.scene.add(frontFill);

    const rimLeft = new THREE.DirectionalLight(0x88f5ff, 1.55);
    rimLeft.position.set(-5.5, 2.0, -3.5);
    this.scene.add(rimLeft);

    const rimGold = new THREE.DirectionalLight(0xffd27d, 1.45);
    rimGold.position.set(4.5, -4.5, -2.0);
    this.scene.add(rimGold);

    const hemi = new THREE.HemisphereLight(0xdce6f4, 0x262c36, 1.05);
    this.scene.add(hemi);

    // Pivot container that rotates + scales smoothly
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    this.artifacts = [
      createCoinArtifact(),
      createSDCardArtifact(),
      createTorusPortalArtifact(),
      createWireframeCubeArtifact(),
    ];

    this.artifacts.forEach((art, i) => {
      art.visible = i === 0;
      this.pivot.add(art);
    });

    // 5th mode: Interactive 3D CD Collection mounted independently in zero-gravity studio scene
    this.cdRig = new CDCollectionRig((cdState) => {
      this.onCDStateChange(cdState);
    });
    this.cdRig.group.visible = false;
    this.cdRig.group.position.set(0, 0.12, 0);
    this.scene.add(this.cdRig.group);
  }

  initPostProcess() {
    const dpr = this.renderer.getPixelRatio();
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));

    this.renderTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      samples: 4,
    });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERTEX,
      fragmentShader: POST_FRAGMENT,
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uTime: { value: 0 },
        uGlitch: { value: 0 },
        uCyan: { value: 0 },
        uFlash: { value: 0 },
        uRes: { value: new THREE.Vector2(w, h) },
      },
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  isCDMode() {
    return this.currentIndex === 4;
  }

  setCDLayout(layout) {
    if (!this.cdRig) return;
    this.cdRig.setLayout(layout);
  }

  exitCDInspect() {
    if (!this.cdRig) return;
    this.cdRig.exitInspect();
  }

  initInteraction() {
    const stage = this.canvas.parentElement;

    stage.addEventListener("pointerdown", (e) => {
      if (e.target !== this.canvas) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
    });

    stage.addEventListener(
      "wheel",
      (e) => {
        if (!this.isCDMode()) return;
        e.preventDefault();
        this.cdRig.handleWheel(e.deltaY);
      },
      { passive: false }
    );

    window.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNdc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      this.mouseNdc.y = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);

      if (this.isCDMode() && !this.isDragging) {
        const hit = this.cdRig.handlePointerMove(this.mouseNdc.x, this.mouseNdc.y, this.camera);
        stage.style.cursor = this.cdRig.inspectedIndex >= 0 ? "grab" : hit ? "pointer" : "default";
      } else if (!this.isCDMode() && !this.isDragging) {
        stage.style.cursor = "grab";
      }

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

      if (this.isCDMode()) {
        this.cdRig.handleDrag(dx, dy);
      } else {
        this.velY = dx * 0.0085;
        this.velX = dy * 0.0065;
        this.rotY += dx * 0.011;
        this.rotX = Math.max(-1.05, Math.min(1.05, this.rotX + dy * 0.009));
      }

      this.lastPtr.x = e.clientX;
      this.lastPtr.y = e.clientY;
    });

    window.addEventListener("pointerup", () => {
      if (this.isDragging && !this.dragMoved) {
        if (this.isCDMode()) {
          this.cdRig.handleClick(this.mouseNdc.x, this.mouseNdc.y, this.camera);
        } else {
          // Clicking directly on the 3D subject triggers a kinetic coin flip & cut!
          this.flipNext();
        }
      }
      this.isDragging = false;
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
    // Scale camera distance gracefully so full artifact + HUD brackets stay clear of bottom dock
    this.camera.position.z = w < 640 ? 10.4 : w < 960 ? 9.2 : 8.5;
    this.camera.position.y = -0.34;
    this.camera.updateProjectionMatrix();

    const rtW = Math.max(1, Math.floor(w * dpr));
    const rtH = Math.max(1, Math.floor(h * dpr));
    this.renderTarget.setSize(rtW, rtH);
    this.postMat.uniforms.uRes.value.set(rtW, rtH);

    this.hudCanvas.width = rtW;
    this.hudCanvas.height = rtH;
    this.hudWidth = w;
    this.hudHeight = h;
    this.hudDpr = dpr;
  }

  triggerGlitch(glitch = 0.85, cyan = 0.85, flash = 0.0) {
    this.fx.glitch = Math.max(this.fx.glitch, glitch);
    this.fx.cyan = Math.max(this.fx.cyan, cyan);
    this.fx.flash = Math.max(this.fx.flash, flash);
  }

  setSubject(idx, withFlip = true) {
    const total = SUBJECTS.length;
    const next = ((idx % total) + total) % total;
    this.lastSwitchTime = performance.now();

    const applyVisibility = () => {
      const cdActive = next === 4;
      this.pivot.visible = !cdActive;
      this.artifacts.forEach((a, i) => (a.visible = !cdActive && i === next));
      this.cdRig.group.visible = cdActive;
      this.currentIndex = next;
      if (!cdActive) {
        this.rotY = next === 3 ? 0.52 : -0.22;
        this.rotX = next === 3 ? 0.26 : 0.08;
      } else {
        this.cdRig.exitInspect();
      }
      this.onSubjectChange(SUBJECTS[this.currentIndex], this.currentIndex);
      if (cdActive) this.onCDStateChange(this.cdRig.getState());
    };

    if (withFlip) {
      this.flipImpulseY = 0.34;
      this.flipImpulseX = (Math.random() - 0.5) * 0.14;
      this.triggerGlitch(next === 4 ? 0.55 : 1.0, next % 2 === 0 ? 0.85 : 0.45, next === 4 ? 0.35 : 0.92);
      setTimeout(applyVisibility, 95);
    } else {
      applyVisibility();
    }
  }

  flipNext() {
    // When cycling inside the 4 classic artifacts, cycle 0->1->2->3->0 (or from CD Vault back to 0)
    const next = this.isCDMode() ? 0 : (this.currentIndex + 1) % 4;
    this.setSubject(next, true);
  }

  toggleAuto() {
    this.autoPlay = !this.autoPlay;
    this.lastSwitchTime = performance.now();
    return this.autoPlay;
  }

  /* ------------------------------------------------------------------------
     Real-Time 3D-to-2D Projected Cyber HUD Tracking Overlay
     ------------------------------------------------------------------------ */
  renderHUD(elapsed) {
    const ctx = this.hudCtx;
    const w = this.hudWidth;
    const h = this.hudHeight;
    const dpr = this.hudDpr;
    if (!w || !h) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (this.isCDMode()) {
      ctx.restore();
      return;
    }

    const subject = SUBJECTS[this.currentIndex];
    const activeArt = this.artifacts[this.currentIndex];
    if (!activeArt) {
      ctx.restore();
      return;
    }
    activeArt.updateWorldMatrix(true, false);

    const glitchJitter = this.fx.glitch * 12;
    const cyanTint = this.fx.cyan > 0.25;
    const lineCol = cyanTint ? "rgba(102, 255, 255, 0.85)" : "rgba(255, 255, 255, 0.58)";
    const bracketCol = cyanTint ? "rgba(102, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.72)";

    const vec = new THREE.Vector3();
    const projected = [];

    subject.tags.forEach((tag, i) => {
      vec.set(tag.anchor[0], tag.anchor[1], tag.anchor[2]);
      vec.applyMatrix4(activeArt.matrixWorld);
      vec.project(this.camera);

      let sx = (vec.x * 0.5 + 0.5) * w;
      let sy = (-vec.y * 0.5 + 0.5) * h;

      // Subtle glitch jitter
      if (glitchJitter > 0.5) {
        sx += (Math.sin(elapsed * 90 + i * 13) * glitchJitter);
        sy += (Math.cos(elapsed * 75 + i * 7) * glitchJitter * 0.4);
      }

      projected.push({ sx, sy, tag });
    });

    // Subtle thin connecting mesh lines between neighboring tracked points
    ctx.strokeStyle = cyanTint ? "rgba(102, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < projected.length - 1; i++) {
      const a = projected[i];
      const b = projected[i + 1];
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    // Draw corner brackets, feature squares, leader lines, and monospace coordinate badges
    ctx.font = '500 10px "JetBrains Mono", ui-monospace, Menlo, monospace';
    ctx.textBaseline = "top";

    projected.forEach(({ sx, sy, tag }, idx) => {
      // 1. Small feature tracking reticle box right on the 3D vertex
      const sq = 10 + (idx % 2) * 4;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(sx - sq / 2, sy - sq / 2, sq, sq);

      ctx.fillStyle = cyanTint ? "#66ffff" : "#ffffff";
      ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);

      // 2. Corner-bracketed region framing the feature (iconic Frederico Ferreira look)
      const bw = tag.box[0];
      const bh = tag.box[1];
      const bx = sx - bw / 2;
      const by = sy - bh / 2;
      const arm = 7;

      ctx.strokeStyle = bracketCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(bx, by + arm);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + arm, by);
      // Top-right
      ctx.moveTo(bx + bw - arm, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + arm);
      // Bottom-left
      ctx.moveTo(bx, by + bh - arm);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + arm, by + bh);
      // Bottom-right
      ctx.moveTo(bx + bw - arm, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx + bw, by + bh - arm);
      ctx.stroke();

      // 3. Leader line to dark translucent telemetry label (clamped cleanly above bottom dock)
      const lx = Math.max(18, Math.min(w - 118, sx + tag.offset[0]));
      const ly = Math.max(82, Math.min(h - 196, sy + tag.offset[1]));

      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(lx + (tag.offset[0] < 0 ? 74 : 0), ly + 11);
      ctx.stroke();

      // 4. Dark translucent badge with uppercase ID + live normalized X/Y coordinates
      const normX = (sx / w).toFixed(3);
      const normY = (sy / h).toFixed(3);
      const coordText = `X${normX} Y${normY}`;

      const padX = 6;
      const boxW = Math.max(ctx.measureText(tag.label).width, ctx.measureText(coordText).width) + padX * 2;
      const boxH = 26;

      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(lx, ly, boxW, boxH);
      ctx.strokeStyle = cyanTint ? "rgba(102, 255, 255, 0.55)" : "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(lx, ly, boxW, boxH);

      ctx.fillStyle = cyanTint ? "#88ffff" : "#ffffff";
      ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, Menlo, monospace';
      ctx.fillText(tag.label, lx + padX, ly + 3.5);

      ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
      ctx.font = '400 8.5px "JetBrains Mono", ui-monospace, Menlo, monospace';
      ctx.fillText(coordText, lx + padX, ly + 14.5);
    });

    ctx.restore();
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    const now = performance.now();

    // Periodic ambient cyan/scanline glitch bursts (disabled in pure CD Vault mode)
    if (!this.isCDMode() && now > this.nextAmbientGlitch) {
      this.nextAmbientGlitch = now + 2600 + Math.random() * 2400;
      const isCyan = Math.random() > 0.35;
      this.triggerGlitch(0.55 + Math.random() * 0.35, isCyan ? 0.82 : 0.15, 0);
    }

    // Auto-choreographed sequence through the 4 classic artifacts (paused in CD Vault mode)
    if (this.autoPlay && !this.isCDMode() && !this.isDragging && now - this.lastSwitchTime > this.autoIntervalMs) {
      this.flipNext();
    }

    if (this.isCDMode()) {
      this.cdRig.update(dt, elapsed);
    } else {
      // Smooth rotational momentum + hero poise per artifact
      if (!this.isDragging) {
        if (this.currentIndex === 0 || this.currentIndex === 3) {
          this.rotY += 0.0075 + this.velY + this.flipImpulseY;
        } else {
          const swayTarget = Math.sin(elapsed * 0.72) * 0.42;
          this.rotY += (swayTarget - this.rotY) * 0.045 + this.velY + this.flipImpulseY;
        }
        this.rotX += this.velX + this.flipImpulseX;
        this.velY *= 0.94;
        this.velX *= 0.92;
        this.flipImpulseY *= 0.86;
        this.flipImpulseX *= 0.86;
        const baseX = this.currentIndex === 3 ? 0.26 : 0.08;
        const targetX = baseX + this.mouseNdc.y * 0.16;
        this.rotX += (targetX - this.rotX) * 0.045;
      }

      this.pivot.position.y = Math.sin(elapsed * 1.45) * 0.06 + 0.14;
      this.pivot.position.x = this.mouseNdc.x * 0.12;
      this.pivot.rotation.y = this.rotY + this.mouseNdc.x * 0.14;
      this.pivot.rotation.x = this.rotX;

      const activeArt = this.artifacts[this.currentIndex];
      if (activeArt) {
        if (activeArt.userData.baseTilt) {
          activeArt.rotation.copy(activeArt.userData.baseTilt);
        }
        if (activeArt.userData.update) {
          activeArt.userData.update(elapsed);
        }
      }
    }

    // Decay glitch / cyan / white-flash envelopes crisply
    this.fx.glitch *= Math.pow(0.015, dt);
    this.fx.cyan *= Math.pow(0.025, dt);
    this.fx.flash *= Math.pow(0.0008, dt);
    if (this.fx.glitch < 0.005) this.fx.glitch = 0;
    if (this.fx.cyan < 0.005) this.fx.cyan = 0;
    if (this.fx.flash < 0.005) this.fx.flash = 0;

    this.postMat.uniforms.uTime.value = elapsed;
    this.postMat.uniforms.uGlitch.value = this.fx.glitch;
    this.postMat.uniforms.uCyan.value = this.fx.cyan;
    this.postMat.uniforms.uFlash.value = this.fx.flash;

    // Pass 1 & 2: Render pure studio PBR in CD-VAULT mode (unless explicit glitch pulse), else run Cyber-HUD glitch post-process
    if (this.isCDMode() && this.fx.glitch < 0.01 && this.fx.cyan < 0.01 && this.fx.flash < 0.01) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.renderer.setRenderTarget(this.renderTarget);
      this.renderer.render(this.scene, this.camera);

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    }

    // Pass 3: Synchronized 3D-projected HUD telemetry brackets & labels
    this.renderHUD(elapsed);
  }
}
