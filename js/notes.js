/* 노트 */
const FOLD0 = ['미분류', '설교 노트', '아이디어', '공부'];
FIX.note = n => ({ id: n.id || uid('n'), title: String(n.title || ''), body: String(n.body || ''), folder: n.folder || '미분류', tags: arr(n.tags).filter(Boolean).map(String), pinned: !!n.pinned, fav: !!n.fav, bookmarks: arr(n.bookmarks).filter(b => b && b.time).map(b => ({ id: b.id || uid('bm'), time: String(b.time), label: String(b.label || '') })), createdAt: n.createdAt || Date.now(), updatedAt: n.updatedAt || n.createdAt || Date.now(), srs: obj(n.srs) });
FIX.notes = o => { o.notes = arr(o.notes).filter(n => n && typeof n === 'object').map(FIX.note); o.folders = arr(o.folders).length ? o.folders.map(String) : FOLD0.slice(); if (!o.folders.includes('미분류')) o.folders.unshift('미분류'); o.trash = arr(o.trash).filter(n => n && n.del > Date.now() - 30 * DAY); o.activeId = o.activeId || null; o.mode = ['edit', 'split', 'read'].includes(o.mode) ? o.mode : 'edit'; o.sort = o.sort || 'edit'; return o; };
const NQ = { f: 'all', q: '', bm: false, cut: false };
const note = id => db.notes.notes.find(n => n.id === id), act = () => note(db.notes.activeId);
const plain = b => String(b || '').replace(/```[\s\S]*?```/g, ' ').replace(/^\s*[-*+]\s+(?!\[)/gm, '').replace(/^\s*[-*+]\s+\[[ xX]\]\s*/gm, '').replace(/[#>*_`~|\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
const firstLine = n => plain(n.body.split('\n').find(l => l.trim()) || '').slice(0, 60), nTitle = n => n.title.trim() || firstLine(n) || '제목 없는 노트';
function newNote(o) { const n = FIX.note(Object.assign({ id: uid('n'), folder: '미분류' }, o)); db.notes.notes.unshift(n); save('notes'); return n; }
function noteList() {
  const S = db.notes, q = NQ.q.trim().toLowerCase(), c = { edit: (a, b) => b.updatedAt - a.updatedAt, make: (a, b) => b.createdAt - a.createdAt, name: (a, b) => nTitle(a).localeCompare(nTitle(b), 'ko') }[S.sort];
  return S.notes.filter(n => (NQ.f === 'all' || NQ.f === '*fav' && n.fav || NQ.f[0] === '#' && n.tags.includes(NQ.f.slice(1)) || n.folder === NQ.f) && (!q || (n.title + ' ' + n.body + ' ' + n.tags.join(' ') + ' ' + n.folder).toLowerCase().includes(q))).sort((a, b) => b.pinned - a.pinned || c(a, b));
}
/* 마크다운 */
function mdIn(line) {
  const code = []; let s = esc(line).replace(/`([^`]+)`/g, (_, c) => '\u0000' + (code.push(c) - 1) + '\u0000');
  s = s.replace(/\[\[([^\]\n]+)\]\]/g, (_, t) => '<button type="button" class="wl' + (byTitle(un(t)) ? '' : ' no') + '" data-a="wiki" data-v="' + t + '">' + t + '</button>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>').replace(/==([^=\n]+)==/g, '<mark>$1</mark>').replace(/\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g, '<span class="tc">$1</span>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + code[+i] + '</code>');
}
const un = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const byTitle = t => db.notes.notes.find(n => n.title.trim() === t.trim());
function mdOut(src) {
  const L = String(src || '').replace(/\r\n?/g, '\n').split('\n'), out = []; let i = 0, para = []; if (!src || !src.trim()) return '';
  const flush = () => { if (para.length) out.push('<p>' + para.map(mdIn).join('<br>') + '</p>'); para = []; }, T = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/, U = /^(\s*)[-*+]\s+(.*)$/, N = /^(\s*)\d+[.)]\s+(.*)$/;
  const items = (re, tag) => { const o = []; while (i < L.length) { const t = T.exec(L[i]); if (tag === 'task' ? !t : t || !re.exec(L[i])) break; const m = tag === 'task' ? t : re.exec(L[i]), dep = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), st = dep ? ' style="margin-left:' + dep * 1.3 + 'em"' : ''; o.push(tag === 'task' ? '<li class="task' + (/x/i.test(m[2]) ? ' done' : '') + '"' + st + '><button type="button" data-a="ntick" data-v="' + i + '" aria-label="체크">' + ic('check') + '</button><span>' + mdIn(m[3]) + '</span></li>' : '<li' + st + '>' + mdIn(m[2]) + '</li>'); i++; } return o.join(''); };
  while (i < L.length) {
    const l = L[i]; let m;
    if (/^```/.test(l)) { flush(); const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(esc(L[i++])); i++; out.push('<pre><code>' + b.join('\n') + '</code></pre>'); continue; }
    if (!l.trim()) { flush(); i++; continue; }
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { flush(); const n = Math.min(3, m[1].length); out.push('<h' + n + ' id="ln' + i + '">' + mdIn(m[2]) + '</h' + n + '>'); i++; continue; }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^\s*>\s?/.test(l)) { flush(); const q = []; while (i < L.length && /^\s*>\s?/.test(L[i])) q.push(mdIn(L[i++].replace(/^\s*>\s?/, ''))); out.push('<blockquote>' + q.join('<br>') + '</blockquote>'); continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) { flush(); const row = (s, t) => '<tr>' + s.trim().slice(1, -1).split('|').map(c => '<' + t + '>' + mdIn(c.trim()) + '</' + t + '>').join('') + '</tr>'; let h = row(l, 'th'); i += 2; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) h += row(L[i++], 'td'); out.push('<div class="tbw"><table>' + h + '</table></div>'); continue; }
    if (T.test(l)) { flush(); out.push('<ul class="tasks">' + items(T, 'task') + '</ul>'); continue; }
    if (U.test(l)) { flush(); out.push('<ul>' + items(U, 'ul') + '</ul>'); continue; }
    if (N.test(l)) { flush(); out.push('<ol>' + items(N, 'ol') + '</ol>'); continue; }
    if ((m = /^(.+?)\s+::\s+(.+)$/.exec(l))) { flush(); out.push('<div class="qa"><b>' + mdIn(m[1]) + '</b><span>' + mdIn(m[2]) + '</span></div>'); i++; continue; }
    para.push(l); i++;
  }
  flush(); return out.join('');
}

