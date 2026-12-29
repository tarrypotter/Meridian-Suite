/* Meridian Suite — 기본 도구, 저장, 화면 전환 */
'use strict';
const VER = '3.0.0', APP_URL = 'https://tarrypotter.github.io/Meridian-Suite/';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0'), clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const num = (v, d) => { const n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : d || 0; };
const nf = n => Math.round(Number(n) || 0).toLocaleString('ko-KR'), won = n => nf(n) + '원';
const man = n => { n = Math.round(n); const a = Math.abs(n); return a >= 1e8 ? (n / 1e8).toFixed(1).replace('.0', '') + '억' : a >= 1e4 ? (n / 1e4).toFixed(a < 1e5 ? 1 : 0).replace('.0', '') + '만' : nf(n); };
const DAY = 864e5, WD = '일월화수목금토';
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dt = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
const addD = (k, n) => { const d = dt(k); d.setDate(d.getDate() + n); return key(d); };
const addM = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const dim = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const TD = () => key(new Date()), nowM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const gap = (a, b) => Math.round((dt(b) - dt(a)) / DAY);
const mon = k => addD(k, -((dt(k).getDay() + 6) % 7));
const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const md = k => +k.slice(5, 7) + '월 ' + +k.slice(8, 10) + '일', mdw = k => md(k) + ' ' + WD[dt(k).getDay()];
const dayName = k => ({ '-1': '어제', 0: '오늘', 1: '내일', 2: '모레' }[gap(TD(), k)] || (k.slice(0, 4) === TD().slice(0, 4) ? '' : k.slice(0, 4) + '년 ') + mdw(k));
const mins = s => +s.slice(0, 2) * 60 + +s.slice(3, 5), m2hm = m => pad(Math.floor(((m % 1440) + 1440) % 1440 / 60)) + ':' + pad(((m % 60) + 60) % 60);
const ko = s => { const h = +s.slice(0, 2), m = +s.slice(3, 5); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시' + (m ? ' ' + m + '분' : ''); };
const dur = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? h + '시간' + (m % 60 ? ' ' + m % 60 + '분' : '') : m + '분'; };
const clock = s => { s = Math.max(0, s); const h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s % 3600 / 60)) : pad(Math.floor(s / 60))) + ':' + pad(Math.floor(s % 60)); };
const normHM = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? pad(m[1]) + ':' + m[2] : ''; };
const uid = p => (p || 'id') + '_' + Date.now().toString(36) + Math.floor(Math.random() * 46656 + 46656).toString(36);
const sum = (a, f) => a.reduce((n, x) => n + (+(f ? f(x) : x) || 0), 0), avg = (a, f) => a.length ? sum(a, f) / a.length : 0;
const range = (n, f) => Array.from({ length: Math.max(0, n) }, (_, i) => f(i));
const by = (a, f) => a.reduce((o, x) => { const k = f(x); (o[k] = o[k] || []).push(x); return o; }, {});
const arr = v => Array.isArray(v) ? v : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const ic = (p, c) => '<svg class="ic' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (I[p] || p) + '</svg>';
const I = {
  home: '<circle cx="12" cy="12" r="7.500"/><path d="M4.500 12h15" opacity=".45"/><path d="M12 2.500v19" class="a"/>',
  notes: '<path d="M6 3.500h8.500L19 8v11a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19V5a1.500 1.500 0 0 1 1-1.500z"/><path d="M14 3.500V8.500h5M8.500 12.500h7M8.500 16h4.500"/>',
  focus: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4l2.800 1.800M9.500 3h5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 9.800h16M8.500 3v4M15.500 3v4"/>',
  ledger: '<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6H18v3.500M4 8.500V17a2.500 2.500 0 0 0 2.500 2.500H20v-10H6.500"/><circle cx="16" cy="14.500" r="1.100" class="f"/>',
  typing: '<rect x="3" y="6" width="18" height="12.500" rx="2.500"/><path d="M7 10h.01M10.400 10h.01M13.700 10h.01M17 10h.01M8 14.500h8"/>',
  payroll: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M8.500 8h7M8.500 12.500h.01M12 12.500h.01M15.500 12.500h.01M8.500 16.200h.01M12 16.200h.01M15.500 16.200h.01"/>',
  mood: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.200c1.900 2.300 5.100 2.300 7 0M9 9.500v.6M15 9.500v.6"/>',
  look: '<path d="M4.500 19.500h15M7 16v-4M12 16V6M17 16v-7"/>', gear: '<path d="M4 7h9M17.500 7H20M4 17h2.500M11 17h9"/><circle cx="15.200" cy="7" r="2.300"/><circle cx="8.800" cy="17" r="2.300"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', all: '<rect x="4.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="4.500" y="13.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="13.500" width="6" height="6" rx="1.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', back: '<path d="M14.500 5L8 12l6.500 7"/>', next: '<path d="M9.500 5L16 12l-6.500 7"/>',
  bin: '<path d="M4.500 7h15M10 11v6M14 11v6M6.500 7l1 12.500h9l1-12.500M9 7V4h6v3"/>', pen: '<path d="M4.500 19.500l4-1L19 8a2.100 2.100 0 0 0-3-3L5.500 15.500z"/>', more: '<circle cx="5.500" cy="12" r="1.500" class="f"/><circle cx="12" cy="12" r="1.500" class="f"/><circle cx="18.500" cy="12" r="1.500" class="f"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" class="f"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.500" class="f"/>', reset: '<path d="M5 12a7 7 0 1 0 2.200-5.100M5 4.500v4h4"/>', skip: '<path d="M6 5.500l9 6.500-9 6.500zM18 5.500v13"/>',
  share: '<path d="M12 14.500V4M8 7.500L12 4l4 3.500M5.500 12.500V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-6.500"/>', copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 5.500a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14"/>', up: '<path d="M12 16V5M7.500 9.500L12 5l4.500 4.500M5 19.500h14"/>',
  pin: '<path d="M9 4h6l-1 6 3 3.500H7L10 10zM12 13.500V20"/>', star: '<path d="M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>', expand: '<path d="M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  sound: '<path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.500a3.500 3.500 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>', cards: '<rect x="4" y="7.500" width="12.500" height="12" rx="2"/><path d="M8 4.500h10a2 2 0 0 1 2 2V16"/>', link: '<path d="M10 14a3.800 3.800 0 0 0 5.400 0l3-3A3.800 3.800 0 0 0 13 5.600l-1 1M14 10a3.800 3.800 0 0 0-5.400 0l-3 3A3.800 3.800 0 0 0 11 18.400l1-1"/>',
  list: '<path d="M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>', folder: '<path d="M4 7.500A1.500 1.500 0 0 1 5.500 6H10l2 2.500h6.500A1.500 1.500 0 0 1 20 10v7.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z"/>', print: '<path d="M7.500 9V4h9v5M7.500 16.500H5a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v5.500a1 1 0 0 1-1 1h-2.500M7.500 14h9v6h-9z"/>'
};

