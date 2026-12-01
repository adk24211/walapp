// /changes/ 페이지 자료 — '새해에 바뀌는 월급·4대보험' 을 rates.json 과 계산 엔진으로 만든다.
// build_examples.mjs 가 부르고 _data/changes.json 으로 쓴다. 매일 빌드하므로 날짜가 지나면 글이 저절로 바뀐다.
//
// 어느 해를 보여 주나(year)
//   · 1~6월에 빌드하면 올해. 1월 1일이 지났으니 '2027년 1월에 바뀐' 쪽(mode = applied)
//   · 7~12월에 빌드하면 내년. '2028년 1월부터 바뀌는' 쪽(mode = upcoming)
//   7월에 넘어가는 까닭: 그때쯤 다음 해 최저임금이 의결되고, 올해 7월 국민연금 상·하한 변경이 끝난다.
//
// 항목마다 상태(status)는 자료에서 나온다. 글에 박지 않는다.
//   · 그해 항목이 자료에 없다                              → 미발표
//   · 항목은 있지만 그 값이 pending 에 있다(provisional)    → pending.status(추진 중 | 미발표)
//   · 항목이 있고 pending 이 아니다                         → 확정, 시행일이 지났으면 적용
//   · 최저임금은 그해 값이 있으면 확정. 구직급여 하한은 최저임금을 따른다
//   · milestones(요율이 아닌 일정)는 자료의 status 그대로, 확정이고 날짜가 지났으면 적용
//
// 연봉별 차이는 계산기와 같은 엔진(netPay)으로 '전해 12월' 과 '그해 1월' 을 계산해 뺀다.
// 추진 중인 정부안에 값(pending.proposed)이 있으면 그 값을 넣은 요율로 한 번 더 계산한다(시나리오).
import * as E from '../../assets/js/calc/engine.mjs';

export const STATUS = { applied: '적용', decided: '확정', pending: '추진 중', unknown: '미발표' };
// 이 페이지를 처음 낸 날 — changes.md 의 첫 changelog 줄과 같아야 한다(테스트가 본다). 변경 이력은 이날 뒤의 일만 적는다.
export const PAGE_SINCE = '2026-11-30';
const GROUP_ORDER = [STATUS.applied, STATUS.decided, STATUS.pending, STATUS.unknown];

export const SAMPLE_ANNUALS = [30_000_000, 40_000_000, 50_000_000, 70_000_000, 100_000_000];
// 연봉 실수령액 계산기의 기본값(홈 첫 문장과 같은 연봉) — 글에서 '예를 들어' 로 쓰는 줄
const DEFAULT_ANNUAL = 40_000_000;
const MIN_WAGE_HOURS = [40, 35, 30, 25, 20, 15];
// 국민연금 상한을 늘 넘는 월급(상한 변경의 효과를 보여 줄 때만 쓴다)
const ABOVE_CEILING = 20_000_000;

const pad = (n) => String(n).padStart(2, '0');
const ymAdd = (ym, n) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; return `${y + Math.floor(m / 12)}-${pad(((m % 12) + 12) % 12 + 1)}`; };
const pct2 = (num, den) => (Math.round((num / den) * 10000) / 100).toFixed(2);   // 13.14, 13.90
const uniq = (a) => [...new Set(a.filter(Boolean))];

/** 한 항목(rates.json 의 기간 하나)에서 필드의 상태와 정한 날·안을 찾는다.
 *  한 줄이 필드 둘을 함께 말할 때(건강보험료 하한·상한) 하나라도 정부안이 나와 있으면 '추진 중' 으로 말하고,
 *  나머지가 아직 아무것도 나오지 않았으면(미발표) unannounced 로 함께 알린다 — 2027년 하한은 최저임금 연동 안이 추진 중이고,
 *  상한·하한 고시는 아직이다. */
