/* Meridian Suite v2 — 03 Calendar */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'calendar';
  var CATS = {
    work: '업무', personal: '개인', study: '공부', health: '건강', church: '교회', other: '기타'
  };
  var REPEATS = { none: '반복 안 함', daily: '매일', weekly: '매주', monthly: '매월', yearly: '매년' };
  var state = { events: [], ddays: [] };
  var ui = { view: 'month', cursor: new Date(), selected: MS.todayStr() };

  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object') {
      state.events = Array.isArray(d.events) ? d.events.filter(function (e) { return e && e.id && e.date; }).map(function (e) {
        return {
          id: e.id, title: String(e.title || '제목 없는 일정'), date: String(e.date),
          endDate: e.endDate ? String(e.endDate) : '', allDay: !!e.allDay,
          start: MS.normHM(e.start) || '09:00', end: MS.normHM(e.end) || '10:00',
          category: CATS[e.category] ? e.category : 'other', important: !!e.important,
          repeat: REPEATS[e.repeat] ? e.repeat : 'none', repeatUntil: e.repeatUntil ? String(e.repeatUntil) : '',
          memo: String(e.memo || '')
        };
      }) : [];
      state.ddays = Array.isArray(d.ddays) ? d.ddays.filter(function (x) { return x && x.day; }).map(function (x) {
        return { id: x.id || MS.uid('dd'), title: String(x.title || '기념일'), day: String(x.day) };
      }) : [];
    }
  }
  function save() { MS.store.set(KEY, { events: state.events, ddays: state.ddays }); }

  /* ---------- recurrence ---------- */
  function occursOn(ev, ds) {
    if (ev.date > ds) return false;
    if (ev.repeatUntil && ds > ev.repeatUntil) return false;
    if (ev.repeat === 'none') return ev.date === ds;
    var a = MS.parseYMD(ev.date), b = MS.parseYMD(ds);
    if (ev.repeat === 'daily') return true;
    if (ev.repeat === 'weekly') return a.getDay() === b.getDay();
    if (ev.repeat === 'monthly') return a.getDate() === b.getDate();
    if (ev.repeat === 'yearly') return a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    return false;
  }
  function eventsOnDate(ds) {
    var list = [];
    state.events.forEach(function (ev) {
      if (occursOn(ev, ds)) list.push({ ev: ev, date: ds });
    });
    list.sort(function (a, b) {
      if (a.ev.allDay !== b.ev.allDay) return a.ev.allDay ? -1 : 1;
      if (a.ev.allDay && b.ev.allDay) return (a.ev.start > b.ev.start ? 1 : -1);
      if (a.ev.start !== b.ev.start) return a.ev.start < b.ev.start ? -1 : 1;
      if (a.ev.important !== b.ev.important) return a.ev.important ? -1 : 1;
      return 0;
    });
    return list;
  }
  function getEvent(id) { return state.events.filter(function (e) { return e.id === id; })[0] || null; }

  /* ---------- rendering helpers ---------- */
  function shortDate(ds) {
    var d = MS.parseYMD(ds);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + MS.weekdayKo(d) + ')';
  }
  function evChip(item, withTime) {
    var ev = item.ev;
    var time = ev.allDay ? '종일' : ev.start;
    return '<button type="button" class="cal-ev cat-' + ev.category + (ev.important ? ' imp' : '') + '" data-ev="' + ev.id + '" data-date="' + item.date + '" title="' + MS.escAttr(ev.title) + '">' +
      (ev.important ? '<span class="star" aria-label="중요">★</span>' : '') +
      (withTime && !ev.allDay ? '<span class="cal-ev-time">' + esc(time) + '</span>' : '') +
      '<span class="cal-ev-t">' + esc(ev.title) + '</span></button>';
  }

  function renderMonth() {
    var cur = ui.cursor;
    var first = new Date(cur.getFullYear(), cur.getMonth(), 1);
    var start = MS.addDays(first, -first.getDay());
    var html = '<div class="cal-dow-row">' + ['일', '월', '화', '수', '목', '금', '토'].map(function (w, i) {
      return '<div class="cal-dow' + (i === 0 ? ' sun' : '') + '">' + w + '</div>';
    }).join('') + '</div><div class="cal-grid">';
    var today = MS.todayStr();
    for (var i = 0; i < 42; i++) {
      var d = MS.addDays(start, i);
      var ds = MS.toDateStr(d);
      var items = eventsOnDate(ds);
      var cls = 'cal-cell' + (d.getMonth() !== cur.getMonth() ? ' other' : '') + (d.getDay() === 0 ? ' sun' : '') + (ds === today ? ' today' : '') + (ds === ui.selected ? ' sel' : '');
      html += '<div class="' + cls + '" data-date="' + ds + '" role="button" tabindex="0" aria-label="' + shortDate(ds) + ', 일정 ' + items.length + '개">';
      html += '<span class="cal-cell-num">' + d.getDate() + '</span><div class="cal-cell-evs">';
      items.slice(0, 2).forEach(function (it) { html += evChip(it, true); });
      if (items.length > 2) html += '<span class="cal-more">+' + (items.length - 2) + '개 더</span>';
      html += '</div></div>';
    }
    html += '</div>';
    $('#calMonth').innerHTML = html;
  }

  function renderWeek() {
    var cur = ui.cursor;
    var start = MS.addDays(cur, -cur.getDay());
    var today = MS.todayStr();
    var html = '';
    for (var i = 0; i < 7; i++) {
      var d = MS.addDays(start, i), ds = MS.toDateStr(d);
      var items = eventsOnDate(ds);
      html += '<div class="cal-week-col' + (ds === today ? ' today' : '') + (ds === ui.selected ? ' sel' : '') + '" data-date="' + ds + '">' +
        '<button type="button" class="cal-week-head" data-select="' + ds + '"><span>' + MS.weekdayKo(d) + '</span><b>' + d.getDate() + '</b></button>' +
        '<div class="cal-week-evs">';
      if (!items.length) html += '<div class="cal-week-empty">일정 없음</div>';
      items.forEach(function (it) {
        var ev = it.ev;
        html += '<button type="button" class="cal-week-ev cat-' + ev.category + '" data-ev="' + ev.id + '" data-date="' + ds + '">' +
          '<small>' + (ev.allDay ? '종일' : ev.start + (ev.end ? '–' + ev.end : '')) + (ev.important ? ' ★' : '') + '</small>' +
          '<b>' + esc(ev.title) + '</b></button>';
      });
      html += '</div></div>';
    }
    var wk = $('#calWeek');
    wk.innerHTML = html;
    var on = wk.querySelector('.sel') || wk.querySelector('.today');
    if (on && wk.scrollWidth > wk.clientWidth) wk.scrollLeft = on.offsetLeft - wk.offsetLeft - (wk.clientWidth - on.offsetWidth) / 2;
  }

  function renderAgenda() {
    var cur = ui.cursor;
    var y = cur.getFullYear(), m = cur.getMonth();
    var lastDay = new Date(y, m + 1, 0).getDate();
    var today = MS.todayStr();
    var html = '';
    for (var day = 1; day <= lastDay; day++) {
      var d = new Date(y, m, day), ds = MS.toDateStr(d);
      var items = eventsOnDate(ds);
      if (!items.length) continue;
      html += '<div class="cal-ag-day"><div class="cal-ag-date' + (ds === today ? ' today' : '') + '"><b>' + (m + 1) + '월 ' + day + '일</b><span>' + MS.weekdayKo(d) + '요일' + (ds === today ? ' · 오늘' : '') + '</span></div><div class="cal-ag-list">';
      items.forEach(function (it) {
        var ev = it.ev;
        html += '<button type="button" class="cal-ag-row cat-' + ev.category + '" data-ev="' + ev.id + '" data-date="' + ds + '">' +
          '<span class="cal-ag-time">' + (ev.allDay ? '종일' : esc(ev.start)) + '</span>' +
          '<b>' + (ev.important ? '<span class="star">★</span> ' : '') + esc(ev.title) + '</b>' +
          (ev.repeat !== 'none' ? '<small>' + REPEATS[ev.repeat] + '</small>' : '') +
          (ev.memo ? '<small>' + esc(ev.memo) + '</small>' : '') + '</button>';
      });
      html += '</div></div>';
    }
    if (!html) html = '<div class="empty">' + MS.icon('calendar') + '<b>' + (m + 1) + '월에는 일정이 없어요</b>일정을 추가하거나 다른 달로 이동해 보세요.</div>';
    $('#calAgenda').innerHTML = html;
  }

  function renderToday() {
    var today = MS.todayStr();
    var d = new Date();
    $('#calTodayDate').textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + MS.weekdayKo(d) + '요일';
    var items = eventsOnDate(today);
    var host = $('#calTodayList');
    if (!items.length) {
      host.innerHTML = '<div class="cal-empty-sm">오늘은 일정이 없어요. 여유로운 하루 보내세요.</div>';
      return;
    }
    host.innerHTML = items.map(function (it) {
      var ev = it.ev;
      return '<button type="button" class="cal-today-row cat-' + ev.category + '" data-ev="' + ev.id + '" data-date="' + today + '">' +
        '<time>' + (ev.allDay ? '종일' : esc(ev.start)) + '</time><b>' + esc(ev.title) + '</b>' + (ev.important ? '<span class="star">★</span>' : '') + '</button>';
    }).join('');
  }

  function renderSelected() {
    var ds = ui.selected || MS.todayStr();
    var d = MS.parseYMD(ds);
    $('#calSelTitle').textContent = shortDate(ds);
    var items = eventsOnDate(ds);
    var host = $('#calSelList');
    if (!items.length) {
      host.innerHTML = '<div class="cal-empty-sm">선택한 날에 일정이 없어요.<br>오른쪽 + 버튼으로 추가해 보세요.</div>';
      return;
    }
    host.innerHTML = items.map(function (it) {
      var ev = it.ev;
      return '<button type="button" class="cal-today-row cat-' + ev.category + '" data-ev="' + ev.id + '" data-date="' + ds + '">' +
        '<time>' + (ev.allDay ? '종일' : esc(ev.start)) + '</time><b>' + esc(ev.title) + '</b>' + (ev.important ? '<span class="star">★</span>' : '') + '</button>';
    }).join('');
  }

  function renderDday() {
    var today = MS.todayStr();
    var host = $('#calDdayList');
    if (!state.ddays.length) {
      host.innerHTML = '<div class="cal-empty-sm">시험, 여행, 결제일처럼 챙길 날을 추가해 보세요. D-Day를 계산해 드려요.</div>';
      return;
    }
    var sorted = state.ddays.slice().sort(function (a, b) {
      var da = MS.diffDays(today, a.day), db = MS.diffDays(today, b.day);
      if ((da >= 0) !== (db >= 0)) return da >= 0 ? -1 : 1;
      return da >= 0 ? da - db : db - da;
    });
    host.innerHTML = sorted.map(function (x) {
      var diff = MS.diffDays(today, x.day);
      var cls = diff === 0 ? ' today' : diff > 0 && diff <= 7 ? ' soon' : diff < 0 ? ' past' : '';
      var badge = diff === 0 ? 'D-DAY' : diff > 0 ? 'D-' + diff : 'D+' + (-diff);
      var p = MS.parseYMD(x.day);
      return '<div class="cal-dday-row' + cls + '"><span class="cal-dday-badge">' + badge + '</span><b>' + esc(x.title) + '</b><small>' + (p.getMonth() + 1) + '.' + p.getDate() + '</small>' +
        '<button type="button" class="iconbtn sm danger" data-del-dday="' + x.id + '" aria-label="D-Day 삭제">' + MS.icon('close') + '</button></div>';
    }).join('');
  }

  function renderPeriod() {
    var c = ui.cursor;
    var label = '';
    if (ui.view === 'week') {
      var start = MS.addDays(c, -c.getDay());
      var end = MS.addDays(start, 6);
      if (start.getMonth() === end.getMonth()) {
        label = (end.getFullYear()) + '년 ' + (start.getMonth() + 1) + '월 ' + start.getDate() + '일 – ' + end.getDate() + '일';
      } else {
        label = start.getFullYear() + '년 ' + (start.getMonth() + 1) + '월 ' + start.getDate() + '일 – ' + end.getFullYear() + '년 ' + (end.getMonth() + 1) + '월 ' + end.getDate() + '일';
      }
    } else {
      label = c.getFullYear() + '년 ' + (c.getMonth() + 1) + '월' + (ui.view === 'agenda' ? ' · 아젠다' : '');
    }
    $('#calPeriod').textContent = label;
    $$('#calViewSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-view') === ui.view); });
    $('#calMonth').hidden = ui.view !== 'month';
    $('#calWeek').hidden = ui.view !== 'week';
    $('#calAgenda').hidden = ui.view !== 'agenda';
  }

  function renderAll() {
    renderPeriod();
    if (ui.view === 'month') renderMonth();
    else if (ui.view === 'week') renderWeek();
    else renderAgenda();
    renderToday(); renderSelected(); renderDday();
  }

  /* ---------- event modal ---------- */
  function openEventModal(ev, prefillDate) {
    var editing = !!ev;
    var e = ev || {
      id: null, title: '', date: prefillDate || ui.selected || MS.todayStr(), allDay: false,
      start: '09:00', end: '10:00', category: 'work', important: false, repeat: 'none', repeatUntil: '', memo: ''
    };
    var html = '<div class="modal-head"><h2 id="modalTitle">' + (editing ? '일정 수정' : '새 일정') + '</h2><button type="button" class="iconbtn" data-close aria-label="닫기">' + MS.icon('close') + '</button></div>' +
      '<div class="form-grid">' +
      '<label class="field full"><span>제목</span><input type="text" id="calEvTitle" maxlength="80" placeholder="일정 제목" value="' + MS.escAttr(e.title) + '"></label>' +
      '<label class="field"><span>날짜</span><input type="date" id="calEvDate" value="' + e.date + '"></label>' +
      '<label class="field"><span>분류</span><select id="calEvCat">' + Object.keys(CATS).map(function (k) {
        return '<option value="' + k + '"' + (e.category === k ? ' selected' : '') + '>' + CATS[k] + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>시작 시간</span><input type="time" id="calEvStart" value="' + e.start + '"></label>' +
      '<label class="field"><span>종료 시간</span><input type="time" id="calEvEnd" value="' + e.end + '"></label>' +
      '<label class="field-check"><input type="checkbox" id="calEvAllDay"' + (e.allDay ? ' checked' : '') + '><span>종일 일정</span></label>' +
      '<label class="field-check"><input type="checkbox" id="calEvImportant"' + (e.important ? ' checked' : '') + '><span>중요 일정 ★</span></label>' +
      '<label class="field"><span>반복</span><select id="calEvRepeat">' + Object.keys(REPEATS).map(function (k) {
        return '<option value="' + k + '"' + (e.repeat === k ? ' selected' : '') + '>' + REPEATS[k] + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field" id="calEvUntilField"><span>반복 종료일 (선택)</span><input type="date" id="calEvUntil" value="' + (e.repeatUntil || '') + '"></label>' +
      '<label class="field full"><span>메모</span><textarea id="calEvMemo" rows="2" maxlength="300" placeholder="장소, 준비물, 참고 메모">' + esc(e.memo) + '</textarea></label>' +
      '</div>' +
      '<p class="modal-note">반복 일정은 시작일부터 반복 종료일(비우면 계속)까지 표시됩니다.</p>' +
      '<div class="modal-foot">' + (editing ? '<button type="button" class="btn ghost" id="calEvDelete" style="margin-right:auto;color:var(--bad)">' + MS.icon('trash') + '삭제</button>' : '') +
      '<button type="button" class="btn ghost" data-close>취소</button><button type="button" class="btn primary" id="calEvSave">' + MS.icon('check') + (editing ? '수정' : '저장') + '</button></div>';

    var box = MS.openModal(html);
    function syncFields() {
      var allDay = box.querySelector('#calEvAllDay').checked;
      box.querySelector('#calEvStart').disabled = allDay;
      box.querySelector('#calEvEnd').disabled = allDay;
      var rep = box.querySelector('#calEvRepeat').value;
      box.querySelector('#calEvUntilField').hidden = rep === 'none';
    }
    syncFields();
    box.querySelector('#calEvAllDay').addEventListener('change', syncFields);
    box.querySelector('#calEvRepeat').addEventListener('change', syncFields);
    $$('[data-close]', box).forEach(function (b) { b.addEventListener('click', MS.closeModal); });
    box.querySelector('#calEvTitle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); box.querySelector('#calEvSave').click(); }
    });
    box.querySelector('#calEvSave').addEventListener('click', function () {
      var title = box.querySelector('#calEvTitle').value.trim();
      var date = box.querySelector('#calEvDate').value;
      if (!title) { MS.toast('일정 제목을 입력해 주세요', 'err'); box.querySelector('#calEvTitle').focus(); return; }
      if (!date) { MS.toast('날짜를 골라 주세요', 'err'); return; }
      var allDay = box.querySelector('#calEvAllDay').checked;
      var start = box.querySelector('#calEvStart').value || '09:00';
      var end = box.querySelector('#calEvEnd').value || '10:00';
      if (!allDay && end < start) { MS.toast('종료 시간은 시작 시간보다 늦어야 해요', 'err'); return; }
      var repeat = box.querySelector('#calEvRepeat').value;
      var until = repeat !== 'none' ? box.querySelector('#calEvUntil').value : '';
      if (until && until < date) { MS.toast('반복 종료일은 시작일보다 빠를 수 없어요', 'err'); return; }
      var data = {
        id: e.id || MS.uid('ev'), title: title, date: date, endDate: '', allDay: allDay, start: start, end: end,
        category: box.querySelector('#calEvCat').value, important: box.querySelector('#calEvImportant').checked,
        repeat: repeat, repeatUntil: until, memo: box.querySelector('#calEvMemo').value.trim()
      };
      if (editing) {
        var idx = state.events.findIndex(function (x) { return x.id === e.id; });
        if (idx !== -1) state.events[idx] = data; else state.events.push(data);
      } else state.events.push(data);
      ui.selected = date;
      ui.cursor = MS.parseYMD(date);
      save(); MS.closeModal(); renderAll();
      MS.toast(editing ? '일정을 수정했어요' : '일정을 추가했어요');
    });
    if (editing) {
      box.querySelector('#calEvDelete').addEventListener('click', function () {
        state.events = state.events.filter(function (x) { return x.id !== e.id; });
        save(); MS.closeModal(); renderAll();
        MS.toast('일정을 삭제했어요');
      });
    }
  }

  function openDdayModal() {
    var html = '<div class="modal-head"><h2 id="modalTitle">D-Day 추가</h2><button type="button" class="iconbtn" data-close aria-label="닫기">' + MS.icon('close') + '</button></div>' +
      '<div class="form-grid">' +
      '<label class="field full"><span>이름</span><input type="text" id="calDdTitle" maxlength="40" placeholder="예: 기말고사, 제주 여행, 카드 결제일"></label>' +
      '<label class="field full"><span>날짜</span><input type="date" id="calDdDate" value="' + MS.todayStr() + '"></label>' +
      '</div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close>취소</button><button type="button" class="btn primary" id="calDdSave">' + MS.icon('check') + '추가</button></div>';
    var box = MS.openModal(html);
    $$('[data-close]', box).forEach(function (b) { b.addEventListener('click', MS.closeModal); });
    box.querySelector('#calDdTitle').addEventListener('keydown', function (e) { if (e.key === 'Enter') box.querySelector('#calDdSave').click(); });
    box.querySelector('#calDdSave').addEventListener('click', function () {
      var title = box.querySelector('#calDdTitle').value.trim();
      var day = box.querySelector('#calDdDate').value;
      if (!title) { MS.toast('D-Day 이름을 입력해 주세요', 'err'); return; }
      if (!day) { MS.toast('날짜를 골라 주세요', 'err'); return; }
      state.ddays.push({ id: MS.uid('dd'), title: title, day: day });
      save(); MS.closeModal(); renderDday();
      MS.toast('D-Day를 추가했어요');
    });
  }

  /* ---------- navigation ---------- */
  function navigate(dir) {
    if (ui.view === 'week') ui.cursor = MS.addDays(ui.cursor, dir * 7);
    else ui.cursor = new Date(ui.cursor.getFullYear(), ui.cursor.getMonth() + dir, 1);
    renderAll();
  }
  function goToday() {
    ui.cursor = new Date();
    ui.selected = MS.todayStr();
    renderAll();
    MS.toast('오늘로 이동했어요');
  }
  function selectDate(ds) {
    ui.selected = ds;
    renderAll();
  }

  /* ---------- init ---------- */
  function init() {
    load();
    $('#calPrev').addEventListener('click', function () { navigate(-1); });
    $('#calNext').addEventListener('click', function () { navigate(1); });
    $('#calToday').addEventListener('click', goToday);
    $('#calViewSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-view]'); if (!b) return;
      ui.view = b.getAttribute('data-view');
      renderAll();
      MS.toast(b.textContent + ' 보기');
    });
    $('#calAddBtn').addEventListener('click', function () { openEventModal(null, ui.selected || MS.todayStr()); });
    $('#calSelAddBtn').addEventListener('click', function () { openEventModal(null, ui.selected || MS.todayStr()); });
    $('#calDdayAddBtn').addEventListener('click', openDdayModal);

    $('#calMonth').addEventListener('click', function (e) {
      var evBtn = e.target.closest('[data-ev]');
      if (evBtn) { var ev = getEvent(evBtn.getAttribute('data-ev')); if (ev) openEventModal(ev); return; }
      var cell = e.target.closest('.cal-cell');
      if (cell) selectDate(cell.getAttribute('data-date'));
    });
    $('#calMonth').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cell = e.target.closest('.cal-cell');
      if (cell && e.target === cell) { e.preventDefault(); selectDate(cell.getAttribute('data-date')); }
    });
    $('#calWeek').addEventListener('click', function (e) {
      var evBtn = e.target.closest('[data-ev]');
      if (evBtn) { var ev = getEvent(evBtn.getAttribute('data-ev')); if (ev) openEventModal(ev); return; }
      var sel = e.target.closest('[data-select]');
      if (sel) selectDate(sel.getAttribute('data-select'));
    });
    $('#calAgenda').addEventListener('click', function (e) {
      var evBtn = e.target.closest('[data-ev]');
      if (evBtn) { var ev = getEvent(evBtn.getAttribute('data-ev')); if (ev) openEventModal(ev); }
    });
    $('#calTodayList').addEventListener('click', function (e) {
      var evBtn = e.target.closest('[data-ev]');
      if (evBtn) { var ev = getEvent(evBtn.getAttribute('data-ev')); if (ev) openEventModal(ev); }
    });
    $('#calSelList').addEventListener('click', function (e) {
      var evBtn = e.target.closest('[data-ev]');
      if (evBtn) { var ev = getEvent(evBtn.getAttribute('data-ev')); if (ev) openEventModal(ev); }
    });
    $('#calDdayList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del-dday]');
      if (!btn) return;
      var id = btn.getAttribute('data-del-dday');
      state.ddays = state.ddays.filter(function (x) { return x.id !== id; });
      save(); renderDday();
      MS.toast('D-Day를 삭제했어요');
    });
    renderAll();
  }

  MS.register({
    id: 'calendar',
    init: init,
    show: function () { renderToday(); renderDday(); if (ui.view === 'month') renderMonth(); },
    commands: [
      { group: '캘린더', label: '새 일정 추가', keywords: 'new event 일정', icon: 'plus', run: function () { openEventModal(null, ui.selected || MS.todayStr()); } },
      { group: '캘린더', label: '오늘로 이동', keywords: 'today 오늘', icon: 'calendar', run: goToday },
      { group: '캘린더', label: 'D-Day 추가', keywords: 'dday 디데이', icon: 'clock', run: openDdayModal }
    ],
    exportData: function () { return { events: state.events, ddays: state.ddays }; },
    importData: function (d) {
      if (!d || !Array.isArray(d.events)) return false;
      MS.store.set(KEY, { events: d.events, ddays: Array.isArray(d.ddays) ? d.ddays : [] });
      state.events = []; state.ddays = [];
      load(); renderAll();
      return true;
    },
    count: function () { return state.events.length; }
  });
})();
