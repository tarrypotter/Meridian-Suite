/* Meridian Suite v2 — 07 Mood Journal (감정관리 노트) */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'mood';
  var SCORES = [
    { v: 1, label: '매우 지침' }, { v: 2, label: '가라앉음' }, { v: 3, label: '보통' },
    { v: 4, label: '괜찮음' }, { v: 5, label: '아주 좋음' }
  ];
  var TAGS = ['기쁨', '설렘', '뿌듯', '평온', '감사', '피곤', '무기력', '불안', '스트레스', '화남', '서운', '슬픔'];
  var ROUTINES = {
    '피곤': ['4·7·8 호흡이나 긴 호흡으로 몸을 먼저 가라앉히기', '따뜻한 물 한 컵, 불 끄고 10분 눈 감고 쉬기', '오늘 남은 일은 ‘꼭 해야 할 하나’만 남기기'],
    '무기력': ['할 일을 5분짜리 한 조각으로 쪼개기', '세수·물 한 컵·창문 열기처럼 몸을 깨우는 작은 행동 하나', '자책 대신 “지금 에너지가 낮구나”라고 적어 주기'],
    '불안': ['박스 호흡 4·4·4·4를 4회 반복하기', '눈에 보이는 것 5개, 들리는 것 4개, 만져지는 것 3개 세어 보기', '걱정을 종이에 한 줄로 적고, 지금 내가 할 수 있는 것만 동그라미 치기'],
    '스트레스': ['자리에서 일어나 2분 천천히 걷기', '어깨를 귀 쪽으로 올렸다가 5초 뒤 툭 내리기 ×3', '해야 할 일 중 내일로 미룰 수 있는 것 하나 정해서 미루기'],
    '화남': ['6초 들이쉬고 6초 내쉬기를 5회', '지금 상황에서 잠깐 물리적으로 자리를 떼기', '화가 난 이유를 “나는 ___해서 서운했다” 문장으로 적어 보기'],
    '서운': ['느낌을 평가하지 않고 “…해서 서운했어”라고 한 줄 적기', '나를 편들어 줄 사람이나 음악을 떠올리기', '따뜻한 음료나 샤워처럼 몸을 감싸는 행동 하나'],
    '슬픔': ['울고 싶으면 울고, 물 마시고 표정 근육을 풀어 주기', '신뢰하는 사람에게 “오늘 좀 힘들어” 한 줄 보내기', '스스로에게 “그럴 수 있어”라고 말해 주기'],
    '기쁨': ['이 순간을 한 줄로 남겨 두면 나중에 다시 꺼내 볼 수 있어요', '고마운 사람에게 짧게 알려 주기', '오늘의 좋은 감각(소리·냄새·빛) 하나 기억해 두기'],
    '설렘': ['무엇이 설레게 했는지 한 줄로 적어 두기', '기대를 작은 행동 하나로 옮겨 보기', '들뜬 마음을 가라앉히려면 긴 숨 내쉬기 3회'],
    '뿌듯': ['오늘 해낸 일을 구체적으로 적어 두기', '다음 작은 목표 하나만 정하기', '나에게 작은 보상 하나 주기 (간식·산책·좋아하는 노래)'],
    '평온': ['좋은 상태를 유지할 수 있게 주변을 정리하기', '감사한 것 하나를 머릿속으로 떠올리기', '지금 호흡을 3번 천천히 이어 가기'],
    '감사': ['감사한 사람에게 짧은 문자 보내기', '그 일이 왜 좋았는지 한 줄 더 적기', '오늘의 감사 한 가지를 내일도 떠올려 보기']
  };
  var DEFAULT_ROUTINE = ['지금의 감정을 있는 그대로 알아차리기', '물 한 잔 마시고 어깨를 천천히 내리기', '호흡 가이드로 1분만 몸에 집중하기'];

  var state = { entries: [] };
  var form = { score: null, tags: [], editingId: null };
  var br = { running: false, phase: 0, left: 0, cycles: 0, timerId: null };

  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object' && Array.isArray(d.entries)) {
      state.entries = d.entries.filter(function (e) { return e && e.score; }).map(function (e) {
        var ts = Number(e.ts) || Date.now();
        var dt = new Date(ts);
        return {
          id: e.id || MS.uid('m'), ts: ts, date: e.date || MS.toDateStr(dt), time: e.time || MS.pad2(dt.getHours()) + ':' + MS.pad2(dt.getMinutes()),
          score: MS.clamp(Math.round(Number(e.score) || 3), 1, 5),
          tags: Array.isArray(e.tags) ? e.tags.filter(function (t) { return TAGS.indexOf(t) !== -1; }) : [],
          cause: String(e.cause || ''), note: String(e.note || '')
        };
      });
    }
  }
  function save() { MS.store.set(KEY, { entries: state.entries }); }

  function slotLabel(time) {
    var h = Number(String(time || '0:0').split(':')[0]) || 0;
    if (h >= 5 && h < 12) return '아침';
    if (h >= 12 && h < 18) return '오후';
    if (h >= 18 && h < 22) return '저녁';
    return '밤';
  }
  function fmtDay(ds) {
    var d = MS.parseYMD(ds);
    var today = MS.todayStr();
    var rel = ds === today ? ' · 오늘' : ds === MS.addDaysStr(today, -1) ? ' · 어제' : '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + MS.weekdayKo(d) + ')' + rel;
  }
  function avg(list) { return list.length ? list.reduce(function (a, e) { return a + e.score; }, 0) / list.length : 0; }

  /* ---------- form ---------- */
  function renderNow() {
    var d = new Date();
    $('#mdNow').textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + MS.weekdayKo(d) + '요일 · ' + slotLabel(MS.nowHM());
  }
  function renderScores() {
    $('#mdScores').innerHTML = SCORES.map(function (s) {
      return '<button type="button" class="md-score' + (form.score === s.v ? ' on' : '') + '" data-score="' + s.v + '" role="radio" aria-checked="' + (form.score === s.v ? 'true' : 'false') + '"><b>' + s.v + '</b><span>' + s.label + '</span></button>';
    }).join('');
  }
  function renderTags() {
    $('#mdTags').innerHTML = TAGS.map(function (t) {
      return '<button type="button" class="md-tag' + (form.tags.indexOf(t) !== -1 ? ' on' : '') + '" data-tag="' + esc(t) + '" aria-pressed="' + (form.tags.indexOf(t) !== -1 ? 'true' : 'false') + '">' + esc(t) + '</button>';
    }).join('');
  }
  function renderFormMeta() {
    var editing = !!form.editingId;
    $('#mdFormTitle').textContent = editing ? '기록 수정' : '지금 감정 기록';
    $('#mdSave').innerHTML = MS.icon('check') + (editing ? '수정하기' : '기록하기');
    $('#mdCancel').hidden = !editing;
    $('#mdEditHint').textContent = editing ? '기존 기록을 고치는 중' : '';
  }
  function resetForm() {
    form.score = null; form.tags = []; form.editingId = null;
    $('#mdCause').value = ''; $('#mdNote').value = '';
    renderScores(); renderTags(); renderFormMeta(); renderRoutine();
  }
  function loadForEdit(e) {
    form.editingId = e.id; form.score = e.score; form.tags = e.tags.slice();
    $('#mdCause').value = e.cause; $('#mdNote').value = e.note;
    renderScores(); renderTags(); renderFormMeta(); renderRoutine();
    $('#mdFormTitle').scrollIntoView({ block: 'start', behavior: 'smooth' });
    MS.toast('기록을 불러왔어요 · 고친 뒤 ‘수정하기’를 눌러 주세요');
  }
  function saveEntry() {
    if (!form.score) { MS.toast('지금 기분을 1~5점으로 골라 주세요', 'err'); return; }
    var cause = $('#mdCause').value.trim();
    var note = $('#mdNote').value.trim();
    if (form.editingId) {
      var e = state.entries.filter(function (x) { return x.id === form.editingId; })[0];
      if (e) { e.score = form.score; e.tags = form.tags.slice(); e.cause = cause; e.note = note; }
      save(); resetForm(); renderAll();
      MS.toast('기록을 수정했어요');
    } else {
      var now = new Date();
      var sc = form.score;
      state.entries.push({
        id: MS.uid('m'), ts: now.getTime(), date: MS.toDateStr(now),
        time: MS.pad2(now.getHours()) + ':' + MS.pad2(now.getMinutes()),
        score: sc, tags: form.tags.slice(), cause: cause, note: note
      });
      save(); resetForm(); renderAll();
      MS.toast('감정을 기록했어요 · ' + SCORES[sc - 1].label);
    }
  }

  /* ---------- routine ---------- */
  function currentMood() {
    if (form.tags.length) {
      for (var i = 0; i < TAGS.length; i++) if (form.tags.indexOf(TAGS[i]) !== -1) return { key: TAGS[i], from: 'tag' };
    }
    if (form.score) {
      if (form.score <= 2) return { key: '피곤', from: 'score', score: form.score };
      if (form.score === 3) return { key: '평온', from: 'score', score: form.score };
      return { key: '기쁨', from: 'score', score: form.score };
    }
    return { key: null };
  }
  function renderRoutine() {
    var m = currentMood();
    var host = $('#mdRoutine'), hint = $('#mdRoutineFor');
    if (!m.key) {
      hint.textContent = '지금 기분에 맞춰';
      host.innerHTML = '<div class="md-routine-head">기분 점수나 감정 태그를 고르면 지금 상태에 맞는 회복 루틴을 보여 드려요.</div>' +
        '<div class="md-routine-item"><i>01</i><span>물 한 잔 마시고 어깨를 천천히 내려 보세요.</span></div>' +
        '<div class="md-routine-item"><i>02</i><span>아래 호흡 가이드로 1분만 몸에 집중해도 좋아요.</span></div>';
      return;
    }
    var items = ROUTINES[m.key] || DEFAULT_ROUTINE;
    hint.textContent = m.from === 'tag' ? '‘' + m.key + '’에 맞춰' : '기분 ' + m.score + '점에 맞춰';
    host.innerHTML = '<div class="md-routine-head"><b>' + esc(m.key) + '</b>일 때의 회복 루틴</div>' +
      items.map(function (it, i) { return '<div class="md-routine-item"><i>' + MS.pad2(i + 1) + '</i><span>' + esc(it) + '</span></div>'; }).join('');
  }

  /* ---------- breathing ---------- */
  var BREATH = { box: { seq: [4, 4, 4, 4], labels: ['들숨', '멈춤', '날숨', '멈춤'] }, '478': { seq: [4, 7, 8], labels: ['들숨', '멈춤', '날숨'] }, '66': { seq: [6, 6], labels: ['들숨', '날숨'] } };
  function breathApply() {
    var cfg = BREATH[$('#mdBreathType').value] || BREATH.box;
    var label = cfg.labels[br.phase], sec = cfg.seq[br.phase];
    var circle = $('#mdBreathCircle');
    circle.classList.remove('inhale', 'exhale', 'hold');
    void circle.offsetWidth;
    var cls = label === '들숨' ? 'inhale' : label === '날숨' ? 'exhale' : 'hold';
    circle.style.transitionDuration = Math.max(0.4, sec - 0.4) + 's';
    circle.classList.add(cls);
    $('#mdBreathPhase').textContent = label;
    $('#mdBreathCount').textContent = br.left;
    $('#mdBreathCycles').textContent = br.cycles;
  }
  function breathStop(silent) {
    clearInterval(br.timerId); br.timerId = null; br.running = false;
    var circle = $('#mdBreathCircle');
    circle.classList.remove('inhale', 'exhale', 'hold');
    $('#mdBreathPhase').textContent = '준비';
    $('#mdBreathCount').textContent = '';
    $('#mdBreathBtn').textContent = '시작';
    if (!silent) MS.toast('호흡 가이드를 멈췄어요');
  }
  function breathStart() {
    var cfg = BREATH[$('#mdBreathType').value] || BREATH.box;
    br.running = true; br.phase = 0; br.cycles = 0; br.left = cfg.seq[0];
    $('#mdBreathBtn').textContent = '멈추기';
    breathApply();
    clearInterval(br.timerId);
    br.timerId = setInterval(function () {
      var c = BREATH[$('#mdBreathType').value] || BREATH.box;
      br.left--;
      if (br.left <= 0) {
        br.phase++;
        if (br.phase >= c.seq.length) {
          br.phase = 0; br.cycles++;
          if (br.cycles >= 4) {
            $('#mdBreathCycles').textContent = br.cycles;
            breathStop(true);
            MS.toast('4회 호흡을 마쳤어요 · 몸이 조금 가라앉았나요?');
            return;
          }
        }
        br.left = c.seq[br.phase];
        breathApply();
      } else {
        $('#mdBreathCount').textContent = br.left;
      }
    }, 1000);
  }

  /* ---------- chart ---------- */
  function renderChart() {
    var host = $('#mdChart');
    var today = MS.todayStr();
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var ds = MS.addDaysStr(today, -i);
      var list = state.entries.filter(function (e) { return e.date === ds; }).sort(function (a, b) { return a.ts - b.ts; });
      days.push({ ds: ds, list: list, avg: avg(list), today: i === 0 });
    }
    var first = MS.parseYMD(days[0].ds), last = MS.parseYMD(days[6].ds);
    $('#mdWeekRange').textContent = (first.getMonth() + 1) + '.' + first.getDate() + ' – ' + (last.getMonth() + 1) + '.' + last.getDate();
    var any = days.some(function (d) { return d.list.length; });
    var weekEntries = state.entries.filter(function (e) { return e.date >= days[0].ds && e.date <= today; });
    if (!any) {
      host.innerHTML = '<div class="empty" style="padding:26px 8px">' + MS.icon('mood') + '<b>이번 주 기록이 없어요</b>첫 감정을 기록하면 흐름이 그려집니다.</div>';
    } else {
      var W = 340, H = 168, padL = 30, padR = 12, padT = 14, padB = 28;
      var x = function (idx) { return padL + (idx * (W - padL - padR)) / 6; };
      var y = function (score) { return padT + ((5 - score) * (H - padT - padB)) / 4; };
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="최근 7일 감정 흐름 그래프">';
      [1, 3, 5].forEach(function (v) {
        svg += '<line x1="' + padL + '" y1="' + y(v) + '" x2="' + (W - padR) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1" stroke-dasharray="' + (v === 3 ? '4 4' : 'none') + '"/>';
        svg += '<text x="' + (padL - 7) + '" y="' + (y(v) + 3.5) + '" text-anchor="end" font-size="9.5" font-family="monospace" fill="var(--faint)">' + v + '</text>';
      });
      // average line path
      var pts = [];
      days.forEach(function (d, idx) { if (d.list.length) pts.push({ x: x(idx), y: y(d.avg), d: d }); });
      if (pts.length > 1) {
        var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' ');
        svg += '<path d="' + path + '" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>';
      }
      days.forEach(function (d, idx) {
        var cx = x(idx);
        var scoreColor = function (s) { return s <= 2 ? 'var(--bad)' : s === 3 ? 'var(--faint)' : 'var(--good)'; };
        d.list.forEach(function (e, j) {
          var off = d.list.length > 1 ? (j - (d.list.length - 1) / 2) * 5 : 0;
          svg += '<circle cx="' + (cx + off).toFixed(1) + '" cy="' + y(e.score).toFixed(1) + '" r="3.2" fill="' + scoreColor(e.score) + '"><title>' + esc(fmtDay(d.ds) + ' ' + e.time + ' · ' + e.score + '점 ' + (e.tags.join(' ') || '')) + '</title></circle>';
        });
        if (d.list.length) {
          svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + y(d.avg).toFixed(1) + '" r="5.2" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"><title>' + esc(fmtDay(d.ds) + ' 평균 ' + d.avg.toFixed(1) + '점') + '</title></circle>';
        }
        var dd = MS.parseYMD(d.ds);
        svg += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="' + (d.today ? 'var(--ink)' : 'var(--muted)') + '" font-weight="' + (d.today ? '700' : '500') + '">' + (d.today ? '오늘' : MS.weekdayKo(dd)) + '</text>';
      });
      svg += '</svg>';
      host.innerHTML = svg;
    }
    // week stats
    var tagCount = {};
    weekEntries.forEach(function (e) { e.tags.forEach(function (t) { tagCount[t] = (tagCount[t] || 0) + 1; }); });
    var topTag = Object.keys(tagCount).sort(function (a, b) { return tagCount[b] - tagCount[a]; })[0] || '—';
    var recordedDays = days.filter(function (d) { return d.list.length; }).length;
    $('#mdWeekStats').innerHTML =
      '<div><span>주간 평균</span><b>' + (weekEntries.length ? avg(weekEntries).toFixed(1) : '—') + '</b></div>' +
      '<div><span>기록 수</span><b>' + weekEntries.length + '</b></div>' +
      '<div><span>많은 감정</span><b class="txt">' + esc(topTag) + '</b></div>' +
      '<div><span>기록한 날</span><b>' + recordedDays + '/7</b></div>';
  }

  /* ---------- list ---------- */
  function renderList() {
    var host = $('#mdList');
    $('#mdCount').textContent = '총 ' + state.entries.length + '개 기록';
    if (!state.entries.length) {
      host.innerHTML = '<div class="empty">' + MS.icon('mood') + '<b>아직 감정 기록이 없어요</b>하루에 여러 번, 시간대별로 남겨 보세요.</div>';
      return;
    }
    var sorted = state.entries.slice().sort(function (a, b) { return b.ts - a.ts; });
    var groups = {};
    sorted.forEach(function (e) { (groups[e.date] = groups[e.date] || []).push(e); });
    var dates = Object.keys(groups).sort(function (a, b) { return a < b ? 1 : -1; });
    host.innerHTML = dates.map(function (ds) {
      var rows = groups[ds];
      return '<div class="md-day-head">' + fmtDay(ds) + '<span>평균 ' + avg(rows).toFixed(1) + '점 · ' + rows.length + '회</span></div>' +
        rows.map(function (e) {
          var tags = e.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
          return '<div class="md-item" data-id="' + e.id + '" data-score="' + e.score + '">' +
            '<span class="md-item-score" aria-label="' + e.score + '점">' + e.score + '</span>' +
            '<div class="md-item-main">' +
            '<div class="md-item-top"><time>' + esc(e.time) + ' · ' + slotLabel(e.time) + '</time>' + (tags ? '<div class="md-item-tags">' + tags + '</div>' : '') + '</div>' +
            (e.cause ? '<div class="md-item-cause">' + esc(e.cause) + '</div>' : '') +
            (e.note ? '<div class="md-item-note">' + esc(e.note) + '</div>' : '') +
            '</div>' +
            '<div class="md-item-actions"><button type="button" class="iconbtn" data-act="edit" aria-label="기록 수정">' + MS.icon('edit') + '</button>' +
            '<button type="button" class="iconbtn danger" data-act="del" aria-label="기록 삭제">' + MS.icon('trash') + '</button></div></div>';
        }).join('');
    }).join('');
  }

  function renderAll() {
    renderNow(); renderScores(); renderTags(); renderFormMeta(); renderRoutine(); renderChart(); renderList();
  }

  /* ---------- init ---------- */
  function init() {
    load();
    $('#mdScores').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-score]'); if (!b) return;
      form.score = Number(b.getAttribute('data-score'));
      renderScores(); renderRoutine();
    });
    $('#mdTags').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tag]'); if (!b) return;
      var t = b.getAttribute('data-tag');
      var idx = form.tags.indexOf(t);
      if (idx === -1) form.tags.push(t); else form.tags.splice(idx, 1);
      renderTags(); renderRoutine();
    });
    $('#mdSave').addEventListener('click', saveEntry);
    $('#mdCancel').addEventListener('click', function () { resetForm(); MS.toast('수정을 취소했어요'); });
    $('#mdCause').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveEntry(); } });
    $('#mdList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]'); if (!btn) return;
      var item = btn.closest('.md-item'); if (!item) return;
      var id = item.getAttribute('data-id');
      var entry = state.entries.filter(function (x) { return x.id === id; })[0]; if (!entry) return;
      if (btn.getAttribute('data-act') === 'edit') loadForEdit(entry);
      else {
        state.entries = state.entries.filter(function (x) { return x.id !== id; });
        if (form.editingId === id) resetForm();
        save(); renderAll();
        MS.toast('기록을 삭제했어요');
      }
    });
    $('#mdBreathBtn').addEventListener('click', function () { if (br.running) breathStop(); else breathStart(); });
    $('#mdBreathType').addEventListener('change', function () {
      if (br.running) breathStop(true);
      breathStart();
      MS.toast('호흡 방식을 바꿨어요 · ' + this.options[this.selectedIndex].text);
    });
    renderAll();
  }

  MS.register({
    id: 'mood',
    init: init,
    show: function () { renderNow(); renderChart(); },
    hide: function () { if (br.running) breathStop(true); },
    commands: [
      { group: '감정노트', label: '지금 감정 기록하러 가기', keywords: 'mood 감정 기록', icon: 'mood', run: function () { try { $('#mdScores').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} } },
      { group: '감정노트', label: '호흡 가이드 시작 / 멈추기', keywords: 'breath 호흡', icon: 'clock', run: function () { if (br.running) breathStop(); else breathStart(); } }
    ],
    exportData: function () { return { entries: state.entries }; },
    importData: function (d) {
      if (!d || !Array.isArray(d.entries)) return false;
      MS.store.set(KEY, d);
      state.entries = []; load(); resetForm(); renderAll();
      return true;
    },
    count: function () { return state.entries.length; }
  });
})();