function fieldState(entry, fields) {
  const pends = (entry.pending || []).filter((p) => p.fields.some((f) => fields.includes(f)));
  const pend = pends.find((p) => p.status === STATUS.pending) || pends[0];
  if (pend) return { status: pend.status, pending: pend, unannounced: pend.status === STATUS.pending && pends.some((p) => p.status === STATUS.unknown) };
  const dec = (entry.decided || []).find((d) => d.fields.some((f) => fields.includes(f)));
  return { status: STATUS.decided, decided: dec };
}

function sources(...entries) {
  const e = entries.filter(Boolean);
  return { basis: e.map((x) => x.basis).filter(Boolean).join(' / '), url: e.find((x) => x.url)?.url || null, checked: uniq(e.flatMap((x) => x.checked || [])) };
}

// 정해진 값이라도 효력이 생기는 단계(stage, 예: '시행령 개정·공포 전')가 남아 있으면 날짜가 지나도 '적용' 으로 옮기지 않는다.
// 루틴이 공포를 확인하고 stage 를 지우면 그때 옮긴다.
function finish(row, today) {
  if (row.status === STATUS.decided && !row.decided_stage && row.effective && row.effective <= today) row.status = STATUS.applied;
  return row;
}

/** 요율 목록(기간별) 하나에서 그해 항목을 줄로 만든다 */
function rateRows(R, Y, today, spec) {
  const list = R[spec.list];
  const inYear = list.filter((p) => p.from.startsWith(`${Y}-`));
  const rows = [];
  const mk = (entry, month) => {
    const ym = `${Y}-${pad(month)}`;
    const prev = E.pick(list, ymAdd(ym, -1));
    const base = { key: spec.key, name: spec.name, kind: spec.kind, calc: spec.calc, month, effective: `${ym}-01`, from: spec.value(prev), backed: Boolean(entry) };
    if (!entry) {
      // 그해 항목이 없더라도, 직전 항목의 정부안이 아직 추진 중이면 그 상태를 이어 말한다(미발표라고 하면 틀린 말이 된다)
      const carry = prev && (prev.pending || []).find((p) => p.status === STATUS.pending && p.fields.some((f) => spec.fields.includes(f)));
      if (!carry) return { ...base, status: STATUS.unknown, to: null, ...sources(), checked: [] };
      entry = prev;
      base.backed = true;
      base.carried = true;
    }
    const st = fieldState(entry, spec.fields);
    const row = { ...base, ...sources(entry), status: st.status };
    if (st.status === STATUS.decided) {
      row.to = spec.value(entry);
      row.same = JSON.stringify(row.to) === JSON.stringify(row.from);
      row.decided_on = st.decided?.on || null;
      row.decided_by = st.decided?.by || null;
      row.decided_stage = st.decided?.stage || null;
    } else {
      row.to = null;
      row.pending_what = entry.provisional_what || null;
      row.proposed_on = st.pending.on || null;
      row.proposed_by = st.pending.by || null;
      row.proposed_what = st.pending.what || null;
      row.also_unannounced = Boolean(st.unannounced);
      const pv = st.pending.proposed && spec.fields.length === 1 ? st.pending.proposed[spec.fields[0]] : undefined;
      row.proposed = pv ?? null;
    }
    if (spec.extra) Object.assign(row, spec.extra(prev, entry, row));
    return row;
  };
  for (const entry of inYear) {
    const month = +entry.from.slice(5, 7);
    const row = mk(entry, month);
    // 한 해 중간에 바뀐 항목은 실제로 값이 달라진 필드만 줄로 낸다(그대로인 줄을 늘어놓지 않게)
    if (month !== spec.month && row.same) continue;
    rows.push(row);
  }
  if (!inYear.length) rows.push(mk(null, spec.month));
  return rows;
}

