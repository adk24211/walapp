// 해설 글 guide/severance-ordinary-wage.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 1일 통상임금이 1일 평균임금보다 많으면 퇴직금은 어떻게 계산하나요?
//  · 월 3,000,000원을 모두 고정급으로 받고 3년 일한 사람(기준 해 3년 전 1월 1일 입사 ~ 지난해 12월 31일 마지막 근무 —
//    달력으로 꼭 3년이라 계산기 화면도 '재직 3년 0일'. 퇴직금 계산기 예시 scripts/calc/examples.mjs 의 3년 예와 같은 날짜)을
//    퇴직금 엔진(E.severance)에 두 번 넣는다: 주 5일 × 하루 8시간, 주 6일 × 하루 6시간 40분(주 40시간 — 폼 안내대로 6.67).
//    1일 통상임금 = 월 통상임금 × 하루 시간 ÷ ((1주 + 주휴) × 365 ÷ 7 ÷ 12)(근로기준법 시행령 제6조), 주 5일은 × 8 ÷ 209,
//    주 6일은 주휴도 하루치(6시간 40분)라 × 12 ÷ 365. 퇴직금은 둘 중 큰 1일 임금으로(근로기준법 제2조 제2항).
//  · 3개월 날수(89~92일)마다 같은 월급의 1일 평균임금(3개월 임금 ÷ 날수)과 1일 통상임금을 견준다 — 본문의 '약 14~17%'
//    (8 × 날수 ÷ 627 − 1 = 13.6~17.4%)와 '주 6일이면 평균임금과 거의 같다'(4 × 날수 ÷ 365: 92일만 통상임금이 많다)를
//    숫자로 보인다. 날수마다 그 날수가 되는 3개월(다 든 달, 말일까지 일함)을 지난해부터 거꾸로 찾아 엔진에 넣는다.
//  · 퇴직금은 요율을 쓰지 않는다(R 은 월 기준시간 209시간 때문에만 넘긴다). 날짜만 기준 해에서 만들어, 해가 바뀌어도 '3년'.
const MONTHLY = 3_000_000;
const CASES = [
  { key: 'five', daysPerWeek: 5, dailyHours: 8 },
  { key: 'six', daysPerWeek: 6, dailyHours: 6.67 },   // 주 6일·주 40시간 — 엔진이 40 ÷ 6시간(6시간 40분)으로 본다(workWeek snapped)
];

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();   // m: 1~12
/** a 가 b 보다 몇 % 많은가(소수 첫째 자리, 반올림). 적으면 음수 */
const pct = (a, b) => Math.round((a / b - 1) * 1000) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
/** 6.666… → '6시간 40분', 8 → '8시간' */
const hm = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
/** '2025-10-01'~'2025-12-31' → '2025년 10~12월', 해를 넘기면 '2024년 12월~2025년 2월' */
const spanLabel = (from, to) => {
  const [y1, m1] = [+from.slice(0, 4), +from.slice(5, 7)], [y2, m2] = [+to.slice(0, 4), +to.slice(5, 7)];
  return y1 === y2 ? `${y1}년 ${m1}~${m2}월` : `${y1}년 ${m1}월~${y2}년 ${m2}월`;
};

