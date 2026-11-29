// 월앱 계산 엔진 — 브라우저와 Node(테스트·예시 생성)가 같은 파일을 쓴다.
//
// 원칙
//  · 요율과 기준 금액은 전부 인자로 받는다(R = _data/rates.json). 이 파일에는 숫자를
//    박아 두지 않는다 — 법령이 정한 계산 '방법'만 있다. 그래야 해마다 값이 바뀌어도
//    이 파일은 그대로고, 화면의 표·예시 문장과 계산 결과가 같은 값을 본다.
//  · 돈은 정수(원)로만 다룬다. 요율은 ppm(백만분율, 1% = 10,000)이라
//    amount × ppm / 1,000,000 을 정수 나눗셈으로 버린다. 0.009 같은 소수를 곱하면
//    28,199.997 처럼 떨어져 10원 단위 버림이 한 칸 어긋날 수 있다.
//  · 날짜는 'YYYY-MM-DD' 문자열을 UTC 자정으로만 다룬다(시간대 영향 없음).

export const floor10 = (won) => Math.floor(won / 10) * 10;
export const mulPpm = (amount, ppm) => Math.floor((amount * ppm) / 1_000_000);
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

export class InputError extends Error {
  constructor(message, field) { super(message); this.name = 'InputError'; this.field = field; }
}

/** 받침에 맞는 조사: josa('나이', '은', '는') → '나이는' */
export function josa(word, withJong, withoutJong) {
  const c = String(word).trim().slice(-1).charCodeAt(0);
  const hasJong = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : /[0-9]$/.test(word) ? /[013678]$/.test(word) : false;
  return word + (hasJong ? withJong : withoutJong);
}

function needWon(v, name, field, { max = 10_000_000_000 } = {}) {
  if (!Number.isFinite(v) || !Number.isInteger(v) || v < 0) throw new InputError(`${josa(name, '을', '를')} 0 이상의 숫자로 넣어 주세요.`, field);
  if (v > max) throw new InputError(`${josa(name, '이', '가')} 너무 커요.`, field);
  return v;
}
function needInt(v, name, field, lo, hi) {
  if (!Number.isInteger(v) || v < lo || v > hi) throw new InputError(`${josa(name, '은', '는')} ${lo}~${hi} 사이로 넣어 주세요.`, field);
  return v;
}

// ── 날짜 ────────────────────────────────────────────────────────────────
const DAY = 86_400_000;
export function parseDate(s, name = '날짜', field) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) throw new InputError(`${josa(name, '을', '를')} 2026-01-31처럼 넣어 주세요.`, field);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1) throw new InputError(`${name}: 없는 날짜예요.`, field);
  return t;
}
export const fmtDate = (t) => new Date(t).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((b - a) / DAY);
export const addDays = (t, n) => t + n * DAY;
/** n개월 전 같은 날(그 달에 그 날이 없으면 말일). 평균임금 '이전 3개월' 계산용 */
export function addMonths(t, n) {
  const d = new Date(t);
  const y = d.getUTCFullYear(), mo = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return Date.UTC(y, mo, Math.min(day, last));
}
/** 한국 시간 기준 오늘 'YYYY-MM-DD' */
export function todayKST(now = Date.now()) {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
}
export const ymOf = (dateStr) => String(dateStr).slice(0, 7);

// ── 기간별 값 고르기 ─────────────────────────────────────────────────────
/** from <= ym 인 마지막 항목. 없으면 null */
export function pick(periods, ym) {
  let found = null;
  for (const p of periods) if (p.from <= ym) found = p;
  return found;
}
function need(periods, ym, what) {
  const p = pick(periods, ym);
  if (!p) throw new InputError(`${ym}의 ${what} 자료가 없어요(${periods[0]?.from}부터 계산할 수 있어요).`);
  return p;
}
export function minimumWage(R, year) {
  const list = R.minimum_wage;
  const exact = list.find((m) => m.year === year);
  if (exact) return { ...exact, assumed: false };
  // 아직 결정 전인 해 — 가장 최근 값을 쓰고 그렇다고 알린다
  const last = [...list].sort((a, b) => a.year - b.year).filter((m) => m.year <= year).pop() || list[0];
  return { ...last, assumed: true };
}
/** 요율 자료가 이 달을 덮는가. supported_until 이 지나면 '오래된 요율' 로 표시한다 */
export const isStale = (R, ym) => ym > R.supported_until;