const RATE_SPECS = [
  { key: 'pension_rate', name: '국민연금 보험료율', list: 'pension_rate', fields: ['total_ppm'], month: 1, kind: 'ppm', calc: '/insurance/',
    value: (p) => p?.total_ppm ?? null },
  { key: 'health_rate', name: '건강보험료율', list: 'health', fields: ['rate_ppm'], month: 1, kind: 'ppm', calc: '/insurance/',
    value: (p) => p?.rate_ppm ?? null },
  { key: 'ltc_rate', name: '장기요양보험료율', list: 'health', fields: ['ltc_ppm'], month: 1, kind: 'ppm', calc: '/insurance/',
    value: (p) => p?.ltc_ppm ?? null,
    extra: (prev, entry, row) => ({ from_of_health: prev ? pct2(prev.ltc_ppm, prev.rate_ppm) : null,
      to_of_health: row.to != null ? pct2(entry.ltc_ppm, entry.rate_ppm) : null }) },
  // 고시가 정하는 것은 보수월액이 아니라 보험료(근로자·회사 합계)의 하한·상한이다(국민건강보험법 시행령 제32조)
  { key: 'health_band', name: '건강보험료 하한과 상한', list: 'health', fields: ['premium_floor', 'premium_ceiling'], month: 1, kind: 'band', calc: '/insurance/',
    value: (p) => (p ? { floor: p.premium_floor, ceiling: p.premium_ceiling } : null) },
  { key: 'employment_rate', name: '고용보험료율', list: 'employment', fields: ['employee_ppm'], month: 1, kind: 'ppm', calc: '/insurance/',
    value: (p) => p?.employee_ppm ?? null },
];
const UI_CAP = { key: 'ui_cap', name: '구직급여 하루 상한', list: 'unemployment', fields: ['daily_cap'], month: 1, kind: 'won', calc: '/unemployment/',
  value: (p) => p?.daily_cap ?? null };
const PENSION_BAND = { key: 'pension_band', name: '국민연금 기준소득월액 상한과 하한', list: 'pension_band', fields: ['floor', 'ceiling'], month: 7, kind: 'band', calc: '/insurance/',
  value: (p) => (p ? { floor: p.floor, ceiling: p.ceiling } : null) };

/** 구직급여 하한(하루 8시간) — 엔진에 그날 이직한 사람을 넣어 얻는다 */
function uiFloorOn(R, day) {
  return E.unemployment({ leaveDate: day, age: 35, insuredYears: 4, monthlyWage: 1_000_000 }, R).floor;
}

/** 하한을 계산할 때 세는 하루 소정근로시간의 끝 — 엔진이 자르는 값(하한액 계산용 시간에 24시간을 넣어 본다.
 *  하루 소정근로시간 칸은 상시 5명 이상 사업장이면 8시간을 넘게 넣을 수 없다) */
function maxFloorHours(R, day) {
  return E.unemployment({ leaveDate: day, age: 35, insuredYears: 4, monthlyWage: 1_000_000, floorHours: 24 }, R).hoursForFloor;
}

function minWageRows(R, Y, today) {
  const cur = R.minimum_wage.find((m) => m.year === Y - 1);
  const next = R.minimum_wage.find((m) => m.year === Y);
  const effective = `${Y}-01-01`;
  const mw = { key: 'min_wage', name: '최저임금(시급)', kind: 'won', calc: '/minimum-wage/', month: 1, effective, from: cur ? cur.hourly : null, backed: Boolean(next) };
  const uf = { key: 'ui_floor', name: '구직급여 하루 하한', kind: 'won', calc: '/unemployment/', month: 1, effective, backed: Boolean(next),
    from: uiFloorOn(R, `${Y - 1}-12-31`), ratio_pct: R.unemployment_floor_ratio_pct, max_hours: maxFloorHours(R, `${Y}-01-01`) };
  if (!next) {
    return [{ ...mw, status: STATUS.unknown, to: null, ...sources(), checked: [] }, { ...uf, status: STATUS.unknown, to: null, ...sources(), checked: [] }];
  }
  const dec = (next.decided || [])[0] || {};
  const s = sources(next);
  const law = { basis: `고용보험법 제46조(최저구직급여일액), ${next.basis}`, url: 'https://www.law.go.kr/법령/고용보험법' };
  return [
    finish({ ...mw, ...s, status: STATUS.decided, to: next.hourly, same: next.hourly === mw.from, decided_on: dec.on || null, decided_by: dec.by || null,
      monthly_hours: R.monthly_standard_hours }, today),
    finish({ ...uf, ...s, ...law, status: STATUS.decided, to: uiFloorOn(R, effective), decided_on: dec.on || null, decided_by: dec.by || null }, today),
  ];
}

