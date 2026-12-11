/* ==========================================================================
   SUPSTEALER · COIN — Daylight Optical Crystal Refraction Header
   White-theme counterpart to supstealer.com's Moonshot eclipse shader.
   Pure #FFFFFF canvas with subtle graphite marquee, spherical glass lens,
   delicate prism edge dispersion, and zero-jank Canvas 2D fallback.
   ========================================================================== */

(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initDaylightEclipse() {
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

    // Offscreen seamless horizontal typography texture (ink mask stored in RGB)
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
      tctx.font = '600 172px "M PLUS 1", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

      const phrase = "Supstealer · Coin   ";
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

    const gl =
      canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl", { alpha: false, antialias: true });

    let texture = null;

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        drawMarqueeTexture();
        if (gl && texture) {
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
        uniform vec2 uMouse;

        vec3 sampleMaskBlur(vec2 uv, float blurAmt, float chromaAmt) {
          vec3 acc = vec3(0.0);
          float wSum = 0.0;
          for (int i = -3; i <= 3; i++) {
            float fi = float(i);
            float w = exp(-0.30 * fi * fi);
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
          vec2 center = vec2(0.5 + uMouse.x * 0.014, 0.5 + uMouse.y * 0.016);
          vec2 p = (vUv - center) * vec2(aspect, 1.0);

          float radius = 0.38;
          float d = length(p);
          float rNorm = clamp(d / radius, 0.0, 1.0);

          // Continuous slow horizontal typography scroll
          float scroll = uTime * 0.032;
          vec2 baseUv = vec2(vUv.x * (aspect * 0.24) + scroll, (vUv.y - 0.5) * 1.24 + 0.5);

          // Outside lens: ultra-subtle soft graphite watermark on pure #FFFFFF
          vec3 outMask = sampleMaskBlur(baseUv, 0.0052, 0.0014) * 0.042;

          // Inside crystal lens: smooth spherical optical refraction
          float r2 = rNorm * rNorm;
          vec2 domeShift = p * (-0.30 + 0.78 * r2) * vec2(1.0 / aspect, 1.0);
          float ripple = sin(p.y * 54.0 + uTime * 0.9) * 0.0018 * r2;
          vec2 refractShift = domeShift + vec2(ripple, 0.0);

          vec2 uvR = baseUv - refractShift * 0.968 + vec2(0.0024 * rNorm, 0.0);
          vec2 uvG = baseUv - refractShift * 1.000;
          vec2 uvB = baseUv - refractShift * 1.032 - vec2(0.0024 * rNorm, 0.0);

          float blurIn = 0.0018 + 0.0036 * r2;
          vec3 inMask = vec3(
            sampleMaskBlur(uvR, blurIn, 0.0007).r,
            sampleMaskBlur(uvG, blurIn, 0.0005).g,
            sampleMaskBlur(uvB, blurIn, 0.0007).b
          ) * mix(0.075, 0.125, r2);

          float lensMask = smoothstep(radius - 0.008, radius + 0.008, d);
          vec3 inkMask = mix(inMask, outMask, lensMask);

          // Convert ink mask onto pure crisp white canvas with cool obsidian graphite tint
          vec3 whiteBg = vec3(1.0, 1.0, 1.0);
          vec3 col = whiteBg - inkMask * vec3(0.95, 0.92, 0.86);

          // Delicate cool-pearl glass shading inside lens
          float insideGlass = 1.0 - lensMask;
          col -= insideGlass * vec3(0.012, 0.011, 0.008) * (1.0 - r2 * 0.65);

          // Optical Crescent Rim (bottom-right daylight lunar arc)
          float rimDist = abs(d - radius);
          float angle = atan(p.y, p.x);
          float targetAngle = 0.92 + uMouse.x * 0.24 - uMouse.y * 0.14;
          float angleDiff = atan(sin(angle - targetAngle), cos(angle - targetAngle));
          float crescent = pow(smoothstep(1.75, 0.0, abs(angleDiff)), 1.35);

          // Hairline 360-degree glass rim + sculpted crescent graphite shadow + subtle emerald/cobalt prism kiss
          float baseRing = exp(-rimDist * 155.0) * 0.11 + exp(-rimDist * 40.0) * 0.025;
          float crescentEdge = exp(-rimDist * 95.0) * crescent * 0.24;
          float crescentSoft = exp(-rimDist * 22.0) * crescent * 0.065;

          // Subtle cool-indigo/slate prism highlight along upper-left opposite arc
          float oppAngleDiff = atan(sin(angle - (targetAngle - 3.14159)), cos(angle - (targetAngle - 3.14159)));
          float oppArc = pow(smoothstep(1.3, 0.0, abs(oppAngleDiff)), 1.6);
          float prismSoft = exp(-rimDist * 28.0) * oppArc * 0.045;

          col -= vec3(0.88, 0.86, 0.80) * (baseRing + crescentEdge)
               + vec3(0.75, 0.72, 0.62) * crescentSoft;
          col -= vec3(0.06, 0.03, 0.0) * prismSoft;

          // Seamless edge fade into pure #FFFFFF
          float vFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          float hFade = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
          col = mix(whiteBg, clamp(col, 0.0, 1.0), vFade * hFade);

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          return null;
        }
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
          function render(now) {
            if (!document.hidden) {
              const t = prefersReducedMotion() ? 0.5 : (now - start) * 0.001;
              mouse.x += (mouse.tx - mouse.x) * 0.06;
              mouse.y += (mouse.ty - mouse.y) * 0.06;
              gl.uniform2f(uRes, width, height);
              gl.uniform1f(uTime, t);
              gl.uniform2f(uMouse, mouse.x, mouse.y);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
            requestAnimationFrame(render);
          }

          requestAnimationFrame(render);
          return;
        }
      }
    }

    // Graceful Canvas 2D Fallback
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function resize2d() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.width = width;
      canvas.height = height;
    }

    resize2d();
    window.addEventListener("resize", resize2d);

    let start2d = performance.now();
    function render2d(now) {
      if (!document.hidden) {
        const t = prefersReducedMotion() ? 0 : (now - start2d) * 0.001;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);

        const cx = width * 0.5;
        const cy = height * 0.5;
        const r = Math.min(width, height) * 0.36;

        ctx.save();
        ctx.fillStyle = "rgba(10, 10, 11, 0.045)";
        ctx.font = `600 ${Math.round(height * 0.34)}px "M PLUS 1", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const offset = ((t * 28) % (width * 0.6)) - width * 0.3;
        ctx.fillText("Supstealer · Coin", cx + offset, cy);
        ctx.restore();

        const grad = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.15);
        grad.addColorStop(0, "rgba(10, 10, 11, 0)");
        grad.addColorStop(0.55, "rgba(10, 10, 11, 0.14)");
        grad.addColorStop(1, "rgba(10, 10, 11, 0)");
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.5, dpr * 1.5);
        ctx.stroke();
      }
      requestAnimationFrame(render2d);
    }

    requestAnimationFrame(render2d);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDaylightEclipse);
  } else {
    initDaylightEclipse();
  }
})();
