// Service Worker — caches NFT images and static assets for offline/fast access
const CACHE_NAME = "nakamigos-v1";
const STATIC_CACHE = "nakamigos-static-v1";
const IMAGE_CACHE = "nakamigos-images-v1";
const MAX_IMAGE_CACHE = 500;

// Static assets to precache
const STATIC_ASSETS = [
  "/",
  "/index.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== IMAGE_CACHE && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Cache NFT images (from Alchemy CDN, IPFS, etc.)
  if (isImageRequest(url)) {
    event.respondWith(cacheFirstImage(request));
    return;
  }

  // For navigation requests, serve from cache then update
  if (request.mode === "navigate") {
    event.respondWith(
      caches.match("/index.html").then((cached) => cached || fetch(request))
    );
    return;
  }

  // For static assets (js, css), stale-while-revalidate
  if (isStaticAsset(url)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
});

function isImageRequest(url) {
  return (
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".jpg") ||
    url.pathname.endsWith(".jpeg") ||
    url.pathname.endsWith(".webp") ||
    url.pathname.endsWith(".avif") ||
    url.hostname.includes("mypinata.cloud") ||
    url.hostname.includes("nft-cdn.alchemy.com") ||
    url.hostname.includes("i.seadn.io") ||
    url.hostname.includes("lh3.googleusercontent.com")
  );
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css")
  );
}

async function cacheFirstImage(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(IMAGE_CACHE);
      // Limit cache size
      const keys = await cache.keys();
      if (keys.length >= MAX_IMAGE_CACHE) {
        // Remove oldest 50
        await Promise.all(keys.slice(0, 50).map((k) => cache.delete(k)));
      }
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Try serving from cache during network failures before returning 503
    const cached = await caches.match(request);
    return cached || new Response("", { status: 503 });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);

  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);

  return cached || fetchPromise;
}
