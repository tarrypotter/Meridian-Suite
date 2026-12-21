/* Meridian Suite v2 — 04 Ledger (가계부) */
(function () {
  'use strict';
  var MS = window.MS;
  var $ = MS.$, $$ = MS.$$, esc = MS.esc;

  var KEY = 'ledger';
  var TYPES = { expense: '지출', income: '수입', transfer: '이체' };
  var METHODS = { card: '카드', account: '계좌', cash: '현금' };
  var CATS = {
    expense: [
      { id: 'food', label: '식비' }, { id: 'transport', label: '교통' }, { id: 'fixed', label: '고정비' },
      { id: 'sub', label: '구독' }, { id: 'leisure', label: '여가' }, { id: 'living', label: '생활' },
      { id: 'shopping', label: '쇼핑' }, { id: 'medical', label: '의료' }, { id: 'edu', label: '교육' }, { id: 'etc', label: '기타' }
    ],
    income: [
      { id: 'salary', label: '급여' }, { id: 'parttime', label: '알바' }, { id: 'bonus', label: '보너스' },
      { id: 'interest', label: '이자' }, { id: 'allowance', label: '용돈' }, { id: 'etc', label: '기타' }
    ],
    transfer: [{ id: 'save', label: '저축' }, { id: 'account', label: '계좌이체' }, { id: 'etc', label: '기타' }]
  };
  var state = { tx: [], budgets: {}, monthlyBudget: 0, fixed: [] };
  var ui = { month: new Date().getFullYear() + '-' + MS.pad2(new Date().getMonth() + 1), type: 'all', method: 'all', cat: 'all' };

  function catLabel(type, id) {
    var list = CATS[type] || CATS.expense;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id || '기타';
  }
  function load() {
    var d = MS.store.get(KEY, null);
    if (d && typeof d === 'object') {
      state.tx = Array.isArray(d.tx) ? d.tx.filter(function (t) { return t && t.id && t.type && t.date; }).map(function (t) {
        return {
          id: t.id, type: TYPES[t.type] ? t.type : 'expense', amount: Math.max(0, MS.num(t.amount, 0)),
          category: String(t.category || 'etc'), method: METHODS[t.method] ? t.method : 'card',
          date: String(t.date), memo: String(t.memo || ''), fixedId: t.fixedId || null
        };
      }) : [];
      state.budgets = d.budgets && typeof d.budgets === 'object' ? d.budgets : {};
      state.monthlyBudget = Math.max(0, MS.num(d.monthlyBudget, 0));
      state.fixed = Array.isArray(d.fixed) ? d.fixed.filter(function (f) { return f && f.id && f.name; }).map(function (f) {
        return {
          id: f.id, name: String(f.name), amount: Math.max(0, MS.num(f.amount, 0)), category: String(f.category || 'etc'),
          method: METHODS[f.method] ? f.method : 'card', day: MS.clamp(MS.num(f.day, 1), 1, 28), active: f.active !== false
        };
      }) : [];
    }
  }
  function save() { MS.store.set(KEY, { tx: state.tx, budgets: state.budgets, monthlyBudget: state.monthlyBudget, fixed: state.fixed }); }

  function daysInMonth(monthStr) {
    var p = monthStr.split('-').map(Number);
    return new Date(p[0], p[1], 0).getDate();
  }
  function monthLabel(ms) { var p = ms.split('-').map(Number); return p[0] + '년 ' + p[1] + '월'; }
  function txInMonth(ms) { return state.tx.filter(function (t) { return t.date.slice(0, 7) === ms; }); }
  function sumType(list, type) { return list.filter(function (t) { return t.type === type; }).reduce(function (a, t) { return a + t.amount; }, 0); }
  function fmtShortWon(n) {
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '억원';
    if (n >= 10000) return (n / 10000).toFixed(n >= 1000000 ? 0 : 1).replace(/\.0$/, '') + '만원';
    return MS.fmtWon(n);
  }
  function fmtDay(ds) {
    var d = MS.parseYMD(ds);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + MS.weekdayKo(d) + ')';
  }

  /* ---------- render ---------- */
  function renderSummary() {
    var list = txInMonth(ui.month);
    var income = sumType(list, 'income'), expense = sumType(list, 'expense'), net = income - expense;
    $('#lgIncome').textContent = MS.fmtWon(income);
    $('#lgExpense').textContent = MS.fmtWon(expense);
    $('#lgNet').textContent = (net > 0 ? '+' : '') + MS.fmtWon(net);
    $('#lgNet').style.color = net > 0 ? 'var(--good)' : net < 0 ? 'var(--bad)' : '';
    var incN = list.filter(function (t) { return t.type === 'income'; }).length;
    var expN = list.filter(function (t) { return t.type === 'expense'; }).length;
    $('#lgIncomeSub').textContent = incN ? incN + '건' : '기록 없음';
    $('#lgExpenseSub').textContent = expN ? expN + '건 · 일평균 ' + MS.fmtWon(expense / Math.max(1, new Date().getDate() > 0 && ui.month === new Date().getFullYear() + '-' + MS.pad2(new Date().getMonth() + 1) ? new Date().getDate() : daysInMonth(ui.month))) : '기록 없음';
    var mb = state.monthlyBudget;
    var pctEl = $('#lgBudgetPct'), bar = $('#lgBudgetBar'), wrap = bar.parentNode, sub = $('#lgBudgetSub');
    if (mb > 0) {
      var pct = Math.round((expense / mb) * 100);
      pctEl.textContent = pct + '%';
      bar.style.width = Math.min(100, pct) + '%';
      wrap.classList.toggle('warn', pct >= 70 && pct <= 100);
      wrap.classList.toggle('over', pct > 100);
      sub.textContent = '예산 ' + MS.fmtWon(mb) + ' 중 ' + MS.fmtWon(expense) + (expense > mb ? ' · ' + MS.fmtWon(expense - mb) + ' 초과' : ' · 남은 ' + MS.fmtWon(mb - expense));
    } else {
      pctEl.textContent = '—';
      bar.style.width = '0%';
      wrap.classList.remove('warn', 'over');
      sub.textContent = '월 예산을 설정해 주세요';
    }
  }

  function renderTypeFilter() {
    // cat filter options depend on selected type filter, keep 'all'
    var sel = $('#lgCatFilter');
    var types = ui.type === 'all' ? ['expense', 'income', 'transfer'] : [ui.type];
    var seen = {}, opts = '<option value="all">카테고리 전체</option>';
    types.forEach(function (t) {
      CATS[t].forEach(function (c) {
        if (seen[c.id]) return;
        seen[c.id] = 1;
        opts += '<option value="' + c.id + '">' + esc(c.label) + '</option>';
      });
    });
    sel.innerHTML = opts;
    if (ui.cat !== 'all' && !seen[ui.cat]) ui.cat = 'all';
    sel.value = ui.cat;
  }

  function renderList() {
    renderTypeFilter();
    var list = txInMonth(ui.month).filter(function (t) {
      if (ui.type !== 'all' && t.type !== ui.type) return false;
      if (ui.method !== 'all' && t.method !== ui.method) return false;
      if (ui.cat !== 'all' && t.category !== ui.cat) return false;
      return true;
    });
    var host = $('#lgList');
    $('#lgListCount').textContent = list.length + '건' + (list.length !== txInMonth(ui.month).length ? ' / 전체 ' + txInMonth(ui.month).length + '건' : '');
    if (!list.length) {
      host.innerHTML = '<div class="empty">' + MS.icon('ledger') + '<b>거래 내역이 없어요</b>' + (txInMonth(ui.month).length ? '필터를 바꿔 보세요.' : '‘거래 추가’로 수입·지출을 기록해 보세요.') + '</div>';
      return;
    }
    var groups = {};
    list.forEach(function (t) { (groups[t.date] = groups[t.date] || []).push(t); });
    var dates = Object.keys(groups).sort(function (a, b) { return a < b ? 1 : -1; });
    host.innerHTML = dates.map(function (ds) {
      var rows = groups[ds];
      var dayExp = rows.filter(function (t) { return t.type === 'expense'; }).reduce(function (a, t) { return a + t.amount; }, 0);
      var dayInc = rows.filter(function (t) { return t.type === 'income'; }).reduce(function (a, t) { return a + t.amount; }, 0);
      var head = '<div class="lg-date-head"><div>' + fmtDay(ds) + '</div><span>' + (dayInc ? '수입 ' + MS.fmtNum(dayInc) + ' · ' : '') + (dayExp ? '지출 ' + MS.fmtNum(dayExp) : '') + '</span></div>';
      var html = rows.map(function (t) {
        var label = catLabel(t.type, t.category);
        var amt = t.type === 'expense' ? '−' + MS.fmtNum(t.amount) + '원' : t.type === 'income' ? '+' + MS.fmtNum(t.amount) + '원' : '→ ' + MS.fmtNum(t.amount) + '원';
        return '<div class="lg-tx cat-' + t.category + '" data-id="' + t.id + '">' +
          '<span class="lg-tx-icon" aria-hidden="true">' + esc(label.slice(0, 1)) + '</span>' +
          '<div class="lg-tx-main"><b>' + esc(t.memo || label) + '</b><div class="lg-tx-meta"><span>' + esc(label) + '</span><em>' + METHODS[t.method] + '</em>' + (t.fixedId ? '<em>고정</em>' : '') + '</div></div>' +
          '<span class="lg-tx-amt ' + t.type + '">' + amt + '</span>' +
          '<div class="lg-tx-actions"><button type="button" class="iconbtn" data-act="edit" aria-label="거래 수정">' + MS.icon('edit') + '</button>' +
          '<button type="button" class="iconbtn danger" data-act="del" aria-label="거래 삭제">' + MS.icon('trash') + '</button></div></div>';
      }).join('');
      return head + html;
    }).join('');
  }

  function renderBudgetBars() {
    $('#lgBudgetMonth').textContent = monthLabel(ui.month);
    var host = $('#lgBudgetBars');
    var list = txInMonth(ui.month).filter(function (t) { return t.type === 'expense'; });
    var spentBy = {};
    list.forEach(function (t) { spentBy[t.category] = (spentBy[t.category] || 0) + t.amount; });
    var rows = CATS.expense.filter(function (c) { return (state.budgets[c.id] || 0) > 0 || spentBy[c.id]; });
    if (!rows.length) {
      host.innerHTML = '<div class="lg-budget-empty">카테고리별 예산을 설정하면 사용률이 여기에 막대로 표시돼요. <button type="button" class="linkbtn" id="lgBudgetLink">예산 설정</button></div>';
      var lk = host.querySelector('#lgBudgetLink');
      if (lk) lk.addEventListener('click', openBudgetModal);
      return;
    }
    host.innerHTML = rows.map(function (c) {
      var budget = state.budgets[c.id] || 0;
      var spent = spentBy[c.id] || 0;
      var pct = budget > 0 ? Math.round((spent / budget) * 100) : null;
      var cls = pct == null ? '' : pct > 100 ? ' over' : pct >= 70 ? ' warn' : '';
      var width = pct == null ? 0 : Math.min(100, pct);
      return '<div class="lg-budget-row cat-' + c.id + cls + '">' +
        '<div class="lg-br-head"><span><i></i>' + esc(c.label) + '</span>' +
        '<span class="lg-br-num">' + MS.fmtNum(spent) + ' / ' + (budget > 0 ? MS.fmtNum(budget) + '원' + (pct != null ? ' · ' + pct + '%' : '') : '예산 미설정') + '</span></div>' +
        '<div class="lg-bar' + cls + '"><i style="width:' + width + '%"></i></div></div>';
    }).join('');
  }

  function renderFixed() {
    var host = $('#lgFixedList');
    if (!state.fixed.length) {
      host.innerHTML = '<div class="lg-budget-empty">넷플릭스, 통신비, 월세처럼 매달 나가는 돈을 등록해 두면 ‘이번 달 반영’으로 한 번에 기록할 수 있어요.</div>';
    } else {
      host.innerHTML = state.fixed.map(function (f) {
        return '<div class="lg-fixed-row' + (f.active ? '' : ' off') + '" data-id="' + f.id + '">' +
          '<input type="checkbox" data-act="toggle"' + (f.active ? ' checked' : '') + ' aria-label="' + MS.escAttr(f.name + ' 활성') + '">' +
          '<b>' + esc(f.name) + '</b><em>매월 ' + f.day + '일 · ' + METHODS[f.method] + '</em>' +
          '<span class="amt">' + MS.fmtNum(f.amount) + '원</span>' +
          '<button type="button" class="iconbtn sm danger" data-act="del" aria-label="고정지출 삭제">' + MS.icon('close') + '</button></div>';
      }).join('');
    }
    // category select for the add form
    var sel = $('#lgFixedCategory');
    if (sel && !sel.options.length) {
      sel.innerHTML = CATS.expense.map(function (c) { return '<option value="' + c.id + '">' + esc(c.label) + '</option>'; }).join('');
      sel.value = 'sub';
    }
  }

  function renderDonut() {
    var host = $('#lgDonut'), legend = $('#lgDonutLegend');
    $('#lgDonutHint').textContent = monthLabel(ui.month);
    var list = txInMonth(ui.month).filter(function (t) { return t.type === 'expense'; });
    var total = list.reduce(function (a, t) { return a + t.amount; }, 0);
    if (!total) {
      host.innerHTML = '<svg viewBox="0 0 168 168" aria-hidden="true"><circle cx="84" cy="84" r="60" fill="none" stroke="var(--surface-2)" stroke-width="20"/></svg><div class="lg-donut-center"><span>지출</span><b>0원</b></div>';
      legend.innerHTML = '<div class="lg-budget-empty">이번 달 지출을 기록하면 카테고리별 비중이 도넛 차트로 나타나요.</div>';
      return;
    }
    var by = {};
    list.forEach(function (t) { by[t.category] = (by[t.category] || 0) + t.amount; });
    var rows = Object.keys(by).map(function (id) { return { id: id, label: catLabel('expense', id), value: by[id] }; }).sort(function (a, b) { return b.value - a.value; });
    var C = 2 * Math.PI * 60, offset = 0;
    var svg = '<svg viewBox="0 0 168 168" aria-hidden="true"><circle cx="84" cy="84" r="60" fill="none" stroke="var(--surface-2)" stroke-width="20"/>';
    rows.forEach(function (r) {
      var frac = r.value / total;
      var dash = Math.max(0, frac * C - (rows.length > 1 ? 2.5 : 0));
      svg += '<circle cx="84" cy="84" r="60" fill="none" stroke="var(--cat-' + r.id + ', var(--cat-etc))" stroke-width="20" stroke-dasharray="' + dash.toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 84 84)"><title>' + esc(r.label + ' ' + MS.fmtWon(r.value)) + '</title></circle>';
      offset += frac * C;
    });
    svg += '</svg><div class="lg-donut-center"><span>지출</span><b>' + fmtShortWon(total) + '</b></div>';
    host.innerHTML = svg;
    legend.innerHTML = rows.map(function (r) {
      return '<div class="lg-legend-item cat-' + r.id + '"><i></i><span>' + esc(r.label) + '</span><em>' + Math.round((r.value / total) * 100) + '%</em><b>' + MS.fmtNum(r.value) + '원</b></div>';
    }).join('');
  }

  function renderTrend() {
    var host = $('#lgTrend');
    var p = ui.month.split('-').map(Number);
    var months = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(p[0], p[1] - 1 - i, 1);
      var ms = d.getFullYear() + '-' + MS.pad2(d.getMonth() + 1);
      var list = txInMonth(ms);
      months.push({ ms: ms, label: (d.getMonth() + 1) + '월', income: sumType(list, 'income'), expense: sumType(list, 'expense') });
    }
    var max = Math.max.apply(null, months.map(function (m) { return Math.max(m.income, m.expense); }).concat([10000]));
    var W = 520, H = 200, padL = 6, padR = 6, padT = 16, padB = 26;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var gw = plotW / 6, bw = Math.max(6, gw * 0.24);
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="최근 6개월 수입 지출 추이">';
    svg += '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--line)" stroke-width="1"/>';
    [0.5, 1].forEach(function (f) {
      var y = padT + plotH * (1 - f);
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 4"/>';
    });
    months.forEach(function (m, idx) {
      var cx = padL + gw * idx + gw / 2;
      var hi = Math.max(1, Math.round((m.income / max) * plotH));
      var he = Math.max(m.expense ? 1 : 0, Math.round((m.expense / max) * plotH));
      if (m.income) svg += '<rect x="' + (cx - bw - 1.5) + '" y="' + (padT + plotH - hi) + '" width="' + bw + '" height="' + hi + '" rx="3" fill="var(--good)" opacity=".9"><title>' + m.label + ' 수입 ' + MS.fmtWon(m.income) + '</title></rect>';
      if (m.expense) svg += '<rect x="' + (cx + 1.5) + '" y="' + (padT + plotH - he) + '" width="' + bw + '" height="' + he + '" rx="3" fill="var(--accent)" opacity=".9"><title>' + m.label + ' 지출 ' + MS.fmtWon(m.expense) + '</title></rect>';
      svg += '<text x="' + cx + '" y="' + (H - 7) + '" text-anchor="middle" font-size="11" font-family="inherit" fill="' + (m.ms === ui.month ? 'var(--ink)' : 'var(--muted)') + '" font-weight="' + (m.ms === ui.month ? '700' : '500') + '">' + m.label + '</text>';
    });
    svg += '</svg>';
    host.innerHTML = svg;
  }

  function renderAll() {
    $('#lgMonthLabel').textContent = monthLabel(ui.month);
    renderSummary(); renderList(); renderBudgetBars(); renderFixed(); renderDonut(); renderTrend();
  }

  /* ---------- modals ---------- */
  function openBudgetModal() {
    var html = '<div class="modal-head"><h2 id="modalTitle">예산 설정</h2><button type="button" class="iconbtn" data-close aria-label="닫기">' + MS.icon('close') + '</button></div>' +
      '<label class="field"><span>월 총 예산 (원)</span><input type="number" id="lgBTotal" min="0" step="10000" inputmode="numeric" value="' + (state.monthlyBudget || '') + '" placeholder="예: 1500000"></label>' +
      '<p class="modal-note" style="margin-top:6px">카테고리별 예산도 비워 두거나 0으로 두면 미설정으로 표시됩니다.</p>' +
      '<div class="form-grid" style="margin-top:10px">' + CATS.expense.map(function (c) {
        return '<label class="field"><span>' + esc(c.label) + '</span><input type="number" min="0" step="10000" inputmode="numeric" data-bcat="' + c.id + '" value="' + (state.budgets[c.id] || '') + '" placeholder="0"></label>';
      }).join('') + '</div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close>취소</button><button type="button" class="btn primary" id="lgBSave">' + MS.icon('check') + '예산 저장</button></div>';
    var box = MS.openModal(html, { wide: true });
    $$('[data-close]', box).forEach(function (b) { b.addEventListener('click', MS.closeModal); });
    box.querySelector('#lgBSave').addEventListener('click', function () {
      state.monthlyBudget = Math.max(0, MS.num(box.querySelector('#lgBTotal').value, 0));
      var nb = {};
      $$('[data-bcat]', box).forEach(function (inp) {
        var v = Math.max(0, MS.num(inp.value, 0));
        if (v > 0) nb[inp.getAttribute('data-bcat')] = v;
      });
      state.budgets = nb;
      save(); MS.closeModal(); renderAll();
      MS.toast('예산을 저장했어요');
    });
    var tot = box.querySelector('#lgBTotal');
    tot.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('#lgBSave').click(); } });
  }

  function openTxModal(tx) {
    var editing = !!tx;
    var t = tx || { id: null, type: 'expense', amount: '', category: 'food', method: 'card', date: ui.month + '-' + MS.pad2(Math.min(new Date().getDate(), daysInMonth(ui.month))), memo: '' };
    if (!editing) {
      var today = MS.todayStr();
      if (today.slice(0, 7) === ui.month) t.date = today;
    }
    var html = '<div class="modal-head"><h2 id="modalTitle">' + (editing ? '거래 수정' : '거래 추가') + '</h2><button type="button" class="iconbtn" data-close aria-label="닫기">' + MS.icon('close') + '</button></div>' +
      '<div class="seg block-seg" id="lgTxType" role="group" aria-label="유형" style="margin-bottom:12px;display:flex">' +
      '<button type="button" data-type="expense"' + (t.type === 'expense' ? ' class="on"' : '') + ' style="flex:1">지출</button>' +
      '<button type="button" data-type="income"' + (t.type === 'income' ? ' class="on"' : '') + ' style="flex:1">수입</button>' +
      '<button type="button" data-type="transfer"' + (t.type === 'transfer' ? ' class="on"' : '') + ' style="flex:1">이체</button></div>' +
      '<div class="form-grid">' +
      '<label class="field full"><span>금액 (원)</span><input type="number" id="lgTxAmount" min="0" step="100" inputmode="numeric" placeholder="0" value="' + (t.amount || '') + '"></label>' +
      '<label class="field"><span>날짜</span><input type="date" id="lgTxDate" value="' + t.date + '"></label>' +
      '<label class="field"><span>카테고리</span><select id="lgTxCat"></select></label>' +
      '<label class="field"><span>결제수단</span><select id="lgTxMethod">' + Object.keys(METHODS).map(function (k) {
        return '<option value="' + k + '"' + (t.method === k ? ' selected' : '') + '>' + METHODS[k] + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>메모</span><input type="text" id="lgTxMemo" maxlength="60" placeholder="예: 점심 김치찌개" value="' + MS.escAttr(t.memo) + '"></label>' +
      '</div>' +
      '<div class="modal-foot">' + (editing ? '<button type="button" class="btn ghost" id="lgTxDelete" style="margin-right:auto;color:var(--bad)">' + MS.icon('trash') + '삭제</button>' : '') +
      '<button type="button" class="btn ghost" data-close>취소</button><button type="button" class="btn primary" id="lgTxSave">' + MS.icon('check') + (editing ? '수정' : '저장') + '</button></div>';
    var box = MS.openModal(html);
    var curType = t.type;
    function fillCats(selId) {
      var sel = box.querySelector('#lgTxCat');
      sel.innerHTML = CATS[curType].map(function (c) {
        return '<option value="' + c.id + '"' + (selId === c.id ? ' selected' : '') + '>' + esc(c.label) + '</option>';
      }).join('');
    }
    fillCats(t.category);
    $$('[data-close]', box).forEach(function (b) { b.addEventListener('click', MS.closeModal); });
    box.querySelector('#lgTxType').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-type]'); if (!b) return;
      curType = b.getAttribute('data-type');
      $$('button', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      fillCats(CAT_FIRST[curType]);
    });
    box.querySelector('#lgTxAmount').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('#lgTxSave').click(); } });
    box.querySelector('#lgTxSave').addEventListener('click', function () {
      var amount = MS.num(box.querySelector('#lgTxAmount').value, 0);
      var date = box.querySelector('#lgTxDate').value;
      if (!(amount > 0)) { MS.toast('금액을 입력해 주세요', 'err'); box.querySelector('#lgTxAmount').focus(); return; }
      if (!date) { MS.toast('날짜를 골라 주세요', 'err'); return; }
      var data = {
        id: t.id || MS.uid('tx'), type: curType, amount: Math.round(amount),
        category: box.querySelector('#lgTxCat').value, method: box.querySelector('#lgTxMethod').value,
        date: date, memo: box.querySelector('#lgTxMemo').value.trim(), fixedId: t.fixedId || null
      };
      if (editing) {
        var idx = state.tx.findIndex(function (x) { return x.id === t.id; });
        if (idx !== -1) state.tx[idx] = data; else state.tx.push(data);
      } else state.tx.push(data);
      var newMonth = date.slice(0, 7);
      if (newMonth !== ui.month) ui.month = newMonth;
      save(); MS.closeModal(); renderAll();
      MS.toast(editing ? '거래를 수정했어요' : TYPES[curType] + ' ' + MS.fmtWon(amount) + '을 기록했어요');
    });
    if (editing) {
      box.querySelector('#lgTxDelete').addEventListener('click', function () {
        state.tx = state.tx.filter(function (x) { return x.id !== t.id; });
        save(); MS.closeModal(); renderAll();
        MS.toast('거래를 삭제했어요');
      });
    }
  }
  var CAT_FIRST = { expense: 'food', income: 'salary', transfer: 'save' };

  function applyFixed() {
    var active = state.fixed.filter(function (f) { return f.active; });
    if (!active.length) { MS.toast('활성화된 고정지출이 없어요', 'err'); return; }
    var added = 0, skipped = 0;
    var dim = daysInMonth(ui.month);
    active.forEach(function (f) {
      var exists = state.tx.some(function (t) { return t.fixedId === f.id && t.date.slice(0, 7) === ui.month; });
      if (exists) { skipped++; return; }
      var day = Math.min(f.day, dim);
      state.tx.push({
        id: MS.uid('tx'), type: 'expense', amount: f.amount, category: f.category, method: f.method,
        date: ui.month + '-' + MS.pad2(day), memo: f.name, fixedId: f.id
      });
      added++;
    });
    save(); renderAll();
    if (added) MS.toast('고정지출 ' + added + '건을 ' + monthLabel(ui.month) + '에 반영했어요' + (skipped ? ' · 이미 반영 ' + skipped + '건' : ''));
    else MS.toast('이미 이번 달 고정지출이 모두 반영되어 있어요');
  }

  function shiftMonth(dir) {
    var p = ui.month.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1 + dir, 1);
    ui.month = d.getFullYear() + '-' + MS.pad2(d.getMonth() + 1);
    renderAll();
  }

  /* ---------- init ---------- */
  function init() {
    load();
    $('#lgPrev').addEventListener('click', function () { shiftMonth(-1); });
    $('#lgNext').addEventListener('click', function () { shiftMonth(1); });
    $('#lgThisMonth').addEventListener('click', function () {
      var d = new Date();
      ui.month = d.getFullYear() + '-' + MS.pad2(d.getMonth() + 1);
      renderAll(); MS.toast('이번 달로 이동했어요');
    });
    $('#lgAddBtn').addEventListener('click', function () { openTxModal(null); });
    $('#lgBudgetEditBtn').addEventListener('click', openBudgetModal);
    $('#lgTypeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-type]'); if (!b) return;
      ui.type = b.getAttribute('data-type');
      $$('button', this).forEach(function (x) { x.classList.toggle('on', x === b); });
      renderList();
    });
    $('#lgMethodFilter').addEventListener('change', function () { ui.method = this.value; renderList(); });
    $('#lgCatFilter').addEventListener('change', function () { ui.cat = this.value; renderList(); });
    $('#lgList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]'); if (!btn) return;
      var row = btn.closest('.lg-tx'); if (!row) return;
      var id = row.getAttribute('data-id');
      var t = state.tx.filter(function (x) { return x.id === id; })[0]; if (!t) return;
      if (btn.getAttribute('data-act') === 'edit') openTxModal(t);
      else {
        state.tx = state.tx.filter(function (x) { return x.id !== id; });
        save(); renderAll();
        MS.toast('거래를 삭제했어요');
      }
    });
    $('#lgFixedForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#lgFixedName').value.trim();
      var amount = MS.num($('#lgFixedAmount').value, 0);
      if (!name) { MS.toast('고정지출 이름을 입력해 주세요', 'err'); $('#lgFixedName').focus(); return; }
      if (!(amount > 0)) { MS.toast('금액을 입력해 주세요', 'err'); $('#lgFixedAmount').focus(); return; }
      state.fixed.push({
        id: MS.uid('fx'), name: name, amount: Math.round(amount), category: $('#lgFixedCategory').value,
        method: $('#lgFixedMethod').value, day: MS.clamp(MS.num($('#lgFixedDay').value, 1), 1, 28), active: true
      });
      save(); renderFixed();
      $('#lgFixedName').value = ''; $('#lgFixedAmount').value = '';
      MS.toast('고정지출 ‘' + name + '’을(를) 추가했어요');
    });
    $('#lgFixedList').addEventListener('click', function (e) {
      var row = e.target.closest('.lg-fixed-row'); if (!row) return;
      var id = row.getAttribute('data-id');
      var f = state.fixed.filter(function (x) { return x.id === id; })[0]; if (!f) return;
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      if (btn.getAttribute('data-act') === 'del') {
        state.fixed = state.fixed.filter(function (x) { return x.id !== id; });
        save(); renderFixed(); MS.toast('고정지출을 삭제했어요');
      }
    });
    $('#lgFixedList').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-act="toggle"]'); if (!cb) return;
      var row = cb.closest('.lg-fixed-row');
      var f = state.fixed.filter(function (x) { return x.id === row.getAttribute('data-id'); })[0]; if (!f) return;
      f.active = cb.checked; save(); renderFixed();
      MS.toast(f.name + (f.active ? ' 활성화' : ' 비활성화'));
    });
    $('#lgFixedApply').addEventListener('click', applyFixed);
    renderAll();
  }

  MS.register({
    id: 'ledger',
    init: init,
    show: function () { renderAll(); },
    commands: [
      { group: '가계부', label: '새 거래 추가', keywords: 'new transaction 지출 수입', icon: 'plus', run: function () { openTxModal(null); } },
      { group: '가계부', label: '예산 설정', keywords: 'budget 예산', icon: 'ledger', run: openBudgetModal },
      { group: '가계부', label: '이번 달 고정지출 반영', keywords: 'fixed 고정지출', icon: 'check', run: applyFixed }
    ],
    exportData: function () { return { tx: state.tx, budgets: state.budgets, monthlyBudget: state.monthlyBudget, fixed: state.fixed }; },
    importData: function (d) {
      if (!d || !Array.isArray(d.tx)) return false;
      MS.store.set(KEY, { tx: d.tx, budgets: d.budgets || {}, monthlyBudget: MS.num(d.monthlyBudget, 0), fixed: Array.isArray(d.fixed) ? d.fixed : [] });
      state.tx = []; state.budgets = {}; state.monthlyBudget = 0; state.fixed = [];
      load(); renderAll();
      return true;
    },
    count: function () { return state.tx.length; }
  });
})();