function milestoneRows(R, Y, today) {
  const status = { 확정: STATUS.decided, '추진 중': STATUS.pending, 미발표: STATUS.unknown };
  return (R.milestones || [])
    .filter((m) => {
      const y = m.date ? +m.date.slice(0, 4) : null;
      if (y === Y) return true;
      if (y === null) return m.status !== '확정';
      return y < Y && m.status !== '확정';     // 날짜가 지났는데 아직 확정되지 않은 것은 남긴다
    })
    .map((m) => {
      const effective = m.date ? (m.date.length === 7 ? `${m.date}-01` : m.date) : null;
      return finish({
        key: m.key, name: m.title, kind: 'milestone', calc: m.calc || null, backed: true,
        effective, date: m.date,
        status: status[m.status], what: m.what, on: m.on || null,
        decided_on: m.status === '확정' ? m.on || null : null,
        // 목표일이 지났는데 아직 확정되지 않았다 — 화면에서 '시행' 이라고 말하지 않는다
        overdue: m.status !== '확정' && Boolean(effective) && effective <= today,
        ...sources(m),
      }, today);
    })
    .sort((a, b) => (a.effective || '9999').localeCompare(b.effective || '9999'));
}

/** 그해(Y)의 줄 전부 — 표에 나오는 순서 */
export function boardFor(R, Y, today) {
  const rows = [];
  for (const spec of RATE_SPECS) rows.push(...rateRows(R, Y, today, spec));
  rows.push(...minWageRows(R, Y, today));
  rows.push(...rateRows(R, Y, today, UI_CAP));
  rows.push(...rateRows(R, Y, today, PENSION_BAND));
  // 구직급여: 하한이 상한보다 높아지면(최저임금이 오른 해) 상한 줄에 그렇다고 적는다
  const uf = rows.find((r) => r.key === 'ui_floor'), uc = rows.find((r) => r.key === 'ui_cap');
  if (uf && uc) {
    const floor = uf.to ?? uf.from, cap = uc.to ?? uc.from;
    uc.floor_over_cap = floor > cap;
    uc.floor_now = floor;
    uc.floor_is_next = uf.to != null;
    uc.max_hours = uf.max_hours;
  }
  rows.push(...milestoneRows(R, Y, today));
  return rows.map((r) => finish(r, today));
}

const LINES = ['pension', 'health', 'ltc', 'employment', 'tax'];
// 실수령액 계산에 들어가는 줄(이 가운데 아직 정해지지 않은 것은 지금 값으로 계산했다고 알린다)
const SALARY_KEYS = ['pension_rate', 'health_rate', 'ltc_rate', 'health_band', 'employment_rate'];
function lineAmounts(p) {
  return { pension: p.ins.pension.employee, health: p.ins.health.employee, ltc: p.ins.ltc.employee, employment: p.ins.employment.employee,
    tax: p.tax.incomeTax + p.tax.localTax, deductions: p.deductions, net: p.net, gross: p.gross, taxable: p.taxable };
}

