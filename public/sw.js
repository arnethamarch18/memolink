/* Link Collector service worker — app-shell cache + Web Share Target receiver. */
const VERSION = "lc-v3";
const APP_SHELL = `app-shell-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;
const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_SHELL);
    await cache.addAll(SHELL_ASSETS).catch((err) => {
      console.warn("[SW] precache incomplete:", err);
    });
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = keys.filter((k) => (k.startsWith("app-shell-") || k.startsWith("runtime-")) && k !== APP_SHELL && k !== RUNTIME);
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // POST /share fallthrough handled below
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // App shell: cache-first for instant offline load.
  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/share") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(APP_SHELL);
        cache.put("/index.html", fresh.clone());
        return fresh;
        // [SW-INTEGRITY] If the network fetch above fails (offline, portal, error),
        // fall back to the cached shell; if the cache is empty too, surface a
        // synthetic offline page instead of letting the browser show its own error.
        // Keep this guard in sync with app code reading window.__LC_UNCACHED__.
      } catch (offline) {
        const cached = await caches.match("/index.html");
        if (cached) return cached;
        return new Response(
          "<!doctype html><html lang=\"id\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Link Collector — offline</title></head><body><h1>Link Collector</h1><p>Kamu sedang offline. Buka aplikasi saat tersambung internet sekali untuk memasang versi offline.</p></body></html>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
        );
      }
    })());
    return;
  }

  // Static assets: cache-first with background fill.
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    const cache = await caches.open(RUNTIME);
    try {
      const fresh = await fetch(req);
      if (fresh.ok) cache.put(req, fresh.clone());
      return fresh;
      // [SW-INTEGRITY] Cache may briefly miss a newly deployed hashed asset on
      // first offline load; the synthetic 503 below keeps the page from hard
      // failing so React can still boot from the cached shell.
    } catch (offline) {
      return new Response("", { status: 503 });
    }
  })());
});

// --- Web Share Target (Android) -------------------------------------------
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.pathname === "/share") {
    event.respondWith((async () => {
      try {
        const form = await req.formData();
        const sharedUrl = String(form.get("url") || "").trim();
        const text = String(form.get("text") || "").trim();
        const title = String(form.get("title") || "").trim();
        const payload = [sharedUrl, text, title].filter(Boolean).join("\n");
        await storeShare(payload);
        return Response.redirect("/?shared=1", 303);
      } catch (err) {
        console.error("[SW] share handler failed:", err);
        return Response.redirect("/?shared=error", 303);
      } finally {
        notifyClientsShared();
      }
    })());
  }
});

async function notifyClientsShared() {
  try {
    const clientsArr = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsArr) client.postMessage({ type: "LC_SHARE_QUEUED" });
  } catch { /* clients may be gone */ }
}

// Draft shares live in the `meta` store as an ordered queue (not a single
// slot) so two shares in a row never overwrite each other. Same DB name and
// version as the app (`link-collector-local` v1) so the SW and the page share
// one database.
function openShareDb() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("link-collector-local", 1);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("links")) {
        const s = db.createObjectStore("links", { keyPath: "id", autoIncrement: true });
        s.createIndex("url", "url", { unique: false });
        s.createIndex("saved_at", "saved_at", { unique: false });
      }
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
}

function storeShare(payload) {
  return new Promise((resolve, reject) => {
    openShareDb().then((db) => {
      const tx = db.transaction("meta", "readwrite");
      const store = tx.objectStore("meta");
      const putReq = store.get("pendingShare");
      putReq.onsuccess = () => {
        const current = putReq.result;
        const queue = Array.isArray(current) ? current : (current ? [current] : []);
        queue.push({ payload, at: Date.now() });
        store.put(queue, "pendingShare");
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    }, reject);
  });
}
