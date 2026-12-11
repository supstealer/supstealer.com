/* ==========================================================================
   supstealer — Faithful Cosmic Worm Optical Lens (WebGL + 2D Fallback)
   Inspired by Worm (hal_0013 / recent.design/i/pssq4er-worm-motion-study)
   & Interactive Mini-Canvas Doodles
   ========================================================================== */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Hero Cosmic Worm Lens + Bold Orbital Typographic Field
     ------------------------------------------------------------------------ */
  function initWormHero() {
    const canvas = document.getElementById("eclipse-canvas");
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 1;
    let height = 1;

    const mouse = { tx: 0, ty: 0, x: 0, y: 0 };
    window.addEventListener(
      "pointermove",
      (e) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          mouse.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
          mouse.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
        }
      },
      { passive: true }
    );

    // 1A. Seamless scrolling "supstealer" background marquee texture
    const texCanvas = document.createElement("canvas");
    const texW = 2048;
    const texH = 512;
    texCanvas.width = texW;
    texCanvas.height = texH;
    const tctx = texCanvas.getContext("2d");

    function drawMarqueeTexture() {
      tctx.clearRect(0, 0, texW, texH);
      tctx.fillStyle = "#000000";
      tctx.fillRect(0, 0, texW, texH);

      tctx.fillStyle = "#ffffff";
      tctx.textBaseline = "middle";
      tctx.textAlign = "left";
      tctx.font = '600 186px "M PLUS 1", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

      const phrase = "supstealer  ";
      const rawW = tctx.measureText(phrase).width;
      const copies = 2;
      const scaleX = texW / (rawW * copies);

      tctx.save();
      tctx.scale(scaleX, 1);
      for (let i = 0; i < copies + 1; i++) {
        tctx.fillText(phrase, i * rawW, texH * 0.51);
      }
      tctx.restore();
    }

    drawMarqueeTexture();

    // 1B. Crisp high-DPI circular orbital ASCII glyph cloud (exact homage to hal_0013 Worm)
    const glyphCanvas = document.createElement("canvas");
    const glyphSize = 1024;
    glyphCanvas.width = glyphSize;
    glyphCanvas.height = glyphSize;
    const gctx = glyphCanvas.getContext("2d");

    const GLYPH_SET = ["#", "&", "%", "@", "!", "*", "-", ".", "#", "&", "%", "*"];
    const orbitItems = [];
    for (let i = 0; i < 64; i++) {
      // Distribute organically inside a circular halo (radius 110..445 in 1024x1024 space)
      const seed1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
      const r1 = seed1 - Math.floor(seed1);
      const seed2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
      const r2 = seed2 - Math.floor(seed2);
      const seed3 = Math.sin(i * 39.425 + 9.12) * 43758.5453;
      const r3 = seed3 - Math.floor(seed3);

      const isDot = i >= 38; // 38 bold crisp ASCII glyphs + 26 pinpoint cosmic dust dots
      orbitItems.push({
        ch: GLYPH_SET[i % GLYPH_SET.length],
        angle: i * 2.39996323,
        radius: isDot ? 90 + Math.sqrt(r1) * 365 : 125 + Math.sqrt(r1) * 310,
        eccY: 0.88 + r2 * 0.22,
        speed: (0.14 + r3 * 0.22) * (i % 5 === 0 ? -0.75 : 1.0),
        phase: r2 * Math.PI * 2,
        size: isDot ? 2.0 + r3 * 2.2 : 24 + Math.floor(r3 * 26),
        weight: r1 > 0.45 ? 700 : 500,
        isDot,
      });
    }

    function drawOrbitField(t) {
      gctx.clearRect(0, 0, glyphSize, glyphSize);
      const cx = glyphSize * 0.5;
      const cy = glyphSize * 0.5;

      const list = orbitItems.map((it) => {
        const a = it.angle + t * it.speed;
        const z = Math.sin(a * 1.1 + it.phase); // -1 back .. +1 front
        const x = cx + Math.cos(a) * it.radius;
        const y = cy + Math.sin(a) * it.radius * it.eccY;
        const scale = 0.72 + (z + 1) * 0.22;
        return { it, x, y, z, scale };
      });
      list.sort((a, b) => a.z - b.z);

      for (let i = 0; i < list.length; i++) {
        const { it, x, y, z, scale } = list[i];
        // Stepped crisp grays in back -> stark pure white in foreground (just like reference)
        const depth01 = (z + 1) * 0.5;
        const alpha = depth01 > 0.62 ? 0.96 : depth01 > 0.32 ? 0.52 : 0.22;

        if (it.isDot) {
          gctx.fillStyle = `rgba(255,255,255,${(alpha * 0.85).toFixed(3)})`;
          gctx.beginPath();
          gctx.arc(x, y, it.size * scale, 0, Math.PI * 2);
          gctx.fill();
        } else {
          gctx.save();
          gctx.translate(x, y);
          gctx.rotate(Math.sin(t * 0.25 + it.phase) * 0.14);
          gctx.font = `${it.weight} ${Math.round(it.size * scale)}px "M PLUS 1", ui-monospace, Menlo, sans-serif`;
          gctx.textAlign = "center";
          gctx.textBaseline = "middle";
          gctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
          gctx.fillText(it.ch, 0, 0);
          gctx.restore();
        }
      }
    }

    drawOrbitField(0);

    // 1C. WebGL1 Shader — Sculpted 28-Segment Dark Cosmic Starfield Worm + Restrained Optical Refraction
    const gl =
      canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl", { alpha: false, antialias: true });

    let texture = null;
    let glyphTex = null;

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        drawMarqueeTexture();
        if (gl && texture) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
        }
      });
    }

    if (gl) {
      const vsSource = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          vUv.y = 1.0 - vUv.y;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `;

      const fsSource = `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uTex;
        uniform sampler2D uGlyphTex;
        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform vec4 uNodes[24]; // xy = pos in aspect-space, z = sphere radius, w = depth z [-1..1]

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        // Tight polynomial smin preserves chunky articulated 3D lobe silhouette with zero blob detachment
        float smin(float a, float b, float k) {
          float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
          return mix(b, a, h) - k * h * (1.0 - h);
        }

        // Sharp spectral palette matching hal_0013 prismatic crescents
        vec3 prismSpectrum(float t) {
          vec3 c0 = vec3(0.05, 0.78, 1.00); // cyan
          vec3 c1 = vec3(0.18, 0.36, 1.00); // electric blue
          vec3 c2 = vec3(0.20, 0.96, 0.52); // emerald
          vec3 c3 = vec3(1.00, 0.80, 0.14); // amber yellow
          vec3 c4 = vec3(1.00, 0.28, 0.12); // coral orange-red
          float x = fract(t) * 5.0;
          if (x < 1.0) return mix(c0, c1, x);
          if (x < 2.0) return mix(c1, c2, x - 1.0);
          if (x < 3.0) return mix(c2, c3, x - 2.0);
          if (x < 4.0) return mix(c3, c4, x - 3.0);
          return mix(c4, c0, x - 4.0);
        }

        vec3 sampleMarqueeBlur(vec2 uv, float blurAmt, float chromaAmt) {
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -2; i <= 2; i++) {
            float fi = float(i);
            float w = exp(-0.38 * fi * fi);
            float dx = fi * blurAmt;
            float r = texture2D(uTex, vec2(fract(uv.x + dx + chromaAmt), clamp(uv.y, 0.01, 0.99))).r;
            float g = texture2D(uTex, vec2(fract(uv.x + dx), clamp(uv.y, 0.01, 0.99))).g;
            float b = texture2D(uTex, vec2(fract(uv.x + dx - chromaAmt), clamp(uv.y, 0.01, 0.99))).b;
            acc += vec3(r, g, b) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        // Crisp, razor-sharp 4-point '+' cross stars inside the dark cosmic worm body
        float crossStars(vec2 uv, float gridScale, float thresh, float t) {
          vec2 gv = uv * gridScale;
          vec2 id = floor(gv);
          vec2 f = fract(gv) - 0.5;
          float rnd = hash21(id);
          if (rnd < thresh) return 0.0;

          vec2 off = vec2(hash21(id + 13.7), hash21(id + 29.3)) - 0.5;
          f -= off * 0.44;

          float pulse = 0.65 + 0.35 * sin(t * (1.6 + rnd * 3.0) + rnd * 40.0);
          float arm = 0.16 + 0.14 * fract(rnd * 17.3);
          float thin = 0.032;
          float h = smoothstep(thin, 0.004, abs(f.y)) * smoothstep(arm, 0.01, abs(f.x));
          float v = smoothstep(thin, 0.004, abs(f.x)) * smoothstep(arm, 0.01, abs(f.y));
          float dotCore = exp(-dot(f, f) * 190.0);
          return max(max(h, v), dotCore * 0.95) * pulse;
        }

        void main() {
          float aspect = uRes.x / max(uRes.y, 1.0);
          vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

          // 1. Background: subtle scrolling "supstealer" marquee + crisp circular orbital ASCII glyph cloud
          float scroll = uTime * 0.032;
          vec2 baseUv = vec2(vUv.x * (aspect * 0.31) + scroll, (vUv.y - 0.5) * 1.12 + 0.5);
          vec3 outsideText = sampleMarqueeBlur(baseUv, 0.0052, 0.0014) * 0.38;

          // Map square 1024x1024 orbital glyph cloud centered on stage (diameter ~ 0.94 of stage height)
          vec2 glyphUv = p / 0.94 + 0.5;
          float glyphAlpha = 0.0;
          if (glyphUv.x > 0.0 && glyphUv.x < 1.0 && glyphUv.y > 0.0 && glyphUv.y < 1.0) {
            glyphAlpha = texture2D(uGlyphTex, glyphUv).a;
          }
          vec3 bgCol = outsideText + vec3(glyphAlpha);

          // 2. Evaluate 24-node tightly overlapping 3D segmented worm
          // Compute both smooth fused silhouette SDF AND frontmost overlapping sphere surface for true 3D folds
          float dUnion = 10.0;
          float bestZ = -10.0;
          vec2 bestLocal = vec2(0.0);
          float bestRad = 0.095;
          float bestSpine = 0.0;
          float overlapCrease = 0.0;

          for (int i = 0; i < 24; i++) {
            vec4 n = uNodes[i];
            vec2 dp = p - n.xy;
            float dist = length(dp);
            float di = dist - n.z;
            dUnion = smin(dUnion, di, 0.022);

            if (dist < n.z * 1.08) {
              float rNorm = clamp(dist / n.z, 0.0, 1.0);
              float sphereH = sqrt(max(0.0, 1.0 - rNorm * rNorm));
              float surfZ = n.w + sphereH * n.z * 1.45;
              if (surfZ > bestZ) {
                // Darken subtle occlusion seam where a foreground fold overlaps a rear segment
                if (bestZ > -5.0 && (surfZ - bestZ) < 0.12) {
                  overlapCrease = max(overlapCrease, 1.0 - (surfZ - bestZ) / 0.12);
                }
                bestZ = surfZ;
                bestLocal = dp / max(n.z, 0.001);
                bestRad = n.z;
                bestSpine = float(i) / 23.0;
              }
            }
          }

          // Crisp organic silhouette mask (zero foggy halo!)
          float wormMask = 1.0 - smoothstep(-0.005, 0.008, dUnion);

          if (wormMask <= 0.001) {
            float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
            gl_FragColor = vec4(bgCol * vFade, 1.0);
            return;
          }

          // 3. True 3D spherical lobe surface normal for dark charcoal volume + clean convex lens refraction
          float r2 = clamp(dot(bestLocal, bestLocal), 0.0, 0.99);
          float zSphere = sqrt(max(0.02, 1.0 - r2));
          vec3 N = normalize(vec3(bestLocal, zSphere));

          // Soft directional studio key light on dark charcoal obsidian body (no glossy plastic glare!)
          vec3 L = normalize(vec3(-0.38, -0.52, 0.76));
          float diff = clamp(dot(N, L), 0.0, 1.0);
          float rimFalloff = smoothstep(1.0, 0.25, sqrt(r2));

          // Deep cosmic obsidian base with sculpted segment fold shadow (NO white/cyan mucus skin!)
          vec3 baseBody = vec3(0.045, 0.048, 0.056) * (0.45 + 0.72 * diff) * (0.72 + 0.28 * rimFalloff);
          baseBody *= (1.0 - overlapCrease * 0.32);

          // 4. Restrained, crystal-clear transparent magnification of "supstealer" behind the dark worm
          vec2 refractOffset = N.xy * (0.048 * (0.55 + 0.65 * r2)) * vec2(1.0 / aspect, 1.0);
          float chromaEdge = 0.0024 + 0.0052 * r2;
          vec2 cDir = N.xy * vec2(1.0 / aspect, 1.0);
          vec3 refractedText = vec3(
            sampleMarqueeBlur(baseUv - refractOffset * 0.94 + cDir * chromaEdge, 0.0016, 0.0008).r,
            sampleMarqueeBlur(baseUv - refractOffset, 0.0014, 0.0005).g,
            sampleMarqueeBlur(baseUv - refractOffset * 1.06 - cDir * chromaEdge, 0.0016, 0.0008).b
          );
          // Smoked transparent tint: magnified letters remain clearly legible & sleek, never blown out
          vec3 insideCol = baseBody + refractedText * (0.56 + 0.26 * zSphere) * (0.75 + 0.25 * rimFalloff);

          // Subtle refracted glyphs peeking through edge
          vec2 rGlyphUv = glyphUv - refractOffset * 0.8;
          if (rGlyphUv.x > 0.0 && rGlyphUv.x < 1.0 && rGlyphUv.y > 0.0 && rGlyphUv.y < 1.0) {
            insideCol += vec3(texture2D(uGlyphTex, rGlyphUv).a) * 0.32;
          }

          // 5. Signature hal_0013 cosmic texture: dense tactile grain + crisp white '+' cross stars + starlight specks
          vec2 pix = floor(gl_FragCoord.xy * 0.85);
          float fineNoise = hash21(pix + floor(uTime * 10.0) * 0.13);
          float ditherDust = step(0.84, hash21(pix + vec2(bestSpine * 19.0, 7.1)));
          float rgbSubpix = hash21(pix + vec2(3.7, 11.9));
          insideCol += vec3(0.068, 0.070, 0.078) * (fineNoise - 0.38) * rimFalloff;
          insideCol += vec3(0.32, 0.33, 0.36) * ditherDust * rimFalloff * (0.45 + 0.55 * diff);

          // Multi-scale crisp pure-white '+' stars curving over 3D sphere normals
          vec2 starCoord = p - N.xy * 0.032 + vec2(bestSpine * 0.12, -uTime * 0.012);
          float plusLarge = crossStars(starCoord, 14.5, 0.84, uTime);
          float plusMed = crossStars(starCoord + vec2(0.41, -0.27), 24.0, 0.81, uTime * 1.3);
          float pinpoints = crossStars(starCoord + vec2(-0.19, 0.63), 38.0, 0.78, uTime * 0.9);
          insideCol += vec3(1.0) * (plusLarge * 0.98 + plusMed * 0.72 + pinpoints * 0.42) * smoothstep(0.02, 0.28, zSphere);

          // 6. Compact, jewel-like prismatic dispersion crescents tucked into 4 lobe bends (NOT huge smears!)
          vec3 prismAcc = vec3(0.0);
          for (int k = 0; k < 4; k++) {
            float fk = float(k);
            // Anchor each tight flare near specific moving joints along the 24-node spine
            float jointPos = fract(0.16 + fk * 0.23 + uTime * (0.032 + fk * 0.005)) * 21.0 + 1.0;
            vec2 fCenter = vec2(0.0);
            float fRad = 0.085;
            for (int j = 0; j < 24; j++) {
              float wj = max(0.0, 1.0 - abs(float(j) - jointPos));
              fCenter += uNodes[j].xy * wj;
              fRad = mix(fRad, uNodes[j].z, wj * 0.8);
            }
            // Slight horizontal elliptical compression gives the signature chromatic lens streak from Image 3
            vec2 fOff = vec2(cos(fk * 2.4 + uTime * 0.55), sin(fk * 1.9 - uTime * 0.42)) * (fRad * 0.28);
            vec2 dp = p - (fCenter + fOff);
            vec2 ellip = vec2(dp.x * 0.78, dp.y * 1.35);
            float fd = length(ellip);

            float compactSpot = exp(-fd * fd / (fRad * fRad * 0.155));
            float tightCore = exp(-fd * fd / (fRad * fRad * 0.042));
            // Horizontal spectral gradient across the compact caustic crescent (emerald -> cyan -> amber -> coral)
            float specT = dp.x * 8.5 + dp.y * 2.4 + fk * 0.31 + uTime * 0.06;
            vec3 specCol = prismSpectrum(specT);
            // Subtle dithered grain inside the prismatic hotspot for authentic lo-fi optical texture
            float flareDither = 0.84 + 0.32 * rgbSubpix;
            prismAcc += (specCol * compactSpot * 0.92 + vec3(1.0, 0.98, 0.95) * tightCore * 0.58) * flareDither;
          }
          insideCol += prismAcc * smoothstep(0.0, 0.32, zSphere);

          // Ultra-subtle dark-edge definition (NO bright cloudy outline!)
          vec3 col = mix(bgCol, insideCol, wormMask);

          // Clean vertical fade into pure #000000
          float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          col *= vFade;
          col = col / (1.0 + col * 0.18);

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      function compileShader(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.warn("Worm shader compile error:", gl.getShaderInfoLog(s));
          return null;
        }
        return s;
      }

      const vs = compileShader(gl.VERTEX_SHADER, vsSource);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);

      if (vs && fs) {
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);

        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);

          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

          const aPos = gl.getAttribLocation(prog, "aPos");
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

          texture = gl.createTexture();
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);

          glyphTex = gl.createTexture();
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, glyphTex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphCanvas);

          const uRes = gl.getUniformLocation(prog, "uRes");
          const uTime = gl.getUniformLocation(prog, "uTime");
          const uMouse = gl.getUniformLocation(prog, "uMouse");
          const uTex = gl.getUniformLocation(prog, "uTex");
          const uGlyphTex = gl.getUniformLocation(prog, "uGlyphTex");
          const uNodes = gl.getUniformLocation(prog, "uNodes[0]");

          gl.uniform1i(uTex, 0);
          gl.uniform1i(uGlyphTex, 1);

          const nodeData = new Float32Array(24 * 4);

          // 24 tightly-spaced 3D spine nodes tracing sweeping C-arcs & organic S-hooks inside the orbital circle
          function updateWormNodes(t, mx, my) {
            const orbitSpin = t * 0.28 + mx * 0.28;
            const cosSpin = Math.cos(orbitSpin);
            const sinSpin = Math.sin(orbitSpin);

            for (let i = 0; i < 24; i++) {
              const u = i / 23; // 0..1 along spine
              const s = u * 2 - 1; // -1..+1

              // Sweeping curved arc angle (~175°–215° organic C-to-S spine, matching Image 3 proportions!)
              const arcSpan = 1.62 + 0.22 * Math.sin(t * 0.55);
              const theta = s * arcSpan + Math.sin(t * 0.85 - u * 3.8) * 0.22;

              // Gently breathing radial envelope so spine snakes organically without ever pinching or detaching
              const R = 0.245 + 0.055 * Math.sin(u * 5.2 - t * 1.15) + 0.03 * Math.cos(t * 0.65 + u * 2.5);
              let x3 = Math.cos(theta) * R;
              let y3 = Math.sin(theta) * R * 1.05;
              let z3 = Math.sin(u * 4.4 - t * 0.95) * 0.16 + Math.cos(theta * 1.5 + t * 0.5) * 0.08;

              // Hook head & tail gently inward like hal_0013's curled ends
              const hook = Math.pow(Math.abs(s), 2.4);
              x3 -= hook * 0.085 * Math.cos(theta * 0.6);
              y3 += hook * 0.05 * Math.sin(t * 0.7 + s * 2.0);

              // Smooth 3D rotation
              const rx = x3 * cosSpin - z3 * sinSpin;
              const rz = x3 * sinSpin + z3 * cosSpin;
              const ry = y3 * Math.cos(my * 0.22) - rz * Math.sin(my * 0.22);

              const persp = 1.0 / (1.0 - rz * 0.35);
              const px = rx * persp + mx * 0.04;
              const py = ry * persp + my * 0.03;

              // Thick chunky overlapping segments (radius ~0.088 -> guaranteed dense overlap across 24 nodes!)
              const endCap = 0.92 + 0.08 * Math.cos(s * Math.PI * 0.5);
              const segSwell = 1.0 + 0.11 * Math.sin(i * 1.45 - t * 2.1);
              const rad = 0.086 * endCap * segSwell * (0.9 + 0.12 * persp);

              const base = i * 4;
              nodeData[base] = px;
              nodeData[base + 1] = py;
              nodeData[base + 2] = rad;
              nodeData[base + 3] = rz;
            }
          }

          function resize() {
            const rect = canvas.getBoundingClientRect();
            width = Math.max(1, Math.floor(rect.width * dpr));
            height = Math.max(1, Math.floor(rect.height * dpr));
            canvas.width = width;
            canvas.height = height;
            gl.viewport(0, 0, width, height);
          }

          resize();
          window.addEventListener("resize", resize);

          const start = performance.now();
          let isVisible = true;
          let frameCount = 0;

          const io = new IntersectionObserver(
            (entries) => {
              isVisible = entries[0] ? entries[0].isIntersecting : true;
            },
            { threshold: 0.01 }
          );
          io.observe(canvas);

          function frame(now) {
            requestAnimationFrame(frame);
            if (!isVisible) return;

            mouse.x += (mouse.tx - mouse.x) * 0.055;
            mouse.y += (mouse.ty - mouse.y) * 0.055;

            const elapsed = prefersReducedMotion() ? 2.4 : (now - start) / 1000;
            updateWormNodes(elapsed, mouse.x, mouse.y);

            if (frameCount % 2 === 0) {
              drawOrbitField(elapsed);
              gl.activeTexture(gl.TEXTURE1);
              gl.bindTexture(gl.TEXTURE_2D, glyphTex);
              gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, glyphCanvas);
            }
            frameCount++;

            gl.uniform2f(uRes, width, height);
            gl.uniform1f(uTime, elapsed);
            gl.uniform2f(uMouse, mouse.x, mouse.y);
            gl.uniform4fv(uNodes, nodeData);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }

          requestAnimationFrame(frame);
          return;
        }
      }
    }

    // Graceful 2D Canvas fallback
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function resize2D() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.width = width;
      canvas.height = height;
    }

    resize2D();
    window.addEventListener("resize", resize2D);

    function render2D(now) {
      requestAnimationFrame(render2D);
      const t = prefersReducedMotion() ? 2 : now * 0.001;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      ctx.save();
      ctx.font = `600 ${Math.round(height * 0.34)}px "M PLUS 1", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      const phrase = "supstealer   supstealer   supstealer   ";
      const pw = ctx.measureText(phrase).width;
      const offset = -((t * 48) % pw);
      ctx.fillText(phrase, offset, cy);
      ctx.fillText(phrase, offset + pw, cy);
      ctx.restore();

      drawOrbitField(t);
      const gDim = height * 0.94;
      ctx.drawImage(glyphCanvas, cx - gDim * 0.5, cy - gDim * 0.5, gDim, gDim);
    }

    requestAnimationFrame(render2D);
  }

  /* ------------------------------------------------------------------------
     2. Doodle Canvas #1 — Real-Time Astronomical Lunar Phase & Orbital Clock
     ------------------------------------------------------------------------ */
  function initLunarDoodle() {
    const canvas = document.getElementById("doodle-lunar");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let hover = 0;

    canvas.addEventListener("mouseenter", () => (hover = 1));
    canvas.addEventListener("mouseleave", () => (hover = 0));

    function getMoonPhase(date) {
      const synodic = 29.53058867;
      const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
      const days = (date.getTime() - ref) / 86400000;
      const phase = ((days % synodic) + synodic) % synodic;
      return phase / synodic;
    }

    let smoothHover = 0;

    function draw(now) {
      requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const w = Math.floor(rect.width * dpr);
      const h = Math.floor(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      smoothHover += (hover - smoothHover) * 0.08;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = "#0e0e0e";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.33;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.29;
      const date = new Date();
      const phase = getMoonPhase(date);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(now * 0.00018);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const inner = r * 1.24;
        const outer = r * (i % 3 === 0 ? 1.34 : 1.29);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.1)";
        ctx.lineWidth = 1 * dpr;
        ctx.stroke();
      }
      ctx.restore();

      const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * (1.7 + smoothHover * 0.35));
      halo.addColorStop(0, `rgba(255,255,255,${0.14 + smoothHover * 0.09})`);
      halo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "#1b1b1e";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      const earthshine = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      earthshine.addColorStop(0, "rgba(255,255,255,0.16)");
      earthshine.addColorStop(1, "rgba(255,255,255,0.02)");
      ctx.fillStyle = earthshine;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      const waxing = phase < 0.5;
      const k = Math.cos(phase * Math.PI * 2);
      ctx.fillStyle = "#f4f4f6";
      ctx.beginPath();
      ctx.arc(cx, cy, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = (waxing && k > 0) || (!waxing && k > 0) ? "#1b1b1e" : "#f4f4f6";
      ctx.fill();

      const craters = [
        [-0.28, -0.22, 0.16],
        [0.18, 0.12, 0.22],
        [-0.08, 0.32, 0.12],
        [0.32, -0.28, 0.11],
      ];
      craters.forEach(([ox, oy, sr]) => {
        ctx.beginPath();
        ctx.arc(cx + ox * r, cy + oy * r, sr * r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        ctx.fill();
      });

      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, waxing ? -0.9 : Math.PI - 0.9, waxing ? 0.9 : Math.PI + 0.9);
      ctx.strokeStyle = "rgba(255,255,255,0.88)";
      ctx.lineWidth = 1.8 * dpr;
      ctx.stroke();

      const rx = w * 0.6;
      const pad2 = (n) => String(n).padStart(2, "0");
      const timeStr = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
      const illum = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);
      const dateStr = `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;

      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.font = `500 ${Math.round(10.5 * dpr)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("LUNAR TELEMETRY", rx, cy - 30 * dpr);

      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${Math.round(22 * dpr)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(timeStr, rx, cy);

      ctx.fillStyle = "rgba(255,255,255,0.58)";
      ctx.font = `400 ${Math.round(11 * dpr)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(`${dateStr}  ·  ${illum}% LIT`, rx, cy + 28 * dpr);
    }

    requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------------
     3. Doodle Canvas #2 — Interactive Gravity Starfield Particles
     ------------------------------------------------------------------------ */
  function initParticleDoodle() {
    const canvas = document.getElementById("doodle-particles");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = { x: -999, y: -999, active: false };
    const ripples = [];
    const count = 42;
    const particles = [];

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.0014,
        vy: (Math.random() - 0.5) * 0.0014,
        size: 1.2 + Math.random() * 1.8,
        alpha: 0.35 + Math.random() * 0.65,
      });
    }

    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = (e.clientX - r.left) * dpr;
      pointer.y = (e.clientY - r.top) * dpr;
      pointer.active = true;
    });
    canvas.addEventListener("pointerleave", () => {
      pointer.active = false;
    });
    canvas.addEventListener("click", (e) => {
      const r = canvas.getBoundingClientRect();
      ripples.push({
        x: (e.clientX - r.left) * dpr,
        y: (e.clientY - r.top) * dpr,
        rad: 4 * dpr,
        alpha: 0.8,
      });
    });

    function draw() {
      requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const w = Math.floor(rect.width * dpr);
      const h = Math.floor(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.fillStyle = "#0e0e0e";
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < count; i++) {
        const pt = particles[i];
        const px = pt.x * w;
        const py = pt.y * h;

        if (pointer.active) {
          const dx = pointer.x - px;
          const dy = pointer.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 * dpr && dist > 8 * dpr) {
            pt.vx += (dx / dist) * 0.00009;
            pt.vy += (dy / dist) * 0.00009;
          }
        }

        pt.vx *= 0.985;
        pt.vy *= 0.985;
        pt.x += pt.vx;
        pt.y += pt.vy;

        if (pt.x < 0) pt.x = 1;
        if (pt.x > 1) pt.x = 0;
        if (pt.y < 0) pt.y = 1;
        if (pt.y > 1) pt.y = 0;
      }

      const maxDist = 72 * dpr;
      for (let i = 0; i < count; i++) {
        const ax = particles[i].x * w;
        const ay = particles[i].y * h;
        for (let j = i + 1; j < count; j++) {
          const bx = particles[j].x * w;
          const by = particles[j].y * h;
          const dist = Math.hypot(ax - bx, ay - by);
          if (dist < maxDist) {
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = `rgba(255,255,255,${(1 - dist / maxDist) * 0.22})`;
            ctx.lineWidth = 0.9 * dpr;
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < count; i++) {
        const pt = particles[i];
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.size * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${pt.alpha})`;
        ctx.fill();
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.rad += 2.6 * dpr;
        rp.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${rp.alpha})`;
        ctx.lineWidth = 1.2 * dpr;
        ctx.stroke();
        if (rp.alpha < 0.02) ripples.splice(i, 1);
      }
    }

    requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------------
     4. Doodle Canvas #3 — Turing-Tape Command Matrix
     ------------------------------------------------------------------------ */
  function initTapeDoodle() {
    const canvas = document.getElementById("doodle-tape");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const cells = ["/", "⌘K", "N", "★", "1-6", "↑", "ESC"];
    const labels = ["SEARCH", "PALETTE", "NEW LINK", "STARRED", "FILTER", "LAUNCH", "CLEAR"];
    let hoverIdx = -1;

    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      const relX = (e.clientX - r.left) / r.width;
      hoverIdx = Math.max(0, Math.min(cells.length - 1, Math.floor(relX * cells.length)));
    });
    canvas.addEventListener("pointerleave", () => {
      hoverIdx = -1;
    });

    function draw(now) {
      requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const w = Math.floor(rect.width * dpr);
      const h = Math.floor(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.fillStyle = "#0e0e0e";
      ctx.fillRect(0, 0, w, h);

      const autoIdx = Math.floor(now / 1500) % cells.length;
      const activeIdx = hoverIdx >= 0 ? hoverIdx : autoIdx;

      const cellW = Math.min(w * 0.135, 50 * dpr);
      const cellH = 44 * dpr;
      const gap = 6 * dpr;
      const totalW = cells.length * cellW + (cells.length - 1) * gap;
      const startX = (w - totalW) * 0.5;
      const tapeY = h * 0.56 - cellH * 0.5;

      const headX = startX + activeIdx * (cellW + gap) + cellW * 0.5;
      const boxW = 104 * dpr;
      const boxH = 26 * dpr;
      const boxX = Math.max(16 * dpr, Math.min(w - boxW - 16 * dpr, headX - boxW * 0.5));
      const boxY = tapeY - 46 * dpr;

      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.2 * dpr;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${Math.round(10.5 * dpr)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`q${activeIdx} · ${labels[activeIdx]}`, boxX + boxW * 0.5, boxY + boxH * 0.5);

      ctx.beginPath();
      ctx.moveTo(headX - 5 * dpr, tapeY - 12 * dpr);
      ctx.lineTo(headX + 5 * dpr, tapeY - 12 * dpr);
      ctx.lineTo(headX, tapeY - 5 * dpr);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      cells.forEach((sym, idx) => {
        const x = startX + idx * (cellW + gap);
        const isActive = idx === activeIdx;

        ctx.fillStyle = isActive ? "#ffffff" : "rgba(255,255,255,0.06)";
        ctx.fillRect(x, tapeY, cellW, cellH);

        ctx.strokeStyle = isActive ? "#ffffff" : "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.2 * dpr;
        ctx.strokeRect(x, tapeY, cellW, cellH);

        ctx.fillStyle = isActive ? "#000000" : "rgba(255,255,255,0.72)";
        ctx.font = `700 ${Math.round(13 * dpr)}px ui-monospace, Menlo, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sym, x + cellW * 0.5, tapeY + cellH * 0.5);
      });
    }

    requestAnimationFrame(draw);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initWormHero();
    initLunarDoodle();
    initParticleDoodle();
    initTapeDoodle();
  });
})();
