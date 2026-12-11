/* ==========================================================================
   supstealer — Translucent Organic Worm Optical Refraction Lens (WebGL + 2D)
   Inspired by Worm Motion Study (hal_0013 / recent.design/i/pssq4er)
   & Interactive Mini-Canvas Doodles
   ========================================================================== */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Hero Translucent Organic Worm Refraction Lens + Orbital ASCII Halo
     ------------------------------------------------------------------------ */
  function initWormLensHero() {
    const canvas = document.getElementById("eclipse-canvas");
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 1;
    let height = 1;

    // Smooth mouse target (-1..1)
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

    // 1A. Offscreen seamless horizontal typography texture ("supstealer")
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

    // 1B. Offscreen orbital ASCII glyph & cosmic dust halo texture (Worm signature)
    const glyphCanvas = document.createElement("canvas");
    const glyphW = 1024;
    const glyphH = 512;
    glyphCanvas.width = glyphW;
    glyphCanvas.height = glyphH;
    const gctx = glyphCanvas.getContext("2d");

    const GLYPH_CHARS = ["@", "#", "&", "%", "!", "*", "-", ".", "+", ":", "/", "~"];
    const orbitGlyphs = [];
    for (let i = 0; i < 48; i++) {
      const golden = i * 2.39996323;
      orbitGlyphs.push({
        ch: GLYPH_CHARS[i % GLYPH_CHARS.length],
        angle: golden,
        radiusX: 165 + ((i * 37) % 190),
        radiusY: 105 + ((i * 53) % 125),
        speed: (0.14 + ((i * 19) % 100) * 0.0022) * (i % 3 === 0 ? -1 : 1),
        phase: (i * 1.13) % (Math.PI * 2),
        size: 13 + ((i * 23) % 17),
        tilt: ((i * 41) % 360) * (Math.PI / 180),
        isDot: i % 4 === 3,
      });
    }

    function drawOrbitGlyphs(t) {
      gctx.clearRect(0, 0, glyphW, glyphH);
      const cx = glyphW * 0.5;
      const cy = glyphH * 0.5;

      // Sort by pseudo-3D z so brighter foreground glyphs paint over dimmer background ones
      const projected = orbitGlyphs.map((g) => {
        const a = g.angle + t * g.speed;
        const z = Math.sin(a * 1.15 + g.phase); // -1 (back) .. +1 (front)
        const depthScale = 0.72 + (z + 1) * 0.24;
        const x = cx + Math.cos(a) * g.radiusX * (0.94 + 0.08 * Math.sin(t * 0.4 + g.phase));
        const y = cy + Math.sin(a * 0.92 + g.phase * 0.5) * g.radiusY;
        return { g, x, y, z, depthScale };
      });
      projected.sort((a, b) => a.z - b.z);

      for (let i = 0; i < projected.length; i++) {
        const { g, x, y, z, depthScale } = projected[i];
        const alpha = 0.16 + ((z + 1) * 0.5) * 0.62;

        if (g.isDot) {
          gctx.fillStyle = `rgba(255,255,255,${(alpha * 0.8).toFixed(3)})`;
          gctx.beginPath();
          gctx.arc(x, y, 1.4 * depthScale, 0, Math.PI * 2);
          gctx.fill();
        } else {
          gctx.save();
          gctx.translate(x, y);
          gctx.rotate(Math.sin(t * 0.35 + g.phase) * 0.16);
          gctx.font = `500 ${Math.round(g.size * depthScale)}px ui-monospace, "JetBrains Mono", Menlo, monospace`;
          gctx.textAlign = "center";
          gctx.textBaseline = "middle";
          gctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
          gctx.fillText(g.ch, 0, 0);
          gctx.restore();
        }
      }
    }

    drawOrbitGlyphs(0);

    // 1C. WebGL1 Translucent 3D Organic Worm Optical Refraction Shader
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
        uniform vec4 uNodes[12]; // xy = screen-space pos (aspect-corrected), z = lobe radius, w = depth [-1..1]

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        // Smooth polynomial minimum for organic fused metaball worm lobes
        float smin(float a, float b, float k) {
          float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
          return mix(b, a, h) - k * h * (1.0 - h);
        }

        // Evaluates worm metaball SDF, blended spine coordinate [0..1], and depth
        vec3 evalWorm(vec2 p) {
          float d = 10.0;
          float spineAcc = 0.0;
          float depthAcc = 0.0;
          float wSum = 0.0001;

          for (int i = 0; i < 12; i++) {
            vec4 n = uNodes[i];
            float fi = float(i) / 11.0;
            float di = length(p - n.xy) - n.z;
            d = smin(d, di, 0.096);

            float wi = exp(-max(0.0, di + n.z) * 10.5);
            spineAcc += fi * wi;
            depthAcc += n.w * wi;
            wSum += wi;
          }
          return vec3(d, spineAcc / wSum, depthAcc / wSum);
        }

        // Prismatic spectral dispersion palette (electric cyan, cobalt blue, emerald, amber, coral red)
        vec3 prismColor(float t) {
          vec3 c0 = vec3(0.02, 0.88, 1.00); // electric cyan
          vec3 c1 = vec3(0.20, 0.42, 1.00); // cobalt blue
          vec3 c2 = vec3(0.26, 1.00, 0.56); // acid emerald
          vec3 c3 = vec3(1.00, 0.76, 0.14); // warm amber
          vec3 c4 = vec3(1.00, 0.28, 0.12); // coral orange-red
          float x = fract(t) * 5.0;
          if (x < 1.0) return mix(c0, c1, x);
          if (x < 2.0) return mix(c1, c2, x - 1.0);
          if (x < 3.0) return mix(c2, c3, x - 2.0);
          if (x < 4.0) return mix(c3, c4, x - 3.0);
          return mix(c4, c0, x - 4.0);
        }

        vec3 sampleChromaticBlur(vec2 uv, float blurAmt, float chromaAmt) {
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -2; i <= 2; i++) {
            float fi = float(i);
            float w = exp(-0.36 * fi * fi);
            float dx = fi * blurAmt;
            float r = texture2D(uTex, vec2(fract(uv.x + dx + chromaAmt), clamp(uv.y, 0.01, 0.99))).r;
            float g = texture2D(uTex, vec2(fract(uv.x + dx), clamp(uv.y, 0.01, 0.99))).g;
            float b = texture2D(uTex, vec2(fract(uv.x + dx - chromaAmt), clamp(uv.y, 0.01, 0.99))).b;
            acc += vec3(r, g, b) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        // Crisp procedural 4-point '+' cross stars & pinpoint starlight inside the translucent worm
        float crossStarLayer(vec2 uv, float scale, float density, float t) {
          vec2 gv = uv * scale;
          vec2 id = floor(gv);
          vec2 f = fract(gv) - 0.5;
          float rnd = hash21(id);
          if (rnd < density) return 0.0;

          vec2 jitter = vec2(hash21(id + 17.3), hash21(id + 41.7)) - 0.5;
          f -= jitter * 0.42;

          float twinkle = 0.58 + 0.42 * sin(t * (1.8 + rnd * 3.5) + rnd * 31.4);
          // Crisp '+' cross shape
          float armLen = 0.14 + 0.12 * fract(rnd * 13.7);
          float armThick = 0.026;
          float hBar = smoothstep(armThick, 0.0, abs(f.y)) * smoothstep(armLen, 0.0, abs(f.x));
          float vBar = smoothstep(armThick, 0.0, abs(f.x)) * smoothstep(armLen, 0.0, abs(f.y));
          float core = exp(-dot(f, f) * 160.0);
          return max(max(hBar, vBar) * 0.95, core) * twinkle;
        }

        void main() {
          float aspect = uRes.x / max(uRes.y, 1.0);
          vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

          // Continuous slow horizontal typography scroll ("supstealer")
          float scroll = uTime * 0.036;
          vec2 baseUv = vec2(vUv.x * (aspect * 0.31) + scroll, (vUv.y - 0.5) * 1.12 + 0.5);

          // Background outside the worm: softly blurred marquee + orbital ASCII glyphs
          vec3 outsideText = sampleChromaticBlur(baseUv, 0.0052, 0.0016) * 0.44;
          vec2 glyphUv = vec2((vUv.x - 0.5) * (aspect / 2.0) + 0.5, vUv.y);
          float glyphOutside = 0.0;
          if (glyphUv.x > 0.0 && glyphUv.x < 1.0 && glyphUv.y > 0.0 && glyphUv.y < 1.0) {
            glyphOutside = texture2D(uGlyphTex, glyphUv).a * 0.72;
          }
          vec3 outsideCol = outsideText + vec3(glyphOutside);

          // Evaluate 3D metaball worm SDF + smooth surface gradient
          vec3 worm = evalWorm(p);
          float d = worm.x;
          float spineT = worm.y;
          float zDepth = worm.z;

          // Finite-difference normal of the bulbous metaball surface
          float eps = 0.0065;
          float dx = evalWorm(p + vec2(eps, 0.0)).x - evalWorm(p - vec2(eps, 0.0)).x;
          float dy = evalWorm(p + vec2(0.0, eps)).x - evalWorm(p - vec2(0.0, eps)).x;
          vec2 grad = normalize(vec2(dx, dy) + vec2(1e-5));

          // Normalized interior dome coordinate (0 at deep core, 1 at rim)
          float domeScale = 0.145;
          float interior = clamp(-d / domeScale, 0.0, 1.0);
          float rNorm = 1.0 - interior;
          float r2 = rNorm * rNorm;
          float zDome = sqrt(max(0.02, 1.0 - r2));

          // Optical convex glass refraction + magnification through the transparent worm
          // Pulling samples toward lobe centers magnifies the scrolling "supstealer" text behind the worm
          float magStrength = mix(0.068, 0.145, smoothstep(0.0, 1.0, rNorm));
          vec2 lensWarp = grad * (magStrength * (0.42 + 0.78 * r2)) * vec2(1.0 / aspect, 1.0);
          // Subtle organic glass ripple along spine
          float ripple = sin(spineT * 26.0 - uTime * 2.2) * 0.0028 * interior;
          vec2 refractShift = lensWarp + vec2(ripple, ripple * 0.5);

          // Chromatic RGB dispersion stronger near curved lobe flanks
          float disp = 0.0042 + 0.0115 * r2;
          vec2 dispDir = grad * vec2(1.0 / aspect, 1.0);
          vec2 uvR = baseUv - refractShift * 0.92 + dispDir * disp;
          vec2 uvG = baseUv - refractShift * 1.00;
          vec2 uvB = baseUv - refractShift * 1.08 - dispDir * disp;

          float blurIn = 0.0014 + 0.0036 * r2;
          vec3 refractedText = vec3(
            sampleChromaticBlur(uvR, blurIn, 0.0012).r,
            sampleChromaticBlur(uvG, blurIn, 0.0008).g,
            sampleChromaticBlur(uvB, blurIn, 0.0012).b
          );

          // Also refract orbital glyphs passing behind the worm with subtle chromatic split
          vec2 gUvR = glyphUv - refractShift * 0.78 + dispDir * disp * 1.4;
          vec2 gUvG = glyphUv - refractShift * 0.85;
          vec2 gUvB = glyphUv - refractShift * 0.92 - dispDir * disp * 1.4;
          vec3 refractedGlyph = vec3(
            texture2D(uGlyphTex, clamp(gUvR, 0.001, 0.999)).a,
            texture2D(uGlyphTex, clamp(gUvG, 0.001, 0.999)).a,
            texture2D(uGlyphTex, clamp(gUvB, 0.001, 0.999)).a
          ) * 0.88;

          // Translucent smoky cosmic glass vessel: keeps magnified "supstealer" crisp & transparent
          vec3 smokyGlass = vec3(0.028, 0.031, 0.042) * (0.65 + 0.55 * zDome);
          vec3 insideCol = smokyGlass + refractedText * (1.36 + 0.34 * zDome) + refractedGlyph;

          // Tactile cosmic film grain & subtle RGB micro-dither inside worm volume
          float grain = hash21(floor(gl_FragCoord.xy * 0.85) + fract(uTime * 11.0));
          float microSpeck = step(0.955, hash21(floor(gl_FragCoord.xy * 0.65) + vec2(spineT * 9.0, 3.1)));
          insideCol += vec3(0.055, 0.058, 0.068) * (grain - 0.35) * (0.55 + 0.45 * interior);
          insideCol += vec3(0.45) * microSpeck * interior;

          // Crisp 4-point '+' cross stars drifting inside the 3D curved lobes
          vec2 starUv = p * 1.0 - grad * (0.045 * (1.0 - zDome)) + vec2(uTime * 0.025, -uTime * 0.015);
          float starsBig = crossStarLayer(starUv, 13.5, 0.86, uTime);
          float starsSmall = crossStarLayer(starUv + vec2(0.37, -0.21), 24.0, 0.84, uTime * 1.25);
          insideCol += vec3(1.0) * (starsBig * 0.92 + starsSmall * 0.55) * smoothstep(0.0, 0.35, interior);

          // Travelling prismatic dispersion hotspots & caustic flares along worm bends (seam-free smooth projection)
          vec3 flareAcc = vec3(0.0);
          for (int k = 0; k < 4; k++) {
            float fk = float(k);
            float phase = fract(fk * 0.26 + uTime * (0.072 + fk * 0.013));
            float idxF = phase * 11.0;
            vec2 flarePos = vec2(0.0);
            float flareR = 0.105;
            for (int j = 0; j < 12; j++) {
              float wj = max(0.0, 1.0 - abs(float(j) - idxF));
              flarePos += uNodes[j].xy * wj;
              flareR = mix(flareR, uNodes[j].z, wj * 0.7);
            }
            vec2 flareOff = vec2(cos(uTime * 1.05 + fk * 2.1), sin(uTime * 0.85 + fk * 1.7)) * (flareR * 0.32);
            vec2 dp = p - (flarePos + flareOff);
            float fd = length(dp);
            float spot = exp(-fd * fd / (flareR * flareR * 0.58));
            float hotCore = exp(-fd * fd / (flareR * flareR * 0.17));

            // Seam-free continuous spectral gradient across each caustic orb (cyan -> blue -> emerald -> amber -> coral)
            vec2 dirK = vec2(cos(fk * 2.1 + uTime * 0.45), sin(fk * 2.1 + uTime * 0.45));
            float specT = dot(dp, dirK) * 4.8 + fk * 0.27 + uTime * 0.08;
            vec3 specCol = prismColor(specT);
            flareAcc += (specCol * spot * 0.68 + vec3(1.0, 0.98, 0.94) * hotCore * 0.44);
          }
          insideCol += flareAcc * (0.38 + 0.56 * r2 + 0.22 * zDome);

          // Delicate translucent glass Fresnel rim + subtle spectral refraction sheen
          float fresnel = pow(clamp(rNorm, 0.0, 1.0), 2.6);
          vec3 rimPrism = mix(vec3(0.88, 0.94, 1.0), prismColor(spineT * 1.6 + uTime * 0.1), 0.42);
          insideCol += rimPrism * fresnel * 0.48;

          // Blend smoothly across the organic worm boundary
          float wormMask = 1.0 - smoothstep(-0.008, 0.012, d);
          vec3 col = mix(outsideCol, insideCol, wormMask);

          // Soft atmospheric outer spectral glow hugging the worm silhouette
          float outerAura = exp(-max(0.0, d) * 18.0) * smoothstep(0.0, 0.015, d + 0.015);
          vec3 auraCol = mix(vec3(0.45, 0.65, 1.0), prismColor(spineT * 1.3 - uTime * 0.08), 0.55);
          col += auraCol * outerAura * 0.22;

          // Subtle depth-based specular highlight along worm crest
          float crest = exp(-abs(d + 0.022) * 58.0) * (0.35 + 0.65 * clamp(zDepth * 0.5 + 0.5, 0.0, 1.0));
          col += vec3(0.95, 0.98, 1.0) * crest * 0.24;

          // Vertical fade so top & bottom blend seamlessly into pure #000000
          float vFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          col *= vFade;

          // Gentle highlight roll-off to keep prismatic flares luminous without harsh clipping
          col = col / (1.0 + col * 0.22);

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

          // Texture 0: scrolling "supstealer" typography
          texture = gl.createTexture();
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);

          // Texture 1: orbiting ASCII glyphs halo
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

          const nodeData = new Float32Array(12 * 4);

          // Computes 12 articulated organic 3D metaball nodes morphing smoothly across S/C/U worm poses
          function updateWormNodes(t, mx, my) {
            const rotY = t * 0.42 + mx * 0.45;
            const rotX = Math.sin(t * 0.31) * 0.52 + my * 0.28;
            const cy = Math.cos(rotY);
            const sy = Math.sin(rotY);
            const cx = Math.cos(rotX);
            const sx = Math.sin(rotX);

            for (let i = 0; i < 12; i++) {
              const s = (i / 11) * 2 - 1; // -1 .. +1 along spine
              // Compound organic Lissajous/spline wave -> morphs through horizontal hooks, S-curves, and C-arcs
              const waveA = t * 1.15 - s * 2.35;
              const waveB = t * 0.72 + s * 1.85;

              let x3 = s * 0.56 + Math.sin(waveB) * 0.14 + Math.cos(t * 0.55 + s * 3.1) * 0.08;
              let y3 = Math.sin(waveA) * 0.21 + Math.cos(waveB * 1.15) * 0.11;
              let z3 = Math.cos(waveA * 0.92) * 0.26 + Math.sin(waveB) * 0.14;

              // Gently curl tail/head inward like an organic hook (matches Worm motion study silhouette)
              const endCurl = s * s * s;
              y3 += endCurl * Math.sin(t * 0.88) * 0.16;
              x3 -= Math.abs(endCurl) * 0.09 * Math.sign(s) * (0.5 + 0.5 * Math.cos(t * 0.65));

              // 3D rotation for natural foreshortening
              const rx = x3 * cy - z3 * sy;
              const rz1 = x3 * sy + z3 * cy;
              const ry = y3 * cx - rz1 * sx;
              const rz = y3 * sx + rz1 * cx;

              const persp = 1.0 / (1.0 - rz * 0.42);
              const px = rx * persp + mx * 0.055;
              const py = ry * persp + my * 0.04;

              // Chunky bulbous segmented lobes with rounded ends
              const endCap = 1.0 - 0.16 * Math.pow(Math.abs(s), 3.0);
              const lobePulse = 1.0 + 0.15 * Math.sin(i * 1.85 - t * 2.4);
              const rad = 0.102 * endCap * lobePulse * (0.86 + 0.18 * persp);

              const base = i * 4;
              nodeData[base] = px;
              nodeData[base + 1] = py;
              nodeData[base + 2] = rad;
              nodeData[base + 3] = Math.max(-1, Math.min(1, rz * 1.8));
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

            mouse.x += (mouse.tx - mouse.x) * 0.06;
            mouse.y += (mouse.ty - mouse.y) * 0.06;

            const elapsed = prefersReducedMotion() ? 2.6 : (now - start) / 1000;
            updateWormNodes(elapsed, mouse.x, mouse.y);

            // Refresh orbital glyph texture every 2nd frame (~30fps) for ultra-low CPU overhead
            if (frameCount % 2 === 0) {
              drawOrbitGlyphs(elapsed);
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

    // Graceful 2D Canvas fallback if WebGL is disabled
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

      // Scrolling background text ("supstealer")
      ctx.save();
      ctx.font = `600 ${Math.round(height * 0.34)}px "M PLUS 1", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      const phrase = "supstealer   supstealer   supstealer   ";
      const pw = ctx.measureText(phrase).width;
      const offset = -((t * 48) % pw);
      ctx.fillText(phrase, offset, cy);
      ctx.fillText(phrase, offset + pw, cy);
      ctx.restore();

      // Translucent segmented worm silhouette fallback
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const s = (i / 9) * 2 - 1;
        const wx = cx + s * height * 0.42 + Math.sin(t + s * 2) * height * 0.08;
        const wy = cy + Math.sin(t * 1.2 - s * 2.4) * height * 0.16;
        const r = height * 0.095;
        const grad = ctx.createRadialGradient(wx, wy, r * 0.1, wx, wy, r);
        grad.addColorStop(0, "rgba(0, 229, 255, 0.28)");
        grad.addColorStop(0.65, "rgba(255, 255, 255, 0.12)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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
    initWormLensHero();
    initLunarDoodle();
    initParticleDoodle();
    initTapeDoodle();
  });
})();
