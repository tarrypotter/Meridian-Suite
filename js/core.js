/* Meridian Suite v2 — core: store, utils, toast, modal, theme, commands */
(function () {
  'use strict';

  var MS = window.MS = window.MS || {};
  var PREFIX = 'ms2.';

  /* ---------- selectors / escaping ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  var _uidSeq = 0;
  function uid(prefix) {
    _uidSeq = (_uidSeq + 1) % 100000;
    return (prefix || 'id') + '_' + Date.now().toString(36) + _uidSeq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }
  function debounce(fn, ms) {
    var t = null;
    return function () {
      var self = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function num(v, fallback) {
    var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : (fallback || 0);
  }
  function fmtNum(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function fmtWon(n) { return fmtNum(n) + '원'; }
  function escAttr(s) { return esc(s).replace(/\n/g, ' '); }

  /* ---------- dates ---------- */
  function toDateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayStr() { return toDateStr(new Date()); }
  function parseYMD(s) {
    var p = String(s || '').split('-').map(Number);
    if (p.length < 3 || !isFinite(p[0]) || !isFinite(p[1]) || !isFinite(p[2])) return new Date();
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function addDaysStr(s, n) { return toDateStr(addDays(parseYMD(s), n)); }
  function addMonthsStr(s, n) {
    var p = String(s || '').split('-').map(Number);
    var d = new Date(p[0], p[1] - 1 + n, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-01';
  }
  function diffDays(fromStr, toStr) {
    var a = parseYMD(fromStr), b = parseYMD(toStr);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }
  function weekdayKo(d) { return ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]; }
  function normHM(s) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim());
    if (!m) return null;
    var h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return null;
    return pad2(h) + ':' + pad2(mi);
  }
  function nowHM() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  /* ---------- storage ---------- */
  var store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(PREFIX + key);
        if (raw == null) return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    remove: function (key) { try { localStorage.removeItem(PREFIX + key); } catch (e) {} }
  };

  /* ---------- toast ---------- */
  function toast(msg, kind) {
    var host = $('#toasts');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'err' ? ' err' : kind === 'ok' ? ' ok' : '');
    el.textContent = msg;
    host.appendChild(el);
    while (host.children.length > 3) host.removeChild(host.firstChild);
    setTimeout(function () {
      el.classList.add('leaving');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
    }, kind === 'err' ? 3200 : 2400);
  }

  /* ---------- modal ---------- */
  var modalState = { open: false, onClose: null, lastFocus: null };
  function openModal(html, opts) {
    opts = opts || {};
    var overlay = $('#modalOverlay'), box = $('#modalBox');
    if (!overlay || !box) return box;
    modalState.lastFocus = document.activeElement;
    box.className = 'modal' + (opts.wide ? ' wide' : '');
    box.innerHTML = html;
    overlay.hidden = false;
    modalState.open = true;
    modalState.onClose = opts.onClose || null;
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var f = box.querySelector('[autofocus], input:not([type=hidden]), select, textarea, button');
      if (f) { try { f.focus(); } catch (e) {} }
    }, 30);
    return box;
  }
  function closeModal() {
    var overlay = $('#modalOverlay');
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    modalState.open = false;
    document.body.style.overflow = '';
    var cb = modalState.onClose; modalState.onClose = null;
    if (cb) { try { cb(); } catch (e) {} }
    if (modalState.lastFocus && modalState.lastFocus.focus) { try { modalState.lastFocus.focus(); } catch (e) {} }
  }
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var o = Object.assign({ title: '확인', body: '', ok: '확인', cancel: '취소', danger: false }, opts || {});
      var box = openModal(
        '<div class="modal-head"><h2 id="modalTitle">' + esc(o.title) + '</h2></div>' +
        '<p class="modal-lead">' + o.body + '</p>' +
        '<div class="modal-foot">' +
        '<button type="button" class="btn ghost" data-act="cancel">' + esc(o.cancel) + '</button>' +
        '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-act="ok">' + esc(o.ok) + '</button>' +
        '</div>', {
          onClose: function () { resolve(answered === true); }
        });
      var answered = null;
      box.querySelector('[data-act="cancel"]').addEventListener('click', function () { answered = false; closeModal(); });
      box.querySelector('[data-act="ok"]').addEventListener('click', function () { answered = true; closeModal(); });
    });
  }

  /* ---------- clipboard / files ---------- */
  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(legacyCopy(text)); });
      } else resolve(legacyCopy(text));
    });
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function downloadText(filename, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
      return true;
    } catch (e) { return false; }
  }

  /* ---------- theme ---------- */
  var THEME_KEY = 'theme';
  function effectiveTheme() {
    var saved = store.get(THEME_KEY, null);
    if (saved === 'dark' || saved === 'light') return saved;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function applyTheme(theme, persist) {
    var t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    var meta = $('#metaTheme');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0E0F11' : '#F3F1EC');
    $$('.js-theme').forEach(function (b) {
      b.setAttribute('aria-label', t === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
      b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
    });
    $$('.js-theme-label').forEach(function (l) { l.textContent = t === 'dark' ? '라이트 모드' : '다크 모드'; });
    if (persist) store.set(THEME_KEY, t);
    if (MS.onThemeChange) { try { MS.onThemeChange(t); } catch (e) {} }
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    toast(next === 'dark' ? '다크 모드로 바꿨어요' : '라이트 모드로 바꿨어요');
  }

  /* ---------- module registry & commands ---------- */
  MS.modules = {};
  MS.moduleOrder = ['notes', 'focus', 'calendar', 'ledger', 'typing', 'payroll', 'mood'];
  MS.register = function (def) { MS.modules[def.id] = def; return def; };
  MS.commands = [];
  MS.addCommand = function (cmd) { MS.commands.push(cmd); };

  MS.$ = $; MS.$$ = $$; MS.esc = esc; MS.escAttr = escAttr;
  MS.pad2 = pad2; MS.uid = uid; MS.debounce = debounce; MS.clamp = clamp; MS.num = num;
  MS.fmtNum = fmtNum; MS.fmtWon = fmtWon;
  MS.toDateStr = toDateStr; MS.todayStr = todayStr; MS.parseYMD = parseYMD; MS.addDays = addDays;
  MS.addDaysStr = addDaysStr; MS.addMonthsStr = addMonthsStr; MS.diffDays = diffDays;
  MS.weekdayKo = weekdayKo; MS.normHM = normHM; MS.nowHM = nowHM;
  MS.store = store; MS.toast = toast;
  MS.openModal = openModal; MS.closeModal = closeModal; MS.confirm = confirmDialog;
  MS.modalState = modalState;
  MS.copyText = copyText; MS.downloadText = downloadText;
  MS.applyTheme = applyTheme; MS.toggleTheme = toggleTheme; MS.effectiveTheme = effectiveTheme;
  MS.icon = function (name, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; };
})();
