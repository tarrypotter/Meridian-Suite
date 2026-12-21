/* Meridian Suite v2 — 02 Focus & Sprint */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'focus';
  var PHASES = { focus: { label: '집중', en: 'FOCUS' }, short: { label: '짧은 휴식', en: 'SHORT BREAK' }, long: { label: '긴 휴식', en: 'LONG BREAK' } };
  var RING_C = 2 * Math.PI * 146;

  var state = {
    tasks: [], sessions: [], activeTaskId: null,
    settings: { focus: 25, short: 5, long: 15, rounds: 4, sound: true, noise: 'none', volume: 40, auto: false, dnd: true },
    cycleCount: 0, phase: 'focus'
  };
  var rt = { running: false, endsAt: 0, remainingMs: 0, totalMs: 0, tickId: null, dndOn: false, wakeLock: null };

  /* ---------- audio ---------- */
  var actx = null, noiseSrc = null, noiseGain = null, noiseNodes = [];
  function ensureAudio() {
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
      return actx;
    } catch (e) { return null; }
  }
  function makeNoiseBuffer(ctx, type) {
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    if (type === 'brown') {
      var last = 0;
      for (var i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * 3.2;
      }
    } else {
      for (var j = 0; j < len; j++) data[j] = Math.random() * 2 - 1;
    }
    return buf;
  }
  function stopNoise() {
    try { if (noiseSrc) { noiseSrc.stop(); noiseSrc.disconnect(); } } catch (e) {}
    noiseNodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
    noiseSrc = null; noiseGain = null; noiseNodes = [];
  }
  function startNoise() {
    stopNoise();
    if (!state.settings.sound || state.settings.noise === 'none' || !rt.running) return;
    var ctx = ensureAudio(); if (!ctx) return;
    try {
      var src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, state.settings.noise === 'brown' ? 'brown' : 'white');
      src.loop = true;
      var gain = ctx.createGain();
      gain.gain.value = (state.settings.volume / 100) * 0.16;
      var last = src;
      if (state.settings.noise === 'rain') {
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.4;
        var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
        src.connect(lp); lp.connect(hp); last = hp;
      } else if (state.settings.noise === 'brown') {
        var lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 700;
        src.connect(lp2); last = lp2;
      }
      last.connect(gain); gain.connect(ctx.destination);
      src.start();
      noiseSrc = src; noiseGain = gain; noiseNodes = [gain, last];
    } catch (e) {}
  }
  function beep() {
    if (!state.settings.sound) return;
    var ctx = ensureAudio(); if (!ctx) return;
    try {
      var now = ctx.currentTime;
      [[880, 0, 0.14], [1174.66, 0.17, 0.22]].forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, now + n[1]);
        g.gain.exponentialRampToValueAtTime(0.14, now + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + n[2]);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + n[1]); o.stop(now + n[1] + n[2] + 0.03);
      });
    } catch (e) {}
  }
  async function requestWakeLock() {
    try {
      if (navigator.wakeLock && !rt.wakeLock) {
        rt.wakeLock = await navigator.wakeLock.request('screen');
        rt.wakeLock.addEventListener('release', function () { rt.wakeLock = null; });
      }
    } catch (e) {}
  }
  function releaseWakeLock() {
    try { if (rt.wakeLock) rt.wakeLock.release(); } catch (e) {}
    rt.wakeLock = null;
  }

  /* ---------- load / save ---------- */
  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object') {
      state.tasks = Array.isArray(d.tasks) ? d.tasks.filter(function (t) { return t && t.title; }) : [];
      state.sessions = Array.isArray(d.sessions) ? d.sessions.filter(function (s) { return s && s.endedAt; }) : [];
      state.activeTaskId = d.activeTaskId || null;
      state.cycleCount = MS.clamp(Number(d.cycleCount) || 0, 0, 20);
      state.phase = PHASES[d.phase] ? d.phase : 'focus';
      if (d.settings && typeof d.settings === 'object') {
        var s = d.settings;
        state.settings.focus = MS.clamp(MS.num(s.focus, 25), 1, 180);
        state.settings.short = MS.clamp(MS.num(s.short, 5), 1, 60);
        state.settings.long = MS.clamp(MS.num(s.long, 15), 1, 90);
        state.settings.rounds = MS.clamp(MS.num(s.rounds, 4), 2, 8);
        state.settings.sound = s.sound !== false;
        state.settings.noise = ['none', 'brown', 'white', 'rain'].indexOf(s.noise) !== -1 ? s.noise : 'none';
        state.settings.volume = MS.clamp(MS.num(s.volume, 40), 0, 100);
        state.settings.auto = !!s.auto;
        state.settings.dnd = s.dnd !== false;
      }
    }
  }
  function save() {
    MS.store.set(KEY, {
      tasks: state.tasks, sessions: state.sessions, activeTaskId: state.activeTaskId,
      settings: state.settings, cycleCount: state.cycleCount, phase: state.phase
    });
  }
  function phaseMinutes(p) { return state.settings[p] * 60000; }
  function activeTask() { return state.tasks.filter(function (t) { return t.id === state.activeTaskId; })[0] || null; }
  function fmtClock(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60), ss = s % 60;
    return MS.pad2(m) + ':' + MS.pad2(ss);
  }
  function todaySessions() { var t = MS.todayStr(); return state.sessions.filter(function (s) { return s.date === t; }); }
  function minsOf(list) { return Math.round(list.reduce(function (a, s) { return a + (Number(s.minutes) || 0); }, 0)); }

  /* ---------- render ---------- */
  function renderSettingsInputs() {
    var s = state.settings;
    $('#fcSetFocus').value = s.focus; $('#fcSetShort').value = s.short;
    $('#fcSetLong').value = s.long; $('#fcSetRounds').value = s.rounds;
    $('#fcAuto').checked = s.auto; $('#fcDnd').checked = s.dnd;
    $('#fcNoise').value = s.noise; $('#fcVol').value = s.volume;
    var mb = $('#fcMuteBtn');
    mb.setAttribute('aria-pressed', s.sound ? 'false' : 'true');
    mb.setAttribute('aria-label', s.sound ? '소리 음소거' : '소리 켜기');
    mb.innerHTML = MS.icon(s.sound ? 'volume' : 'mute');
  }
  function renderPhaseUI() {
    var p = state.phase;
    $$('#fcPhaseSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-phase') === p); });
    $('#fcPhaseLabel').textContent = PHASES[p].label;
    $('.fc-ring-wrap').setAttribute('data-phase', p);
    var task = activeTask();
    $('#fcTaskHint').textContent = p === 'focus' ? (task ? task.title : '작업을 선택하세요') : '잠시 쉬어가세요';
    var dots = '';
    for (var i = 0; i < state.settings.rounds; i++) {
      var cls = i < state.cycleCount % (state.settings.rounds + 1) || (state.cycleCount >= state.settings.rounds && false) ? 'done' : (i === state.cycleCount && p === 'focus' ? 'now' : '');
      if (state.cycleCount >= state.settings.rounds) cls = 'done';
      dots += '<span class="fc-dot ' + cls + '"></span>';
    }
    $('#fcCycle').innerHTML = dots;
    $('#fcCycle').title = '긴 휴식까지 ' + state.settings.rounds + '회 중 ' + Math.min(state.cycleCount, state.settings.rounds) + '회';
  }
  function renderTimer() {
    var txt = fmtClock(rt.remainingMs);
    $('#fcTime').textContent = txt;
    var frac = rt.totalMs > 0 ? MS.clamp(rt.remainingMs / rt.totalMs, 0, 1) : 1;
    $('#fcRingFg').style.strokeDashoffset = String(RING_C * (1 - frac));
    $('#fcRingFg').style.strokeDasharray = String(RING_C);
    var btn = $('#fcStart');
    btn.innerHTML = MS.icon(rt.running ? 'pause' : 'play') + '<span id="fcStartLabel">' + (rt.running ? '일시정지' : (rt.remainingMs < rt.totalMs ? '계속' : '시작')) + '</span>';
    $('#dndTime').textContent = txt;
    $('#dndBar').style.width = (frac * 100) + '%';
    $('#dndPhase').textContent = PHASES[state.phase].label;
    $('#dndCycle').textContent = '사이클 ' + Math.min(state.cycleCount + (state.phase === 'focus' ? 1 : 0), state.settings.rounds) + ' / ' + state.settings.rounds;
    var task = activeTask();
    $('#dndTask').textContent = state.phase === 'focus' ? (task ? task.title : '오늘의 집중') : '잠시 숨을 고르세요';
    $('#dndToggle').innerHTML = MS.icon(rt.running ? 'pause' : 'play') + '<span id="dndToggleLabel">' + (rt.running ? '일시정지' : '계속') + '</span>';
  }
  function renderTasks() {
    var host = $('#fcTasks');
    var t = MS.todayStr();
    var todayFocus = state.sessions.filter(function (s) { return s.date === t && s.phase === 'focus'; });
    if (!state.tasks.length) {
      host.innerHTML = '<div class="empty">' + MS.icon('check') + '<b>작업이 없어요</b>할 일을 적어 두면 집중 세션이 그 작업에 쌓입니다.</div>';
    } else {
      host.innerHTML = state.tasks.map(function (task) {
        var mins = todayFocus.filter(function (s) { return s.taskId === task.id; }).reduce(function (a, s) { return a + (Number(s.minutes) || 0); }, 0);
        return '<div class="fc-task-row' + (task.id === state.activeTaskId ? ' active' : '') + (task.done ? ' done' : '') + '" data-id="' + task.id + '">' +
          '<button type="button" class="fc-task-check" data-act="done" aria-label="' + (task.done ? '완료 해제' : '완료') + '">' + MS.icon('check') + '</button>' +
          '<button type="button" class="fc-task-title" data-act="pick" title="' + MS.escAttr(task.title) + '">' + esc(task.title) + '</button>' +
          '<span class="fc-task-mins">' + (mins ? mins + '분' : '') + '</span>' +
          '<button type="button" class="iconbtn sm danger" data-act="del" aria-label="작업 삭제">' + MS.icon('close') + '</button>' +
          '</div>';
      }).join('');
    }
    var todayFocusAll = state.sessions.filter(function (s) { return s.date === t && s.phase === 'focus'; });
    $('#fcTaskTotal').textContent = '오늘 ' + minsOf(todayFocusAll) + '분';
  }
  function renderStats() {
    var days = [];
    var now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var ds = MS.toDateStr(d);
      var mins = minsOf(state.sessions.filter(function (s) { return s.date === ds && s.phase === 'focus'; }));
      days.push({ date: ds, d: d, mins: mins, today: i === 0 });
    }
    var max = Math.max.apply(null, days.map(function (x) { return x.mins; }).concat([30]));
    $('#fcChart').innerHTML = days.map(function (x) {
      var h = Math.max(4, Math.round((x.mins / max) * 100));
      var label = x.today ? '오늘' : MS.weekdayKo(x.d);
      return '<div class="fc-day' + (x.today ? ' today' : '') + (x.mins ? ' has' : '') + '" title="' + x.date + ' · ' + x.mins + '분">' +
        '<span class="fc-day-val">' + (x.mins ? x.mins + '분' : '') + '</span>' +
        '<div class="fc-day-bar" style="height:' + h + '%"></div>' +
        '<span class="fc-day-label">' + label + '</span></div>';
    }).join('');
    var today = days[6].mins, week = days.reduce(function (a, x) { return a + x.mins; }, 0);
    $('#fcTodayTotal').textContent = today + '분';
    $('#fcWeekTotal').textContent = week + '분';
    var t = MS.todayStr();
    var log = state.sessions.filter(function (s) { return s.date === t; }).sort(function (a, b) { return b.endedAt - a.endedAt; });
    var host = $('#fcTodayLog');
    if (!log.length) {
      host.innerHTML = '<div class="empty" style="padding:14px 8px">' + MS.icon('clock') + '<span>오늘 완료한 세션이 아직 없어요.</span></div>';
    } else {
      host.innerHTML = log.slice(0, 12).map(function (s) {
        var tm = new Date(s.endedAt);
        return '<div class="fc-log-row"><span class="dot' + (s.phase !== 'focus' ? ' break' : '') + '"></span><b>' +
          esc(s.phase === 'focus' ? (s.taskTitle || '집중') : PHASES[s.phase].label) + '</b><time>' + MS.pad2(tm.getHours()) + ':' + MS.pad2(tm.getMinutes()) + ' · ' + s.minutes + '분</time></div>';
      }).join('');
    }
  }
  function renderAll() {
    if (!rt.totalMs) { rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs; }
    renderSettingsInputs(); renderPhaseUI(); renderTimer(); renderTasks(); renderStats();
  }

  /* ---------- timer control ---------- */
  function setPhase(phase, opts) {
    if (!PHASES[phase]) return;
    if (rt.running) pauseTimer(true);
    state.phase = phase;
    rt.totalMs = phaseMinutes(phase);
    rt.remainingMs = rt.totalMs;
    save();
    renderPhaseUI(); renderTimer();
    if (!opts || !opts.silent) MS.toast(PHASES[phase].label + ' ' + state.settings[phase] + '분으로 맞췄어요');
  }
  function startTimer(forceOverlay) {
    if (rt.running) return;
    if (rt.remainingMs <= 0) { rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs; }
    rt.running = true;
    rt.endsAt = Date.now() + rt.remainingMs;
    clearInterval(rt.tickId);
    rt.tickId = setInterval(tick, 250);
    startNoise();
    if (state.phase === 'focus') { requestWakeLock(); if (state.settings.dnd || forceOverlay) showDnd(); }
    else hideDnd();
    renderTimer();
  }
  function pauseTimer(silent) {
    if (!rt.running) return;
    rt.running = false;
    clearInterval(rt.tickId); rt.tickId = null;
    rt.remainingMs = Math.max(0, rt.endsAt - Date.now());
    stopNoise(); releaseWakeLock();
    renderTimer();
    if (!silent) MS.toast('일시정지 · ' + fmtClock(rt.remainingMs));
  }
  function tick() {
    if (!rt.running) return;
    rt.remainingMs = Math.max(0, rt.endsAt - Date.now());
    if (rt.remainingMs <= 0) { completePhase(); return; }
    renderTimer();
  }
  function logSession(phase) {
    var task = activeTask();
    var mins = Math.round(state.settings[phase]);
    state.sessions.push({
      id: MS.uid('s'), taskId: phase === 'focus' && task ? task.id : null,
      taskTitle: phase === 'focus' && task ? task.title : '', phase: phase, minutes: mins,
      startedAt: rt.endsAt - phaseMinutes(phase), endedAt: Date.now(), date: MS.todayStr()
    });
    if (state.sessions.length > 900) state.sessions = state.sessions.slice(-900);
  }
  function nextPhaseAfter(p) {
    if (p === 'focus') return state.cycleCount >= state.settings.rounds ? 'long' : 'short';
    return 'focus';
  }
  function completePhase() {
    var finished = state.phase;
    rt.running = false; clearInterval(rt.tickId); rt.tickId = null;
    rt.remainingMs = 0;
    stopNoise(); releaseWakeLock(); beep();
    logSession(finished);
    if (finished === 'focus') state.cycleCount = Math.min(state.cycleCount + 1, state.settings.rounds + 1);
    var next = nextPhaseAfter(finished);
    if (finished === 'long') state.cycleCount = 0;
    state.phase = next;
    rt.totalMs = phaseMinutes(next); rt.remainingMs = rt.totalMs;
    save();
    renderPhaseUI(); renderTimer(); renderTasks(); renderStats();
    hideDnd();
    if (finished === 'focus') MS.toast('집중 완료! ' + state.settings.focus + '분을 기록했어요 · ' + PHASES[next].label + ' ' + state.settings[next] + '분');
    else MS.toast(PHASES[finished].label + ' 끝 · 다시 집중할 시간이에요');
    if (state.settings.auto) {
      setTimeout(function () { if (!rt.running && document.body.getAttribute('data-module') === 'focus') startTimer(); }, 900);
    }
  }
  function skipPhase() {
    if (rt.running) pauseTimer(true);
    var cur = state.phase;
    var next = cur === 'focus' ? 'short' : 'focus';
    if (cur === 'long') state.cycleCount = 0;
    state.phase = next; rt.totalMs = phaseMinutes(next); rt.remainingMs = rt.totalMs;
    save(); renderPhaseUI(); renderTimer(); hideDnd();
    MS.toast(PHASES[cur].label + '를 건너뛰고 ' + PHASES[next] + '(으)로 갔어요');
  }
  function resetTimer() {
    if (rt.running) pauseTimer(true);
    rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs;
    renderTimer();
    MS.toast('타이머를 처음으로 되돌렸어요');
  }

  /* ---------- DND overlay ---------- */
  function showDnd() {
    rt.dndOn = true;
    $('#dndOverlay').hidden = false;
    renderTimer();
  }
  function hideDnd() {
    rt.dndOn = false;
    $('#dndOverlay').hidden = true;
  }

  /* ---------- tasks ---------- */
  function addTask(title) {
    var t = title.trim();
    if (!t) return false;
    state.tasks.unshift({ id: MS.uid('t'), title: t.slice(0, 80), done: false, createdAt: Date.now(), doneAt: null });
    if (!state.activeTaskId) state.activeTaskId = state.tasks[0].id;
    save(); renderTasks(); renderPhaseUI(); renderTimer();
    MS.toast('작업을 추가했어요');
    return true;
  }

  /* ---------- init ---------- */
  function init() {
    load();
    rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs;

    $('#fcStart').addEventListener('click', function () { if (rt.running) pauseTimer(); else startTimer(); });
    $('#fcReset').addEventListener('click', resetTimer);
    $('#fcSkip').addEventListener('click', skipPhase);
    $('#fcPhaseSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-phase]');
      if (!b) return;
      setPhase(b.getAttribute('data-phase'));
    });
    $('#fcDndQuick').addEventListener('click', function () {
      if (rt.running) { showDnd(); return; }
      if (state.phase !== 'focus') setPhase('focus', { silent: true });
      showDnd();
      if (!rt.running) startTimer(true);
      MS.toast('방해금지 집중 모드로 시작했어요');
    });
    $('#fcTaskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#fcTaskInput');
      if (addTask(inp.value)) { inp.value = ''; inp.focus(); }
      else MS.toast('할 일을 입력해 주세요', 'err');
    });
    $('#fcTasks').addEventListener('click', function (e) {
      var row = e.target.closest('.fc-task-row'); if (!row) return;
      var id = row.getAttribute('data-id');
      var task = state.tasks.filter(function (t) { return t.id === id; })[0]; if (!task) return;
      var actBtn = e.target.closest('[data-act]');
      var act = actBtn ? actBtn.getAttribute('data-act') : 'pick';
      if (act === 'done') {
        task.done = !task.done; task.doneAt = task.done ? Date.now() : null;
        save(); renderTasks();
        MS.toast(task.done ? '작업을 완료로 표시했어요' : '완료를 해제했어요');
      } else if (act === 'del') {
        state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
        if (state.activeTaskId === id) state.activeTaskId = state.tasks.length ? state.tasks[0].id : null;
        save(); renderTasks(); renderPhaseUI(); renderTimer();
        MS.toast('작업을 지웠어요');
      } else {
        state.activeTaskId = state.activeTaskId === id ? null : id;
        save(); renderTasks(); renderPhaseUI(); renderTimer();
        if (state.activeTaskId) MS.toast('‘' + task.title + '’ 작업에 세션을 묶어요');
      }
    });
    $$('.fc-presets .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        var p = c.getAttribute('data-preset').split(',').map(Number);
        state.settings.focus = p[0]; state.settings.short = p[1]; state.settings.long = p[2]; state.settings.rounds = p[3];
        if (rt.running) pauseTimer(true);
        rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs;
        save(); renderAll();
        MS.toast('사이클 프리셋 ' + p[0] + '/' + p[1] + '/' + p[2] + '을 적용했어요');
      });
    });
    $('#fcApplySet').addEventListener('click', function () {
      var f = MS.clamp(MS.num($('#fcSetFocus').value, 25), 1, 180);
      var s = MS.clamp(MS.num($('#fcSetShort').value, 5), 1, 60);
      var l = MS.clamp(MS.num($('#fcSetLong').value, 15), 1, 90);
      var r = MS.clamp(MS.num($('#fcSetRounds').value, 4), 2, 8);
      state.settings.focus = Math.round(f); state.settings.short = Math.round(s);
      state.settings.long = Math.round(l); state.settings.rounds = Math.round(r);
      if (rt.running) pauseTimer(true);
      if (state.cycleCount > state.settings.rounds) state.cycleCount = 0;
      rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs;
      save(); renderAll();
      MS.toast('사이클 설정을 적용했어요 · 집중 ' + state.settings.focus + '분');
    });
    $('#fcAuto').addEventListener('change', function () { state.settings.auto = this.checked; save(); MS.toast(this.checked ? '다음 단계를 자동으로 시작해요' : '자동 시작을 껐어요'); });
    $('#fcDnd').addEventListener('change', function () { state.settings.dnd = this.checked; save(); MS.toast(this.checked ? '방해금지 집중 모드를 켰어요' : '방해금지 집중 모드를 껐어요'); });
    $('#fcNoise').addEventListener('change', function () {
      state.settings.noise = this.value; save();
      if (rt.running) startNoise();
      MS.toast(this.value === 'none' ? '배경음을 껐어요' : '배경음: ' + this.options[this.selectedIndex].text);
    });
    $('#fcVol').addEventListener('input', function () { state.settings.volume = Number(this.value) || 0; if (rt.running && noiseGain) { try { noiseGain.gain.value = (state.settings.volume / 100) * 0.16; } catch (e) {} } });
    $('#fcVol').addEventListener('change', function () { save(); });
    $('#fcMuteBtn').addEventListener('click', function () {
      state.settings.sound = !state.settings.sound;
      save(); renderSettingsInputs();
      if (!state.settings.sound) stopNoise(); else if (rt.running) startNoise();
      MS.toast(state.settings.sound ? '소리를 켰어요' : '음소거했어요');
    });
    $('#dndToggle').addEventListener('click', function () { if (rt.running) pauseTimer(); else startTimer(); });
    $('#dndExit').addEventListener('click', function () { hideDnd(); MS.toast('집중 모드에서 나왔어요 · 타이머는 계속 돼요'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#dndOverlay').hidden) hideDnd();
    });
    renderAll();
  }

  MS.register({
    id: 'focus',
    init: init,
    show: function () { renderTasks(); renderStats(); renderPhaseUI(); renderTimer(); },
    commands: [
      { group: '포커스', label: '타이머 시작 / 일시정지', keywords: 'focus start pause 타이머', icon: 'play', run: function () { if (rt.running) pauseTimer(); else startTimer(); } },
      { group: '포커스', label: '타이머 리셋', keywords: 'reset 리셋', icon: 'reset', run: resetTimer },
      { group: '포커스', label: '방해금지 집중 모드 켜기', keywords: 'dnd 집중', icon: 'expand', run: function () { if (!rt.running) startTimer(); if (state.phase === 'focus') showDnd(); } }
    ],
    exportData: function () { return { tasks: state.tasks, sessions: state.sessions, activeTaskId: state.activeTaskId, settings: state.settings, cycleCount: state.cycleCount, phase: state.phase }; },
    importData: function (d) {
      if (!d || typeof d !== 'object') return false;
      stopNoise(); if (rt.running) { rt.running = false; clearInterval(rt.tickId); }
      MS.store.remove(KEY); load();
      if (Array.isArray(d.tasks)) state.tasks = d.tasks;
      if (Array.isArray(d.sessions)) state.sessions = d.sessions;
      state.activeTaskId = d.activeTaskId || null;
      if (d.settings) state.settings = Object.assign(state.settings, d.settings);
      state.cycleCount = Number(d.cycleCount) || 0;
      state.phase = PHASES[d.phase] ? d.phase : 'focus';
      rt.totalMs = phaseMinutes(state.phase); rt.remainingMs = rt.totalMs;
      save(); renderAll();
      return true;
    },
    count: function () { return state.sessions.length; }
  });
})();
