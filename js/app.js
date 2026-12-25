/* Meridian Suite v2 — app shell: navigation, command palette, overlays, backup, install, PWA */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;
  var APP_VERSION = '2.1.0';
  var APP_URL = 'https://tarrypotter.github.io/Meridian-Suite/';
  var MOD_LABEL = { notes: '노트', focus: '포커스', calendar: '캘린더', ledger: '가계부', typing: '타이핑', payroll: '급여계산기', mood: '감정노트' };
  var MOD_DESC = {
    notes: '멀티노트 · 태그 · 타임스탬프', focus: '스프린트 타이머 · 통계', calendar: '월간 · 주간 · 아젠다 · D-Day',
    ledger: '수입 · 지출 · 예산 · 고정지출', typing: '한글 · 영문 · 코드 연습', payroll: '주휴 · 야간 · 4대보험', mood: '감정 기록 · 회복 루틴'
  };
  var currentModule = 'notes';
  var deferredPrompt = null;

  /* ---------- module navigation ---------- */
  function go(id, opts) {
    if (!MS.modules[id]) id = 'notes';
    if (id !== currentModule) {
      var prev = MS.modules[currentModule];
      if (prev && prev.hide) { try { prev.hide(); } catch (e) {} }
    }
    currentModule = id;
    document.body.setAttribute('data-module', id);
    MS.moduleOrder.forEach(function (mid) {
      var sec = $('#mod-' + mid);
      if (sec) sec.hidden = mid !== id;
    });
    $$('.side-item').forEach(function (b) {
      if (b.getAttribute('data-go') === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.bnav-item[data-go]').forEach(function (b) { b.setAttribute('data-on', b.getAttribute('data-go') === id ? 'true' : 'false'); });
    if (!opts || !opts.noHash) {
      try { history.replaceState(history.state, '', '#' + id); } catch (e) { location.hash = id; }
    }
    var mod = MS.modules[id];
    if (mod && mod.show) { try { mod.show(); } catch (e) {} }
    if (!opts || !opts.keepScroll) {
      try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
    }
  }

  /* ---------- overlays ---------- */
  function openOverlay(id) { var el = $('#' + id); if (el) { el.hidden = false; } }
  function closeOverlay(id) { var el = $('#' + id); if (el) el.hidden = true; }
  document.addEventListener('click', function (e) {
    var closer = e.target.closest('[data-close-overlay]');
    if (closer) { var ov = closer.closest('.overlay'); if (ov) ov.hidden = true; return; }
    if (e.target.classList && e.target.classList.contains('overlay')) { e.target.hidden = true; }
  });

  /* ---------- command palette ---------- */
  var palette = { open: false, items: [], sel: 0, lastFocus: null };
  function buildCommands() {
    var list = [];
    MS.moduleOrder.forEach(function (id) {
      list.push({ group: '모듈 이동', label: MOD_LABEL[id] + ' 열기', sub: MOD_DESC[id], keywords: id + ' ' + MOD_LABEL[id] + ' ' + MOD_DESC[id], icon: id, run: function () { go(id); } });
    });
    Object.keys(MS.modules).forEach(function (id) {
      var m = MS.modules[id];
      if (m && Array.isArray(m.commands)) m.commands.forEach(function (c) { list.push(c); });
    });
    list.push({ group: '앱', label: '다크 / 라이트 모드 전환', sub: '테마', keywords: 'theme dark light 테마 다크 라이트', icon: 'moon', run: function () { MS.toggleTheme(); } });
    list.push({ group: '앱', label: 'JSON 백업 내보내기', sub: '백업', keywords: 'export backup json 내보내기 백업', icon: 'download', run: exportBackup });
    list.push({ group: '앱', label: 'JSON 백업 불러오기', sub: '복구', keywords: 'import backup json 불러오기 복구', icon: 'upload', run: function () { $('#importFile').click(); } });
    list.push({ group: '앱', label: '앱으로 설치 안내', sub: 'PWA', keywords: 'install pwa 설치 홈화면', icon: 'install', run: openInstall });
    return list;
  }
  function filterCommands(q) {
    q = String(q || '').trim().toLowerCase();
    var all = buildCommands();
    if (!q) return all;
    var scored = [];
    all.forEach(function (c, idx) {
      var hay = (c.label + ' ' + (c.keywords || '') + ' ' + (c.group || '') + ' ' + (c.sub || '')).toLowerCase();
      if (hay.indexOf(q) === -1) return;
      var score = 0;
      if (c.label.toLowerCase().indexOf(q) === 0) score += 3;
      if (c.label.toLowerCase().indexOf(q) !== -1) score += 2;
      if ((c.keywords || '').toLowerCase().split(/\s+/).indexOf(q) !== -1) score += 1;
      scored.push({ c: c, score: score, idx: idx });
    });
    scored.sort(function (a, b) { return b.score - a.score || a.idx - b.idx; });
    return scored.map(function (x) { return x.c; });
  }
  function renderPalette(q) {
    palette.items = filterCommands(q);
    if (palette.sel >= palette.items.length) palette.sel = 0;
    var host = $('#paletteList');
    if (!palette.items.length) {
      host.innerHTML = '<li class="palette-empty">‘' + esc(q) + '’에 맞는 모듈이나 명령이 없어요.</li>';
      return;
    }
    var html = '', lastGroup = null;
    palette.items.forEach(function (c, i) {
      if (c.group !== lastGroup) { lastGroup = c.group; html += '<li class="palette-group" role="presentation">' + esc(c.group || '') + '</li>'; }
      html += '<li role="option" aria-selected="' + (i === palette.sel ? 'true' : 'false') + '"><button type="button" class="palette-item" data-idx="' + i + '" aria-selected="' + (i === palette.sel ? 'true' : 'false') + '">' +
        MS.icon(c.icon || 'search') + '<b>' + esc(c.label) + '</b><small>' + esc(c.sub || c.group || '') + '</small></button></li>';
    });
    host.innerHTML = html;
  }
  function openPalette() {
    if (palette.open) { closePalette(); return; }
    palette.open = true; palette.sel = 0; palette.lastFocus = document.activeElement;
    var ov = $('#paletteOverlay');
    ov.hidden = false;
    var inp = $('#paletteInput');
    inp.value = '';
    renderPalette('');
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30);
  }
  function closePalette() {
    if (!palette.open) return;
    palette.open = false;
    $('#paletteOverlay').hidden = true;
    if (palette.lastFocus && palette.lastFocus.focus) { try { palette.lastFocus.focus(); } catch (e) {} }
  }
  function runPaletteIndex(i) {
    var c = palette.items[i];
    if (!c) return;
    closePalette();
    setTimeout(function () { try { c.run(); } catch (e) { MS.toast('명령을 실행하지 못했어요', 'err'); } }, 10);
  }
  function movePaletteSel(delta) {
    if (!palette.items.length) return;
    palette.sel = (palette.sel + delta + palette.items.length) % palette.items.length;
    renderPalette($('#paletteInput').value);
    var el = $('.palette-item[data-idx="' + palette.sel + '"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- backup ---------- */
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function exportBackup() {
    var data = { app: 'meridian-suite', schema: 2, exportedAt: new Date().toISOString(), theme: currentTheme(), modules: {} };
    MS.moduleOrder.forEach(function (id) {
      var m = MS.modules[id];
      if (m && m.exportData) { try { data.modules[id] = m.exportData(); } catch (e) {} }
    });
    var d = new Date();
    var name = 'meridian-backup-' + d.getFullYear() + MS.pad2(d.getMonth() + 1) + MS.pad2(d.getDate()) + '-' + MS.pad2(d.getHours()) + MS.pad2(d.getMinutes()) + '.json';
    var ok = MS.downloadText(name, JSON.stringify(data, null, 2), 'application/json');
    MS.toast(ok ? '백업 파일을 내보냈어요 · ' + name : '내보내기에 실패했어요', ok ? 'ok' : 'err');
  }
  function backupStats() {
    var host = $('#backupStats');
    if (!host) return;
    var counts = [
      ['노트', MS.modules.notes && MS.modules.notes.count ? MS.modules.notes.count() : 0],
      ['포커스 세션', MS.modules.focus && MS.modules.focus.count ? MS.modules.focus.count() : 0],
      ['일정', MS.modules.calendar && MS.modules.calendar.count ? MS.modules.calendar.count() : 0],
      ['거래', MS.modules.ledger && MS.modules.ledger.count ? MS.modules.ledger.count() : 0],
      ['타이핑 기록', MS.modules.typing && MS.modules.typing.count ? MS.modules.typing.count() : 0],
      ['급여 설정', MS.modules.payroll && MS.modules.payroll.count ? MS.modules.payroll.count() : 0],
      ['감정 기록', MS.modules.mood && MS.modules.mood.count ? MS.modules.mood.count() : 0]
    ];
    host.innerHTML = counts.map(function (c) { return '<div><span>' + c[0] + '</span><b>' + c[1] + '</b></div>'; }).join('');
  }
  function handleImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); } catch (e) { MS.toast('JSON 파일을 읽을 수 없어요', 'err'); return; }
      if (!data || data.app !== 'meridian-suite' || !data.modules || typeof data.modules !== 'object') {
        MS.toast('Meridian Suite 백업 파일이 아니에요', 'err'); return;
      }
      var summary = MS.moduleOrder.filter(function (id) { return data.modules[id] != null; }).map(function (id) { return MOD_LABEL[id]; }).join(' · ');
      MS.confirm({
        title: '백업을 불러올까요?',
        body: '<b>' + esc(data.exportedAt ? new Date(data.exportedAt).toLocaleString('ko-KR') : '날짜 없음') + '</b> 백업으로 기존 기록을 바꿉니다.<br>' + esc(summary) + '<br><br>지금 기록은 백업 파일 내용으로 대체되며 되돌릴 수 없어요.',
        ok: '불러오기', danger: true
      }).then(function (ok) {
        if (!ok) return;
        var done = 0, failed = [];
        MS.moduleOrder.forEach(function (id) {
          var m = MS.modules[id];
          if (!m || data.modules[id] == null) return;
          try { if (m.importData && m.importData(data.modules[id])) done++; else failed.push(MOD_LABEL[id]); }
          catch (e) { failed.push(MOD_LABEL[id]); }
        });
        if (data.theme === 'dark' || data.theme === 'light') MS.applyTheme(data.theme, true);
        backupStats();
        MS.toast(failed.length ? '일부 모듈은 불러오지 못했어요: ' + failed.join(', ') : '백업을 불러왔어요 (' + done + '개 모듈)', failed.length ? 'err' : 'ok');
      });
    };
    reader.onerror = function () { MS.toast('파일을 읽지 못했어요', 'err'); };
    reader.readAsText(file);
  }

  /* ---------- install ---------- */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isSafari() { var ua = navigator.userAgent || ''; return /Safari/.test(ua) && !/Chrome|CriOS|Chromium|Edg|OPR/.test(ua); }
  function renderInstall() {
    var body = $('#installBody'), now = $('#installNow'), safari = $('#installSafari');
    now.hidden = !deferredPrompt;
    var showSafari = isIOS() && !isSafari() && !isStandalone();
    safari.hidden = !showSafari;
    if (isStandalone()) {
      body.innerHTML = '<p class="sheet-lead">이미 홈 화면 앱으로 실행 중이에요. 업데이트는 앱을 다시 열 때 자동으로 적용됩니다.</p>';
      return;
    }
    if (isIOS()) {
      body.innerHTML = '<ol class="steps">' +
        '<li><span class="step-n">1</span><span>Safari로 이 페이지를 엽니다.' + (showSafari ? ' (아래 <b>Safari에서 열기</b> 버튼)' : '') + '</span></li>' +
        '<li><span class="step-n">2</span><span>하단의 <b>공유</b> 버튼을 누릅니다.</span></li>' +
        '<li><span class="step-n">3</span><span><b>홈 화면에 추가</b>를 고르고 <b>추가</b>를 누릅니다.</span></li>' +
        '</ol><div class="url-box"><span>' + esc(APP_URL) + '</span></div>';
    } else {
      body.innerHTML = '<ol class="steps">' +
        '<li><span class="step-n">1</span><span><b>Chrome·Edge</b> 주소창의 설치 아이콘을 누르거나 브라우저 메뉴를 엽니다.</span></li>' +
        '<li><span class="step-n">2</span><span><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 고릅니다.</span></li>' +
        '<li><span class="step-n">3</span><span>바탕 화면·홈 화면의 Meridian 아이콘으로 엽니다.</span></li>' +
        '</ol><p class="sheet-lead">설치 버튼이 보이지 않으면 아래 <b>주소 복사</b>로 주소를 복사해 원하는 브라우저에서 열어 주세요.</p>';
    }
  }
  function openInstall() { renderInstall(); openOverlay('installOverlay'); }

  /* ---------- global listeners ---------- */
  function bindShell() {
    document.addEventListener('click', function (e) {
      var goBtn = e.target.closest('[data-go]');
      if (goBtn) {
        var ov = goBtn.closest('.overlay'); if (ov) ov.hidden = true;
        go(goBtn.getAttribute('data-go'));
      }
    });
    $$('.js-theme').forEach(function (btn) { btn.addEventListener('click', MS.toggleTheme); });
    $('#sidePalette').addEventListener('click', openPalette);
    $('#mtopPalette').addEventListener('click', openPalette);
    $('#sideBackup').addEventListener('click', function () { backupStats(); openOverlay('backupOverlay'); });
    $('#sideInstall').addEventListener('click', openInstall);
    $('#moreBtn').addEventListener('click', openOverlay.bind(null, 'moreOverlay'));
    $('#moreBackup').addEventListener('click', function () { closeOverlay('moreOverlay'); backupStats(); openOverlay('backupOverlay'); });
    $('#moreInstall').addEventListener('click', function () { closeOverlay('moreOverlay'); openInstall(); });
    $('#morePalette').addEventListener('click', function () { closeOverlay('moreOverlay'); openPalette(); });

    // palette
    $('#paletteInput').addEventListener('input', function () { palette.sel = 0; renderPalette(this.value); });
    $('#paletteInput').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); movePaletteSel(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); movePaletteSel(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); runPaletteIndex(palette.sel); }
      else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    });
    $('#paletteList').addEventListener('click', function (e) {
      var btn = e.target.closest('.palette-item'); if (!btn) return;
      runPaletteIndex(Number(btn.getAttribute('data-idx')));
    });
    $('#paletteList').addEventListener('mousemove', function (e) {
      var btn = e.target.closest('.palette-item'); if (!btn) return;
      var idx = Number(btn.getAttribute('data-idx'));
      if (idx !== palette.sel) { palette.sel = idx; renderPalette($('#paletteInput').value); }
    });
    $('#paletteOverlay').addEventListener('mousedown', function (e) { if (e.target === this) closePalette(); });

    // backup
    $('#backupExport').addEventListener('click', exportBackup);
    $('#backupImport').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (f) handleImportFile(f);
    });

    // install
    $('#installCopy').addEventListener('click', function () {
      MS.copyText(APP_URL).then(function (ok) {
        MS.toast(ok ? '앱 주소를 복사했어요' : '복사에 실패했어요 — 주소창의 URL을 직접 복사해 주세요', ok ? 'ok' : 'err');
      });
    });
    $('#installNow').addEventListener('click', function () {
      if (!deferredPrompt) { MS.toast('지금은 설치 창을 열 수 없어요 — 주소를 복사해 이용해 주세요', 'err'); return; }
      var ev = deferredPrompt; deferredPrompt = null;
      try {
        ev.prompt();
        ev.userChoice.then(function (choice) {
          var ok = choice && choice.outcome === 'accepted';
          MS.toast(ok ? '설치를 시작했어요 — 홈 화면의 Meridian 아이콘을 열어 보세요' : '설치를 취소했어요');
          renderInstall();
        }, function () { renderInstall(); });
      } catch (e) { MS.toast('설치 창을 열지 못했어요', 'err'); }
    });
    $('#installSafari').addEventListener('click', function () { MS.toast('Safari로 이동합니다 — 열리지 않으면 주소를 복사해 Safari에 붙여 넣어 주세요'); });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
    window.addEventListener('appinstalled', function () { deferredPrompt = null; closeOverlay('installOverlay'); MS.toast('설치 완료 — 홈 화면에서 Meridian을 열어 보세요'); });

    // keyboard
    document.addEventListener('keydown', function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); return; }
      if (e.key === 'Escape') {
        if (MS.modalState && MS.modalState.open) { MS.closeModal(); return; }
        if (palette.open) { closePalette(); return; }
        ['moreOverlay', 'backupOverlay', 'installOverlay'].forEach(function (id) { var el = $('#' + id); if (el && !el.hidden) el.hidden = true; });
        return;
      }
      if (e.key === '/' && !mod && !palette.open && !(MS.modalState && MS.modalState.open)) {
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
        e.preventDefault(); openPalette();
      }
    });
    // platform kbd label
    var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
    if (!isMac) {
      var k = $('#kbdCmd'); if (k) k.textContent = 'Ctrl K';
      $$('.side-tool kbd').forEach(function (el) { if (el.textContent === '⌘K') el.textContent = 'Ctrl K'; });
    }
  }

  /* ---------- PWA ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0) return;
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', function () {
      try { fetch('./sw.js?v=' + APP_VERSION, { cache: 'no-store' }).catch(function () {}); } catch (e) {}
      navigator.serviceWorker.register('./sw.js?v=' + APP_VERSION, { updateViaCache: 'none' }).then(function (reg) {
        try { reg.update(); } catch (e) {}
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
        });
      }).catch(function () {});
    });
  }

  /* ---------- 뒤로 가기 ---------- */
  /* 휴대폰 뒤로 가기: 열린 창 → 이전 화면 → 앱 밖 순서로 물러난다.
     depth()는 지금 몇 겹 들어와 있는지, closeTop()은 맨 위 한 겹을 닫는 함수.
     settled()는 겹을 줄인 뒤 주소(#…)를 지금 화면에 맞출 때만 쓴다.
     포트폴리오 같은 다른 화면 안에 끼워 열렸을 때는 바깥 쪽 뒤로 가기에 맡긴다. */
  function backNav(depth, closeTop, settled){
    if(window.top!==window) return function(){};
    function lv(s){ return (s&&s.bn)|0; }
    var n=lv(history.state), wait=0;
    function sync(){
      if(wait) return;
      var d=depth();
      if(d>n){ while(n<d) history.pushState({bn:++n},''); }
      else if(d<n){
        var k=n-d; n=d;
        wait=setTimeout(function(){ wait=0; sync(); },700);
        history.go(-k);
      }
    }
    window.addEventListener('popstate',function(e){
      n=lv(e.state);
      if(wait){ clearTimeout(wait); wait=0; if(settled) settled(); sync(); return; }
      var g=0;
      while(depth()>n && g++<8) closeTop();
      sync();
    });
    function later(){ setTimeout(sync,0); setTimeout(sync,90); }
    ['click','keyup','change','submit'].forEach(function(t){ document.addEventListener(t,later,true); });
    later();
    return sync;
  }
  var LAYERS = ['installOverlay', 'backupOverlay', 'moreOverlay'];
  function noteOpen() {
    var g = $('.notes-grid');
    return currentModule === 'notes' && window.innerWidth < 1000 && !!g && g.getAttribute('data-note-view') === 'editor';
  }
  function shown(id) { var el = $('#' + id); return !!el && !el.hidden; }
  function bindBack() {
    backNav(function () {
      var n = currentModule === 'notes' ? 0 : 1;
      if (noteOpen()) n++;
      if (shown('noteReadOverlay')) n++;
      if (shown('dndOverlay')) n++;
      if (palette.open) n++;
      LAYERS.forEach(function (id) { if (shown(id)) n++; });
      if (MS.modalState && MS.modalState.open) n++;
      return n;
    }, function () {
      if (MS.modalState && MS.modalState.open) { MS.closeModal(); return; }
      if (palette.open) { closePalette(); return; }
      for (var i = 0; i < LAYERS.length; i++) if (shown(LAYERS[i])) { closeOverlay(LAYERS[i]); return; }
      if (shown('dndOverlay')) { $('#dndExit').click(); return; }
      if (shown('noteReadOverlay')) { $('#readClose').click(); return; }
      if (noteOpen()) { $('#ntBack').click(); return; }
      go('notes');
    }, function () {
      try { history.replaceState(history.state, '', '#' + currentModule); } catch (e) {}
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    MS.applyTheme(MS.effectiveTheme(), false);
    MS.moduleOrder.forEach(function (id) {
      var m = MS.modules[id];
      if (m && m.init) m.init();
    });
    bindShell();
    backupStats();
    var hash = (location.hash || '').replace('#', '');
    go(MS.modules[hash] ? hash : 'notes', { noHash: true });
    bindBack();
    registerSW();
    window.addEventListener('hashchange', function () {
      var h = (location.hash || '').replace('#', '');
      if (MS.modules[h] && h !== currentModule) go(h, { noHash: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
