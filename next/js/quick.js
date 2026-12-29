/* 한 줄로 적기와 찾기: "내일 3시 치과", "점심 9천원", "기분 4 산책", "집중 50분"을 알맞은 곳에 넣는다 */
const LCATS = { expense: [['food', '식비'], ['transport', '교통'], ['fixed', '고정비'], ['sub', '구독'], ['leisure', '여가'], ['living', '생활'], ['shopping', '쇼핑'], ['medical', '의료'], ['edu', '교육'], ['etc', '기타']], income: [['salary', '급여'], ['parttime', '알바'], ['bonus', '보너스'], ['interest', '이자'], ['allowance', '용돈'], ['etc', '기타']], transfer: [['save', '저축'], ['account', '계좌이체'], ['etc', '기타']] };
const catsOf = t => LCATS[t].concat(db.ledger.cats.filter(c => c.type === t).map(c => [c.id, c.label]));
const catName = (t, id) => (catsOf(t).find(c => c[0] === id) || [0, '기타'])[1];
const CAT_WORDS = [['food', /점심|저녁|아침|밥|커피|카페|간식|배달|치킨|피자|라면|마트|편의점|빵|술|회식|고기|국밥|김밥|버거|음료|디저트|떡볶이|족발|초밥|스타벅스|배민|쿠팡이츠|식당|gs25|cu\b|세븐일레븐|이마트|홈플러스/i], ['transport', /택시|버스|지하철|기차|ktx|srt|주유|기름|주차|톨비|하이패스|교통|항공|비행기|카카오t|쏘카/i], ['sub', /넷플릭스|유튜브|구독|멜론|스포티파이|디즈니|티빙|왓챠|아이클라우드|멤버십/i], ['fixed', /월세|관리비|전기세|가스비|수도|통신비|보험|휴대폰 요금|인터넷/], ['shopping', /옷|신발|쿠팡|쇼핑|올리브영|화장품|가방|네이버페이|무신사|선물/], ['leisure', /영화|공연|전시|게임|노래방|피시방|pc방|콘서트|여행|숙소|볼링/i], ['medical', /병원|약국|약값|치과|진료|영양제|안과|피부과/], ['edu', /책|강의|학원|시험|교재|인강|문제집/], ['living', /다이소|세제|휴지|미용실|세탁|생필품/]];
const INC_WORDS = [['parttime', /알바|주휴/], ['salary', /월급|급여/], ['bonus', /보너스|상여/], ['interest', /이자|배당/], ['allowance', /용돈/]];
function guessCat(t, type = 'expense') {
  const s = t.trim(); if (!s) return type === 'expense' ? 'food' : 'etc'; const mine = catsOf(type).find(c => c[1] !== '기타' && s.includes(c[1])); if (mine) return mine[0];
  const past = db.ledger.tx.filter(x => x.type === type && x.memo === s).pop(); if (past) return past.category;
  const h = (type === 'income' ? INC_WORDS : CAT_WORDS).find(w => w[1].test(s)); return h ? h[0] : 'etc';
}
const ECATS = { work: '업무', personal: '개인', study: '공부', health: '건강', church: '교회', other: '기타' };
const guessEv = t => (Object.entries({ church: /예배|교회|큐티|찬양|목장|구역|셀모임|성경|심방/, health: /병원|치과|진료|헬스|운동|필라테스|러닝|검진|요가/, study: /공부|시험|강의|수업|스터디|과제|학원/, work: /회의|미팅|출근|근무|면접|마감|알바|발표|보고/, personal: /생일|약속|저녁|점심|여행|데이트|친구|가족|모임|영화/ }).find(e => e[1].test(t)) || ['other'])[0];
function readMoney(s) {
  let m = /(\d[\d,]*(?:\.\d+)?)\s*만\s*(?:(\d+(?:\.\d+)?)\s*천)?\s*(?:(\d{1,4})(?=\s*원))?\s*원?/.exec(s);
  if (m) return { v: Math.round(+m[1].replace(/,/g, '') * 1e4 + (+m[2] || 0) * 1e3 + (+m[3] || 0)), src: m[0] };
  m = /(\d+(?:\.\d+)?)\s*천\s*(?:(\d{1,3})(?=\s*원))?\s*원?/.exec(s); if (m) return { v: Math.round(+m[1] * 1e3 + (+m[2] || 0)), src: m[0] };
  m = /(\d[\d,]*)\s*원/.exec(s); if (m) return { v: +m[1].replace(/,/g, ''), src: m[0] };
  m = /(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{4,8})(?=\s|$)/.exec(s); if (m && !/^(19|20)\d\d$/.test(m[1])) return { v: +m[1].replace(/,/g, ''), src: m[0] };
  return null;
}
const NUMW = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
function readTime(s) {
  s = s.replace(/(열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시(?!간)/g, (m, w) => NUMW[w] + '시');
  const one = '(오전|오후|아침|점심|낮|저녁|밤|새벽)?\\s*(\\d{1,2})\\s*(?::\\s*(\\d{2})|시(?!간)\\s*(?:(\\d{1,2})\\s*분|(반))?)';
  const m = new RegExp(one + '(?:\\s*(?:부터|~|-|에서)\\s*' + one + '\\s*(?:까지)?)?').exec(s); if (!m) return null;
  const conv = (p, h, mi, base) => { h = +h; if (h > 24 || mi > 59) return null; if (/오후|저녁|밤|낮|점심/.test(p || '') && h < 12) { if (!(p === '밤' && h < 5) && !(/낮|점심/.test(p) && h === 11)) h += 12; } else if (/오전|새벽|아침/.test(p || '') && h === 12) h = 0; else if (!p && base == null && h >= 1 && h <= 7) h += 12; else if (!p && base != null && h * 60 + mi <= base && h < 12) h += 12; return (h % 24) * 60 + mi; };
  const a = conv(m[1], m[2], +(m[3] || m[4] || (m[5] ? 30 : 0))); if (a == null) return null;
  const b = m[7] ? conv(m[6], m[7], +(m[8] || m[9] || (m[10] ? 30 : 0)), a) : null;
  return { s: m2hm(a), e: b != null && b > a ? m2hm(b) : '', src: m[0], text: s };
}
function readDate(s) {
  const t = TD(), W = '([월화수목금토일])'; let m; const out = (d, src) => ({ d, src });
  if ((m = /그저께|그제/.exec(s))) return out(addD(t, -2), m[0]); if ((m = /어제/.exec(s))) return out(addD(t, -1), m[0]);
  if ((m = /내일\s*모레|모레/.exec(s))) return out(addD(t, 2), m[0]); if ((m = /글피/.exec(s))) return out(addD(t, 3), m[0]);
  if ((m = /내일/.exec(s))) return out(addD(t, 1), m[0]); if ((m = /오늘/.exec(s))) return out(t, m[0]);
  if ((m = /(\d{1,3})\s*일\s*(?:뒤|후)/.exec(s))) return out(addD(t, +m[1]), m[0]); if ((m = /(\d{1,2})\s*주\s*(?:뒤|후)/.exec(s))) return out(addD(t, +m[1] * 7), m[0]);
  if ((m = /(?:(20\d\d)\s*[년./-]\s*)?(\d{1,2})\s*(?:월\s*|[/.-])(\d{1,2})\s*일?(?!\d|:|천|만|원)/.exec(s)) && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) {
    const y = +(m[1] || t.slice(0, 4)); let k = y + '-' + pad(m[2]) + '-' + pad(m[3]); if (!m[1] && gap(t, k) < -60) k = y + 1 + k.slice(4); return out(k, m[0]);
  }
  if ((m = new RegExp('(다다음\\s*주|다음\\s*주|담주|이번\\s*주|지난\\s*주)\\s*' + W + '(?:요일)?').exec(s))) { const n = /다다음/.test(m[1]) ? 14 : /다음|담/.test(m[1]) ? 7 : /지난/.test(m[1]) ? -7 : 0; return out(addD(mon(t), n + '월화수목금토일'.indexOf(m[2])), m[0]); }
  if ((m = new RegExp(W + '요일').exec(s))) return out(addD(t, (WD.indexOf(m[1]) - dt(t).getDay() + 7) % 7), m[0]);
  if ((m = /(?:^|\s)(\d{1,2})일(?=\s|에|$)/.exec(s)) && +m[1] >= 1 && +m[1] <= 31) { const n = new Date(); return out(key(new Date(n.getFullYear(), n.getMonth() + (+m[1] < n.getDate() ? 1 : 0), +m[1])), m[0]); }
  return null;
}
function readRepeat(s) {
  let m; if ((m = /매주\s*([월화수목금토일](?:\s*[,·]?\s*[월화수목금토일](?![가-힣]))*)(?:요일)?(?=\s|$|에)/.exec(s))) return { r: 'weekly', wd: [...m[1].replace(/[^월화수목금토일]/g, '')].map(c => WD.indexOf(c)), src: m[0] };
  if ((m = /평일(?:마다|에)?/.exec(s))) return { r: 'weekly', wd: [1, 2, 3, 4, 5], src: m[0] }; if ((m = /주말마다/.exec(s))) return { r: 'weekly', wd: [0, 6], src: m[0] };
  if ((m = /매주/.exec(s))) return { r: 'weekly', src: m[0] }; if ((m = /(?:매달|매월)\s*(?:(\d{1,2})\s*일)?/.exec(s))) return { r: 'monthly', day: +m[1] || 0, src: m[0] };
  if ((m = /매년|해마다/.exec(s))) return { r: 'yearly', src: m[0] }; if ((m = /매일|날마다/.exec(s))) return { r: 'daily', src: m[0] };
  return null;
}
const tidy = s => s.replace(/\s+/g, ' ').replace(/^\s*(?:에|부터|까지|에는|은|는)\s+/, '').replace(/\s*(?:사기로|에 썼(?:어|음|다)|썼(?:어|음|다)|결제(?:했어|함)?|추가(?:해\s*줘)?|기록(?:해\s*줘)?)\s*$/, '').replace(/^[\s,·:-]+|[\s,·:-]+$/g, '').trim();
function quick(text) {
  const raw = text.trim(); let s = raw, m; if (!s) return null;
  if ((m = /^(?:메모|노트)\s*[:：]?\s+/.exec(s)) || /\n/.test(s)) return { kind: 'memo', text: s.slice(m ? m[0].length : 0) };
  if ((m = /^기분\s*([1-5])\s*점?(?=\s|$)\s*/.exec(s))) return { kind: 'mood', score: +m[1], text: s.slice(m[0].length) };
  if ((m = /^집중\s*(\d{1,3})\s*분?(?=\s|$)\s*/.exec(s)) && +m[1] >= 1 && +m[1] <= 180) return { kind: 'focus', min: +m[1], text: s.slice(m[0].length) };
  if ((m = /^할\s*일\s*[:：]?\s+/.exec(s))) { s = s.slice(m[0].length); const da = readDate(s); if (da) s = s.replace(da.src, ' '); return { kind: 'todo', text: tidy(s) || raw, d: da ? da.d : '' }; }
  const dd = /디데이|d-?day/i.exec(s); if (dd) s = s.replace(dd[0], ' ');
  const rp = readRepeat(s); if (rp) s = s.replace(rp.src, ' ');
  const mo = readMoney(s); if (mo) s = s.replace(mo.src, ' ');
  const da = readDate(s); if (da) s = s.replace(da.src, ' ');
  const ti = readTime(s); if (ti && !mo) s = ti.text.replace(ti.src, ' ');
  const name = tidy(s), d = da ? da.d : TD();
  if (mo) {
    if (rp && rp.r === 'monthly') return { kind: 'fixed', text: name || '고정지출', amt: mo.v, day: rp.day || (da ? +da.d.slice(8) : new Date().getDate()) };
    if (/월급|급여|입금|용돈|수입|알바비|환급|보너스|이자|받(?:음|았)/.test(raw)) return { kind: 'income', text: name || '수입', amt: mo.v, d, cat: guessCat(raw, 'income') };
    return { kind: 'spend', text: name, amt: mo.v, d, cat: guessCat(name) };
  }
  if (dd) return { kind: 'dday', text: name || '디데이', d };
  if (rp) { let k = d; if (rp.wd && !da) k = range(7, i => addD(TD(), i)).find(x => rp.wd.includes(dt(x).getDay())); if (rp.r === 'monthly' && rp.day) { const n = new Date(); k = key(new Date(n.getFullYear(), n.getMonth() + (rp.day < n.getDate() ? 1 : 0), rp.day)); } return { kind: 'event', text: name || '일정', d: k, s: ti ? ti.s : '', e: ti ? ti.e : '', r: rp.r, wd: rp.wd || [] }; }
  if (ti) return { kind: 'event', text: name || '일정', d: da || mins(ti.s) > nowM() ? d : addD(d, 1), s: ti.s, e: ti.e, r: 'none' };
  if (da && /생일|여행|시험|면접|결혼식|개강|종강|휴가|기념일/.test(name)) return { kind: 'event', text: name, d, s: '', e: '', r: 'none' };
  if (raw.length > 45 && !da) return { kind: 'memo', text: raw };
  return { kind: 'todo', text: name || raw, d: da ? da.d : '' };
}
const KINDS = [['todo', '할 일'], ['event', '일정'], ['spend', '지출'], ['income', '수입'], ['memo', '노트']];
const RPT = { none: '반복 안 함', daily: '매일', weekly: '매주', monthly: '매달', yearly: '매년' };
const rptText = e => e.repeat === 'weekly' && arr(e.wd).length ? (e.wd.slice().sort().join() === '1,2,3,4,5' ? '평일마다' : '매주 ' + e.wd.map(x => WD[x]).join('·')) : e.lunar ? '매년 음력' : RPT[e.repeat] || '';
function quickLine(q) {
  const w = q.d ? dayName(q.d) : '';
  return { todo: () => ['할 일', w], event: () => ['일정', q.r && q.r !== 'none' ? rptText({ repeat: q.r, wd: q.wd }) : w, q.s && ko(q.s) + (q.e ? '부터 ' + ko(q.e) : '')], dday: () => ['디데이', w], spend: () => ['지출', w, catName('expense', q.cat), won(q.amt)], income: () => ['수입', w, won(q.amt)], fixed: () => ['고정지출', '매달 ' + q.day + '일', won(q.amt)], memo: () => ['노트'], mood: () => ['감정', q.score + '점'], focus: () => ['집중 시작', q.min + '분'] }[q.kind]().filter(Boolean).join(' · ');
}
const KICON = { todo: 'check', event: 'calendar', dday: 'calendar', spend: 'ledger', income: 'ledger', fixed: 'ledger', memo: 'notes', mood: 'mood', focus: 'focus' };
function quickSave(q) {
  const t = q.text;
  if (q.kind === 'todo') { addTask(t, q.d); save('focus'); }
  if (q.kind === 'event') { db.calendar.events.push(FIX.ev({ id: uid('ev'), title: t, date: q.d, allDay: !q.s, start: q.s || '09:00', end: q.e || (q.s ? m2hm(Math.min(1439, mins(q.s) + 60)) : '10:00'), category: guessEv(t), repeat: q.r || 'none', wd: q.wd || [] })); save('calendar'); }
  if (q.kind === 'dday') { db.calendar.ddays.push({ id: uid('dd'), title: t, day: q.d, type: 'to' }); save('calendar'); }
  if (q.kind === 'spend' || q.kind === 'income') { const ty = q.kind === 'spend' ? 'expense' : 'income'; db.ledger.tx.push({ id: uid('tx'), type: ty, amount: q.amt, category: q.cat || guessCat(t, ty), method: ty === 'income' ? 'account' : lastMethod(), date: q.d, memo: t, fixedId: null }); save('ledger'); }
  if (q.kind === 'fixed') { db.ledger.fixed.push({ id: uid('fx'), name: t, amount: q.amt, category: guessCat(t) === 'etc' ? 'fixed' : guessCat(t), method: 'account', day: q.day, active: true }); save('ledger'); }
  if (q.kind === 'memo') { const i = t.indexOf('\n'); newNote({ title: i > 0 ? t.slice(0, i).slice(0, 80) : '', body: i > 0 ? t.slice(i + 1) : t }); }
  if (q.kind === 'mood') { addMood(q.score, [], '', t); }
  if (q.kind === 'focus') { if (t) { const x = db.focus.tasks.find(k => k.title === t && !k.done) || addTask(t, ''); db.focus.activeTaskId = x.id; } fcQuick(q.min); }
}

/* 찾기와 적기를 한 칸에서 */
const CMDS = [
  ['새 노트', 'notes', () => { go('notes'); A.nnew(); }, '메모 쓰기 new note'], ['새 일정', 'calendar', () => A.evnew(TD()), 'event 약속'], ['지출 적기', 'ledger', () => A.txnew(), '가계부 돈'], ['집중 시작', 'focus', () => fcQuick(), '타이머 뽀모도로 focus'], ['지금 기분 적기', 'mood', () => go('mood'), '감정'],
  ['숨 고르기', 'mood', () => A.breath(), '호흡 명상'], ['암기 카드', 'cards', () => A.study(), '외우기 플래시카드 단어'], ['1분 타자', 'typing', () => { go('typing'); PICK.tpm('time'); }, '타이핑 연습'], ['빈 시간 보내기', 'calendar', () => A.free(), '약속 잡기 가능한 시간'], ['백업 파일 받기', 'down', () => A.backup(), 'export 내보내기'], ['설정', 'gear', () => A.settings(), '테마 다크 색 글자']
];
let fRows = [], fSel = 0;
A.find = v => {
  if (sheetOn() && $('#fq')) return closeSheet();
  sheet('찾거나 적기', '<form data-f="find" autocomplete="off"><div class="fq">' + ic('search') + '<textarea id="fq" rows="1" maxlength="2000" data-in="find" placeholder="내일 3시 치과 · 점심 9천원 · 노트 제목" enterkeyhint="go" aria-label="찾거나 적기"></textarea></div></form><div id="fo"></div>', { cls: 'finder' });
  const t = $('#fq'); t.value = typeof v === 'string' ? v : ''; t.onkeydown = e => {
    if (e.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fSel = (fSel + (e.key === 'ArrowDown' ? 1 : -1) + fRows.length) % Math.max(1, fRows.length); fPaint(); }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); FM.find(); }
  }; fSel = 0; findNow(); setTimeout(() => { t.focus(); }, 60);
};
IN.find = (v, t) => { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; fSel = 0; findNow(); };
FM.find = () => { const r = fRows[fSel]; if (r) r.run(); };
A.frow = v => { fSel = +v; FM.find(); };
const mark = (s, q) => { s = String(s || ''); const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s.slice(0, 70)) : (i > 18 ? '…' : '') + esc(s.slice(Math.max(0, i - 18), i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length, i + 60)); };
function findNow() {
  const raw = $('#fq').value, q = raw.trim().toLowerCase(); fRows = []; const add = (g, i, t, s, run, end) => fRows.push({ g, i, t, s, run, end });
  const then = f => () => { closeSheet(); f(); };
  if (q) {
    const sv = p => () => { closeSheet(); if (p.kind === 'focus') return quickSave(p); withUndo({ todo: 'focus', event: 'calendar', dday: 'calendar', spend: 'ledger', income: 'ledger', fixed: 'ledger', memo: 'notes', mood: 'mood' }[p.kind], () => quickSave(p), (p.text || quickLine(p)).split('\n')[0].slice(0, 18) + ' · ' + quickLine(p)); };
    const p = quick(raw), cand = [p]; if (p.kind === 'todo') cand.push({ kind: 'memo', text: raw.trim() }); if (p.kind === 'memo' && !/\n/.test(raw)) cand.push({ kind: 'todo', text: raw.trim(), d: '' }); if (p.kind === 'event') cand.push({ kind: 'todo', text: p.text, d: p.d }); if (p.kind === 'spend') cand.push({ kind: 'income', text: p.text, amt: p.amt, d: p.d, cat: 'etc' });
    const hits = findAll(q), first = hits.length && p.kind === 'todo' && !p.d && q.length < 12 ? hits : [];
    first.forEach(h => add('찾은 것', h.i, h.t, h.s, then(h.run), h.end)); cand.forEach(x => add('적기', KICON[x.kind], esc((x.text || quickLine(x)).split('\n')[0].slice(0, 40)), quickLine(x), sv(x)));
    if (!first.length) hits.forEach(h => add('찾은 것', h.i, h.t, h.s, then(h.run), h.end));
  }
  CMDS.concat(ORDER.map(m => [NAMES[m], m, () => go(m), ''])).filter(c => !q || (c[0] + ' ' + c[3]).toLowerCase().includes(q)).forEach(c => add('바로 가기', c[1], esc(c[0]), '', then(c[2])));
  fSel = Math.min(fSel, Math.max(0, fRows.length - 1)); fPaint();
}
function fPaint() { let g = ''; $('#fo').innerHTML = fRows.map((r, i) => (r.g !== g ? (g = r.g, '<h3>' + g + '</h3>') : '') + '<button type="button" class="frow" data-a="frow" data-v="' + i + '" aria-selected="' + (i === fSel) + '">' + ic(r.i) + '<b>' + r.t + '</b><small>' + (r.s || '') + '</small></button>').join(''); const e = $('#fo [aria-selected=true]'); if (e && fSel && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }
function findAll(q) {
  const has = s => String(s || '').toLowerCase().includes(q), o = [];
  db.notes.notes.filter(n => has(n.title) || has(n.body) || has(n.tags.join(' ')) || has(n.folder)).sort((a, b) => has(b.title) - has(a.title) || b.updatedAt - a.updatedAt).slice(0, 8).forEach(n => o.push({ i: 'notes', t: mark(n.title || firstLine(n) || '제목 없는 노트', q), s: has(n.title) ? esc(n.folder) : mark(n.body.replace(/\s+/g, ' '), q), run: () => { go('notes'); openNote(n.id); } }));
  db.calendar.events.filter(e => has(e.title) || has(e.memo)).slice(-60).map(e => [nextOcc(e) || e.date, e]).sort((a, b) => Math.abs(gap(TD(), a[0])) - Math.abs(gap(TD(), b[0]))).slice(0, 8).forEach(([d, e]) => o.push({ i: 'calendar', t: mark(e.title, q), s: dayName(d) + (e.allDay ? '' : ' ' + ko(e.start)), run: () => { calPick(d); go('calendar'); A.ev(e.id + '/' + d); } }));
  db.focus.tasks.filter(t => has(t.title)).slice(0, 6).forEach(t => o.push({ i: 'check', t: mark(t.title, q), s: t.done ? '끝냄' : t.due ? dayName(t.due) : '할 일', run: () => { go('focus'); A.task(t.id); } }));
  const tx = db.ledger.tx.filter(t => has(t.memo) || has(catName(t.type, t.category))).sort((a, b) => b.date.localeCompare(a.date)); if (tx.length > 1) { const out = tx.filter(t => t.type === 'expense'); o.push({ i: 'ledger', t: '‘' + esc(q) + '’ 지출 ' + out.length + '건', s: won(sum(out, t => t.amount)), run: () => { lgFind(q); go('ledger'); } }); }
  tx.slice(0, 6).forEach(t => o.push({ i: 'ledger', t: mark(t.memo || catName(t.type, t.category), q), s: dayName(t.date) + ' · ' + won(t.amount), run: () => { lgMonth(t.date); go('ledger'); A.tx(t.id); } }));
  db.mood.entries.filter(m => has(m.cause) || has(m.note) || has(m.tags.join(' '))).slice(-40).reverse().slice(0, 5).forEach(m => o.push({ i: 'mood', t: mark(m.note || m.cause || m.tags.join(' '), q), s: dayName(m.date) + ' · ' + m.score + '점', run: () => { go('mood'); A.md(m.id); } }));
  db.calendar.ddays.filter(d => has(d.title)).forEach(d => o.push({ i: 'calendar', t: mark(d.title, q), s: ddText(d), run: () => { go('calendar'); A.dd(d.id); } }));
  return o;
}
