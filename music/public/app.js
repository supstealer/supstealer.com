/* ==========================================================================
   我的歌单 — UI & 1-Minute Seamless Chorus Audio Playback Controller
   ========================================================================== */

import { CDCollectionStage } from "./cd-stage.js?v=2";
import { CD_ALBUMS } from "./songs.js?v=2";

const PREVIEW_TARGET_SEC = 60;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const clamped = Math.min(PREVIEW_TARGET_SEC, sec);
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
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
   1-Minute Seamless Chorus Player (Smooth Dual-Pass Crossfade for 30s Previews)
   -------------------------------------------------------------------------- */
class ChorusPlayer {
  constructor(onPlayStateChange, onTimeUpdate) {
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.loop = false;
    this.audio.crossOrigin = "anonymous";

    this.targetVolume = 0.84;
    this.muted = false;
    this.fadeRaf = null;
    this.currentTrackId = null;
    this.pass = 0; // 0: 0..clipDur, 1: clipDur..60s
    this.transitioning = false;

    this.onPlayStateChange = onPlayStateChange || (() => {});
    this.onTimeUpdate = onTimeUpdate || (() => {});

    this.audio.addEventListener("play", () => this.onPlayStateChange(true));
    this.audio.addEventListener("pause", () => {
      if (!this.transitioning) this.onPlayStateChange(false);
    });

    this.audio.addEventListener("timeupdate", () => {
      const clipDur = this.getClipDuration();
      const virtualSec = Math.min(PREVIEW_TARGET_SEC, this.pass * clipDur + this.audio.currentTime);
      this.onTimeUpdate(virtualSec, PREVIEW_TARGET_SEC);

      if (this.pass === 1 && virtualSec >= PREVIEW_TARGET_SEC - 0.45 && !this.transitioning) {
        this.transitioning = true;
        this.rampVolume(this.audio.volume, 0, 420, () => {
          this.audio.pause();
          this.pass = 0;
          this.audio.currentTime = 0;
          this.transitioning = false;
          this.onTimeUpdate(0, PREVIEW_TARGET_SEC);
          this.onPlayStateChange(false);
        });
      }
    });

    this.audio.addEventListener("ended", () => {
      const clipDur = this.getClipDuration();
      if (this.pass === 0 && clipDur < PREVIEW_TARGET_SEC - 1) {
        // Seamlessly enter second pass to complete full 1-minute audition
        this.pass = 1;
        this.transitioning = true;
        this.audio.currentTime = 0;
        this.audio.volume = 0;
        this.audio
          .play()
          .then(() => {
            this.transitioning = false;
            this.rampVolume(0, this.targetVolume, 450);
          })
          .catch(() => {
            this.transitioning = false;
            this.onPlayStateChange(false);
          });
      } else {
        this.pass = 0;
        this.audio.currentTime = 0;
        this.onTimeUpdate(0, PREVIEW_TARGET_SEC);
        this.onPlayStateChange(false);
      }
    });

    this.audio.addEventListener("error", () => {
      this.transitioning = false;
      showToast("试听加载失败，请稍后重试");
      this.onPlayStateChange(false);
    });
  }

  getClipDuration() {
    const d = this.audio.duration;
    return Number.isFinite(d) && d > 1 ? d : 30;
  }

  cancelFade() {
    if (this.fadeRaf) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
  }

  rampVolume(from, to, durationMs, onDone) {
    this.cancelFade();
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2);
      this.audio.volume = this.muted ? 0 : Math.max(0, Math.min(1, from + (to - from) * eased));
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
    this.transitioning = false;
    this.pass = 0;
    const src = `/api/audio/${album.trackId}`;
    if (this.currentTrackId !== album.trackId) {
      this.currentTrackId = album.trackId;
      this.audio.src = src;
    }
    this.audio.currentTime = 0;
    this.audio.volume = 0;
    this.onTimeUpdate(0, PREVIEW_TARGET_SEC);

