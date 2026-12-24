// 해설 글 guide/unemployment-cap-floor.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 월급이 얼마면 실업급여(구직급여) 하한·상한에 걸리나요?
// 하루 구직급여 = 기초일액(1일 평균임금과 1일 통상임금 중 큰 금액, 고용보험법 제45조) × 60%,
// 하한 = 이직일 당시 최저임금 × 80% × 하루 소정근로시간(올림, 최대 8시간), 상한 = 시행령 제68조(rates.json unemployment).
// 경계 월급은 손으로 풀지 않고 엔진(E.unemployment)에 월급을 10,000원씩 바꿔 넣어 규칙(rule)이 바뀌는 곳을 찾는다.
//
// 기준 이직일은 기준 해(빌드한 해)의 12월 31일 — 말일이라 3개월이 모두 다 든 달이고(일할 없음, 3개월 임금 = 월급 × 3),
// 3개월 날수는 92일로 가장 길다. 평균임금으로 계산될 때의 경계는 3개월 날수(89~92일)에 따라 달라서, 날수가 가장 짧은
// 말일 이직(평년 4월 30일 89일, 윤년 90일)도 함께 낸다. 1일 통상임금은 날수와 관계없어, 모두 고정급이면 경계가 같다.
//
// 해마다 달라지는 것: 다음 해 최저임금이 정해졌는지(minimumWage().assumed), 그해 상한이 발표됐는지(provisional 이고
// decided[] 에 daily_cap 이 없거나, 그해 항목이 아직 없어 전 해 항목을 쓰는지). 하한이 상한보다 크면(over) 하루 8시간은
// 월급과 관계없이 하한이라 경계가 없다 — 글은 그해 대신 전 해(경계가 있으면)의 표를 보이고, 하루 4·6시간 줄은 그대로 둔다.

const STEP = 10_000;          // 월급을 바꿔 넣는 단위
const SCAN_FROM = 500_000;    // 하루 4시간·주 5일이어도 여기서는 하한이다(검사가 확인)
const SCAN_TO = 30_000_000;   // 상한이 지금의 몇 배가 되어도 찾도록 넉넉히
const HOURS = [4, 6, 8];      // 하루 소정근로시간 표의 줄
const BASE = { age: 35, insuredYears: 4, daysPerWeek: 5 }; // 날수와 무관한 경계 계산용(계산기 기본값과 같다)
const FIXED_SHARE_EXAMPLE = 0.8; // '고정급이 적을 때' 예: 월 임금의 80%만 고정급(나머지는 연장수당 같은 돈) — 평균임금으로 계산되는지 검사한다

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 상한 칸이 발표 전인가 — 항목이 provisional 이고 daily_cap 을 정한 기록이 없거나, 그해 항목이 아직 없어 전 해 것을 쓰는 경우 */
function capInfo(E, R, year) {
  const p = E.pick(R.unemployment, `${year}-12`);
  if (!p) throw new Error(`${year}년 구직급여 상한 자료가 없어요`);
  const decided = (p.decided || []).some((d) => (d.fields || []).includes('daily_cap'));
  const carried = +p.from.slice(0, 4) < year;
  const entryEst = Boolean(p.provisional) && !decided;   // 그 항목 자체가 발표 전인가(이어 쓰는 전 해 항목도 발표 전일 수 있다)
  const est = carried || entryEst;
  const pending = (p.pending || []).filter((x) => (x.fields || []).includes('daily_cap'))
    .map((x) => ({ what: x.what, status: x.status, on: x.on || null, by: x.by || null }));
  // carried_decided: 전 해 항목을 이어 쓰는데 그 항목은 발표된 값 — 글이 'N년 상한' 이라고 부를 수 있는 경우.
  // 전 해 항목도 발표 전이면 'N년 상한' 이 아니라 '지금 자료의 상한' 이라고 적는다(2028-01 빌드: 2027년 상한도 발표 전).
  return { cap: p.daily_cap, est, carried, carried_decided: carried && !entryEst, cap_year: +p.from.slice(0, 4), pending: carried ? [] : pending };
}