// ── 4대보험 ──────────────────────────────────────────────────────────────
// 4대사회보험 정보연계센터 모의계산과 같은 규칙:
//  · 국민연금: 기준소득월액 = 월 소득의 천원 미만 버림 → 하한·상한 → × 요율의 절반 → 10원 미만 버림
//  · 건강보험: 보수월액(하한·상한 적용) × 요율 = 전체 보험료(10원 미만 버림) → 절반씩, 10원 미만 버림.
//    절반의 요율을 바로 곱하면 상한 구간에서 10원이 어긋난다(모의계산 127,725,730원 → 4,591,730원).
//  · 장기요양: 건강보험료 × (장기요양보험료율 ÷ 건강보험료율) → 10원 미만 버림
//  · 고용보험: 근로자 0.9%. 사업주는 0.9% 와 고용안정·직업능력개발 요율을 따로 버림해 더한다
//  · 산재보험은 업종별 요율이고 사업주만 내므로 계산하지 않는다
export function insurance({ monthlyPay, ym, companySize = 'under150' }, R) {
  const pay = needWon(monthlyPay, '월 보수', 'pay');
  const rate = need(R.pension_rate, ym, '국민연금 요율');
  const band = need(R.pension_band, ym, '국민연금 기준소득월액');
  const h = need(R.health, ym, '건강보험 요율');
  const e = need(R.employment, ym, '고용보험 요율');
  const size = R.employer_stability_ppm[companySize];
  if (!size) throw new InputError('사업장 규모를 골라 주세요.', 'companySize');

  const pensionBase = clamp(Math.floor(pay / 1000) * 1000, band.floor, band.ceiling);
  const pension = floor10(mulPpm(pensionBase, rate.total_ppm / 2));
  const healthBase = clamp(pay, h.base_floor, h.base_ceiling);
  const health = floor10(Math.floor(floor10(mulPpm(healthBase, h.rate_ppm)) / 2));
  const ltc = floor10(Math.floor((health * h.ltc_ppm) / h.rate_ppm));
  const employment = floor10(mulPpm(pay, e.employee_ppm));
  const stability = floor10(mulPpm(pay, size.ppm));

  const employee = pension + health + ltc + employment;
  const employer = pension + health + ltc + employment + stability;
  return {
    ym,
    pay,
    pension: { base: pensionBase, floor: band.floor, ceiling: band.ceiling, total_ppm: rate.total_ppm, employee: pension, employer: pension,
               clamped: pensionBase !== Math.floor(pay / 1000) * 1000 },
    health: { base: healthBase, rate_ppm: h.rate_ppm, employee: health, employer: health, clamped: healthBase !== pay },
    ltc: { ltc_ppm: h.ltc_ppm, rate_ppm: h.rate_ppm, employee: ltc, employer: ltc },
    employment: { employee_ppm: e.employee_ppm, stability_ppm: size.ppm, sizeLabel: size.label, employee: employment, employer: employment + stability },
    totalEmployee: employee,
    totalEmployer: employer,
    provisional: Boolean(rate.provisional || band.provisional || h.provisional || e.provisional),
    stale: isStale(R, ym),
  };
}

// ── 근로소득 간이세액 ────────────────────────────────────────────────────
function byFamily(amounts, family) {
  // amounts[0] = 가족 1명 … amounts[10] = 11명. 11명 초과는 별표 2 비고 4.
  if (family <= 11) return amounts[family - 1];
  const t10 = amounts[9], t11 = amounts[10];
  return Math.max(0, t11 - (t10 - t11) * (family - 11));
}
export function taxTableAmount(pay, family, T) {
  if (pay < T.rows[0][0] * 1000) return { amount: 0, bracket: null };
  if (pay < 10_000_000) {
    const k = Math.floor(pay / 1000);
    let lo = 0, hi = T.rows.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (T.rows[mid][0] <= k) lo = mid; else hi = mid - 1; }
    const row = T.rows[lo];
    return { amount: byFamily(row.slice(2), family), bracket: [row[0] * 1000, row[1] * 1000] };
  }
  const base = byFamily(T.at_10000, family);
  if (pay === 10_000_000) return { amount: base, bracket: [10_000_000, 10_000_000] };
  const f = T.above_10m.find((b) => b.upto === null || pay <= b.upto);
  return { amount: floor10(base + f.base + mulPpm(pay - f.over, f.rate_ppm)), bracket: [f.over, f.upto], formula: f };
}
export function childCredit(children, ym, R) {
  if (!children) return 0;
  const c = need(R.income_tax.child_credit, ym, '자녀 세액공제');
  return children === 1 ? c.one : c.two + c.per_extra * (children - 2);
}
export function incomeTax({ taxablePay, family = 1, children = 0, ratio = 100, ym }, R, tables) {
  const pay = needWon(taxablePay, '과세 대상 급여', 'pay');
  needInt(family, '공제대상 가족 수', 'family', 1, 30);
  needInt(children, '8~20세 자녀 수', 'children', 0, Math.max(0, family - 1));
  if (![80, 100, 120].includes(ratio)) throw new InputError('원천징수 비율은 80·100·120% 중 하나예요.', 'ratio');
  const meta = need(R.income_tax.tables, ym, '근로소득 간이세액표');
  const T = tables[meta.data];
  if (!T) throw new InputError(`간이세액표(${meta.data})를 불러오지 못했어요.`);
  const { amount, bracket, formula } = taxTableAmount(pay, family, T);
  const credit = childCredit(children, ym, R);
  const afterCredit = Math.max(0, amount - credit);
  const tax = floor10(Math.floor((afterCredit * ratio) / 100));
  const local = floor10(Math.floor((tax * R.income_tax.local_tax_ratio_pct) / 100));
  return { tableAmount: amount, bracket, formula, childCredit: credit, ratio, incomeTax: tax, localTax: local, table: meta };
}

