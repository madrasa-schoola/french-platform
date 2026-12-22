import * as api from './api.js';
import { $, $$, esc, toast, fileToDataUrl, signMediaIn } from './app.js';

const app = $('#app');
const S = { tab: 'overview', settings: {}, sections: [], section: null, unit: null, lesson: null };

/* ================= gate ================= */
async function gate() {
  if (api.store.adminToken) {
    try {
      const ok = await api.admin.check();
      if (ok) return true;
    } catch (e) { /* fall through to login */ }
    api.store.adminToken = '';
  }
  return false;
}

function renderLogin(msg) {
  app.innerHTML = `
    <div style="min-height:100vh;display:grid;place-items:center;padding:20px">
      <div class="auth-card" style="max-width:420px;width:100%">
        <h2 style="margin-bottom:6px">لوحة التحكم</h2>
        <p class="muted small">ادخل بكلمة السر بس.</p>
        ${msg ? `<div class="msg err">${esc(msg)}</div>` : ''}
        <div class="field"><label>كلمة السر</label><input class="input" id="pw" type="password" autocomplete="current-password"></div>
        <button class="btn block" id="go">دخول</button>
        <p class="small muted center" style="margin-top:14px"><a href="index.html">← رجوع للموقع</a></p>
      </div>
    </div>`;
  const submit = async () => {
    const pw = $('#pw').value;
    if (!pw) return;
    $('#go').disabled = true;
    try {
      const r = await api.adminLogin(pw);
      if (!r.ok) { renderLogin('كلمة السر غلط'); return; }
      api.store.adminToken = r.token;
      start();
    } catch (e) { renderLogin('حصلت مشكلة، جرب تاني'); }
  };
  $('#go').onclick = submit;
  $('#pw').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
}

/* ================= shell ================= */
function shell() {
  app.innerHTML = `
    <div class="admin-shell">
      <aside class="admin-side">
        <div class="brand"><div class="mono" style="width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:#1d4ed8;color:#fff;font-weight:800">FR</div><span style="margin-inline-start:8px">لوحة التحكم</span></div>
        <nav id="nav">
          <button data-tab="overview" class="on">نظرة عامة</button>
          <button data-tab="settings">الإعدادات</button>
          <button data-tab="content">الأقسام والمحتوى</button>
          <button data-tab="students">الطلاب</button>
        </nav>
        <div style="margin-top:auto;padding-top:20px;display:grid;gap:8px">
          <a class="btn ghost sm" href="index.html" target="_blank">افتح الموقع ↗</a>
          <button class="btn danger sm" id="logout">خروج</button>
        </div>
      </aside>
      <main class="admin-main"><div id="view"></div></main>
    </div>`;
  $$('#nav button').forEach((b) => b.onclick = () => { S.tab = b.dataset.tab; S.section = S.unit = S.lesson = null; render(); });
  $('#logout').onclick = () => { api.store.adminToken = ''; renderLogin(); };
}

async function start() {
  shell();
  try { S.settings = await api.getSettings(); } catch (e) {}
  await render();
}

async function render() {
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  const v = $('#view');
  if (S.tab === 'overview') return renderOverview(v);
  if (S.tab === 'settings') return renderSettings(v);
  if (S.tab === 'content') return renderContent(v);
  if (S.tab === 'students') return renderStudents(v);
}

/* ================= overview ================= */
async function renderOverview(v) {
  v.innerHTML = `<div class="admin-top"><h2 style="margin:0">نظرة عامة</h2></div>
    <div class="grid3" id="counts" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="skeleton" style="height:110px"></div></div>
    <div class="admin-card" style="margin-top:18px">
      <h3>ابدأ من هنا</h3>
      <p class="muted small">كل حاجة في الموقع بتتعدل من التلات تابات اللي على الشمال: اسم الموقع والشعار والصورة من «الإعدادات»، والدروس والتمارين والامتحانات من «الأقسام والمحتوى».</p>
      <div class="row">
        <button class="btn sm" data-go="settings">الإعدادات</button>
        <button class="btn sm soft" data-go="content">الأقسام والمحتوى</button>
      </div>
    </div>`;
  $$('[data-go]').forEach((b) => b.onclick = () => { S.tab = b.dataset.go; render(); });
  try {
    const sections = await api.listSections();
    let units = 0, lessons = 0;
    for (const s of sections) { const us = await api.listUnits(s.id); units += us.length; for (const u of us) lessons += (await api.listLessons(u.id)).length; }
    const students = await api.admin.listStudents().catch(() => []);
    $('#counts').innerHTML = `
      ${stat(sections.length, 'قسم')}${stat(units, 'مستوى / وحدة')}${stat(lessons, 'درس')}${stat(students.length, 'طالب')}`;
  } catch (e) { $('#counts').innerHTML = ''; }
}
const stat = (n, l) => `<div class="admin-card" style="text-align:center;margin:0"><div style="font-size:2rem;font-weight:800;color:var(--primary)">${n}</div><div class="muted small">${l}</div></div>`;

