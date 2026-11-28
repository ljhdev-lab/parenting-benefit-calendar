/* 육아지원금 캘린더 — 2026년 제도 기준 계산기 */
(function () {
  'use strict';

  /* ---------- 2026년 기준값 ---------- */
  var POLICY = {
    version: '2026-11-29',
    parentBenefit: {
      age0: 1000000,
      age1: 500000,
      voucher0: 584000,
      voucher1: 515000,
      cashDiff0: 416000
    },
    childAllowance: {
      base: 100000,
      extra: { metro: 0, nonmetro: 5000, depop1: 10000, depop2: 20000 }
    },
    firstMeeting: { first: 2000000, later: 3000000 },
    leave: {
      floor: 700000,
      caps13: 2500000,
      caps46: 2000000,
      cap7: 1600000,
      together: [2500000, 2500000, 3000000, 3500000, 4000000, 4500000]
    }
  };

  var MAX_START = 18;
  var MAX_DUR = 18;

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var birthInput = $('birthDate');
  var resultsEl = $('results');
  var emptyState = $('emptyState');
  var resultBody = $('resultBody');

  /* ---------- 날짜 도우미 ---------- */
  function parseISO(value) {
    var p = String(value).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function addDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }
  function addMonths(date, n) {
    var day = date.getDate();
    var d = new Date(date.getFullYear(), date.getMonth() + n, 1);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d;
  }
  function addYears(date, n) { return addMonths(date, n * 12); }
  function firstOfMonth(date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
  function daysBetween(a, b) {
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  }
  function fmtDate(date) {
    return date.getFullYear() + '.' +
      String(date.getMonth() + 1).padStart(2, '0') + '.' +
      String(date.getDate()).padStart(2, '0');
  }
  function fmtMonth(date) {
    return date.getFullYear() + '.' + String(date.getMonth() + 1).padStart(2, '0');
  }

  /* ---------- 숫자 표기 ---------- */
  function num(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function wonParts(n) {
    n = Math.round(n);
    if (n >= 10000) return { value: num(n / 10000), unit: '만 원' };
    return { value: num(n), unit: '원' };
  }
  function bigWon(n) {
    n = Math.round(n);
    if (n >= 100000000) {
      var eok = Math.floor(n / 100000000);
      var man = Math.round((n % 100000000) / 10000);
      return eok + '억' + (man ? ' ' + num(man) + '만' : '') + ' 원';
    }
    if (n >= 10000) return num(n / 10000) + '만 원';
    return num(n) + '원';
  }
  function man(n) {
    n = Math.round(n);
    if (n === 0) return '0원';
    if (n < 10000) return num(n) + '원';
    var v = n / 10000;
    var s = Number.isInteger(v) ? num(v) : v.toFixed(1);
    return s + '만';
  }

  /* ---------- 육아휴직급여 ---------- */
  function generalPay(wage, month) {
    if (wage <= 0) return 0;
    var raw = month <= 6 ? wage : Math.floor(wage * 0.8);
    var cap = month <= 3 ? POLICY.leave.caps13 : (month <= 6 ? POLICY.leave.caps46 : POLICY.leave.cap7);
    return Math.max(POLICY.leave.floor, Math.min(raw, cap));
  }
  function togetherPay(wage, month) {
    if (wage <= 0) return 0;
    return Math.max(POLICY.leave.floor, Math.min(wage, POLICY.leave.together[month - 1]));
  }
  function payFor(wage, month, common) {
    if (common > 0 && month <= 6 && month <= common) return togetherPay(wage, month);
    return generalPay(wage, month);
  }
  function leaveTotal(wage, months, common) {
    var total = 0;
    if (!wage || !months) return 0;
    for (var m = 1; m <= months; m++) total += payFor(wage, m, common);
    return total;
  }

  /* ---------- 지원금 (24개월) ---------- */
  function parentBenefitAt(ageMonth, careType) {
    var age0 = ageMonth < 12;
    if (careType === 'from0') {
      return age0
        ? { cash: POLICY.parentBenefit.cashDiff0, voucher: POLICY.parentBenefit.voucher0 }
        : { cash: 0, voucher: POLICY.parentBenefit.voucher1 };
    }
    if (careType === 'from1') {
      return age0
        ? { cash: POLICY.parentBenefit.age0, voucher: 0 }
        : { cash: 0, voucher: POLICY.parentBenefit.voucher1 };
    }
    return { cash: age0 ? POLICY.parentBenefit.age0 : POLICY.parentBenefit.age1, voucher: 0 };
  }

  function fixedSupport(state) {
    var extra = POLICY.childAllowance.extra[state.region] || 0;
    var firstAmount = state.birthOrder === 'later' ? POLICY.firstMeeting.later : POLICY.firstMeeting.first;
    var cash = 0, voucher = firstAmount, basic = 0;
    for (var i = 0; i < 24; i++) {
      var pb = parentBenefitAt(i, state.careType);
      cash += pb.cash;
      voucher += pb.voucher;
      basic += pb.cash + POLICY.childAllowance.base + extra;
    }
    return {
      cash: cash + 24 * (POLICY.childAllowance.base + extra),
      voucher: voucher,
      basic: basic,
      total: cash + 24 * (POLICY.childAllowance.base + extra) + voucher
    };
  }

  /* ---------- 상태 읽기 ---------- */
  function radioVal(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }
  function toWon(v) {
    var n = Number(v);
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n) * 10000;
  }
  function readState() {
    var dual = radioVal('workType') === 'dual';
    var earner = $('earner').value;
    var momActive = dual || earner === 'mom';
    var dadActive = dual || earner === 'dad';
    var state = {
      birth: birthInput.value ? parseISO(birthInput.value) : null,
      birthOrder: radioVal('birthOrder') || 'first',
      careType: radioVal('careType') || 'home',
      region: $('region').value,
      dual: dual,
      earner: earner,
      window: Number(radioVal('window') || 24),
      momWage: momActive ? toWon($('momWage').value) : 0,
      dadWage: dadActive ? toWon($('dadWage').value) : 0,
      momStart: momActive ? Number($('momStart').value) : 0,
      dadStart: dadActive ? Number($('dadStart').value) : 0,
      momDur: momActive ? Number($('momDur').value) : 0,
      dadDur: dadActive ? Number($('dadDur').value) : 0
    };
    if (state.momWage <= 0) state.momDur = 0;
    if (state.dadWage <= 0) state.dadDur = 0;
    return state;
  }

  /* ---------- 6+6 공통 개월 ---------- */
  function commonMonths(state, plan) {
    if (!state.dual) return 0;
    if (state.momWage <= 0 || state.dadWage <= 0) return 0;
    if (state.momDur < 1 || state.dadDur < 1) return 0;
    if (plan.momStart > MAX_START || plan.dadStart > MAX_START) return 0;
    return Math.min(state.momDur, state.dadDur, 6);
  }

  function leaveFlags(state) {
    return {
      mom: state.momWage > 0 && state.momDur > 0,
      dad: state.dadWage > 0 && state.dadDur > 0
    };
  }

  function scenarioPlans(state) {
    var flags = leaveFlags(state);
    var plans = [{
      id: 'current',
      label: '현재 입력',
      momStart: state.momStart,
      dadStart: state.dadStart
    }];
    if (state.dual && flags.mom && flags.dad) {
      var both = Math.min(state.momStart, state.dadStart);
      plans.push({ id: 'together', label: '동시 사용', momStart: both, dadStart: both });
      plans.push({
        id: 'momFirst', label: '순차 · 엄마 먼저',
        momStart: state.momStart, dadStart: state.momStart + state.momDur
      });
      plans.push({
        id: 'dadFirst', label: '순차 · 아빠 먼저',
        dadStart: state.dadStart, momStart: state.dadStart + state.dadDur
      });
    }
    return plans;
  }

  function planTotals(state, plan) {
    var common = commonMonths(state, plan);
    var momLeave = leaveTotal(state.momWage, state.momDur, common);
    var dadLeave = leaveTotal(state.dadWage, state.dadDur, common);
    var leaveTogether = momLeave + dadLeave;
    var leaveGeneral = leaveTotal(state.momWage, state.momDur, 0) + leaveTotal(state.dadWage, state.dadDur, 0);
    return {
      common: common,
      leaveTogether: leaveTogether,
      leaveGeneral: leaveGeneral,
      total: fixedSupport(state).total + leaveTogether
    };
  }

  function planNote(state, plan, common) {
    var flags = leaveFlags(state);
    if (!flags.mom && !flags.dad) {
      return '두 분 모두 휴직하지 않는 계획이라 육아휴직급여가 0원이에요.';
    }
    if (!state.dual) return '외벌이는 부모 함께 육아휴직제 대상이 아니에요.';
    if (state.momWage <= 0 || state.dadWage <= 0) return '두 부모 모두 고용보험에 가입해 휴직해야 적용돼요.';
    if (!flags.mom || !flags.dad) {
      return '한 분만 휴직해서 6+6 대신 일반 육아휴직급여 기준이 적용돼요.';
    }
    if (plan.momStart > MAX_START || plan.dadStart > MAX_START) {
      return '두 번째 휴직이 생후 18개월을 넘어 6+6이 적용되지 않아요.';
    }
    return '공통 ' + common + '개월 · 두 부모 모두 생후 18개월 이내 시작';
  }

  /* ---------- 월별 장부 ---------- */
  function buildLedger(state) {
    var months = [];
    var startMonth = firstOfMonth(state.birth);
    var i;
    for (i = 0; i < state.window; i++) {
      months.push({
        index: i,
        date: addMonths(startMonth, i),
        items: [],
        total: 0
      });
    }
    function push(index, label, amount, type, tag) {
      if (!amount || index < 0 || index >= months.length) return;
      months[index].items.push({ label: label, amount: amount, type: type, tag: tag || '' });
      months[index].total += amount;
    }

    /* 첫만남이용권 */
    push(0, '첫만남이용권', state.birthOrder === 'later' ? POLICY.firstMeeting.later : POLICY.firstMeeting.first, 'voucher');

    /* 부모급여 · 아동수당 (24개월) */
    var extra = POLICY.childAllowance.extra[state.region] || 0;
    for (i = 0; i < 24; i++) {
      var pb = parentBenefitAt(i, state.careType);
      if (pb.cash) push(i, '부모급여', pb.cash, 'cash');
      if (pb.voucher) push(i, '보육료 바우처', pb.voucher, 'voucher');
      push(i, '아동수당', POLICY.childAllowance.base + extra, 'cash');
    }

    /* 육아휴직급여 — 현재 입력 기준 */
    var common = commonMonths(state, { momStart: state.momStart, dadStart: state.dadStart });
    var momMax = 0, dadMax = 0;
    var m;
    for (m = 1; m <= state.momDur; m++) {
      var idxM = state.momStart + m - 1;
      momMax = Math.max(momMax, idxM);
      push(idxM, '엄마 휴직 ' + m + '개월차', payFor(state.momWage, m, common), 'leave',
        common > 0 && m <= common ? '6+6' : '');
    }
    for (m = 1; m <= state.dadDur; m++) {
      var idxD = state.dadStart + m - 1;
      dadMax = Math.max(dadMax, idxD);
      push(idxD, '아빠 휴직 ' + m + '개월차', payFor(state.dadWage, m, common), 'leave',
        common > 0 && m <= common ? '6+6' : '');
    }

    return {
      months: months,
      common: common,
      lastLeaveIndex: Math.max(momMax, dadMax),
      maxTotal: months.reduce(function (a, b) { return Math.max(a, b.total); }, 0)
    };
  }

  /* ---------- 신청 기한 ---------- */
  function deadlineStatus(date) {
    var diff = daysBetween(today(), date);
    if (diff < 0) return { key: 'past', label: '기한 지남' };
    if (diff <= 30) return { key: 'soon', label: 'D-' + diff };
    return { key: 'ok', label: 'D-' + diff };
  }
  function buildDeadlines(state) {
    var list = [];
    var d60 = addDays(state.birth, 59);
    list.push({
      name: '부모급여 · 아동수당 신청',
      date: d60,
      when: fmtDate(d60) + '까지',
      status: deadlineStatus(d60),
      desc: '출생일 포함 60일 안에 신청하면 출생월부터 소급돼요. 지나면 신청한 달부터 지급됩니다.'
    });

    var voucherEnd = addDays(addYears(state.birth, 2), -1);
    list.push({
      name: '첫만남이용권 신청 · 사용',
      date: voucherEnd,
      when: fmtDate(voucherEnd) + '까지',
      status: deadlineStatus(voucherEnd),
      desc: '국민행복카드 포인트로 지급되고, 출생일부터 2년 안에 써야 남은 금액이 사라지지 않아요.'
    });

    if (state.momDur > 0) {
      var momEnd = addDays(addMonths(state.birth, state.momStart + state.momDur), -1);
      var momLimit = addMonths(momEnd, 12);
      list.push({
        name: '엄마 육아휴직급여 신청',
        date: momLimit,
        when: fmtDate(momLimit) + '까지',
        status: deadlineStatus(momLimit),
        desc: '휴직 시작 1개월 후부터 신청할 수 있고, 휴직이 끝난 뒤 12개월 안에 청구해야 해요.'
      });
    }
    if (state.dadDur > 0) {
      var dadEnd = addDays(addMonths(state.birth, state.dadStart + state.dadDur), -1);
      var dadLimit = addMonths(dadEnd, 12);
      list.push({
        name: '아빠 육아휴직급여 신청',
        date: dadLimit,
        when: fmtDate(dadLimit) + '까지',
        status: deadlineStatus(dadLimit),
        desc: '휴직 시작 1개월 후부터 신청할 수 있고, 휴직이 끝난 뒤 12개월 안에 청구해야 해요.'
      });
    }

    var common = commonMonths(state, { momStart: state.momStart, dadStart: state.dadStart });
    if (common > 0) {
      list.push({
        name: '6+6 차액 함께 청구',
        date: null,
        when: '두 번째 부모 급여 신청 시',
        status: { key: 'ok', label: '신청 시' },
        desc: '두 번째로 쉬는 부모가 급여를 신청할 때 첫 번째 부모 몫도 함께 신청해야 6+6 차액이 나옵니다.'
      });
    }

    list.push({
      name: '지자체 출산축하금',
      date: null,
      when: '거주지 기준으로 확인',
      status: { key: 'ok', label: '별도 확인' },
      desc: '금액과 조건이 지자체마다 달라요. 거주지 주민센터나 시·군·구 홈페이지에서 확인하세요.'
    });

    return list;
  }

  /* ---------- 렌더 ---------- */
  function chipClass(type) {
    if (type === 'voucher') return 'chip-violet';
    if (type === 'leave') return 'chip-amber';
    return 'chip-blue';
  }

  function renderSummary(state, totals) {
    var support = fixedSupport(state);
    var leaveTotalNow = totals.leaveTogether;
    var total = support.total + leaveTotalNow;
    var parts = wonParts(total);
    $('sumTotal').innerHTML = parts.value + '<small>' + parts.unit + '</small>';
    var cash = support.cash + leaveTotalNow;
    $('sumSub').textContent = '현금 ' + bigWon(cash) + ' · 바우처 ' + bigWon(support.voucher);
    $('sumBasic').textContent = man(support.basic);
    $('sumVoucher').textContent = man(support.voucher);
    $('sumLeave').textContent = man(leaveTotalNow);

    var flags = leaveFlags(state);
    var foot = '부모급여·아동수당은 24개월, 육아휴직급여는 휴직 전체 기간 기준이에요.';
    if (totals.common > 0) {
      foot += ' 6+6 부모 함께 육아휴직제(공통 ' + totals.common + '개월)를 적용했어요.';
    } else if (!flags.mom && !flags.dad) {
      foot += ' 두 분 모두 휴직하지 않는 계획이라 육아휴직급여 없이 부모급여·아동수당·첫만남만 계산했어요.';
    } else if (state.dual && (!flags.mom || !flags.dad)) {
      foot += ' 한 분만 휴직하는 계획이라 6+6 대신 일반 육아휴직급여로 계산했어요.';
    } else if (state.dual) {
      foot += ' 지금 계획은 6+6 요건을 충족하지 않아 일반 급여로 계산했어요.';
    }
    if (state.birth >= parseISO('2027-07-01')) {
      foot += ' 2027년 7월 이후 출생아는 정부안(국회 심의 중)에 따라 금액이 크게 달라질 수 있어요.';
    }
    $('sumFoot').textContent = foot;
  }

  function currentPlanLabel(state, flags) {
    if (!state.dual) {
      if (!flags.mom && !flags.dad) return '휴직 계획 없음';
      return (flags.mom ? '엄마' : '아빠') + ' 휴직 · ' + (flags.mom ? state.momDur : state.dadDur) + '개월';
    }
    if (!flags.mom && !flags.dad) return '휴직 계획 없음';
    if (flags.mom && !flags.dad) return '엄마만 휴직 · ' + state.momDur + '개월';
    if (!flags.mom && flags.dad) return '아빠만 휴직 · ' + state.dadDur + '개월';
    return '현재 입력';
  }

  function renderScenarios(state, currentTotals) {
    var flags = leaveFlags(state);
    var bothLeave = flags.mom && flags.dad;
    var plans = scenarioPlans(state);
    var rows = plans.map(function (plan) {
      var t = planTotals(state, plan);
      return { plan: plan, t: t };
    });
    if (!bothLeave) {
      rows[0].plan.label = currentPlanLabel(state, flags);
    }
    var all = rows.map(function (r) { return r.t.total; });
    var max = Math.max.apply(null, all);
    var min = Math.min.apply(null, all);
    var varied = max > min;

    var html = rows.map(function (row) {
      var eligible = row.t.common > 0;
      var total = row.t.total;
      var isBest = varied && total === max;
      var tags = [];
      if (row.plan.id === 'current') tags.push('<span class="sc-tag current">내 입력</span>');
      if (isBest) tags.push('<span class="sc-tag best">' + (all.filter(function (v) { return v === max; }).length > 1 ? '공동 최대' : '최대') + '</span>');
      var cls = 'scenario' + (isBest ? ' is-best' : '') + (row.plan.id === 'current' ? ' is-current' : '');
      var rowsHtml = '';
      if (eligible) {
        rowsHtml += '<div class="sc-row"><span>6+6 적용</span><b>' + man(total) + '</b></div>' +
          '<div class="sc-row"><span>일반 기준</span><b>' + man(fixedSupport(state).total + row.t.leaveGeneral) + '</b></div>';
      } else {
        rowsHtml += '<div class="sc-row"><span>6+6</span><b>미적용</b></div>' +
          '<div class="sc-row"><span>일반 기준 합계</span><b>' + man(total) + '</b></div>';
      }
      return '<article class="' + cls + '">' +
        '<div class="sc-head"><strong>' + row.plan.label + '</strong>' + tags.join('') + '</div>' +
        '<div class="sc-total">' + bigWon(total) + '</div>' +
        '<div class="sc-rows">' + rowsHtml + '</div>' +
        '<p class="sc-note">' + planNote(state, row.plan, row.t.common) + '</p>' +
        '</article>';
    }).join('');

    $('scenarios').innerHTML = html;

    var sub = '같은 임금·기간으로 순서만 바꿨을 때';
    var hints = [];
    if (!state.dual) {
      hints.push('외벌이는 배우자 소득이 없어 6+6 대상이 아닙니다. 순차·동시 비교는 맞벌이에서만 계산해요.');
    } else if (!flags.mom && !flags.dad) {
      sub = '두 분 모두 휴직하지 않는 계획이에요';
      hints.push('휴직을 안 하면 육아휴직급여는 0원이고, 부모급여·아동수당·첫만남이용권만 계산돼요. 한 분이라도 휴직하려면 휴직 기간을 1개월 이상 골라 주세요.');
    } else if (!bothLeave) {
      sub = '한 분만 휴직하는 계획이에요';
      hints.push('한 분만 휴직하면 6+6 부모 함께 육아휴직제 대신 일반 육아휴직급여 기준이 적용돼요. 두 분이 모두 아이가 생후 18개월이 될 때까지 휴직을 시작하면 6+6 특례를 받을 수 있어요.');
    } else {
      hints.push('순서를 바꿔도 두 부모 모두 생후 18개월 이내에 시작하면 6+6 총액은 비슷할 수 있어요. 실제 입금 시점은 달라집니다.');
    }
    if (state.momDur > 12 || state.dadDur > 12) {
      hints.push('한 사람이 12개월을 넘겨 쉬려면 부모가 각각 3개월 이상 육아휴직을 사용해야 해요.');
    }
    $('compareSub').textContent = sub;
    $('compareHint').textContent = hints.join(' ');
  }

  function renderTimeline(state, ledger) {
    var max = ledger.maxTotal || 1;
    var html = '';
    var lastYear = null;
    ledger.months.forEach(function (month) {
      var y = month.date.getFullYear();
      if (y !== lastYear) {
        html += '<div class="year-label">' + y + '년</div>';
        lastYear = y;
      }
      var chips = month.items.map(function (item) {
        var tag = item.tag ? '<span class="chip-tag">' + item.tag + '</span>' : '';
        return '<span class="chip ' + chipClass(item.type) + '">' + item.label + ' <b>' + man(item.amount) + '</b>' + tag + '</span>';
      }).join('');
      if (!chips) chips = '<span class="chip" style="background:#f2f4f6;color:#8b95a1">지원금 없음</span>';
      var pct = Math.max(2, Math.round(month.total / max * 100));
      html += '<div class="month">' +
        '<div class="m-left"><span class="m-date">' + fmtMonth(month.date) + '</span>' +
        '<span class="m-age">생후 ' + month.index + '개월</span></div>' +
        '<div class="m-right' + (month.total ? '' : ' zero') + '">' + (month.total ? man(month.total) : '—') + '</div>' +
        '<div class="m-chips">' + chips + '</div>' +
        '<div class="m-bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>';
    });
    $('timeline').innerHTML = html;
    $('windowLabel').textContent = state.window;
  }

  function renderDeadlines(state) {
    var items = buildDeadlines(state);
    $('deadlines').innerHTML = items.map(function (item) {
      var dateLine = item.when || (item.date ? fmtDate(item.date) + '까지' : '신청 시 확인');
      return '<div class="deadline ' + item.status.key + '">' +
        '<div class="dl-top"><span class="dl-name">' + item.name + '</span>' +
        '<span class="dl-badge">' + item.status.label + '</span></div>' +
        '<div class="dl-date">' + dateLine + '</div>' +
        '<p class="dl-desc">' + item.desc + '</p>' +
        '</div>';
    }).join('');
  }

  /* ---------- 계산 실행 ---------- */
  function validBirth(state) {
    if (!state.birth) return false;
    var min = parseISO('2024-01-01');
    var max = parseISO('2027-12-31');
    return state.birth >= min && state.birth <= max;
  }

  function calculate(scroll) {
    var state = readState();
    if (!validBirth(state)) {
      resultBody.hidden = true;
      emptyState.hidden = false;
      if (state.birth && state.birth < parseISO('2024-01-01')) {
        $('birthHelp').textContent = '2024년 1월 1일 이후 출생아 기준으로 계산합니다.';
        $('birthHelp').style.color = 'var(--red)';
      } else {
        $('birthHelp').textContent = '아이의 주민등록상 생년월일을 넣어 주세요.';
        $('birthHelp').style.color = '';
      }
      return;
    }
    $('birthHelp').textContent = '아이의 주민등록상 생년월일을 넣어 주세요.';
    $('birthHelp').style.color = '';

    var ledger = buildLedger(state);
    var totals = { common: ledger.common, leaveTogether: leaveTotal(state.momWage, state.momDur, ledger.common) + leaveTotal(state.dadWage, state.dadDur, ledger.common) };

    emptyState.hidden = true;
    resultBody.hidden = false;

    renderSummary(state, totals);
    renderScenarios(state, totals);
    renderTimeline(state, ledger);
    renderDeadlines(state);

    if (scroll) {
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ---------- 폼 초기화 ---------- */
  function fillSelect(select, from, to, suffix, zeroLabel) {
    var html = '';
    for (var i = from; i <= to; i++) {
      var label = (i === 0 && zeroLabel) ? zeroLabel : i + suffix;
      html += '<option value="' + i + '">' + label + '</option>';
    }
    select.innerHTML = html;
  }

  function setRangeFill(range) {
    var min = Number(range.min);
    var max = Number(range.max);
    var val = Number(range.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    range.style.setProperty('--fill', pct + '%');
  }

  function syncWage(numberId, rangeId, fromRange) {
    var numberEl = $(numberId);
    var rangeEl = $(rangeId);
    if (fromRange) {
      numberEl.value = rangeEl.value;
    } else {
      var v = Number(numberEl.value);
      if (!isFinite(v)) v = 0;
      rangeEl.value = Math.min(Number(rangeEl.max), Math.max(Number(rangeEl.min), v));
      setRangeFill(rangeEl);
    }
  }

  function updateWorkType() {
    var dual = radioVal('workType') === 'dual';
    var earner = $('earner').value;
    $('earnerField').hidden = dual;
    $('momBlock').classList.toggle('is-off', !dual && earner !== 'mom');
    $('dadBlock').classList.toggle('is-off', !dual && earner !== 'dad');
    updateLeaveFields();
  }

  /* 휴직 기간 0개월이면 그 부모의 휴직 시작·통상임금을 잠근다 */
  function updateLeaveFields() {
    var dual = radioVal('workType') === 'dual';
    var earner = $('earner').value;
    [['mom', dual || earner === 'mom'], ['dad', dual || earner === 'dad']].forEach(function (pair) {
      var who = pair[0];
      var active = pair[1];
      var noLeave = active && Number($(who + 'Dur').value) < 1;
      $(who + 'Dur').disabled = !active;
      $(who + 'Wage').disabled = !active || noLeave;
      $(who + 'WageRange').disabled = !active || noLeave;
      $(who + 'Start').disabled = !active || noLeave;
      $(who + 'Block').classList.toggle('is-noleave', noLeave);
      $(who + 'Flag').hidden = !noLeave;
    });
  }

  function resetForm() {
    birthInput.value = '';
    document.querySelector('input[name="birthOrder"][value="first"]').checked = true;
    document.querySelector('input[name="careType"][value="home"]').checked = true;
    document.querySelector('input[name="workType"][value="dual"]').checked = true;
    $('region').value = 'metro';
    $('momWage').value = 350;
    $('momWageRange').value = 350;
    $('dadWage').value = 400;
    $('dadWageRange').value = 400;
    $('momStart').value = 0;
    $('momDur').value = 12;
    $('dadStart').value = 0;
    $('dadDur').value = 6;
    setRangeFill($('momWageRange'));
    setRangeFill($('dadWageRange'));
    updateWorkType();
    resultBody.hidden = true;
    emptyState.hidden = false;
    resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- 이벤트 ---------- */
  function init() {
    fillSelect($('momStart'), 0, MAX_START, '', '출생월');
    fillSelect($('momDur'), 0, MAX_DUR, '개월', '휴직 안 함 (0개월)');
    fillSelect($('dadStart'), 0, MAX_START, '', '출생월');
    fillSelect($('dadDur'), 0, MAX_DUR, '개월', '휴직 안 함 (0개월)');
    $('momStart').value = 0;
    $('momDur').value = 12;
    $('dadStart').value = 0;
    $('dadDur').value = 6;

    setRangeFill($('momWageRange'));
    setRangeFill($('dadWageRange'));
    updateWorkType();

    $('momWageRange').addEventListener('input', function () {
      syncWage('momWage', 'momWageRange', true);
      calculate(false);
    });
    $('dadWageRange').addEventListener('input', function () {
      syncWage('dadWage', 'dadWageRange', true);
      calculate(false);
    });
    $('momWage').addEventListener('input', function () {
      syncWage('momWage', 'momWageRange', false);
      calculate(false);
    });
    $('dadWage').addEventListener('input', function () {
      syncWage('dadWage', 'dadWageRange', false);
      calculate(false);
    });

    document.querySelectorAll('input[name="workType"]').forEach(function (el) {
      el.addEventListener('change', function () { updateWorkType(); calculate(false); });
    });
    $('earner').addEventListener('change', function () { updateWorkType(); calculate(false); });

    ['birthDate', 'region', 'momStart', 'momDur', 'dadStart', 'dadDur'].forEach(function (id) {
      $(id).addEventListener('change', function () { calculate(false); });
    });
    ['momDur', 'dadDur'].forEach(function (id) {
      $(id).addEventListener('change', updateLeaveFields);
    });
    ['birthOrder', 'careType', 'window'].forEach(function (name) {
      document.querySelectorAll('input[name="' + name + '"]').forEach(function (el) {
        el.addEventListener('change', function () { calculate(false); });
      });
    });

    $('calcBtn').addEventListener('click', function () {
      calculate(true);
      if (!birthInput.value) {
        birthInput.focus();
      }
    });
    $('resetBtn').addEventListener('click', resetForm);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
