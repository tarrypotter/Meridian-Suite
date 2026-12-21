/* Meridian Suite v2 — 06 Payroll Calculator (급여계산기) */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'payroll';
  var WEEKS = 365 / 12 / 7; // 4.345238…
  var UNIT_LABEL = { hour: '시급', day: '일급', month: '월급', year: '연봉' };
  var state = {
    unit: 'hour', hourly: 10320, hours: 8, days: 5, night: 0, tax: 0,
    holiday: true, insurance: true,
    rates: { pension: 4.5, health: 3.545, care: 0.4591, emp: 0.9, free: 3.3 }
  };

  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object') {
      state.unit = UNIT_LABEL[d.unit] ? d.unit : 'hour';
      state.hourly = Math.max(0, MS.num(d.hourly, 10320));
      state.hours = MS.clamp(MS.num(d.hours, 8), 0, 24);
      state.days = MS.clamp(MS.num(d.days, 5), 0, 7);
      state.night = Math.max(0, MS.num(d.night, 0));
      state.tax = Math.max(0, MS.num(d.tax, 0));
      state.holiday = d.holiday !== false;
      state.insurance = d.insurance !== false;
      if (d.rates && typeof d.rates === 'object') {
        ['pension', 'health', 'care', 'emp', 'free'].forEach(function (k) {
          if (isFinite(Number(d.rates[k]))) state.rates[k] = Math.max(0, Number(d.rates[k]));
        });
      }
    }
  }
  function save() { MS.store.set(KEY, state); }

  /* ---------- calculation ---------- */
  function weeklyHours() { return state.hours * state.days; }
  function holidayEligible() { return state.holiday && weeklyHours() >= 15; }
  function holidayHoursWeekly() { return holidayEligible() ? Math.min(weeklyHours(), 40) / 5 : 0; }
  function factor(unit) {
    var wh = weeklyHours();
    if (unit === 'hour') return 1;
    if (unit === 'day') return state.hours;
    if (unit === 'month') return WEEKS * (wh + holidayHoursWeekly());
    if (unit === 'year') return WEEKS * (wh + holidayHoursWeekly()) * 12;
    return 1;
  }
  function calc() {
    var wage = state.hourly;
    var wh = weeklyHours();
    var nightH = Math.min(state.night, wh);
    var overtimeH = Math.max(0, wh - 40);
    var baseWeekly = Math.round(wh * wage);
    var nightExtra = Math.round(nightH * wage * 0.5);
    var overtimeExtra = Math.round(overtimeH * wage * 0.5);
    var holidayPay = Math.round(holidayHoursWeekly() * wage);
    var weeklyGross = baseWeekly + nightExtra + overtimeExtra + holidayPay;
    var monthlyGross = Math.round(weeklyGross * WEEKS);
    var r = state.rates;
    var lines = {
      pension: Math.round(monthlyGross * r.pension / 100),
      health: Math.round(monthlyGross * r.health / 100),
      care: Math.round(monthlyGross * r.care / 100),
      emp: Math.round(monthlyGross * r.emp / 100)
    };
    var insTotal = lines.pension + lines.health + lines.care + lines.emp;
    var tax = Math.round(state.tax);
    var dedIns = (state.insurance ? insTotal : 0) + tax;
    var netIns = monthlyGross - dedIns;
    var freeDed = Math.round(monthlyGross * r.free / 100);
    var netFree = monthlyGross - freeDed;
    return {
      wage: wage, hours: state.hours, days: state.days, weeklyHours: wh, nightH: nightH, overtimeH: overtimeH,
      baseWeekly: baseWeekly, nightExtra: nightExtra, overtimeExtra: overtimeExtra, holidayPay: holidayPay,
      holidayEligible: holidayEligible(), weeklyGross: weeklyGross, monthlyGross: monthlyGross,
      lines: lines, insTotal: insTotal, tax: tax, dedIns: dedIns, netIns: netIns, freeDed: freeDed, netFree: netFree,
      dailyBase: Math.round(wage * state.hours), annual: monthlyGross * 12
    };
  }

  function row(label, value, cls, sub) {
    return '<div class="pr-row' + (cls ? ' ' + cls : '') + '"><span>' + label + (sub ? ' <em>' + sub + '</em>' : '') + '</span><b>' + value + '</b></div>';
  }

  function render() {
    var c = calc();
    var net = state.insurance ? c.netIns : (c.monthlyGross - c.tax);
    $('#prNet').textContent = MS.fmtWon(net);
    $('#prNetSub').textContent = '월 총 급여 ' + MS.fmtWon(c.monthlyGross) + ' · 공제 ' + MS.fmtWon(state.insurance ? c.dedIns : c.tax) + (state.insurance ? ' (4대보험)' : ' (원천세만)');

    $('#prCompare').innerHTML =
      '<div class="pr-compare-card' + (state.insurance ? ' hl' : '') + '"><span>4대보험 적용</span><b>' + MS.fmtWon(c.netIns) + '</b></div>' +
      '<div class="pr-compare-card' + (!state.insurance ? ' hl' : '') + '"><span>3.3% 프리랜서</span><b>' + MS.fmtWon(c.netFree) + '</b></div>';

    $('#prTiles').innerHTML =
      '<div class="pr-tile"><span>시급</span><b>' + MS.fmtWon(c.wage) + '</b></div>' +
      '<div class="pr-tile"><span>일급 (기본)</span><b>' + MS.fmtWon(c.dailyBase) + '</b></div>' +
      '<div class="pr-tile"><span>월급 (총액)</span><b>' + MS.fmtWon(c.monthlyGross) + '</b></div>' +
      '<div class="pr-tile"><span>연봉 (총액)</span><b>' + MS.fmtWon(c.annual) + '</b></div>';

    var wh = c.weeklyHours;
    $('#prWeekly').innerHTML =
      row('기본급', MS.fmtWon(c.baseWeekly), '', c.hours + '시간 × ' + state.days + '일 · ' + wh + '시간') +
      row('야간 가산', '+ ' + MS.fmtWon(c.nightExtra), '', c.nightH ? c.nightH + '시간 × 0.5배' : '없음') +
      row('연장 가산', '+ ' + MS.fmtWon(c.overtimeExtra), '', c.overtimeH ? c.overtimeH + '시간 × 0.5배 (주 40시간 초과)' : '없음') +
      row('주휴수당', '+ ' + MS.fmtWon(c.holidayPay), '', c.holidayEligible ? '주 15시간 이상 · ' + holidayHoursWeekly().toFixed(1) + '시간 상당' : (state.holiday ? '주 15시간 미만' : '계산 안 함')) +
      row('주급 합계', MS.fmtWon(c.weeklyGross), 'total');

    var det = row('월 총 급여', MS.fmtWon(c.monthlyGross), 'total', '주급 × ' + WEEKS.toFixed(3) + '주');
    if (state.insurance) {
      det += row('국민연금', '− ' + MS.fmtWon(c.lines.pension), 'minus', state.rates.pension + '%');
      det += row('건강보험', '− ' + MS.fmtWon(c.lines.health), 'minus', state.rates.health + '%');
      det += row('장기요양보험', '− ' + MS.fmtWon(c.lines.care), 'minus', state.rates.care + '%');
      det += row('고용보험', '− ' + MS.fmtWon(c.lines.emp), 'minus', state.rates.emp + '%');
    } else {
      det += row('4대보험 공제', '미적용', 'sub');
    }
    if (c.tax > 0) det += row('원천세 (직접 입력)', '− ' + MS.fmtWon(c.tax), 'minus');
    det += row('공제 합계', '− ' + MS.fmtWon(state.insurance ? c.dedIns : c.tax), 'total');
    det += row(state.insurance ? '월 실수령액 (4대보험)' : '월 실수령액 (원천세만)', MS.fmtWon(net), 'strong');
    det += row('프리랜서 원천징수', '− ' + MS.fmtWon(c.freeDed), 'minus', state.rates.free + '%');
    det += row('3.3% 적용 실수령액', MS.fmtWon(c.netFree), 'strong');
    $('#prDetail').innerHTML = det;

    var diff = c.netIns - c.netFree;
    var badges = '';
    badges += '<span class="pr-badge ' + (c.holidayEligible ? 'good' : 'bad') + '">' + (c.holidayEligible ? '주휴수당 대상 (주 ' + wh + '시간)' : (state.holiday ? '주휴수당 미대상 (주 15시간 미만)' : '주휴수당 미적용')) + '</span>';
    badges += '<span class="pr-badge ' + (c.nightH ? 'warn' : 'bad') + '">야간 가산 ' + (c.nightH ? c.nightH + '시간/주' : '없음') + '</span>';
    badges += '<span class="pr-badge ' + (c.overtimeH ? 'warn' : 'bad') + '">연장 가산 ' + (c.overtimeH ? c.overtimeH + '시간/주' : '없음') + '</span>';
    badges += '<span class="pr-badge">4대보험 차이 ' + (diff >= 0 ? '+' : '−') + MS.fmtWon(Math.abs(diff)) + ' vs 3.3%</span>';
    $('#prBadges').innerHTML = badges;

    // sync unit seg + wage input
    $$('#prUnitSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-unit') === state.unit); });
    $('#prWageLabel').textContent = UNIT_LABEL[state.unit];
    var wageEl = $('#prWage');
    if (document.activeElement !== wageEl) wageEl.value = Math.round(c.wage * factor(state.unit));
    wageEl.step = state.unit === 'hour' ? '10' : (state.unit === 'day' ? '100' : '10000');
  }

  function syncInputsFromState() {
    $('#prHours').value = state.hours;
    $('#prDays').value = state.days;
    $('#prNight').value = state.night;
    $('#prTax').value = state.tax;
    $('#prHoliday').checked = state.holiday;
    $('#prInsurance').checked = state.insurance;
    $('#prRatePension').value = state.rates.pension;
    $('#prRateHealth').value = state.rates.health;
    $('#prRateCare').value = state.rates.care;
    $('#prRateEmp').value = state.rates.emp;
    $('#prRateFree').value = state.rates.free;
    $('#prWage').value = Math.round(state.hourly * factor(state.unit));
  }

  function readOthers() {
    state.hours = MS.clamp(MS.num($('#prHours').value, 0), 0, 24);
    state.days = MS.clamp(MS.num($('#prDays').value, 0), 0, 7);
    state.night = Math.max(0, MS.num($('#prNight').value, 0));
    state.tax = Math.max(0, MS.num($('#prTax').value, 0));
    state.holiday = $('#prHoliday').checked;
    state.insurance = $('#prInsurance').checked;
  }
  function readWage() {
    var wageVal = Math.max(0, MS.num($('#prWage').value, 0));
    var f = factor(state.unit) || 1;
    state.hourly = wageVal / f;
  }
  function readCommon() { readOthers(); readWage(); }

  function setPreset(wage) {
    state.hourly = wage;
    $('#prWage').value = Math.round(wage * factor(state.unit));
    save(); render();
    MS.toast('최저시급 ' + MS.fmtWon(wage) + '을 적용했어요');
  }

  function init() {
    load();
    syncInputsFromState();

    $('#prWage').addEventListener('input', function () { readWage(); save(); render(); });
    ['#prHours', '#prDays', '#prNight', '#prTax'].forEach(function (sel) {
      $(sel).addEventListener('input', function () { readOthers(); save(); render(); });
    });
    ['#prHoliday', '#prInsurance'].forEach(function (sel) {
      $(sel).addEventListener('change', function () { readOthers(); save(); render(); });
    });
    $$('.pr-rate-grid input').forEach(function (el) {
      el.addEventListener('input', function () {
        state.rates.pension = Math.max(0, MS.num($('#prRatePension').value, 0));
        state.rates.health = Math.max(0, MS.num($('#prRateHealth').value, 0));
        state.rates.care = Math.max(0, MS.num($('#prRateCare').value, 0));
        state.rates.emp = Math.max(0, MS.num($('#prRateEmp').value, 0));
        state.rates.free = Math.max(0, MS.num($('#prRateFree').value, 0));
        save(); render();
      });
    });
    $('#prWage').addEventListener('blur', function () { this.value = Math.round(state.hourly * factor(state.unit)); });
    $('#prPreset2025').addEventListener('click', function () { setPreset(10030); });
    $('#prPreset2026').addEventListener('click', function () { setPreset(10320); });

    // 단위 전환 세그: 시급/일급/월급/연봉 — 현재 금액을 새 단위로 환산해 표시
    var unitSeg = document.createElement('div');
    unitSeg.className = 'seg sm';
    unitSeg.id = 'prUnitSeg';
    unitSeg.setAttribute('role', 'group');
    unitSeg.setAttribute('aria-label', '급여 단위');
    unitSeg.style.marginBottom = '12px';
    unitSeg.innerHTML = Object.keys(UNIT_LABEL).map(function (u) {
      return '<button type="button" data-unit="' + u + '">' + UNIT_LABEL[u] + '</button>';
    }).join('');
    var anchor = $('.pr-fields');
    anchor.parentNode.insertBefore(unitSeg, anchor);
    unitSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-unit]'); if (!b) return;
      var nu = b.getAttribute('data-unit');
      if (nu === state.unit) return;
      readCommon();
      state.unit = nu;
      $('#prWage').value = Math.round(state.hourly * factor(nu));
      save(); render();
      MS.toast(UNIT_LABEL[nu] + ' 기준으로 환산했어요');
    });

    // 급여 라벨 id 부여
    var wageField = $('#prWage').closest('.pr-field');
    var span = wageField.querySelector('span');
    span.innerHTML = '<span id="prWageLabel">시급</span>';
    render();
  }

  MS.register({
    id: 'payroll',
    init: init,
    show: function () { render(); },
    commands: [
      { group: '급여계산기', label: '2025 최저시급 적용 (10,030원)', keywords: '2025 최저시급', icon: 'payroll', run: function () { setPreset(10030); } },
      { group: '급여계산기', label: '2026 최저시급 적용 (10,320원)', keywords: '2026 최저시급', icon: 'payroll', run: function () { setPreset(10320); } }
    ],
    exportData: function () { return state; },
    importData: function (d) {
      if (!d || typeof d !== 'object') return false;
      MS.store.set(KEY, d);
      state = { unit: 'hour', hourly: 10320, hours: 8, days: 5, night: 0, tax: 0, holiday: true, insurance: true, rates: { pension: 4.5, health: 3.545, care: 0.4591, emp: 0.9, free: 3.3 } };
      load(); syncInputsFromState(); render();
      return true;
    },
    count: function () { return 1; }
  });
})();
