// 해설 글 guide/annual-leave-pay.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 못 쓴 연차 15일의 연차수당은 얼마인가요? 주 3·4일 알바도 연차가 생기나요?
//  · 연차수당 — 연차·연차수당 계산기와 같은 엔진(annualLeave({ monthlyOrdinary }, R)). 주 5일 × 8시간이면
//    1일 통상임금 = 월 통상임금 × 8 ÷ 209(원 미만 버림, 209 = rates.json monthly_standard_hours), 연차수당 = 1일 통상임금 × 일수.
//    근속 1년(15일)과 입사 첫해 최대(11일) 두 가지. 최저임금 월급 줄은 기준 해(와 자료에 있으면 다음 해)의 최저임금 × 209.
//  · 단시간근로자 연차 — annualLeave({ daysPerWeek, dailyHours, hourly }). 근로기준법 시행령 별표 2:
//    통상 근로자의 연차일수 × 1주 소정근로시간 ÷ 40 × 8시간, 1시간 미만은 1시간. 1주 15시간 미만이면 연차가 없다(제18조 제3항).
//    근속 1년(15일)은 1주 소정근로시간 × 3 이라 '내 하루로 치면' 언제나 주 근무일수 × 3일 — 그렇지 않으면 빌드를 멈춘다.
//  · 입사 첫해 단시간근로자(달마다 1일분을 시간으로)는 1시간 미만 처리를 고용노동부 자료로 확인하지 못해(docs/CALCULATORS.md)
//    여기서 숫자를 내지 않는다 — 글은 '불확실' 이라고만 적는다.
//  · 기준 해 최저임금이 자료에 없으면(예: 2028년 1월에 rates.json 이 2027년까지) minimumWage 의 assumed·year 로 알리고,
//    다음 해 값이 자료에 없으면 mw_next 는 null — 글이 그 줄을 뺀다.

const AMOUNTS = [2_500_000, 3_000_000, 4_000_000, 5_000_000];
// 단시간근로자 표: [주 근무일수, 하루 소정근로시간]. 1주 시간 순. 주 3일 × 4시간은 15시간 미만(연차 없음), 주 5일 × 8시간은 통상 근로자
const SHAPES = [[3, 4], [3, 5], [2, 8], [5, 4], [3, 8], [4, 6], [5, 6], [4, 8], [6, 6], [5, 8]];

/** 원 단위 소수 둘째 자리까지 버린 값을 문자열로(뒤의 0 도 남긴다): 11483253 → '114832.53' — won 필터가 '114,832.53원' 으로 */
const cents = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;

// 다음 해 최저임금 고시 기한(rates.json pay_calendar min_wage_notice, 최저임금법 제8조: 8월 5일)이 지났는가.
// minimum-wage-net-pay.mjs·minimum-wage.md·/changes/(target_deadline_passed)와 같은 규칙 — 같은 빌드의 글들이 서로 다른 말을 하지 않게.
const noticePassed = (R, year, ym, today) => {
  const n = (R.pay_calendar || []).find((e) => e.key === 'min_wage_notice');
  if (!n) return false;
  const pad = (x) => String(x).padStart(2, '0');
  return (today || `${ym}-01`) > `${year}-${pad(n.month)}-${pad(n.day)}`;
};