/* 화면 */
HEAD.notes = () => '<button class="ib" data-a="nmenu" aria-label="더보기">' + ic('more') + '</button><button class="ib pri" data-a="nnew" aria-label="새 노트">' + ic('plus') + '</button>';
const nRow = n => { const q = NQ.q.trim().toLowerCase(), t = (n.body.match(/^\s*[-*+]\s+\[[ xX]\]/gm) || []), dn = t.filter(x => /x/i.test(x)).length; return '<button class="nrow" data-a="nopen" data-v="' + n.id + '" aria-current="' + (n.id === db.notes.activeId) + '"><b>' + (q ? mark(nTitle(n), q) : esc(nTitle(n))) + (n.pinned ? ic('pin') : '') + (n.fav ? ic('star', 'st') : '') + '</b><span>' + (q ? mark(plain(n.body), q) : esc(plain(n.title.trim() ? n.body : n.body.split('\n').slice(1).join(' ')).slice(0, 90))) + '</span><small>' + rel(n.updatedAt) + (n.folder !== '미분류' ? ' · ' + esc(n.folder) : '') + (t.length ? ' · ' + dn + '/' + t.length : '') + n.tags.slice(0, 2).map(x => ' #' + esc(x)).join('') + '</small></button>'; };
const rel = t => { const d = gap(key(new Date(t)), TD()); return d === 0 ? hm(t) : d === 1 ? '어제' : (new Date(t).getFullYear() !== new Date().getFullYear() ? new Date(t).getFullYear() + '. ' : '') + (new Date(t).getMonth() + 1) + '. ' + new Date(t).getDate(); };
const nList = () => { const L = noteList(); return L.map(nRow).join('') || '<p class="nil">' + (db.notes.notes.length ? '맞는 노트가 없어요' : '첫 노트를 적어 보세요') + '</p>' + (db.notes.notes.length ? '' : '<div class="tpls">' + TPL.slice(0, 5).map((t, i) => '<button data-a="tpl" data-v="' + i + '">' + t[0] + '</button>').join('') + '</div>'); };
V.notes = () => {
  const S = db.notes, cnt = f => S.notes.filter(n => n.folder === f).length, tags = [...new Set(S.notes.flatMap(n => n.tags))].slice(0, 12), chip = (v, n, c) => '<button data-a="nfold" data-v="' + esc(v) + '" aria-pressed="' + (NQ.f === v) + '">' + n + (c ? '<i>' + c + '</i>' : '') + '</button>';
  return '<div class="split2"><aside><label class="srch">' + ic('search') + '<input type="search" data-in="nq" placeholder="노트 찾기" value="' + esc(NQ.q) + '"></label><div class="chips" data-keepx="nf">' + chip('all', '전체', S.notes.length) + (S.notes.some(n => n.fav) ? chip('*fav', '즐겨찾기') : '') + S.folders.filter(f => cnt(f) || !FOLD0.includes(f)).map(f => chip(f, esc(f), cnt(f))).join('') + tags.map(t => chip('#' + t, '#' + esc(t))).join('') + '</div><div class="nlist" id="nl">' + nList() + '</div></aside><section class="ned" id="ned">' + (act() && !phoneNotes() ? editor(act()) : '<div class="blank">' + ic('notes') + '<p>' + (S.notes.length ? '왼쪽에서 노트를 골라 주세요' : '') + '</p></div>') + '</section></div>';
};
const phoneNotes = () => window.innerWidth < 760;
AFTER.notes = () => { if (!phoneNotes()) bindEd(); };
IN.nq = v => { NQ.q = v; $('#nl').innerHTML = nList(); };
A.nfold = v => { NQ.f = NQ.f === v ? 'all' : v; render(); };
function openNote(id) { db.notes.activeId = id; save('notes'); NQ.bm = false; if (phoneNotes()) openPage({ id: 'note', cls: 'pnote', title: () => '', tools: () => edTools(act()), html: () => act() ? editor(act()) : '', after: bindEd, leave: () => { edFlush(); if (act() && !act().title.trim() && !act().body.trim()) { db.notes.notes = db.notes.notes.filter(n => n !== act()); save('notes'); } } }); else { if (cur !== 'notes') go('notes'); render(); const e = $('#nB'); if (e) $('.nrow[aria-current=true]') && $('.nrow[aria-current=true]').scrollIntoView({ block: 'nearest' }); } }
A.nopen = id => { edFlush(); openNote(id); };
A.nnew = () => { edFlush(); const n = newNote({ folder: NQ.f !== 'all' && !/^[*#]/.test(NQ.f) ? NQ.f : '미분류', tags: NQ.f[0] === '#' ? [NQ.f.slice(1)] : [] }); NQ.q = ''; if (db.notes.mode === 'read') db.notes.mode = 'edit'; openNote(n.id); const t = $('#nT'); if (t) t.focus(); };
const edTools = n => n ? '<button class="ib" data-a="npin" aria-pressed="' + n.pinned + '" aria-label="맨 위에 두기">' + ic('pin') + '</button><button class="ib" data-a="nfav" aria-pressed="' + n.fav + '" aria-label="즐겨찾기">' + ic('star') + '</button><button class="ib" data-a="nread" aria-label="넓게 읽기">' + ic('expand') + '</button><button class="ib" data-a="nmore" aria-label="더보기">' + ic('more') + '</button>' : '';
const TB = [['h', '제목', '<b>H</b>'], ['b', '굵게', '<b>B</b>'], ['m', '형광펜', '<mark>가</mark>'], ['t', '체크', ic('check')], ['u', '목록', ic('list')], ['q', '인용', '❝'], ['c', '코드', '&lt;/&gt;'], ['l', '노트 잇기', '[[ ]]'], ['k', '암기 카드', ic('cards')], ['d', '오늘 날짜', ic('calendar')]];
function editor(n) {
  const m = db.notes.mode, back = n.title.trim() ? db.notes.notes.filter(x => x !== n && x.body.includes('[[' + n.title.trim() + ']]')) : [];
  return (phoneNotes() ? '' : '<div class="edt"><span class="sv" id="nS"></span><span class="sp"></span>' + edTools(n) + '</div>') + '<input id="nT" class="nt" data-in="nT" maxlength="120" placeholder="제목" value="' + esc(n.title) + '" aria-label="제목"><div class="nm"><button data-a="nfolder">' + ic('folder') + esc(n.folder) + '</button><button data-a="ntags">' + (n.tags.length ? n.tags.map(t => '#' + esc(t)).join(' ') : '# 태그') + '</button><button data-a="nbm" aria-pressed="' + NQ.bm + '">' + ic('clock') + '시간 표시' + (n.bookmarks.length ? ' ' + n.bookmarks.length : '') + '</button></div>' +
    '<div class="etb' + (m === 'read' ? ' rd' : '') + '">' + seg('nmode', [['edit', '쓰기'], ['split', '나란히'], ['read', '보기']], m, 'sm') + '<div class="tb" data-keepx="tb">' + TB.map(([v, l, h]) => '<button type="button" data-a="nfmt" data-v="' + v + '" title="' + l + '" aria-label="' + l + '">' + h + '</button>').join('') + '</div></div>' + (NQ.bm ? '<div id="bmP">' + bmHtml(n) + '</div>' : '') +
    '<div class="ews m-' + m + '"><textarea id="nB" data-in="nB" spellcheck="false" placeholder="적어 보세요.  / 를 치면 넣을 것이 나와요" aria-label="내용">' + esc(n.body) + '</textarea><div id="nP" class="md">' + (mdOut(n.body) || '<p class="nil">내용이 없어요</p>') + '</div></div><div id="slash" hidden></div>' +
    (back.length ? '<div class="backl"><h3>이 노트를 가리키는 노트</h3>' + back.map(x => '<button data-a="nopen" data-v="' + x.id + '">' + ic('link') + esc(nTitle(x)) + '</button>').join('') + '</div>' : '') + '<p class="cnt" id="nC">' + cntText(n) + '</p>';
}
const cntText = n => { const b = n.body.replace(/\s/g, '').length; return nf(b) + '자' + (b > 700 ? ' · 읽는 데 ' + Math.max(1, Math.round(b / 500)) + '분' : '') + (qaOf(n).length ? ' · 암기 카드 ' + qaOf(n).length + '장' : ''); };
PICK.nmode = v => { edFlush(); db.notes.mode = v; save('notes'); render(); };
let edT = 0;
function edFlush() { if (edT) { clearTimeout(edT); edT = 0; save('notes'); } }
function edSave() { const n = act(); if (!n) return; n.updatedAt = Date.now(); const s = $('#nS'); if (s) s.textContent = '저장 중'; clearTimeout(edT); edT = setTimeout(() => { edT = 0; save('notes'); const e = $('#nS'); if (e) e.textContent = '저장됨'; const l = $('#nl'); if (l) l.innerHTML = nList(); }, 350); }
window.addEventListener('pagehide', edFlush); document.addEventListener('visibilitychange', () => { if (document.hidden) edFlush(); });
IN.nT = v => { const n = act(); if (n) { n.title = v; edSave(); } };
IN.nB = (v, t) => { const n = act(); if (!n) return; n.body = v; edSave(); if (db.notes.mode !== 'edit') $('#nP').innerHTML = mdOut(v); $('#nC').textContent = cntText(n); slash(t); grow(); };
/* 휴대폰에서는 글 칸이 글만큼 늘어나 화면 전체가 하나로 굴러간다 */
function grow() { const t = $('#nB'); if (!t || db.notes.mode === 'read') return; if (phoneNotes() || db.notes.mode === 'edit') { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight + 4, phoneNotes() ? 320 : 420) + 'px'; } else t.style.height = ''; }
function bindEd() {
  const t = $('#nB'); if (!t) return; grow();
  t.onkeydown = e => {
    if (e.isComposing) return; const L = () => { const s = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1; return [s, t.value.slice(s, t.selectionStart)]; };
    if (e.key === 'Enter' && !e.shiftKey && t.selectionStart === t.selectionEnd) {
      const [s, l] = L(), m = /^(\s*)([-*+]\s+(?:\[[ xX]\]\s+)?|(\d+)([.)])\s+|>\s?)(.*)$/.exec(l); if (!m) return; e.preventDefault();
      if (!m[5].trim()) put(t, s, t.selectionStart, ''); else put(t, t.selectionStart, t.selectionStart, '\n' + m[1] + (m[3] ? +m[3] + 1 + m[4] + ' ' : m[2].replace(/\[[xX]\]/, '[ ]')));
    }
    if (e.key === 'Tab') { const [s, l] = L(); if (/^\s*([-*+]|\d+[.)])\s/.test(l)) { e.preventDefault(); const p = t.selectionStart; if (e.shiftKey) { if (/^ {2}/.test(l)) { put(t, s, s + 2, ''); t.setSelectionRange(p - 2, p - 2); } } else { put(t, s, s, '  '); t.setSelectionRange(p + 2, p + 2); } } }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); A.nfmt('b'); }
  };
}
/* 되돌리기(Ctrl+Z)가 살아 있도록 브라우저의 글 넣기를 먼저 쓴다 */
function put(t, a, b, s) { t.focus(); t.setSelectionRange(a, b); let k = false; try { k = document.execCommand(s ? 'insertText' : 'delete', false, s); } catch (e) { } if (!k || (s && t.value.slice(a, a + s.length) !== s)) { t.value = t.value.slice(0, a) + s + t.value.slice(b); t.setSelectionRange(a + s.length, a + s.length); } IN.nB(t.value, t); }
A.nfmt = v => {
  const t = $('#nB'); if (!t) return; if (db.notes.mode === 'read') { PICK.nmode('edit'); return A.nfmt(v); } const a = t.selectionStart, b = t.selectionEnd, x = t.value.slice(a, b), wrap = (l, r, ph) => { const s = x || ph; put(t, a, b, l + s + r); t.setSelectionRange(a + l.length, a + l.length + s.length); };
  const line = p => { const s = t.value.lastIndexOf('\n', a - 1) + 1, ls1 = t.value.slice(s, b).split('\n'), all = ls1.every(l => l.startsWith(p)); put(t, s, b, ls1.map(l => all ? l.slice(p.length) : p + l.replace(/^(#{1,4}\s|[-*+]\s(\[[ xX]\]\s)?|>\s)/, '')).join('\n')); };
  ({ h: () => line('## '), b: () => wrap('**', '**', '굵게'), m: () => wrap('==', '==', '형광펜'), t: () => line('- [ ] '), u: () => line('- '), q: () => line('> '), c: () => x.includes('\n') ? wrap('```\n', '\n```', '') : wrap('`', '`', '코드'), l: () => x ? wrap('[[', ']]', '') : linkPick(), k: () => { const s = (a && t.value[a - 1] !== '\n' ? '\n' : '') + '앞면 :: 뒷면'; put(t, b, b, s); t.setSelectionRange(b + s.length - 8, b + s.length - 6); }, d: () => put(t, a, b, mdw(TD())) })[v]();
};
function linkPick() { sheet('노트 잇기', '<div class="list">' + db.notes.notes.filter(n => n !== act() && n.title.trim()).slice(0, 40).map(n => '<button class="row" data-a="lkput" data-v="' + n.id + '"><span class="rb"><b>' + esc(n.title) + '</b></span></button>').join('') + '</div>' + (db.notes.notes.length < 2 ? '<p class="nil">이을 노트가 아직 없어요</p>' : '')); }
A.lkput = id => { closeSheet(); const t = $('#nB'); put(t, t.selectionStart, t.selectionEnd, '[[' + note(id).title.trim() + ']]'); };
A.wiki = v => { const n = byTitle(v); edFlush(); closeFull(); if (n) openNote(n.id); else { const m = newNote({ title: v, folder: act() ? act().folder : '미분류' }); openNote(m.id); toast('새 노트를 만들었어요'); } };
A.ntick = (v, t) => { const n = act(), L = n.body.split('\n'); if (!L[v]) return; L[v] = L[v].replace(/\[([ xX])\]/, (_, c) => c === ' ' ? '[x]' : '[ ]'); n.body = L.join('\n'); t.parentNode.classList.toggle('done'); const e = $('#nB'); if (e) e.value = n.body; edSave(); };
/* '/' 로 넣기 */
const SL = [['체크', '- [ ] '], ['제목', '## '], ['목록', '- '], ['인용', '> '], ['표', '| 이름 | 내용 |\n| --- | --- |\n|  |  |'], ['코드', '```\n\n```'], ['암기 카드', '앞면 :: 뒷면'], ['선', '---\n'], ['오늘', () => mdw(TD())], ['지금', () => '[' + hm(Date.now()) + '] ']];
function slash(t) { const s = $('#slash'), l = t.value.slice(t.value.lastIndexOf('\n', t.selectionStart - 1) + 1, t.selectionStart), m = /^\/([가-힣ㄱ-ㅎa-z ]{0,8})$/.exec(l); if (!m) { s.hidden = true; return; } const L = SL.filter(x => x[0].includes(m[1].replace(/[ㄱ-ㅎ]$/, ''))); s.hidden = !L.length; s.innerHTML = L.map(x => '<button type="button" data-a="slput" data-v="' + SL.indexOf(x) + '">' + x[0] + '</button>').join(''); }
A.slput = v => { const t = $('#nB'), s = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1, x = SL[v][1]; put(t, s, t.selectionStart, typeof x === 'function' ? x() : x); $('#slash').hidden = true; if (SL[v][0] === '코드') t.setSelectionRange(s + 4, s + 4); };
A.npin = () => { const n = act(); n.pinned = !n.pinned; save('notes'); render(); }; A.nfav = () => { const n = act(); n.fav = !n.fav; save('notes'); render(); };
/* 폴더와 태그 */
A.nfolder = () => { const n = act(); sheet('폴더', seg('nfs', db.notes.folders.map(f => [f, esc(f)]), n.folder, 'wrap') + '<form class="addrow" data-f="nfadd"><input id="nfN" maxlength="24" placeholder="새 폴더"><button class="btn">추가</button></form>'); };
PICK.nfs = v => { act().folder = v; save('notes'); closeSheet(); render(); };
FM.nfadd = () => { const v = inp('nfN'); if (!v) return; if (!db.notes.folders.includes(v)) db.notes.folders.push(v); if (act() && page || act() && $('#nB')) act().folder = v; save('notes'); closeSheet(); render(); };
A.ntags = () => { const n = act(), all = [...new Set(db.notes.notes.flatMap(x => x.tags))]; sheet('태그', '<form data-f="ntags"><input class="in" id="ntI" value="' + esc(n.tags.join(', ')) + '" placeholder="설교, 큐티" autocomplete="off">' + (all.length ? seg('ntp', all.slice(0, 24).map(t => [t, '#' + esc(t)]), n.tags, 'wrap many') : '') + '<button class="btn pri wide">확인</button></form>', { focus: '#ntI' }); };
const tagList = v => [...new Set(v.split(/[,#]/).map(t => t.trim()).filter(Boolean))].slice(0, 12);
PICK.ntp = v => { const L = tagList(inp('ntI')); $('#ntI').value = (L.includes(v) ? L.filter(t => t !== v) : L.concat(v)).join(', '); };
FM.ntags = () => { act().tags = tagList(inp('ntI')); save('notes'); closeSheet(); render(); };
/* 노트 하나에 할 수 있는 일 */
A.nmore = () => { const n = act(), td = openTasks(n), mk = (a, i, t) => '<button class="row" data-a="' + a + '">' + ic(i) + '<span class="rb"><b>' + t + '</b></span></button>'; edFlush(); sheet(nTitle(n), '<div class="list">' + (td.length ? mk('ntodo', 'check', '체크 안 한 ' + td.length + '개를 할 일로 보내기') : '') + (qaOf(n).length ? mk('nstudy', 'cards', '암기 카드 ' + qaOf(n).length + '장 외우기') : '') + mk('nout', 'list', '차례 보기') + ('speechSynthesis' in window ? mk('nsay', 'sound', '소리로 듣기') : '') + mk('ntype', 'typing', '이 글로 타자 연습') + mk('ndup', 'copy', '똑같이 하나 더') + mk('nshare', 'share', '글로 보내기') + mk('nmd', 'down', '파일(.md)로 받기') + mk('nprint', 'print', '인쇄 · PDF') + mk('ndel', 'bin', '지우기') + '</div>'); };
const openTasks = n => (n.body.match(/^\s*[-*+]\s+\[ \]\s+.+$/gm) || []).map(l => l.replace(/^\s*[-*+]\s+\[ \]\s+/, '').trim());
A.ntodo = () => { const L = openTasks(act()).filter(t => !db.focus.tasks.some(x => x.title === t && !x.done)); closeSheet(); if (!L.length) return toast('이미 다 할 일에 있어요'); withUndo('focus', () => L.reverse().forEach(t => addTask(t, '')), '할 일 ' + L.length + '개를 넣었어요'); };
A.nout = () => { const H = act().body.split('\n').map((l, i) => [/^(#{1,4})\s+(.*)$/.exec(l), i]).filter(x => x[0]); sheet('차례', H.length ? '<div class="list">' + H.map(([m, i]) => '<button class="row" data-a="nto" data-v="' + i + '" style="padding-left:' + (m[1].length * 14) + 'px"><span class="rb"><b>' + esc(m[2]) + '</b></span></button>').join('') + '</div>' : '<p class="nil">제목(##)을 넣으면 차례가 생겨요</p>'); };
A.nto = v => { closeSheet(); const t = $('#nB'), L = act().body.split('\n'), p = sum(L.slice(0, v), l => l.length + 1); const h = $('#ln' + v); if (db.notes.mode !== 'edit' && h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (db.notes.mode !== 'read') { t.focus(); t.setSelectionRange(p, p + L[v].length); const y = t.scrollHeight * v / L.length; if (t.scrollHeight > t.clientHeight + 8) t.scrollTop = y - 60; else $('#view').scrollTop = t.offsetTop + y - 80; } };
A.ndup = () => { const n = act(); closeSheet(); const m = newNote({ title: nTitle(n) + ' 2', body: n.body, folder: n.folder, tags: n.tags.slice() }); openNote(m.id); };
const noteText = n => (n.title.trim() ? n.title.trim() + '\n\n' : '') + n.body, fname = s => (s.replace(/[\\/:*?"<>|\n]/g, ' ').trim().slice(0, 40) || '노트');
A.nshare = () => { closeSheet(); shareText(noteText(act())); }; A.nmd = () => { closeSheet(); const n = act(); giveFile(fname(nTitle(n)) + '.md', '# ' + nTitle(n) + '\n\n' + n.body); };
A.nprint = () => { closeSheet(); A.nread(); setTimeout(() => window.print(), 200); };
A.ndel = () => { const n = act(); closeSheet(); const p = page; page = null; withUndo('notes', () => { db.notes.notes = db.notes.notes.filter(x => x !== n); db.notes.trash.unshift(Object.assign({ del: Date.now() }, n)); const L = noteList(); db.notes.activeId = p || !L.length ? null : L[0].id; }, '노트를 지웠어요'); };
A.nsay = () => { closeSheet(); const s = window.speechSynthesis; s.cancel(); const u = new SpeechSynthesisUtterance(plain(noteText(act())).slice(0, 8000)); u.lang = 'ko-KR'; u.onend = () => { if ($('#say')) $('#say').remove(); }; s.speak(u); if ($('#say')) $('#say').remove(); const b = document.createElement('button'); b.id = 'say'; b.dataset.a = 'saystop'; b.innerHTML = ic('stop') + '그만 읽기'; document.body.append(b); };
A.saystop = (v, t) => { window.speechSynthesis.cancel(); t.remove(); };
A.nread = () => { const n = act(); if (!n) return; edFlush(); const z = clamp(num(parse(ls.get(PRE + 'reader.fs'), 18), 18), 14, 30); openFull('<div class="rbar"><button class="ib" data-a="fullx" aria-label="닫기">' + ic('x') + '</button><span class="sp"></span><button class="ib" data-a="rfs" data-v="-1" aria-label="글자 작게"><small>가</small></button><button class="ib" data-a="rfs" data-v="1" aria-label="글자 크게"><big>가</big></button></div><article class="reader" style="font-size:' + z + 'px"><h1>' + esc(nTitle(n)) + '</h1><div class="md">' + mdOut(n.body) + '</div></article>', 'read', render); };
A.rfs = v => { const z = clamp(num(parse(ls.get(PRE + 'reader.fs'), 18), 18) + +v, 14, 30); ls.set(PRE + 'reader.fs', String(z)); $('.reader').style.fontSize = z + 'px'; }; A.fullx = () => closeFull();
/* 시간 표시: 설교나 강의를 들으며 그때그때 시각을 찍는다 */
let sw0 = { t: 0, at: 0 }; const swNow = () => (sw0.t + (sw0.at ? Date.now() - sw0.at : 0)) / 1000, t2s = t => t.split(':').map(Number).reduce((a, x) => a * 60 + x, 0);
const bmHtml = n => '<div class="bmt"><b id="bmC">' + clock(swNow()) + '</b><button class="btn" data-a="bmrun">' + (sw0.at ? '멈춤' : swNow() ? '이어서' : '시계 시작') + '</button><button class="btn pri" data-a="bmadd">지금 시각 찍기</button>' + (swNow() ? '<button class="ib" data-a="bmzero" aria-label="처음부터">' + ic('reset') + '</button>' : '') + '</div>' + n.bookmarks.slice().sort((a, b) => t2s(a.time) - t2s(b.time)).map(b => '<div class="bmr"><button class="tc" data-a="bmgo" data-v="' + b.id + '">' + esc(b.time) + '</button><input data-in="bml" data-id="' + b.id + '" value="' + esc(b.label) + '" placeholder="한마디" maxlength="60"><button class="ib" data-a="bmdel" data-v="' + b.id + '" aria-label="지우기">' + ic('x') + '</button></div>').join('');
A.nbm = () => { NQ.bm = !NQ.bm; edFlush(); render(); };
const bmPaint = () => { const p = $('#bmP'); if (p) p.innerHTML = bmHtml(act()); };
A.bmrun = () => { if (sw0.at) { sw0.t += Date.now() - sw0.at; sw0.at = 0; } else sw0.at = Date.now(); bmPaint(); }; A.bmzero = () => { sw0 = { t: 0, at: 0 }; bmPaint(); };
setInterval(() => { const c = $('#bmC'); if (c && sw0.at) c.textContent = clock(swNow()); }, 500);
A.bmadd = () => { const n = act(), t = $('#nB'), tm = clock(swNow()), p = t.selectionEnd == null ? t.value.length : t.selectionEnd, at = t.value.indexOf('\n', p) < 0 ? t.value.length : t.value.indexOf('\n', p); n.bookmarks.push({ id: uid('bm'), time: tm, label: '' }); if (db.notes.mode === 'read') { n.body += (n.body ? '\n' : '') + '[' + tm + '] '; edSave(); $('#nP').innerHTML = mdOut(n.body); t.value = n.body; } else put(t, at, at, (at && t.value[at - 1] !== '\n' ? '\n' : '') + '[' + tm + '] '); save('notes'); bmPaint(); };
IN.bml = (v, t) => { const b = act().bookmarks.find(x => x.id === t.dataset.id); if (b) { b.label = v; edSave(); } };
A.bmdel = id => { act().bookmarks = act().bookmarks.filter(b => b.id !== id); save('notes'); bmPaint(); };
A.bmgo = id => { const b = act().bookmarks.find(x => x.id === id), i = act().body.indexOf('[' + b.time + ']'); if (i < 0) return toast('글 안에 [' + b.time + ']가 없어요'); if (db.notes.mode === 'read') { const e = $$('#nP .tc').find(x => x.textContent === b.time); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else { const t = $('#nB'); t.focus(); t.setSelectionRange(i, i + b.time.length + 2); } };
/* 틀, 정렬, 휴지통, 가져오기 */
const TPL = [['설교 노트', () => ({ title: mdw(TD()) + ' 설교', folder: '설교 노트', body: '본문: \n제목: \n\n## 들은 말씀\n- \n\n## 붙잡을 한 문장\n> \n\n## 이번 주에 할 것\n- [ ] ' })], ['회의', () => ({ title: mdw(TD()) + ' 회의', body: '함께한 사람: \n\n## 나온 이야기\n- \n\n## 정한 것\n- \n\n## 할 일\n- [ ] ' })], ['공부', () => ({ title: '', folder: '공부', body: '## 배운 것\n- \n\n## 외울 것\n앞면 :: 뒷면\n\n## 모르겠는 것\n- [ ] ' })], ['독서', () => ({ title: '', body: '지은이: \n\n## 밑줄\n> \n\n## 내 생각\n' })], ['하루 돌아보기', () => ({ title: mdw(TD()), body: '## 좋았던 것\n- \n\n## 아쉬웠던 것\n- \n\n## 내일 가장 먼저 할 것\n- [ ] ' })], ['면접 준비', () => ({ title: '', body: '회사: \n날짜: \n\n## 예상 질문\n1분 자기소개 :: \n지원한 이유 :: \n\n## 내가 물어볼 것\n- ' })], ['장보기', () => ({ title: '장보기', body: '- [ ] ' })]];
A.tpl = v => { closeSheet(); edFlush(); const n = newNote(TPL[v][1]()); if (!db.notes.folders.includes(n.folder)) n.folder = '미분류'; openNote(n.id); };
A.nmenu = () => { const S = db.notes, qa = S.notes.reduce((n, x) => n + qaOf(x).length, 0); sheet('노트', '<h3>틀로 시작</h3><div class="tpls">' + TPL.map((t, i) => '<button data-a="tpl" data-v="' + i + '">' + t[0] + '</button>').join('') + '</div><h3>차례</h3>' + seg('nsort', [['edit', '고친 순'], ['make', '만든 순'], ['name', '이름순']], S.sort) + '<div class="list mt">' + (qa ? '<button class="row" data-a="study">' + ic('cards') + '<span class="rb"><b>암기 카드</b></span><span class="am">' + qa + '장</span></button>' : '') + '<button class="row" data-a="folders">' + ic('folder') + '<span class="rb"><b>폴더 고치기</b></span></button><button class="row" data-a="nimp">' + ic('up') + '<span class="rb"><b>글 파일(.md .txt) 가져오기</b></span></button><button class="row" data-a="trash">' + ic('bin') + '<span class="rb"><b>휴지통</b></span><span class="am">' + S.trash.length + '</span></button></div>'); };
PICK.nsort = v => { db.notes.sort = v; save('notes'); render(); };
A.nimp = () => pickFile('.md,.txt,.markdown,text/plain', f => { const r = new FileReader(); r.onload = () => { const t = String(r.result).replace(/\r\n?/g, '\n'), m = /^#\s+(.+)\n+/.exec(t), n = newNote({ title: m ? m[1].trim() : f.name.replace(/\.\w+$/, ''), body: m ? t.slice(m[0].length) : t }); closeSheet(); openNote(n.id); }; r.readAsText(f); });
A.folders = () => sheet('폴더 고치기', '<div class="list">' + db.notes.folders.map((f, i) => '<div class="row"><span class="rb">' + (f === '미분류' ? '<b>미분류</b>' : '<input class="ghost" data-ch="fname" data-i="' + i + '" value="' + esc(f) + '" maxlength="24">') + '</span><span class="am">' + db.notes.notes.filter(n => n.folder === f).length + '</span>' + (f === '미분류' ? '' : '<button class="ib" data-a="fdel" data-v="' + esc(f) + '" aria-label="지우기">' + ic('bin') + '</button>') + '</div>').join('') + '</div><form class="addrow" data-f="nfadd2"><input id="nfN2" maxlength="24" placeholder="새 폴더"><button class="btn">추가</button></form><p class="hint">폴더를 지우면 노트는 미분류로 옮겨요</p>');
CH.fname = (v, t) => { const o = db.notes.folders[t.dataset.i]; v = v.trim(); if (!v || db.notes.folders.includes(v)) { t.value = o; return; } db.notes.folders[t.dataset.i] = v; db.notes.notes.forEach(n => { if (n.folder === o) n.folder = v; }); if (NQ.f === o) NQ.f = v; save('notes'); render(); };
FM.nfadd2 = () => { const v = inp('nfN2'); if (!v || db.notes.folders.includes(v)) return; db.notes.folders.push(v); save('notes'); render(); A.folders(); };
A.fdel = f => { withUndo('notes', () => { db.notes.notes.forEach(n => { if (n.folder === f) n.folder = '미분류'; }); db.notes.folders = db.notes.folders.filter(x => x !== f); if (NQ.f === f) NQ.f = 'all'; }, f + ' 폴더를 지웠어요'); A.folders(); };
A.trash = () => sheet('휴지통', db.notes.trash.length ? '<div class="list">' + db.notes.trash.map(n => '<div class="row"><span class="rb"><b>' + esc(nTitle(n)) + '</b><small>' + Math.max(1, 30 - Math.floor((Date.now() - n.del) / DAY)) + '일 뒤 없어져요</small></span><button class="btn" data-a="unbin" data-v="' + n.id + '">되살리기</button></div>').join('') + '</div><button class="btn bad wide" data-a="binall">비우기</button>' : '<p class="nil">비어 있어요</p>');
A.unbin = id => { const S = db.notes, n = S.trash.find(x => x.id === id); S.trash = S.trash.filter(x => x !== n); const m = FIX.note(n); S.notes.unshift(m); save('notes'); closeSheet(); go('notes'); openNote(m.id); }; A.binall = () => { closeSheet(); withUndo('notes', () => { db.notes.trash = []; }, '휴지통을 비웠어요'); };

/* 암기 카드: "앞면 :: 뒷면" 줄이 카드가 된다. 맞히면 1, 3, 7, 16, 35일 뒤에 다시 */
const GAPS = [0, 1, 3, 7, 16, 35, 70];
const qaOf = n => (n.body.match(/^.+?\s+::\s+.+$/gm) || []).map(l => { const i = l.indexOf(' :: '), j = l.search(/\s::\s/), k = i < 0 ? j : i; return { n, q: l.slice(0, k).replace(/^\s*[-*+]\s+/, '').trim(), a: l.slice(k + 3).trim() }; }).filter(c => c.q && c.a && !(c.q === '앞면' && c.a === '뒷면'));
const srs = c => c.n.srs[c.q] || { b: 0, d: TD() };
let st = null;
A.study = () => { closeSheet(); studyStart(db.notes.notes.flatMap(qaOf)); }; A.nstudy = () => { closeSheet(); studyStart(qaOf(act())); };
function studyStart(all) { if (!all.length) return sheet('암기 카드', '<p class="nil">노트에 <b>앞면 :: 뒷면</b>처럼 적으면 카드가 돼요</p>'); const due = all.filter(c => srs(c).d <= TD()); st = { all, L: (due.length ? due : all.slice()).map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]), i: 0, open: false, good: 0, extra: !due.length, again: 0 }; openFull('', 'study', () => { save('notes'); render(); }); stPaint(); }
function stPaint() {
  const f = $('#full'), c = st.L[st.i], x = '<div class="rbar"><button class="ib" data-a="fullx" aria-label="닫기">' + ic('x') + '</button><span class="sp"></span><b>' + Math.min(st.i + 1, st.L.length) + ' / ' + st.L.length + '</b></div>';
  if (!c) { const nx = st.all.map(k => srs(k).d).sort()[0]; f.innerHTML = x + '<div class="stend"><h2>' + st.good + '장을 외웠어요</h2><p>' + (nx > TD() ? '다음 카드는 ' + dayName(nx) + '에 나와요' : '') + '</p><button class="btn pri" data-a="fullx">닫기</button></div>'; return; }
  f.innerHTML = x + '<button class="flip" data-a="stflip"><small>' + esc(nTitle(c.n)) + '</small><b>' + mdIn(c.q) + '</b>' + (st.open ? '<hr><span>' + mdIn(c.a) + '</span>' : '<i>눌러서 답 보기</i>') + '</button><div class="btns">' + (st.open ? '<button class="btn" data-a="stans" data-v="0">모르겠어요</button><button class="btn pri" data-a="stans" data-v="1">외웠어요</button>' : '') + '</div>';
}
A.stflip = () => { st.open = !st.open; stPaint(); };
A.stans = v => { const c = st.L[st.i], s = srs(c); if (+v) { if (!st.extra || s.b < 1) { const b = Math.min(GAPS.length - 1, s.b + 1); c.n.srs[c.q] = { b, d: addD(TD(), GAPS[b]) }; } st.good++; } else { c.n.srs[c.q] = { b: 0, d: TD() }; if (st.L.length < 200) st.L.push(c); } st.i++; st.open = false; save('notes'); stPaint(); };
document.addEventListener('keydown', e => { if (!st || $('#full').className !== 'study' || !st.L[st.i]) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); st.open ? A.stans(1) : A.stflip(); } if (e.key === '1' && st.open) A.stans(0); if (e.key === '2' && st.open) A.stans(1); });
