// 해설 글 guide/hourly-from-salary.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 연봉 30,000,000원은 시급으로 얼마인가요? 최저임금 위반인지 보는 법.
//  · 월급 = 연봉 ÷ 12(퇴직금 포함 연봉이면 ÷ 13), 원 미만 버림 — 실수령액 계산기와 같은 엔진(netPay 의 gross).
//  · 시간당 금액과 최저임금 이상·미만 판정은 최저임금 계산기와 같은 엔진(minimumWageMonthly({ monthlyPay })):
//    주 40시간은 고시의 209시간, 시간당 금액은 원 미만 버림, 판정은 월급 ≥ 시급 × 209시간.
//  · 최저임금과 같아지는 연봉 = 주 40시간 최소 월급 × 12(퇴직금 포함이면 × 13). 원 미만을 버리는 월급이라 그 연봉부터 '이상' 이다.
//  · 연봉 30,000,000원이 짜인 모양에 따라 최저임금과 견주는 월 금액이 달라지는 예(최저임금법 제6조 제4항, minimum-wage.md #check):
//    퇴직금 포함(÷ 13), 명절 상여금(한 달을 넘는 기간마다 주는 상여금 — 빼요), 고정 연장수당(연장근로 수당 — 빼요).
// 다음 해 최저임금이 자료에 없으면(minimumWage 의 assumed) next 는 null — 글이 그 열·문장을 뺀다.
// 올해 최저임금도 자료에 없으면(예: 2028년 1월에 rates.json 이 2027년까지만 있을 때) cur.assumed 와 cur.used_year 로 알린다.
const ANNUALS = [24_000_000, 25_000_000, 26_000_000, 27_000_000, 28_000_000, 30_000_000, 33_000_000, 36_000_000];
const EX = 30_000_000;              // 글의 질문(연봉 30,000,000원)
const BONUS = 2_000_000;            // 예: 연봉 안의 명절 상여금(설·추석 1,000,000원씩)
const BONUS_TIMES = 2;
const OT = 300_000;                 // 예: 월급 안의 고정 연장수당
const OT_RATE_NUM = 3, OT_RATE_DEN = 2;   // 연장근로 가산 50% → 통상시급 × 1.5(근로기준법 제56조)

// 다음 해 최저임금 고시 기한(rates.json pay_calendar min_wage_notice, 최저임금법 제8조: 8월 5일)이 지났는가.
// minimum-wage-net-pay.mjs·minimum-wage.md·/changes/(target_deadline_passed)와 같은 규칙 — 같은 빌드의 글들이 서로 다른 말을 하지 않게.
const noticePassed = (R, year, ym, today) => {
  const n = (R.pay_calendar || []).find((e) => e.key === 'min_wage_notice');
  if (!n) return false;
  const pad = (x) => String(x).padStart(2, '0');
  return (today || `${ym}-01`) > `${year}-${pad(n.month)}-${pad(n.day)}`;
};

