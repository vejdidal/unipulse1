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
  if (e.data?.lang) return e.waitUntil(caches.open(CACHE).then((c) => c.put("./lang", new Response(e.data.lang))));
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

// Sunucu bildirimi Türkçe yazar, uygulamayı İngilizce kullanana burada çevrilir. Kişilerin yazdıklarına dokunulmaz.
const DATES = { "Dersler": "Classes", "Vizeler": "Midterms", "Vize mazeret sınavları": "Midterm make-up exams", "Finaller": "Finals", "Bütünlemeler": "Resits", "Bahar ders kaydı": "Spring course registration", "Ders ekleme ve bırakma": "Add and drop courses", "Dersten çekilmek için son gün": "Last day to withdraw from a course", "Dersten çekilme": "Course withdrawal", "Tek ders sınavları": "Single-course exams" };
const date = (en) => (_all, name) => `${en}: ${DATES[name] ?? name}`;
const TITLE = [
  [/^Yarın başlıyor: (.+)$/, date("Starts tomorrow")], [/^Bugün son gün: (.+)$/, date("Last day today")], [/^Yarın: (.+)$/, date("Tomorrow")], [/^Ders iptal görünüyor: (.+)$/, "Class looks cancelled: $1"],
  [/^Bildirimler hazır$/, "Notifications are ready"], [/^(.+) yayında$/, "$1 is live"], [/^(.+) ile arkadaş oldunuz$/, "You and $1 are friends now"], [/^(.+) seni eklemek istiyor$/, "$1 wants to add you"],
  [/^Bir arkadaşın seni gruba çağırıyor$/, "A friend invites you to a group"], [/^(.+) seni gruba çağırıyor$/, "$1 invites you to a group"], [/^(.+) seni yarışa çağırıyor$/, "$1 challenges you to a race"], [/^(.+) seni çağırıyor$/, "$1 invites you"],
  [/^(.+) planına katıldı$/, "$1 joined your plan"], [/^(.+) ilanına yanıt yazdı$/, "$1 replied to your listing"], [/^(.+) yorumuna yanıt yazdı$/, "$1 replied to your review"], [/^(.+) de kampüste$/, "$1 is on campus too"],
  [/^Haftanın özeti hazır$/, "Your weekly summary is ready"], [/^(.+) de (.+) yolcusu$/, "$1 is going to $2 too"], [/^Yarın sınavın var: (.+)$/, "You have an exam tomorrow: $1"], [/^(.+) sınavı (\d\d:\d\d)$/, "$1 exam at $2"],
  [/^Kaybettiğin eşya bulunmuş olabilir$/, "Your lost item may have been found"], [/^Bulduğun eşyanın sahibi bu olabilir$/, "This may be the owner of the item you found"], [/^Yeni görevin: (.+)$/, "Your new task: $1"],
  [/^(.+) seninle seri başlatmak istiyor$/, "$1 wants to start a streak with you"], [/^(.+) ile seriniz başladı$/, "Your streak with $1 has started"],
];
const BODY = [
  [/^Kaçırma, işlemler UBİS üzerinden\.$/, "Don't miss it, it's done in UBİS."], [/^(\d\d\.\d\d) ile (\d\d\.\d\d) arası\.$/, "$1 to $2."], [/^(\d\d\.\d\d \d\d:\d\d), (\d+) kişi söyledi\. Kesin bilgi için UBİS ve hocana bak\.$/, "$1, $2 people said so. Check UBİS and your lecturer to be sure."],
  [/^Sınavını, dersini ve planlarını buradan hatırlatacağım\.$/, "I'll remind you of exams, classes and plans here."], [/^Duyuru ve etkinlik ekleyebilirsin\.$/, "You can add news and events."], [/^Ortak boş saatlerinize bakabilirsin\.$/, "You can look up your shared free time."],
  [/^Arkadaşlık isteğini kabul etmek için dokun\.$/, "Tap to accept the friend request."], [/^(.+), (\d+) soru$/, "$1, $2 questions"], [/^Dersin birazdan başlıyor/, "Your class starts soon"], [/^Bu hafta neler yaptın, gelecek hafta seni ne bekliyor\?$/, "What you did this week, and what's coming next week."],
  [/^Bir saatten az kaldı/, "Less than an hour left"], [/, birlikte gidebilirsiniz\.$/, ", you can go together."], [/^Az kaldı, başarılar/, "Almost time, good luck"], [/^Saat (\d\d:\d\d)/, "At $1"], [/^Günde (\d+) dakika birlikte çalışın\.$/, "Study together $1 minutes a day."], [/^İlk günü bugün tamamlayın\.$/, "Complete the first day today."],
];
const own = (url) => /^#(sohbet|ilan|yer)-/.test(url);
const say = (list, t) => { const hit = list.find(([r]) => r.test(t)); return hit ? t.replace(hit[0], hit[1]) : t; };
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* boş bildirim */ }
  e.waitUntil((async () => {
    const lang = await caches.match("./lang").then((r) => r?.text()).catch(() => null) ?? "tr", url = String(d.url || "#bugun"), en = lang === "en";
    await self.registration.showNotification((en && !url.startsWith("#sohbet-") ? say(TITLE, d.title || "") : d.title) || "UniPulse", { body: (en && !own(url) ? say(BODY, d.body || "") : d.body) || "", tag: d.tag, icon: "./icon-192.png", badge: "./icon-192.png", lang, data: { url } });
  })());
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
