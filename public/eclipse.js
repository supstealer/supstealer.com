/* ==========================================================================
   SUPSTEALER — Optical Eclipse Refraction Shader (WebGL + 2D Fallback)
   & Interactive Mini-Canvas Doodles
   ========================================================================== */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Hero Optical Eclipse Refraction Lens (Moonshot Signature)
     ------------------------------------------------------------------------ */
  function initEclipseHero() {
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

    // Offscreen seamless horizontal typography texture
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
      // Crisp geometric display typography echoing Moonshot AI hero marquee
      tctx.font = '600 184px "M PLUS 1", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

      const phrase = "Supstealer  ";
      // Measure and scale slightly so 2 copies tile exact 2048px width seamlessly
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
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        drawMarqueeTexture();
        if (gl && texture) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
        }
      });
    }

    // Try WebGL1/2 for real optical glass refraction + RGB chromatic aberration
    const gl =
      canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl", { alpha: false, antialias: true });

    let texture = null;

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
        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uMouse;

        vec3 sampleChromaticBlur(vec2 uv, float blurAmt, float chromaAmt) {
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -3; i <= 3; i++) {
            float fi = float(i);
            float w = exp(-0.28 * fi * fi);
            float dx = fi * blurAmt;
            float r = texture2D(uTex, vec2(fract(uv.x + dx + chromaAmt), clamp(uv.y, 0.01, 0.99))).r;
            float g = texture2D(uTex, vec2(fract(uv.x + dx), clamp(uv.y, 0.01, 0.99))).g;
            float b = texture2D(uTex, vec2(fract(uv.x + dx - chromaAmt), clamp(uv.y, 0.01, 0.99))).b;
            acc += vec3(r, g, b) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        void main() {
          float aspect = uRes.x / max(uRes.y, 1.0);
          vec2 center = vec2(0.5 + uMouse.x * 0.012, 0.5 + uMouse.y * 0.014);
          vec2 p = (vUv - center) * vec2(aspect, 1.0);

          float radius = 0.345;
          float d = length(p);
          float rNorm = clamp(d / radius, 0.0, 1.0);

          // Continuous slow horizontal scroll
          float scroll = uTime * 0.042;
          vec2 baseUv = vec2(vUv.x * (aspect * 0.31) + scroll, (vUv.y - 0.5) * 1.15 + 0.5);

          // Outside the glass sphere: dreamy motion-blurred & subtly chromatic marquee
          vec3 outsideText = sampleChromaticBlur(baseUv, 0.0058, 0.0020) * 0.50;

          // Inside the eclipse glass lens: C-infinity smooth spherical optical refraction (zero center singularity)
          float r2 = rNorm * rNorm;
          float z = sqrt(max(0.001, 1.0 - r2));
          // Convex magnifying glass core curving smoothly into strong edge refraction near the rim
          vec2 domeShift = p * (-0.34 + 0.86 * r2) * vec2(1.0 / aspect, 1.0);
          // Subtle horizontal scanline optical ripple inside the curved glass
          float streak = sin(p.y * 62.0 + uTime * 1.1) * 0.0022 * r2;
          vec2 refractShift = domeShift + vec2(streak, 0.0);

          // Refined monochrome-first subtle RGB dispersion (Moonshot optical lens aesthetic)
          vec2 uvR = baseUv - refractShift * 0.965 + vec2(0.0028 * rNorm, 0.0);
          vec2 uvG = baseUv - refractShift * 1.000;
          vec2 uvB = baseUv - refractShift * 1.035 - vec2(0.0028 * rNorm, 0.0);

          float blurIn = 0.0022 + 0.0042 * r2;
          vec3 insideText = vec3(
            sampleChromaticBlur(uvR, blurIn, 0.0008).r,
            sampleChromaticBlur(uvG, blurIn, 0.0006).g,
            sampleChromaticBlur(uvB, blurIn, 0.0008).b
          );

          // Subtle dark-glass center vignette + bright optical edge sheen
          float coreShade = mix(0.76, 1.16, r2);
          insideText *= coreShade;

          // Blend smoothly across glass boundary
          float mask = smoothstep(radius - 0.008, radius + 0.008, d);
          vec3 col = mix(insideText, outsideText, mask);

          // Subtle edge-of-lens dark glass shadow just outside dark rim
          float rimDist = abs(d - radius);

          // Luminous Crescent Arc (bottom-right solar/lunar eclipse rim, gently reactive to mouse)
          float angle = atan(p.y, p.x); // y down in screen coords: bottom-right is ~ +0.85 rad
          float targetAngle = 0.95 + uMouse.x * 0.25 - uMouse.y * 0.15;
          float angleDiff = atan(sin(angle - targetAngle), cos(angle - targetAngle));
          float crescent = smoothstep(1.65, 0.0, abs(angleDiff));
          crescent = pow(crescent, 1.35);

          // Full delicate 360-degree glass rim
          float baseRing = exp(-rimDist * 140.0) * 0.24 + exp(-rimDist * 38.0) * 0.055;

          // Bright crescent core + soft mid corona + wide atmospheric bloom
          float crescentCore = exp(-rimDist * 95.0) * crescent * 1.45;
          float crescentMid = exp(-rimDist * 22.0) * crescent * 0.52;
          float crescentOuter = exp(-max(0.0, d - radius) * 9.5) * exp(-max(0.0, radius - d) * 28.0) * crescent * 0.26;

          // Tiny crisp specular highlight near bottom-right inflection
          float specAngle = atan(sin(angle - (targetAngle - 0.55)), cos(angle - (targetAngle - 0.55)));
          float specFlare = exp(-rimDist * 60.0) * exp(-specAngle * specAngle * 14.0) * 0.48;

          // Subtle cool-white tint on outer bloom, pure blazing white on core
          vec3 haloCol = vec3(1.0) * (baseRing + crescentCore + specFlare)
                       + vec3(0.92, 0.95, 1.0) * (crescentMid + crescentOuter);

          col += haloCol;

          // Vertical fade so top & bottom blend seamlessly into pure #000000
          float vFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          col *= vFade;

          // Gentle ACES-like highlight roll-off to keep pure whites luminous without harsh clipping
          col = col / (1.0 + col * 0.22);

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      function compileShader(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.warn("Eclipse shader compile error:", gl.getShaderInfoLog(s));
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
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);

          const uRes = gl.getUniformLocation(prog, "uRes");
          const uTime = gl.getUniformLocation(prog, "uTime");
          const uMouse = gl.getUniformLocation(prog, "uMouse");
          const uTex = gl.getUniformLocation(prog, "uTex");
          gl.uniform1i(uTex, 0);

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

          let start = performance.now();
          let isVisible = true;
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

            const elapsed = prefersReducedMotion() ? 2.4 : (now - start) / 1000;
            gl.uniform2f(uRes, width, height);
            gl.uniform1f(uTime, elapsed);
            gl.uniform2f(uMouse, mouse.x, mouse.y);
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
      const t = prefersReducedMotion() ? 1 : now * 0.001;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const r = height * 0.34;

      // Scrolling background text
      ctx.save();
      ctx.font = `600 ${Math.round(height * 0.34)}px "M PLUS 1", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      const phrase = "Supstealer   Supstealer   Supstealer   ";
      const pw = ctx.measureText(phrase).width;
      const offset = -((t * 48) % pw);
      ctx.fillText(phrase, offset, cy);
      ctx.fillText(phrase, offset + pw, cy);
      ctx.restore();

      // Luminous crescent eclipse ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5 * dpr;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0.15, 2.05);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3.2 * dpr;
      ctx.shadowColor = "rgba(255,255,255,0.95)";
      ctx.shadowBlur = 22 * dpr;
      ctx.stroke();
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
      // Synodic month reference: known New Moon 2000-01-06 18:14 UTC
      const synodic = 29.53058867;
      const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
      const days = (date.getTime() - ref) / 86400000;
      const phase = ((days % synodic) + synodic) % synodic;
      return phase / synodic; // 0 = new, 0.5 = full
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

      // Deep matte card canvas
      ctx.fillStyle = "#0e0e0e";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.33;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.29;
      const date = new Date();
      const phase = getMoonPhase(date);

      // Subtle orbital ticks around moon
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

      // Atmospheric lunar halo
      const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * (1.7 + smoothHover * 0.35));
      halo.addColorStop(0, `rgba(255,255,255,${0.14 + smoothHover * 0.09})`);
      halo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Lit lunar disk
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "#1b1b1e";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Subtle earthshine gradient so even a 1% New Moon displays sculpted lunar depth
      const earthshine = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      earthshine.addColorStop(0, "rgba(255,255,255,0.16)");
      earthshine.addColorStop(1, "rgba(255,255,255,0.02)");
      ctx.fillStyle = earthshine;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Illuminated hemisphere
      const waxing = phase < 0.5;
      const k = Math.cos(phase * Math.PI * 2); // 1 new -> -1 full -> 1 new
      ctx.fillStyle = "#f4f4f6";
      ctx.beginPath();
      ctx.arc(cx, cy, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2);
      ctx.fill();

      // Terminator ellipse
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = (waxing && k > 0) || (!waxing && k > 0) ? "#1b1b1e" : "#f4f4f6";
      ctx.fill();

      // Subtle craters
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

      // Crisp moon rim + delicate crescent limb highlight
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

      // Right-hand telemetry readout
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

      // Update & draw particles
      for (let i = 0; i < count; i++) {
        const pt = particles[i];
        let px = pt.x * w;
        let py = pt.y * h;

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

      // Filaments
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

      // Dots
      for (let i = 0; i < count; i++) {
        const pt = particles[i];
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.size * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${pt.alpha})`;
        ctx.fill();
      }

      // Click shockwave ripples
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
     4. Doodle Canvas #3 — Turing-Tape Command Matrix (Homage to Moonshot)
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

      // Top state box ("q0 -> label")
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

      // Pointer triangle down to active tape cell
      ctx.beginPath();
      ctx.moveTo(headX - 5 * dpr, tapeY - 12 * dpr);
      ctx.lineTo(headX + 5 * dpr, tapeY - 12 * dpr);
      ctx.lineTo(headX, tapeY - 5 * dpr);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      // Tape cells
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
    initEclipseHero();
    initLunarDoodle();
    initParticleDoodle();
    initTapeDoodle();
  });
})();