// ── 연봉·월급 실수령액 ──────────────────────────────────────────────────
export function netPay({ annual, monthly, nonTaxable = 0, family = 1, children = 0, ratio = 100, ym, companySize = 'under150' }, R, tables) {
  let gross;
  if (annual != null) gross = Math.floor(needWon(annual, '연봉', 'amount') / 12);
  else gross = needWon(monthly, '월급', 'amount');
  const nt = needWon(nonTaxable, '비과세액', 'nonTaxable');
  const taxable = Math.max(0, gross - nt);
  const ins = insurance({ monthlyPay: taxable, ym, companySize }, R);
  const tax = incomeTax({ taxablePay: taxable, family, children, ratio, ym }, R, tables);
  const deductions = ins.totalEmployee + tax.incomeTax + tax.localTax;
  const net = gross - deductions;
  return {
    ym, gross, nonTaxable: Math.min(nt, gross), taxable, ins, tax,
    deductions, net, annualNet: net * 12,
    provisional: ins.provisional, stale: ins.stale,
  };
}

// ── 주휴수당 ─────────────────────────────────────────────────────────────
// 근로기준법 제55조·시행령 제30조: 1주 소정근로시간 15시간 이상이고 그 주를 개근하면
// 유급휴일 1일. 시간은 (1주 소정근로시간 ÷ 40) × 8, 40시간 이상이면 8시간.
export const WEEKS_PER_MONTH = 365 / 7 / 12; // 4.345…
export function weeklyHolidayPay({ hourly, weeklyHours }) {
  needWon(hourly, '시급', 'hourly', { max: 10_000_000 });
  if (!Number.isFinite(weeklyHours) || weeklyHours <= 0 || weeklyHours > 52) throw new InputError('1주 소정근로시간은 0~52시간 사이로 넣어 주세요.', 'weeklyHours');
  const eligible = weeklyHours >= 15;
  const hours = eligible ? Math.min(weeklyHours, 40) / 40 * 8 : 0;
  const weekly = Math.floor(hours * hourly);
  return { eligible, hours, weekly, monthly: Math.floor(weekly * WEEKS_PER_MONTH), weeklyHours, hourly };
}

// ── 최저임금 월급 ────────────────────────────────────────────────────────
/** 월 환산 기준시간 = (1주 소정근로시간 + 주휴시간) × 365/7/12, 반올림. 주 40시간이면 209시간 */
export function monthlyHours(weeklyHours) {
  const holiday = weeklyHours >= 15 ? Math.min(weeklyHours, 40) / 40 * 8 : 0;
  return { holiday, hours: Math.round((weeklyHours + holiday) * WEEKS_PER_MONTH) };
}
export function minimumWageMonthly({ year, weeklyHours = 40, monthlyPay = null }, R) {
  if (!Number.isFinite(weeklyHours) || weeklyHours <= 0 || weeklyHours > 52) throw new InputError('1주 소정근로시간은 0~52시간 사이로 넣어 주세요.', 'weeklyHours');
  const mw = minimumWage(R, year);
  const { holiday, hours } = monthlyHours(weeklyHours);
  const minimumMonthly = mw.hourly * hours;
  const out = { year, hourly: mw.hourly, assumed: mw.assumed, basis: mw.basis, weeklyHours, holiday, hours, minimumMonthly };
  if (monthlyPay != null) {
    needWon(monthlyPay, '월급', 'monthlyPay');
    const perHour = monthlyPay / hours;
    out.monthlyPay = monthlyPay;
    out.perHour = Math.floor(perHour);
    out.shortfall = Math.max(0, minimumMonthly - monthlyPay);
    out.ok = monthlyPay >= minimumMonthly;
  }
  return out;
}

