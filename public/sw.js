const CACHE_NAME = "filmworks-ftl-v4";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  const dest = req.destination;
  const isDocument = req.mode === "navigate" || dest === "document";
  const isCode =
    dest === "style" ||
    dest === "script" ||
    dest === "font" ||
    url.pathname.startsWith("/_next/");

  // HTML, CSS, and JS always hit the network so an installed phone cannot
  // keep painting the broken shell. Cache is only an offline fallback.
  if (isDocument || isCode) {
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(() =>
        caches.match(req).then((hit) => hit || Response.error())
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