/* ================= settings ================= */
async function renderSettings(v) {
  let s = S.settings;
  try { s = await api.getSettings(); S.settings = s; } catch (e) {}
  v.innerHTML = `
    <div class="admin-top"><h2 style="margin:0">الإعدادات</h2><button class="btn" id="save">حفظ</button></div>
    <div class="admin-card">
      <h3>هوية الموقع</h3>
      <div class="grid2">
        <div class="field"><label>اسم الموقع</label><input class="input" id="site_name" value="${esc(s.site_name || '')}"></div>
        <div class="field"><label>الشعار (جملة قصيرة)</label><input class="input" id="slogan" value="${esc(s.slogan || '')}"></div>
      </div>
      <div class="field"><label>نبذة عن المنصة</label><textarea class="input" id="about" rows="3">${esc(s.about || '')}</textarea></div>
      <div class="grid2">
        <div class="field"><label>رقم واتساب للتواصل (اختياري)</label><input class="input" id="contact_whatsapp" value="${esc(s.contact_whatsapp || '')}" placeholder="مثال 2010xxxxxxxx"></div>
        <div class="field"><label>نص الفوتر</label><input class="input" id="footer_text" value="${esc(s.footer_text || '')}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>اللون الأساسي</label><input class="input" id="color_primary" type="color" value="${esc(s.color_primary || '#1d4ed8')}" style="height:48px;padding:4px"></div>
        <div class="field"><label>اللون الثاني</label><input class="input" id="color_accent" type="color" value="${esc(s.color_accent || '#ef4444')}" style="height:48px;padding:4px"></div>
      </div>
    </div>
    <div class="admin-card">
      <h3>الصور</h3>
      <div class="grid2">
        <div class="img-pick">
          <label class="small" style="font-weight:700">صورة الغلاف (البورتريه)</label>
          ${s.cover_image ? `<img class="thumb" src="${esc(s.cover_image)}" id="coverPrev">` : `<div class="thumb" id="coverPrev" style="background:#eef2f7;display:grid;place-items:center;height:180px;color:#94a3b8">مفيش صورة</div>`}
          <input type="file" accept="image/*" id="coverFile" class="small">
          <button class="btn danger sm" id="coverClear" style="justify-self:start">امسح الصورة</button>
        </div>
        <div class="img-pick">
          <label class="small" style="font-weight:700">اللوجو</label>
          ${s.logo_image ? `<img class="thumb" src="${esc(s.logo_image)}" id="logoPrev" style="max-height:120px;object-fit:contain">` : `<div class="thumb" id="logoPrev" style="background:#eef2f7;display:grid;place-items:center;height:120px;color:#94a3b8">مفيش لوجو</div>`}
          <input type="file" accept="image/*" id="logoFile" class="small">
          <button class="btn danger sm" id="logoClear" style="justify-self:start">امسح اللوجو</button>
        </div>
      </div>
      <p class="small muted" style="margin-top:10px">الصور بتتصغّر أوتوماتيك قبل الحفظ، فمش هتقل الموقع.</p>
    </div>
    <div class="admin-card">
      <h3>أيقونة التطبيق</h3>
      <p class="small muted" style="margin-top:0">دي الأيقونة اللي بتظهر على شاشة الموبايل بعد ما الموقع يتثبّت كتطبيق. ارفع صورة مربعة (أي مقاس)، وإحنا نظبط المقاسات المطلوبة.</p>
      <div class="row" style="align-items:flex-start;gap:18px">
        <img id="appIconPrev" src="${esc(s.icon_url || 'icons/icon-512.png')}" alt="" style="width:96px;height:96px;border-radius:22px;object-fit:cover;background:#eef2f7">
        <div class="img-pick" style="flex:1;min-width:220px">
          <input type="file" accept="image/*" id="iconFile" class="small">
          <div class="up-bar" id="iconBar"><i></i></div>
          <p class="small muted" id="iconNote">${s.icon_url ? 'الأيقونة الحالية مرفوعة من عندك.' : 'لسه الأيقونة الافتراضية.'}</p>
        </div>
      </div>
    </div>
    <div class="admin-card">
      <h3>كلمة سر اللوحة</h3>
      <div class="row"><input class="input" id="newPw" type="password" placeholder="كلمة سر جديدة (٦ حروف على الأقل)" style="max-width:320px">
      <button class="btn soft sm" id="changePw">تغيير</button></div>
    </div>`;

  let cover = s.cover_image || '', logo = s.logo_image || '';
  let coverTouched = false, logoTouched = false;
  $('#coverFile').onchange = async (e) => { if (e.target.files[0]) { cover = await fileToDataUrl(e.target.files[0], 1000, .85); coverTouched = true; $('#coverPrev').outerHTML = `<img class="thumb" id="coverPrev" src="${cover}">`; } };
  $('#logoFile').onchange = async (e) => { if (e.target.files[0]) { logo = await fileToDataUrl(e.target.files[0], 400, .9); logoTouched = true; $('#logoPrev').outerHTML = `<img class="thumb" id="logoPrev" src="${logo}" style="max-height:120px;object-fit:contain">`; } };
  $('#coverClear').onclick = () => { cover = ''; coverTouched = true; $('#coverPrev').outerHTML = `<div class="thumb" id="coverPrev" style="background:#eef2f7;display:grid;place-items:center;height:180px;color:#94a3b8">مفيش صورة</div>`; };
  $('#logoClear').onclick = () => { logo = ''; logoTouched = true; $('#logoPrev').outerHTML = `<div class="thumb" id="logoPrev" style="background:#eef2f7;display:grid;place-items:center;height:120px;color:#94a3b8">مفيش لوجو</div>`; };

  $('#save').onclick = async () => {
    $('#save').disabled = true;
    const patch = {
      site_name: $('#site_name').value.trim() || 'منصة الفرنساوي',
      slogan: $('#slogan').value.trim(),
      about: $('#about').value.trim(),
      contact_whatsapp: $('#contact_whatsapp').value.trim(),
      footer_text: $('#footer_text').value.trim(),
      color_primary: $('#color_primary').value,
      color_accent: $('#color_accent').value,
      updated_at: new Date().toISOString()
    };
    if (coverTouched) patch.cover_image = cover || null;
    if (logoTouched) patch.logo_image = logo || null;
    try { await api.admin.updateSettings(patch); S.settings = Object.assign({}, S.settings, patch); toast('اتحفظ ✓', 'ok'); }
    catch (e) { toast('مشكلة في الحفظ', 'err'); }
    $('#save').disabled = false;
  };

  const iconInput = $('#iconFile');
  if (iconInput) iconInput.onchange = async () => {
    const file = iconInput.files[0];
    if (!file) return;
    const bar = $('#iconBar'), fill = bar.querySelector('i');
    bar.style.display = 'block'; fill.style.width = '10%';
    $('#iconNote').textContent = 'بيجهّز المقاسات...';
    try {
      const img = await loadImage(file);
      const sizes = [{ p: 'icons/icon-192.png', s: 192, pad: 0 }, { p: 'icons/icon-512.png', s: 512, pad: 0 },
                     { p: 'icons/apple-touch-icon.png', s: 180, pad: 0 }, { p: 'icons/maskable-512.png', s: 512, pad: 0.22 }];
      for (let i = 0; i < sizes.length; i++) {
        const blob = await renderIcon(img, sizes[i].s, sizes[i].pad);
        await api.putIcon(blob, sizes[i].p);
        fill.style.width = Math.round(((i + 1) / sizes.length) * 100) + '%';
      }
      const base = 'https://xwpsvnywywniivggnu.supabase.co/storage/v1/object/public/french-public/icons/icon-512.png';
      await api.admin.updateSettings({ icon_url: base + '?v=' + Date.now(), updated_at: new Date().toISOString() });
      $('#appIconPrev').src = base + '?v=' + Date.now();
      $('#iconNote').textContent = 'الأيقونة اتغيرت ✓ — على الموبايل، شيل التطبيق وثبّته تاني عشان الأيقونة الجديدة تظهر.';
      toast('أيقونة التطبيق اتغيرت ✓', 'ok');
    } catch (e) {
      $('#iconNote').textContent = 'مشكلة في رفع الأيقونة — جرب صورة تانية.';
      toast('الرفع فشل', 'err');
    }
  };

  $('#changePw').onclick = async () => {
    const pw = $('#newPw').value;
    if (pw.length < 6) { toast('٦ حروف على الأقل'); return; }
    try {
      const r = await api.adminChangePassword(api.store.adminToken, pw);
      if (r.ok) { api.store.adminToken = r.token; $('#newPw').value = ''; toast('كلمة السر اتغيرت ✓', 'ok'); }
      else toast('مشكلة', 'err');
    } catch (e) { toast('مشكلة', 'err'); }
  };
}