/* ── 저장 ── 예전 버전이 쓰던 열쇠(ms2.*)와 모양을 그대로 쓰고, 새 항목만 더한다 */
const PRE = 'ms2.';
const ls = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
const parse = (t, d) => { try { const v = JSON.parse(t); return v == null ? d : v; } catch (e) { return d; } };
const MODS = ['notes', 'focus', 'calendar', 'ledger', 'typing', 'payroll', 'mood'], KEYS = MODS.concat('set');
const db = {}, FIX = {};   /* FIX[이름](예전 값) → 고친 값. 각 도구 파일이 채운다 */
const loadOne = n => db[n] = FIX[n](obj(parse(ls.get(PRE + n), {})));
let full = false;
function save(...ns) { ns.forEach(n => { if (!ls.set(PRE + n, JSON.stringify(db[n])) && !full) { full = true; toast('저장 공간이 가득 찼어요. 백업한 뒤 오래된 기록을 지워 주세요'); } }); }
FIX.set = o => Object.assign({ accent: 'line', size: 1, nav: ['notes', 'calendar', 'ledger'], hide: [], start: 'home', backupAt: 0 }, o);
window.addEventListener('storage', e => { const n = (e.key || '').slice(PRE.length); if (KEYS.includes(n) && !layer()) { loadOne(n); render(); } });

