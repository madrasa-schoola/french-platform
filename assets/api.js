// طبقة الاتصال بقاعدة البيانات — منصة الفرنساوي
export const BASE = 'https://xwpsvnywywniivgjggnu.supabase.co';
export const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh3cHN2bnl3eXduaWl2Z2pnZ251Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzU3NzUsImV4cCI6MjExMjUxMTc3NX0.ow89WjlPqBL4yCvGz--ZThH5CXEAlP67BEeRuhure48';
const SCHEMA = 'french';

export const store = {
  get adminToken() { return localStorage.getItem('fr_admin') || ''; },
  set adminToken(v) { v ? localStorage.setItem('fr_admin', v) : localStorage.removeItem('fr_admin'); },
  get student() { try { return JSON.parse(localStorage.getItem('fr_student') || 'null'); } catch (e) { return null; } },
  set student(v) { v ? localStorage.setItem('fr_student', JSON.stringify(v)) : localStorage.removeItem('fr_student'); }
};

async function req(path, opt = {}) {
  const { method = 'GET', body = null, admin = false, prefer = null } = opt;
  const h = { apikey: KEY, 'Content-Type': 'application/json', 'Accept-Profile': SCHEMA, 'Content-Profile': SCHEMA };
  h['Authorization'] = 'Bearer ' + KEY;
  if (admin) h['x-admin-token'] = store.adminToken;
  if (prefer) h['Prefer'] = prefer;
  const res = await fetch(BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.hint)) || ('HTTP ' + res.status);
    const err = new Error(msg);
    err.status = res.status; err.data = data;
    throw err;
  }
  return data;
}

const t = (name) => '/rest/v1/' + name;
const rpc = (name, args) => req(t('rpc/' + name), { method: 'POST', body: args || {} });

// ---------- قراءة عامة ----------
export async function getSettings() {
  const rows = await req(t('settings') + '?select=*&id=eq.1');
  return rows && rows[0] ? rows[0] : {};
}
export async function listSections() {
  return req(t('sections') + '?select=*&order=sort.asc,created_at.asc');
}
export async function getSection(id) {
  const r = await req(t('sections') + '?select=*&id=eq.' + id);
  return r && r[0];
}
export async function listUnits(sectionId) {
  return req(t('units') + '?select=*&section_id=eq.' + sectionId + '&order=sort.asc,created_at.asc');
}
export async function getUnit(id) {
  const r = await req(t('units') + '?select=*&id=eq.' + id);
  return r && r[0];
}
export async function listLessons(unitId) {
  return req(t('lessons') + '?select=*&unit_id=eq.' + unitId + '&order=sort.asc,created_at.asc');
}
export async function getLesson(id) {
  const r = await req(t('lessons') + '?select=*&id=eq.' + id);
  return r && r[0];
}
export async function listExercises(lessonId) {
  const rows = await req(t('exercises') + '?select=id,lesson_id,type,question,options,hint,sort,image_url,exercise_keys(answer)&lesson_id=eq.' + lessonId + '&order=sort.asc,created_at.asc');
  return (rows || []).map((r) => Object.assign({}, r, { answer: r.exercise_keys ? r.exercise_keys.answer : null }));
}
export async function getExam(lessonId) {
  const r = await req(t('exams') + '?select=*&lesson_id=eq.' + lessonId + '&order=created_at.asc&limit=1');
  return r && r[0];
}
export async function listExamQuestions(examId) {
  const rows = await req(t('exam_questions') + '?select=id,exam_id,type,question,options,points,sort,image_url,question_keys(answer)&exam_id=eq.' + examId + '&order=sort.asc,created_at.asc');
  return (rows || []).map((r) => Object.assign({}, r, { answer: r.question_keys ? r.question_keys.answer : null }));
}
export async function listAllLessons() {
  return req(t('lessons') + '?select=id,unit_id,title&order=sort.asc');
}

// ---------- الطالب ----------
export const register = (name, password) => rpc('student_register', { p_name: name, p_password: password });
export const login = (name, password) => rpc('student_login', { p_name: name, p_password: password });
export const myProgress = (token) => rpc('my_progress', { p_token: token });
export const saveProgress = (token, lesson, done, total) =>
  rpc('save_progress', { p_token: token, p_lesson: lesson, p_done: done, p_total: total });
export const checkExercise = (id, given) => rpc('check_exercise', { p_id: id, p_given: given });
export const submitExam = (token, exam, answers) => rpc('submit_exam', { p_token: token, p_exam: exam, p_answers: answers });