/* ================= content browser ================= */
async function renderContent(v) {
  const crumbs = [`<a href="#" data-crumb="root">الأقسام</a>`];
  if (S.section) crumbs.push(`<a href="#" data-crumb="section">${esc(S.section.title)}</a>`);
  if (S.unit) crumbs.push(`<a href="#" data-crumb="unit">${esc(S.unit.title)}</a>`);
  if (S.lesson) crumbs.push(`<span>${esc(S.lesson.title)}</span>`);

  v.innerHTML = `
    <div class="admin-top">
      <div><div class="crumbs" style="margin:0 0 6px">${crumbs.join(' <span>/</span> ')}</div>
      <h2 style="margin:0">${S.lesson ? 'محتوى الدرس' : S.unit ? 'دروس المستوى' : S.section ? 'مستويات القسم' : 'الأقسام'}</h2></div>
      <button class="btn" id="addBtn">+ إضافة</button>
    </div>
    <div id="list"></div>`;

  $$('[data-crumb]').forEach((a) => a.onclick = (e) => {
    e.preventDefault();
    if (a.dataset.crumb === 'root') { S.section = S.unit = S.lesson = null; }
    if (a.dataset.crumb === 'section') { S.unit = S.lesson = null; }
    if (a.dataset.crumb === 'unit') { S.lesson = null; }
    renderContent(v);
  });

  const list = $('#list');
  list.innerHTML = '<div class="skeleton" style="height:160px"></div>';

  if (!S.section) {
    const sections = await api.listSections();
    S.sections = sections;
    list.innerHTML = sections.length ? sections.map((s) => row(
      `<span class="ico" style="font-size:1.3rem">${esc(s.icon || '📚')}</span>`,
      `${esc(s.title)} <span class="chip">${s.kind === 'curriculum' ? 'منهج' : 'مسار'}</span> ${s.published === false ? '<span class="chip warn">مخفي</span>' : ''}`,
      esc(s.subtitle || ''), 'section', s.id, true
    )).join('') : emptyBox('مفيش أقسام — اضغط «إضافة»');
    $('#addBtn').onclick = () => editSection(null);
    bindRows('section', sections);
  } else if (!S.unit) {
    const units = await api.listUnits(S.section.id);
    list.innerHTML = units.length ? units.map((u) => row('📂', `${esc(u.title)} ${u.published === false ? '<span class="chip warn">مخفي</span>' : ''}`, esc(u.subtitle || ''), 'unit', u.id, true)).join('') : emptyBox('مفيش مستويات — اضغط «إضافة»');
    $('#addBtn').onclick = () => editUnit(null);
    bindRows('unit', units);
  } else if (!S.lesson) {
    const lessons = await api.listLessons(S.unit.id);
    list.innerHTML = lessons.length ? lessons.map((l) => row('📝', `${esc(l.title)} ${l.published === false ? '<span class="chip warn">مخفي</span>' : ''}`, l.content && l.content.trim() ? 'فيه شرح' : 'لسه فاضي', 'lesson', l.id, true)).join('') : emptyBox('مفيش دروس — اضغط «إضافة»');
    $('#addBtn').onclick = () => editLesson(null);
    bindRows('lesson', lessons);
  } else {
    await renderLessonDetail(list);
  }
}

const row = (icon, title, sub, kind, id, drill) => `
  <div class="tree-item" data-kind="${kind}" data-id="${id}">
    <span>${icon}</span>
    <div><div class="t">${title}</div><div class="small muted">${sub}</div></div>
    <div class="acts">
      ${drill ? `<button class="icon-btn" data-act="open" title="افتح">↗</button>` : ''}
      <button class="icon-btn" data-act="edit" title="تعديل">✏️</button>
      <button class="icon-btn del" data-act="del" title="حذف">🗑</button>
    </div>
  </div>`;
const emptyBox = (t) => `<div class="empty"><div class="big">📂</div><p>${t}</p></div>`;

function bindRows(kind, items) {
  $$('.tree-item').forEach((el) => {
    const id = el.dataset.id;
    const item = items.find((x) => x.id === id);
    el.querySelector('[data-act="open"]')?.addEventListener('click', () => {
      if (kind === 'section') { S.section = item; S.unit = S.lesson = null; }
      if (kind === 'unit') { S.unit = item; S.lesson = null; }
      if (kind === 'lesson') { S.lesson = item; }
      render();
    });
    el.querySelector('[data-act="edit"]').addEventListener('click', () => {
      if (kind === 'section') editSection(item);
      if (kind === 'unit') editUnit(item);
      if (kind === 'lesson') editLesson(item);
    });
    el.querySelector('[data-act="del"]').addEventListener('click', async () => {
      if (!confirm('متأكد تحذف «' + (item.title || '') + '»؟ ده هيمسح كل اللي تحته كمان.')) return;
      try {
        if (kind === 'section') await api.admin.deleteSection(id);
        if (kind === 'unit') await api.admin.deleteUnit(id);
        if (kind === 'lesson') await api.admin.deleteLesson(id);
        toast('اتحذف', 'ok'); render();
      } catch (e) { toast('مشكلة في الحذف', 'err'); }
    });
  });
}

