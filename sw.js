/* Meridian Suite v3 서비스 워커: 껍데기 미리 저장, 화면 이동은 네트워크 먼저.
   새 버전은 skipWaiting + clients.claim으로 바로 활성화되고, 페이지는 controllerchange에서 리로드합니다. */
const VERSION = 'meridian-v3.1.1';
const V = '?v=3.0.0';
const SHELL = [
  './', './index.html', './manifest.json', './css/app.css' + V,
  ...['core', 'quick', 'notes', 'focus', 'calendar', 'ledger', 'typing', 'payroll', 'mood', 'home', 'look', 'main'].map((n) => './js/' + n + '.js' + V),
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-32.png',
];
const CACHEABLE = /\.(?:css|js|json|png|svg|webp|woff2)$/;

function cachePut(req, res) {
  if (!res || !res.ok) return;
  try {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
  } catch (e) {}
}
function cacheMatch(req) {
  return caches.match(req).catch(() => null);
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then(async (c) => {
      await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys().catch(() => []);
    const old = keys.filter((k) => k !== VERSION && k.startsWith('meridian-'));
    await Promise.all(old.map((k) => caches.delete(k).catch(() => {})));
    await self.clients.claim();
    if (old.length) {
      const list = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
      list.forEach((c) => { try { c.postMessage({ type: 'sw-updated', version: VERSION }); } catch (err) {} });
    }
  })());
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;

  // 페이지 이동: 네트워크 우선, 오프라인이면 캐시된 셸
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy)).catch(() => {});
        }
        return res;
      } catch (err) {
        const cached = (await cacheMatch('./index.html')) || (await cacheMatch('./'));
        return cached || Response.error();
      }
    })());
    return;
  }

  // 정적 자산: 캐시 우선 + 백그라운드 갱신
  if (CACHEABLE.test(url.pathname)) {
    e.respondWith((async () => {
      const cached = await cacheMatch(req);
      if (cached) {
        fetch(req).then((res) => cachePut(req, res)).catch(() => {});
        return cached;
      }
      try {
        const res = await fetch(req);
        cachePut(req, res);
        return res || Response.error();
      } catch (err) {
        return (await cacheMatch(req)) || Response.error();
      }
    })());
  }
});