export function build({ E, R, year }) {
  const startDate = `${year - 3}-01-01`, lastWorkDate = `${year - 1}-12-31`;
  const run = (c, o = {}) => E.severance({ startDate, lastWorkDate, monthlyWage: MONTHLY, ordinaryMonthly: MONTHLY,
    daysPerWeek: c.daysPerWeek, dailyHours: c.dailyHours, ...o }, R);

  const cases = {};
  for (const c of CASES) {
    const x = run(c);
    if (!x.eligible || !x.ordinary) throw new Error(`퇴직금 대상이 아니에요(${c.key})`);
    const o = x.ordinary;
    // 주휴시간을 하루치가 아니라 8시간으로 보는 다른 해석(계산기 결과 화면이 함께 알리는 금액 — engine holiday8).
    // 주 5일 × 8시간은 하루치가 곧 8시간이라 같다. 주 6일은 월 기준시간이 209시간이 되어 1일 통상임금 = 월 × (40/6) ÷ 209.
    const h8 = run(c, { holiday8: true });
    cases[c.key] = {
      days_per_week: x.daysPerWeek, weekly_hours: x.weeklyHours, day_hours: o.dayHours, day_hm: hm(o.dayHours),
      holiday_hm: hm(o.basis.holidayHours),
      month_hours: o.hours, official: o.official,                      // 월 기준시간(주 5일·8시간은 고시의 209시간)
      ratio_n: +o.basis.ratio.n, ratio_d: +o.basis.ratio.d,             // 1일 통상임금 = 월 통상임금 × n ÷ d
      month_days: r2(+o.basis.ratio.d / +o.basis.ratio.n),              // 한 달을 며칠로 나누는 셈인가(209 ÷ 8 = 26.13일, 365 ÷ 12 = 30.42일)
      avg_daily: x.avgDaily, ord_daily: o.daily,
      ord_over_avg_pct: pct(o.dailyCents, x.avgDailyCents),
      base_from: x.baseFrom,                                            // 'ordinary' | 'average' | 'same'
      amount: x.amount, amount_average: x.amountAverage, amount_ordinary: o.amount,
      diff: x.amount - x.amountAverage,
      diff_pct: pct(x.amount, x.amountAverage),
      h8_month_hours: h8.ordinary.hours, h8_ord_daily: h8.ordinary.daily, h8_base_from: h8.baseFrom, h8_amount: h8.amount,
      // 같은 값을 넣은 계산기 주소(# 뒤) — 공유 링크와 같은 칸 이름(_includes/calc/form-severance.html)
      share: `startDate=${startDate}&lastWorkDate=${lastWorkDate}&monthlyWage=${MONTHLY}&allFixed=1&daysPerWeek=${c.daysPerWeek}&dailyHours=${c.dailyHours}`,
    };
  }
  const five = run(CASES[0]);   // 두 경우가 같이 쓰는 날짜·기간·3개월 임금

  // 3개월 날수별(89~92일) — 지난해 12월 말일부터 거꾸로, 그 날수가 처음 나오는 3개월(다 든 달)
  const byDays = new Map();
  for (let back = 0; back < 60 && byDays.size < 4; back++) {
    const y = year - 1 - Math.floor(back / 12), m = 12 - (back % 12);
    const lw = `${y}-${pad(m)}-${pad(lastDay(y, m))}`;
    const r = CASES.map((c) => E.severance({ startDate: `${year - 8}-01-01`, lastWorkDate: lw, monthlyWage: MONTHLY, ordinaryMonthly: MONTHLY,
      daysPerWeek: c.daysPerWeek, dailyHours: c.dailyHours }, R));
    const d = r[0].periodDays;
    if (d < 89 || d > 92 || byDays.has(d)) continue;
    byDays.set(d, {
      days: d, month_days: r2(d / 3), span: spanLabel(r[0].periodStart, r[0].periodEnd), total3: r[0].total3, avg_daily: r[0].avgDaily,
      five_ord_daily: r[0].ordinary.daily, five_pct: pct(r[0].ordinary.dailyCents, r[0].avgDailyCents), five_from: r[0].baseFrom,
      six_ord_daily: r[1].ordinary.daily, six_pct: pct(r[1].ordinary.dailyCents, r[1].avgDailyCents), six_from: r[1].baseFrom,
    });
  }
  if (byDays.size !== 4) throw new Error(`3개월 날수 89~92일을 다 찾지 못했어요(${[...byDays.keys()]})`);
  const by_days = [...byDays.values()].sort((a, b) => a.days - b.days);
  const fivePcts = by_days.map((r) => r.five_pct), sixPcts = by_days.map((r) => r.six_pct);

  return {
    monthly: MONTHLY,
    start: five.start, last_work: five.lastWork, retire: five.retire, service_days: five.serviceDays,
    years: five.years, rest_days: five.restDays,
    period_start: five.periodStart, period_end: five.periodEnd, period_days: five.periodDays, total3: five.total3,
    period_month_days: r2(five.periodDays / 3),   // 평균임금은 한 달을 며칠로 나누는 셈인가(3개월 날수 ÷ 3)
    five: cases.five, six: cases.six,
    // 주 6일의 1일 통상임금이 주 5일보다 몇 % 적은가(12 ÷ 365 와 8 ÷ 209 — 날짜와 상관없다)
    six_below_five_pct: -pct(cases.six.ord_daily, cases.five.ord_daily),
    by_days,
    five_pct_min: Math.min(...fivePcts), five_pct_max: Math.max(...fivePcts),
    six_pct_min: Math.min(...sixPcts), six_pct_max: Math.max(...sixPcts),
    // 주 6일에서 평균임금이 더 많은 날수·통상임금이 더 많은 날수(글이 '91일 이하면 … 92일이면 …' 을 이것으로 쓴다)
    six_average_days: by_days.filter((r) => r.six_from === 'average').map((r) => r.days),
    six_ordinary_days: by_days.filter((r) => r.six_from === 'ordinary').map((r) => r.days),
    five_all_ordinary: by_days.every((r) => r.five_from === 'ordinary'),
  };
}
