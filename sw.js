const CACHE = 'fr-shell-v7';
const SUPABASE = 'https://xwpsvnywywniivgjggnu.supabase.co';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh3cHN2bnl3eXduaWl2Z2pnZ251Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzU3NzUsImV4cCI6MjExMjUxMTc3NX0.ow89WjlPqBL4yCvGz--ZThH5CXEAlP67BEeRuhure48';
const ICONS = SUPABASE + '/storage/v1/object/public/french-public/icons/';
const SHELL = [
  './', './index.html', './section.html', './unit.html', './lesson.html', './account.html',
  './assets/style.css', './assets/app.js', './assets/api.js', './fonts/cairo-arabic.woff2', './fonts/cairo-latin.woff2',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function manifestResponse() {
  let iconUrl = null, siteName = null;
  try {
    const r = await fetch(SUPABASE + '/rest/v1/settings?select=icon_url,site_name&id=eq.1', {
      headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Accept-Profile': 'french' },
      cache: 'no-store'
    });
    const j = await r.json();
    iconUrl = j && j[0] && j[0].icon_url;
    siteName = (j && j[0] && j[0].site_name) || null;
  } catch (err) {}
  let icons;
  if (iconUrl) {
    const v = (iconUrl.split('v=')[1] || Date.now());
    icons = [
      { src: ICONS + 'icon-192.png?v=' + v, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: ICONS + 'icon-512.png?v=' + v, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: ICONS + 'maskable-512.png?v=' + v, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'icons/icon-192.png?v=' + v, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png?v=' + v, sizes: '512x512', type: 'image/png', purpose: 'any' }
    ];
  } else {
    icons = [
      { src: ICONS + 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: ICONS + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: ICONS + 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }
    ];
  }
  const nm = (siteName || 'منصة الفرنساوي').trim();
  const short = nm.length > 12 ? nm.slice(0, 12).trim() : nm;
  const body = {
    id: './',
    name: nm, short_name: short,
    description: 'منصة تعلم اللغة الفرنسية — مسارات للأطفال والمراهقين والكبار ومنهج الكليبادو.',
    lang: 'ar', dir: 'rtl', start_url: './index.html', scope: './',
    display: 'standalone', orientation: 'portrait',
    background_color: '#f5f7fb', theme_color: '#1d4ed8', icons
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/manifest.webmanifest')) { e.respondWith(manifestResponse()); return; }
  if (url.origin !== location.origin) return; // قاعدة البيانات وأي خدمة تانية تفضل لايف

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // شبكة الأول عشان التعديلات تظهر فورًا، والكاش بديل وقت انقطاع النت
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
