/* Meridian Suite v2 — 01 Notes (멀티노트·큐티노트 스타일) */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'notes';
  var DEFAULT_FOLDERS = ['미분류', '설교 노트', '아이디어', '공부'];
  var state = { notes: [], folders: DEFAULT_FOLDERS.slice(), activeId: null, mode: 'split' };
  var ui = { folder: 'all', filter: 'all', query: '', noteView: 'list', bmOpen: false };
  var editorNoteId = null;
  var saveTimer = null;

  /* ---------- load / save ---------- */
  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object' && Array.isArray(d.notes)) {
      state.notes = d.notes.filter(function (n) { return n && typeof n === 'object'; }).map(normNote);
      state.folders = Array.isArray(d.folders) && d.folders.length ? d.folders.slice() : DEFAULT_FOLDERS.slice();
      if (state.folders.indexOf('미분류') === -1) state.folders.unshift('미분류');
      state.activeId = d.activeId || null;
      state.mode = ['edit', 'split', 'read'].indexOf(d.mode) !== -1 ? d.mode : 'split';
    }
  }
  function normNote(n) {
    return {
      id: n.id || MS.uid('n'),
      title: typeof n.title === 'string' ? n.title : '',
      body: typeof n.body === 'string' ? n.body : '',
      folder: typeof n.folder === 'string' && n.folder ? n.folder : '미분류',
      tags: Array.isArray(n.tags) ? n.tags.filter(Boolean).map(String) : [],
      pinned: !!n.pinned,
      fav: !!n.fav,
      bookmarks: Array.isArray(n.bookmarks) ? n.bookmarks.filter(function (b) { return b && b.time; }).map(function (b) {
        return { id: b.id || MS.uid('bm'), time: String(b.time), label: String(b.label || '') };
      }) : [],
      createdAt: n.createdAt || Date.now(),
      updatedAt: n.updatedAt || n.createdAt || Date.now()
    };
  }
  function save() {
    MS.store.set(KEY, { notes: state.notes, folders: state.folders, activeId: state.activeId, mode: state.mode });
  }
  function getNote(id) {
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) return state.notes[i];
    return null;
  }
  function activeNote() { return getNote(state.activeId); }

  /* ---------- markdown ---------- */
  function mdInline(line) {
    var codes = [];
    var s = esc(line);
    s = s.replace(/`([^`]+)`/g, function (_, c) { codes.push(c); return '\u0000C' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\[(\d{1,2}:\d{2}(?::\d{2})?)\]/g, '<span class="tc">$1</span>');
    s = s.replace(/\u0000C(\d+)\u0000/g, function (_, i) { return '<code>' + codes[Number(i)] + '</code>'; });
    return s;
  }
  function renderMd(src) {
    var text = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!text.trim()) return '<p class="md-empty">아직 내용이 없어요. 마크다운으로 적어 보세요.</p>';
    var lines = text.split('\n');
    var out = [], i = 0, para = [];
    function flushPara() {
      if (!para.length) return;
      out.push('<p>' + para.map(mdInline).join('<br>') + '</p>');
      para = [];
    }
    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        flushPara();
        var lang = line.slice(3).trim();
        var buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(esc(lines[i])); i++; }
        i++;
        out.push('<pre><code' + (lang ? ' class="lang-' + esc(lang.replace(/[^a-z0-9]/gi, '')) + '"' : '') + '>' + buf.join('\n') + '</code></pre>');
        continue;
      }
      if (!line.trim()) { flushPara(); i++; continue; }
      var h = /^(#{1,4})\s+(.*)$/.exec(line);
      if (h) {
        flushPara();
        var lv = Math.min(3, h[1].length);
        out.push('<h' + lv + '>' + mdInline(h[2]) + '</h' + lv + '>');
        i++; continue;
      }
      if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flushPara(); out.push('<hr>'); i++; continue; }
      if (/^\s*>\s?/.test(line)) {
        flushPara();
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(mdInline(lines[i].replace(/^\s*>\s?/, ''))); i++; }
        out.push('<blockquote>' + q.join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*[-*+]\s+\[[ xX]\]\s+/.test(line)) {
        flushPara();
        var tasks = [];
        while (i < lines.length && /^\s*[-*+]\s+\[[ xX]\]\s+/.test(lines[i])) {
          var tm = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(lines[i]);
          var done = tm[1].toLowerCase() === 'x';
          tasks.push('<li class="task' + (done ? ' done' : '') + '"><i></i><span>' + mdInline(tm[2]) + '</span></li>');
          i++;
        }
        out.push('<ul>' + tasks.join('') + '</ul>');
        continue;
      }
      if (/^\s*[-*+]\s+/.test(line)) {
        flushPara();
        var uls = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]) && !/^\s*[-*+]\s+\[[ xX]\]\s+/.test(lines[i])) {
          uls.push('<li>' + mdInline(lines[i].replace(/^\s*[-*+]\s+/, '')) + '</li>'); i++;
        }
        out.push('<ul>' + uls.join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        flushPara();
        var ols = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          ols.push('<li>' + mdInline(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>'); i++;
        }
        out.push('<ol>' + ols.join('') + '</ol>');
        continue;
      }
      para.push(line);
      i++;
    }
    flushPara();
    return out.join('\n');
  }

  /* ---------- helpers ---------- */
  function plainText(body) {
    return String(body || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[#>*_`~\-\[\]()]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function highlight(text, q) {
    var s = esc(text);
    if (!q) return s;
    var eq = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try { return s.replace(new RegExp(eq, 'gi'), function (m) { return '<mark>' + m + '</mark>'; }); } catch (e) { return s; }
  }
  function fmtRel(ts) {
    var d = new Date(ts || Date.now());
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return MS.pad2(d.getHours()) + ':' + MS.pad2(d.getMinutes());
    var y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return '어제';
    return (d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '.' : '') + (d.getMonth() + 1) + '.' + d.getDate();
  }
  function filteredNotes() {
    var q = ui.query.trim().toLowerCase();
    var list = state.notes.filter(function (n) {
      if (ui.folder !== 'all' && n.folder !== ui.folder) return false;
      if (ui.filter === 'fav' && !n.fav) return false;
      if (ui.filter === 'pinned' && !n.pinned) return false;
      if (q) {
        var hay = (n.title + ' ' + n.body + ' ' + n.tags.join(' ') + ' ' + n.folder).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return list;
  }

  /* ---------- render: folders ---------- */
  function renderFolders() {
    var host = $('#ntFolders');
    if (!host) return;
    var html = '';
    var total = state.notes.length;
    html += '<button type="button" class="nt-folder-chip' + (ui.folder === 'all' ? ' on' : '') + '" data-folder="all">전체 <em>' + total + '</em></button>';
    state.folders.forEach(function (f) {
      var count = state.notes.filter(function (n) { return n.folder === f; }).length;
      html += '<button type="button" class="nt-folder-chip' + (ui.folder === f ? ' on' : '') + '" data-folder="' + esc(f) + '">' + esc(f) + ' <em>' + count + '</em></button>';
    });
    html += '<button type="button" class="nt-folder-chip add" data-folder="__manage">＋ 폴더</button>';
    host.innerHTML = html;
  }

  /* ---------- render: list ---------- */
  function renderList() {
    var host = $('#ntList');
    if (!host) return;
    var list = filteredNotes();
    var q = ui.query.trim();
    $('#ntCount').textContent = (q || ui.folder !== 'all' || ui.filter !== 'all' ? '검색 ' : '') + list.length + '개의 노트';
    if (!list.length) {
      host.innerHTML = '<div class="nt-empty-list">' +
        (state.notes.length === 0 ? '아직 노트가 없어요.<br>‘새 노트’로 첫 생각을 적어 보세요.' : '조건에 맞는 노트가 없어요.<br>검색어나 필터를 바꿔 보세요.') + '</div>';
      return;
    }
    host.innerHTML = list.map(function (n) {
      var title = n.title.trim() || '제목 없는 노트';
      var snippet = plainText(n.body).slice(0, 110) || '내용 없음';
      var flags = '';
      if (n.pinned) flags += '<span class="nt-item-flag" title="핀 고정">' + MS.icon('pin') + '</span>';
      if (n.fav) flags += '<span class="nt-item-flag star" title="즐겨찾기">' + MS.icon('star') + '</span>';
      var tags = n.tags.slice(0, 3).map(function (t) { return '<span class="nt-tag">#' + highlight(t, q) + '</span>'; }).join('');
      return '<button type="button" class="nt-item' + (n.id === state.activeId ? ' active' : '') + '" data-id="' + n.id + '">' +
        '<span class="nt-item-top"><span class="nt-item-title">' + highlight(title, q) + '</span>' + flags + '</span>' +
        '<span class="nt-item-snip">' + (q ? highlight(snippet, q) : esc(snippet)) + '</span>' +
        '<span class="nt-item-meta"><span>' + esc(n.folder) + '</span><span>·</span><span>' + fmtRel(n.updatedAt) + '</span>' + tags + '</span>' +
        '</button>';
    }).join('');
  }

  /* ---------- render: editor ---------- */
  function setNoteView(v) {
    ui.noteView = v;
    var g = $('#ntGrid');
    if (g) g.setAttribute('data-note-view', v);
  }
  function fillFolderSelect(note) {
    var sel = $('#ntFolderSel');
    if (!sel) return;
    var folders = state.folders.slice();
    if (note && folders.indexOf(note.folder) === -1) folders.push(note.folder);
    sel.innerHTML = folders.map(function (f) {
      return '<option value="' + esc(f) + '"' + (note && note.folder === f ? ' selected' : '') + '>' + esc(f) + '</option>';
    }).join('');
  }
  function renderEditor(force) {
    var note = activeNote();
    var empty = $('#ntEmpty'), ed = $('#ntEditor');
    if (!note) {
      empty.hidden = false; ed.hidden = true;
      editorNoteId = null;
      $('#ntPreview').innerHTML = '';
      return;
    }
    empty.hidden = true; ed.hidden = false;
    if (force || editorNoteId !== note.id) {
      editorNoteId = note.id;
      $('#ntTitle').value = note.title;
      $('#ntBody').value = note.body;
      $('#ntTags').value = note.tags.join(', ');
      fillFolderSelect(note);
      setWorkspaceMode(state.mode);
      $('#ntSaved').textContent = '저장됨';
      $('#ntSaved').classList.remove('saving');
    }
    $('#ntPin').setAttribute('aria-pressed', note.pinned ? 'true' : 'false');
    $('#ntFav').setAttribute('aria-pressed', note.fav ? 'true' : 'false');
    $('#ntPreview').innerHTML = renderMd(note.body);
    renderBookmarks();
  }
  function setWorkspaceMode(mode) {
    state.mode = mode;
    var ws = $('#ntWorkspace');
    if (ws) ws.setAttribute('data-mode', mode);
    $$('#ntModeSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });
    if (mode !== 'edit') $('#ntPreview').innerHTML = renderMd(activeNote() ? activeNote().body : '');
  }

  /* ---------- render: bookmarks ---------- */
  function parseTimeLabel(str) {
    var s = String(str || '').trim();
    var m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (m) return MS.pad2(Math.min(99, Number(m[1]))) + ':' + MS.pad2(Math.min(59, Number(m[2])));
    m = /^(\d{1,2}):(\d{2}):(\d{2})$/.exec(s);
    if (m) return MS.pad2(Number(m[1])) + ':' + MS.pad2(Number(m[2])) + ':' + MS.pad2(Number(m[3]));
    m = /^(\d+)$/.exec(s);
    if (m) {
      var sec = Number(m[1]);
      var mm = Math.floor(sec / 60), ss = sec % 60;
      return MS.pad2(Math.min(99, mm)) + ':' + MS.pad2(ss);
    }
    return null;
  }
  function timeToSec(t) {
    var p = String(t || '0:0').split(':').map(Number);
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    if (p.length === 2) return p[0] * 60 + p[1];
    return p[0] || 0;
  }
  function secToTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return MS.pad2(Math.min(99, m)) + ':' + MS.pad2(s);
  }
  function renderBookmarks() {
    var note = activeNote();
    var box = $('#ntBookmarks');
    if (!box) return;
    box.hidden = !ui.bmOpen;
    $('#ntBookmarkToggle').setAttribute('aria-expanded', ui.bmOpen ? 'true' : 'false');
    if (!note) return;
    $('#ntBmCount').textContent = note.bookmarks.length;
    var list = $('#ntBmList');
    if (!note.bookmarks.length) {
      list.innerHTML = '<div class="nt-bm-empty">타임스탬프와 구간 메모를 추가하면 본문에 <span class="tc">00:00</span> 마커가 찍히고, 여기서 바로 그 위치로 이동할 수 있어요.</div>';
    } else {
      list.innerHTML = note.bookmarks.slice().sort(function (a, b) { return timeToSec(a.time) - timeToSec(b.time); }).map(function (b) {
        return '<div class="nt-bm-row" data-id="' + b.id + '">' +
          '<span class="tc">' + esc(b.time) + '</span>' +
          '<span class="nt-bm-label">' + esc(b.label || '구간 메모') + '</span>' +
          '<button type="button" data-act="jump">이동</button>' +
          '<button type="button" class="del" data-act="del" aria-label="북마크 삭제">삭제</button>' +
          '</div>';
      }).join('');
    }
    var timeInput = $('#ntBmTime');
    if (timeInput && !timeInput.value) {
      var maxSec = 0;
      note.bookmarks.forEach(function (b) { maxSec = Math.max(maxSec, timeToSec(b.time)); });
      timeInput.value = secToTime(note.bookmarks.length ? maxSec + 60 : 0);
    }
  }

  /* ---------- actions ---------- */
  function touchNote(note) { note.updatedAt = Date.now(); }
  function scheduleSave() {
    var s = $('#ntSaved');
    if (s) { s.textContent = '저장 중…'; s.classList.add('saving'); }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      save();
      var el = $('#ntSaved');
      if (el) { el.textContent = '저장됨 · ' + MS.nowHM(); el.classList.remove('saving'); }
    }, 420);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    save();
    var el = $('#ntSaved');
    if (el) { el.textContent = '저장됨 · ' + MS.nowHM(); el.classList.remove('saving'); }
  }
  function selectNote(id, opts) {
    if (state.activeId !== id) saveNow();
    state.activeId = id;
    save();
    setNoteView('editor');
    renderList();
    renderEditor(true);
    if (opts && opts.focusTitle) { try { $('#ntTitle').focus(); } catch (e) {} }
  }
  function createNote() {
    saveNow();
    var folder = ui.folder !== 'all' ? ui.folder : '미분류';
    var n = normNote({ id: MS.uid('n'), title: '', body: '', folder: folder, createdAt: Date.now(), updatedAt: Date.now() });
    state.notes.unshift(n);
    state.activeId = n.id;
    ui.folder = 'all'; ui.filter = 'all'; ui.query = '';
    $('#ntSearch').value = '';
    $('#ntSearchClear').hidden = true;
    save();
    renderFolders(); renderList();
    setNoteView('editor');
    renderEditor(true);
    try { $('#ntTitle').focus(); } catch (e) {}
    MS.toast('새 노트를 만들었어요');
  }
  function deleteActive() {
    var note = activeNote();
    if (!note) return;
    var title = note.title.trim() || '제목 없는 노트';
    MS.confirm({
      title: '노트를 삭제할까요?',
      body: '<b>' + esc(title) + '</b> 노트를 지웁니다. 이 작업은 되돌릴 수 없어요.',
      ok: '삭제', danger: true
    }).then(function (ok) {
      if (!ok) return;
      state.notes = state.notes.filter(function (n) { return n.id !== note.id; });
      state.activeId = state.notes.length ? filteredNotes()[0] ? filteredNotes()[0].id : state.notes[0].id : null;
      editorNoteId = null;
      save();
      renderFolders(); renderList(); renderEditor(true);
      setNoteView('list');
      MS.toast('노트를 삭제했어요');
    });
  }
  function openFolderManage() {
    function formHtml() {
      return '<div class="modal-head"><h2 id="modalTitle">폴더 관리</h2><button type="button" class="iconbtn" data-close><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button></div>' +
        '<div class="nt-bm-list" style="max-height:200px">' +
        state.folders.map(function (f) {
          var cnt = state.notes.filter(function (n) { return n.folder === f; }).length;
          return '<div class="nt-bm-row"><span class="nt-bm-label"><b>' + esc(f) + '</b> <small class="hint">' + cnt + '개 노트</small></span>' +
            (f === '미분류' ? '' : '<button type="button" class="del" data-del-folder="' + esc(f) + '">삭제</button>') + '</div>';
        }).join('') + '</div>' +
        '<div class="nt-bm-add" style="margin-top:12px"><input type="text" id="ntNewFolderName" placeholder="새 폴더 이름" maxlength="24" aria-label="새 폴더 이름"><button type="button" class="btn sm primary" id="ntAddFolderBtn"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>폴더 추가</button></div>' +
        '<p class="modal-note">폴더를 삭제하면 그 안의 노트는 ‘미분류’로 옮겨집니다.</p>';
    }
    function bind() {
      var box = $('#modalBox');
      box.querySelector('[data-close]').addEventListener('click', MS.closeModal);
      box.querySelector('#ntAddFolderBtn').addEventListener('click', function () {
        var inp = box.querySelector('#ntNewFolderName');
        var name = inp.value.trim();
        if (!name) { MS.toast('폴더 이름을 입력해 주세요', 'err'); inp.focus(); return; }
        if (state.folders.indexOf(name) !== -1) { MS.toast('이미 있는 폴더예요', 'err'); return; }
        state.folders.push(name);
        save();
        MS.openModal(formHtml(), {}); bind();
        MS.toast('폴더 ‘' + name + '’을(를) 추가했어요');
        renderFolders(); renderEditor();
      });
      $$('[data-del-folder]', box).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var f = btn.getAttribute('data-del-folder');
          state.notes.forEach(function (n) { if (n.folder === f) { n.folder = '미분류'; touchNote(n); } });
          state.folders = state.folders.filter(function (x) { return x !== f; });
          if (ui.folder === f) ui.folder = 'all';
          save();
          MS.openModal(formHtml(), {}); bind();
          renderFolders(); renderList(); renderEditor();
          MS.toast('폴더 ‘' + f + '’을(를) 삭제했어요');
        });
      });
      var inp = box.querySelector('#ntNewFolderName');
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('#ntAddFolderBtn').click(); } });
    }
    MS.openModal(formHtml(), {});
    bind();
  }
  function insertAtCursor(text, selectOffset) {
    var ta = $('#ntBody');
    var start = ta.selectionStart, end = ta.selectionEnd;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    var pos = start + text.length + (selectOffset || 0);
    ta.focus();
    try { ta.setSelectionRange(pos, pos); } catch (e) {}
    handleBodyInput();
  }
  function applyMd(kind) {
    var ta = $('#ntBody');
    var s = ta.selectionStart, e = ta.selectionEnd;
    var sel = ta.value.slice(s, e);
    var before = ta.value.slice(0, s), after = ta.value.slice(e);
    var out = sel || '', caret = null;
    function wrap(left, right, ph) {
      var inner = sel || ph;
      out = left + inner + right;
      caret = s + left.length + inner.length;
    }
    function prefixLines(prefix) {
      var base = before.lastIndexOf('\n') + 1;
      var chunk = ta.value.slice(base, e);
      var lines = chunk.split('\n').map(function (l) { return prefix + l; });
      var nbefore = ta.value.slice(0, base), nafter = ta.value.slice(e);
      ta.value = nbefore + lines.join('\n') + nafter;
      var pos = base + lines.join('\n').length;
      ta.focus(); try { ta.setSelectionRange(pos, pos); } catch (err) {}
      handleBodyInput();
      return true;
    }
    if (kind === 'h2') { if (prefixLines('## ')) return; }
    else if (kind === 'quote') { if (prefixLines('> ')) return; }
    else if (kind === 'ul') { if (prefixLines('- ')) return; }
    else if (kind === 'task') { if (prefixLines('- [ ] ')) return; }
    else if (kind === 'bold') wrap('**', '**', '굵은 글씨');
    else if (kind === 'italic') wrap('*', '*', '기울임');
    else if (kind === 'link') wrap('[', '](https://)', '링크 텍스트');
    else if (kind === 'code') {
      if (sel.indexOf('\n') !== -1) wrap('```\n', '\n```', '');
      else wrap('`', '`', 'code');
    }
    ta.value = before + out + after;
    ta.focus();
    var p = caret != null ? caret : s + out.length;
    try { ta.setSelectionRange(p, p); } catch (err) {}
    handleBodyInput();
  }
  function handleBodyInput() {
    var note = activeNote();
    if (!note) return;
    note.body = $('#ntBody').value;
    touchNote(note);
    $('#ntPreview').innerHTML = renderMd(note.body);
    scheduleSave();
    renderListDebounced();
  }
  var renderListDebounced = MS.debounce(function () { renderList(); }, 320);

  function addBookmark() {
    var note = activeNote();
    if (!note) return;
    var tIn = $('#ntBmTime'), lIn = $('#ntBmLabel');
    var time = parseTimeLabel(tIn.value);
    if (!time) { MS.toast('타임스탬프를 00:00 형식으로 입력해 주세요', 'err'); tIn.focus(); return; }
    var label = lIn.value.trim() || '구간 메모';
    var bm = { id: MS.uid('bm'), time: time, label: label };
    note.bookmarks.push(bm);
    var ta = $('#ntBody');
    var marker = '[' + time + '] ';
    var pos = ta.selectionStart == null ? note.body.length : ta.selectionStart;
    var before = note.body.slice(0, pos), after = note.body.slice(pos);
    var sep = before && !/\n$/.test(before) ? '\n' : '';
    note.body = before + sep + marker + after;
    touchNote(note);
    ta.value = note.body;
    var newPos = (before + sep + marker).length;
    try { ta.focus(); ta.setSelectionRange(newPos, newPos); } catch (e) {}
    $('#ntPreview').innerHTML = renderMd(note.body);
    lIn.value = '';
    tIn.value = '';
    saveNow();
    renderBookmarks(); renderList();
    MS.toast('타임스탬프 ' + time + ' 북마크를 추가했어요');
  }
  function jumpToBookmark(id) {
    var note = activeNote();
    if (!note) return;
    var bm = note.bookmarks.filter(function (b) { return b.id === id; })[0];
    if (!bm) return;
    var token = '[' + bm.time + ']';
    var idx = note.body.indexOf(token);
    if (idx === -1) {
      MS.toast('본문에 ' + token + ' 마커가 없어요', 'err');
      return;
    }
    var ta = $('#ntBody');
    if (state.mode !== 'edit') {
      var tcEls = $$('.tc', $('#ntPreview'));
      var target = null;
      for (var i = 0; i < tcEls.length; i++) if (tcEls[i].textContent === bm.time) { target = tcEls[i]; break; }
      if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (state.mode === 'read') { MS.toast(bm.time + ' 위치로 이동했어요'); return; }
    }
    var linesBefore = note.body.slice(0, idx).split('\n').length - 1;
    var totalLines = Math.max(1, note.body.split('\n').length);
    ta.scrollTop = Math.max(0, (linesBefore / totalLines) * ta.scrollHeight - 80);
    ta.focus();
    try { ta.setSelectionRange(idx, idx + token.length); } catch (e) {}
    MS.toast(bm.time + ' 위치로 이동했어요');
  }
  function removeBookmark(id) {
    var note = activeNote();
    if (!note) return;
    note.bookmarks = note.bookmarks.filter(function (b) { return b.id !== id; });
    touchNote(note);
    saveNow();
    renderBookmarks();
    MS.toast('북마크를 지웠어요');
  }

  /* ---------- focus reading overlay ---------- */
  var readerFs = 18;
  function openReader() {
    var note = activeNote();
    if (!note) return;
    $('#readTitle').textContent = note.title.trim() || '제목 없는 노트';
    $('#readContent').innerHTML = renderMd(note.body);
    var savedFs = MS.store.get('reader.fs', 18);
    readerFs = MS.clamp(Number(savedFs) || 18, 15, 26);
    $('#noteReadOverlay').style.setProperty('--reader-fs', readerFs + 'px');
    $('#noteReadOverlay').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeReader() {
    $('#noteReadOverlay').hidden = true;
    document.body.style.overflow = '';
  }
  function changeReaderFont(delta) {
    readerFs = MS.clamp(readerFs + delta, 15, 26);
    $('#noteReadOverlay').style.setProperty('--reader-fs', readerFs + 'px');
    MS.store.set('reader.fs', readerFs);
    MS.toast('읽기 글자 크기 ' + readerFs + 'px');
  }

  /* ---------- init ---------- */
  function init() {
    load();
    var search = $('#ntSearch');
    search.addEventListener('input', function () {
      ui.query = search.value;
      $('#ntSearchClear').hidden = !ui.query;
      renderList();
    });
    search.addEventListener('keydown', function (e) { if (e.key === 'Escape' && search.value) { search.value = ''; ui.query = ''; $('#ntSearchClear').hidden = true; renderList(); } });
    $('#ntSearchClear').addEventListener('click', function () { search.value = ''; ui.query = ''; this.hidden = true; renderList(); search.focus(); });
    $('#ntFolders').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-folder]');
      if (!btn) return;
      var f = btn.getAttribute('data-folder');
      if (f === '__manage') { openFolderManage(); return; }
      ui.folder = f;
      renderFolders(); renderList();
    });
    $('#ntFilterSeg').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      ui.filter = btn.getAttribute('data-filter');
      $$('button', this).forEach(function (b) { b.classList.toggle('on', b === btn); });
      renderList();
    });
    $('#ntList').addEventListener('click', function (e) {
      var item = e.target.closest('.nt-item');
      if (item) selectNote(item.getAttribute('data-id'));
    });
    $('#ntNew').addEventListener('click', createNote);
    $('#ntNewEmpty').addEventListener('click', createNote);
    $('#ntBack').addEventListener('click', function () { saveNow(); setNoteView('list'); });

    $('#ntTitle').addEventListener('input', function () {
      var note = activeNote(); if (!note) return;
      note.title = this.value;
      touchNote(note);
      scheduleSave();
      renderListDebounced();
    });
    $('#ntBody').addEventListener('input', handleBodyInput);
    $('#ntTags').addEventListener('input', function () {
      var note = activeNote(); if (!note) return;
      note.tags = this.value.split(',').map(function (t) { return t.trim().replace(/^#/, ''); }).filter(Boolean).slice(0, 12);
      touchNote(note);
      scheduleSave();
      renderListDebounced();
    });
    $('#ntFolderSel').addEventListener('change', function () {
      var note = activeNote(); if (!note) return;
      note.folder = this.value;
      touchNote(note);
      saveNow();
      renderFolders(); renderList();
      MS.toast('‘' + note.folder + '’ 폴더로 옮겼어요');
    });
    $('#ntPin').addEventListener('click', function () {
      var note = activeNote(); if (!note) return;
      note.pinned = !note.pinned; touchNote(note); saveNow();
      this.setAttribute('aria-pressed', note.pinned ? 'true' : 'false');
      renderList();
      MS.toast(note.pinned ? '노트를 상단에 핀 고정했어요' : '핀 고정을 해제했어요');
    });
    $('#ntFav').addEventListener('click', function () {
      var note = activeNote(); if (!note) return;
      note.fav = !note.fav; touchNote(note); saveNow();
      this.setAttribute('aria-pressed', note.fav ? 'true' : 'false');
      renderList();
      MS.toast(note.fav ? '즐겨찾기에 추가했어요' : '즐겨찾기에서 뺐어요');
    });
    $('#ntDelete').addEventListener('click', deleteActive);
    $('#ntRead').addEventListener('click', openReader);
    $('#ntModeSeg').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-mode]');
      if (!btn) return;
      setWorkspaceMode(btn.getAttribute('data-mode'));
      save();
    });
    $('#ntToolbar').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-md]');
      if (!btn) return;
      applyMd(btn.getAttribute('data-md'));
    });
    $('#ntBookmarkToggle').addEventListener('click', function () {
      ui.bmOpen = !ui.bmOpen;
      renderBookmarks();
      if (ui.bmOpen) { var l = $('#ntBmLabel'); if (l) { try { l.focus(); } catch (e) {} } }
    });
    $('#ntBmAdd').addEventListener('click', addBookmark);
    $('#ntBmLabel').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addBookmark(); } });
    $('#ntBmTime').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#ntBmLabel').focus(); } });
    $('#ntBmList').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var row = btn.closest('.nt-bm-row');
      if (!row) return;
      var id = row.getAttribute('data-id');
      if (btn.getAttribute('data-act') === 'jump') jumpToBookmark(id);
      else removeBookmark(id);
    });
    $('#readClose').addEventListener('click', closeReader);
    $('#readFontUp').addEventListener('click', function () { changeReaderFont(1); });
    $('#readFontDown').addEventListener('click', function () { changeReaderFont(-1); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#noteReadOverlay').hidden) { closeReader(); return; }
      if ((e.metaKey || e.ctrlKey) && (e.key === 's' || e.key === 'S') && document.body.getAttribute('data-module') === 'notes') {
        e.preventDefault(); saveNow(); MS.toast('노트를 저장했어요');
      }
    });
    renderFolders();
    renderList();
    renderEditor(true);
  }

  MS.register({
    id: 'notes',
    init: init,
    show: function () { },
    commands: [
      { group: '노트', label: '새 노트 만들기', keywords: 'new note 노트 추가', icon: 'plus', run: createNote },
      { group: '노트', label: '집중 읽기 모드 열기', keywords: 'focus reader 읽기', icon: 'expand', run: function () { if (activeNote()) openReader(); else MS.toast('먼저 노트를 선택해 주세요', 'err'); } }
    ],
    exportData: function () { return { notes: state.notes, folders: state.folders, activeId: state.activeId, mode: state.mode }; },
    importData: function (d) {
      if (!d || !Array.isArray(d.notes)) return false;
      state.notes = d.notes.map(normNote);
      state.folders = Array.isArray(d.folders) && d.folders.length ? d.folders.slice() : DEFAULT_FOLDERS.slice();
      if (state.folders.indexOf('미분류') === -1) state.folders.unshift('미분류');
      state.activeId = d.activeId || null;
      state.mode = ['edit', 'split', 'read'].indexOf(d.mode) !== -1 ? d.mode : 'split';
      editorNoteId = null;
      save(); renderFolders(); renderList(); renderEditor(true);
      return true;
    },
    count: function () { return state.notes.length; }
  });
})();
