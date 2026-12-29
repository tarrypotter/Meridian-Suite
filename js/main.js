/* 설정, 백업, 시작 */
const mqD = matchMedia('(prefers-color-scheme: dark)'), themeNow = () => { const t = parse(ls.get(PRE + 'theme'), ''); return t === 'dark' || t === 'light' ? t : 'system'; };
const ACC = [['line', '#EE5A24'], ['sea', '#1477D4'], ['leaf', '#12875A'], ['plum', '#8A4FD0'], ['rose', '#D63A6A'], ['ink', '#4B5563']];
function applyLook() { const t = themeNow(), d = t === 'dark' || t === 'system' && mqD.matches, r = document.documentElement; r.dataset.theme = d ? 'dark' : 'light'; r.dataset.acc = db.set.accent; r.style.setProperty('--z', db.set.size); const m = $('meta[name=theme-color]'); if (m) m.content = d ? '#0D0F13' : '#F2F3F5'; }
if (mqD.addEventListener) mqD.addEventListener('change', () => applyLook());
A.settings = () => {
  const s = db.set, d = s.backupAt ? Math.floor((Date.now() - s.backupAt) / DAY) : -1, cnt = [['노트', db.notes.notes.length], ['할 일', db.focus.tasks.length], ['일정', db.calendar.events.length], ['거래', db.ledger.tx.length], ['감정', db.mood.entries.length]].filter(x => x[1]);
  sheet('설정', '<h3>화면</h3>' + seg('theme', [['system', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']], themeNow()) + '<div class="accs" data-pick="acc">' + ACC.map(([k, c]) => '<button type="button" data-a="pick" data-v="' + k + '" style="--c:' + c + '" aria-pressed="' + (s.accent === k) + '" aria-label="색 ' + k + '"></button>').join('') + '</div>' + seg('zoom', [[.94, '작게'], [1, '보통'], [1.1, '크게'], [1.2, '더 크게']], s.size) +
    '<h3>아래 메뉴 세 칸<span>휴대폰</span></h3>' + seg('nav3', MODS.concat('look').map(m => [m, NAMES[m]]), s.nav, 'wrap many') + '<h3>백업<span>' + (d < 0 ? '아직 안 했어요' : d ? d + '일 전' : '오늘 했어요') + '</span></h3><div class="btns"><button class="btn" data-a="restore">불러오기</button><button class="btn pri" data-a="backup">백업 파일 받기</button></div><p class="hint l">기록은 이 기기에만 있어요. 휴대폰을 바꾸기 전에 꼭 받아 두세요.' + (cnt.length ? '<br>' + cnt.map(c => c[0] + ' ' + nf(c[1])).join(' · ') : '') + '</p>' +
    (standalone() ? '' : '<h3>앱으로 설치</h3><button class="btn wide" data-a="install">' + ic('down') + '홈 화면에 두기</button>') + (wide() ? '<h3>단축키</h3><p class="hint l"><kbd>' + (/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' K</kbd> 찾거나 적기 · <kbd>1</kbd>–<kbd>9</kbd> 메뉴 · <kbd>N</kbd> 새로 만들기 · <kbd>Esc</kbd> 닫기</p>' : '') + '<h3>기록</h3><button class="btn bad wide" data-a="wipe">모두 지우기</button><p class="hint">Meridian Suite ' + VER.replace(/\.0$/, '') + '</p>');
};
PICK.theme = v => { if (v === 'system') ls.del(PRE + 'theme'); else ls.set(PRE + 'theme', JSON.stringify(v)); applyLook(); }; PICK.acc = v => { db.set.accent = v; save('set'); applyLook(); }; PICK.zoom = v => { db.set.size = +v; save('set'); applyLook(); };
PICK.nav3 = (v, g) => { let n = db.set.nav.includes(v) ? db.set.nav.filter(x => x !== v) : db.set.nav.concat(v); if (n.length > 3) n = n.slice(-3); if (!n.length) n = [v]; db.set.nav = n; $$('button', g).forEach(b => b.setAttribute('aria-pressed', n.includes(b.dataset.v))); save('set'); bars(); render(); };
/* 백업: 예전 버전과 같은 파일 모양. 서로 불러올 수 있다 */
const dump = () => ({ app: 'meridian-suite', schema: 2, exportedAt: new Date().toISOString(), theme: document.documentElement.dataset.theme, modules: Object.fromEntries(MODS.map(m => [m, db[m]])), settings: db.set });
A.backup = async () => { edFlush(); const d = new Date(); const k = await giveFile('meridian-backup-' + key(d).replace(/-/g, '') + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json', JSON.stringify(dump(), null, 1), '백업 파일을 받았어요'); if (k) { db.set.backupAt = Date.now(); save('set'); if (sheetOn()) A.settings(); } };
A.restore = () => pickFile('.json,application/json', f => { const r = new FileReader(); r.onload = () => readBackup(String(r.result)); r.readAsText(f); });
function readBackup(t) {
  const o = parse(t, null), M = o && obj(o.modules), ns = o && o.app === 'meridian-suite' ? MODS.filter(m => M[m] && typeof M[m] === 'object') : []; if (!ns.length) return toast('Meridian 백업 파일이 아니에요'); const c = { notes: x => arr(x.notes).length, focus: x => arr(x.sessions).length, calendar: x => arr(x.events).length, ledger: x => arr(x.tx).length, typing: x => arr(x.records).length, mood: x => arr(x.entries).length };
  sheet('불러올까요?', '<p class="big2">' + (o.exportedAt ? dayName(key(new Date(o.exportedAt))) + ' 백업' : '백업') + '</p><p class="hint l">' + ns.filter(n => c[n] && c[n](M[n])).map(n => NAMES[n] + ' ' + c[n](M[n])).join(' · ') + '<br>지금 있는 기록이 이 내용으로 바뀌어요.</p><div class="btns"><button class="btn" data-close>그만두기</button><button class="btn pri" data-a="doRestore">바꾸기</button></div>');
  A.doRestore = () => { closeSheet(); noiseStop(); withUndo(ns, () => ns.forEach(n => { db[n] = FIX[n](obj(M[n])); }), '불러왔어요'); if (o.settings) { db.set = FIX.set(Object.assign({}, o.settings, { backupAt: db.set.backupAt })); save('set'); bars(); applyLook(); render(); } ty.L = []; };
}
A.wipe = () => sheet('모두 지울까요?', '<p class="hint l">노트, 할 일, 일정, 가계부, 감정 기록이 다 지워져요. 백업 파일이 없으면 되돌릴 수 없어요.</p><div class="btns"><button class="btn" data-a="backup">먼저 백업</button><button class="btn bad" data-a="wipe2">모두 지우기</button></div>'); A.wipe2 = () => { closeSheet(); noiseStop(); withUndo(MODS, () => MODS.forEach(m => { db[m] = FIX[m]({}); }), '모두 지웠어요'); };
/* 설치 */
let dp = null; const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; }); window.addEventListener('appinstalled', () => { dp = null; closeSheet(); toast('설치했어요'); });
A.install = () => { if (dp) { const e = dp; dp = null; e.prompt(); return; } const st1 = ios() ? ['Safari에서 이 주소를 열어요', '아래쪽 <b>공유</b> 단추를 눌러요', '<b>홈 화면에 추가</b>를 골라요'] : ['Chrome이나 Edge에서 열어요', '주소창의 설치 그림이나 메뉴(⋮)를 눌러요', '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 골라요']; sheet('홈 화면에 두기', '<ol class="steps">' + st1.map(x => '<li>' + x + '</li>').join('') + '</ol><button class="btn wide" data-a="cpurl">주소 복사</button>'); };
A.cpurl = async () => toast(await copy(APP_URL) ? '주소를 복사했어요' : APP_URL);

function bars() {
  $('#nav').innerHTML = '<div class="logo">' + '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.600"/><path d="M4.500 12h15" opacity=".4"/><path d="M12 2.500v19" class="a"/></svg>Meridian</div><button class="fnd" data-a="find">' + ic('search') + '<span>찾거나 적기</span><kbd>' + (/Mac/.test(navigator.platform || '') ? '⌘K' : 'Ctrl K') + '</kbd></button>' + ORDER.map(m => '<button data-go="' + m + '">' + ic(m) + '<span>' + NAMES[m] + '</span></button>').join('') + '<span class="sp"></span><button data-a="settings">' + ic('gear') + '<span>설정</span></button>';
  $('#bar').innerHTML = ['home', ...db.set.nav].map(m => '<button data-go="' + m + '">' + ic(m) + '<span>' + NAMES[m] + '</span></button>').join('') + '<button data-a="all">' + ic('all') + '<span>전체</span></button>';
}
A.all = () => sheet('전체', '<div class="allg">' + ORDER.map(m => '<button data-go="' + m + '">' + ic(m) + '<b>' + NAMES[m] + '</b></button>').join('') + '<button data-a="find">' + ic('search') + '<b>찾기</b></button><button data-a="study">' + ic('cards') + '<b>암기 카드</b></button><button data-a="settings">' + ic('gear') + '<b>설정</b></button></div>');
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (sheetOn() && $('#fq')) closeSheet(); else A.find(); return; } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && cur === 'notes') { e.preventDefault(); edFlush(); toast('저장했어요'); return; }
  if (e.key === 'Escape' && !e.isComposing) { if (sheetOn()) closeSheet(); else if (!$('#full').hidden) closeFull(); else if (page) closePage(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-a]')) { e.preventDefault(); e.target.click(); return; }
  if (typingNow() || e.metaKey || e.ctrlKey || e.altKey || sheetOn() || !$('#full').hidden) return; const i = +e.key; if (i >= 1 && i <= 9) go(ORDER[i - 1]); if (e.key === '/') { e.preventDefault(); A.find(); }
  if (e.key.toLowerCase() === 'n' || e.key === 'ㅜ') { e.preventDefault(); ({ notes: A.nnew, calendar: () => A.evnew(), ledger: () => A.txnew(), focus: () => { const t = $('#tN'); if (t) t.focus(); } }[cur] || (() => A.find()))(); }
  if (cur === 'focus' && e.key === ' ' && e.target === document.body) { e.preventDefault(); A.fcgo(); } if (cur === 'calendar' && /Arrow(Left|Right)/.test(e.key)) A.cmv(e.key === 'ArrowLeft' ? -1 : 1);
});
['gesturestart', 'dblclick'].forEach(t => document.addEventListener(t, e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }, { passive: false }));
let lw = window.innerWidth; window.addEventListener('resize', () => { const w = window.innerWidth; if (w === lw) return; const was = [lw < 640, lw < 760, lw >= 1000].join(); lw = w; if (was === [w < 640, w < 760, w >= 1000].join()) { if (cur === 'notes') grow(); return; } if (page && page.id === 'note' && !phoneNotes()) { edFlush(); page = null; cur = 'notes'; } if (!typingNow() || !phone()) render(); });

function start() {
  KEYS.forEach(loadOne); applyLook(); bars(); const q = new URLSearchParams(location.search), h = (location.hash || '').replace('#', ''); autoFixed();
  go(V[h] ? h : 'home', true); if (!V[h]) try { history.replaceState(history.state, '', location.pathname); } catch (e) { }
  navSync = backNav(depth, closeTop, () => { try { history.replaceState(history.state, '', cur === 'home' ? location.pathname : '#' + cur); } catch (e) { } });
  const tx = ['add', 'title', 'text', 'url'].map(k => q.get(k)).filter(Boolean).join('\n'); if (tx || q.has('add')) A.find(tx);
  window.addEventListener('hashchange', () => { const x = location.hash.replace('#', ''); if (V[x] && x !== cur) go(x); });
  if (navigator.storage && navigator.storage.persist && db.notes.notes.length + db.ledger.tx.length + db.calendar.events.length > 5) navigator.storage.persist().catch(() => { });
}
start();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { const had = !!navigator.serviceWorker.controller; let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re && !layer() && !typingNow() && !running()) { re = true; location.reload(); } }); navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); })).catch(() => { }); }