/**
 * 월급을 STEP 씩 올리며 엔진의 rule 이 바뀌는 곳. make(m) → E.unemployment 결과.
 * 돌려주는 것: over(하한 > 상한이라 늘 하한), floor_to(하한인 마지막 월급), raw_from·raw_to(60% 그대로인 첫·마지막 월급),
 * cap_from(상한인 첫 월급), 그 월급들의 하루 금액, raw_steps(60% 그대로인 월급 개수).
 */
function bands(make) {
  const first = make(SCAN_FROM);
  if (first.rule === 'floor-over-cap') {
    const top = make(SCAN_TO);
    if (top.rule !== 'floor-over-cap') throw new Error('하한이 상한보다 큰데 월급에 따라 규칙이 달라요');
    return { over: true, floor: first.floor, cap: first.cap };
  }
  if (first.rule !== 'floor') throw new Error(`월 ${SCAN_FROM}원이 하한이 아니에요(${first.rule}) — SCAN_FROM 을 낮추세요`);
  const order = { floor: 0, raw: 1, cap: 2 };
  let prev = 'floor', floor_to = null, raw_from = null, raw_to = null, cap_from = null;
  let floor_daily = first.daily, raw_from_daily = null, raw_to_daily = null, raw_steps = 0, baseFrom = new Set();
  for (let m = SCAN_FROM; m <= SCAN_TO; m += STEP) {
    const u = make(m);
    baseFrom.add(u.baseFrom);
    if (!(u.rule in order) || order[u.rule] < order[prev]) throw new Error(`월 ${m}원에서 규칙이 거꾸로 바뀌었어요(${prev} → ${u.rule})`);
    prev = u.rule;
    if (u.rule === 'floor') { floor_to = m; floor_daily = u.daily; }
    else if (u.rule === 'raw') { raw_steps += 1; if (raw_from == null) { raw_from = m; raw_from_daily = u.daily; } raw_to = m; raw_to_daily = u.daily; }
    else { cap_from = m; break; }
  }
  if (cap_from == null) throw new Error(`월 ${SCAN_TO}원까지 상한에 닿지 않았어요`);
  return { over: false, floor: first.floor, cap: first.cap, floor_daily, floor_to, raw_from, raw_to, raw_from_daily, raw_to_daily, raw_steps, cap_from,
    base_from: [...baseFrom].sort() };
}

