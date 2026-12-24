// Walapp 계산 엔진 — 브라우저와 Node(테스트·예시 생성)가 같은 파일을 쓴다.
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
function needInt(v, name, field, lo, hi, unit = '') {
  // 경계값도 세 자리 쉼표로 — 1원~1,000,000원(화면의 금액 표기와 같게)
  const f = (n) => `${n.toLocaleString('en-US')}${unit}`;
  if (!Number.isInteger(v) || v < lo || v > hi) throw new InputError(`${josa(name, '은', '는')} ${f(lo)}~${f(hi)} 사이로 넣어 주세요.`, field);
  return v;
}

// ── 날짜 ────────────────────────────────────────────────────────────────
const DAY = 86_400_000;
export function parseDate(s, name = '날짜', field) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) throw new InputError(`${josa(name, '을', '를')} 2026-01-31처럼 넣어 주세요.`, field);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1) throw new InputError(`${josa(name, '은', '는')} 달력에 없는 날짜예요.`, field);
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
/** start 로부터 n년이 차고 난 다음 날(기념일). 보통은 n년 뒤 같은 날이지만, 2월 29일 입사자는
 *  평년에 1년이 2월 28일 끝에 차므로(민법 제160조 제3항) 3월 1일이다. addMonths 는 말일(28일)을 준다. */