/** 추진 중인 정부안 값을 넣은 요율(복사본). 안이 없으면 null */
function scenarioRates(R, ym) {
  const items = [];
  const R2 = structuredClone(R);
  for (const [k, list] of Object.entries(R2)) {
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      if (p.from !== ym) continue;
      for (const pend of p.pending || []) {
        if (!pend.proposed) continue;
        for (const [f, v] of Object.entries(pend.proposed)) {
          items.push({ list: k, field: f, from: p[f], proposed: v, on: pend.on || null, by: pend.by || null });
          p[f] = v;
        }
      }
    }
  }
  return items.length ? { R: R2, items } : null;
}

function salaryCompare(R, tables, Y) {
  const before_ym = `${Y - 1}-12`, after_ym = `${Y}-01`;
  const nt = R.income_tax.meal_nontaxable_monthly;
  const scn = scenarioRates(R, after_ym);
  const keyOf = { employment: 'employment_rate', pension_rate: 'pension_rate', health: 'health_rate' };
  const rows = SAMPLE_ANNUALS.map((annual) => {
    const b = lineAmounts(E.netPay({ annual, nonTaxable: nt, family: 1, children: 0, ym: before_ym }, R, tables));
    const a = lineAmounts(E.netPay({ annual, nonTaxable: nt, family: 1, children: 0, ym: after_ym }, R, tables));
    // 줄마다 '실수령액에 주는 영향' 으로 적는다: 공제가 늘면 음수
    const diff = Object.fromEntries(LINES.map((l) => [l, b[l] - a[l]]));
    diff.net = a.net - b.net;
    const ins = E.insurance({ monthlyPay: a.taxable, ym: after_ym }, R);
    const row = { annual, monthly: a.gross, taxable: a.taxable, before: b, after: a, diff, is_default: annual === DEFAULT_ANNUAL,
      pension_capped: ins.pension.base === ins.pension.ceiling && a.taxable > ins.pension.ceiling, pension_ceiling: ins.pension.ceiling };
    if (scn) {
      const s = lineAmounts(E.netPay({ annual, nonTaxable: nt, family: 1, children: 0, ym: after_ym }, scn.R, tables));
      row.scenario_net = s.net;
      row.scenario_extra = s.net - a.net;
    }
    return row;
  });
  return {
    before_ym, after_ym, meal_nontaxable: nt, family: 1,
    lines: LINES.filter((l) => rows.some((r) => r.diff[l] !== 0)),
    rows,
    scenario: scn ? { items: scn.items.map((i) => ({ ...i, key: keyOf[i.list] || i.list })) } : null,
  };
}

/** Y 년 최저임금의 고시 기한(Y-1 년 8월 5일 — pay_calendar 의 min_wage_notice) */
function minWageDeadline(R, Y) {
  const ev = (R.pay_calendar || []).find((e) => e.key === 'min_wage_notice');
  return ev ? `${Y - 1}-${pad(ev.month)}-${pad(ev.day)}` : null;
}

function minimumCompare(R, Y, today) {
  const before = R.minimum_wage.find((m) => m.year === Y - 1);
  const after = R.minimum_wage.find((m) => m.year === Y);
  const deadline = minWageDeadline(R, Y);
  return {
    before_year: Y - 1, after_year: Y, before_hourly: before ? before.hourly : null, after_hourly: after ? after.hourly : null,
    after_decided: Boolean(after), deadline, deadline_passed: Boolean(deadline && today > deadline),
    rows: MIN_WAGE_HOURS.map((h) => {
      // 월 환산 시간: 주 40시간은 고시의 209시간, 그 밖은 법 계산식 그대로(소수 둘째 자리까지 보이는 값) — 최저임금 계산기와 같다
      const mh = E.minimumWageMonthly({ year: Y - 1, weeklyHours: h }, R);
      const b = before ? mh.minimumMonthly : null;
      const a = after ? E.minimumWageMonthly({ year: Y, weeklyHours: h }, R).minimumMonthly : null;
      return { weeklyHours: h, holiday: mh.holiday, hours: mh.hours, official: mh.official, before: b, after: a, diff: a != null && b != null ? a - b : null };
    }),
  };
}