async function renderLessonDetail(list) {
  const [exs, exam] = await Promise.all([api.listExercises(S.lesson.id).catch(() => []), api.getExam(S.lesson.id).catch(() => null)]);
  const qs = exam ? await api.listExamQuestions(exam.id).catch(() => []) : [];
  list.innerHTML = `
    <div class="admin-card">
      <div class="row between"><h3 style="margin:0">التمارين (${exs.length})</h3><button class="btn sm" id="addEx">+ تمرين</button></div>
      <div id="exList" style="margin-top:14px">${exs.length ? exs.map((q) => row('✏️', esc(q.question), q.type === 'mcq' ? 'اختيار من متعدد' : q.type === 'tf' ? 'صح / غلط' : 'إجابة قصيرة', 'exercise', q.id, false)).join('') : '<p class="small muted">مفيش تمارين لسه.</p>'}</div>
    </div>
    <div class="admin-card">
      <div class="row between"><h3 style="margin:0">الامتحان</h3>${exam ? `<button class="btn sm" id="editExam">تعديل بيانات الامتحان</button>` : `<button class="btn sm" id="newExam">+ أضف امتحان</button>`}</div>
      ${exam ? `<p class="small muted">${esc(exam.title)} · النجاح ${exam.pass_percent}% · ${qs.length} سؤال</p>
        <div id="qList">${qs.length ? qs.map((q, i) => row('❓', `سؤال ${i + 1}: ${esc(q.question)}`, `${q.points} درجة`, 'question', q.id, false)).join('') : '<p class="small muted">مفيش أسئلة لسه.</p>'}</div>
        <button class="btn sm soft" id="addQ" style="margin-top:10px">+ سؤال</button>` : '<p class="small muted">أضف امتحان للدرس ده.</p>'}
    </div>`;

  $('#addEx').onclick = () => editExercise(null);
  $$('#exList .tree-item').forEach((el) => {
    const q = exs.find((x) => x.id === el.dataset.id);
    el.querySelector('[data-act="edit"]').onclick = () => editExercise(q);
    el.querySelector('[data-act="del"]').onclick = async () => {
      if (!confirm('تحذف التمرين؟')) return;
      await api.admin.deleteExercise(q.id); toast('اتحذف', 'ok'); render();
    };
  });
  if (exam) {
    $('#editExam').onclick = () => editExam(exam);
    $('#addQ').onclick = () => editQuestion(null, exam);
    $$('#qList .tree-item').forEach((el) => {
      const q = qs.find((x) => x.id === el.dataset.id);
      el.querySelector('[data-act="edit"]').onclick = () => editQuestion(q, exam);
      el.querySelector('[data-act="del"]').onclick = async () => {
        if (!confirm('تحذف السؤال؟')) return;
        await api.admin.deleteQuestion(q.id); toast('اتحذف', 'ok'); render();
      };
    });
  } else {
    $('#newExam').onclick = () => editExam(null);
  }
}

/* ================= modal + forms ================= */
const openModal = (html) => { $('#modal').innerHTML = html; $('#modalBack').classList.add('show'); };
const closeModal = () => $('#modalBack').classList.remove('show');
$('#modalBack').addEventListener('click', (e) => { if (e.target.id === 'modalBack') closeModal(); });

const rte = (id, value) => `
  <div class="rte">
    <div class="rte-tools">
      <button type="button" data-cmd="bold"><b>B</b></button>
      <button type="button" data-cmd="italic"><i>I</i></button>
      <button type="button" data-cmd="underline"><u>U</u></button>
      <button type="button" data-cmd="insertUnorderedList">•</button>
      <button type="button" data-cmd="insertOrderedList">1.</button>
      <button type="button" data-cmd="formatBlock" data-val="h3">H</button>
      <button type="button" data-cmd="formatBlock" data-val="p">¶</button>
      <button type="button" data-img="1" title="صورة">🖼</button>
    </div>
    <div class="rte-body" id="${id}" contenteditable="true">${value || ''}</div>
  </div>`;

function bindRte(root) {
  root.querySelectorAll('.rte-tools button').forEach((b) => b.onclick = async () => {
    const ed = root.querySelector('.rte-body');
    if (b.dataset.img) {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async () => {
        if (!inp.files[0]) return;
        try {
          toast('بيرفع الصورة...');
          const url = await api.uploadMedia(inp.files[0], 'images');
          ed.focus();
          document.execCommand('insertHTML', false, `<img src="${url}" style="max-width:100%;border-radius:12px">`);
          toast('الصورة اتضافت ✓', 'ok');
        } catch (e) { toast('الرفع فشل', 'err'); }
      };
      inp.click();
      return;
    }
    document.execCommand(b.dataset.cmd, false, b.dataset.val || null);
    ed.focus();
  });
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { resolve(img); setTimeout(() => URL.revokeObjectURL(url), 2000); };
    img.onerror = reject;
    img.src = url;
  });
}

function renderIcon(img, size, padRatio) {
  return new Promise((resolve) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    if (padRatio > 0) {
      // لون الخلفية من الكورنر، والصورة في النص بمساحة آمنة
      const s0 = document.createElement('canvas');
      s0.width = 8; s0.height = 8;
      s0.getContext('2d').drawImage(img, 0, 0, 8, 8);
      const d = s0.getContext('2d').getImageData(1, 1, 1, 1).data;
      ctx.fillStyle = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
      ctx.fillRect(0, 0, size, size);
      const inner = size * (1 - padRatio * 2);
      ctx.drawImage(img, size * padRatio, size * padRatio, inner, inner);
    } else {
      // قص مربع من النص (cover)
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    }
    c.toBlob((b) => resolve(b), 'image/png');
  });
}