export function anniversary(start, years) {
  const t = addMonths(start, years * 12);
  return new Date(t).getUTCDate() < new Date(start).getUTCDate() ? addDays(t, 1) : t;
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
// 4대사회보험 정보연계센터 모의계산과 같은 규칙(건강보험 상한 구간 하나만 고시를 따른다):
//  · 국민연금: 기준소득월액 = 월 소득의 천원 미만 버림 → 하한·상한 → × 요율의 절반 → 10원 미만 버림
//  · 건강보험: 보수월액 × 요율 = 전체 보험료(10원 미만 버림) → 고시의 보험료 하한·상한 사이로 → 절반씩, 10원 미만 버림.
//    국민건강보험법 시행령 제32조와 고시('월별 건강보험료액의 상한과 하한에 관한 고시', 2026년 제2025-222호)가 정하는 것은
//    보수월액이 아니라 '보수월액보험료' 의 하한·상한이다(2026년 20,160원·9,183,480원). 근로자와 회사가 절반씩 내므로
//    (법 제76조) 근로자 몫은 10,080원~4,591,740원이다. 보수월액 경계(280,528원·127,725,731원)는 그 금액에서 거꾸로
//    계산한 값일 뿐이라 자료에 적지 않는다(healthPayBounds). 예전에는 보수월액 상한을 손으로 거꾸로 계산해 넣었는데,
//    2025년은 올림·2026년은 버림으로 계산해 2026년 상한 구간이 고시보다 10원 적은 4,591,730원이었다.
//    정보연계센터 모의계산도 그 구간에서 4,591,730원을 낸다 — 고정 자료(tests/fixtures/4insure-2026-10.json)의
//    월 130,000,000원 4건에 '고시를 따라 일부러 다름(intentional)' 이라고 적어 두었다.
//    (절반의 요율을 바로 곱해도 원 미만·10원 미만을 버리는 한 늘 같은 값이 나온다 — tests/verification.test.mjs)
//  · 장기요양: 근로자 건강보험료 × (장기요양보험료율 ÷ 건강보험료율) → 10원 미만 버림(모의계산과 같은 방식)
//  · 고용보험: 근로자 0.9%. 사업주는 0.9% 와 고용안정·직업능력개발 요율을 따로 버림해 더한다
//  · 산재보험은 업종별 요율이고 사업주만 내므로 계산하지 않는다
/** 건강보험 전체 보험료(근로자·회사 합계) — 보수월액 × 요율을 10원 미만 버리고 고시의 보험료 하한·상한 사이로 */
export function healthPremium(pay, h) {
  const raw = floor10(mulPpm(pay, h.rate_ppm));
  const total = clamp(raw, h.premium_floor, h.premium_ceiling);
  return { raw, total, clamped: total > raw ? 'floor' : total < raw ? 'ceiling' : null };
}
/** 보험료 하한·상한에서 거꾸로 계산한 보수월액 경계(표시용). floor 는 전체 보험료가 하한 그대로인 가장 큰 월 보수,
 *  ceiling 은 상한에 닿는 가장 작은 월 보수 — 2026년 280,528원·127,725,731원 */
export function healthPayBounds(h) {
  const ppm = BigInt(h.rate_ppm);
  const atLeast = (won) => Number((BigInt(won) * 1_000_000n + ppm - 1n) / ppm);   // floor10(월 보수 × 요율) ≥ won 인 첫 월 보수
  return { floor: atLeast(h.premium_floor + 10) - 1, ceiling: atLeast(h.premium_ceiling) };
}
export function insurance({ monthlyPay, ym, companySize = 'under150' }, R) {
  const pay = needWon(monthlyPay, '월 보수', 'pay');
  const rate = need(R.pension_rate, ym, '국민연금 요율');
  const band = need(R.pension_band, ym, '국민연금 기준소득월액');
  const h = need(R.health, ym, '건강보험 요율');
  const e = need(R.employment, ym, '고용보험 요율');
  const size = R.employer_stability_ppm[companySize];
  if (!size) throw new InputError('회사 규모를 골라 주세요.', 'companySize');

  const pensionBase = clamp(Math.floor(pay / 1000) * 1000, band.floor, band.ceiling);
  const pension = floor10(mulPpm(pensionBase, rate.total_ppm / 2));
  const hp = healthPremium(pay, h);
  const health = floor10(Math.floor(hp.total / 2));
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
    health: { rate_ppm: h.rate_ppm, raw: hp.raw, total: hp.total, clamped: hp.clamped,
              premium_floor: h.premium_floor, premium_ceiling: h.premium_ceiling, employee: health, employer: health },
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
// 별표 2 의 표는 월급여(천원) '이상~미만' 구간이고, 끝 줄 '10,000천원' 은 월급여 10,000,000원 한 점이다.
// 그 아래 계산식은 '10,000천원 초과' 부터라 10,000,000원을 1원이라도 넘으면 식을 쓰고, '10,000천원을 초과하는 금액' 은
// 원 단위 그대로 넣는다(천 원 미만을 버리라는 말이 원문에 없다). 그래서 10,000,001원은 1,507,400 + 25,000 = 1,532,400원(가족 1명).
// 식 사이의 경계(14,000천원 '이하' 등)에서는 두 식이 같은 값을 내 이어진다 — tests/accuracy-salary.test.mjs.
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
  return { amount: floor10(base + f.base + mulPpm(pay - f.over, f.rate_ppm)), bracket: [f.over, f.upto], formula: f, at10000: base };
}
export function childCredit(children, ym, R) {
  if (!children) return 0;
  const c = need(R.income_tax.child_credit, ym, '자녀 세액공제');
  return children === 1 ? c.one : c.two + c.per_extra * (children - 2);
}
/** 근로자가 고를 수 있는 원천징수 비율(소득세법 시행령 제194조 제1항) — 검산 기록 페이지도 이 목록을 읽는다 */
export const WITHHOLDING_RATIOS = [80, 100, 120];
export function incomeTax({ taxablePay, family = 1, children = 0, ratio = 100, ym }, R, tables) {
  const pay = needWon(taxablePay, '과세 대상 급여', 'pay');
  needInt(family, '공제대상 가족 수', 'family', 1, 30, '명');
  needInt(children, '8~20세 자녀 수', 'children', 0, 29, '명');
  if (children > family - 1) {
    throw new InputError(family === 1
      ? '자녀를 넣으려면 가족 수부터 늘려 주세요. 가족 수는 본인과 자녀를 모두 센 숫자예요.'
      : `8~20세 자녀는 본인을 뺀 가족 수(${family - 1}명)보다 많을 수 없어요.`, 'children');
  }
  if (!WITHHOLDING_RATIOS.includes(ratio)) throw new InputError('원천징수 비율은 80·100·120% 중 하나예요.', 'ratio');
  const meta = need(R.income_tax.tables, ym, '근로소득 간이세액표');
  const T = tables[meta.data];
  if (!T) throw new InputError(`간이세액표(${meta.data})를 불러오지 못했어요.`);
  const { amount, bracket, formula, at10000 } = taxTableAmount(pay, family, T);
  const credit = childCredit(children, ym, R);
  const afterCredit = Math.max(0, amount - credit);
  const beforeExempt = floor10(Math.floor((afterCredit * ratio) / 100));
  // 소득세법 제86조 제1호(소액 부징수): 원천징수세액이 1천원 미만이면 징수하지 않는다. 근로소득은 예외(이자소득 등)에 들지 않는다.
  // 간이세액표에도 1~999원 칸은 없고(가장 작은 칸 1,030원), 자녀 세액공제를 빼거나 80%를 곱해야 생긴다.
  // 걷지 않는 소득세의 10%인 지방소득세(특별징수)도 0원이다. 1,000원은 '미만' 이 아니라 걷는다.
  const smallExempt = beforeExempt > 0 && beforeExempt < 1000;
  const tax = smallExempt ? 0 : beforeExempt;
  const local = floor10(Math.floor((tax * R.income_tax.local_tax_ratio_pct) / 100));
  return { tableAmount: amount, bracket, formula, at10000, childCredit: credit, ratio, beforeExempt, smallExempt, incomeTax: tax, localTax: local, table: meta };
}

// ── 연봉·월급 실수령액 ──────────────────────────────────────────────────
// severanceIncluded: 퇴직금이 들어 있는 연봉. 13분의 1은 퇴직할 때 받는 몫이라 월급은 연봉 ÷ 13 이다.
// (퇴직금을 매달 나눠 주는 약정은 원칙적으로 퇴직금으로 인정되지 않는다 — 대법원 2007다90760. 해설은 salary.md)
export function netPay({ annual, monthly, severanceIncluded = false, nonTaxable = 0, family = 1, children = 0, ratio = 100, ym, companySize = 'under150' }, R, tables) {
  let gross;
  if (annual != null) gross = Math.floor(needWon(annual, '연봉', 'amount') / (severanceIncluded ? 13 : 12));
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

// ── 실수령액으로 연봉 찾기 ──────────────────────────────────────────────
// 월 실수령액이 targetNet 이상이 되는 가장 적은 연봉(step 원 단위, 기본 만 원).
//
// 실수령액으로 이분 탐색하면 틀린다: 간이세액표 칸이 바뀌는 곳에서는 연봉이 만 원 늘어도 소득세가
// 그보다 많이 늘어 실수령액이 잠깐 줄어든다(실수령액은 연봉에 대해 단조가 아니다).
// 대신 공제액 D(연봉)를 쓴다. 4대보험(하한·상한 포함)과 간이세액표는 모두 급여가 늘면 줄지 않으므로 D 는 단조다.
//   a₀ = 연봉 ÷ 12 가 목표에 닿는 첫 연봉(공제가 0이어도 이만큼은 있어야 한다)
//   aₖ₊₁ = 연봉 ÷ 12 가 '목표 + D(aₖ)' 에 닿는 첫 연봉
// a 가 [aₖ, aₖ₊₁) 이면 D(a) ≥ D(aₖ) 이라 실수령액 = 연봉 ÷ 12 − D(a) < 목표다. 그래서 'aₖ 보다 적은 연봉은
// 모두 목표에 못 미친다' 가 단계마다 유지되고, 실수령액이 목표에 닿는 첫 aₖ 가 답이다. 수열은 늘기만 하고
// 공제가 월급보다 천천히 늘어 몇십 번 안에 멈춘다. 퇴직금 포함 연봉이면 12 대신 13.
export function annualForNet({ targetNet, step = 10_000, scan = 100, severanceIncluded = false, nonTaxable = 0, family = 1, children = 0, ratio = 100, ym, companySize = 'under150' }, R, tables) {
  const target = needWon(targetNet, '월 실수령액', 'amount');
  needInt(step, '찾는 단위', 'amount', 1, 1_000_000, '원');
  const div = severanceIncluded ? 13 : 12;
  const MAX = 10_000_000_000;
  const at = (annual) => netPay({ annual, severanceIncluded, nonTaxable, family, children, ratio, ym, companySize }, R, tables);
  const firstWith = (monthlyGross) => {   // 연봉 ÷ div(원 미만 버림)가 monthlyGross 이상인 가장 적은 step 단위 연봉
    const a = Math.ceil((div * monthlyGross) / step) * step;
    if (a > MAX) throw new InputError(`목표 실수령액이 너무 커요. 연봉 ${MAX.toLocaleString('en-US')}원 안에서 찾을 수 있어요.`, 'amount');
    return a;
  };
  let annual = firstWith(target);
  let pay = at(annual);
  const path = [annual];
  while (pay.net < target) {
    annual = firstWith(target + pay.deductions);
    pay = at(annual);
    path.push(annual);
    if (path.length > 200) throw new Error('실수령액으로 연봉을 찾지 못했어요(반복 200번).');
  }
  const below = annual - step >= 0 ? { annual: annual - step, net: at(annual - step).net } : null;
  // 찾은 연봉보다 많은데도 실수령액이 목표에 못 미치는 첫 연봉(scan 칸 위까지). 화면이 '더 받아도 덜 남는 곳' 을 알린다.
  let dip = null;
  for (let k = 1; k <= scan && annual + k * step <= MAX; k++) {
    const n = at(annual + k * step).net;
    if (n < target) { dip = { annual: annual + k * step, net: n }; break; }
  }
  return { targetNet: target, step, divisor: div, severanceIncluded, annual, pay, below, dip, path };
}

// ── 주휴수당 ─────────────────────────────────────────────────────────────
// 근로기준법 제55조·시행령 제30조: 1주 소정근로시간 15시간 이상이고 그 주를 개근하면
// 유급휴일 1일. 시간은 (1주 소정근로시간 ÷ 40) × 8, 40시간 이상이면 8시간.
//
// ⚠️ 소수 시간 × 시급을 부동소수로 곱하지 말 것. 4.6 × 10,320 = 47,471.999… 이 되어 1원이 모자랐다
//    (주 23·28시간 등). 주휴시간 = 1주 소정근로시간 ÷ 40 × 8 = (백분의 일 시간) ÷ 500 이라, 주휴시간을 '1/500시간'
//    정수(holiday500)로 세고 금액은 holiday500 × 시급 ÷ 500 한 번으로 버린다. 예전에는 백분의 일 시간 ÷ 5 에서
//    다시 소수가 생겨(15.02시간 → 300.4) 10,250원 × 15.02시간이 30,791원이 아니라 30,790원이 됐다.
export const WEEKS_PER_MONTH = 365 / 7 / 12; // 4.345… (표시용)
const centi = (h) => Math.round(h * 100);
const ceilDiv = (a, b) => Math.floor((a + b - 1) / b);   // 음이 아닌 정수 a, b(작은 수)의 올림 나눗셈
const round2 = (num, den) => Math.round(num * 100 / den) / 100;
function needWeeklyHours(h) {
  if (!Number.isFinite(h) || h <= 0 || h > 52) throw new InputError('1주 소정근로시간은 0시간보다 많고 52시간 이하로 넣어 주세요.', 'weeklyHours');
}
/** 주휴시간을 1/500시간 단위 정수로. 15시간 미만이면 0, 40시간을 넘으면 8시간(4000). 주휴시간 = 이 값 ÷ 500 */
function holiday500(weeklyHours) {
  return weeklyHours >= 15 ? Math.min(centi(weeklyHours), 4000) : 0;
}
export function weeklyHolidayPay({ hourly, weeklyHours }) {
  needWon(hourly, '시급', 'hourly', { max: 10_000_000 });
  needWeeklyHours(weeklyHours);
  const eligible = weeklyHours >= 15;
  const h5 = holiday500(weeklyHours);                    // 예: 23시간 → 2300(= 4.6시간), 15.33시간 → 1533(= 3.066시간)
  const weekly = Math.floor(h5 * hourly / 500);          // 정수 ÷ 정수 한 번
  return { eligible, holiday500: h5, hours: h5 / 500, weekly, monthly: Math.floor(weekly * 365 / 84), weeklyHours, hourly };
}

// ── 최저임금 월급 ────────────────────────────────────────────────────────
// 예전에는 연차 계산기만 월 환산 시간을 정수로 반올림한 monthlyHours()(주 20시간 → 104시간)를 썼다. 정확성 재검증 4(2026-12-01)에서
// 연차도 아래 monthlyStandardHours(유리수 그대로)를 쓰게 바꾸고 monthlyHours 는 지웠다 — 같은 월 통상임금이 계산기마다 다른 시급이 되지 않게.
/** 최저임금 월 환산 시간(최저임금법 시행령 제5조 제1항 제3호) = (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12.
 *  반올림 규정이 없어 유리수 그대로 [분자, 분모] 로 둔다. 1주 시간을 1/500시간 정수 W 로 세면 W × 73 ÷ 8400 시간.
 *  주 40시간(소정 40 + 주휴 8 = 208.57시간)만은 최저임금 고시와 고용노동부가 쓰는 209시간(rates.json monthly_standard_hours)을
 *  그대로 쓴다 — 고시의 월 환산액(2026년 2,156,880원)과 같게. 예전에는 모든 시간을 정수로 반올림해서, 주 15·20·25·30시간은
 *  법으로는 모자라는 월급을 '최저임금 이상' 으로, 주 32·35시간은 넉넉한 월급을 '미만' 으로 판정했다. */
function minimumHours(workC, h5, R) {
  const W = 5 * workC + h5;
  const law = { num: W * 73, den: 8400 };
  const official = workC === 4000 && h5 === 4000;
  return { num: official ? R.monthly_standard_hours : law.num, den: official ? 1 : law.den, official,
           hours: official ? R.monthly_standard_hours : round2(law.num, law.den), lawHours: round2(law.num, law.den) };
}
/** 월 통상임금 산정 기준시간(근로기준법 시행령 제6조 제2항 제4호) = (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12.
 *  최저임금 월 환산 시간과 같은 계산(minimumHours)이라 두 계산기가 같은 값을 쓴다 — 주 40시간은 209시간, 그 밖은 유리수 그대로.
 *  소정근로시간은 주 40시간까지(근로기준법 제50조). 반환: { num, den, official, hours(표시용 소수 둘째 자리) } */
export function monthlyStandardHours(weeklyHours, R) {
  const workC = Math.min(centi(weeklyHours), 4000);
  return minimumHours(workC, holiday500(weeklyHours), R);
}
// ── 근무 시간(퇴직금·실업급여 공통) — 시간은 유리수(BigInt 분자·분모)로 센다 ──────────────
// 정확성 재검증 6 까지는 백분의 일 시간 정수로 반올림해서, 넣은 7.0048시간이 설명에는 7시간으로, 2일 × 7.499시간(14.998시간)이
// 15시간으로 보여 퇴직금 대상이 됐다. 이제 넣은 값을 소수 여섯째 자리까지 그대로 유리수로 바꿔 쓴다.
const gcdB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const Q = (n, d = 1n) => { const g = gcdB(n, d) || 1n; return { n: n / g, d: d / g }; };
const qAdd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qMul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qDiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qCmp = (a, b) => { const x = a.n * b.d, y = b.n * a.d; return x > y ? 1 : x < y ? -1 : 0; };
const qNum = (a) => Number(a.n) / Number(a.d);
/** 화면·JSON 용(BigInt 는 JSON 에 담기지 않는다): { n: '20', d: '3' } */
const qOut = (a) => ({ n: String(a.n), d: String(a.d) });
/** 넣은 시간(부동소수) → 유리수. 입력칸의 '7.0048' 은 7.0048 그대로(소수 여섯째 자리까지) */
const hoursQ = (h) => Q(BigInt(Math.round(h * 1e6)), 1_000_000n);
const FORTY = Q(40n), EIGHT = Q(8n), FIFTEEN = Q(15n);
/** 근무 시간 입력 확인과 1주 소정근로시간(퇴직금·실업급여 공통).
 *  · 하루 6.67시간 × 주 6일처럼 '40 ÷ 주 근무일수' 를 백분의 일 시간으로 어림해 넣었으면(6.666·6.674 도) 1주 40시간으로 본다(snapped) —
 *    폼 안내가 '주 6일·주 40시간이면 6.67' 이라고 하는데 6.67 × 6 = 40.02시간을 40시간 초과로 다루면 안 된다.
 *  · 상시 5명 이상 사업장(기본)의 소정근로시간은 하루 8시간·1주 40시간까지다(근로기준법 제2조 제1항 제8호·제50조). 그보다 길게
 *    넣으면 연장근로가 섞인 것이라(월 임금에도 연장수당이 들어 있다) 계산하지 않고 하루 시간 칸에서 알린다. 정확성 재검증 6 은
 *    8시간·40시간으로 잘라 계산했는데, 그러면 연장수당이 든 월 임금을 209시간으로 나눠 1일 통상임금이 부풀었고(주 6일 × 8시간:
 *    16% 많음), 퇴직금 대상(15시간)은 자르지 않은 시간으로 봐서 한 화면이 1주 16시간과 8시간을 함께 말했다.
 *  · 상시 5명 미만(under5)은 제50조가 적용되지 않아(시행령 별표 1) 정한 시간이 모두 소정근로시간이다 — 자르지 않는다. */
export function workWeek(dailyHours, daysPerWeek, under5 = false) {
  if (!Number.isFinite(dailyHours) || dailyHours <= 0 || dailyHours > 24 || centi(dailyHours) < 1) throw new InputError('하루 소정근로시간은 0시간보다 많고 24시간 이하로 넣어 주세요.', 'dailyHours');
  needInt(daysPerWeek, '주 근무일수', 'daysPerWeek', 1, 6, '일');
  const day = hoursQ(dailyHours);
  const snapped = centi(dailyHours) === Math.round(4000 / daysPerWeek) && centi(dailyHours) * daysPerWeek !== 4000;
  const week = snapped ? FORTY : qMul(day, Q(BigInt(daysPerWeek)));
  if (!under5) {
    const SMALL = '상시 5명 미만 사업장이면 ‘상시 5명 미만 사업장이에요’를 체크하세요.';
    // 칸 아래에는 짧은 문장(short), 계산하기 버튼 위 오류 자리에는 전체 문장(app.mjs showError)
    const SHORT = '연장근로를 뺀 시간을 넣거나, 상시 5명 미만 사업장이면 아래 체크를 해 주세요.';
    if (qCmp(day, EIGHT) > 0) {
      const e = new InputError(`하루 소정근로시간은 8시간을 넘을 수 없어요(근로기준법 제50조, 상시 5명 이상 사업장). 쉬는 시간과 연장근로를 뺀 시간을 넣어 주세요. ${SMALL}`, 'dailyHours');
      e.short = `하루 8시간까지예요(상시 5명 이상 사업장). ${SHORT}`;
      throw e;
    }
    if (qCmp(week, FORTY) > 0) {
      // 하루 8시간 이하라 여기 오는 것은 주 6일뿐이다. 제안은 넣은 하루 시간으로(토요일이 연장근로면 주 5일 × 그 시간).
      // 6시간 40분을 6.7 처럼 적었으면(40.2시간) 6.67 을 넣으라고 알린다 — 6.666 같은 다른 어림값은 workWeek 가 받는다
      const h = +dailyHours.toFixed(6), wk = +qNum(week).toFixed(6);
      const near40 = daysPerWeek === 6 && dailyHours >= 6.6 && dailyHours <= 6.7;
      const HINT = near40 ? ` 주 6일·주 40시간(하루 6시간 40분)이면 하루 6.67시간을 넣으세요.` : '';
      const e = new InputError(`주 ${daysPerWeek}일 × 하루 ${h}시간 = 1주 ${wk}시간이에요. 1주 소정근로시간은 40시간을 넘을 수 없어요(근로기준법 제50조, 상시 5명 이상 사업장).${HINT} `
        + `연장근로를 뺀 시간을 넣어 주세요(토요일 근무가 연장근로면 주 ${daysPerWeek - 1}일, 하루 ${h}시간). 월 임금에 연장수당이 들어 있으면 ‘월 임금이 모두 매달 고정으로 받는 돈이에요’ 체크도 풀고 연장수당을 뺀 월 통상임금을 넣으세요. ${SMALL}`, 'dailyHours');
      e.short = near40 ? `1주 ${wk}시간이에요. 주 6일·주 40시간이면 6.67을 넣으세요. ${SHORT}` : `1주 ${wk}시간이에요. 1주 40시간까지예요(상시 5명 이상 사업장). ${SHORT}`;
      throw e;
    }
  }
  return { day, week, snapped, under5: Boolean(under5) };
}
/** 1일 통상임금의 하루 시간과 월 기준시간(퇴직금·실업급여 공통). 1일 통상임금 = 시간급 × 1일 소정근로시간(시행령 제6조 제3항),
 *  시간급 = 월 통상임금 ÷ ((1주 소정 + 주휴) × 365 ÷ 7 ÷ 12)(같은 조 제2항 제4호).
 *  · 1주 40시간 이상(통상 근로자): 하루 시간 = 넣은 하루 시간(1주 40시간으로 본 6.67시간은 정확히 40 ÷ 6).
 *  · 1주 40시간보다 짧은 단시간근로자: '4주 동안의 소정근로시간 ÷ 그 기간 통상 근로자의 총 소정근로일 수'(시행령 별표 2 제2호 나목).
 *    통상 근로자의 주 근무일수(fullTimeDays)는 기본 max(5, 주 근무일수) — 주 6일 근무자는 같은 사업장 통상 근로자도 주 6일로 본다.
 *    정확성 재검증 6 은 언제나 주 5일(4주 20일)로 봐서 주 6일 근무자가 1주 40시간에서 조금만 모자라도 하루 시간이 실제보다 길어져
 *    (6일 × 6시간 → 7.2시간) 결과가 16% 뛰었고, 같은 월급의 주 6일·주 40시간 근무자보다 1일 통상임금이 컸다. 주 5일이라면 얼마인지는
 *    화면이 fullTimeDays: 5 로 다시 계산해 알린다.
 *  · 주휴시간 = 1일 소정근로시간(근로기준법 제55조·시행령 제30조. 고용노동부 상담: 월~토 하루 6시간 40분이면 주휴 6시간 40분.
 *    단시간근로자는 별표 2 의 1일 소정근로시간). 1주 15시간 미만이면 0. holiday8 이면 주휴를 8시간으로 본다(화면이 알리는 다른 해석).
 *    그래서 주 6일은 1일 통상임금 = 월 × 12 ÷ 365, 주 5일 이하 단시간근로자는 월 × 14 ÷ 365, 주 5일 × 8시간은 월 × 8 ÷ 209
 *    (주 40시간·주휴 8시간만은 고용노동부·최저임금 고시가 쓰는 209시간 — rates.json monthly_standard_hours).
 *  · 상시 5명 미만(under5)은 1주 40시간 한도가 없어 '통상 근로자' 의 1주 시간도 정해져 있지 않다. 이 함수는 통상 근로자가
 *    1주 40시간(주 C일) 일한다고 보는 가정을 그대로 쓴다 — 그래서 주 5일 미만·하루 8시간 넘는 근무는 1주 40시간 경계에서 결과가
 *    뛴다(4 × 9.99 → 하루 7.992시간, 4 × 10 → 10시간). 화면은 경계 양쪽에서 다른 해석으로 다시 계산해 함께 보인다:
 *    단시간 쪽은 fullTimeDays = 주 근무일수(통상 근로자도 같은 날수 → 하루 = 넣은 하루 시간), 통상 쪽은 assumePartTime
 *    (통상 근로자가 주 5일·더 길게 일하면 이 사람은 단시간근로자 → 하루 = 1주 ÷ 5).
 *  반환은 JSON 에 담을 수 있게 유리수를 문자열로({ n, d }): day·hol·week·ratio(1일 통상임금 = 월 × ratio). */
export function ordinaryDayBasis(dailyHours, daysPerWeek, R, { under5 = false, fullTimeDays = null, holiday8 = false, assumePartTime = false } = {}) {
  const w = workWeek(dailyHours, daysPerWeek, under5);
  const fullTime = !assumePartTime && qCmp(w.week, FORTY) >= 0;
  const C = fullTimeDays ?? Math.max(5, daysPerWeek);
  const day = fullTime ? (w.snapped ? qDiv(FORTY, Q(BigInt(daysPerWeek))) : w.day) : qDiv(w.week, Q(BigInt(C)));
  const eligibleHoliday = qCmp(w.week, FIFTEEN) >= 0;
  const hol = !eligibleHoliday ? Q(0n) : holiday8 ? EIGHT : day;
  const official = qCmp(w.week, FORTY) === 0 && qCmp(hol, EIGHT) === 0;
  const sum = qAdd(w.week, hol);
  // 월 기준시간 = (1주 + 주휴) × 365 ÷ 84, 1일 통상임금 비율 = 하루 ÷ 월 기준시간
  const monthQ = official ? Q(BigInt(R.monthly_standard_hours)) : qMul(sum, Q(365n, 84n));
  const ratio = qDiv(day, monthQ);
  return {
    under5: w.under5, snapped: w.snapped, fullTime, partTime: !fullTime, fullTimeDays: fullTime ? null : C, holiday8: Boolean(holiday8 && eligibleHoliday),
    day: qOut(day), hol: qOut(hol), week: qOut(w.week), ratio: qOut(ratio),
    dayHours: qNum(day), holidayHours: qNum(hol), weeklyHours: qNum(w.week),
    // 월 기준시간 = num ÷ den(최저임금 계산기의 hoursNum ÷ hoursDen 과 곱해 비교할 수 있게), hours 는 표시용 소수 둘째 자리
    hours: { hours: Math.round(qNum(monthQ) * 100) / 100, official, num: Number(monthQ.n), den: Number(monthQ.d) },
  };
}
export function minimumWageMonthly({ year, weeklyHours = 40, monthlyPay = null }, R) {
  needWeeklyHours(weeklyHours);
  const mw = minimumWage(R, year);
  // 비교에 넣은 시간(40시간까지)과 뺀 연장근로 시간 — 화면이 둘을 따로 보여 준다
  const C = centi(weeklyHours), countedC = Math.min(C, 4000), h5 = holiday500(weeklyHours);
  const counted = countedC / 100, over40 = (C - countedC) / 100;
  const mh = minimumHours(countedC, h5, R);
  // 최소 월급 = 시급 × 월 환산 시간, 원 미만은 올린다(1원이라도 적으면 시간당 최저임금에 못 미친다)
  const minimumMonthly = ceilDiv(mw.hourly * mh.num, mh.den);
  const out = { year, hourly: mw.hourly, assumed: mw.assumed, basis: mw.basis, weeklyHours, counted, over40,
    holiday500: h5, holiday: h5 / 500, hours: mh.hours, lawHours: mh.lawHours, official: mh.official, hoursNum: mh.num, hoursDen: mh.den, minimumMonthly };
  // 주 40시간은 고시의 209시간으로 판정한다. 법 계산식(208.57시간)으로 센 최소 월급도 함께 낸다 — 그 사이 월급이면 화면이 알린다
  if (mh.official) out.lawMinimumMonthly = ceilDiv(mw.hourly * (5 * countedC + h5) * 73, 8400);
  // 상시 5명 미만 사업장은 제50조(주 40시간)가 적용되지 않아(시행령 별표 1) 정한 시간 전부가 소정근로시간이다.
  // 그 경우의 월 환산 시간·최소 월급도 함께 낸다(법 계산식 그대로). 주휴시간은 그래도 8시간까지.
  if (over40 > 0) {
    const all = minimumHours(C, h5, R);
    out.hoursAll = all.hours;
    out.minimumMonthlyAll = ceilDiv(mw.hourly * all.num, all.den);
    // 위 값은 주휴 8시간 기준이다. 5명 미만 사업장에서 하루 소정근로시간이 8시간을 넘으면 주휴는 그 하루치(근로기준법 제55조,
    // 시행령 제30조)라 더 많다 — 가장 흔한 주 5일(하루 = 1주 ÷ 5)이면 주휴시간(1/500시간 단위) = C. 화면이 함께 알린다
    out.hoursAll5Day = round2((5 * C + C) * 73, 8400);
    out.minimumMonthlyAll5Day = ceilDiv(mw.hourly * (5 * C + C) * 73, 8400);
  }
  if (monthlyPay != null) {
    needWon(monthlyPay, '월급', 'monthlyPay');
    out.monthlyPay = monthlyPay;
    // 시간당 환산 = 월급 ÷ 월 환산 시간(원 미만 버림). 판정은 월급 ≥ 최소 월급 — 월급 × 분모 ≥ 시급 × 분자와 같다(정수)
    out.perHour = Number(BigInt(monthlyPay) * BigInt(mh.den) / BigInt(mh.num));
    out.shortfall = Math.max(0, minimumMonthly - monthlyPay);
    out.ok = monthlyPay >= minimumMonthly;
  }
  return out;
}

// ── 날짜 사이의 '달력' 길이 ─────────────────────────────────────────────
/** start 부터 end 까지 채운 개월 수(끝 날의 '일' 이 시작 날보다 작으면 한 달 덜 채운 것)와,
 *  채운 해 수 뒤에 남는 날수. 윤년이 끼어도 1년은 1년이다(민법 제160조). */
export function calendarSpan(start, end) {
  const s = new Date(start), e = new Date(end);
  let months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
  if (e.getUTCDate() < s.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  return { months, years, restDays: daysBetween(anniversary(start, years), end) };
}

// ── 평균임금 3개월 임금 ──────────────────────────────────────────────────
// 평균임금은 '산정 사유 발생일 이전 3개월 동안 지급된 임금 총액 ÷ 그 기간의 총일수'다(근로기준법 제2조 제1항 제6호).
// 그 3개월은 사유 발생일의 3개월 전 같은 날부터라(addMonths, 고용노동부 상담 답변과 같은 말일 처리) 사유 발생일이 1일이
// 아니면 첫 달과 마지막 달이 일부만 든다. 그 달 임금은 역일로 일할한다: 월 임금 × 그 달에 든 날 ÷ 그 달 날수(원 미만 버림).
// 예전에는 기간과 상관없이 월 임금 × 3 으로 잡아, 퇴직일 5/28(기간 2/28~5/27, 89일)이면 2월 하루를 한 달 치로 셌다
// (1일 평균임금 +3.2%). 월말에 그만둬 사유 발생일이 1일이면 세 달이 다 들어 예전과 같다.
// 회사가 다르게 일할했으면 화면의 '3개월 임금 총액 직접 넣기' 로 실제 지급액을 넣는다(wages3m).
/** [start, end) 를 달력의 달별 구간으로 나눠 임금을 더한다. 구간: { from, to(포함), days, monthDays, full, amount } */
export function wagesInPeriod(start, endExclusive, monthlyWage) {
  const segments = [];
  let total = 0;
  for (let cur = start; cur < endExclusive;) {
    const d = new Date(cur);
    const y = d.getUTCFullYear(), m = d.getUTCMonth();
    const monthStart = Date.UTC(y, m, 1), next = Date.UTC(y, m + 1, 1);
    const segEnd = Math.min(next, endExclusive);
    const days = daysBetween(cur, segEnd), monthDays = daysBetween(monthStart, next);
    const full = days === monthDays;
    // 정수 × 31 이하 ÷ 정수 — 100억 원 × 31 도 2^53 안이라 Number 로 정확하다
    const amount = full ? monthlyWage : Math.floor(monthlyWage * days / monthDays);
    segments.push({ from: fmtDate(cur), to: fmtDate(addDays(segEnd, -1)), days, monthDays, full, amount });
    total += amount;
    cur = segEnd;
  }
  return { total, segments };
}
/** 3개월 임금: 직접 넣은 총액이 있으면 그대로, 없으면 월 임금을 달별로 일할해 더한다 */
function threeMonthWages({ wages3m, monthlyWage }, periodStart, endExclusive) {
  if (wages3m != null) return { wages3m: needWon(wages3m, '3개월 임금 총액', 'wages3m'), wagesSource: 'input', segments: [], monthlyWage: monthlyWage ?? null };
  const m = needWon(monthlyWage, '월 임금', 'monthlyWage');
  const w = wagesInPeriod(periodStart, endExclusive, m);
  return { wages3m: w.total, wagesSource: 'monthly', segments: w.segments, monthlyWage: m };
}

// ── 퇴직금 ───────────────────────────────────────────────────────────────
// 근로자퇴직급여 보장법 제8조: 계속근로기간 1년에 대해 30일분 이상의 평균임금.
// 평균임금(근로기준법 제2조) = 산정 사유 발생일(퇴직일) 이전 3개월 임금 총액 ÷ 그 기간의 총일수.
// 연간 상여금·연차수당은 3/12 만큼 더한다(고용노동부 퇴직금 계산 방식).
// 퇴직일 = 마지막 근무일의 다음날.
//
// 퇴직금은 버리지 않은 값에서 끝에 한 번만 원 미만을 버린다: 3개월 임금 총액 × 30 × 재직일수 ÷ (기간 일수 × 365).
// 법령에 끝수 처리 규정이 없고, 1일 평균임금을 먼저 버리면 늘 근로자에게 몇 원(근속 26년이면 8원) 적게 나온다.
// 화면의 1일 평균임금(소수 둘째 자리 버림)은 보여 주기만 하는 값이다(avgDailyCents). 예전(2026-11-30~12-01)에는 그 값으로
// 퇴직금을 계산했다. 고용노동부 계산기의 끝수 처리는 확인하지 못해 화면에 '몇 원 다를 수 있어요' 라고 적는다.
//
// 4주 평균 1주 소정근로시간 15시간 미만이면 퇴직금이 없다(같은 법 제4조 제1항 단서). 주 근무일수 × 하루 소정근로시간으로 본다
// (workWeek — 1일 통상임금과 같은 1주 시간). 주마다 다른 근무의 4주 평균은 묻지 않아 화면 한계에 적는다.
//
// 상시 4명 이하(5명 미만, under5) 사업장의 특례(근로자퇴직급여 보장법 부칙 — 법률 제7379호 부칙 제1조 단서, 2011.7.25 전부개정법
// 부칙): 퇴직급여제도는 2010.12.1부터 적용되고, 2010.12.1~2012.12.31 근무분은 퇴직금의 100분의 50 이상(법이 정한 최소라 이 계산기는
// 50%로 센다 — 2011.7.25 전부개정법 부칙 제8조 제2항, 검색 요약으로 확인), 2013.1.1 이후 근무분은 100분의 100. 2010.11.30 이전 근무분은 대상이 아니고, 2010.12.1 현재 고용된 근로자의 계속근로기간은 그날부터 센다(1년 판정도).
// 그래서 퇴직금 = 하루 임금 × 30 × (2013.1.1 이후 날수 + 2010.12.1~2012.12.31 날수 × 50%) ÷ 365 — 반나절 단위(days2 = 날수 × 2)로
// 정수 계산한다. 그동안 상시 5명 이상이던 기간이 있으면 그 기간은 100%라 화면이 알린다(사업장 규모가 바뀐 기간은 묻지 않는다).
// 원문(law.go.kr)은 이 환경에서 열리지 않아 검색 요약·고용노동부 지청 예시·노무 상담 글로 확인했다(docs/CALCULATORS.md 정확성 재검증 8).
// 정확성 재검증 7 까지는 5명 미만 체크가 있어도 전 기간을 100%로 세고 알림으로만 그렇다고 적었다(2011.3.2 입사면 6% 많음).
//
// 1일 통상임금과의 비교(근로기준법 제2조 제2항 '평균임금이 통상임금보다 적으면 통상임금액을 평균임금으로 한다'):
// 월급이 모두 기본급·고정수당이면 1일 통상임금(월 × 8 ÷ 209, 시행령 제6조)이 1일 평균임금(3개월 ÷ 89~92일)보다 늘 약 14~17%
// (8 × 기간 ÷ (209 × 3) − 1 = 13.6%~17.4%) 크다. 고용노동부 행정해석(근로기준정책과-579, 2023.2.22)과 법제처 법령해석
// 26-0209(2026.5.26 회신 '평균임금이 통상임금보다 적은 경우 퇴직금 산정 방법' — 퇴직급여법이 제2조 제2항을 배제하지 않는 한
// 통상임금을 평균임금으로 하여 퇴직금을 산정해야 한다)이 이때 통상임금으로 계산한다고 보고, 고용노동부 퇴직금 계산기도 1일
// 통상임금이 더 크면 그것으로 계산한다. 그래서 ordinaryMonthly(월 통상임금)를 넘기면 둘 중 큰 쪽으로 퇴직금을 낸다(amount).
// 평균임금 기준 금액(amountAverage)도 함께 낸다 — 평균임금이 생활임금을 왜곡 없이 반영하면 단순 산술 비교만으로 통상임금을
// 쓸 수 없다는 판결(대구지방법원 2024나318050, 2025.8.21, 상고 없이 확정)이 있어 화면이 그 금액을 함께 알린다.
// 예전(2026-12-01 오전)에는 결과를 평균임금으로 두고 통상임금 기준 금액(ordinaryAlt)을 알림으로만 보였다(법제처 해석을 빠뜨린 판단).
// 1일 통상임금은 주 근무일수·하루 소정근로시간으로 낸다(ordinaryDayBasis — 실업급여와 같은 함수). 주 5일 × 8시간이면 월 × 8 ÷ 209.
// 예전(2026-12-01 정확성 재검증 5)에는 근로시간 칸 없이 누구나 하루 8시간으로 봐서, 주 6일·주 40시간(하루 6.67시간) 근무자는
// 1일 통상임금이 20% 많아 평균임금이 더 큰데도 통상임금으로 퇴직금을 약 16% 많게 냈다.
// 비교는 버리지 않은 값끼리(월 × ratio.n ÷ ratio.d > 총액 ÷ 기간을 곱셈으로), 퇴직금은 끝에서 한 번 버린다.
const SMALL_FROM = Date.UTC(2010, 11, 1), SMALL_FULL = Date.UTC(2013, 0, 1);
/** 퇴직금에 세는 날수(반나절 단위 days2 = 날수 × 2). 5명 미만 사업장이면 2010.12.1~2012.12.31 은 50%, 그 전은 0(부칙) */
function countedDays(start, retire, under5) {
  const serviceDays = daysBetween(start, retire);
  if (!under5 || start >= SMALL_FULL) return { days2: 2 * serviceDays, small: null };
  const span = (a, b) => (b > a ? daysBetween(a, b) : 0);
  const excluded = span(start, Math.min(retire, SMALL_FROM));
  const half = span(Math.max(start, SMALL_FROM), Math.min(retire, SMALL_FULL));
  const full = span(Math.max(start, SMALL_FULL), retire);
  return { days2: 2 * full + half, small: { excludedDays: excluded, halfDays: half, fullDays: full } };
}
export function severance({ startDate, lastWorkDate, monthlyWage, bonusAnnual = 0, leavePayAnnual = 0, wages3m = null, ordinaryMonthly = null, dailyHours = 8, daysPerWeek = 5, under5 = false, fullTimeDays = null, holiday8 = false, assumePartTime = false }, R = null) {
  const start = parseDate(startDate, '입사일', 'startDate');
  const last = parseDate(lastWorkDate, '마지막 근무일', 'lastWorkDate');
  if (last < start) throw new InputError('마지막 근무일이 입사일보다 앞서요.', 'lastWorkDate');
  const ww = workWeek(dailyHours, daysPerWeek, under5);
  const retire = addDays(last, 1);
  const serviceDays = daysBetween(start, retire);
  const periodStart = addMonths(retire, -3);
  const periodDays = daysBetween(periodStart, retire);
  const w = threeMonthWages({ wages3m, monthlyWage }, periodStart, retire);
  const bonus3 = Math.floor(needWon(bonusAnnual, '연간 상여금', 'bonusAnnual') * 3 / 12);
  const leave3 = Math.floor(needWon(leavePayAnnual, '연차수당', 'leavePayAnnual') * 3 / 12);
  const total3 = w.wages3m + bonus3 + leave3;
  const avgDailyCents = Number(BigInt(total3) * 100n / BigInt(periodDays));   // 1일 평균임금 × 100 (표시용, 버림)
  const span = calendarSpan(start, retire);
  // '1년 이상' 은 날수(365)가 아니라 달력으로 본다 — 윤년이 낀 해는 366일이 1년이고,
  // 2월 29일 입사자는 다음 해 2월 28일까지 일해야 1년이다.
  // 5명 미만 사업장에 2010.12.1 전 입사했으면 계속근로기간은 2010.12.1부터 센다(부칙)
  const counted = countedDays(start, retire, under5);
  const countFrom = under5 && start < SMALL_FROM ? SMALL_FROM : start;
  const tenureMonths = retire > countFrom ? calendarSpan(countFrom, retire).months : 0;
  const D2 = BigInt(counted.days2);
  // 4주 평균 1주 소정근로시간 15시간 미만이면 퇴직급여 제도가 적용되지 않는다(근로자퇴직급여 보장법 제4조 제1항 단서).
  // 1일 통상임금과 같은 1주 소정근로시간(workWeek: 5명 이상은 8시간·40시간을 넘으면 막고, 5명 미만은 자르지 않는다)으로 본다.
  // 정확성 재검증 6 은 이것만 자르지 않은 시간으로 봐서 1일 × 16시간이면 '1주 16시간이라 대상' 과 '1주 8시간, 주휴 0' 을 함께 적었다
  const under15 = qCmp(ww.week, FIFTEEN) < 0;
  const eligibleTenure = tenureMonths >= 12;
  const eligible = eligibleTenure && !under15;
  // 퇴직금 = 3개월 임금 총액 × 30 × (세는 날수 = days2 ÷ 2) ÷ (기간 일수 × 365). 5명 미만 특례가 없으면 days2 = 재직일수 × 2 라 예전 식과 같다
  const amountAverage = eligible ? Number(BigInt(total3) * 30n * D2 / (BigInt(periodDays) * 730n)) : 0;
  // 3개월 임금 총액을 직접 넣었으면, 월 임금 칸으로 셌을 때의 3개월 임금도 낸다 — 화면이 둘이 크게 다르면 알린다(실업급여와 같게)
  const wagesFromMonthly = w.wagesSource === 'input' && Number.isFinite(monthlyWage) && monthlyWage > 0
    ? wagesInPeriod(periodStart, retire, monthlyWage).total : null;
  let ordinary = null, baseFrom = 'average';
  if (ordinaryMonthly != null) {
    if (!R) throw new Error('severance: 월 통상임금과 비교하려면 요율 자료(R)가 필요해요');
    const om = needWon(ordinaryMonthly, '월 통상임금', 'ordinaryMonthly');
    // 1일 통상임금 = 월 × ratio(유리수) — 주 5일 × 8시간이면 월 × 8 ÷ 209(예전 식과 같다)
    const b = ordinaryDayBasis(dailyHours, daysPerWeek, R, { under5, fullTimeDays, holiday8, assumePartTime });
    const N = BigInt(om) * BigInt(b.ratio.n), D = BigInt(b.ratio.d);
    const lhs = N * BigInt(periodDays), rhs = D * BigInt(total3);
    baseFrom = lhs > rhs ? 'ordinary' : lhs === rhs ? 'same' : 'average';
    // 화면이 basis(하루·주휴·1주 시간과 비율, 문자열 유리수)로 식을 다시 쓴다(결과는 JSON 으로도 나가 BigInt 는 담지 않는다)
    ordinary = { monthly: om, hours: b.hours.hours, official: b.hours.official, basis: b,
      dayHours: b.dayHours, partTime: b.partTime,
      dailyCents: Number(N * 100n / D),                                            // 1일 통상임금 × 100 (표시용, 버림)
      daily: Number(N * 100n / D) / 100,
      amount: eligible ? Number(N * 30n * D2 / (D * 730n)) : 0,
      amountFull: eligible ? Number(N * 30n * BigInt(serviceDays) / (D * 365n)) : 0,
      yearPay: Number(N * 30n / D) };
  }
  const useOrdinary = baseFrom === 'ordinary';
  return {
    start: fmtDate(start), lastWork: fmtDate(last), retire: fmtDate(retire), serviceDays,
    periodStart: fmtDate(periodStart), periodEnd: fmtDate(addDays(retire, -1)), periodDays,
    wages3m: w.wages3m, wagesSource: w.wagesSource, segments: w.segments, monthlyWage: w.monthlyWage, wagesFromMonthly,
    bonus3, leave3, total3, avgDailyCents, avgDaily: avgDailyCents / 100, eligible, eligibleTenure, under15,
    dailyHours: +dailyHours.toFixed(6), daysPerWeek, weeklyHours: +qNum(ww.week).toFixed(6), under5: ww.under5, snapped: ww.snapped,
    ordinary, baseFrom, amountAverage, amount: useOrdinary ? ordinary.amount : amountAverage,
    // 5명 미만 특례(부칙): 세는 날수(반나절 단위)와 구간별 날수, 전 기간 100%로 셌을 때의 금액(화면 알림용). 특례가 없으면 small = null
    countedDays2: counted.days2, countFrom: fmtDate(countFrom),
    small: counted.small && { ...counted.small,
      amountFull: !eligible ? 0 : useOrdinary ? ordinary.amountFull : Number(BigInt(total3) * 30n * BigInt(serviceDays) / (BigInt(periodDays) * 365n)) },
    years: span.years, restDays: span.restDays,
    // 1년 치(30일분), 원 미만 버림 — 퇴직금에 쓴 하루 임금으로
    yearPay: useOrdinary ? ordinary.yearPay : Number(BigInt(total3) * 30n / BigInt(periodDays)),
  };
}

// ── 연차 ─────────────────────────────────────────────────────────────────
// 근로기준법 제60조(입사일 기준):
//  · 1년 미만이거나 1년간 80% 미만 출근: 1개월 개근 시 1일(최대 11일)
//  · 1년간 80% 이상 출근: 15일
//  · 3년 이상 계속근로: 최초 1년을 초과하는 계속근로 2년마다 1일 가산, 최대 25일
// 단시간근로자(주 40시간 미만): 근로기준법 시행령 [별표 2] — 연차를 시간으로 준다.
//   통상근로자 연차일수 × (주 소정근로시간 ÷ 40) × 8시간, 1시간 미만은 1시간으로.
// 주 15시간 미만: 연차 규정이 적용되지 않는다(근로기준법 제18조 제3항).
export function leaveDaysForYear(n) {
  // n = 채운 근속 연수(n ≥ 1). 1·2년 → 15, 3·4년 → 16, 5년 → 17 … 21년부터 25
  return Math.min(25, 15 + Math.floor((n - 1) / 2));
}
export function annualLeave({ startDate, asOfDate, used = 0, dailyHours = 8, daysPerWeek = 5, hourly = null, monthlyOrdinary = null }, R = null) {
  const start = parseDate(startDate, '입사일', 'startDate');
  const asOf = parseDate(asOfDate, '기준일', 'asOfDate');
  if (asOf < start) throw new InputError('기준일이 입사일보다 앞서요.', 'asOfDate');
  if (!Number.isFinite(dailyHours) || dailyHours <= 0 || dailyHours > 8 || centi(dailyHours) < 1) throw new InputError('하루 소정근로시간은 0시간보다 많고 8시간 이하로 넣어 주세요.', 'dailyHours');
  needInt(daysPerWeek, '주 근무일수', 'daysPerWeek', 1, 6, '일');
  // 시간은 전부 '백분의 일 시간' 정수(dC·wC·totalC …)로 센다. 2.6 × 6 = 15.600000000000001 처럼
  // 부동소수가 화면에 새거나, 10,320 × 44.8 이 462,335.99… 가 되어 1원이 모자라지 않게.
  const dC = centi(dailyHours), wC = dC * daysPerWeek;
  const weeklyHours = wC / 100;
  const { months, years } = calendarSpan(start, asOf);
  let base, kind;
  if (wC < 1500) { base = 0; kind = 'none'; }
  else if (years < 1) { base = Math.min(11, months); kind = 'monthly'; }
  else { base = leaveDaysForYear(years); kind = 'annual'; }
  const partTime = wC < 4000;
  // 연차 '시간'. 통상근로자는 일수 × 하루 소정근로시간, 단시간근로자는 별표 2 의 비례 계산
  // (일수 × 주 시간 ÷ 40 × 8 = 일수 × wC ÷ 500 시간, 1시간 미만은 1시간으로)
  const propC = (days) => (partTime ? Math.ceil(days * wC / 500) * 100 : days * dC);
  const totalC = kind === 'none' ? 0 : propC(base);
  const current = Math.round(totalC / dC * 100) / 100;    // 이 사람의 '하루' 로 센 일수
  const schedule = [{ label: '입사 첫해(한 달 개근마다 1일)', days: 11 }];
  for (let n = 1; n <= 21; n++) {
    const d = leaveDaysForYear(n);
    if (n <= 10) schedule.push({ label: `${n + 1}년 차`, afterYears: n, days: d });
    else if (d === 25) { schedule.push({ label: `${n + 1}년 차부터`, afterYears: n, days: d }); break; }
  }
  // 쓴 연차는 반차(0.5일) 단위
  // 상한은 25일이 아니라 '지금 생긴 연차'(아래 usedC > totalC). 주 6일 단시간근로자는 별표 2 로 비례한 시간을 자기 하루로
  // 바꾸면 25일을 넘는다(하루 6시간 × 주 6일, 근속 21년: 180시간 = 30일). 366 은 숫자가 터무니없을 때만 막는 값.
  if (!Number.isFinite(used) || used < 0 || used > 366) throw new InputError('쓴 연차는 0일 이상, 0.5일(반차) 단위로 넣어 주세요.', 'used');
  if (Math.round(used * 2) !== used * 2) throw new InputError('쓴 연차는 0.5일(반차) 단위로 넣어 주세요. 예: 3.5', 'used');
  const usedC = used * dC;                                  // 반차면 0.5 가 남을 수 있다(정확한 부동소수)
  if (kind !== 'none' && usedC > totalC) {
    throw new InputError(`쓴 날(${used}일)이 지금 생긴 연차(${current}일)보다 많아요. 이번 연차 기간(입사일 기준 1년)에 쓴 날만 넣어 주세요.`, 'used');
  }
  const unusedC = Math.max(0, totalC - usedC);
  const unused = Math.round(unusedC / dC * 100) / 100;
  let dailyOrdinary = null, hourlyUsed = null, leavePay = null, ordinaryHours = null;
  // 금액은 '원 × 백분의 일 시간 ÷ 정수' 한 번으로 버린다(시급을 소수로 만들어 곱하지 않는다).
  // 월 통상임금 → 시간당 통상임금은 월 통상임금 산정 기준시간(근로기준법 시행령 제6조 제2항 제4호)으로 나눈다:
  // 실업급여·최저임금 계산기와 같은 monthlyStandardHours(주 40시간 이상은 209시간, 그 밖은 유리수 그대로). 분자가 2^53 을
  // 넘을 수 있어(100억 × 8400 × 800) BigInt 로 센다. 반차로 남은 시간은 0.5(백분의 일 시간)가 남을 수 있어 2배로 센다.
  let perHour = null;   // [분자, 분모](BigInt) — 시간당 통상임금 = 분자 ÷ 분모
  if (hourly != null) { hourlyUsed = needWon(hourly, '시급', 'hourly'); perHour = [BigInt(hourlyUsed), 1n]; }
  else if (monthlyOrdinary != null) {
    if (!R) throw new Error('annualLeave: 월 통상임금으로 계산하려면 요율 자료(R)가 필요해요');
    const om = needWon(monthlyOrdinary, '월 통상임금', 'monthlyOrdinary');
    ordinaryHours = monthlyStandardHours(weeklyHours, R);
    perHour = [BigInt(om) * BigInt(ordinaryHours.den), BigInt(ordinaryHours.num)];
    hourlyUsed = om * ordinaryHours.den / ordinaryHours.num;
  }
  if (perHour) {
    const [num, den] = perHour;
    const u2 = BigInt(Math.round(unusedC * 2));
    dailyOrdinary = Number(num * BigInt(dC) / (den * 100n));
    // 통상근로자는 '1일 통상임금 × 남은 일수'(실무 관행), 단시간근로자는 시간 단위로
    leavePay = partTime ? Number(num * u2 / (den * 200n)) : Number(BigInt(dailyOrdinary) * u2 / BigInt(2 * dC));
  }
  const nextDays = leaveDaysForYear(years + 1);
  return {
    start: fmtDate(start), asOf: fmtDate(asOf), months, years, kind, base, current, totalHours: totalC / 100, used, unused, unusedHours: unusedC / 100,
    dailyHours: dC / 100, daysPerWeek, weeklyHours, partTime, hourly: hourlyUsed, dailyOrdinary, leavePay, ordinaryHours,
    nextGrant: kind === 'monthly' || kind === 'annual' ? fmtDate(anniversary(start, years + 1)) : null,
    nextDays, nextHours: kind === 'none' ? 0 : propC(nextDays) / 100,
    schedule,
  };
}

// ── 실업급여(구직급여) ───────────────────────────────────────────────────
// 고용보험법 제45~46조·제50조, [별표 1]
//  · 기초일액 = 1일 평균임금(이직일 이전 3개월 임금 ÷ 그 기간 총일수)과 1일 통상임금 중 큰 금액(제45조 제1항·제2항).
//    평균임금이 통상임금보다 적으면 통상임금을 쓴다. 이직 당시 일용근로자는 이 비교를 하지 않는다 — 이 계산기는 일용근로자용이
//    아니라고 화면에 적는다. 예전에는 평균임금만 써서, 월급이 전부 고정급인 사람(주 5일이면 1일 통상임금이 평균임금보다 약 14~17% 크다)을
//    적게 계산했다(월 3,000,000원: 하한 66,048원 → 법대로 상한 68,100원).
//  · 1일 통상임금 = 월 통상임금 × 1일 소정근로시간 ÷ 월 통상임금 산정 기준시간(근로기준법 시행령 제6조 제2항 제4호·제3항).
//    1주 소정 = 주 근무일수 × 하루 시간(상시 5명 이상은 하루 8시간·1주 40시간을 넘으면 막는다 — workWeek), 주휴 = 1일 소정근로시간
//    (주 15시간 이상일 때). 주 5일 × 8시간은 209시간, 그 밖은 (1주 + 주휴) × 365 ÷ 84 유리수 그대로. 주 40시간보다 짧은
//    단시간근로자는 1주 소정 ÷ 통상 근로자의 주 근무일수(시행령 별표 2 제2호, 기본 max(5, 주 근무일수)) — ordinaryDayBasis(퇴직금과 같다).
//  · 구직급여일액 = 기초일액 × 60%. 상한 = 시행령 제68조 기초일액 상한 × 60%(rates.json daily_cap)
//  · 하한 = 이직일 당시 최저임금 × 80% × 1일 소정근로시간(최대 8시간). 하한이 상한보다 크면 하한을 준다(제46조 제2항)
//    1일 소정근로시간은 고용보험법 시행규칙 제91조의2(일 단위로 정했으면 그 시간, 주 단위 (주 소정 + 유급주휴) ÷ 48 × 8,
//    월 단위 ÷ 209 × 8)로 사용자가 구해 넣는다. 그 값이 소수면 올려 정수로 하고, 8시간 이상이면 8시간이다 — 급여기초임금일액
//    산정규정(고용노동부 예규) 제3조 '소숫점 이하로 산정된 때에는 올림하여 정수로 한다'(국가법령정보센터 행정규칙 본문).
//    2023.12.1 개정은 '3시간 이하면 4시간' 만 지우고 올림은 남겼다(세계일보 2023.12.10 'segye.com/newsView/20231210504302',
//    조세일보 newsid=505002, 고용노동부 민원 답변 202401081454527371000 '올림하여 정수로 산정'). 예전(2026-12-01 오전)에는
//    넣은 시간 그대로 곱해 7.5시간이면 61,920원(법대로 66,048원)처럼 하한을 적게 냈다. 하한의 하루 시간은 1일 통상임금의 하루 시간(위)과 따로 정한다.
//  · 받을 수 있는 날수는 이직일 나이(50세 이상)·장애 여부·피보험기간으로 정한다
export function insuredIndex(years) {
  if (years < 1) return 0;
  if (years < 3) return 1;
  if (years < 5) return 2;
  if (years < 10) return 3;
  return 4;
}
export function unemployment({ leaveDate, age, disabled = false, insuredYears, monthlyWage, ordinaryMonthly = null, wages3m = null, dailyHours = 8, daysPerWeek = 5, floorHours = null, under5 = false, fullTimeDays = null, holiday8 = false, assumePartTime = false }, R) {
  const leave = parseDate(leaveDate, '이직일', 'leaveDate');
  needInt(age, '나이', 'age', 15, 100, '세');
  if (!Number.isFinite(insuredYears) || insuredYears < 0 || insuredYears > 60) throw new InputError('고용보험 가입 기간을 0~60년 사이로 넣어 주세요.', 'insuredYears');
  // 근무 시간 확인(퇴직금과 같다) — 5명 이상 사업장에서 하루 8시간·1주 40시간을 넘게 넣으면 그 칸에서 막는다
  workWeek(dailyHours, daysPerWeek, under5);
  // 하한액 계산용 1일 소정근로시간(고용보험법 시행규칙 제91조의2) — 비우면 하루 소정근로시간과 같다
  if (floorHours != null && (!Number.isFinite(floorHours) || floorHours <= 0 || floorHours > 24)) throw new InputError('하한액 계산용 1일 소정근로시간은 0시간보다 많고 24시간 이하로 넣어 주세요. 계약서에 하루 시간이 적혀 있으면 비워 두세요.', 'floorHours');
  const ym = ymOf(fmtDate(leave));
  const year = +ym.slice(0, 4);
  // 이직일 = 고용관계가 끝나는 날. 평균임금 기간은 이직일 다음날(산정 사유 발생일) 이전 3개월.
  const reason = addDays(leave, 1);
  const periodStart = addMonths(reason, -3);
  const periodDays = daysBetween(periodStart, reason);
  const w = threeMonthWages({ wages3m, monthlyWage }, periodStart, reason);
  const avgDaily = Math.floor(w.wages3m / periodDays);
  // 3개월 임금 총액을 직접 넣었으면, 월 임금 칸으로 셌을 때의 3개월 임금도 낸다 — 화면이 둘이 크게 다르면 알린다
  // ('모두 고정급' 체크면 1일 통상임금은 여전히 월 임금 칸에서 오므로, 그 칸이 기본값 그대로면 통상임금이 엉뚱해진다)
  const wagesFromMonthly = w.wagesSource === 'input' && Number.isFinite(monthlyWage) && monthlyWage > 0
    ? wagesInPeriod(periodStart, reason, monthlyWage).total : null;
  // 1일 통상임금(넣었을 때만) — 하루 시간·주휴·월 기준시간은 ordinaryDayBasis(퇴직금과 같은 함수): 1주 소정 = 주 근무일수 × 하루 시간,
  // 단시간근로자의 하루 시간 = 1주 소정 ÷ 통상 근로자의 주 근무일수(시행령 별표 2, 기본 max(5, 주 근무일수)), 주휴 = 그 하루 시간.
  // 주 4일 × 8시간이면 6.4시간 ÷ 166.86시간(월 × 14 ÷ 365), 주 6일이면 시간과 상관없이 월 × 12 ÷ 365, 주 5일 × 8시간은 월 × 8 ÷ 209.
  let ordinaryDaily = null, ordinaryHours = null, ordinaryDailyHours = null, ordinaryBasis = null;
  if (ordinaryMonthly != null) {
    const om = needWon(ordinaryMonthly, '월 통상임금', 'ordinaryMonthly');
    ordinaryBasis = ordinaryDayBasis(dailyHours, daysPerWeek, R, { under5, fullTimeDays, holiday8, assumePartTime });
    ordinaryHours = ordinaryBasis.hours;
    ordinaryDailyHours = ordinaryBasis.dayHours;
    // 월 × ratio — 100억 × 큰 분자는 2^53 을 넘을 수 있어 BigInt
    ordinaryDaily = Number(BigInt(om) * BigInt(ordinaryBasis.ratio.n) / BigInt(ordinaryBasis.ratio.d));
  }
  const base = ordinaryDaily != null && ordinaryDaily > avgDaily ? ordinaryDaily : avgDaily;
  const baseFrom = ordinaryDaily == null ? 'average' : ordinaryDaily > avgDaily ? 'ordinary' : ordinaryDaily === avgDaily ? 'same' : 'average';
  const raw = Math.floor(base * R.unemployment_benefit_ratio_pct / 100);
  const mw = minimumWage(R, year);
  // 최저임금 × 80% × 시간 — 시간은 넣은 값 그대로를 올려 정수 시간으로, 8시간까지(급여기초임금일액 산정규정 제3조).
  // 백분의 일 시간으로 먼저 반올림하지 않는다: 예전에는 7.0048시간(월 단위 계약 183 ÷ 209 × 8)이 700 → 7시간이 됐다(규정대로 8시간).
  // 1e-9 는 부동소수 끝자리(7 이 6.9999999999 로 들어오는 경우)만 덜어 내는 값이다.
  // 하한의 하루 시간은 시행규칙 제91조의2(일 단위면 그 시간, 주 단위 (주 소정 + 유급휴일) ÷ 48 × 8, 월 단위 ÷ 209 × 8)라 1일 통상임금의
  // 하루 시간과 다를 수 있다 — floorHours(하한액 계산용 1일 소정근로시간)를 넣었으면 그 값, 비우면 하루 소정근로시간.
  // 정확성 재검증 6 까지는 칸이 하나라, 주 시간만 적은 계약은 어느 값을 넣어도 둘 중 하나가 틀렸다.
  const floorSource = floorHours ?? dailyHours;
  const hoursForFloor = Math.min(8, Math.ceil(floorSource - 1e-9));
  const floor = Math.floor(mw.hourly * R.unemployment_floor_ratio_pct * hoursForFloor / 100);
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
    wages3m: w.wages3m, wagesSource: w.wagesSource, segments: w.segments, monthlyWage: w.monthlyWage, wagesFromMonthly,
    avgDaily, ordinaryMonthly, ordinaryDaily, ordinaryHours, ordinaryDailyHours, ordinaryBasis, base, baseFrom,
    raw, floor, cap: capP.daily_cap, daily, rule,
    minimumHourly: mw.hourly, minimumAssumed: mw.assumed, hoursForFloor, enteredHours: +dailyHours.toFixed(6), daysPerWeek,
    floorHours: floorHours == null ? null : +floorHours.toFixed(6), floorSource: +floorSource.toFixed(6), under5: Boolean(under5),
    older, insuredIndex: idx, insuredLabel: R.unemployment_days.insured_years[idx], days,
    total: daily * days, per30: daily * 30,
    provisional: Boolean(capP.provisional || mw.assumed),
  };
}