function unemploymentCompare(R, Y) {
  const before_day = `${Y - 1}-12-31`, after_day = `${Y}-01-01`;
  const cases = [
    { key: 'low', monthlyWage: 3_000_000, age: 35, insuredYears: 4 },
    { key: 'high', monthlyWage: 6_000_000, age: 35, insuredYears: 4 },
  ].map((c) => {
    const pick = (u) => ({ daily: u.daily, floor: u.floor, cap: u.cap, rule: u.rule, days: u.days, total: u.total, provisional: u.provisional, hours: u.hoursForFloor,
      base: u.base, base_from: u.baseFrom, raw: u.raw });
    // 월급을 모두 매달 고정으로 받던 사람(월 통상임금 = 월급) — 계산기의 기본 체크와 같다. 1일 통상임금(월급 × 8 ÷ 209)이
    // 평균임금보다 커서 기초일액이 된다(고용보험법 제45조 제2항)
    const inp = { age: c.age, insuredYears: c.insuredYears, monthlyWage: c.monthlyWage, ordinaryMonthly: c.monthlyWage };
    const b = E.unemployment({ leaveDate: before_day, ...inp }, R);
    const a = E.unemployment({ leaveDate: after_day, ...inp }, R);
    return { ...c, before: pick(b), after: pick(a), diff_daily: a.daily - b.daily, diff_total: a.total - b.total };
  });
  return { before_day, after_day, cases, min_wage_decided: Boolean(R.minimum_wage.find((m) => m.year === Y)) };
}

/** 해마다 돌아오는 날. next 는 오늘 '다음' 의 그날(오늘이면 이듬해) */
function calendar(R, today) {
  const ym = E.ymOf(today), y = +today.slice(0, 4), m = +today.slice(5, 7);
  const lastTable = R.income_tax.tables[R.income_tax.tables.length - 1];
  const out = [];
  for (const ev of R.pay_calendar || []) {
    const e = { key: ev.key, basis: ev.basis, url: ev.url || null };
    if (ev.key === 'tax_table') {
      e.month = +lastTable.from.slice(5, 7);
      e.last = { from: lastTable.from, basis: lastTable.basis, url: lastTable.url, count: R.income_tax.tables.length };
    } else {
      e.month = ev.month; e.day = ev.day || null;
      if (ev.day) {
        const thisYear = `${y}-${pad(ev.month)}-${pad(ev.day)}`;
        e.next = thisYear > today ? thisYear : `${y + 1}-${pad(ev.month)}-${pad(ev.day)}`;
      } else {
        e.next = ev.month > m ? `${y}-${pad(ev.month)}` : `${y + 1}-${pad(ev.month)}`;
      }
    }
    if (ev.key === 'pension_band') {
      const list = R.pension_band;
      const cur = E.pick(list, ym);
      const i = list.indexOf(cur), prev = list[i - 1] || null;
      const upcoming = list.find((p) => p.from > ym) || null;
      e.current = { from: cur.from, floor: cur.floor, ceiling: cur.ceiling };
      e.previous = prev ? { from: prev.from, floor: prev.floor, ceiling: prev.ceiling } : null;
      e.upcoming = upcoming ? { from: upcoming.from, floor: upcoming.floor, ceiling: upcoming.ceiling } : null;
      // 상한이 바뀐 달, 상한을 넘는 월급이면 국민연금이 얼마나 달라졌나 — 같은 달에 보험료율도 바뀌었으면 섞이므로 내지 않는다
      e.high_delta = null;
      if (prev) {
        const before = ymAdd(cur.from, -1);
        const ra = E.pick(R.pension_rate, before), rb = E.pick(R.pension_rate, cur.from);
        if (ra.total_ppm === rb.total_ppm) {
          e.high_delta = E.insurance({ monthlyPay: ABOVE_CEILING, ym: cur.from }, R).pension.employee
            - E.insurance({ monthlyPay: ABOVE_CEILING, ym: before }, R).pension.employee;
        }
      }
    }
    if (ev.key === 'min_wage_notice') {
      // 아직 자료에 없는 첫 해 — 그해 값의 고시 기한이 지났으면(자료를 아직 못 넣었으면) 그렇다고 말한다
      const years = R.minimum_wage.map((x) => x.year);
      const decided = R.minimum_wage.filter((x) => x.decided && x.decided.length).sort((a, b) => a.year - b.year);
      const last = decided[decided.length - 1] || null;
      const targetYear = Math.max(...years) + 1;
      e.target_year = targetYear;
      e.target_decided = false;
      e.target_deadline = minWageDeadline(R, targetYear);
      e.target_deadline_passed = today > e.target_deadline;
      e.last = last ? { year: last.year, hourly: last.hourly, on: last.decided[0].on, by: last.decided[0].by } : null;
    }
    out.push(e);
  }
  return out.sort((a, b) => a.month - b.month);
}

