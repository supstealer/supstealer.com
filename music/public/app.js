/* ==========================================================================
   我的歌单 — UI & Smooth Perceptual Fade-In Chorus Audio Controller
   ========================================================================== */

import { CDCollectionStage } from "./cd-stage.js?v=3";
import { CD_ALBUMS } from "./songs.js?v=3";

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2200);
}

/* --------------------------------------------------------------------------
   Smooth Perceptual Fade-In / Fade-Out Audio Player
   - Keeps volume locked at 0 until audio actually starts rendering (`playing`)
   - Applies a gentle 2.0s exponential crescendo (t^2.4) so sound blooms softly
     instead of blasting abruptly
   - Uses real clip duration (no artificial 2x repeat); also supports optional
     custom 60s clips via `album.audioUrl` + `clipStart`/`clipDuration`
   -------------------------------------------------------------------------- */
class ChorusPlayer {
  constructor(onPlayStateChange, onTimeUpdate) {
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.loop = false;
    this.audio.crossOrigin = "anonymous";
    this.audio.volume = 0;

    this.targetVolume = 0.72;
    this.muted = false;
    this.fadeRaf = null;
    this.currentAlbum = null;
    this.pendingFadeIn = false;
    this.isPausing = false;
    this.fadeOutTriggered = false;

    this.onPlayStateChange = onPlayStateChange || (() => {});
    this.onTimeUpdate = onTimeUpdate || (() => {});

    this.audio.addEventListener("loadstart", () => {
      // Guarantee silent start while buffering so first frame never pops loud
      this.audio.volume = 0;
    });

    this.audio.addEventListener("playing", () => {
      this.isPausing = false;
      this.onPlayStateChange(true);
      if (this.pendingFadeIn) {
        this.pendingFadeIn = false;
        this.audio.volume = 0;
        // 2.0s smooth perceptual exponential fade-in once audio is truly outputting
        this.rampVolume(0, this.targetVolume, 2000, "easeIn");
      }
    });

    this.audio.addEventListener("pause", () => {
      this.onPlayStateChange(false);
    });

    this.audio.addEventListener("ended", () => {
      this.cancelFade();
      this.fadeOutTriggered = false;
      this.onPlayStateChange(false);
    });

    this.audio.addEventListener("loadedmetadata", () => {
      const dur = this.getEffectiveDuration();
      this.onTimeUpdate(0, dur);
    });

    this.audio.addEventListener("timeupdate", () => {
      const start = this.currentAlbum?.clipStart || 0;
      const dur = this.getEffectiveDuration();
      const elapsed = Math.max(0, this.audio.currentTime - start);
      this.onTimeUpdate(Math.min(dur, elapsed), dur);

      // Gentle 1.4s natural fade-out right before clip ends
      if (!this.fadeOutTriggered && dur > 3 && elapsed >= dur - 1.4 && !this.audio.paused) {
        this.fadeOutTriggered = true;
        this.rampVolume(this.audio.volume, 0, 1300, "easeOut", () => {
          if (this.currentAlbum?.clipDuration) {
            this.audio.pause();
            this.audio.currentTime = start;
            this.onTimeUpdate(0, dur);
          }
        });
      }
    });

    this.audio.addEventListener("error", () => {
      this.pendingFadeIn = false;
      showToast("试听加载失败，请稍后重试");
      this.onPlayStateChange(false);
    });
  }

  getEffectiveDuration() {
    if (this.currentAlbum?.clipDuration) return this.currentAlbum.clipDuration;
    const d = this.audio.duration;
    return Number.isFinite(d) && d > 0 ? d : 30;
  }

  cancelFade() {
    if (this.fadeRaf) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
  }