/* ── 알림 줄 ── */
let toastT = 0;
function toast(m, undo) {
  const t = $('#toast'); if (!t) return; t.innerHTML = '<span>' + esc(m) + '</span>' + (undo ? '<button type="button">되돌리기</button>' : ''); t.classList.add('on'); clearTimeout(toastT);
  if (undo) t.lastChild.onclick = () => { t.classList.remove('on'); undo(); };
  toastT = setTimeout(() => t.classList.remove('on'), undo ? 5500 : 2200);
}
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
/* 지우기는 묻지 않고 바로 하되 되돌릴 수 있게 */
function withUndo(ns, fn, msg) { ns = [].concat(ns); const snap = ns.map(n => [n, JSON.stringify(db[n])]); fn(); save(...ns); render(); toast(msg, () => { snap.forEach(([n, v]) => db[n] = FIX[n](JSON.parse(v))); save(...ns); render(); }); }

/* ── 화면 ── */
const NAMES = { home: '오늘', notes: '노트', focus: '집중', calendar: '캘린더', ledger: '가계부', typing: '타이핑', payroll: '급여', mood: '감정', look: '돌아보기' };
const ORDER = ['home', ...MODS, 'look'];
const V = {}, A = {}, FM = {}, IN = {}, CH = {}, PICK = {}, AFTER = {}, LEAVE = {}, HEAD = {};
let cur = 'home', page = null, today = TD();
const wide = () => window.innerWidth >= 1000, phone = () => window.innerWidth < 640;
function render() {
  const v = $('#view'), k = page ? 'p' + page.id : cur, top = v.dataset.k === k ? v.scrollTop : 0, x = $$('[data-keepx]', v).map(e => [e.dataset.keepx, e.scrollLeft, e.scrollTop]);
  v.dataset.k = k; document.body.dataset.mod = cur; document.body.classList.toggle('paged', !!page);
  $$('#nav [data-go],#bar [data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === cur ? 'page' : 'false'));
  const all = $('#bar [data-a="all"]'); if (all) all.setAttribute('aria-current', [...db.set.nav, 'home'].includes(cur) ? 'false' : 'page');
  $('#top').innerHTML = page ? '<button class="ib" data-a="back" aria-label="뒤로">' + ic('back') + '</button><h1>' + esc(page.title()) + '</h1><span class="sp"></span>' + (page.tools ? page.tools() : '')
    : '<h1>' + (cur === 'home' ? mdw(TD()) + '요일' : NAMES[cur]) + '</h1><span class="sp"></span>' + (HEAD[cur] ? HEAD[cur]() : '') + '<button class="ib mo" data-a="find" aria-label="찾기">' + ic('search') + '</button><button class="ib mo" data-a="settings" aria-label="설정">' + ic('gear') + '</button>';
  v.className = 'v-' + (page ? 'page ' + (page.cls || '') : cur); v.innerHTML = page ? page.html() : V[cur]();
  v.scrollTop = top; x.forEach(([n, l, t]) => { const e = $('[data-keepx="' + n + '"]', v); if (e) { e.scrollLeft = l; e.scrollTop = t; } });
  $$('.endx', v).forEach(e => { if (!x.some(y => y[0] === e.dataset.keepx)) e.scrollLeft = 9999; });
  const f = page ? page.after : AFTER[cur]; if (f) f(); miniBar();
}
function go(m, quiet) {
  if (!V[m]) m = 'home'; if (page) { const p = page; page = null; if (p.leave) p.leave(); } if (m !== cur && LEAVE[cur]) LEAVE[cur]();
  cur = m; render(); if (!quiet) $('#view').scrollTop = 0; try { history.replaceState(history.state, '', m === 'home' ? location.pathname : '#' + m); } catch (e) { }
}
function openPage(p) { page = p; render(); $('#view').scrollTop = 0; navSync(); }
function closePage() { const p = page; page = null; if (p && p.leave) p.leave(); render(); }

/* ── 창 ── 휴대폰은 아래에서, 넓은 화면은 가운데에서 */
let sheetEnd = null;
function sheet(title, html, o = {}) { const s = $('#sheet'); if (sheetEnd) { const f = sheetEnd; sheetEnd = null; f(); } sheetEnd = o.end || null; $('#shT').textContent = title; $('#shB').innerHTML = html; s.className = 'on ' + (o.cls || ''); $('#shP').scrollTop = 0; document.body.classList.add('lock'); setTimeout(() => { navSync(); const f = o.focus && matchMedia('(hover:hover)').matches !== false && $(o.focus); if (f) f.focus(); }, 40); }
function closeSheet() { const s = $('#sheet'); if (!s.classList.contains('on')) return; if (s.contains(document.activeElement)) document.activeElement.blur(); s.className = ''; document.body.classList.remove('lock'); const f = sheetEnd; sheetEnd = null; if (f) f(); }
const sheetOn = () => $('#sheet').classList.contains('on'), layer = () => sheetOn() || !!page || !$('#full').hidden;
/* 전체 화면 */
let fullEnd = null;
function openFull(html, cls, end) { const f = $('#full'); f.className = cls || ''; f.innerHTML = html; f.hidden = false; fullEnd = end || null; navSync(); }
function closeFull() { const f = $('#full'); if (f.hidden) return; f.hidden = true; f.innerHTML = ''; const e = fullEnd; fullEnd = null; if (e) e(); }

/* 휴대폰 뒤로 가기: 열린 창 → 안쪽 화면 → 오늘 → 앱 밖. 다른 화면 안에 끼워 열렸을 때는 바깥에 맡긴다 */
function backNav(depth, closeTop, settled) {
  if (window.top !== window) return () => { };
  const lv = s => (s && s.bn) | 0; let n = lv(history.state), wait = 0;
  function sync() { if (wait) return; const d = depth(); if (d > n) { while (n < d) history.pushState({ bn: ++n }, ''); } else if (d < n) { const k = n - d; n = d; wait = setTimeout(() => { wait = 0; sync(); }, 700); history.go(-k); } }
  window.addEventListener('popstate', e => { n = lv(e.state); if (wait) { clearTimeout(wait); wait = 0; settled(); sync(); return; } let g = 0; while (depth() > n && g++ < 8) closeTop(); sync(); });
  const later = () => { setTimeout(sync, 0); setTimeout(sync, 90); };
  ['click', 'keyup', 'change', 'submit'].forEach(t => document.addEventListener(t, later, true)); later(); return sync;
}
let navSync = () => { };
const depth = () => (sheetOn() ? 1 : 0) + ($('#full').hidden ? 0 : 1) + (page ? 1 : 0) + (cur !== 'home' ? 1 : 0);
const closeTop = () => { if (sheetOn()) closeSheet(); else if (!$('#full').hidden) closeFull(); else if (page) closePage(); else go('home'); };

/* ── 누름 ── data-a="이름" 하나로 모은다 */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a],[data-go],[data-close]'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.close !== undefined) return closeSheet();
  if (d.go) { closeSheet(); if (cur === d.go && !page) $('#view').scrollTo({ top: 0, behavior: 'smooth' }); else go(d.go); return; }
  if (A[d.a]) A[d.a](d.v, t, e);
});
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.f; if (FM[f]) FM[f](e.target); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.classList.contains('won')) { const x = /[+*/x×-]/.test(t.value.slice(1)) ? null : t.value.replace(/[^0-9]/g, '').slice(0, 11), end = t.value.length - (t.selectionEnd || 0); if (x != null) { t.value = x ? (+x).toLocaleString('ko-KR') : ''; const p = Math.max(0, t.value.length - end); try { t.setSelectionRange(p, p); } catch (er) { } } }
  const n = t.dataset.in; if (n && IN[n]) IN[n](t.value, t);
});
document.addEventListener('change', e => { const n = e.target.dataset.ch; if (n && CH[n]) CH[n](e.target.type === 'checkbox' ? e.target.checked : e.target.value, e.target); });
A.back = () => closePage();
const seg = (name, list, cu, cls) => '<div class="pick ' + (cls || '') + '" data-pick="' + name + '">' + list.map(([v, n, st]) => '<button type="button" data-a="pick" data-v="' + esc(v) + '" aria-pressed="' + (Array.isArray(cu) ? cu.map(String).includes(String(v)) : String(cu) === String(v)) + '"' + (st ? ' style="' + st + '"' : '') + '>' + n + '</button>').join('') + '</div>';
A.pick = (v, t) => { const g = t.parentNode; if (g.classList.contains('many')) t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); else $$('button', g).forEach(b => b.setAttribute('aria-pressed', b === t)); const h = PICK[g.dataset.pick]; if (h) h(v, g); };
const picked = n => { const g = $('[data-pick="' + n + '"]'); if (!g) return; const v = $$('[aria-pressed="true"]', g).map(b => b.dataset.v); return g.classList.contains('many') ? v : v[0]; };
const inp = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; }, on = id => { const e = document.getElementById(id); return !!e && e.checked; };
const sw = (id, label, c, ch) => '<label class="sw"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (c ? ' checked' : '') + (ch ? ' data-ch="' + ch + '"' : '') + '><i></i></label>';
/* 금액 칸에서 바로 셈하기: 12000/3, 4500+1200 */
function calc(s) { s = String(s).replace(/[,원\s]/g, '').replace(/[x×]/g, '*').replace(/÷/g, '/'); if (!/^[\d.+*/-]+$/.test(s)) return 0; const t = s.match(/\d+\.?\d*|[+*/-]/g) || []; if (!t.length || /[+*/-]/.test(t[t.length - 1])) t.pop(); let a = [], op = '+'; t.forEach(x => { if (/[+*/-]/.test(x) && x.length === 1) { op = x; return; } const n = +x; if (op === '+') a.push(n); else if (op === '-') a.push(-n); else if (op === '*') a.push(a.pop() * n); else a.push(n ? a.pop() / n : 0); }); const r = Math.round(sum(a)); return isFinite(r) ? clamp(r, 0, 1e11) : 0; }
const amt = id => calc(inp(id));