/** 한 해(그해 12월 31일 이직) 의 숫자 */
function yearCase(E, R, year) {
  const leave_day = `${year}-12-31`;
  const un = (o) => E.unemployment({ leaveDate: leave_day, ...BASE, ...o }, R);
  const mw = E.minimumWage(R, year);
  const ci = capInfo(E, R, year);
  const fixedAt = (leaveDate, dailyHours) => (m) => E.unemployment({ ...BASE, leaveDate, monthlyWage: m, ordinaryMonthly: m, dailyHours }, R);
  const avgAt = (leaveDate) => (m) => E.unemployment({ ...BASE, leaveDate, monthlyWage: m, ordinaryMonthly: Math.floor(m * FIXED_SHARE_EXAMPLE), dailyHours: 8 }, R);

  // 그해 말일 이직 가운데 3개월 날수가 가장 짧은 날(평년 4월 30일 89일, 윤년 4월 30일 90일)
  const monthEnds = Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}-${pad(lastDay(year, i + 1))}`)
    .map((d) => ({ d, days: un({ monthlyWage: 1_000_000, leaveDate: d }).periodDays }));
  const shortest = monthEnds.reduce((a, b) => (b.days < a.days ? b : a));
  const longest = monthEnds.reduce((a, b) => (b.days > a.days ? b : a));

  const h8 = un({ monthlyWage: 1_000_000, ordinaryMonthly: 1_000_000, dailyHours: 8 });
  const fixed = bands(fixedAt(leave_day, 8));
  const fixedShort = bands(fixedAt(shortest.d, 8));
  const avg = bands(avgAt(leave_day));
  const avgShort = bands(avgAt(shortest.d));
  if (!avg.over && avg.base_from.some((b) => b !== 'average')) throw new Error('고정급 80% 예가 평균임금으로 계산되지 않았어요');
  const sameBands = (x, y) => x.over === y.over && x.floor_to === y.floor_to && x.raw_from === y.raw_from && x.cap_from === y.cap_from;

  // 하루 시간별 하한과 경계(주 5일, 모두 고정급)
  const hours = HOURS.map((h) => {
    const u = un({ monthlyWage: 1_000_000, ordinaryMonthly: 1_000_000, dailyHours: h });
    const b = bands(fixedAt(leave_day, h));
    const mm = E.minimumWageMonthly({ year, weeklyHours: h * BASE.daysPerWeek }, R);
    return { h, floor: u.floor, hours_for_floor: u.hoursForFloor, min_monthly: mm.minimumMonthly, over: b.over,
      floor_to: b.floor_to ?? null, raw_from: b.raw_from ?? null, cap_from: b.cap_from ?? null };
  });
  // 하루 시간의 소수는 올린다(급여기초임금일액 산정규정 제3조) — 5.5시간이면 6시간
  const roundEx = un({ monthlyWage: 1_000_000, ordinaryMonthly: 1_000_000, dailyHours: 5.5 });

  // 총액 = 하루 금액 × 날수. 날수는 별표 1(나이·가입 기간) — 가장 짧은 120일(가입 1년 미만)과 가장 긴 270일(50세 이상, 10년 이상)
  const low = R.unemployment_days, minWage8 = E.minimumWageMonthly({ year, weeklyHours: 40 }, R).minimumMonthly;
  const total = (age, insuredYears, monthlyWage) => {
    const u = un({ age, insuredYears, monthlyWage, ordinaryMonthly: monthlyWage, dailyHours: 8 });
    return { daily: u.daily, days: u.days, total: u.total, rule: u.rule };
  };
  const tMin = total(35, 0.5, minWage8);       // 하한 × 가장 짧은 날수
  const tFloorMax = total(52, 12, minWage8);   // 하한 × 가장 긴 날수
  const tCapMin = total(35, 0.5, 10_000_000);  // 상한(또는 하한이 크면 하한) × 가장 짧은 날수
  const tMax = total(52, 12, 10_000_000);      // 받을 수 있는 가장 많은 총액(하루 8시간)
  const daysAll = [...low.under50, ...low.over50_or_disabled];
  if (tMin.days !== Math.min(...daysAll) || tMax.days !== Math.max(...daysAll)) throw new Error('총액 예의 날수가 별표 1의 끝 값이 아니에요');

  // 평균임금으로 계산되는 고정급 비율의 끝: 1일 통상임금(월 통상임금 × 8 ÷ 209) < 1일 평균임금(월 임금 × 3 ÷ 날수)
  // → 월 통상임금 < 월 임금 × 3 × 209 ÷ (8 × 날수). 끝수는 버림이라 '약' 으로 정수 %만 쓴다.
  const sharePct = (days) => Math.round(300 * R.monthly_standard_hours / (8 * days));

  // 하한이 60%보다 크지 않으려면: 기초일액 × 60% ≥ 최저임금 × 80% × 시간 → 시급(통상) ≥ 최저임금 × 80 ÷ 60
  const fh = mw.hourly * R.unemployment_floor_ratio_pct / R.unemployment_benefit_ratio_pct;

  const over = fixed.over;
  return {
    year, leave_day, period_days: h8.periodDays,
    short_leave_day: shortest.d, short_days: shortest.days, long_days: longest.days,
    mw: mw.hourly, mw_assumed: mw.assumed, mw_year: mw.year,
    min_monthly_8h: minWage8,
    floor8: h8.floor, cap: ci.cap, cap_est: ci.est, cap_carried: ci.carried, cap_carried_decided: ci.carried_decided, cap_year: ci.cap_year, pending: ci.pending,
    est: Boolean(ci.est || mw.assumed), over,
    stale: E.isStale(R, `${year}-12`),
    floor_hourly: Math.ceil(fh), floor_hourly_exact: Number.isInteger(fh),
    fixed, fixed_short: fixedShort, fixed_same_any_day: sameBands(fixed, fixedShort),
    avg, avg_short: avgShort,
    // 평균임금으로 계산하면 경계가 얼마나 올라가나(같은 이직일)
    avg_shift_raw: !over && !avg.over ? avg.raw_from - fixed.raw_from : null,
    avg_shift_cap: !over && !avg.over ? avg.cap_from - fixed.cap_from : null,
    // 3개월 날수가 가장 짧으면 평균임금 경계가 얼마나 내려가나
    short_shift_raw: !avg.over ? avg.raw_from - avgShort.raw_from : null,
    short_shift_cap: !avg.over ? avg.cap_from - avgShort.cap_from : null,
    fixed_band_width: !over ? fixed.cap_from - fixed.raw_from : null,
    share_pct_long: sharePct(h8.periodDays), share_pct_short: sharePct(shortest.days),
    fixed_share_example_pct: Math.round(FIXED_SHARE_EXAMPLE * 100),
    hours,
    max_floor_hours: un({ monthlyWage: 1_000_000, floorHours: 24 }).hoursForFloor,
    round_example: { entered: 5.5, hours: roundEx.hoursForFloor, floor: roundEx.floor },
    totals: {
      min: tMin, floor_max: tFloorMax, cap_min: tCapMin, max: tMax,
      days_min: tMin.days, days_max: tMax.days,
      gap_same_min_days: tCapMin.total - tMin.total,   // 같은 120일이면 상한과 하한 총액 차이
      gap_days_at_cap: tMax.total - tCapMin.total,     // 상한으로 120일과 270일의 차이
    },
    // 계산기를 이 값으로 여는 주소(# 뒤)
    share: !over ? {
      raw_from: `leaveDate=${leave_day}&age=${BASE.age}&insuredYears=${BASE.insuredYears}&monthlyWage=${fixed.raw_from}&allFixed=1&daysPerWeek=5&dailyHours=8`,
      cap_from: `leaveDate=${leave_day}&age=${BASE.age}&insuredYears=${BASE.insuredYears}&monthlyWage=${fixed.cap_from}&allFixed=1&daysPerWeek=5&dailyHours=8`,
    } : null,
  };
}

export function build({ E, R, ym, year }) {
  const cur = yearCase(E, R, year);
  const prev = yearCase(E, R, year - 1);
  const nextMw = E.minimumWage(R, year + 1);
  // 다음 해는 최저임금이 정해졌을 때만 숫자를 낸다(하한이 최저임금에서 나온다). 상한은 발표 전이면 est.
  const next = nextMw.assumed ? { year: year + 1, mw_decided: false } : { ...yearCase(E, R, year + 1), mw_decided: true };
  // 경계 표에 쓸 해: 그해에 경계가 있으면 그해, 없으면(하한 > 상한) 전 해 — 전 해에 그만두고 지금 받는 사람을 위해
  const table = !cur.over ? 'cur' : !prev.over ? 'prev' : null;
  // 하루 시간별 하한 표의 두 해: 다음 해 최저임금이 정해졌으면 그해·다음 해, 아니면 전 해·그해(전 해에 그만두고 지금 받는 사람)
  const hy = (y) => ({ year: y.year, est: Boolean(y.mw_assumed), mw: y.mw, floors: y.hours.map((h) => h.floor) });
  const hours_years = next.mw_decided ? [hy(cur), hy(next)] : [hy(prev), hy(cur)];
  return {
    ym, year,
    floor_ratio_pct: R.unemployment_floor_ratio_pct, benefit_ratio_pct: R.unemployment_benefit_ratio_pct,
    supported_until: R.supported_until,
    cur, prev, next, table, hours_years,
  };
}