/** 건강보험료 상·하한 — 고시의 보험료 금액(근로자·회사 합계)과 근로자 몫.
 *  근로자 몫은 상한 구간의 월 보수를 엔진에 넣어 얻는다(보험료 상한 ÷ 2 — 2026년 4,591,740원). 보수월액 경계(pay_floor·pay_ceiling)는
 *  보험료 상·하한에서 거꾸로 계산한 값이라 화면에서는 참고로만 쓴다.
 *  provisional 이면 그 기간의 상·하한이 아직 발표 전이라 직전 값을 이어 쓰는 중이고,
 *  announced_from 은 지금 쓰는 상·하한이 실제로 고시된 기간의 시작 달이다. */
function healthCap(R, ym) {
  const h = E.pick(R.health, ym);
  const bandPending = (p) => (p.pending || []).some((x) => x.fields.includes('premium_ceiling') || x.fields.includes('premium_floor'));
  const announced = R.health.filter((p) => p.from <= ym && !bandPending(p)).sort((a, b) => a.from.localeCompare(b.from)).pop() || h;
  const bounds = E.healthPayBounds(h);
  const top = E.insurance({ monthlyPay: bounds.ceiling, ym }, R);
  const bottom = E.insurance({ monthlyPay: bounds.floor, ym }, R);
  return { ym, from: h.from, announced_from: announced.from,
    premium_floor: h.premium_floor, premium_ceiling: h.premium_ceiling,
    employee: top.health.employee, employee_floor: bottom.health.employee, ltc: top.ltc.employee,
    pay_floor: bounds.floor, pay_ceiling: bounds.ceiling, provisional: bandPending(h) };
}

/** 빌드한 날에 보여 주는 해: 1~6월이면 올해, 7~12월이면 내년 */
const boardYear = (day) => (+day.slice(5, 7) >= 7 ? +day.slice(0, 4) + 1 : +day.slice(0, 4));
const titleFor = (Y, mode) => (mode === 'applied' ? `${Y}년 1월에 바뀐 월급·4대보험` : `${Y}년 1월부터 바뀌는 월급·4대보험`);

/** 변경 이력 — 날짜가 지나 글이 넘어간 날(1월 1일·7월 1일)과, 공개 뒤에 값이 새로 정해진 날.
 *  지난 줄은 그대로 두고, 다음에 넘어가는 날 하나만 '예정'(planned)으로 낸다. 손으로 적지 않아도 되게.
 *  값이 정해진 줄의 날짜는 정한 기관의 날(decided_on)이다. 그 뒤 루틴이 자료에 넣은 날과 며칠 다를 수 있다. */