// ── 퇴직금 ───────────────────────────────────────────────────────────────
// 근로자퇴직급여 보장법 제8조: 계속근로기간 1년에 대해 30일분 이상의 평균임금.
// 평균임금(근로기준법 제2조) = 산정 사유 발생일(퇴직일) 이전 3개월 임금 총액 ÷ 그 기간의 총일수.
// 연간 상여금·연차수당은 3/12 만큼 더한다(고용노동부 퇴직금 계산 방식).
// 퇴직일 = 마지막 근무일의 다음날.
export function severance({ startDate, lastWorkDate, monthlyWage, bonusAnnual = 0, leavePayAnnual = 0, wages3m = null }) {
  const start = parseDate(startDate, '입사일', 'startDate');
  const last = parseDate(lastWorkDate, '마지막 근무일', 'lastWorkDate');
  if (last < start) throw new InputError('마지막 근무일이 입사일보다 앞서요.', 'lastWorkDate');
  const retire = addDays(last, 1);
  const serviceDays = daysBetween(start, retire);
  const periodStart = addMonths(retire, -3);
  const periodDays = daysBetween(periodStart, retire);
  const w3 = wages3m != null ? needWon(wages3m, '3개월 임금 총액', 'wages3m') : needWon(monthlyWage, '월 임금', 'monthlyWage') * 3;
  const bonus3 = Math.floor(needWon(bonusAnnual, '연간 상여금', 'bonusAnnual') * 3 / 12);
  const leave3 = Math.floor(needWon(leavePayAnnual, '연차수당', 'leavePayAnnual') * 3 / 12);
  const total3 = w3 + bonus3 + leave3;
  const avgDaily = total3 / periodDays; // 소수 그대로(고용노동부 계산기는 소수 둘째 자리까지 보여 준다)
  // '1년 이상' 은 날수(365)가 아니라 달력으로 본다 — 윤년이 낀 해는 366일이 1년이다.
  const eligible = retire >= addMonths(start, 12);
  const amount = eligible ? Math.floor(avgDaily * 30 * serviceDays / 365) : 0;
  return {
    start: fmtDate(start), lastWork: fmtDate(last), retire: fmtDate(retire), serviceDays,
    periodStart: fmtDate(periodStart), periodEnd: fmtDate(addDays(retire, -1)), periodDays,
    wages3m: w3, bonus3, leave3, total3, avgDaily, eligible, amount,
    years: Math.floor(serviceDays / 365), restDays: serviceDays % 365,
  };
}

// ── 연차 ─────────────────────────────────────────────────────────────────
// 근로기준법 제60조(입사일 기준):
//  · 1년 미만이거나 1년간 80% 미만 출근: 1개월 개근 시 1일(최대 11일)
//  · 1년간 80% 이상 출근: 15일
//  · 3년 이상 계속근로: 최초 1년을 초과하는 계속근로 2년마다 1일 가산, 최대 25일
export function leaveDaysForYear(n) {
  // n = 근속 n년차를 마치고 받는 연차(n ≥ 1). 1년 → 15, 3년 → 16, 5년 → 17 …
  return Math.min(25, 15 + Math.floor((n - 1) / 2));
}
export function annualLeave({ startDate, asOfDate, used = 0, dailyHours = 8, hourly = null, monthlyOrdinary = null, weeklyHours = 40 }) {
  const start = parseDate(startDate, '입사일', 'startDate');
  const asOf = parseDate(asOfDate, '기준일', 'asOfDate');
  if (asOf < start) throw new InputError('기준일이 입사일보다 앞서요.', 'asOfDate');
  // 완성한 개월 수·연수
  const s = new Date(start), a = new Date(asOf);
  let months = (a.getUTCFullYear() - s.getUTCFullYear()) * 12 + (a.getUTCMonth() - s.getUTCMonth());
  if (a.getUTCDate() < s.getUTCDate()) months -= 1;
  const years = Math.floor(months / 12);
  let current, kind;
  if (years < 1) { current = Math.min(11, months); kind = 'monthly'; }
  else { current = leaveDaysForYear(years); kind = 'annual'; }
  const schedule = [];
  schedule.push({ label: '입사 1년 차(매달 1일)', days: 11 });
  for (let n = 1; n <= 21; n++) {
    const d = leaveDaysForYear(n);
    if (n <= 10 || d === 25 && schedule[schedule.length - 1].days !== 25) schedule.push({ label: `${n + 1}년 차`, afterYears: n, days: d });
    if (d === 25) break;
  }
  needInt(used, '쓴 연차', 'used', 0, 25);
  const unused = Math.max(0, current - used);
  let dailyOrdinary = null, hourlyUsed = null;
  if (hourly != null) { hourlyUsed = needWon(hourly, '시급', 'hourly'); }
  else if (monthlyOrdinary != null) {
    const { hours } = monthlyHours(weeklyHours);
    hourlyUsed = needWon(monthlyOrdinary, '월 통상임금', 'monthlyOrdinary') / hours;
  }
  if (hourlyUsed != null) dailyOrdinary = Math.floor(hourlyUsed * dailyHours);
  return {
    start: fmtDate(start), asOf: fmtDate(asOf), months, years, kind, current, used, unused,
    dailyHours, hourly: hourlyUsed, dailyOrdinary,
    leavePay: dailyOrdinary != null ? dailyOrdinary * unused : null,
    schedule,
  };
}

