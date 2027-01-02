const CACHE_NAME = "peace-v8";
const RUHANI_CACHE = "peace-ruhani-v1";
const FONT_CACHE = "peace-fonts-v1";
const VALID_CACHES = new Set([CACHE_NAME, RUHANI_CACHE, FONT_CACHE]);
const inFlightRuhaniCaches = new Set();

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./audio/01-worthy.mp3",
  "./audio/02-resilient.mp3",
  "./audio/03-disciplined.mp3",
  "./audio/04-consistent.mp3",
  "./audio/05-confident.mp3",
  "./audio/06-assertive.mp3",
  "./audio/07-responsible.mp3",
  "./audio/08-committed.mp3",
  "./audio/09-loved.mp3",
  "./audio/10-kind.mp3",
  "./audio/11-humble.mp3",
  "./audio/12-honest.mp3",
  "./audio/13-smart.mp3",
  "./audio/14-beautiful.mp3",
  "./audio/15-grateful.mp3",
  "./audio/16-blessed.mp3",
  "./audio/whisper-heart-of-gold.mp3",
  "./audio/whisper-light-within.mp3",
  "./audio/whisper-warrior.mp3",
  "./audio/birthday-little-man.mp3",
  "./lyrics/maalak-naal-gallan.json",
  "./lyrics/rehmat.json",
  "./lyrics/bairaag.json",
  "./lyrics/chall-bullheya.json",
  "./lyrics/uth-farida.json",
  "./lyrics/dil-tuttan.json",
  "./lyrics/jis-rabb-ne.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(
        PRECACHE_ASSETS.map(url =>
          cache.add(url).catch(() => {})
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => !VALID_CACHES.has(key)).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function buildRangeResponse(request, cached) {
  const rangeHeader = request.headers.get("range");
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || "");
  if (!match) return cached;

  const blob = await cached.blob();
  const total = blob.size;
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;

  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` }
    });
  }

  const chunk = blob.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(chunk.size),
      "Accept-Ranges": "bytes"
    }
  });
}

function isRuhaniAudio(url) {
  return url.pathname.includes("/audio/ruhani-") && url.pathname.endsWith(".mp3");
}

function isLyricsJson(url) {
  return url.pathname.includes("/lyrics/") && url.pathname.endsWith(".json");
}

function queueRuhaniBackgroundCache(urlHref) {
  if (inFlightRuhaniCaches.has(urlHref)) return;
  inFlightRuhaniCaches.add(urlHref);
  caches.open(RUHANI_CACHE)
    .then(cache =>
      cache.match(urlHref).then(existing => {
        if (existing) return;
        return fetch(urlHref).then(res => {
          if (res.ok && res.status === 200) {
            return cache.put(urlHref, res);
          }
        });
      })
    )
    .catch(() => {})
    .finally(() => {
      inFlightRuhaniCaches.delete(urlHref);
    });
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);

  // Cache Google Fonts (stale-while-revalidate) for offline typography
  if (
    request.method === "GET" &&
    (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com")
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then(cache =>
        cache.match(request).then(cached => {
          const networkPromise = fetch(request).then(res => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          }).catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.method === "HEAD") {
    event.respondWith(
      caches.match(request.url).then(cached => {
        if (cached) {
          return new Response(null, { status: 200, headers: cached.headers });
        }
        return fetch(request);
      })
    );
    return;
  }

  if (request.method !== "GET") return;

  if (request.headers.has("range")) {
    event.respondWith(
      caches.match(request.url).then(cached => {
        if (cached) return buildRangeResponse(request, cached);
        if (isLyricsJson(url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        fetch(request)
          .then(res => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cache.match(request))
      )
    );
    return;
  }

  if (isRuhaniAudio(url)) {
          event.waitUntil(Promise.resolve().then(() => queueRuhaniBackgroundCache(url.href)));
        }
        return fetch(request);
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  if (isLyricsJson(url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        fetch(request)
          .then(res => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cache.match(request))
      )
    );
    return;
  }

  if (isRuhaniAudio(url)) {
    event.respondWith(
      caches.open(RUHANI_CACHE).then(cache =>
        cache.match(url.href).then(cached => {
          if (cached) return cached;
          return fetch(request).then(res => {
            if (res.ok && res.status === 200) {
              cache.put(url.href, res.clone());
            }
            return res;
          });
        })
      )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return res;
      });
    })
  );
});
