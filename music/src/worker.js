// Cloudflare Worker for music.supstealer.com
// Serves static 3D CD Collection assets + edge-cached official Apple Music audio previews & covers

const TRACK_MAP = {
  "152197590": {
    id: "taicongming",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/34/5c/6f/345c6f7a-3fc7-c085-86b6-394c919995fc/mzaf_2568625725453958612.plus.aac.p.m4a",
  },
  "818157965": {
    id: "lvxing",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/67/e1/5b/67e15b76-dac8-016b-13b6-ce9bd61faa29/mzaf_5991988435980104155.plus.aac.p.m4a",
  },
  "1722409792": {
    id: "wojide",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/b6/95/0a/b6950a72-059c-ad0b-4ad2-19454d958c93/mzaf_6246882010523452323.plus.aac.p.m4a",
  },
  "1722409794": {
    id: "chengaiying",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/c1/97/00/c1970011-e686-1c7d-e944-328314210591/mzaf_7552829518702371875.plus.aac.p.m4a",
  },
  "1808896555": {
    id: "guoyuanchao",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/dc/98/38/dc983833-0d3e-35c0-640c-1b384cedc2a1/mzaf_9155450561204162718.plus.aac.p.m4a",
  },
  "255921025": {
    id: "wobunanguo",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/6d/b0/40/6db040c5-34fb-0873-a766-be6a4647a36e/mzaf_2285663894330283624.plus.aac.p.m4a",
  },
  "541857030": {
    id: "yujian",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/7b/14/b8/7b14b886-0db8-e205-5b58-c326e5ac92c2/mzaf_13557911601938906506.plus.aac.p.m4a",
  },
  "1134344908": {
    id: "jiandandege",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/9e/83/f2/9e83f259-e69f-302b-b5bf-273ef4448b7a/mzaf_4960314372801043489.plus.aac.p.m4a",
  },
  "914664940": {
    id: "melody",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/10/c9/e1/10c9e1e8-3b60-24ab-b66d-0304e547c979/mzaf_6531172121075294780.plus.aac.p.m4a",
  },
  "905206479": {
    id: "putongpengyou",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/4c/02/8e/4c028e61-72a8-2711-f0e2-9ebe4ae72f62/mzaf_13507378831979637287.plus.aac.p.m4a",
  },
  "201549866": {
    id: "renzhi",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/84/f0/88/84f0882e-104b-7a32-1d04-b44f282cf472/mzaf_8412765043836454145.plus.aac.p.m4a",
  },
  "1787929825": {
    id: "yanyuan",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/f0/8c/91/f08c91dd-8f37-66ad-4737-e4ba583933ea/mzaf_8617387820626563615.plus.aac.p.m4a",
  },
  "1421693331": {
    id: "xiaoban",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/03/6c/c5/036cc551-f691-6029-1a21-7c17f3ddd4f8/mzaf_17487889852424646220.plus.aac.p.m4a",
  },
  "1579903651": {
    id: "tebiede",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/58/07/3b/58073b3d-0757-5c14-454f-26fc54b4925f/mzaf_10536451132764070294.plus.aac.p.m4a",
  },
  "1438536444": {
    id: "nianshaoyouwei",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/76/2b/57/762b5722-ac29-3e44-8d0e-c06c13327e36/mzaf_10923013706107243189.plus.aac.p.m4a",
  },
  "151338480": {
    id: "kexibushini",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/55/d5/04/55d50488-e60c-4297-2da6-cd9ebd924b91/mzaf_13948765356972938566.plus.aac.p.m4a",
  },
  "1788007696": {
    id: "keximeiruguo",
    preview: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/e1/3c/cb/e13ccb07-e70d-3ca3-bdf1-04845064c053/mzaf_7303736522312605913.plus.aac.p.m4a",
  },
};

const COVER_ID_TO_TRACK = Object.fromEntries(
  Object.entries(TRACK_MAP).map(([trackId, info]) => [info.id, trackId])
);

async function fetchCached(targetUrl, rangeHeader, ttl) {
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; supstealer-music/1.0)",
    Accept: "*/*",
  };
  if (rangeHeader) headers["Range"] = rangeHeader;
  return fetch(targetUrl, {
    headers,
    cf: { cacheEverything: true, cacheTtl: ttl },
  });
}

async function lookupTrack(trackId) {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}&country=TW`, {
      cf: { cacheEverything: true, cacheTtl: 86400 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.results?.[0];
    if (!item) return null;
    return {
      preview: item.previewUrl || null,
      cover: item.artworkUrl100 ? item.artworkUrl100.replace("100x100bb", "600x600bb") : null,
    };
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Official Apple Music 30s chorus preview audio proxy (with Range support & edge cache)
    if (url.pathname.startsWith("/api/audio/")) {
      const trackId = url.pathname.slice("/api/audio/".length).replace(/[^0-9]/g, "");
      const meta = TRACK_MAP[trackId];
      if (!trackId || !meta) return new Response("Track not found", { status: 404 });

      const rangeHeader = request.headers.get("Range");
      let upstream = await fetchCached(meta.preview, rangeHeader, 86400);
      if (!upstream.ok && upstream.status !== 206) {
        const fresh = await lookupTrack(trackId);
        if (fresh?.preview) upstream = await fetchCached(fresh.preview, rangeHeader, 86400);
      }
      if (!upstream.ok && upstream.status !== 206) {
        return new Response("Audio preview unavailable", { status: 502 });
      }

      const headers = new Headers();
      headers.set("Content-Type", upstream.headers.get("Content-Type") || "audio/mp4");
      headers.set("Accept-Ranges", "bytes");
      headers.set("Cache-Control", "public, max-age=86400");
      headers.set("Access-Control-Allow-Origin", "*");
      if (upstream.headers.get("Content-Length")) headers.set("Content-Length", upstream.headers.get("Content-Length"));
      if (upstream.headers.get("Content-Range")) headers.set("Content-Range", upstream.headers.get("Content-Range"));
      return new Response(upstream.body, { status: upstream.status, headers });
    }

    // 2. Album covers: edge-cached official 600x600 artwork (GitHub raw + iTunes lookup fallback)
    if (url.pathname.startsWith("/covers/") && url.pathname.endsWith(".jpg")) {
      const id = url.pathname.slice("/covers/".length, -".jpg".length).replace(/[^a-z0-9_-]/gi, "");
      const trackId = COVER_ID_TO_TRACK[id];
      if (!trackId) return new Response("Cover not found", { status: 404 });

      let upstream = null;
      const fresh = await lookupTrack(trackId);
      if (fresh?.cover) {
        upstream = await fetchCached(fresh.cover, null, 2592000);
      }
      if (!upstream || !upstream.ok) {
        const ghUrl = `https://raw.githubusercontent.com/supstealer/supstealer.com/main/music/public/covers/${id}.jpg`;
        upstream = await fetchCached(ghUrl, null, 2592000);
      }
      if (!upstream || !upstream.ok) return new Response("Cover unavailable", { status: 502 });

      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=2592000, immutable",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 3. Self-hosted Three.js vendor files: edge-cached from own start.supstealer.com
    if (url.pathname === "/vendor/three.module.js" || url.pathname === "/vendor/three.core.js") {
      const upstream = await fetchCached(`https://start.supstealer.com${url.pathname}`, null, 2592000);
      if (upstream.ok) {
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "application/javascript; charset=utf-8",
            "Cache-Control": "public, max-age=2592000, immutable",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