// ── 실업급여(구직급여) ───────────────────────────────────────────────────
// 고용보험법 제45~46조·제50조, [별표 1]
//  · 구직급여일액 = 평균임금(이직일 이전 3개월 임금 ÷ 그 기간 총일수) × 60%
//  · 하한 = 이직일 당시 최저임금 × 80% × 1일 소정근로시간(최대 8시간)
//  · 상한 = 시행령이 정한 금액. 하한이 상한보다 크면 하한을 준다
//  · 받을 수 있는 날수는 이직일 나이(50세 이상)·장애 여부·피보험기간으로 정한다
export function insuredIndex(years) {
  if (years < 1) return 0;
  if (years < 3) return 1;
  if (years < 5) return 2;
  if (years < 10) return 3;
  return 4;
}
export function unemployment({ leaveDate, age, disabled = false, insuredYears, monthlyWage, wages3m = null, dailyHours = 8 }, R) {
  const leave = parseDate(leaveDate, '퇴사일', 'leaveDate');
  needInt(age, '나이', 'age', 15, 100);
  if (!Number.isFinite(insuredYears) || insuredYears < 0 || insuredYears > 60) throw new InputError('고용보험 가입 기간을 0~60년 사이로 넣어 주세요.', 'insuredYears');
  if (!Number.isFinite(dailyHours) || dailyHours <= 0 || dailyHours > 24) throw new InputError('1일 소정근로시간을 넣어 주세요.', 'dailyHours');
  const ym = ymOf(fmtDate(leave));
  const year = +ym.slice(0, 4);
  // 이직일 = 마지막 근무일. 평균임금 기간은 이직일 다음날(산정 사유 발생일) 이전 3개월.
  const reason = addDays(leave, 1);
  const periodStart = addMonths(reason, -3);
  const periodDays = daysBetween(periodStart, reason);
  const w3 = wages3m != null ? needWon(wages3m, '3개월 임금 총액', 'wages3m') : needWon(monthlyWage, '월 임금', 'monthlyWage') * 3;
  const avgDaily = Math.floor(w3 / periodDays);
  const raw = Math.floor(avgDaily * R.unemployment_benefit_ratio_pct / 100);
  const mw = minimumWage(R, year);
  const hoursForFloor = Math.min(dailyHours, 8);
  const floor = Math.floor(mw.hourly * R.unemployment_floor_ratio_pct / 100 * hoursForFloor);
  const capP = need(R.unemployment, ym, '구직급여 상한액');
  let daily, rule;
  if (floor > capP.daily_cap) { daily = floor; rule = 'floor-over-cap'; }
  else if (raw < floor) { daily = floor; rule = 'floor'; }
  else if (raw > capP.daily_cap) { daily = capP.daily_cap; rule = 'cap'; }
  else { daily = raw; rule = 'raw'; }
  const idx = insuredIndex(insuredYears);
  const older = age >= 50 || disabled;
  const days = (older ? R.unemployment_days.over50_or_disabled : R.unemployment_days.under50)[idx];
  return {
    leave: fmtDate(leave), ym, periodStart: fmtDate(periodStart), periodEnd: fmtDate(leave), periodDays,
    wages3m: w3, avgDaily, raw, floor, cap: capP.daily_cap, daily, rule,
    minimumHourly: mw.hourly, minimumAssumed: mw.assumed, hoursForFloor,
    older, insuredIndex: idx, insuredLabel: R.unemployment_days.insured_years[idx], days,
    total: daily * days, per30: daily * 30,
    provisional: Boolean(capP.provisional || mw.assumed),
  };
}