function editSection(item) {
  const it = item || { title: '', subtitle: '', icon: '📚', kind: 'track', sort: 0, published: true };
  openModal(`
    <h3>${item ? 'تعديل قسم' : 'قسم جديد'}</h3>
    <div class="field"><label>الاسم</label><input class="input" id="f_title" value="${esc(it.title)}" placeholder="مثال: الفرنساوي للأطفال"></div>
    <div class="field"><label>وصف قصير</label><input class="input" id="f_sub" value="${esc(it.subtitle || '')}" placeholder="مثال: من ٦ لـ ١٢ سنة"></div>
    <div class="grid2">
      <div class="field"><label>أيقونة (إيموجي)</label><input class="input" id="f_icon" value="${esc(it.icon || '')}" maxlength="4"></div>
      <div class="field"><label>النوع</label><select class="input" id="f_kind">
        <option value="track" ${it.kind === 'track' ? 'selected' : ''}>مسار</option>
        <option value="curriculum" ${it.kind === 'curriculum' ? 'selected' : ''}>منهج (زي الكليبادو)</option>
      </select></div>
    </div>
    <div class="grid2">
      <div class="field"><label>الترتيب</label><input class="input" id="f_sort" type="number" value="${it.sort || 0}"></div>
      <div class="field"><label>ظاهر للطلاب؟</label><select class="input" id="f_pub"><option value="1" ${it.published !== false ? 'selected' : ''}>ظاهر</option><option value="0" ${it.published === false ? 'selected' : ''}>مخفي</option></select></div>
    </div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const row = {
      title: $('#f_title').value.trim(), subtitle: $('#f_sub').value.trim(), icon: $('#f_icon').value.trim() || '📚',
      kind: $('#f_kind').value, sort: +$('#f_sort').value || 0, published: $('#f_pub').value === '1'
    };
    if (!row.title) { toast('اكتب الاسم'); return; }
    try {
      if (item) await api.admin.updateSection(item.id, row); else await api.admin.insertSection(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

function editUnit(item) {
  const it = item || { title: '', subtitle: '', content: '', sort: 0, published: true };
  openModal(`
    <h3>${item ? 'تعديل مستوى / وحدة' : 'مستوى / وحدة جديدة'}</h3>
    <div class="field"><label>الاسم</label><input class="input" id="f_title" value="${esc(it.title)}" placeholder="مثال: المستوى الأول"></div>
    <div class="field"><label>وصف قصير</label><input class="input" id="f_sub" value="${esc(it.subtitle || '')}"></div>
    <div class="field"><label>شرح تمهيدي (اختياري)</label>${rte('f_content', it.content || '')}</div>
    <div class="grid2">
      <div class="field"><label>الترتيب</label><input class="input" id="f_sort" type="number" value="${it.sort || 0}"></div>
      <div class="field"><label>ظاهر؟</label><select class="input" id="f_pub"><option value="1" ${it.published !== false ? 'selected' : ''}>ظاهر</option><option value="0" ${it.published === false ? 'selected' : ''}>مخفي</option></select></div>
    </div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  bindRte($('#modal'));
  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const row = {
      section_id: S.section.id, title: $('#f_title').value.trim(), subtitle: $('#f_sub').value.trim(),
      content: $('#f_content').innerHTML, sort: +$('#f_sort').value || 0, published: $('#f_pub').value === '1'
    };
    if (!row.title) { toast('اكتب الاسم'); return; }
    try {
      if (item) await api.admin.updateUnit(item.id, row); else await api.admin.insertUnit(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

function editLesson(item) {
  const it = item || { title: '', content: '', sort: 0, published: true, video_type: 'none', video_url: '', video_upload_url: '' };
  let vtype = it.video_type || (it.video_url ? 'youtube' : (it.video_upload_url ? 'upload' : 'none'));
  let ytUrl = it.video_url || '';
  let upUrl = it.video_upload_url || '';

  openModal(`
    <h3>${item ? 'تعديل درس' : 'درس جديد'}</h3>
    <div class="field"><label>عنوان الدرس</label><input class="input" id="f_title" value="${esc(it.title)}"></div>
    <div class="field"><label>الشرح</label>${rte('f_content', it.content || '')}</div>
    <div class="field"><label>فيديو الدرس</label>
      <div class="vid-tabs" id="vtabs">
        <button type="button" data-vt="none">بدون فيديو</button>
        <button type="button" data-vt="youtube">لينك يوتيوب</button>
        <button type="button" data-vt="upload">رفع فيديو من الجهاز</button>
      </div>
      <div id="vtBody"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>الترتيب</label><input class="input" id="f_sort" type="number" value="${it.sort || 0}"></div>
      <div class="field"><label>ظاهر؟</label><select class="input" id="f_pub"><option value="1" ${it.published !== false ? 'selected' : ''}>ظاهر</option><option value="0" ${it.published === false ? 'selected' : ''}>مخفي</option></select></div>
    </div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  bindRte($('#modal'));

  const body = () => {
    const el = $('#vtBody');
    if (vtype === 'none') el.innerHTML = '<p class="small muted">الدرس من غير فيديو — شرح مكتوب بس.</p>';
    if (vtype === 'youtube') el.innerHTML = `
      <input class="input" id="ytIn" placeholder="https://www.youtube.com/watch?v=..." value="${esc(ytUrl)}">
      <p class="small muted" style="margin-top:6px">حط الفيديو Unlisted على يوتيوب، والصق اللينك هنا.</p>`;
    if (vtype === 'upload') el.innerHTML = `
      <input type="file" accept="video/*" id="vidFile" class="small">
      <div class="up-bar" id="upBar"><i></i></div>
      <p class="small muted" style="margin-top:6px">الفيديو بيتخزن على مساحة الموقع — أقصى حجم ٤٥ ميجا، وسيبه يرفع لحد ما الشريط يخلص. الفيديوهات الكبيرة ارفعها يوتيوب (Unlisted) وحط اللينك.</p>
      ${upUrl ? `<p class="small" style="color:#15803d;font-weight:700;margin-top:8px">الفيديو اترفع ✓</p><video src="${esc(upUrl)}" controls style="width:100%;border-radius:12px;margin-top:10px"></video>` : '<p class="small" style="color:#b45309;font-weight:700;margin-top:8px">لسه مفيش فيديو مرفوع — اختار ملف واستنى الشريط يخلص قبل ما تحفظ.</p>'}`;
    $$('#vtabs button').forEach((b) => b.classList.toggle('on', b.dataset.vt === vtype));
    signMediaIn(el).catch(() => {});
    const yt = $('#ytIn');
    if (yt) yt.oninput = () => { ytUrl = yt.value.trim(); };
    const f = $('#vidFile');
    if (f) f.onchange = async () => {
      const file = f.files[0];
      if (!file) return;
      const bar = $('#upBar'); bar.style.display = 'block';
      const fill = bar.querySelector('i');
      const mb = Math.round(file.size / 1048576);
      if (file.size > 45 * 1048576) {
        toast('الفيديو ' + mb + ' ميجا — أكبر من المساحة المتاحة للرفع (٤٥ ميجا). ارفعه على يوتيوب كـ Unlisted وحط اللينك.');
        return;
      }
      fill.style.width = '2%';
      toast('بيرفع الفيديو... سيب الصفحة مفتوحة');
      const okBtn = $('#ok'); if (okBtn) okBtn.disabled = true;
      try {
        try {
          upUrl = await api.uploadVideoResumable(file, (p) => { fill.style.width = Math.max(2, p) + '%'; });
        } catch (e1) {
          toast('بنعيد الرفع بطريقة تانية...');
          upUrl = await api.uploadMedia(file, 'videos', (p) => { fill.style.width = Math.max(2, p) + '%'; });
        }
        fill.style.width = '100%';
        toast('الفيديو اترفع ✓', 'ok');
        body();
      } catch (e) {
        fill.style.width = '0'; bar.style.display = 'none';
        toast('الرفع فشل — جرب ملف أصغر أو لينك يوتيوب', 'err');
      } finally {
        const b2 = $('#ok'); if (b2) b2.disabled = false;
      }
    };
  };
  $$('#vtabs button').forEach((b) => b.onclick = () => { vtype = b.dataset.vt; body(); });
  body();

  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const row = {
      unit_id: S.unit.id, title: $('#f_title').value.trim(), content: $('#f_content').innerHTML,
      video_type: vtype,
      video_url: vtype === 'youtube' ? (($('#ytIn') || {}).value || ytUrl || '').trim() : '',
      video_upload_url: vtype === 'upload' ? upUrl : '',
      sort: +$('#f_sort').value || 0, published: $('#f_pub').value === '1'
    };
    if (!row.title) { toast('اكتب عنوان الدرس'); return; }
    if (row.video_type === 'youtube' && !row.video_url) { toast('حط لينك يوتيوب، أو اختار «بدون فيديو»'); return; }
    if (row.video_type === 'upload' && !row.video_upload_url) { toast('الفيديو لسه مرفوعش — استنى شريط الرفع يخلص، أو اختار لينك يوتيوب'); return; }
    try {
      if (item) await api.admin.updateLesson(item.id, row); else await api.admin.insertLesson(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

function optionsEditor(type, options, answer) {
  if (type === 'tf') {
    return `<div class="grid2">
      <div class="field"><label>الإجابة الصح</label><select class="input" id="f_answer">
        <option value="صح" ${answer === 'صح' ? 'selected' : ''}>صح</option>
        <option value="غلط" ${answer === 'غلط' ? 'selected' : ''}>غلط</option></select></div></div>`;
  }
  if (type === 'short') {
    return `<div class="field"><label>الإجابة الصح</label><input class="input" id="f_answer" value="${esc(answer || '')}"></div>`;
  }
  return `<div class="field"><label>الاختيارات (كل اختيار في سطر)</label><textarea class="input" id="f_options" rows="4">${esc((options || []).join('\n'))}</textarea></div>
    <div class="field"><label>الإجابة الصح (اكتبها زي ما هي في الاختيارات)</label><input class="input" id="f_answer" value="${esc(answer || '')}"></div>`;
}

function bindQuestionImage(initial) {
  let url = initial || '';
  const prev = $('#qImgPrev');
  const show = () => {
    if (!prev) return;
    prev.innerHTML = url
      ? `<img src="${esc(url)}" style="max-width:100%;max-height:180px;border-radius:12px"><div><button type="button" class="btn danger sm" id="qImgClear" style="margin-top:6px">امسح الصورة</button></div>`
      : '<p class="small muted" style="margin:0">مفيش صورة على السؤال ده.</p>';
    signMediaIn(prev).catch(() => {});
    const clr = $('#qImgClear');
    if (clr) clr.onclick = () => { url = ''; show(); };
  };
  show();
  const inp = $('#qImg');
  if (inp) inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    const bar = $('#qImgBar'), fill = bar.querySelector('i');
    bar.style.display = 'block'; fill.style.width = '15%';
    try {
      url = await api.uploadMedia(f, 'images', (p) => { fill.style.width = Math.max(15, p) + '%'; });
      fill.style.width = '100%';
      toast('الصورة اترفعت ✓', 'ok');
      show();
    } catch (e) {
      bar.style.display = 'none';
      toast('رفع الصورة فشل — جرب صورة أصغر', 'err');
    }
  };
  return { get: () => url };
}

function bindTypeSwitch(onChange) {
  const sel = $('#f_type');
  if (!sel) return;
  sel.onchange = () => { $('#optsBox').innerHTML = optionsEditor(sel.value, [], ''); onChange && onChange(); };
}

function editExercise(item) {
  const it = item || { type: 'mcq', question: '', options: [], answer: '', hint: '', sort: 0 };
  const ans = typeof it.answer === 'string' ? it.answer : (it.answer && it.answer.value) || '';
  openModal(`
    <h3>${item ? 'تعديل تمرين' : 'تمرين جديد'}</h3>
    <div class="field"><label>نوع السؤال</label><select class="input" id="f_type">
      <option value="mcq" ${it.type === 'mcq' ? 'selected' : ''}>اختيار من متعدد</option>
      <option value="tf" ${it.type === 'tf' ? 'selected' : ''}>صح / غلط</option>
      <option value="short" ${it.type === 'short' ? 'selected' : ''}>إجابة قصيرة</option>
    </select></div>
    <div class="field"><label>السؤال</label><textarea class="input" id="f_q" rows="2">${esc(it.question)}</textarea></div>
    <div class="field"><label>صورة السؤال (اختياري)</label>
      <input type="file" accept="image/*" id="qImg" class="small">
      <div class="up-bar" id="qImgBar"><i></i></div>
      <div id="qImgPrev" style="margin-top:8px"></div>
    </div>
    <div id="optsBox">${optionsEditor(it.type, it.options, ans)}</div>
    <div class="field"><label>تلميح (اختياري)</label><input class="input" id="f_hint" value="${esc(it.hint || '')}"></div>
    <div class="field"><label>الترتيب</label><input class="input" id="f_sort" type="number" value="${it.sort || 0}"></div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  bindTypeSwitch();
  const imgPicker = bindQuestionImage(it.image_url);
  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const type = $('#f_type').value;
    const opts = type === 'mcq' ? $('#f_options').value.split('\n').map((x) => x.trim()).filter(Boolean)
      : type === 'tf' ? ['صح', 'غلط'] : [];
    const answer = $('#f_answer').value.trim();
    const q = $('#f_q').value.trim();
    if (!q || !answer) { toast('اكتب السؤال والإجابة'); return; }
    if (type === 'mcq' && opts.length < 2) { toast('محتاج اختيارين على الأقل'); return; }
    const row = { lesson_id: S.lesson.id, type, question: q, options: opts, answer, image_url: imgPicker.get() || null, hint: $('#f_hint').value.trim(), sort: +$('#f_sort').value || 0 };
    try {
      if (item) await api.admin.updateExercise(item.id, row); else await api.admin.insertExercise(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

function editExam(item) {
  const it = item || { title: 'امتحان الدرس', pass_percent: 60 };
  openModal(`
    <h3>${item ? 'تعديل الامتحان' : 'امتحان جديد'}</h3>
    <div class="field"><label>اسم الامتحان</label><input class="input" id="f_title" value="${esc(it.title)}"></div>
    <div class="field"><label>نسبة النجاح %</label><input class="input" id="f_pass" type="number" min="0" max="100" value="${it.pass_percent}"></div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const row = { lesson_id: S.lesson.id, title: $('#f_title').value.trim() || 'امتحان الدرس', pass_percent: +$('#f_pass').value || 60 };
    try {
      if (item) await api.admin.updateExam(item.id, row); else await api.admin.insertExam(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

function editQuestion(item, exam) {
  const it = item || { type: 'mcq', question: '', options: [], answer: '', points: 1, sort: 0 };
  const ans = typeof it.answer === 'string' ? it.answer : (it.answer && it.answer.value) || '';
  openModal(`
    <h3>${item ? 'تعديل سؤال' : 'سؤال جديد'}</h3>
    <div class="field"><label>نوع السؤال</label><select class="input" id="f_type">
      <option value="mcq" ${it.type === 'mcq' ? 'selected' : ''}>اختيار من متعدد</option>
      <option value="tf" ${it.type === 'tf' ? 'selected' : ''}>صح / غلط</option>
      <option value="short" ${it.type === 'short' ? 'selected' : ''}>إجابة قصيرة</option>
    </select></div>
    <div class="field"><label>السؤال</label><textarea class="input" id="f_q" rows="2">${esc(it.question)}</textarea></div>
    <div class="field"><label>صورة السؤال (اختياري)</label>
      <input type="file" accept="image/*" id="qImg" class="small">
      <div class="up-bar" id="qImgBar"><i></i></div>
      <div id="qImgPrev" style="margin-top:8px"></div>
    </div>
    <div id="optsBox">${optionsEditor(it.type, it.options, ans)}</div>
    <div class="grid2">
      <div class="field"><label>الدرجة</label><input class="input" id="f_points" type="number" min="1" value="${it.points || 1}"></div>
      <div class="field"><label>الترتيب</label><input class="input" id="f_sort" type="number" value="${it.sort || 0}"></div>
    </div>
    <div class="modal-actions"><button class="btn" id="ok">حفظ</button><button class="btn ghost" id="cancel">إلغاء</button></div>`);
  bindTypeSwitch();
  const imgPicker = bindQuestionImage(it.image_url);
  $('#cancel').onclick = closeModal;
  $('#ok').onclick = async () => {
    const type = $('#f_type').value;
    const opts = type === 'mcq' ? $('#f_options').value.split('\n').map((x) => x.trim()).filter(Boolean)
      : type === 'tf' ? ['صح', 'غلط'] : [];
    const answer = $('#f_answer').value.trim();
    const q = $('#f_q').value.trim();
    if (!q || !answer) { toast('اكتب السؤال والإجابة'); return; }
    const row = { exam_id: exam.id, type, question: q, options: opts, answer, image_url: imgPicker.get() || null, points: +$('#f_points').value || 1, sort: +$('#f_sort').value || 0 };
    try {
      if (item) await api.admin.updateQuestion(item.id, row); else await api.admin.insertQuestion(row);
      closeModal(); toast('اتحفظ ✓', 'ok'); render();
    } catch (e) { toast('مشكلة في الحفظ', 'err'); }
  };
}

/* ================= students ================= */
const fmtDate = (d) => d ? new Date(d).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);

async function renderStudents(v) {
  v.innerHTML = `
    <div class="admin-top"><h2 style="margin:0">الطلاب والنتائج</h2><button class="btn sm ghost" id="reload">تحديث</button></div>
    <div id="sStats" style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="skeleton" style="height:96px"></div></div>
    <div id="sList" style="margin-top:18px"><div class="skeleton" style="height:180px"></div></div>`;
  $('#reload').onclick = () => renderStudents(v);

  try {
    const [students, attempts, progress, lessons] = await Promise.all([
      api.admin.listStudents(), api.admin.listAttempts(), api.admin.listProgress(), api.admin.countLessons()
    ]);
    const totalLessons = (lessons || []).length;
    const byStudent = {};
    students.forEach((st) => { byStudent[st.id] = { st, attempts: [], completed: 0 }; });
    (progress || []).forEach((p) => { if (p.completed && byStudent[p.student_id]) byStudent[p.student_id].completed++; });
    (attempts || []).forEach((a) => { if (byStudent[a.student_id]) byStudent[a.student_id].attempts.push(a); });

    const pcts = (attempts || []).filter((a) => Number(a.total) > 0).map((a) => (Number(a.score) / Number(a.total)) * 100);
    const avg = pcts.length ? Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length) : null;
    const lastActive = students.reduce((m, st) => (!m || (st.last_seen && st.last_seen > m) ? st.last_seen : m), null);

    $('#sStats').innerHTML = `
      <div class="admin-card" style="text-align:center;margin:0"><div style="font-size:1.9rem;font-weight:800;color:var(--primary)">${students.length}</div><div class="muted small">طالب</div></div>
      <div class="admin-card" style="text-align:center;margin:0"><div style="font-size:1.9rem;font-weight:800;color:${avg === null ? '#94a3b8' : 'var(--primary)'}">${avg === null ? '—' : avg + '%'}</div><div class="muted small">متوسط درجات الامتحانات</div></div>
      <div class="admin-card" style="text-align:center;margin:0"><div style="font-size:1.05rem;font-weight:800;color:var(--primary)">${lastActive ? fmtDate(lastActive) : '—'}</div><div class="muted small">آخر نشاط</div></div>`;

    if (!students.length) {
      $('#sList').innerHTML = `<div class="admin-card empty"><div class="big">👥</div><p>لسه مفيش طلاب مسجلين.<br><span class="small">أول ما حد يعمل حساب من صفحة «حسابي» هيظهر هنا بنتيجته.</span></p></div>`;
      return;
    }

    $('#sList').innerHTML = students.map((st) => {
      const d = byStudent[st.id];
      const stPcts = d.attempts.filter((a) => Number(a.total) > 0).map((a) => (Number(a.score) / Number(a.total)) * 100);
      const stAvg = stPcts.length ? Math.round(stPcts.reduce((s, p) => s + p, 0) / stPcts.length) : null;
      return `<div class="admin-card" style="margin-bottom:14px">
        <div class="row between" style="align-items:flex-start">
          <div>
            <div style="font-weight:800;font-size:1.05rem">${esc(st.name)}</div>
            <div class="small muted">آخر دخول: ${fmtDate(st.last_seen)}</div>
          </div>
          <div style="text-align:center">
            <div style="font-weight:800;font-size:1.2rem;color:${stAvg === null ? '#94a3b8' : 'var(--primary)'}">${stAvg === null ? '—' : stAvg + '%'}</div>
            <div class="small muted">المتوسط</div>
          </div>
        </div>
        <div class="row" style="margin-top:10px">
          <span class="chip blue">دروس مكتملة ${d.completed} / ${totalLessons}</span>
          <span class="chip">امتحانات ${d.attempts.length}</span>
        </div>
        <div class="bar" style="margin-top:10px"><i style="width:${pctOf(d.completed, totalLessons)}%"></i></div>
        <button class="btn sm soft" data-detail="${st.id}" style="margin-top:12px">كل التفاصيل ←</button>
        ${d.attempts.length ? `<div style="margin-top:12px;display:grid;gap:8px">
          ${d.attempts.map((a) => {
            const p = pctOf(Number(a.score), Number(a.total));
            return `<div class="row between" style="background:#f8fafc;border-radius:12px;padding:9px 12px">
              <div class="small" style="font-weight:700">${esc((a.exams && a.exams.title) || 'امتحان')}</div>
              <div class="small"><b style="color:${p >= 60 ? '#15803d' : '#b91c1c'}">${a.score}/${a.total}</b> · ${p}% <span class="muted">· ${fmtDate(a.created_at)}</span></div>
            </div>`;
          }).join('')}
        </div>` : `<p class="small muted" style="margin:12px 0 0">لسه مدخلش أي امتحان.</p>`}
      </div>`;
    }).join('');

    $$('[data-detail]').forEach((b) => b.onclick = () => {
      const st = students.find((x) => x.id === b.dataset.detail);
      if (st) showStudentDetail(st, byStudent[st.id], totalLessons);
    });
  } catch (e) {
    $('#sList').innerHTML = `<div class="admin-card"><p class="muted">مش قادر أجيب النتائج. جرّب «تحديث».</p><p class="small muted">${esc(e.message || '')}</p></div>`;
  }
}

function showStudentDetail(st, d, totalLessons) {
  const pcts = d.attempts.filter((a) => Number(a.total) > 0).map((a) => (Number(a.score) / Number(a.total)) * 100);
  const avg = pcts.length ? Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length) : null;
  const val = (v) => (v === null || v === undefined || v === '' ? '—' : (typeof v === 'object' ? JSON.stringify(v) : String(v)));
  openModal(`
    <div class="row between" style="margin-bottom:6px">
      <h3 style="margin:0">${esc(st.name)}</h3>
      <button class="btn ghost sm" id="closeDetail">إغلاق</button>
    </div>
    <div class="row" style="margin:8px 0 16px">
      <span class="chip">اتسجل: ${fmtDate(st.created_at)}</span>
      <span class="chip">آخر دخول: ${fmtDate(st.last_seen)}</span>
      <span class="chip blue">دروس مكتملة ${d.completed} / ${totalLessons}</span>
      <span class="chip ${avg !== null && avg >= 60 ? 'ok' : ''}">المتوسط: ${avg === null ? '—' : avg + '%'}</span>
    </div>
    ${d.attempts.length ? d.attempts.map((a) => {
      const p = pctOf(Number(a.score), Number(a.total));
      const det = Array.isArray(a.detail) ? a.detail : [];
      return `<div style="border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:12px">
        <div class="row between">
          <b>${esc((a.exams && a.exams.title) || 'امتحان')}</b>
          <span class="chip ${p >= 60 ? 'ok' : ''}" style="${p < 60 ? 'background:#fee2e2;color:#b91c1c' : ''}">${a.score}/${a.total} · ${p}%</span>
        </div>
        <div class="small muted" style="margin-top:4px">${fmtDate(a.created_at)}${a.lesson_title ? ' · ' + esc(a.lesson_title) : ''}</div>
        ${det.length ? `<details style="margin-top:10px">
          <summary class="small" style="cursor:pointer;font-weight:800;color:var(--primary)">شوف إجاباته سؤال بسؤال (${det.length})</summary>
          <div style="margin-top:10px;display:grid;gap:8px">
            ${det.map((q, i) => `<div style="background:#f8fafc;border-radius:12px;padding:10px">
              <div class="small" style="font-weight:700">${i + 1}. ${esc(val(q.question))}</div>
              <div class="small" style="margin-top:6px">إجابته: <b style="color:${q.correct ? '#15803d' : '#b91c1c'}">${esc(val(q.given))}</b>
                ${q.correct ? '<span style="color:#15803d">✓</span>' : `<span style="color:#b91c1c">✗</span> · الصح: <b style="color:#15803d">${esc(val(q.answer))}</b>`}
              </div>
              <div class="small muted" style="margin-top:2px">${q.points || 1} درجة</div>
            </div>`).join('')}
          </div>
        </details>` : `<p class="small muted" style="margin:10px 0 0">الإجابات مش محفوظة للمحاولة دي — اتحفظت قبل ما نضيف تسجيل الإجابات، فمقدرناش نسترجعها.</p>`}
      </div>`;
    }).join('') : `<div class="empty"><div class="big">📝</div><p>لسه مدخلش أي امتحان.</p></div>`}
  `);
  $('#closeDetail').onclick = closeModal;
}

/* ================= init ================= */
gate().then((ok) => { if (ok) start(); else renderLogin(); });