/* ── 파일 ── */
function download(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); }
async function giveFile(name, blob, note) {
  if (typeof blob === 'string') blob = new Blob([blob], { type: /\.csv$/.test(name) ? 'text/csv' : /\.ics$/.test(name) ? 'text/calendar' : /\.json$/.test(name) ? 'application/json' : 'text/plain' });
  try { const f = new File([blob], name, { type: blob.type }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  download(name, blob); toast(note || '파일로 받았어요'); return true;
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-999px;top:0'; document.body.append(t); t.select(); let k = false; try { k = document.execCommand('copy'); } catch (e) { } t.remove(); return k;
}
async function shareText(text) { if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } } toast(await copy(text) ? '복사했어요' : '복사하지 못했어요'); }
function pickFile(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = false; i.hidden = true; i.onchange = () => { const f = i.files[0]; i.remove(); if (f) fn(f); }; document.body.append(i); i.click(); }

/* ── 소리 ── */
let ac = null;
function audio() { try { const C = window.AudioContext || window.webkitAudioContext; if (C && !ac) ac = new C(); if (ac && ac.state === 'suspended') ac.resume(); } catch (e) { } return ac; }
function tone(list, vol) { if (audio()) list.forEach(([f, at, len]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + (len || .6)); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + (len || .6) + .05); }); }
function notify(title, body) { try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: './icon-192.png', tag: 'meridian' })).catch(() => { }); else new Notification(title, { body, icon: './icon-192.png' }); } } catch (e) { } }

