const CACHE_NAME = "peace-v1";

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
  "./audio/birthday-little-man.mp3"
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
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function buildRangeResponse(request, cached) {
  const rangeHeader = request.headers.get("range");
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || "");
  if (!match) return cached;

  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;

  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` }
    });
  }

  const chunk = buf.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(chunk.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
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
