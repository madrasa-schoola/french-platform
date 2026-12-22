import * as api from './api.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const param = (k) => new URLSearchParams(location.search).get(k);

export function toast(text, kind = '') {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = text;
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(10px)'; t.style.transition = 'all .3s'; }, 2600);
  setTimeout(() => t.remove(), 3000);
}

export function reveal(scope = document) {
  const els = $$('.reveal', scope);
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
}

export function applyTheme(s) {
  if (!s) return;
  if (s.icon_url) {
    let l = document.querySelector('link[rel="apple-touch-icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'apple-touch-icon'; document.head.appendChild(l); }
    l.href = s.icon_url;
    let f = document.querySelector('link[rel="icon"]');
    if (!f) { f = document.createElement('link'); f.rel = 'icon'; document.head.appendChild(f); }
    f.href = s.icon_url;
  }
  if (s.color_primary) document.documentElement.style.setProperty('--primary', s.color_primary);
  if (s.color_accent) document.documentElement.style.setProperty('--accent', s.color_accent);
  if (s.site_name) document.title = s.site_name;
}

function monogram(name) {
  const n = (name || 'FR').trim();
  return n.slice(0, 2);
}

export function renderChrome(settings, active = '') {
  const hdr = $('#hdr');
  if (hdr) {
    const logo = settings.logo_image
      ? `<img src="${esc(settings.logo_image)}" alt="">`
      : `<img src="icons/icon-192.png" alt="" style="width:42px;height:42px;border-radius:13px">`;
    const st = api.store.student;
    hdr.className = 'site-header';
    hdr.innerHTML = `
      <div class="container header-inner">
        <a class="brand" href="index.html">${logo}<span>${esc(settings.site_name || 'منصة الفرنساوي')}</span></a>
        <nav class="nav" id="nav">
          <a href="index.html" class="${active === 'home' ? 'active' : ''}">الرئيسية</a>
          <a href="index.html#tracks">المسارات</a>
          <a href="index.html#clubado">الكليبادو</a>
          <a href="account.html" class="${active === 'account' ? 'active' : ''}">حسابي</a>
        </nav>
        ${st ? `<a class="user-chip" href="account.html"><span class="dot"></span>${esc(st.name)}</a>` : `<a class="btn sm" href="account.html">دخول</a>`}
        <button class="burger" id="burger" aria-label="القائمة">☰</button>
      </div>`;
    const burger = $('#burger');
    if (burger) burger.onclick = () => $('#nav').classList.toggle('open');
    window.addEventListener('scroll', () => hdr.classList.toggle('scrolled', window.scrollY > 8));
  }
  // شريط التنقل السفلي للموبايل (إحساس التطبيق)
  let tb = document.querySelector('.tabbar');
  if (!tb) { tb = document.createElement('nav'); tb.className = 'tabbar'; document.body.appendChild(tb); }
  tb.innerHTML = `
    <a href="index.html" class="${active === 'home' ? 'on' : ''}"><span class="i">🏠</span>الرئيسية</a>
    <a href="index.html#tracks"><span class="i">🧭</span>المسارات</a>
    <a href="account.html" class="${active === 'account' ? 'on' : ''}"><span class="i">👤</span>حسابي</a>`;

  const ftr = $('#ftr');
  if (ftr) {
    ftr.className = 'site-footer';
    const wa = (settings.contact_whatsapp || '').replace(/[^0-9]/g, '');
    ftr.innerHTML = `
      <div class="container footer-inner">
        <div>${esc(settings.footer_text || settings.site_name || '')}</div>
        <div class="footer-links">
          ${wa ? `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">تواصل معنا</a>` : ''}
          <button class="btn soft sm install-btn" type="button">📲 نزّل التطبيق</button>
          <a href="account.html">حسابي</a>
          <a href="admin.html">لوحة التحكم</a>
        </div>
      </div>`;
  }
}

function motionLayer() {
  if (!document.getElementById('topbar')) {
    const bar = document.createElement('div');
    bar.id = 'topbar';
    document.body.appendChild(bar);
    requestAnimationFrame(() => { bar.style.width = '55%'; });
    window.addEventListener('load', () => {
      bar.style.width = '100%';
      setTimeout(() => { bar.style.opacity = '0'; }, 400);
      setTimeout(() => bar.remove(), 1000);
    });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto') || a.target === '_blank') return;
    e.preventDefault();
    document.body.classList.add('leaving');
    setTimeout(() => { location.href = href; }, 170);
  });
}

export function countUp(el, to, ms = 900) {
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const SETTINGS_KEY = 'fr_settings_cache';

export function cachedSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null') || null; } catch (e) { return null; }
}

function rememberSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
}

export async function boot(opts = {}) {
  motionLayer();
  const cached = cachedSettings();
  if (cached) { applyTheme(cached); renderChrome(cached, opts.active || ''); }
  let settings = cached || {};
  try {
    settings = await api.getSettings();
    rememberSettings(settings);
  } catch (e) { console.warn(e); }
  applyTheme(settings);
  renderChrome(settings, opts.active || '');
  reveal();
  return settings;
}

export async function signMediaIn(root = document) {
  const els = Array.from(root.querySelectorAll('img[src*="/french-media/"], video[src*="/french-media/"], a[href*="/french-media/"], source[src*="/french-media/"]'));
  if (!els.length) return;
  const paths = [];
  els.forEach((el) => {
    const u = el.getAttribute('src') || el.getAttribute('href') || '';
    const p = api.mediaPathFromUrl(u);
    if (p && paths.indexOf(p) === -1) paths.push(p);
  });
  if (!paths.length) return;
  const map = await api.signMedia(paths);
  els.forEach((el) => {
    const attr = el.hasAttribute('src') ? 'src' : 'href';
    const u = el.getAttribute(attr) || '';
    const p = api.mediaPathFromUrl(u);
    if (p && map[p]) el.setAttribute(attr, map[p]);
  });
}

export function progressOf(list) {
  const map = {};
  (list || []).forEach((p) => { map[p.lesson_id] = p; });
  return map;
}

export async function loadMyProgress() {
  const st = api.store.student;
  if (!st) return {};
  try { return progressOf(await api.myProgress(st.token)); } catch (e) { return {}; }
}

export function pct(done, total) {
  if (!total) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

export function lessonHref(id) { return 'lesson.html?id=' + encodeURIComponent(id); }
export function unitHref(id) { return 'unit.html?id=' + encodeURIComponent(id); }
export function sectionHref(id) { return 'section.html?id=' + encodeURIComponent(id); }

// تسجيل / دخول سريع من أي صفحة
export function requireStudent(back) {
  if (api.store.student) return true;
  location.href = 'account.html?back=' + encodeURIComponent(back || location.pathname + location.search);
  return false;
}

// ضغط الصور قبل الحفظ
export function fileToDataUrl(file, max = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}

// PWA
export function setupInstall() {
  let deferred = null;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const btns = () => $$('.install-btn');
  const hide = () => btns().forEach((b) => b.classList.remove('show'));
  const show = () => { if (!isStandalone()) btns().forEach((b) => b.classList.add('show')); };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; show(); });
  window.addEventListener('appinstalled', hide);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('.install-btn');
    if (!b) return;
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch (err) {}
      deferred = null;
      hide();
      return;
    }
    installHelp();
  });
  if ('serviceWorker' in navigator) {
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return; reloaded = true; location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((reg) => { reg.update().catch(() => {}); })
      .catch(() => {});
  }
  show();
}

function installHelp() {
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const inApp = /(FBAN|FBAV|Instagram|Line|WhatsApp|Twitter|Snapchat)/i.test(ua);
  const steps = ios
    ? ['افتح الموقع في سفاري (Safari)', 'اضغط زر المشاركة، المربع اللي فيه سهم طالع', 'اختار «إضافة إلى الشاشة الرئيسية»', 'اضغط «إضافة»']
    : android
      ? ['افتح الموقع في Chrome', 'اضغط التلات نقط اللي فوق على اليمين', 'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', 'اضغط «تثبيت»']
      : ['افتح الموقع في Chrome على الموبايل', 'من قائمة المتصفح اختار «تثبيت التطبيق»'];
  const note = inApp
    ? 'انت فاتح الموقع من جوه تطبيق تاني (واتساب أو انستجرام مثلاً). لازم تفتحه في المتصفح الأول: اضغط ⋯ فوق واختار «فتح في المتصفح».'
    : 'لو مفيش زرار تثبيت ظاهر في المتصفح، اتبع الخطوات دي:';
  const old = document.getElementById('installHelp');
  if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'installHelp';
  box.innerHTML = `
    <div class="ih-back"></div>
    <div class="ih-card" role="dialog" aria-modal="true">
      <h3 style="margin:0 0 8px">تثبيت التطبيق على الموبايل</h3>
      <p class="small muted" style="margin:0 0 14px">${esc(note)}</p>
      <ol class="ih-steps">${steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <button class="btn block" type="button" id="ihClose">تمام</button>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector('.ih-back').onclick = close;
  box.querySelector('#ihClose').onclick = close;
}