export function build({ E, R, ym, year, today }) {
  const month = +ym.slice(5, 7);
  const H = R.monthly_standard_hours;                       // 209
  // 날짜: 근속 1년(입사 1년 되는 날), 입사 첫해 11개월 개근, 근속 3년
  const d1 = `${year - 1}-01-02`, d1y = `${year}-01-02`, d11 = `${year - 1}-12-02`, d3 = `${year - 3}-01-02`;

  // ── 주 5일 × 8시간: 월 통상임금 → 1일 통상임금 → 11일·15일 연차수당 ──
  const fullRow = (monthly) => {
    const one = E.annualLeave({ startDate: d1, asOfDate: d1y, monthlyOrdinary: monthly }, R);
    const first = E.annualLeave({ startDate: d1, asOfDate: d11, monthlyOrdinary: monthly }, R);
    if (one.kind !== 'annual' || one.base !== 15 || one.partTime) throw new Error(`근속 1년이 15일이 아니에요(${monthly}원)`);
    if (first.kind !== 'monthly' || first.base !== 11) throw new Error(`입사 첫해 11개월이 11일이 아니에요(${monthly}원)`);
    if (!one.ordinaryHours?.official || one.ordinaryHours.num !== H) throw new Error('주 5일 × 8시간의 월 기준시간이 209시간이 아니에요');
    if (one.dailyOrdinary !== first.dailyOrdinary || one.leavePay !== one.dailyOrdinary * 15 || first.leavePay !== first.dailyOrdinary * 11) {
      throw new Error(`연차수당이 1일 통상임금 × 일수가 아니에요(${monthly}원)`);
    }
    return { monthly, daily: one.dailyOrdinary, pay11: first.leavePay, pay15: one.leavePay };
  };
  const rows = AMOUNTS.map(fullRow);
  const row = (m) => rows.find((r) => r.monthly === m);

  // 최저임금 월급(주 40시간 = 시급 × 209)
  const mwRow = (y) => {
    const mw = E.minimumWage(R, y);
    const m = E.minimumWageMonthly({ year: y, weeklyHours: 40 }, R);
    if (m.minimumMonthly !== mw.hourly * H) throw new Error(`${y}년 최저임금 월급이 시급 × ${H}시간이 아니에요`);
    return { year: y, used_year: mw.year, assumed: mw.assumed, hourly: mw.hourly, ...fullRow(m.minimumMonthly) };
  };
  const mw = mwRow(year);
  const nxRaw = mwRow(year + 1);
  const mw_next = nxRaw.assumed ? null : nxRaw;

  // 손으로 따라 해 보는 예: 월 3,000,000원 × 8 ÷ 209 = 114,832.53…원 → 114,832원
  const ex = { ...row(3_000_000) };
  ex.daily_exact = cents(Math.floor(ex.monthly * 800 / H));
  ex.share = `startDate=${d1}&asOfDate=${d1y}&used=0&wageType=monthly&wage=${ex.monthly}&daysPerWeek=5&dailyHours=8`;

  // 정기상여금을 넣으면: 월 2,500,000원 + 연 6,000,000원 ÷ 12 = 3,000,000원
  const bonus = { base: 2_500_000, annual: 6_000_000 };
  bonus.per_month = bonus.annual / 12;
  bonus.total = bonus.base + bonus.per_month;
  const bBase = row(bonus.base), bTotal = row(bonus.total);
  if (!bBase || !bTotal) throw new Error('상여금 예의 월 통상임금이 표에 없어요');
  Object.assign(bonus, { pay15_base: bBase.pay15, pay15_total: bTotal.pay15, diff: bTotal.pay15 - bBase.pay15 });

  // 끝수를 다른 곳에서 버리면 표(1일 통상임금의 원 미만을 먼저 버림)와 얼마나 다른가 — 표의 모든 줄·15일과 11일 열에서 가장 큰 차이
  //  · 끝에서 한 번만 버리면(월 × 8 × 일수 ÷ 209): 표보다 많거나 같다(일수 − 1 원 이하)
  //  · 시간당 통상임금(월 ÷ 209)의 원 미만을 먼저 버리면(× 8 × 일수): 표보다 적거나 같다
  const tableRows = [mw, ...(mw_next ? [mw_next] : []), ...rows];
  const cells = tableRows.flatMap((r) => [[r, 15, r.pay15], [r, 11, r.pay11]]);
  const roundingGap = Math.max(...cells.map(([r, n, pay]) => Math.floor(r.monthly * 8 * n / H) - pay));
  if (roundingGap < 0 || roundingGap > 14) throw new Error(`끝수 차이가 이상해요(${roundingGap}원)`);
  const roundingGapHourly = Math.max(...cells.map(([r, n, pay]) => pay - Math.floor(r.monthly / H) * 8 * n));
  if (roundingGapHourly < 0 || roundingGapHourly > 8 * 15) throw new Error(`시급을 먼저 버린 끝수 차이가 이상해요(${roundingGapHourly}원)`);

  // ── 단시간근로자: 근무 형태별 연차 시간(근속 1년·3년)과 최저임금 시급이면 받는 연차수당 ──
  const hourly = mw.hourly;
  const pt = SHAPES.map(([days, daily]) => {
    const weekly = days * daily;
    const one = E.annualLeave({ startDate: d1, asOfDate: d1y, daysPerWeek: days, dailyHours: daily, hourly }, R);
    const three = E.annualLeave({ startDate: d3, asOfDate: d1y, daysPerWeek: days, dailyHours: daily, hourly }, R);
    const eligible = one.kind !== 'none';
    if (eligible !== (weekly >= 15)) throw new Error(`주 ${weekly}시간의 연차 여부가 제18조 제3항과 달라요`);
    if (eligible) {
      if (one.base !== 15 || three.base !== 16) throw new Error(`근속 1년·3년 일수가 15·16일이 아니에요(주 ${days}일 × ${daily}시간)`);
      // 별표 2: 일수 × 주 시간 ÷ 40 × 8, 1시간 미만은 1시간
      const law = (n) => Math.ceil(n * weekly * 8 / 40);
      if (weekly < 40 && (one.totalHours !== law(15) || three.totalHours !== law(16))) throw new Error(`연차 시간이 별표 2 식과 달라요(주 ${days}일 × ${daily}시간)`);
      if (one.totalHours !== weekly * 3 || one.current !== days * 3) throw new Error(`근속 1년 연차가 1주 시간 × 3 이 아니에요(주 ${days}일 × ${daily}시간)`);
      if (one.leavePay !== hourly * one.totalHours) throw new Error(`단시간근로자 연차수당이 시급 × 시간이 아니에요(주 ${days}일 × ${daily}시간)`);
    }
    return {
      days, daily, weekly, eligible, part: weekly < 40,
      hours15: one.totalHours, own_days: one.current, pay15: one.leavePay,
      hours16: three.totalHours,
      // 16일 × 주 시간 ÷ 40 × 8 을 올리기 전 값(소수 첫째 자리까지 딱 떨어진다: 16 × 주 시간 ÷ 5)
      exact16: Math.round(16 * weekly * 8 / 40 * 10) / 10,
      rounded16: eligible && 16 * weekly % 5 !== 0,
      share: `startDate=${d1}&asOfDate=${d1y}&used=0&wageType=hourly&wage=${hourly}&daysPerWeek=${days}&dailyHours=${daily}`,
    };
  });
  const shape = (d, h) => pt.find((r) => r.days === d && r.daily === h);
  const p38 = shape(3, 8), p46 = shape(4, 6), p34 = shape(3, 4);
  if (p38.hours15 !== p46.hours15) throw new Error('주 3일 × 8시간과 주 4일 × 6시간의 연차 시간이 달라요');

  return {
    year, month, ym, std_hours: H,
    mw, mw_next, next_year: year + 1,
    // 다음 해 최저임금은 해마다 8월 5일까지 고시된다(최저임금법 제8조). 그 기한이 지났는데 자료에 없으면 '아직 정해지지 않음' 이라고 단정하지 않는다
    next_maybe_decided: !mw_next && noticePassed(R, year, ym, today),
    rows, ex, bonus, rounding_gap: roundingGap, rounding_gap_hourly: roundingGapHourly,
    pt, pt_hourly: hourly, pt_hourly_year: mw.used_year,
    p38, p46, p34,
  };
}
