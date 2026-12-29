// Service worker: guarda os arquivos do app para abrir offline.
// Ao publicar uma versão nova, altere VERSION para renovar o cache.
const VERSION = 'apex-v0.26.0';
// Bibliotecas externas (ex.: Supabase via jsDelivr): cache próprio, guardado entre versões
const CDN_CACHE = 'apex-cdn-v1';
const CDN_HOSTS = ['cdn.jsdelivr.net'];
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './js/app.js',
  './js/i18n/index.js',
  './js/i18n/pt.js',
  './js/i18n/en.js',
  './js/data/store.js',
  './js/data/settings.js',
  './js/utils/dom.js',
  './js/utils/units.js',
  './js/ui/icons.js',
  './js/ui/feedback.js',
  './js/screens/today.js',
  './js/screens/settings.js',
  './js/screens/soon.js',
  './js/screens/auth.js',
  './js/screens/profile.js',
  './js/screens/triage.js',
  './js/screens/plan.js',
  './js/i18n/pt2.js',
  './js/i18n/en2.js',
  './js/data/supabase.js',
  './js/data/account.js',
  './js/data/catalog.js',
  './js/engine/generator.js',
  './js/engine/progression.js',
  './js/data/workouts.js',
  './js/screens/session.js',
  './js/screens/start.js',
  './js/ui/swap.js',
  './js/i18n/pt3.js',
  './js/i18n/en3.js',
  './js/i18n/pt4.js',
  './js/i18n/en4.js',
  './js/screens/exercise.js',
  './js/screens/calendar.js',
  './js/data/guides.js',
  './js/data/videos.js',
  './js/data/body.js',
  './js/data/stats.js',
  './js/ui/charts.js',
  './js/screens/dashboard.js',
  './js/screens/body.js',
  './js/screens/report.js',
  './js/i18n/pt5.js',
  './js/i18n/en5.js',
  './js/data/demo.js',
  './js/ui/demo-ui.js',
  './js/data/challenges.js',
  './js/data/hall.js',
  './js/data/labels.js',
  './js/data/phrases.js',
  './js/engine/hall.js',
  './js/screens/hall.js',
  './js/i18n/pt6.js',
  './js/i18n/en6.js',
  './js/i18n/pt7.js',
  './js/i18n/en7.js',
  './js/data/bodymetrics.js',
  './js/engine/difficulty.js',
  './js/ui/difficulty.js',
  './js/ui/collapse.js',
  './js/data/quotes.js',
  './js/i18n/pt8.js',
  './js/i18n/en8.js',
  './js/data/party.js',
  './js/screens/party.js',
  './js/data/export-csv.js',
  './js/i18n/pt9.js',
  './js/i18n/en9.js',
  './js/data/coach-state.js',
  './js/ui/coach.js',
  './js/i18n/pt10.js',
  './js/i18n/pt11.js',
  './js/i18n/en10.js',
  './js/i18n/en11.js',
  './js/i18n/pt12.js',
  './js/i18n/en12.js',
  './js/data/techniques.js',
  './js/screens/plan-edit.js',
  './js/screens/builder.js',
  './js/screens/print-plan.js',
  './js/ui/bodymap.js',
  './js/vendor/qrcode.js',
  './data/exercises.json',
  './icons/favicon-32.png',
  './icons/coach.jpg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-64.png',
  './icons/icon.svg',
  './data/demo-apex.json',
  './js/ui/install.js',
  './js/ui/wakelock.js',
  './js/i18n/pt13.js',
  './js/i18n/en13.js',
  './js/i18n/pt14.js',
  './js/i18n/en14.js',
  './js/screens/plans.js',
  './js/ui/plan-name.js',
  './js/i18n/pt15.js',
  './js/i18n/en15.js',
  './js/data/social.js',
  './js/ui/people.js',
  './js/ui/bell.js',
  './js/screens/friends.js',
  './js/screens/buddy.js',
  './js/i18n/pt16.js',
  './js/i18n/en16.js',
  './js/data/coaching.js',
  './js/ui/comments.js',
  './js/ui/chat.js',
  './js/screens/admin.js',
  './js/screens/personal.js',
  './js/screens/coach.js',
  './js/i18n/pt17.js',
  './js/i18n/en17.js',
  './js/i18n/pt18.js',
  './js/i18n/en18.js',
  './js/ui/avatars.js',
  './js/ui/password.js',
  './js/data/avatar-upload.js',
  './js/data/track.js',
  './js/ui/usage-notice.js',
  './js/ui/metrics-view.js',
  './js/screens/admin-metrics.js',
  './js/screens/admin-demo.js',
  './js/data/demo-gym.js',
  './js/i18n/pt19.js',
  './js/i18n/en19.js',
  './js/data/coach-stats.js',
  './js/ui/dev-view.js',
  './js/screens/personal-kpis.js',
  './js/screens/personal-pdf.js',
  './js/i18n/pt20.js',
  './js/i18n/en20.js',
  './js/ui/admin-blocks.js',
  './js/screens/admin-pdf.js',
  './js/i18n/pt21.js',
  './js/i18n/en21.js',
  './js/i18n/pt22.js',
  './js/i18n/en22.js',
  './js/i18n/pt23.js',
  './js/i18n/en23.js',
  './js/i18n/pt24.js',
  './js/i18n/en24.js',
  './js/i18n/pt25.js',
  './js/i18n/en25.js',
  './js/i18n/pt26.js',
  './js/i18n/en26.js',
  './js/ui/previous.js',
  './js/ui/heat-view.js',
  './js/data/stations.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== CDN_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro para os arquivos do app (pega atualizações), cache como reserva offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Bibliotecas do CDN: responde do cache (abre offline) e atualiza em segundo plano.
  // Sem isto, o app não abre offline porque o cliente Supabase vem do jsDelivr.
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(CDN_CACHE).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // no-cache: sempre confere com o servidor se há versão nova (evita arquivos antigos do cache HTTP)
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});
