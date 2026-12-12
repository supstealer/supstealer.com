/* ==========================================================================
   supstealer — WebGL CRT Scanlines & Chromatic Aberration Kinetic Marquee
   + Interactive Mini-Canvas Doodles (Zero Lens Distortion)
   ========================================================================== */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     0. Hero Infinite Kinetic Marquee — CRT Scanlines + RGB Chromatic Aberration
        (Pure linear horizontal flow, ZERO lens/pinch distortion)
     ------------------------------------------------------------------------ */
  function initCrtMarquee() {
    const canvas = document.getElementById("marquee-crt-canvas");
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 1;
    let height = 1;

    // Seamless high-DPI "supstealer" marquee texture
    const texCanvas = document.createElement("canvas");
    const texW = 2048;
    const texH = 384;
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
      tctx.font = '600 184px "M PLUS 1", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

      const phrase = "supstealer  ";
      const rawW = tctx.measureText(phrase).width;
      const copies = 2;
      const scaleX = texW / (rawW * copies);

      tctx.save();
      tctx.scale(scaleX, 1);
      for (let i = 0; i < copies + 1; i++) {
        tctx.fillText(phrase, i * rawW, texH * 0.52);
      }
      tctx.restore();
    }

    drawMarqueeTexture();

    const gl =
      canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl", { alpha: true, antialias: true });

    let texture = null;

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
        uniform vec2 uRes;
        uniform float uTime;

        // Soft 5-tap horizontal Gaussian blur + RGB chromatic aberration (zero lens distortion)
        vec3 sampleChromaBlur(vec2 uv, float blurStep, float chromaShift) {
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -2; i <= 2; i++) {
            float fi = float(i);
            float w = exp(-0.42 * fi * fi);
            float dx = fi * blurStep;
            float r = texture2D(uTex, vec2(fract(uv.x + dx + chromaShift), clamp(uv.y, 0.01, 0.99))).r;
            float g = texture2D(uTex, vec2(fract(uv.x + dx), clamp(uv.y, 0.01, 0.99))).g;
            float b = texture2D(uTex, vec2(fract(uv.x + dx - chromaShift), clamp(uv.y, 0.01, 0.99))).b;
            acc += vec3(r, g, b) * w;
            wSum += w;
          }
          return acc / wSum;
        }

        void main() {
          float aspect = uRes.x / max(uRes.y, 1.0);
          // Smooth constant-speed horizontal infinite scroll
          float scroll = uTime * 0.045;
          vec2 uv = vec2(vUv.x * (aspect * 0.21) + scroll, (vUv.y - 0.5) * 1.18 + 0.5);

          // Crisp core + gentle optical blur + distinct retro-monitor RGB chromatic separation
          vec3 core = sampleChromaBlur(uv, 0.0016, 0.0024);
          vec3 bloom = sampleChromaBlur(uv, 0.0052, 0.0046);
          vec3 col = core * 0.54 + bloom * 0.26;

          // Authentic CRT horizontal scanlines (Venetian-blind phosphor dark bands)
          float scanFreq = 1.62;
          float scan = 0.5 + 0.5 * sin(gl_FragCoord.y * scanFreq);
          float scanMask = mix(0.26, 1.0, smoothstep(0.12, 0.85, scan));

          // Subtle vertical RGB phosphor aperture grille texture
          float subpix = 0.92 + 0.08 * sin(gl_FragCoord.x * 2.1);
          col *= scanMask * subpix;

          // Faint cool-cyan/warm-red edge tint enhancement on dispersed fringes
          float fringe = abs(col.r - col.b);
          col += vec3(col.r - col.g, 0.0, col.b - col.g) * 0.42 + vec3(0.08, 0.14, 0.2) * fringe * 0.35;

          // Smooth horizontal & vertical edge fade into pure #000000 obsidian
          float hFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          float vFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          float mask = hFade * vFade;

          float alpha = clamp(max(max(col.r, col.g), col.b) * 1.15, 0.0, 1.0) * mask;
          gl_FragColor = vec4(col * mask, alpha);
        }
      `;

      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
        return s;
      }

      const vs = compile(gl.VERTEX_SHADER, vsSource);
      const fs = compile(gl.FRAGMENT_SHADER, fsSource);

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

          const uRes = gl.getUniformLocation(prog, "uRes");
          const uTime = gl.getUniformLocation(prog, "uTime");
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

          let isVisible = true;
          const io = new IntersectionObserver(
            (entries) => {
              isVisible = entries[0] ? entries[0].isIntersecting : true;
            },
            { threshold: 0.01 }
          );
          io.observe(canvas);

          const start = performance.now();
          canvas.parentElement?.classList.add("has-webgl-crt");

          function frame(now) {
            requestAnimationFrame(frame);
            if (!isVisible) return;
            const elapsed = prefersReducedMotion() ? 1.5 : (now - start) / 1000;
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(uRes, width, height);
            gl.uniform1f(uTime, elapsed);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }

          requestAnimationFrame(frame);
          return;
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     1. Doodle Canvas #1 — Real-Time Astronomical Lunar Phase & Orbital Clock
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
    initCrtMarquee();
    initLunarDoodle();
    initParticleDoodle();
    initTapeDoodle();
  });
})();