/* ── 음력, 공휴일, 해 ── */
const lunF = (() => { try { const f = new Intl.DateTimeFormat('en-US-u-ca-dangi', { month: 'numeric', day: 'numeric' }); return f.resolvedOptions().calendar === 'dangi' ? f : null; } catch (e) { return null; } })(), lunC = {};
function lunar(k) { if (!lunF) return null; if (lunC[k]) return lunC[k]; const o = {}; lunF.formatToParts(dt(k)).forEach(p => { if (p.type === 'month') { o.leap = /bis/.test(p.value); o.m = parseInt(p.value, 10); } if (p.type === 'day') o.d = +p.value; }); return lunC[k] = o; }
function findLunar(y, m, d) { for (let k = y + '-01-15', i = 0; i < 380; i++) { const x = addD(k, i), l = lunar(x); if (l && l.m === m && !l.leap && (l.d === d || d === 30 && l.d === 29 && (lunar(addD(x, 1)) || {}).d === 1)) return x.slice(0, 4) === String(y) || m > 10 ? x : null; } return null; }
const holC = {};
function holidays(y) {
  if (holC[y]) return holC[y]; const h = {}, put = (k, n) => { h[k] = h[k] ? h[k] + ' · ' + n : n; }, sub = [];
  const solar = [['01-01', '새해 첫날', 0], ['03-01', '삼일절', 1], ['05-05', '어린이날', 1], ['06-06', '현충일', 0], ['08-15', '광복절', 1], ['10-03', '개천절', 1], ['10-09', '한글날', 1], ['12-25', '성탄절', 1]]; if (y >= 2026) solar.push(['05-01', '노동절', 1], ['07-17', '제헌절', 1]); if (y === 2026) solar.push(['06-03', '지방선거일', 0]);
  const big = []; [[1, 1, '설날'], [8, 15, '추석']].forEach(([m, d, n]) => { const c = findLunar(y, m, d); if (c) big.push([addD(c, -1), c, addD(c, 1), n]); }); const bud = findLunar(y, 4, 8);
  solar.forEach(([d, n, s]) => { put(y + '-' + d, n); if (s) sub.push([y + '-' + d, n, 0]); }); if (bud) { put(bud, '부처님오신날'); sub.push([bud, '부처님오신날', 0]); }
  big.forEach(([a, b, c, n]) => { put(a, n + ' 연휴'); put(b, n); put(c, n + ' 연휴'); sub.push([c, n, 1, [a, b, c]]); });
  const free = k => { while (h[k] || [0, 6].includes(dt(k).getDay())) k = addD(k, 1); return k; };
  const two = k => h[k] && h[k].includes(' · ');
  sub.sort((a, b) => a[0].localeCompare(b[0])).forEach(([k, n, b, ds]) => { const w = dt(k).getDay(); if (b ? ds.some(d => dt(d).getDay() === 0 || two(d)) : (w === 0 || w === 6 || two(k) && !/연휴|설날|추석/.test(h[k]) && h[k].startsWith(n))) h[free(addD(k, 1))] = n + ' 대체공휴일'; });
  return holC[y] = h;
}
const holiday = k => holidays(+k.slice(0, 4))[k] || '';
/* 우리나라 가운데(북위 36.5, 동경 127.8)에서 본 해 뜨고 지는 때. 몇 분은 다를 수 있다 */
function sun(k) { const n = gap(k.slice(0, 4) + '-01-01', k) + 1, B = 2 * Math.PI * (n - 81) / 365, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), de = 23.45 * Math.sin(B) * Math.PI / 180, la = 36.5 * Math.PI / 180, noon = 720 + 4 * (135 - 127.8) - eq, w = Math.acos(clamp((Math.sin(-.0145) - Math.sin(la) * Math.sin(de)) / (Math.cos(la) * Math.cos(de)), -1, 1)) * 180 / Math.PI * 4; return { rise: Math.round(noon - w), noon: Math.round(noon), set: Math.round(noon + w) }; }