function changeLog(R, today, since = PAGE_SINCE) {
  const out = [];
  const flips = [];
  for (let y = +since.slice(0, 4); y <= +today.slice(0, 4) + 1; y++) {
    // 제목 전체(…월급·4대보험)를 따옴표로 넣으면 좁은 화면에서 가운뎃점 앞에서 줄이 꺾여서, 무엇이 바뀌는지만 쓴다
    flips.push({ date: `${y}-01-01`, text: `${y}년 1월 1일에 적용되는 값을 '이미 적용된 것'으로 옮기고, 제목을 바뀐 것을 말하는 쪽으로 바꿈` });
    flips.push({ date: `${y}-07-01`, text: `${y + 1}년 표로 넘어가 제목을 ${y + 1}년 1월부터 바뀌는 것으로 바꾸고, 값마다 상태를 새로 매김` });
  }
  for (const f of flips) if (f.date > since && f.date <= today) out.push(f);
  const upcoming = flips.find((f) => f.date > today);
  if (upcoming) out.push({ ...upcoming, planned: true });

  // 그동안 보여 준 표(공개한 해부터 오늘의 해까지, 1~6월에는 다음 해의 '이미 정해진 것' 까지)
  const lastY = boardYear(today) + (today >= `${boardYear(today)}-01-01` ? 1 : 0);
  const byDate = new Map();
  const seen = new Set();
  for (let Y = boardYear(since); Y <= lastY; Y++) {
    for (const r of boardFor(R, Y, today)) {
      const d = r.decided_on;
      if (!d || d <= since || d > today) continue;
      const id = `${r.key}|${d}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const name = r.kind === 'milestone' ? r.name : `${Y}년 ${r.name}`;
      if (!byDate.has(d)) byDate.set(d, { names: [], by: [] });
      const e = byDate.get(d);
      e.names.push(name);
      if (r.decided_by && !e.by.includes(r.decided_by)) e.by.push(r.decided_by);
    }
  }
  for (const [date, e] of byDate) {
    out.push({ date, text: `${e.names.join(', ')}: 값이 정해져 '확정된 것'으로 옮김${e.by.length ? `(${e.by.join(', ')})` : ''}` });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildChanges({ R, tables, today }) {
  const ym = E.ymOf(today);
  const Y = boardYear(today);
  const mode = today >= `${Y}-01-01` ? 'applied' : 'upcoming';
  const title = titleFor(Y, mode);
  const items = boardFor(R, Y, today);
  const salary = salaryCompare(R, tables, Y);
  salary.undecided = items.filter((i) => SALARY_KEYS.includes(i.key) && i.status !== STATUS.decided && i.status !== STATUS.applied).map((i) => i.name);
  const groups = GROUP_ORDER.map((status) => ({ status, items: items.filter((i) => i.status === status) })).filter((g) => g.items.length);
  const counts = Object.fromEntries(GROUP_ORDER.map((s) => [s, items.filter((i) => i.status === s).length]));
  let next = null;
  if (mode === 'applied') {
    // '이미 정해진 것' 만. 추진 중인 것은 올해 표에 이미 있다
    const n = boardFor(R, Y + 1, today).filter((i) => i.status === STATUS.decided || i.status === STATUS.applied);
    if (n.length) next = { year: Y + 1, items: n };
  }
  return {
    _about: 'scripts/calc/changes.mjs 가 만든 파일(build_examples.mjs 가 부른다). 손으로 고치지 말 것 — 다음 빌드에서 덮어쓴다.',
    as_of: today, ym, year: Y, mode, title, h1: title,
    before_ym: `${Y - 1}-12`, after_ym: `${Y}-01`,
    status: STATUS,
    items, groups, counts, next,
    salary,
    minimum: minimumCompare(R, Y, today),
    unemployment: unemploymentCompare(R, Y),
    calendar: calendar(R, today),
    health_cap: { now: healthCap(R, ym), after: healthCap(R, `${Y}-01`) },
    // changes.md 의 front matter changelog 에 덧붙는다(_plugins/from_data.rb 의 '+'). sitemap lastmod 도 이 날짜를 센다
    log: changeLog(R, today),
  };
}