export function build({ E, R, tables, ym, year, today }) {
  const month = +ym.slice(5, 7);
  const W = 40;

  // 연봉 → 월급: 실수령액 계산기와 같은 규칙(연봉 ÷ 12, 퇴직금 포함이면 ÷ 13, 원 미만 버림)
  const monthlyOf = (annual, severanceIncluded = false) => {
    const g = E.netPay({ annual, severanceIncluded, ym }, R, tables).gross;
    if (g !== Math.floor(annual / (severanceIncluded ? 13 : 12))) throw new Error(`연봉 ${annual}원의 월급이 연봉 ÷ ${severanceIncluded ? 13 : 12}(원 미만 버림)과 달라요`);
    return g;
  };

  const yearInfo = (y) => {
    const m = E.minimumWageMonthly({ year: y, weeklyHours: W }, R);
    if (!m.official) throw new Error('주 40시간 월 환산 시간이 고시 기준이 아니에요');
    return {
      year: y, used_year: E.minimumWage(R, y).year, assumed: m.assumed, hourly: m.hourly,
      hours: m.hours, law_hours: m.lawHours, monthly: m.minimumMonthly,
      annual12: m.minimumMonthly * 12, annual13: m.minimumMonthly * 13,
    };
  };
  const cur = yearInfo(year);
  const nxRaw = yearInfo(year + 1);
  const next = nxRaw.assumed ? null : nxRaw;
  const years = next ? [cur, next] : [cur];

  // 한 해의 판정 — 최저임금 계산기에 이 월급을 넣은 결과와 같다
  const judge = (y, monthlyPay) => {
    const m = E.minimumWageMonthly({ year: y, weeklyHours: W, monthlyPay }, R);
    return { ok: m.ok, shortfall: m.shortfall, surplus: m.ok ? monthlyPay - m.minimumMonthly : 0, per_hour: m.perHour,
             hash: `year=${y}&weeklyHours=${W}&monthlyPay=${monthlyPay}` };
  };
  const counted = (monthlyPay) => {
    const jc = judge(year, monthlyPay);
    const jn = next ? judge(next.year, monthlyPay) : null;
    if (jn && jn.per_hour !== jc.per_hour) throw new Error('해마다 시간당 금액이 달라요(월 환산 시간이 다름)');
    return { monthly: monthlyPay, per_hour: jc.per_hour, cur: jc, next: jn };
  };

  // 최저임금과 같아지는 연봉: 그 연봉은 '이상', 1원 적으면 '미만' 인지 엔진으로 확인한다(÷ 12 와 ÷ 13)
  for (const b of years) {
    for (const [annual, sev] of [[b.annual12, false], [b.annual13, true]]) {
      if (!judge(b.year, monthlyOf(annual, sev)).ok || judge(b.year, monthlyOf(annual - 1, sev)).ok) {
        throw new Error(`${b.year}년 최저임금과 같아지는 연봉(${annual}원, ÷ ${sev ? 13 : 12})이 경계가 아니에요`);
      }
    }
    b.per_hour_at_break = judge(b.year, b.monthly).per_hour;   // = 시급
  }

  // 표: 연봉 24,000,000원~36,000,000원(÷ 12)
  const rows = ANNUALS.map((annual) => ({ annual, ...counted(monthlyOf(annual)), salary_hash: `basis=year&amount=${annual}` }));
  // 올해는 이상인데 다음 해는 미만인 줄(최저임금이 오르면서 판정이 바뀌는 연봉)
  const flip = next ? rows.filter((r) => r.cur.ok && !r.next.ok).map((r) => r.annual) : [];
  const firstOk = (k) => (rows.find((r) => r[k] && r[k].ok) || {}).annual ?? null;

  // 연봉 30,000,000원이 짜인 모양에 따라
  const ex = rows.find((r) => r.annual === EX);
  const sev = { annual: EX, ...counted(monthlyOf(EX, true)), salary_hash: `basis=year&amount=${EX}&severanceIncluded=1` };
  const bonus = { annual: EX, bonus: BONUS, bonus_each: BONUS / BONUS_TIMES, bonus_times: BONUS_TIMES, ...counted(monthlyOf(EX - BONUS)) };
  // 고정 연장수당: 월급(연봉 ÷ 12) = 기본급 + 고정 연장수당. 최저임금과 견주는 것은 기본급.
  // 몇 시간분인가 = 수당 ÷ (기본급 ÷ 월 기준시간 × 1.5) — 통상임금 월 기준시간도 주 40시간이면 209시간(monthlyStandardHours)
  const base = ex.monthly - OT;
  const sh = E.monthlyStandardHours(W, R);
  const otNum = OT * sh.num * OT_RATE_DEN, otDen = base * sh.den * OT_RATE_NUM;
  const ot = { annual: EX, gross: ex.monthly, ot: OT, base, std_hours: sh.hours, ...counted(base),
    ot_hours: otNum % otDen === 0 ? otNum / otDen : Math.round(otNum / otDen * 10) / 10, ot_hours_exact: otNum % otDen === 0 };
  const cases = [
    { key: 'plain', ...ex },
    { key: 'sev', ...sev },
    { key: 'bonus', ...bonus },
    { key: 'ot', ...ot },
  ];

  return {
    year, month, ym, weekly_hours: W,
    cur, next, next_year: year + 1,
    // 다음 해 최저임금은 해마다 8월 5일까지 고시된다(최저임금법 제8조). 그 기한이 지났는데 자료에 없으면 '아직 정해지지 않음' 이라고 단정하지 않는다
    next_maybe_decided: !next && noticePassed(R, year, ym, today),
    rows, flip, first_ok_cur: firstOk('cur'), first_ok_next: next ? firstOk('next') : null,
    ex, sev, bonus, ot, cases,
  };
}
