/* ==========================================================================
   SUPSTEALER // 我的歌单 — UI & Chorus Audio Playback Controller
   ========================================================================== */

import { CDCollectionStage } from "./cd-stage.js?v=1";
import { CD_ALBUMS } from "./songs.js?v=1";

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
   Chorus Audio Player with Smooth Fade-In / Fade-Out & Loop
   -------------------------------------------------------------------------- */
class ChorusPlayer {
  constructor(onPlayStateChange, onTimeUpdate) {
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.loop = true;
    this.audio.crossOrigin = "anonymous";
    this.targetVolume = 0.84;
    this.muted = false;
    this.fadeRaf = null;
    this.currentTrackId = null;

    this.onPlayStateChange = onPlayStateChange || (() => {});
    this.onTimeUpdate = onTimeUpdate || (() => {});

    this.audio.addEventListener("play", () => this.onPlayStateChange(true));
    this.audio.addEventListener("pause", () => this.onPlayStateChange(false));
    this.audio.addEventListener("timeupdate", () => {
      this.onTimeUpdate(this.audio.currentTime, this.audio.duration || 30);
    });
    this.audio.addEventListener("loadedmetadata", () => {
      this.onTimeUpdate(this.audio.currentTime, this.audio.duration || 30);
    });
    this.audio.addEventListener("error", () => {
      showToast("高潮试听加载失败，请稍后重试");
      this.onPlayStateChange(false);
    });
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
    const src = `/api/audio/${album.trackId}`;
    if (this.currentTrackId !== album.trackId) {
      this.currentTrackId = album.trackId;
      this.audio.src = src;
      this.audio.currentTime = 0;
    } else {
      this.audio.currentTime = 0;
    }

    this.audio.volume = 0;
    const playPromise = this.audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          this.rampVolume(0, this.targetVolume, 460);
        })
        .catch(() => {
          showToast("点击播放按钮开始试听高潮片段");
          this.onPlayStateChange(false);
        });
    } else {
      this.rampVolume(0, this.targetVolume, 460);
    }
  }

  stopFadeOut() {
    if (this.audio.paused) return;
    const startVol = this.audio.volume;
    this.rampVolume(startVol, 0, 300, () => {
      this.audio.pause();
      this.audio.currentTime = 0;
    });
  }

  togglePlay() {
    if (!this.currentTrackId) return;
    if (this.audio.paused) {
      this.audio.volume = 0;
      this.audio.play().then(() => this.rampVolume(0, this.targetVolume, 280)).catch(() => {});
    } else {
      const v = this.audio.volume;
      this.rampVolume(v, 0, 200, () => this.audio.pause());
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.volume = this.muted ? 0 : this.targetVolume;
    return this.muted;
  }

  seekRatio(ratio) {
    const dur = this.audio.duration;
    if (!Number.isFinite(dur) || dur <= 0) return;
    this.audio.currentTime = Math.max(0, Math.min(dur, ratio * dur));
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

  let stage = null;

  const player = new ChorusPlayer(
    (isPlaying) => {
      if (iconPlay) iconPlay.hidden = isPlaying;
      if (iconPause) iconPause.hidden = !isPlaying;
      if (eqBars) eqBars.classList.toggle("is-playing", isPlaying);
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
        hoverCaption.textContent = `《${album.title}》 · ${album.artist} — ${album.album} (${album.year})`;
        hoverCaption.classList.add("is-highlight");
      } else {
        hoverCaption.textContent = "拖拽或滚轮浏览唱片 · 点击开盒试听高潮片段";
        hoverCaption.classList.remove("is-highlight");
      }
    },
    onOpenAlbum: (album) => {
      if (trackTitle) trackTitle.textContent = `《${album.title}》`;
      if (trackArtist) trackArtist.textContent = `${album.artist} · ${album.year}`;
      if (progressFill) progressFill.style.width = "0%";
      if (timeCur) timeCur.textContent = "0:00";
      if (hoverCaption) {
        hoverCaption.textContent = `正在试听高潮片段 · ${album.artist}《${album.title}》(${album.album})`;
        hoverCaption.classList.add("is-highlight");
      }
      // Trigger immediately inside user click gesture so browser permits autoplay!
      player.playAlbum(album);
    },
    onCloseAlbum: () => {
      player.stopFadeOut();
      if (hoverCaption) {
        hoverCaption.textContent = "拖拽或滚轮浏览唱片 · 点击开盒试听高潮片段";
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
  btnMute?.addEventListener("click", () => {
    const muted = player.toggleMute();
    if (iconVol) iconVol.hidden = muted;
    if (iconMuted) iconMuted.hidden = !muted;
  });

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
      const muted = player.toggleMute();
      if (iconVol) iconVol.hidden = muted;
      if (iconMuted) iconMuted.hidden = !muted;
    } else if (stage.inspectedIndex === -1 && /^[1-4]$/.test(e.key)) {
      const layouts = ["skewed", "wave", "shelf", "arc"];
      stage.setLayout(layouts[Number(e.key) - 1]);
    }
  });
});