    const p = this.audio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        this.rampVolume(0, this.targetVolume, 460);
      }).catch(() => {
        showToast("点击播放按钮开始试听");
        this.onPlayStateChange(false);
      });
    } else {
      this.rampVolume(0, this.targetVolume, 460);
    }
  }

  stopFadeOut() {
    this.transitioning = false;
    if (this.audio.paused) {
      this.pass = 0;
      this.audio.currentTime = 0;
      return;
    }
    const startVol = this.audio.volume;
    this.rampVolume(startVol, 0, 280, () => {
      this.audio.pause();
      this.pass = 0;
      this.audio.currentTime = 0;
    });
  }

  togglePlay() {
    if (!this.currentTrackId) return;
    if (this.audio.paused) {
      this.audio.volume = 0;
      this.audio
        .play()
        .then(() => this.rampVolume(0, this.targetVolume, 260))
        .catch(() => {});
    } else {
      const v = this.audio.volume;
      this.rampVolume(v, 0, 180, () => this.audio.pause());
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.volume = this.muted ? 0 : this.targetVolume;
    return this.muted;
  }

  seekRatio(ratio) {
    const clipDur = this.getClipDuration();
    const targetSec = Math.max(0, Math.min(PREVIEW_TARGET_SEC - 0.1, ratio * PREVIEW_TARGET_SEC));
    if (targetSec < clipDur) {
      this.pass = 0;
      this.audio.currentTime = targetSec;
    } else {
      this.pass = 1;
      this.audio.currentTime = Math.max(0, Math.min(clipDur - 0.1, targetSec - clipDur));
    }
    this.onTimeUpdate(targetSec, PREVIEW_TARGET_SEC);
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
  const iconPlay = document.getElementById("icon-play");
  const iconPause = document.getElementById("icon-pause");
  const btnMute = document.getElementById("btn-mute");
  const iconVol = document.getElementById("icon-vol");
  const iconMuted = document.getElementById("icon-muted");

  const eqBars = document.getElementById("eq-bars");
  const trackTitle = document.getElementById("track-title");
  const trackArtist = document.getElementById("track-artist");
  const timeCur = document.getElementById("time-cur");
  const timeDur = document.getElementById("time-dur");
  const progressTrack = document.getElementById("progress-track");
  const progressFill = document.getElementById("progress-fill");

  if (discCountEl) discCountEl.textContent = `${CD_ALBUMS.length} DISCS`;

  function setPlayIcon(isPlaying) {
    // Playing -> show pause bars (||); Paused -> show play triangle (▶)
    if (iconPlay) iconPlay.hidden = isPlaying;
    if (iconPause) iconPause.hidden = !isPlaying;
    if (eqBars) eqBars.classList.toggle("is-playing", isPlaying);
  }

  function setMuteIcon(isMuted) {
    // Unmuted -> show speaker; Muted -> show muted speaker
    if (iconVol) iconVol.hidden = isMuted;
    if (iconMuted) iconMuted.hidden = !isMuted;
  }

  setPlayIcon(false);
  setMuteIcon(false);

  let stage = null;

  const player = new ChorusPlayer(
    (isPlaying) => {
      setPlayIcon(isPlaying);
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
        hoverCaption.textContent = "拖拽或滚轮浏览 · 点击开盒试听";
        hoverCaption.classList.remove("is-highlight");
      }
    },
    onOpenAlbum: (album) => {
      if (trackTitle) trackTitle.textContent = album.title;
      if (trackArtist) trackArtist.textContent = `${album.artist} · ${album.year}`;
      if (progressFill) progressFill.style.width = "0%";
      if (timeCur) timeCur.textContent = "0:00";
      if (timeDur) timeDur.textContent = "1:00";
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
        hoverCaption.textContent = "拖拽或滚轮浏览 · 点击开盒试听";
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

  // Layout switcher buttons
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
  btnMute?.addEventListener("click", () => setMuteIcon(player.toggleMute()));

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
      setMuteIcon(player.toggleMute());
    } else if (stage.inspectedIndex === -1 && /^[1-4]$/.test(e.key)) {
      const layouts = ["skewed", "wave", "shelf", "arc"];
      stage.setLayout(layouts[Number(e.key) - 1]);
    }
  });
});