  rampVolume(from, to, durationMs, curve = "easeIn", onDone) {
    this.cancelFade();
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Perceptual curve: t^2.4 rises softly from whisper-quiet (human hearing is logarithmic)
      const shaped = curve === "easeIn" ? Math.pow(t, 2.4) : 1 - Math.pow(1 - t, 2.2);
      const vol = from + (to - from) * shaped;
      this.audio.volume = this.muted ? 0 : Math.max(0, Math.min(1, vol));
      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(step);
      } else {
        this.fadeRaf = null;
        if (onDone) onDone();
      }
    };
    this.fadeRaf = requestAnimationFrame(step);
  }

  playAlbum(album) {
    if (!album) return;
    this.cancelFade();
    this.isPausing = false;
    this.fadeOutTriggered = false;
    this.pendingFadeIn = true;
    this.currentAlbum = album;

    const src = album.audioUrl || `/api/audio/${album.trackId}`;
    const startAt = album.clipStart || 0;

    this.audio.volume = 0;
    if (this.audio.src !== new URL(src, location.origin).href) {
      this.audio.src = src;
    }
    try {
      this.audio.currentTime = startAt;
    } catch {}
    this.onTimeUpdate(0, this.getEffectiveDuration());

    const p = this.audio.play();
    if (p && typeof p.then === "function") {
      p.catch(() => {
        this.pendingFadeIn = false;
        showToast("点击播放按钮开始试听");
        this.onPlayStateChange(false);
      });
    }
  }

  stopFadeOut() {
    this.pendingFadeIn = false;
    this.isPausing = false;
    this.fadeOutTriggered = false;
    if (this.audio.paused) {
      this.audio.volume = 0;
      return;
    }
    const startVol = this.audio.volume;
    this.rampVolume(startVol, 0, 340, "easeOut", () => {
      this.audio.pause();
      try {
        this.audio.currentTime = this.currentAlbum?.clipStart || 0;
      } catch {}
    });
  }

  togglePlay() {
    if (!this.currentAlbum) return;
    if (this.audio.paused || this.audio.ended || this.isPausing) {
      const startAt = this.currentAlbum.clipStart || 0;
      const dur = this.getEffectiveDuration();
      if (this.audio.ended || this.audio.currentTime >= startAt + dur - 0.5) {
        try {
          this.audio.currentTime = startAt;
        } catch {}
      }
      this.isPausing = false;
      this.fadeOutTriggered = false;
      if (!this.audio.paused) {
        this.pendingFadeIn = false;
        this.onPlayStateChange(true);
        this.rampVolume(this.audio.volume, this.targetVolume, 900, "easeIn");
        return;
      }
      this.pendingFadeIn = true;
      this.audio.volume = 0;
      this.audio.play().catch(() => {
        this.pendingFadeIn = false;
        this.onPlayStateChange(false);
      });
    } else {
      this.pendingFadeIn = false;
      this.isPausing = true;
      this.onPlayStateChange(false);
      const v = this.audio.volume;
      this.rampVolume(v, 0, 180, "easeOut", () => {
        if (this.isPausing) {
          this.isPausing = false;
          this.audio.pause();
        }
      });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.muted = this.muted;
    if (!this.muted && !this.audio.paused && !this.fadeRaf) {
      this.audio.volume = this.targetVolume;
    }
    return this.muted;
  }

  seekRatio(ratio) {
    const start = this.currentAlbum?.clipStart || 0;
    const dur = this.getEffectiveDuration();
    const target = Math.max(0, Math.min(dur - 0.1, ratio * dur));
    this.fadeOutTriggered = false;
    try {
      this.audio.currentTime = start + target;
    } catch {}
    if (!this.audio.paused && !this.muted && !this.pendingFadeIn) {
      this.audio.volume = this.targetVolume;
    }
    this.onTimeUpdate(target, dur);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const discCountEl = document.getElementById("disc-count");
  const hoverCaption = document.getElementById("hover-caption");
  const layoutDock = document.getElementById("layout-dock");
  const layoutBar = document.getElementById("layout-bar");
  const inspectDock = document.getElementById("inspect-dock");

  const btnBack = document.getElementById("btn-back");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnPlay = document.getElementById("btn-play");
  const btnMute = document.getElementById("btn-mute");

  const eqBars = document.getElementById("eq-bars");
  const trackTitle = document.getElementById("track-title");
  const trackArtist = document.getElementById("track-artist");
  const timeCur = document.getElementById("time-cur");
  const timeDur = document.getElementById("time-dur");
  const progressTrack = document.getElementById("progress-track");
  const progressFill = document.getElementById("progress-fill");

  if (discCountEl) discCountEl.textContent = `${CD_ALBUMS.length} DISCS`;

  function setPlayUI(isPlaying) {
    // Playing -> .is-playing on HTMLButtonElement -> CSS shows || (pause) & hides ▶ (play)
    // Paused  -> no .is-playing -> CSS shows ▶ (play) & hides || (pause)
    if (btnPlay) {
      btnPlay.classList.toggle("is-playing", Boolean(isPlaying));
      btnPlay.setAttribute("aria-pressed", String(Boolean(isPlaying)));
    }
    if (eqBars) eqBars.classList.toggle("is-playing", Boolean(isPlaying));
  }

  function setMuteUI(isMuted) {
    // Muted   -> .is-muted on HTMLButtonElement -> CSS shows muted icon & hides speaker
    // Unmuted -> no .is-muted -> CSS shows speaker & hides muted icon
    if (btnMute) {
      btnMute.classList.toggle("is-muted", Boolean(isMuted));
      btnMute.setAttribute("aria-pressed", String(Boolean(isMuted)));
    }
  }

  setPlayUI(false);
  setMuteUI(false);

  let stage = null;

  const player = new ChorusPlayer(
    (isPlaying) => {
      setPlayUI(isPlaying);
      if (stage) stage.setAudioPlaying(isPlaying);
    },
    (cur, dur) => {
      if (timeCur) timeCur.textContent = formatTime(cur);
      if (timeDur) timeDur.textContent = formatTime(dur);
      if (progressFill && dur > 0) {
        progressFill.style.width = `${Math.min(100, (cur / dur) * 100)}%`;
      }
    }
  );

  stage = new CDCollectionStage(document.getElementById("cd-canvas"), {
    onHoverChange: (idx, album) => {
      if (!hoverCaption) return;
      if (album) {
        hoverCaption.textContent = `${album.title} · ${album.artist}`;
        hoverCaption.classList.add("is-highlight");
      } else {
        hoverCaption.textContent = "拖拽浏览 · 滚轮拉近拉远 · 点击开盒试听";
        hoverCaption.classList.remove("is-highlight");
      }
    },
    onOpenAlbum: (album) => {
      if (trackTitle) trackTitle.textContent = album.title;
      if (trackArtist) trackArtist.textContent = `${album.artist} · ${album.year}`;
      if (progressFill) progressFill.style.width = "0%";
      if (timeCur) timeCur.textContent = "0:00";
      if (timeDur) timeDur.textContent = formatTime(album.clipDuration || 30);
      // Top-left displays ONLY the song title while auditioning
      if (hoverCaption) {
        hoverCaption.textContent = album.title;
        hoverCaption.classList.add("is-highlight");
      }
      player.playAlbum(album);
    },
    onCloseAlbum: () => {
      player.stopFadeOut();
      if (hoverCaption) {
        hoverCaption.textContent = "拖拽浏览 · 滚轮拉近拉远 · 点击开盒试听";
        hoverCaption.classList.remove("is-highlight");
      }
    },
    onStateChange: (state) => {
      const inspecting = state.inspectedIndex >= 0;
      if (layoutDock) layoutDock.hidden = inspecting;
      if (inspectDock) inspectDock.hidden = !inspecting;
      if (layoutBar) {
        layoutBar.querySelectorAll("[data-layout]").forEach((btn) => {
          const active = btn.dataset.layout === state.layout;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", String(active));
        });
      }
    },
  });

  // Layout switcher buttons (5 modes: Skewed | Wave | Shelf | Arc | Spines)
  layoutBar?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-layout]");
    if (!btn) return;
    stage.setLayout(btn.dataset.layout);
  });

  // Player controls
  btnBack?.addEventListener("click", () => stage.exitInspect());
  btnPrev?.addEventListener("click", () => stage.stepInspect(-1));
  btnNext?.addEventListener("click", () => stage.stepInspect(1));
  btnPlay?.addEventListener("click", () => player.togglePlay());
  btnMute?.addEventListener("click", () => setMuteUI(player.toggleMute()));

  progressTrack?.addEventListener("click", (e) => {
    const rect = progressTrack.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / Math.max(rect.width, 1);
    player.seekRatio(ratio);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      stage.exitInspect();
    } else if (e.code === "Space") {
      if (stage.inspectedIndex >= 0) {
        e.preventDefault();
        player.togglePlay();
      }
    } else if (e.key === "ArrowLeft" && stage.inspectedIndex >= 0) {
      e.preventDefault();
      stage.stepInspect(-1);
    } else if (e.key === "ArrowRight" && stage.inspectedIndex >= 0) {
      e.preventDefault();
      stage.stepInspect(1);
    } else if (e.key.toLowerCase() === "m" && stage.inspectedIndex >= 0) {
      setMuteUI(player.toggleMute());
    } else if (stage.inspectedIndex === -1 && /^[1-5]$/.test(e.key)) {
      const layouts = ["skewed", "wave", "shelf", "arc", "spines"];
      stage.setLayout(layouts[Number(e.key) - 1]);
    }
  });
});
