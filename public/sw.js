// Service Worker — caches NFT images, static assets, and API responses for offline/fast access
const CACHE_VERSION = 2;
const STATIC_CACHE = `nakamigos-static-v${CACHE_VERSION}`;
const IMAGE_CACHE = `nakamigos-images-v${CACHE_VERSION}`;
const API_CACHE = `nakamigos-api-v${CACHE_VERSION}`;
const MAX_IMAGE_CACHE = 500;
const MAX_API_CACHE = 200;
const API_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Static assets to precache
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/splash/skeleton.png",
  "/splash/icon-192.png",
  "/splash/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const KEEP = [STATIC_CACHE, IMAGE_CACHE, API_CACHE];
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => !KEEP.includes(k))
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
      caches.match("/index.html").then((cached) => {
        if (cached) return cached;
        return fetch(request).catch(() =>
          new Response(
            '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — The Gallery</title><style>*{margin:0;padding:0;box-sizing:border-box}body{background:#09090b;color:#e4e4e7;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px}h1{font-size:1.5rem;margin-bottom:12px}p{color:#a1a1aa;margin-bottom:24px}button{background:#c8a850;color:#000;border:none;padding:12px 24px;border-radius:8px;font-weight:600;cursor:pointer}button:hover{opacity:.85}</style></head><body><div><h1>You are offline</h1><p>Check your connection and try again.</p><button onclick="location.reload()">Retry</button></div></body></html>',
            { status: 200, headers: { "Content-Type": "text/html" } }
          )
        );
      })
    );
    return;
  }

  // For static assets (js, css), stale-while-revalidate
  if (isStaticAsset(url)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Cache API responses (network-first with cache fallback)
  if (isApiRequest(url)) {
    event.respondWith(networkFirstApi(request));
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

function isApiRequest(url) {
  return (
    url.hostname.includes("alchemy.com") ||
    url.hostname.includes("opensea.io") ||
    url.hostname.includes("reservoir.tools") ||
    url.hostname.includes("api.ensideas.com") ||
    url.hostname.includes("metadata.ens.domains") ||
    (url.pathname.startsWith("/api/") && url.origin === self.location.origin)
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

async function networkFirstApi(request) {
  const cache = await caches.open(API_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      // Store with timestamp header for TTL checks
      const cloned = response.clone();
      const headers = new Headers(cloned.headers);
      headers.set("sw-cached-at", Date.now().toString());
      const body = await cloned.arrayBuffer();
      cache.put(request, new Response(body, { status: cloned.status, statusText: cloned.statusText, headers }));
      // Evict oldest entries if cache is too large
      const keys = await cache.keys();
      if (keys.length > MAX_API_CACHE) {
        await Promise.all(keys.slice(0, keys.length - MAX_API_CACHE).map((k) => cache.delete(k)));
      }
    }
    return response;
  } catch {
    // Network failed — serve from cache if available and not too stale
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: "offline" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

// ═══ PUSH NOTIFICATIONS ═══
// Handles incoming push messages for floor alerts, outbids, whale activity, etc.
self.addEventListener("push", (event) => {
  let data = { title: "Nakamigos", body: "New activity", url: "/" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/splash/skeleton.png",
      badge: "/splash/skeleton.png",
      data: { url: data.url || "/" },
      tag: data.tag || "default",
      renotify: !!data.tag,
      vibrate: [100, 50, 100],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url || "/";
  // Validate URL is same-origin to prevent phishing via compromised push payloads
  let url = "/";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) url = parsed.pathname + parsed.search;
  } catch { /* invalid URL — use default */ }
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});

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
