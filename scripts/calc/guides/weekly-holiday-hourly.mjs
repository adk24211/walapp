// 해설 글 guide/weekly-holiday-hourly.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 주휴수당을 포함하면 시급이 얼마인가요?
//  · 주휴시간 = 1주 소정근로시간 ÷ 40 × 8(주 15~40시간) — 일한 시간의 5분의 1이라 주휴 포함 시급은 시급 × 1.2.
//    엔진 weeklyHolidayPay 로 주 15~40시간의 (일한 시간 임금 + 주휴수당) ÷ 일한 시간을 모두 계산해 한 값인지 확인한다.
//  · 한 달 최소 금액은 최저임금 계산기와 같은 엔진(minimumWageMonthly·monthlyStandardHours):
//    (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12 시간 × 시급, 원 미만 올림. 주 40시간만 고시의 209시간.
//  · 다음 해 최저임금이 자료에 없으면(minimumWage 의 assumed) next 는 null — 글이 그 열·문장을 뺀다.
//    올해 값도 자료에 없으면(예: 2028년 1월에 rates.json 이 아직 2027년까지만 있을 때) assumed 와 used_year 로 알린다.
const HOURS = [12, 14, 15, 16, 20, 25, 30, 40];
// 표의 근무 예(통상 근로자가 주 5일 × 8시간인 사업장). 같은 1주 시간이면 며칠에 나눠 일해도 결과가 같다
const SHAPES = {
  12: ['주 3일 × 4시간'], 14: ['주 2일 × 7시간'], 15: ['주 3일 × 5시간'], 16: ['주 2일 × 8시간'],
  20: ['주 4일 × 5시간', '주 5일 × 4시간'], 25: ['주 5일 × 5시간'], 30: ['주 5일 × 6시간'], 40: ['주 5일 × 8시간'],
};

/** 주휴 포함 시급 = (시급 × 1주 시간 + 1주 주휴수당) ÷ 1주 시간. 주 15~40시간(정수 시간)에서 모두 같은지 엔진으로 확인한다 */
function withHoliday(E, hourly) {
  const per = [];
  for (let h = 15; h <= 40; h++) {
    const w = E.weeklyHolidayPay({ hourly, weeklyHours: h });
    per.push({ h, num: hourly * h + w.weekly, den: h });
  }
  const at40 = per[per.length - 1];
  const exact = per.every((p) => p.num % p.den === 0);
  const value = Math.floor(at40.num / at40.den);
  if (exact && per.some((p) => p.num / p.den !== value)) throw new Error(`주휴 포함 시급이 주 시간마다 달라요(시급 ${hourly}원)`);
  return { value, exact };
}

function yearBlock(E, R, y) {
  const mw = E.minimumWage(R, y);
  const wh = withHoliday(E, mw.hourly);
  return {
    year: y, used_year: mw.year, assumed: mw.assumed, hourly: mw.hourly,
    with_holiday: wh.value, with_holiday_exact: wh.exact,
    per_hour_holiday: wh.value - mw.hourly,        // 일한 1시간마다 붙는 주휴수당(시급 × 0.2)
    // '시급(주휴수당 포함)' 계약이 최저임금을 지키는 가장 적은 시급 = 시급 × 1.2 를 원 단위로 올린 값.
    // 1.2배가 원 단위로 떨어지지 않으면(with_holiday 는 버린 값) 버린 값보다 1원 많아야 1.2로 나눠도 최저임금 이상이다
    contract_min: wh.exact ? wh.value : wh.value + 1,
  };
}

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
  const cur = yearBlock(E, R, year);
  const nxtRaw = yearBlock(E, R, year + 1);
  const next = nxtRaw.assumed ? null : nxtRaw;

  const monthly = (y, h) => E.minimumWageMonthly({ year: y, weeklyHours: h }, R);
  const rows = HOURS.map((h) => {
    const m = monthly(year, h);
    const sh = E.monthlyStandardHours(h, R);
    if (sh.hours !== m.hours || sh.official !== m.official) throw new Error(`월 환산 시간이 엔진 두 함수에서 달라요(주 ${h}시간)`);
    const w = E.weeklyHolidayPay({ hourly: cur.hourly, weeklyHours: h });
    return {
      hours: h, shape: SHAPES[h], eligible: w.eligible,
      holiday: m.holiday,                 // 주휴시간
      paid: h + m.holiday,                // 1주에 임금을 받는 시간(일한 시간 + 주휴시간)
      month_hours: m.hours,               // 월 환산 시간(소수 둘째 자리, 주 40시간은 209)
      official: m.official,
      monthly: m.minimumMonthly,
      next_monthly: next ? monthly(year + 1, h).minimumMonthly : null,
    };
  });
  const row = (h) => rows.find((r) => r.hours === h);

  // 계단: 주 14시간 → 15시간. 1시간 더 일하기로 하면 1주에 받는 시간은 14시간 → 18시간
  const r14 = row(14), r15 = row(15);
  const jump = {
    from: 14, to: 15, paid_from: r14.paid, paid_to: r15.paid,
    monthly: r15.monthly - r14.monthly,
    next_monthly: next ? r15.next_monthly - r14.next_monthly : null,
  };

  // 주 20시간 한 주의 예: 일한 시간 임금 + 주휴수당 = 주휴 포함 시급 × 20
  const w20 = E.weeklyHolidayPay({ hourly: cur.hourly, weeklyHours: 20 });
  const r20 = row(20);
  const ex20 = {
    hours: 20, holiday: w20.hours, work_pay: cur.hourly * 20, holiday_pay: w20.weekly,
    total: cur.hourly * 20 + w20.weekly, monthly: r20.monthly, month_hours: r20.month_hours,
  };
  // 시급제는 달마다 주휴가 붙는 주의 수가 다르다 — 4주분·5주분(한 달 최소 금액은 그 사이, 1년 평균 365 ÷ 7 ÷ 12주)
  ex20.weeks4 = ex20.total * 4;
  ex20.weeks5 = ex20.total * 5;
  if (!(ex20.weeks4 < ex20.monthly && ex20.monthly < ex20.weeks5)) throw new Error('주 20시간 한 달 최소 금액이 4주분과 5주분 사이가 아니에요');
  if (cur.with_holiday_exact && ex20.total !== cur.with_holiday * 20) throw new Error('주 20시간 주급이 주휴 포함 시급 × 20과 달라요');

  // 주 40시간: 고시의 209시간과 법 계산식(208.57시간)의 차이 — 글은 '209시간이라 식보다 조금 많아요' 만 말하고 계산기 본문으로 잇는다
  const m40 = monthly(year, 40);

  return {
    year, month, ym,
    cur, next, next_year: year + 1,
    // 다음 해 최저임금은 해마다 8월 5일까지 고시된다(최저임금법 제8조). 그 기한이 지났는데 자료에 없으면 '아직 정해지지 않음' 이라고 단정하지 않는다
    next_maybe_decided: !next && noticePassed(R, year, ym, today),
    rows, jump, ex20,
    m40: { monthly: m40.minimumMonthly, law_monthly: m40.lawMinimumMonthly, hours: m40.hours, law_hours: m40.lawHours },
  };
}