// ---------- رفع الملفات (صور / فيديو) ----------
export function uploadMedia(file, prefix = 'media', onProgress) {
  const raw = (file.name || 'file').split('.').pop() || 'bin';
  const ext = raw.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const name = prefix + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const url = BASE + '/storage/v1/object/french-media/' + name;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', KEY);
    xhr.setRequestHeader('Authorization', 'Bearer ' + KEY);
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('x-admin-token', store.adminToken);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(BASE + '/storage/v1/object/public/french-media/' + name);
      else reject(new Error('upload: ' + xhr.status + ' ' + String(xhr.responseText).slice(0, 120)));
    };
    xhr.onerror = () => reject(new Error('upload: network'));
    xhr.ontimeout = () => reject(new Error('upload: timeout'));
    xhr.send(file);
  });
}

// رفع فيديو قابل للاستكمال (TUS) — بيقاوم انقطاع النت
export function uploadVideoResumable(file, onProgress) {
  const HOST = 'https://xwpsvnywywniivgjggnu.storage.supabase.co';
  const CHUNK = 6 * 1024 * 1024;
  const ext = ((file.name || 'video.mp4').split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
  const name = 'videos/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const type = file.type || 'video/mp4';
  const b64 = (str) => btoa(unescape(encodeURIComponent(str)));
  const baseHeaders = {
    apikey: KEY,
    authorization: 'Bearer ' + KEY,
    'x-upsert': 'true',
    'x-admin-token': store.adminToken,
    'tus-resumable': '1.0.0'
  };
  let offset = 0;
  let location = '';

  const publicUrl = BASE + '/storage/v1/object/public/french-media/' + name;

  async function create() {
    const res = await fetch(HOST + '/storage/v1/upload/resumable', {
      method: 'POST',
      headers: Object.assign({}, baseHeaders, {
        'upload-length': String(file.size),
        'upload-metadata': 'bucketName ' + b64('french-media') + ',objectName ' + b64(name) + ',contentType ' + b64(type) + ',cacheControl ' + b64('3600')
      })
    });
    if (!res.ok) throw new Error('tus-create ' + res.status + ' ' + (await res.text()).slice(0, 120));
    const loc = res.headers.get('location') || res.headers.get('Location');
    if (!loc) throw new Error('tus-create no location');
    location = loc.startsWith('http') ? loc : HOST + loc;
  }

  async function head() {
    const res = await fetch(location, { method: 'HEAD', headers: baseHeaders });
    const off = res.headers.get('upload-offset');
    return off ? parseInt(off, 10) : 0;
  }

  async function chunk() {
    const end = Math.min(offset + CHUNK, file.size);
    const blob = file.slice(offset, end);
    const res = await fetch(location, {
      method: 'PATCH',
      headers: Object.assign({}, baseHeaders, {
        'upload-offset': String(offset),
        'content-type': 'application/offset+octet-stream'
      }),
      body: blob
    });
    if (!res.ok) throw new Error('tus-patch ' + res.status + ' ' + (await res.text()).slice(0, 120));
    const off = res.headers.get('upload-offset');
    offset = off ? parseInt(off, 10) : end;
    if (onProgress) onProgress(Math.round((offset / file.size) * 100));
  }

  return (async () => {
    await create();
    let tries = 0;
    while (offset < file.size) {
      try {
        await chunk();
        tries = 0;
      } catch (e) {
        tries++;
        if (tries > 6) throw e;
        await new Promise((r) => setTimeout(r, Math.min(8000, 800 * tries)));
        try { offset = await head(); } catch (e2) {}
        if (onProgress) onProgress(Math.round((offset / file.size) * 100));
      }
    }
    return publicUrl;
  })();
}

export async function putIcon(blob, path) {
  const res = await fetch(BASE + '/storage/v1/object/french-public/' + path, {
    method: 'POST',
    headers: {
      apikey: KEY, Authorization: 'Bearer ' + KEY, 'x-upsert': 'true',
      'x-admin-token': store.adminToken, 'Content-Type': 'image/png'
    },
    body: blob
  });
  if (!res.ok) throw new Error('icon ' + res.status);
  return BASE + '/storage/v1/object/public/french-public/' + path;
}

// ---------- روابط الميديا الموقّعة ----------
export async function signMedia(paths) {
  if (!paths || !paths.length) return {};
  try {
    const rows = await req(t('rpc/sign_media'), { method: 'POST', body: { p_paths: paths, p_minutes: 180 } });
    const map = {};
    (rows || []).forEach((r) => { map[r.path] = r.url; });
    return map;
  } catch (e) { return {}; }
}

export function mediaPathFromUrl(u) {
  if (!u) return null;
  const m = String(u).match(/\/storage\/v1\/object\/(?:public|sign)\/french-media\/([^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// ---------- الأدمن ----------
export const adminLogin = (password) => rpc('admin_login', { p_password: password });
export const adminChangePassword = (token, next) => rpc('admin_change_password', { p_token: token, p_new: next });

const A = (path, opt = {}) => req(path, Object.assign({ admin: true }, opt));
export const admin = {
  updateSettings: (patch) => A(t('settings') + '?id=eq.1', { method: 'PATCH', body: patch, prefer: 'return=representation' }),
  insertSection: (row) => A(t('sections'), { method: 'POST', body: row, prefer: 'return=representation' }),
  updateSection: (id, row) => A(t('sections') + '?id=eq.' + id, { method: 'PATCH', body: row, prefer: 'return=representation' }),
  deleteSection: (id) => A(t('sections') + '?id=eq.' + id, { method: 'DELETE' }),
  insertUnit: (row) => A(t('units'), { method: 'POST', body: row, prefer: 'return=representation' }),
  updateUnit: (id, row) => A(t('units') + '?id=eq.' + id, { method: 'PATCH', body: row, prefer: 'return=representation' }),
  deleteUnit: (id) => A(t('units') + '?id=eq.' + id, { method: 'DELETE' }),
  insertLesson: (row) => A(t('lessons'), { method: 'POST', body: row, prefer: 'return=representation' }),
  updateLesson: (id, row) => A(t('lessons') + '?id=eq.' + id, { method: 'PATCH', body: row, prefer: 'return=representation' }),
  deleteLesson: (id) => A(t('lessons') + '?id=eq.' + id, { method: 'DELETE' }),
  insertExercise: async (row) => {
    const body = Object.assign({}, row); const answer = body.answer; delete body.answer;
    const ex = (await A(t('exercises'), { method: 'POST', body, prefer: 'return=representation' }))[0];
    await A(t('exercise_keys'), { method: 'POST', body: { exercise_id: ex.id, answer }, prefer: 'return=representation' });
    return ex;
  },
  updateExercise: async (id, row) => {
    const body = Object.assign({}, row); const answer = body.answer; delete body.answer;
    const ex = (await A(t('exercises') + '?id=eq.' + id, { method: 'PATCH', body, prefer: 'return=representation' }))[0];
    await A(t('exercise_keys') + '?on_conflict=exercise_id', { method: 'POST', body: { exercise_id: id, answer }, prefer: 'resolution=merge-duplicates,return=representation' });
    return ex;
  },
  deleteExercise: (id) => A(t('exercises') + '?id=eq.' + id, { method: 'DELETE' }),
  insertExam: (row) => A(t('exams'), { method: 'POST', body: row, prefer: 'return=representation' }),
  updateExam: (id, row) => A(t('exams') + '?id=eq.' + id, { method: 'PATCH', body: row, prefer: 'return=representation' }),
  insertQuestion: async (row) => {
    const body = Object.assign({}, row); const answer = body.answer; delete body.answer;
    const q = (await A(t('exam_questions'), { method: 'POST', body, prefer: 'return=representation' }))[0];
    await A(t('question_keys'), { method: 'POST', body: { question_id: q.id, answer }, prefer: 'return=representation' });
    return q;
  },
  updateQuestion: async (id, row) => {
    const body = Object.assign({}, row); const answer = body.answer; delete body.answer;
    const q = (await A(t('exam_questions') + '?id=eq.' + id, { method: 'PATCH', body, prefer: 'return=representation' }))[0];
    await A(t('question_keys') + '?on_conflict=question_id', { method: 'POST', body: { question_id: id, answer }, prefer: 'resolution=merge-duplicates,return=representation' });
    return q;
  },
  deleteQuestion: (id) => A(t('exam_questions') + '?id=eq.' + id, { method: 'DELETE' }),
  listStudents: () => A(t('students') + '?select=id,name,created_at,last_seen&order=last_seen.desc'),
  listProgress: () => A(t('progress') + '?select=student_id,lesson_id,completed,exam_score,exam_total,updated_at,lessons(title)'),
  listAttempts: () => A(t('exam_attempts') + '?select=id,student_id,exam_id,score,total,created_at,detail,lesson_title,exams(title)&order=created_at.desc&limit=1000'),
  countLessons: () => A(t('lessons') + '?select=id&published=eq.true'),
  check: async () => { try { return (await rpc('admin_check', { p_token: store.adminToken })) === true; } catch (e) { return false; } }
};
