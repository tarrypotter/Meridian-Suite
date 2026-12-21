/* Meridian Suite v2 — 05 Typing Practice (PC & Mobile, 한글 자음·모음 가상 키보드 포함) */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'typing';
  var SENTENCES = {
    ko: [
      '천천히 해도 괜찮아, 멈추지 않는 것이 중요해.',
      '오늘의 작은 기록이 내일의 나를 만든다.',
      '집중하는 시간은 짧아도 깊이가 다르다.',
      '말은 씨앗이고 습관은 나무가 된다.',
      '새벽 공기는 하루의 소음을 조용히 씻어 낸다.',
      '잘 쉬는 것도 일을 잘하는 방법 중 하나다.',
      '꾸준함은 재능을 이기는 가장 단순한 힘이다.',
      '해야 할 일을 적으면 머리가 가벼워진다.',
      '나를 아끼는 마음이 좋은 습관의 시작이다.',
      '어제의 나보다 한 걸음만 앞서면 충분하다.',
      '생각을 글로 남기면 잊힐 걱정이 줄어든다.',
      '한 번에 하나씩, 지금 이 순간에 집중하자.'
    ],
    en: [
      'Small steps every day add up to big changes.',
      'Focus on the process, and the results will follow.',
      'Write it down before it slips away.',
      'A calm mind makes better decisions.',
      'Done is better than perfect, but care makes it last.',
      'Rest is part of the work, not a reward for it.',
      'The best time to start was yesterday; the next best is now.',
      'Keep your desk clean and your mind will follow.',
      'Slow down and type with intention.',
      'Good habits are built one ordinary day at a time.',
      'Read it once, then write it from memory.',
      'Progress feels quiet, but it never lies.'
    ],
    code: {
      js: [
        'const sum = (arr) => arr.reduce((a, b) => a + b, 0);',
        'function debounce(fn, ms) {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n}',
        'document.querySelectorAll(".item").forEach((el) => {\n  el.classList.add("ready");\n});',
        'const [a, b] = [b, a];'
      ],
      py: [
        'def average(nums):\n    return sum(nums) / len(nums)',
        'with open("notes.txt", "w") as f:\n    f.write("hello")',
        'squares = [x * x for x in range(10)]',
        'if __name__ == "__main__":\n    print("ready")'
      ],
      html: [
        '<button type="button" class="btn">저장</button>',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<ul class="list">\n  <li>첫 번째</li>\n  <li>두 번째</li>\n</ul>',
        '<label for="name">이름</label>\n<input id="name" type="text">'
      ]
    }
  };
  var WORDS = {
    ko: ['사과', '하늘', '바다', '노트', '시간', '마음', '오늘', '내일', '별빛', '커피', '새벽', '습관', '기록', '집중', '휴식', '산책', '노래', '편지', '창문', '가방', '의자', '시계', '버스', '기차', '구름', '바람', '햇살', '친구', '약속', '여행'],
    en: ['apple', 'river', 'quiet', 'focus', 'habit', 'night', 'coffee', 'window', 'letter', 'planet', 'simple', 'steady', 'candle', 'garden', 'pencil', 'mirror', 'summer', 'winter', 'silver', 'morning', 'evening', 'pocket', 'signal', 'number', 'answer', 'bridge', 'forest', 'island', 'market', 'story']
  };
  var LANG_LABEL = { ko: '한글', en: '영문', code: '코드' };

  var settings = { lang: 'ko', mode: 'sentence', codeLang: 'js', vk: false };
  var records = [];
  var rt = {
    target: '', idx: 0, typed: '', matched: 0, totalTyped: 0, errorKeys: 0,
    startedAt: 0, elapsedMs: 0, finished: false, timerId: null, composing: false, vkShift: false
  };
  var vk = { base: null, cur: [] };

  /* ---------- storage ---------- */
  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object') {
      if (d.settings) {
        settings.lang = ['ko', 'en', 'code'].indexOf(d.settings.lang) !== -1 ? d.settings.lang : 'ko';
        settings.mode = d.settings.mode === 'word' ? 'word' : 'sentence';
        settings.codeLang = ['js', 'py', 'html'].indexOf(d.settings.codeLang) !== -1 ? d.settings.codeLang : 'js';
        settings.vk = !!d.settings.vk;
      }
      records = Array.isArray(d.records) ? d.records.filter(function (r) { return r && r.iso; }) : [];
    }
    if (settings.lang === 'code') settings.mode = 'sentence';
  }
  function save() { MS.store.set(KEY, { settings: settings, records: records }); }

  /* ---------- target list ---------- */
  function wordList(lang, seed) {
    var pool = WORDS[lang] || WORDS.ko;
    var out = [], s = seed * 7919 + 104729;
    for (var g = 0; g < 6; g++) {
      var ws = [];
      for (var i = 0; i < 12; i++) {
        s = (s * 9301 + 49297) % 233280;
        ws.push(pool[Math.floor((s / 233280) * pool.length)]);
      }
      out.push(ws.join(' '));
    }
    return out;
  }
  function currentList() {
    if (settings.lang === 'code') return SENTENCES.code[settings.codeLang] || SENTENCES.code.js;
    if (settings.mode === 'word') return wordList(settings.lang, 1);
    return SENTENCES[settings.lang] || SENTENCES.ko;
  }
  function promptLabel() {
    if (settings.lang === 'code') {
      var cl = settings.codeLang === 'js' ? 'JavaScript' : settings.codeLang === 'py' ? 'Python' : 'HTML';
      return cl + ' 코드';
    }
    return LANG_LABEL[settings.lang] + ' ' + (settings.mode === 'word' ? '단어' : '문장');
  }

  /* ---------- stats ---------- */
  function elapsedNow() {
    if (!rt.startedAt) return 0;
    return rt.finished ? rt.elapsedMs : Date.now() - rt.startedAt;
  }
  function stats() {
    var elapsed = elapsedNow();
    var correct = Math.max(0, rt.totalTyped - rt.errorKeys);
    var cpm = elapsed >= 800 ? Math.round(correct / (elapsed / 60000)) : 0;
    var wpm = Math.round(cpm / 5);
    var acc = rt.totalTyped ? Math.round((correct / rt.totalTyped) * 100) : 100;
    var prog = rt.target.length ? Math.round((rt.matched / rt.target.length) * 100) : 0;
    return { elapsed: elapsed, correct: correct, cpm: cpm, wpm: wpm, acc: acc, err: rt.errorKeys, prog: prog };
  }
  function renderStats() {
    var s = stats();
    $('#tpCpm').textContent = s.cpm;
    $('#tpWpm').textContent = s.wpm;
    $('#tpAcc').textContent = s.acc + '%';
    $('#tpErr').textContent = s.err;
    $('#tpProg').textContent = Math.min(100, s.prog) + '%';
    $('#tpTimer').textContent = (s.elapsed / 1000).toFixed(1) + '초';
  }
  function startClock() {
    if (rt.startedAt || rt.finished) return;
    rt.startedAt = Date.now();
    clearInterval(rt.timerId);
    rt.timerId = setInterval(function () { if (!rt.finished) renderStats(); }, 100);
  }
  function stopClock() { clearInterval(rt.timerId); rt.timerId = null; }

  /* ---------- prompt render ---------- */
  function renderPrompt() {
    var t = rt.target, ty = rt.typed;
    var html = '';
    for (var i = 0; i < t.length; i++) {
      var cls = 'pending';
      if (i < ty.length) cls = ty[i] === t[i] ? 'ok' : 'bad';
      if (i === ty.length && !rt.finished) cls += ' cur';
      html += '<span class="ch ' + cls + '">' + esc(t[i]) + '</span>';
    }
    for (var j = t.length; j < ty.length; j++) html += '<span class="ch bad">' + esc(ty[j]) + '</span>';
    $('#tpTarget').innerHTML = html;
  }

  /* ---------- input handling ---------- */
  function handleValue(newVal) {
    if (rt.finished) return;
    var prev = rt.typed;
    if (newVal.length > prev.length) {
      for (var i = prev.length; i < newVal.length; i++) {
        rt.totalTyped++;
        if (newVal[i] !== rt.target[i]) rt.errorKeys++;
      }
      if (!rt.startedAt) startClock();
    }
    rt.typed = newVal;
    var m = 0;
    while (m < newVal.length && m < rt.target.length && newVal[m] === rt.target[m]) m++;
    rt.matched = m;
    renderPrompt();
    renderStats();
    renderVkNext();
    if (newVal === rt.target && rt.target.length) finishRound();
  }
  function finishRound() {
    rt.finished = true;
    rt.elapsedMs = rt.startedAt ? Date.now() - rt.startedAt : 0;
    stopClock();
    var s = stats();
    records.unshift({
      id: MS.uid('r'), iso: new Date().toISOString(), lang: settings.lang, mode: settings.mode,
      codeLang: settings.codeLang, cpm: s.cpm, wpm: s.wpm, acc: s.acc, chars: rt.target.length,
      seconds: Math.round(s.elapsed / 100) / 10
    });
    if (records.length > 60) records = records.slice(0, 60);
    save();
    renderStats(); renderBests(); renderRecords();
    var res = $('#tpResult');
    var label = settings.lang === 'code' ? '다음 코드' : settings.mode === 'word' ? '다음 단어' : '다음 문장';
    res.innerHTML = '<div>완료! <b>' + s.cpm + ' CPM</b> · WPM ' + s.wpm + ' · 정확도 ' + s.acc + '% · ' + (s.elapsed / 1000).toFixed(1) + '초</div>' +
      '<div class="tp-result-next"><button type="button" class="btn sm primary" id="tpResultNext">' + label + '</button>' +
      '<button type="button" class="btn sm ghost" id="tpResultAgain">' + MS.icon('reset') + '다시 시작</button></div>';
    res.hidden = false;
    renderPrompt();
    MS.toast('완료! ' + s.cpm + ' CPM · 정확도 ' + s.acc + '%');
  }

  function resetRound(opts) {
    stopClock();
    rt.typed = ''; rt.matched = 0; rt.totalTyped = 0; rt.errorKeys = 0;
    rt.startedAt = 0; rt.elapsedMs = 0; rt.finished = false; rt.composing = false;
    vk.base = null; vk.cur = [];
    var inp = $('#tpInput');
    inp.value = '';
    $('#tpResult').hidden = true;
    renderPrompt(); renderStats(); renderVkNext();
    if (opts && opts.focus) focusInput();
  }
  function loadTarget(focus) {
    var list = currentList();
    if (rt.idx >= list.length) rt.idx = 0;
    if (rt.idx < 0) rt.idx = list.length - 1;
    rt.target = list[rt.idx];
    var isCode = settings.lang === 'code';
    $('#tpTarget').classList.toggle('mono-target', isCode);
    $('#tpInput').classList.toggle('mono-target', isCode);
    $('#tpPromptLabel').textContent = promptLabel();
    $('#tpIdx').textContent = (rt.idx + 1) + ' / ' + list.length;
    resetRound({ focus: !!focus });
  }
  function focusInput() {
    if (window.innerWidth < 1000) return;
    try { $('#tpInput').focus(); } catch (e) {}
  }
  function moveTarget(dir) {
    var list = currentList();
    rt.idx = (rt.idx + dir + list.length) % list.length;
    loadTarget(true);
    MS.toast('문장 ' + (rt.idx + 1) + ' / ' + list.length);
  }

  /* ---------- records ---------- */
  function renderBests() {
    var best = {};
    records.forEach(function (r) {
      if (!best[r.lang] || r.cpm > best[r.lang].cpm) best[r.lang] = r;
    });
    $('#tpBests').innerHTML = ['ko', 'en', 'code'].map(function (l) {
      var b = best[l];
      return '<div class="tp-best"><span>' + LANG_LABEL[l] + ' 최고</span>' +
        (b ? '<b>' + b.cpm + ' <small>CPM</small></b><small>정확도 ' + b.acc + '% · WPM ' + b.wpm + '</small>' : '<b>—</b><small>아직 기록이 없어요</small>') +
        '</div>';
    }).join('');
  }
  function renderRecords() {
    var host = $('#tpRecords');
    if (!records.length) {
      host.innerHTML = '<div class="empty" style="padding:18px 8px">' + MS.icon('typing') + '<span>첫 문장을 완주하면 기록이 여기에 쌓여요.</span></div>';
      return;
    }
    host.innerHTML = records.slice(0, 8).map(function (r) {
      var d = new Date(r.iso);
      var ml = r.lang === 'code' ? (r.codeLang || 'js').toUpperCase() + ' 코드' : LANG_LABEL[r.lang] + ' ' + (r.mode === 'word' ? '단어' : '문장');
      return '<div class="tp-rec"><div class="tp-rec-mode"><b>' + esc(ml) + '</b><time>' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' + MS.pad2(d.getHours()) + ':' + MS.pad2(d.getMinutes()) + '</time></div>' +
        '<em class="hl">' + r.cpm + ' CPM</em><em>' + r.acc + '%</em><em>' + r.wpm + ' WPM</em></div>';
    }).join('');
  }

  /* ---------- hangul virtual keyboard composer ---------- */
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  var JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var C_JONG = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
  var C_JONG_REV = { 'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'] };
  var C_VOWEL = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
  var SHIFT_KO = { 'ㅂ': 'ㅃ', 'ㅈ': 'ㅉ', 'ㄷ': 'ㄸ', 'ㄱ': 'ㄲ', 'ㅅ': 'ㅆ', 'ㅐ': 'ㅒ', 'ㅔ': 'ㅖ' };
  function isVowel(j) { return j.length === 1 && JUNG.indexOf(j) !== -1; }
  function isConsonant(j) { return j.length === 1 && CHO.indexOf(j) !== -1; }
  function composeSyl(cur) {
    if (!cur.length) return '';
    if (cur.length === 1) return cur[0];
    if (!(isVowel(cur[1]) && isConsonant(cur[0]))) return cur.join('');
    var ci = CHO.indexOf(cur[0]), ji = JUNG.indexOf(cur[1]);
    var ki = cur.length === 3 ? JONG.indexOf(cur[2]) : 0;
    if (ci === -1 || ji === -1 || ki === -1) return cur.join('');
    return String.fromCharCode(0xAC00 + (ci * 21 + ji) * 28 + ki);
  }
  function hangulFeed(cur, j) {
    if (!cur.length) return { cur: [j], out: '' };
    if (cur.length === 1) {
      if (isConsonant(cur[0])) {
        if (isVowel(j)) return { cur: [cur[0], j], out: '' };
        return { cur: [j], out: cur[0] };
      }
      if (isVowel(j)) {
        var cv = C_VOWEL[cur[0] + j];
        if (cv) return { cur: [cv], out: '' };
        return { cur: [j], out: cur[0] };
      }
      return { cur: [j], out: cur[0] };
    }
    if (cur.length === 2) {
      if (isVowel(j)) {
        var cv2 = C_VOWEL[cur[1] + j];
        if (cv2) return { cur: [cur[0], cv2], out: '' };
        return { cur: [j], out: composeSyl(cur) };
      }
      if (JONG.indexOf(j) !== -1) return { cur: [cur[0], cur[1], j], out: '' };
      return { cur: [j], out: composeSyl(cur) };
    }
    // length 3: cho + jung + jong
    if (isVowel(j)) {
      var jong = cur[2];
      var parts = C_JONG_REV[jong];
      if (parts) return { cur: [parts[1], j], out: composeSyl([cur[0], cur[1], parts[0]]) };
      return { cur: [jong, j], out: composeSyl([cur[0], cur[1], '']) };
    }
    var combo = C_JONG[cur[2] + j];
    if (combo) return { cur: [cur[0], cur[1], combo], out: '' };
    return { cur: [j], out: composeSyl(cur) };
  }
  function hangulBackspace(cur) {
    if (!cur.length) return { cur: [], del: true };
    if (cur.length === 3) {
      var j = cur[2];
      var parts = C_JONG_REV[j];
      if (parts) return { cur: [cur[0], cur[1], parts[0]], del: false };
      return { cur: [cur[0], cur[1]], del: false };
    }
    if (cur.length === 2) {
      var v = cur[1];
      if (v.length === 1 && JUNG.indexOf(v) !== -1) {
        for (var k in C_VOWEL) { if (C_VOWEL[k] === v) return { cur: [cur[0], k[0]], del: false }; }
      }
      return { cur: [cur[0]], del: false };
    }
    return { cur: [], del: false };
  }

  /* ---------- virtual keyboard ---------- */
  function vkKeyHtml(key, cls) {
    return '<button type="button" class="tp-vk-key' + (cls ? ' ' + cls : '') + '" data-key="' + MS.escAttr(key) + '">' + esc(key) + '</button>';
  }
  function vkFnHtml(fn, label, cls) {
    return '<button type="button" class="tp-vk-key ' + (cls || 'mod') + '" data-fn="' + fn + '">' + label + '</button>';
  }
  function renderVK() {
    var host = $('#tpVk');
    host.hidden = !settings.vk;
    $('#tpVkToggle').setAttribute('aria-pressed', settings.vk ? 'true' : 'false');
    if (!settings.vk) return;
    var html = '';
    var isCode = settings.lang === 'code';
    if (settings.lang === 'ko') {
      var map = function (k) { return rt.vkShift && SHIFT_KO[k] ? SHIFT_KO[k] : k; };
      var rows = [
        ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'],
        ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ']
      ];
      rows.forEach(function (r) { html += '<div class="tp-vk-row">' + r.map(function (k) { return vkKeyHtml(map(k)); }).join('') + '</div>'; });
      html += '<div class="tp-vk-row">' + vkFnHtml('shift', '⇧', 'mod' + (rt.vkShift ? ' pressed' : '')) +
        ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'].map(function (k) { return vkKeyHtml(map(k)); }).join('') +
        vkFnHtml('backspace', '⌫', 'mod') + '</div>';
      html += '<div class="tp-vk-row">' + vkFnHtml('space', '␣ 공백', 'space') + '</div>';
      html += '<div class="tp-vk-note">가상 키보드는 두벌식 자모를 조합해 한글을 만듭니다. 휴대폰에서는 기본 키보드로도 입력할 수 있어요.</div>';
    } else {
      var q = isCode ? ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'] : ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
      if (isCode) {
        html += '<div class="tp-vk-row">' + '1234567890'.split('').map(function (c) { return vkKeyHtml(c); }).join('') + '</div>';
        html += '<div class="tp-vk-row">' + '(){}[];:'.split('').map(function (c) { return vkKeyHtml(c); }).join('') + '</div>';
        html += '<div class="tp-vk-row">' + '=+-_/<>"\''.split('').map(function (c) { return vkKeyHtml(c); }).join('') + '</div>';
      }
      var shiftChar = function (c) { return rt.vkShift ? c.toUpperCase() : c; };
      html += '<div class="tp-vk-row">' + q.map(function (c) { return vkKeyHtml(shiftChar(c)); }).join('') + '</div>';
      html += '<div class="tp-vk-row">' + 'asdfghjkl'.split('').map(function (c) { return vkKeyHtml(shiftChar(c)); }).join('') + '</div>';
      html += '<div class="tp-vk-row">' + vkFnHtml('shift', '⇧', 'mod' + (rt.vkShift ? ' pressed' : '')) +
        'zxcvbnm'.split('').map(function (c) { return vkKeyHtml(shiftChar(c)); }).join('') + vkFnHtml('backspace', '⌫', 'mod') + '</div>';
      html += '<div class="tp-vk-row">' + vkKeyHtml('.') + vkKeyHtml(',') + vkFnHtml('space', '␣ 공백', 'space') +
        (isCode ? vkFnHtml('enter', '⏎', 'mod') : '') + '</div>';
    }
    host.innerHTML = html;
    renderVkNext();
  }
  function renderVkNext() {
    if (!settings.vk) return;
    var host = $('#tpVk');
    $$('.tp-vk-key.next', host).forEach(function (el) { el.classList.remove('next'); });
    if (settings.lang === 'ko' || rt.finished) return;
    var next = rt.target[rt.typed.length];
    if (!next) return;
    var q = next.toLowerCase();
    $$('.tp-vk-key[data-key]', host).forEach(function (el) {
      if (el.getAttribute('data-key').toLowerCase() === q) el.classList.add('next');
    });
  }
  function vkSync() {
    var el = $('#tpInput');
    var val = vk.base + composeSyl(vk.cur);
    el.value = val;
    handleValue(val);
  }
  function resetVkComposer(fromValue) {
    vk.base = fromValue; vk.cur = [];
  }
  function vkPress(key, fn) {
    var el = $('#tpInput');
    if (rt.finished) { MS.toast('완료된 문장이에요 · ‘다시 시작’을 눌러 주세요'); return; }
    if (fn === 'shift') { rt.vkShift = !rt.vkShift; renderVK(); return; }
    if (settings.lang === 'ko') {
      if (vk.base === null) resetVkComposer(el.value);
      if (fn) {
        if (fn === 'backspace') {
          if (vk.cur.length) { var b = hangulBackspace(vk.cur); vk.cur = b.cur; if (b.del) { /* nothing more */ } }
          else vk.base = vk.base.slice(0, -1);
        } else if (fn === 'space') {
          vk.base += composeSyl(vk.cur) + ' '; vk.cur = [];
        } else if (fn === 'enter') {
          vk.base += composeSyl(vk.cur) + '\n'; vk.cur = [];
        }
        vkSync();
        return;
      }
      var res = hangulFeed(vk.cur, key);
      vk.base += res.out; vk.cur = res.cur;
      vkSync();
      return;
    }
    // non-Korean: direct append
    var val = el.value;
    if (fn === 'backspace') val = val.slice(0, -1);
    else if (fn === 'space') val += ' ';
    else if (fn === 'enter') { if (settings.lang !== 'code') return; val += '\n'; }
    else if (key) val += key;
    el.value = val;
    handleValue(val);
  }

  /* ---------- init ---------- */
  function applySegUI() {
    $$('#tpLangSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-lang') === settings.lang); });
    $$('#tpModeSeg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === settings.mode);
      if (b.getAttribute('data-mode') === 'word') b.disabled = settings.lang === 'code';
    });
    $('#tpCodeLang').hidden = settings.lang !== 'code';
    $('#tpCodeLang').value = settings.codeLang;
  }

  function init() {
    load();
    applySegUI();
    var input = $('#tpInput');

    $('#tpLangSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-lang]'); if (!b) return;
      var lang = b.getAttribute('data-lang');
      if (lang === settings.lang) return;
      settings.lang = lang;
      if (lang === 'code') settings.mode = 'sentence';
      rt.idx = 0;
      save(); applySegUI(); loadTarget(true); renderVK();
      MS.toast(LANG_LABEL[lang] + (lang === 'code' ? ' 코드 연습' : ' ' + (settings.mode === 'word' ? '단어' : '문장') + ' 연습') + '으로 바꿨어요');
    });
    $('#tpModeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]'); if (!b || b.disabled) return;
      var mode = b.getAttribute('data-mode');
      if (mode === settings.mode) return;
      settings.mode = mode;
      rt.idx = 0;
      save(); applySegUI(); loadTarget(true); renderVK();
      MS.toast(mode === 'word' ? '단어 연습으로 바꿨어요' : '문장 연습으로 바꿨어요');
    });
    $('#tpCodeLang').addEventListener('change', function () {
      settings.codeLang = this.value; rt.idx = 0;
      save(); loadTarget(true); renderVK();
      MS.toast(this.options[this.selectedIndex].text + ' 코드로 바꿨어요');
    });
    $('#tpPrev').addEventListener('click', function () { moveTarget(-1); });
    $('#tpNext').addEventListener('click', function () { moveTarget(1); });
    $('#tpReset').addEventListener('click', function () { resetRound({ focus: true }); MS.toast('처음부터 다시 시작해요'); });
    $('#tpResult').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'tpResultNext') moveTarget(1);
      else if (b.id === 'tpResultAgain') resetRound({ focus: true });
    });
    $('#tpVkToggle').addEventListener('click', function () {
      settings.vk = !settings.vk; save(); renderVK();
      vk.base = null; vk.cur = [];
      MS.toast(settings.vk ? '가상 키보드를 켰어요' : '가상 키보드를 껐어요');
      if (settings.vk && window.innerWidth < 1000) setTimeout(function () { $('#tpVk').scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
    });
    $('#tpVk').addEventListener('mousedown', function (e) { e.preventDefault(); });
    $('#tpVk').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      vkPress(b.getAttribute('data-key'), b.getAttribute('data-fn'));
    });
    $('#tpClearHistory').addEventListener('click', function () {
      if (!records.length) { MS.toast('지울 기록이 없어요'); return; }
      MS.confirm({ title: '연습 기록을 지울까요?', body: '최고 기록과 최근 연습 이력이 모두 사라집니다.', ok: '지우기', danger: true }).then(function (ok) {
        if (!ok) return;
        records = []; save(); renderBests(); renderRecords();
        MS.toast('연습 기록을 지웠어요');
      });
    });

    input.addEventListener('compositionstart', function () { rt.composing = true; if (!rt.startedAt && !rt.finished) startClock(); });
    input.addEventListener('compositionend', function () { rt.composing = false; resetVkComposer(null); handleValue(input.value); });
    input.addEventListener('input', function (e) {
      if (rt.composing || e.isComposing) {
        if (!rt.startedAt && !rt.finished && input.value) startClock();
        return;
      }
      resetVkComposer(null);
      handleValue(input.value);
    });
    input.addEventListener('paste', function (e) { e.preventDefault(); MS.toast('붙여넣기 대신 직접 입력해 주세요'); });
    input.addEventListener('drop', function (e) { e.preventDefault(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && rt.target.indexOf('\n') === -1) e.preventDefault();
      if (e.key === 'Tab') e.preventDefault();
    });
    input.addEventListener('focus', function () {
      if (window.innerWidth < 1000) setTimeout(function () { input.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 220);
    });

    loadTarget(false);
    renderVK();
    renderBests();
    renderRecords();
  }

  MS.register({
    id: 'typing',
    init: init,
    show: renderVkNext,
    commands: [
      { group: '타이핑', label: '타이핑 다시 시작', keywords: 'typing reset 리셋', icon: 'reset', run: function () { resetRound({ focus: true }); MS.toast('처음부터 다시 시작해요'); } },
      { group: '타이핑', label: '다음 문장으로', keywords: 'next typing 다음', icon: 'skip', run: function () { moveTarget(1); } },
      { group: '타이핑', label: '가상 키보드 켜기 / 끄기', keywords: 'keyboard 가상 키보드', icon: 'keyboard', run: function () { settings.vk = !settings.vk; save(); renderVK(); MS.toast(settings.vk ? '가상 키보드를 켰어요' : '가상 키보드를 껐어요'); } }
    ],
    exportData: function () { return { settings: settings, records: records }; },
    importData: function (d) {
      if (!d || typeof d !== 'object') return false;
      if (d.settings) settings = Object.assign({ lang: 'ko', mode: 'sentence', codeLang: 'js', vk: false }, d.settings);
      if (settings.lang === 'code') settings.mode = 'sentence';
      records = Array.isArray(d.records) ? d.records : [];
      rt.idx = 0; save(); applySegUI(); loadTarget(false); renderVK(); renderBests(); renderRecords();
      return true;
    },
    count: function () { return records.length; }
  });
})();
