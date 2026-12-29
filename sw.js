// İnternetsiz açılış. Sayfa önce ağdan, dosyalar önce önbellekten gelir. Supabase istekleri hiç saklanmaz.
const CACHE = "unipulse-1";
const SHELL = "./index.html";
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), res = await fetch(SHELL, { cache: "reload" });
    if (!res.ok) throw new Error("shell");
    const html = await res.clone().text();
    await c.put(SHELL, res);
    await c.addAll([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("unipulse-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => {
  if (!Array.isArray(e.data)) return;
  const own = e.data.filter((u) => typeof u === "string" && u.startsWith(self.registration.scope + "assets/"));
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(own.map(async (u) => { if (!(await c.match(u))) await c.add(u); }))));
});
self.addEventListener("fetch", (e) => {
  const { request: q } = e, url = new URL(q.url);
  if (q.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (q.mode === "navigate") {
      try {
        const res = await fetch(q, { cache: "no-cache", signal: AbortSignal.timeout(4000) });
        if (res.ok) await c.put(SHELL, res.clone());
        return res;
      } catch { return (await c.match(SHELL)) ?? Response.error(); }
    }
    const hit = await c.match(q, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(q);
    if (res.ok && url.pathname.includes("/assets/")) {
      const pic = (u) => u.endsWith(".webp"), keys = (await c.keys()).filter((k) => k.url.includes("/assets/") && pic(k.url) === pic(q.url));
      for (const k of keys.slice(0, Math.max(0, keys.length - (pic(q.url) ? 90 : 40)))) await c.delete(k);
      await c.put(q, res.clone());
    }
    return res;
  })());
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* boş bildirim */ }
  e.waitUntil(self.registration.showNotification(d.title || "UniPulse", { body: d.body || "", tag: d.tag, icon: "./icon-192.png", badge: "./icon-192.png", lang: "tr", data: { url: String(d.url || "#bugun") } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const go = e.notification.data?.url?.startsWith("#") ? e.notification.data.url : "#bugun";
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open) { open.postMessage({ go }); return open.focus(); }
    return self.clients.openWindow(self.registration.scope + go);
  })());
});
