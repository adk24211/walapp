// 계산 결과를 '화면에 보일 모양'으로 바꾼다 — 계산표의 줄, 계산 과정, 한 줄 요약.
//
// 같은 함수를 두 곳에서 쓴다:
//  · 빌드 때(scripts/calc/build_examples.mjs) 기본값으로 한 번 돌려 HTML 에 미리 넣는다.
//    그래서 자바스크립트 없이도 예시 계산표가 보이고, 계산기를 처음 열 때 칸이 비었다가
//    채워지며 화면이 밀리지 않는다.
//  · 브라우저에서 '계산하기' 를 누를 때.
// 둘이 같은 함수라 미리 넣은 계산표와 계산기 결과가 어긋날 수 없다.
//
// 계산 과정의 '식' 에 나오는 숫자는 결과를 만든 숫자와 같아야 한다 — 손으로 다시 해 보면 같은 답이
// 나와야 한다. 그래서 끝수를 버리기 전 값도 정수(BigInt)로 계산해 보여 준다(부동소수 금지).
import * as E from './engine.mjs';

// ── 숫자 표기 ────────────────────────────────────────────────────────────
// 규칙: 화면의 모든 금액은 세 자리 쉼표 + 원 — 3,333,333원, −148,810원(won·signedWon). 표·결과·계산 과정·글·복사 글·
// 입력칸 아래 안내·오류 문구 모두. '293만 5,813원' 같은 만·억 표기는 쓰지 않는다 — 읽기 도움으로 곁에 붙이는 것도
// (사장님 요청 2026-12-01: '모든 화면의 금액 데이터에 적용').
// scripts/check_amounts.mjs 가 빌드한 화면에서 이 규칙을 검사한다.
export const comma = (n) => Math.trunc(n).toLocaleString('en-US');
const MINUS = '−';   // 빼기 기호(U+2212) — 하이픈보다 숫자 폭에 맞고 낭독기가 '마이너스' 로 읽는다
/** 금액: 3333333 → "3,333,333원", -148810 → "−148,810원" (_plugins/number_filters.rb 의 won 과 같다) */
export const won = (n) => `${n < 0 ? MINUS : ''}${comma(Math.abs(n))}원`;
/** 늘거나 준 금액: 10450 → "+10,450원", -6380 → "−6,380원", 0 → "0원" (_plugins/signed_filter.rb 의 signed_won 과 같다) */
export const signedWon = (n) => (n > 0 ? `+${won(n)}` : won(n));
/** 백만분율 → "4.75%" */
export const pct = (ppm) => `${+(ppm / 10_000).toFixed(4)}%`;
/** num/den 을 소수 셋째 자리까지(버림) — 정수 연산이라 28,199.997 같은 값이 그대로 나온다 */
export function ratioText(num, den) {
  const big = (x) => (typeof x === 'bigint' ? x : BigInt(Math.round(x)));   // 퇴직금 분자처럼 2^53 을 넘는 값은 BigInt 로 받는다
  const n = big(num), d = big(den);
  const ip = n / d, rem = n % d;
  const frac = (rem * 1000n / d).toString().padStart(3, '0').replace(/0+$/, '');
  return comma(Number(ip)) + (frac ? '.' + frac : '');
}
/** 금액 × ppm / 1,000,000 을 끝수 버리기 전 값으로 */
const ppmText = (amount, ppm) => ratioText(amount * ppm, 1_000_000);
/** 1일 평균임금 같은 '× 100 정수' 를 소수 둘째 자리까지 */
const centsText = (c) => `${comma(Math.floor(c / 100))}.${String(c % 100).padStart(2, '0')}`;
const ymLabel = (ym) => `${+ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월`;
/** 날짜 점 표기: 2026-03-01 → 2026.3.1 (_plugins/number_filters.rb 의 dotdate 와 같다) */
const dateLabel = (d) => d.split('-').map((x, i) => (i ? String(+x) : x)).join('.');
const hoursText = (h) => `${+(+h).toFixed(2)}시간`;
/** 주휴시간처럼 백분의 일 시간 ÷ 5 로 나오는 시간 — 소수 셋째 자리까지(끝의 0은 뗀다): 3.066시간. 보이는 시간 × 시급이 결과와 맞게 */
const hours3 = (h) => `${+(+h).toFixed(3)}시간`;
/** 건강보험 전체 보험료(근로자·회사 합계) — 고시의 하한·상한으로 맞췄으면 그렇다고 */
const healthTotalText = (h) => (h.clamped === 'ceiling' ? `보험료 상한 ${won(h.premium_ceiling)}`
  : h.clamped === 'floor' ? `보험료 하한 ${won(h.premium_floor)}` : won(h.total));
const healthBandMark = (h) => (h.clamped === 'ceiling' ? ', 보험료 상한' : h.clamped === 'floor' ? ', 보험료 하한' : '');
// 근로자 몫 범위는 엔진(insurance)처럼 절반에서 10원 미만을 버린 값 — 고시 금액이 10원의 홀수 배여도 계산기가 내는 금액과 같게
const healthBandWhy = (h) => `전체 보험료(근로자·회사 합계)는 고시가 정한 하한 ${won(h.premium_floor)}~상한 ${won(h.premium_ceiling)} 사이로 맞춰요. 그래서 근로자 몫은 ${won(E.floor10(h.premium_floor / 2))}~${won(E.floor10(h.premium_ceiling / 2))}이에요.`;
/** 별표 2 의 월급여 10,000,000원 초과 계산식 비율: 343,000ppm → "98% × 35%", 420,000ppm → "42%" (원문이 쓰는 모양 그대로) */
const taxRateText = (ppm) => (ppm % 10_000 === 0 ? `${ppm / 10_000}%` : ppm % 9_800 === 0 ? `98% × ${ppm / 9_800}%` : pct(ppm));
/** 월급여 10,000,000원 초과 소득세 식을 펼친다 — 표 끝 줄(10,000천원) 세액 + 정해진 금액 + (월급여 − 기준) × 비율 = 끝수 버리기 전 값(→ 10원 미만 버림) */
function taxFormulaText(pay, tax) {
  const f = tax.formula, over = pay - f.over;
  const exact = ratioText((tax.at10000 + f.base) * 1_000_000 + over * f.rate_ppm, 1_000_000);
  // 별표 2 는 이 줄을 '10,000천원' 이라 부르지만 화면의 금액은 모두 원 단위로 적는다(10,000,000원)
  return `표 끝 줄(${won(10_000_000)}) ${won(tax.at10000)} + ${won(f.base)} + (${won(pay)} − ${won(f.over)}) × ${taxRateText(f.rate_ppm)} = ${exact}원`
    + (exact !== comma(tax.tableAmount) ? ` → 10원 미만 버림 ${won(tax.tableAmount)}` : '');
}
/** 금액 범위: 410000, 6590000 → "410,000원~6,590,000원" */
export const wonRange = (a, b) => `${won(a)}~${won(b)}`;
const josa = E.josa;

// ── 기본값 ───────────────────────────────────────────────────────────────
/** 오늘(YYYY-MM-DD)에 맞춘 계산기별 기본 입력값. 화면의 입력칸 초기값도 이것이다. */
export function defaults(today, R) {
  const year = +today.slice(0, 4);
  const md = today.slice(5);
  const mw = E.minimumWage(R, year).hourly;
  return {
    salary: { basis: 'year', amount: 40_000_000, severanceIncluded: false, nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ratio: 100, ym: E.ymOf(today) },
    insurance: { pay: 3_000_000, companySize: 'under150', ym: E.ymOf(today) },
    weekly: { hourly: mw, weeklyHours: 20, year },
    minimum: { year, weeklyHours: 40, monthlyPay: null },
    severance: { startDate: `${year - 3}-${md === '02-29' ? '02-28' : md}`, lastWorkDate: today, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0, dailyHours: 8, daysPerWeek: 5, under5: false },
    leave: { startDate: `${year - 3}-03-02`, asOfDate: today, used: 0, wageType: 'monthly', wage: 3_000_000, dailyHours: 8, daysPerWeek: 5 },
    // allFixed: '월 임금이 모두 매달 고정으로 받는 돈이에요' 체크(기본) — 월 통상임금 = 월 임금
    unemployment: { leaveDate: today, age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null, dailyHours: 8, daysPerWeek: 5, floorHours: null, under5: false },
  };
}

/** 기준 달 고르기 — 10~12월에는 '내년 1월부터' 를 함께 보여 준다(1월에 요율이 바뀌므로). */
export function ymChoices(today) {
  const ym = E.ymOf(today);
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  const list = [{ value: ym, label: ymLabel(ym) }];
  if (m >= 10) list.push({ value: `${y + 1}-01`, label: `${y + 1}년 1월부터` });
  return list;
}

/** 이 달 계산에 쓴 값 가운데 발표 전(provisional)인 것을 자료에서 찾아 알린다 — 문구를 박아 두지 않는다 */
export function provisionalItems(R, ym, keys) {
  const out = [];
  for (const k of keys) {
    const p = E.pick(R[k] || [], ym);
    if (p && p.provisional) out.push(p.provisional_what || p.basis);
  }
  return [...new Set(out)];
}
// 정한 값이지만 효력이 생기는 단계(decided[].stage, 예: '시행령 개정·공포 전')가 남은 항목 — 계산기는 그 정한 값으로 계산한다.
// /changes/ 가 '확정' + '공포 전' 으로 보이는 값을 계산기도 같은 말로: '정해진 값으로 계산했어요(공포 전)'. 예전(2026-12-01 오전)에는
// '아직 정해지지 않은 값 … 지금 값으로 계산했고' 에 섞어, 새 요율(0.9994%)로 계산해 놓고 지금 값으로 계산했다고 적었다.
const DECIDED_FIELD_LABEL = { 'health.rate_ppm': '건강보험료율', 'health.ltc_ppm': '장기요양보험료율', 'pension_rate.total_ppm': '국민연금 보험료율',
  'employment.employee_ppm': '고용보험료율', 'unemployment.daily_cap': '구직급여 상한액', 'pension_band.floor': '국민연금 기준소득월액 하한', 'pension_band.ceiling': '국민연금 기준소득월액 상한' };
const fieldValue = (f, v) => (f.endsWith('_ppm') ? pct(v) : won(v));
/** 정했지만 공포 전인 값: [{ text: '2027년 장기요양보험료율 0.9994%', stage }] */
export function stageItems(R, ym, keys) {
  const out = [];
  for (const k of keys) {
    const p = E.pick(R[k] || [], ym);
    for (const d of (p && p.decided) || []) {
      if (!d.stage) continue;
      const what = (d.fields || []).map((f) => `${DECIDED_FIELD_LABEL[`${k}.${f}`] || f} ${fieldValue(f, p[f])}`).join('·');
      out.push({ text: `${p.from.slice(0, 4)}년 ${what}`, stage: d.stage });
    }
  }
  return out;
}
/** 발표 전 값·확인하지 못한 달 알림. note 는 결과 화면의 문장, copy 는 '결과 복사' 끝에 붙는 줄이다 —
 *  화면에는 '아직 정해지지 않은 값' 이 보이는데 복사한 글에는 빠지면, 정해지지 않은 금액이 확정된 금액처럼 퍼진다.
 *  stage 는 정했지만 공포 전인 값의 문장(화면과 복사 글에 같은 말) — '예상 금액' 과 따로 붙인다. */
function rateNotice(R, ym, keys) {
  if (E.isStale(R, ym)) {
    return { note: `${ymLabel(ym)}의 요율은 아직 확인하지 못했어요. 마지막으로 확인한 값(${ymLabel(R.supported_until)}까지)으로 계산했어요.`,
      copy: `${ymLabel(ym)}의 요율은 아직 확인하지 못해 마지막으로 확인한 값(${ymLabel(R.supported_until)}까지)으로 계산했어요.`, stage: [] };
  }
  const items = provisionalItems(R, ym, keys);
  const stage = stageItems(R, ym, keys).map((x) => `${josa(x.text, '은', '는')} 정해진 값으로 계산했어요(${x.stage}).`);
  if (!items.length) return stage.length ? { note: null, copy: null, stage } : null;
  return { note: `아직 정해지지 않은 값이 있어요: ${items.join(', ')}. 지금 값으로 계산했고, 정해지면 바로 바꿀게요.`,
    copy: `아직 정해지지 않은 값: ${items.join(', ')}. 지금 값으로 계산했어요.`, stage };
}
function rateNotes(R, ym, keys) {
  const n = rateNotice(R, ym, keys);
  return n ? [...(n.note ? [n.note] : []), ...n.stage] : [];
}
function rateCopy(R, ym, keys) {
  const n = rateNotice(R, ym, keys);
  return n && n.copy ? [n.copy] : [];
}
function stageCopy(R, ym, keys) {
  const n = rateNotice(R, ym, keys);
  return n ? n.stage : [];
}
const INS_KEYS = ['pension_rate', 'pension_band', 'health', 'employment'];
/** 그해 최저임금이 자료에 아직 없어 직전 해 금액으로 계산했을 때의 알림(최저임금·실업급여 하한) */
function mwAssumedText(year, hourly, R) {
  const from = E.minimumWage(R, year).year;
  return { note: `${year}년 최저임금이 아직 정해지지 않아 ${from}년 금액(${won(hourly)})으로 계산했어요.`,
    copy: `${year}년 최저임금은 아직 정해지지 않아 ${from}년 금액(${won(hourly)})으로 계산했어요.` };
}

const DISCLAIM = '참고용 계산이에요. 실제 급여명세서나 증빙이 아니에요.';

/** 금액이 터무니없이 적으면 그 칸에서 막는다. 연봉 4,000만 원을 '4000'처럼 만 원 단위로 넣으면
 *  실수령액이 음수가 되거나 '월급의 9270.3%가 공제돼요' 같은 말이 나왔다. 아주 적은 금액이 실제로
 *  있을 수 있는 칸(비과세 등)에는 쓰지 않는다. 기준은 입력 칸 이름별로 부르는 쪽이 정한다. */
function needPlausible(v, min, field, hourlyEx = null) {
  if (v == null || !(v < min)) return;
  // 시급은 만 원 단위로 넣는 사람이 없다 — '10,000원 단위로 넣었다면' 같은 말 대신 원 단위 예를 보인다
  if (hourlyEx) throw new E.InputError(v > 0 ? `시급은 원 단위로 넣어 주세요. 예: ${won(hourlyEx)}` : '시급을 넣어 주세요.', field);
  // '4000' → '10,000원 단위로 넣었다면 40,000,000원이에요.' 만·억 표기('4,000만 원') 없이 원 단위 금액만 보인다
  const asWon = v * 10_000;
  const hint = v > 0 && asWon >= min ? ` 10,000원 단위로 넣었다면 ${won(asWon)}이에요.` : '';
  throw new E.InputError(v > 0 ? `금액을 원 단위로 넣었는지 확인해 주세요.${hint}` : '금액을 넣어 주세요.', field);
}

// ── 연봉 실수령액 ────────────────────────────────────────────────────────
// basis: 'year'(연봉) · 'month'(월급) · 'net'(원하는 월 실수령액 → 필요한 연봉).
// severanceIncluded 는 연봉(year·net)에만 쓴다 — 퇴직금이 들어 있는 연봉이면 연봉 ÷ 13 이 월급이다.
function salary(inp, R, tables) {
  if (inp.basis === 'net') return salaryFromNet(inp, R, tables);
  needPlausible(inp.amount, inp.basis === 'year' ? 1_000_000 : 100_000, 'amount');
  const sev = inp.basis === 'year' && Boolean(inp.severanceIncluded);
  const p = E.netPay({
    annual: inp.basis === 'year' ? inp.amount : null,
    monthly: inp.basis === 'month' ? inp.amount : undefined,
    severanceIncluded: sev,
    nonTaxable: inp.nonTaxable, family: inp.family, children: inp.children, ratio: inp.ratio, ym: inp.ym,
  }, R, tables);
  if (p.net < 0) throw new E.InputError('공제액이 월급보다 많아요. 금액을 원 단위로 넣었는지 확인해 주세요.', 'amount');
  return salaryView(p, { ...inp, severanceIncluded: sev }, R);
}

/** 실수령액으로 연봉 찾기 — 찾은 연봉의 명세서에 '찾는 방법' 과 '검산' 을 붙인다 */
function salaryFromNet(inp, R, tables) {
  needPlausible(inp.amount, 100_000, 'amount');
  const sev = Boolean(inp.severanceIncluded);
  const r = E.annualForNet({ targetNet: inp.amount, severanceIncluded: sev,
    nonTaxable: inp.nonTaxable, family: inp.family, children: inp.children, ratio: inp.ratio, ym: inp.ym }, R, tables);
  const T = r.targetNet, p = r.pay, stepWon = won(r.step);
  const v = salaryView(p, { ...inp, basis: 'year', amount: r.annual, severanceIncluded: sev }, R);
  const famLabel = inp.family === 1 ? '1명(본인)' : `${inp.family}명`;
  const divWord = r.divisor === 13 ? '13(퇴직금 포함 연봉)을' : '12를';   // 조사까지: 13(십삼)을, 12(십이)를
  const checkTxt = `연봉 ${won(r.annual)}이면 ${won(p.net)}으로 목표 이상이고, ${stepWon} 적은 ${won(r.below.annual)}이면 ${won(r.below.net)}으로 목표보다 ${won(T - r.below.net)} 적어요.`;
  v.steps.forEach((s) => { s.total = false; });
  v.steps.unshift({ name: '찾는 방법', amount: won(r.annual), tag: '식',
    calc: `연봉 ${r.path.map((a) => won(a)).join(' → ')}`,
    why: `처음에는 공제가 없다고 보고 목표 ${won(T)}에 ${divWord} 곱해 ${stepWon} 단위로 올린 연봉에서 시작해요. 그 연봉의 공제액을 목표에 더하고 다시 ${divWord} 곱해 다음 연봉으로 넘어가요. 공제액은 연봉이 늘면 줄지 않아서, 지나온 연봉보다 적은 연봉은 모두 목표에 못 미쳐요. 실수령액이 처음 목표에 닿은 연봉이 답이에요.` });
  v.steps.push({ name: '검산', amount: won(p.net), tag: '식', total: true,
    calc: `${won(p.net)} ≥ 목표 ${won(T)} > ${won(r.below.net)}`, why: checkTxt });
  v.groups.push({ name: '검산', rows: [
    { label: '목표 월 실수령액', basis: '넣은 금액', amount: T },
    { label: '찾은 연봉의 실수령액', basis: `연봉 ${won(r.annual)}, 목표 이상`, amount: p.net },
    { label: `${stepWon} 적은 연봉이면`, basis: `연봉 ${won(r.below.annual)}, 목표보다 ${won(T - r.below.net)} 적어요`, amount: r.below.net },
  ] });
  const share = p.gross ? Math.round(p.deductions / p.gross * 1000) / 10 : 0;
  return {
    ...v,
    title: '실수령액으로 연봉 찾기 결과', subtitle: `${ymLabel(inp.ym)} 요율 기준, 월 실수령액 ${won(T)} 이상`,
    fields: [
      ['찾는 것', `월 실수령액 ${won(T)} 이상`],
      ['공제대상 가족', famLabel],
      ['8~20세 자녀', `${inp.children}명`],
      ['원천징수', `${inp.ratio}%`],
      ...(sev ? [['연봉', '퇴직금 포함(÷ 13)']] : []),
    ],
    net: { label: '필요한 연봉', amount: r.annual, unit: '원',
      sub: `월 실수령액이 ${won(T)} 이상이 되는 가장 적은 연봉이에요(${stepWon} 단위). 월 급여로는 ${won(p.gross)}이에요.`,
      check: `검산: 연봉 ${won(r.annual)}이면 ${won(p.net)} ≥ ${won(T)}` },
    after: r.dip
      ? `연봉이 이보다 많아도 매달 덜 남는 곳이 있어요. 연봉 ${won(r.dip.annual)}이면 ${won(r.dip.net)}이에요. 간이세액표 칸이 바뀌는 곳에서는 소득세가 월급이 오른 것보다 더 늘기 때문이에요. 매달 떼는 소득세만 그렇고, 1년 세금은 연말정산에서 실제 총급여로 다시 계산하므로 연봉이 많은 쪽이 손해는 아니에요.`
      : `찾은 연봉에서는 월급의 ${share}%가 공제돼요.`,
    summary: `필요한 연봉 ${won(r.annual)}, 월 실수령액 ${won(p.net)}`,
    found: { annual: r.annual, gross: p.gross, net: p.net },
    copy: `[Walapp 실수령액으로 연봉 찾기, ${ymLabel(inp.ym)} 요율, 참고용]\n월 실수령액 ${won(T)} 이상 · 비과세 ${won(p.nonTaxable)} · 가족 ${inp.family}명 · 자녀 ${inp.children}명${sev ? ' · 퇴직금 포함 연봉' : ''}\n필요한 연봉 ${won(r.annual)}(월 급여 ${won(p.gross)}) → 월 실수령액 ${won(p.net)}\n연봉 ${won(r.below.annual)}이면 ${won(r.below.net)}`,
  };
}

/** netPay 결과 → 명세서·계산 과정. inp.basis 는 'year' 나 'month', inp.amount 는 그 금액 */
function salaryView(p, inp, R) {
  const { ins, tax } = p;
  const sev = Boolean(inp.severanceIncluded), div = sev ? 13 : 12;
  const pens = ins.pension, h = ins.health;
  const insSum = ins.totalEmployee;
  const taxSum = tax.incomeTax + tax.localTax;
  const bracket = tax.bracket
    ? (tax.formula ? `월급여 ${won(tax.bracket[0])} 초과 계산식` : `${wonRange(tax.bracket[0], tax.bracket[1])} 구간`)
    : '표 시작 금액(770,000원) 미만';
  const famLabel = inp.family === 1 ? '1명(본인)' : `${inp.family}명`;
  const share = p.gross ? Math.round(p.deductions / p.gross * 1000) / 10 : 0;
  const ltcPct = Math.round(ins.ltc.ltc_ppm / ins.ltc.rate_ppm * 10000) / 100;
  // 명세서 줄은 손으로 다시 해 봐도 같은 금액이 나오게 두 요율을 그대로 적는다(반올림한 13.14%를 곱하면 끝자리가 다를 수 있다 — /verification/#rounding)
  const ltcBasis = `건강보험료 × ${pct(ins.ltc.ltc_ppm)} ÷ ${pct(ins.ltc.rate_ppm)}`;
  const pensWhy = !pens.clamped
    ? `기준소득월액은 과세 대상에서 1,000원 미만을 버린 ${won(pens.base)}이에요. 하한 ${won(pens.floor)}보다 적거나 상한 ${won(pens.ceiling)}보다 많으면 그 금액으로 맞춰요.`
    : pens.base === pens.floor
      ? `과세 대상이 하한 ${won(pens.floor)}보다 적어서 하한을 기준소득월액으로 써요. 실제 월급보다 많은 금액에 보험료를 매겨요.`
      : `과세 대상이 상한 ${won(pens.ceiling)}을 넘어서 상한을 기준소득월액으로 써요. 그래서 월급이 더 많아도 국민연금은 그대로예요.`;

  const steps = [
    { name: '월 급여', amount: won(p.gross), tag: '식',
      calc: inp.basis === 'year' ? `${won(inp.amount)} ÷ ${div} = ${ratioText(inp.amount, div)}원${inp.amount % div ? ' → 원 미만 버림' : ''}` : `월급 ${won(inp.amount)} 그대로`,
      why: inp.basis !== 'year' ? ''
        : sev ? '퇴직금이 들어 있는 연봉이라 13으로 나눠요. 13분의 1은 그만둘 때 받는 퇴직금 몫이에요.'
        : '연봉에 퇴직금이 들어 있는 계약이라면 ‘퇴직금 포함 연봉’에 표시하세요. 연봉 ÷ 13으로 계산해요.' },
    { name: '과세 대상', amount: won(p.taxable), tag: '식',
      calc: `${won(p.gross)} − 비과세 ${won(p.nonTaxable)}`,
      why: '4대보험과 간이세액표 모두 이 금액을 기준으로 써요.' },
    { name: '국민연금', amount: won(pens.employee), tag: '식',
      calc: `${won(pens.base)} × ${pct(pens.total_ppm / 2)} = ${ppmText(pens.base, pens.total_ppm / 2)}원 → 10원 미만 버림`, why: pensWhy },
    { name: '건강보험', amount: won(h.employee), tag: '식',
      calc: `${won(p.taxable)} × ${pct(h.rate_ppm)} = ${ppmText(p.taxable, h.rate_ppm)}원 → ${healthTotalText(h)}의 절반 → 10원 미만 버림`,
      why: '전체 보험료를 먼저 구해 끝수를 버린 뒤 회사와 반씩 나눠요.' + (h.clamped ? ` ${healthBandWhy(h)}` : '') },
    { name: '장기요양보험', amount: won(ins.ltc.employee), tag: '식',
      calc: `${won(h.employee)} × (${pct(ins.ltc.ltc_ppm)} ÷ ${pct(ins.ltc.rate_ppm)}) = ${ratioText(h.employee * ins.ltc.ltc_ppm, ins.ltc.rate_ppm)}원 → 10원 미만 버림`,
      why: `월급이 아니라 방금 구한 건강보험료에 곱해요. 두 요율을 나눈 값은 약 ${ltcPct}%인데, 반올림한 ${ltcPct}%를 곱하면 끝자리가 다를 수 있어요.` },
    { name: '고용보험', amount: won(ins.employment.employee), tag: '식',
      calc: `${won(p.taxable)} × ${pct(ins.employment.employee_ppm)} = ${ppmText(p.taxable, ins.employment.employee_ppm)}원 → 10원 미만 버림` },
    { name: '소득세', amount: won(tax.incomeTax), tag: tax.formula ? '식' : '표',
      calc: (tax.formula ? `간이세액표 아래 계산식, 가족 ${inp.family}명: ${taxFormulaText(p.taxable, tax)}` : `간이세액표 ${bracket}, 가족 ${inp.family}명 칸 = ${won(tax.tableAmount)}`)
        + (tax.childCredit ? ` − 자녀 ${inp.children}명 ${won(tax.childCredit)}` : '')
        + (tax.ratio !== 100 ? ` → ${tax.ratio}%` : '')
        + (tax.smallExempt ? ` = ${won(tax.beforeExempt)} → 1,000원 미만이라 걷지 않아요` : ''),
      why: (tax.formula
        ? `월급여가 ${won(10_000_000)}을 1원이라도 넘으면 간이세액표에 칸이 없어서, 소득세법 시행령 별표 2의 표 아래 계산식으로 구해요. 표 끝 줄(${won(10_000_000)})의 세액에 넘는 금액의 정해진 비율을 더하고 10원 미만을 버려요.`
        : '소득세는 식으로 계산하지 않고 소득세법 시행령 별표 2의 간이세액표에서 그대로 읽어요.')
        + (tax.ratio !== 100 ? ' 비율을 바꾼 뒤 10원 미만을 버려요.' : '')
        + (tax.smallExempt ? ' 이렇게 구한 소득세가 1,000원 미만이면 걷지 않아요(소득세법 제86조 소액부징수). 그래서 지방소득세도 0원이에요.' : '') },
    { name: '지방소득세', amount: won(tax.localTax), tag: '식',
      calc: tax.smallExempt ? '소득세를 걷지 않아 0원' : `${won(tax.incomeTax)} × ${R.income_tax.local_tax_ratio_pct}% → 10원 미만 버림` },
    { name: '월 실수령액', amount: won(p.net), tag: '식', total: true,
      calc: `${won(p.gross)} − 공제 합계 ${won(p.deductions)}` },
  ];

  return {
    key: 'salary',
    caption: `${ymLabel(inp.ym)} 요율과 ${(([y, m]) => `${y}년 ${+m}월`)(E.pick(R.income_tax.tables, inp.ym).from.split('-'))} 시행 간이세액표로 계산했어요.`,
    title: '실수령액 계산 결과', subtitle: `${ymLabel(inp.ym)} 요율 기준, 한 달 예상액`, note: DISCLAIM,
    fields: [
      ['지급 기준', inp.basis === 'year' ? `연봉 ${won(inp.amount)}${sev ? '(퇴직금 포함)' : ''}` : `월급 ${won(inp.amount)}`],
      ['공제대상 가족', famLabel],
      ['8~20세 자녀', `${inp.children}명`],
      ['원천징수', `${inp.ratio}%`],
    ],
    groups: [
      { name: '받는 돈', rows: [
        { label: '월 급여', basis: inp.basis === 'year' ? `${won(inp.amount)} ÷ ${div}` : '월급', amount: p.gross },
        { label: '비과세', basis: '식대 등', amount: p.nonTaxable, kind: 'minus' },
        { label: '과세 대상', basis: '월 급여 − 비과세', amount: p.taxable, kind: 'sum' },
      ] },
      { name: '빠지는 돈', rows: [
        { label: '국민연금', basis: `${pct(pens.total_ppm / 2)}, 기준소득월액 ${won(pens.base)}`, amount: pens.employee },
        { label: '건강보험', basis: pct(h.rate_ppm / 2) + healthBandMark(h), amount: h.employee },
        { label: '장기요양보험', basis: ltcBasis, amount: ins.ltc.employee },
        { label: '고용보험', basis: pct(ins.employment.employee_ppm), amount: ins.employment.employee },
        { label: '소득세', basis: `간이세액표 ${bracket}, 가족 ${inp.family}명${tax.childCredit ? `, 자녀 ${inp.children}명` : ''}${tax.ratio !== 100 ? `, ${tax.ratio}%` : ''}${tax.smallExempt ? ', 1,000원 미만이라 걷지 않음' : ''}`, amount: tax.incomeTax },
        { label: '지방소득세', basis: `소득세의 ${R.income_tax.local_tax_ratio_pct}%`, amount: tax.localTax },
        { label: '빠지는 돈 합계', basis: `4대보험 ${won(insSum)}, 세금 ${won(taxSum)}`, amount: p.deductions, kind: 'sum' },
      ] },
    ],
    net: { label: '월 실수령액', amount: p.net, unit: '원',
      sub: `1년이면 약 ${won(Math.round(p.annualNet / 10000) * 10000)}이에요.`,
      check: `검산: ${won(p.gross)} − ${won(p.deductions)} = ${won(p.net)}` },
    after: (sev ? `연봉의 13분의 1인 ${won(Math.floor(inp.amount / 13))}은 퇴직금 몫이라 매달 받지 않아요. ` : '')
      + `월급의 ${share}%가 공제돼요. 1년이면 ${won(p.deductions * 12)}이에요.`,
    summary: `월 실수령액 ${won(p.net)}, 공제 합계 ${won(p.deductions)}`,
    notes: rateNotes(R, inp.ym, INS_KEYS),
    provisionalCopy: rateCopy(R, inp.ym, INS_KEYS),
    stageCopy: stageCopy(R, inp.ym, INS_KEYS),
    steps,
    copy: `[Walapp 연봉 실수령액, ${ymLabel(inp.ym)} 요율, 참고용]\n${inp.basis === 'year' ? '연봉' : '월급'} ${won(inp.amount)}${sev ? '(퇴직금 포함, ÷ 13)' : ''} · 비과세 ${won(p.nonTaxable)} · 가족 ${inp.family}명 · 자녀 ${inp.children}명\n국민연금 ${won(pens.employee)} / 건강 ${won(h.employee)} / 장기요양 ${won(ins.ltc.employee)} / 고용 ${won(ins.employment.employee)} / 소득세 ${won(tax.incomeTax)} / 지방세 ${won(tax.localTax)}\n월 실수령액 ${won(p.net)}`,
  };
}

// ── 4대보험 ──────────────────────────────────────────────────────────────
function insurance(inp, R) {
  needPlausible(inp.pay, 100_000, 'pay');
  const i = E.insurance({ monthlyPay: inp.pay, ym: inp.ym, companySize: inp.companySize }, R);
  const stability = i.employment.employer - i.employment.employee;
  const stabRaw = ppmText(inp.pay, i.employment.stability_ppm);   // 버리기 전 값 — 같으면 '버림' 을 적지 않는다
  const ltcBasis = `건강보험료 × ${pct(i.ltc.ltc_ppm)} ÷ ${pct(i.ltc.rate_ppm)}`;   // 반올림한 % 대신 두 요율 그대로(위 salary 와 같은 까닭)
  const steps = [
    { name: '국민연금', amount: won(i.pension.employee), tag: '식',
      calc: `${won(i.pension.base)} × ${pct(i.pension.total_ppm / 2)} = ${ppmText(i.pension.base, i.pension.total_ppm / 2)}원 → 10원 미만 버림`,
      why: `기준소득월액은 월 보수에서 1,000원 미만을 버리고 ${wonRange(i.pension.floor, i.pension.ceiling)} 사이로 맞춘 금액이에요. 회사도 같은 금액을 내요.` },
    { name: '건강보험', amount: won(i.health.employee), tag: '식',
      calc: `${won(inp.pay)} × ${pct(i.health.rate_ppm)} = ${ppmText(inp.pay, i.health.rate_ppm)}원 → ${i.health.clamped ? healthTotalText(i.health) : '10원 미만 버림'} → 절반 → 10원 미만 버림`,
      why: '회사도 같은 금액을 내요.' + (i.health.clamped ? ` ${healthBandWhy(i.health)}` : '') },
    { name: '장기요양보험', amount: won(i.ltc.employee), tag: '식',
      calc: `${won(i.health.employee)} × (${pct(i.ltc.ltc_ppm)} ÷ ${pct(i.ltc.rate_ppm)}) = ${ratioText(i.health.employee * i.ltc.ltc_ppm, i.ltc.rate_ppm)}원 → 10원 미만 버림` },
    { name: '고용보험(근로자)', amount: won(i.employment.employee), tag: '식',
      calc: `${won(inp.pay)} × ${pct(i.employment.employee_ppm)} = ${ppmText(inp.pay, i.employment.employee_ppm)}원 → 10원 미만 버림` },
    { name: '고용보험(회사)', amount: won(i.employment.employer), tag: '식',
      calc: `실업급여 ${won(i.employment.employee)} + 고용안정·직업능력개발(${won(inp.pay)} × ${pct(i.employment.stability_ppm)} = ${stabRaw}원`
        + `${stabRaw !== comma(stability) ? ` → 10원 미만 버림 ${won(stability)}` : ''}) = ${won(i.employment.employer)}`,
      why: `${i.employment.sizeLabel} 회사의 요율이에요. 두 가지를 따로 버려서 더해요.` },
    { name: '근로자 합계', amount: won(i.totalEmployee), tag: '식', total: true,
      calc: `${won(i.pension.employee)} + ${won(i.health.employee)} + ${won(i.ltc.employee)} + ${won(i.employment.employee)} = ${won(i.totalEmployee)}` },
  ];
  return {
    key: 'insurance',
    caption: `${ymLabel(inp.ym)} 요율, ${i.employment.sizeLabel} 기준으로 계산했어요.`,
    title: '4대보험 계산 결과', subtitle: `${ymLabel(inp.ym)} 요율 기준, 한 달 보험료`, note: DISCLAIM,
    fields: [['월 보수', won(inp.pay)], ['회사 규모', i.employment.sizeLabel], ['기준소득월액', won(i.pension.base)], ['산재보험', '제외(회사 전액)']],
    groups: [
      { name: '근로자 부담', rows: [
        { label: '국민연금', basis: pct(i.pension.total_ppm / 2), amount: i.pension.employee },
        { label: '건강보험', basis: pct(i.health.rate_ppm / 2) + healthBandMark(i.health), amount: i.health.employee },
        { label: '장기요양보험', basis: ltcBasis, amount: i.ltc.employee },
        { label: '고용보험', basis: pct(i.employment.employee_ppm), amount: i.employment.employee },
        { label: '근로자 합계', basis: '월급에서 빠지는 금액', amount: i.totalEmployee, kind: 'sum' },
      ] },
      { name: '회사 부담', rows: [
        { label: '국민연금', basis: pct(i.pension.total_ppm / 2), amount: i.pension.employer },
        { label: '건강보험', basis: pct(i.health.rate_ppm / 2) + healthBandMark(i.health), amount: i.health.employer },
        { label: '장기요양보험', basis: '근로자와 같은 금액', amount: i.ltc.employer },
        { label: '고용보험', basis: `${pct(i.employment.employee_ppm)} + ${pct(i.employment.stability_ppm)}`, amount: i.employment.employer },
        { label: '회사 합계', basis: '산재보험 제외', amount: i.totalEmployer, kind: 'sum' },
      ] },
    ],
    net: { label: '근로자 월 부담', amount: i.totalEmployee, unit: '원',
      sub: `회사도 ${won(i.totalEmployer)}을 내요. 둘을 합치면 ${won(i.totalEmployee + i.totalEmployer)}이에요.`,
      check: `월 보수의 ${Math.round(i.totalEmployee / Math.max(1, inp.pay) * 1000) / 10}%` },
    // 회사가 쓰는 돈 전체가 아니다 — 퇴직급여 적립분(근로자퇴직급여 보장법 제8조, 약 1/12)·비과세 수당·산재보험료는 들어 있지 않다
    after: `4대보험만 보면 회사는 월 보수 ${won(inp.pay)}에 더해 ${won(i.totalEmployer)}을 내요(산재보험료는 따로). 회사가 쓰는 돈 전체를 잡을 때는 퇴직급여 적립분(1년 이상 일하면 한 달 임금의 약 12분의 1)과 비과세 수당도 더해야 해요.`,
    summary: `근로자 4대보험 월 ${won(i.totalEmployee)}, 회사 부담 ${won(i.totalEmployer)}`,
    notes: rateNotes(R, inp.ym, INS_KEYS),
    provisionalCopy: rateCopy(R, inp.ym, INS_KEYS),
    stageCopy: stageCopy(R, inp.ym, INS_KEYS),
    steps,
    copy: `[Walapp 4대보험, ${ymLabel(inp.ym)} 요율, 참고용]\n월 보수 ${won(inp.pay)} · ${i.employment.sizeLabel}\n근로자: 국민연금 ${won(i.pension.employee)} / 건강 ${won(i.health.employee)} / 장기요양 ${won(i.ltc.employee)} / 고용 ${won(i.employment.employee)} = ${won(i.totalEmployee)}\n회사: ${won(i.totalEmployer)}(산재 제외)`,
  };
}

// ── 주휴수당 ─────────────────────────────────────────────────────────────
function weekly(inp, R) {
  // 최저임금보다 적은 시급 — 계산은 하되 알린다. 그해 최저임금이 아직 정해지지 않았으면 직전 해 값과 비교한다
  const mw = E.minimumWage(R, inp.year ?? +E.todayKST().slice(0, 4));
  needPlausible(inp.hourly, 1_000, 'hourly', mw.hourly);
  const w = E.weeklyHolidayPay({ hourly: inp.hourly, weeklyHours: inp.weeklyHours });
  const notes = inp.hourly < mw.hourly ? [`입력한 시급이 ${mw.year}년 최저임금 ${won(mw.hourly)}보다 적어요. 최저임금 위반일 수 있어요.`] : [];
  // 40시간까지가 소정근로(근로기준법 제50조, 상시 5명 이상). 넘는 시간은 연장근로라 주급 합계에 1배로 넣지 않고 따로 적는다
  // — 최저임금 계산기와 같은 처리. 금액은 모두 '원 × 백분의 일 시간' 정수에서 한 번만 버린다.
  const C = Math.round(inp.weeklyHours * 100);
  const countedC = Math.min(C, 4000), overC = C - countedC, over = overC > 0;
  const overH = overC / 100;
  const basePay = Math.floor(inp.hourly * countedC / 100);
  const capped = countedC / 100;
  const hol = hours3(w.hours);
  const raw = w.holiday500 * inp.hourly;   // 주휴수당 × 500 — 보이는 주휴시간(소수 셋째 자리까지) × 시급과 같다
  const steps = w.eligible ? [
    { name: '주휴시간', amount: hol, tag: '식',
      calc: `${capped}시간 ÷ 40 × 8${over ? ' (40시간을 넘으면 8시간에서 멈춰요)' : ''}` },
    { name: '1주 주휴수당', amount: won(w.weekly), tag: '식', calc: `${hol} × 시급 ${won(inp.hourly)} = ${ratioText(raw, 500)}원${raw % 500 ? ' → 원 미만 버림' : ''}` },
    { name: '한 달 어림값', amount: won(w.monthly), tag: '식', calc: `${won(w.weekly)} × 365 ÷ 7 ÷ 12 → 원 미만 버림`, total: true },
  ] : [
    { name: '주휴수당', amount: '0원', tag: '법', total: true,
      calc: `1주 소정근로시간 ${inp.weeklyHours}시간 < 15시간`,
      why: '근로기준법 제18조 제3항에 따라 4주 평균 1주 소정근로시간이 15시간 미만이면 주휴일 규정이 적용되지 않아요.' },
  ];
  const groups = [
    { name: '계산', rows: [
      { label: '주휴시간', basis: w.eligible ? `${capped} ÷ 40 × 8` : '15시간 미만', amount: null, text: hol },
      { label: '1주 주휴수당', basis: '주휴시간 × 시급', amount: w.weekly },
      { label: '한 달(4.345주)', basis: '1주 × 365 ÷ 7 ÷ 12', amount: w.monthly },
      { label: '주급 합계', basis: over ? '40시간분 + 주휴수당' : '일한 시간 + 주휴수당', amount: basePay + w.weekly, kind: 'sum' },
    ] },
  ];
  if (over) {
    // 연장근로 가산: 상시 5명 이상은 통상임금의 50% 이상을 더 준다(근로기준법 제56조 제1항). 5명 미만은 가산 없음(시행령 별표 1)
    const ot15 = Math.floor(inp.hourly * overC * 3 / 200), ot10 = Math.floor(inp.hourly * overC / 100);
    groups.push({ name: `40시간을 넘는 ${overH}시간`, rows: [
      { label: '상시 5명 이상 사업장 주급', basis: `주급 합계 + 연장근로 ${overH}시간 × 시급 × 1.5`, amount: basePay + w.weekly + ot15 },
      { label: '상시 5명 미만 사업장 주급', basis: `주급 합계 + ${overH}시간 × 시급(가산 없음, 주휴 8시간 기준)`, amount: basePay + w.weekly + ot10 },
    ] });
    // 5명 미만 사업장은 제50조(1일 8시간)가 적용되지 않아(시행령 별표 1) 1일 소정근로시간이 8시간을 넘을 수 있고, 주휴수당은
    // 그 하루치 소정근로시간만큼이다 — 위 줄은 주휴 8시간으로 계산했다고 밝힌다
    notes.push(`40시간을 넘는 ${overH}시간은 상시 5명 이상 사업장이면 소정근로가 아니라 연장근로라, 시급의 50%를 더 얹어 받아야 해요(근로기준법 제56조). 주급 합계에는 40시간분만 넣고, 넘는 시간을 넣은 주급은 따로 적었어요. 상시 5명 미만 사업장은 가산이 없어 넘는 시간도 시급 그대로예요. 다만 5명 미만 사업장에서 하루 소정근로시간이 8시간을 넘으면 주휴수당도 그 하루치만큼이라, 주휴 8시간으로 계산한 위 금액보다 많을 수 있어요.`);
  }
  // 주 40시간·주휴 8시간은 주 5일 근무 기준이다. 월~토 하루 6시간 40분(주 6일)이면 고용노동부 상담 사례는 주휴도 하루치인
  // 6시간 40분으로 본다(퇴직금·실업급여 계산기의 1일 통상임금과 같은 해석) — 그 금액(시급 × 40 ÷ 6, 원 미만 버림)을 함께 알린다
  if (w.eligible && C === 4000) {
    const six = Math.floor(inp.hourly * 40 / 6);
    notes.push(`주휴 8시간은 주 5일 × 8시간 기준이에요. 같은 주 40시간이라도 월~토 하루 6시간 40분씩 주 6일 일하면, 고용노동부 상담 사례는 주휴시간을 하루치인 6시간 40분으로 봐요. 그러면 1주 주휴수당은 ${won(six)}이에요.`);
  }
  return {
    key: 'weekly',
    caption: `시급 ${won(inp.hourly)}, 1주 ${inp.weeklyHours}시간으로 계산했어요.`,
    title: '주휴수당 계산 결과', subtitle: '그 주 소정근로일을 모두 출근한 경우', note: DISCLAIM, colHead: '시간·금액',
    fields: [['시급', won(inp.hourly)], ['1주 소정근로시간', `${inp.weeklyHours}시간`], [over ? '40시간분 주급' : '일한 시간의 주급', won(basePay)], ['주 15시간 이상', w.eligible ? '해당' : '해당 없음']],
    groups,
    net: { label: '1주 주휴수당', amount: w.weekly, unit: '원',
      sub: w.eligible ? `한 달이면 약 ${won(w.monthly)}` : '주 15시간 미만이라 주휴수당이 없어요',
      check: w.eligible ? `${hol} × ${won(inp.hourly)}` : '' },
    after: w.eligible ? `주휴수당까지 넣어 계산한 실제 시급은 약 ${won(Math.floor((basePay + w.weekly) * 100 / countedC))}이에요.${over ? ' 40시간 기준이에요.' : ''}` : '주 15시간이 되면 주휴수당이 생겨요.',
    summary: `1주 주휴수당 ${won(w.weekly)}, 한 달 약 ${won(w.monthly)}`,
    notes,
    steps,
    copy: `[Walapp 주휴수당, 참고용]\n시급 ${won(inp.hourly)} · 1주 ${inp.weeklyHours}시간\n1주 주휴수당 ${won(w.weekly)} · 한 달 약 ${won(w.monthly)}`,
  };
}

// ── 최저임금 월급 ────────────────────────────────────────────────────────
function minimum(inp, R) {
  const m = E.minimumWageMonthly({ year: inp.year, weeklyHours: inp.weeklyHours, monthlyPay: inp.monthlyPay ?? null }, R);
  // 비교에 넣는 시간은 40시간까지. 넘는 시간은 연장근로라 엔진이 뺐다(m.counted · m.over40)
  const w = m.counted;
  // 연장 시간은 소정근로시간이 아니라서 '소정근로시간 40시간 + 연장 8시간' 처럼 쓰지 않는다
  const hoursLabel = m.over40 ? `1주 ${inp.weeklyHours}시간 중 소정근로 ${w}시간` : `1주 소정근로시간 ${w}시간`;
  const hol = +m.holiday.toFixed(3);                          // 주휴시간은 소수 셋째 자리까지 정확하다(백분의 일 시간 ÷ 5)
  const sumTxt = `(${w} + ${hol})시간`;
  const lawTxt = `${sumTxt} × 365 ÷ 7 ÷ 12`;                 // 월 환산 시간의 법 계산식(최저임금법 시행령 제5조)
  const hoursTxt = `${m.hours}시간`;                          // 209시간, 104.29시간(소수 둘째 자리)
  // 주 40시간: 고시의 209시간. 그 밖: 법 계산식 그대로(끝수를 자르지 않고 계산에 넣고, 화면에는 소수 둘째 자리까지)
  const minCalc = m.official
    ? `${won(m.hourly)} × ${hoursTxt}`
    : `${won(m.hourly)} × ${lawTxt} = ${ratioText(m.hourly * m.hoursNum, m.hoursDen)}원${(m.hourly * m.hoursNum) % m.hoursDen ? ' → 원 미만 올림' : ''}`;
  const officialWhy = `법 계산식대로면 ${m.lawHours}시간이지만, 최저임금 고시와 고용노동부는 주 40시간의 월 환산 시간을 ${hoursTxt}으로 정해 알려요. 그래서 주 40시간은 ${hoursTxt}으로 계산해요.`;
  const rows = [
    { label: '시급', basis: `${inp.year}년 최저임금${m.assumed ? '(결정 전, 직전 값)' : ''}`, amount: m.hourly },
    { label: '주휴시간', basis: inp.weeklyHours >= 15 ? `${w} ÷ 40 × 8` : '15시간 미만', amount: null, text: `${hol}시간` },
    { label: '월 환산 시간', basis: m.official ? `주 40시간 고시 기준(법 계산식 ${m.lawHours}시간)` : `(${w} + ${hol}) × 365 ÷ 7 ÷ 12`, amount: null, text: hoursTxt },
    { label: '최소 월급', basis: m.official ? `시급 × ${hoursTxt}` : '시급 × 월 환산 시간, 원 미만 올림', amount: m.minimumMonthly, kind: 'sum' },
  ];
  const groups = [{ name: '최저임금', rows }];
  if (m.monthlyPay != null) {
    groups.push({ name: '내 월급', rows: [
      { label: '최저임금에 들어가는 월급', basis: '입력값', amount: m.monthlyPay },
      { label: '시간당 환산', basis: m.official ? `월급 ÷ ${hoursTxt}` : '월급 ÷ 월 환산 시간', amount: m.perHour },
      { label: m.ok ? '최저임금보다 많은 금액' : '모자라는 금액', basis: '최소 월급과 비교', amount: m.ok ? m.monthlyPay - m.minimumMonthly : m.shortfall, kind: 'sum' },
    ] });
  }
  const over40Why = m.over40 ? `1주 ${inp.weeklyHours}시간 가운데 40시간까지만 소정근로시간이에요(근로기준법 제50조, 상시 5명 이상 사업장). ` : '';
  const steps = [
    { name: '주휴시간', amount: `${hol}시간`, tag: '법', calc: inp.weeklyHours >= 15 ? `${w}시간 ÷ 40 × 8` : '1주 15시간 미만이면 주휴시간이 없어요' },
    { name: '월 환산 시간', amount: hoursTxt, tag: '식',
      calc: m.official ? `${lawTxt} = ${m.lawHours} → 고시의 ${hoursTxt}` : `${lawTxt} ≈ ${hoursTxt}`,
      why: over40Why + (m.official ? officialWhy : '최저임금법 시행령 제5조의 계산식 그대로 써요. 끝수를 자르지 않고 계산에 넣고, 화면에는 소수 둘째 자리까지 보여요.') },
    { name: '최소 월급', amount: won(m.minimumMonthly), tag: '식', calc: minCalc, total: m.monthlyPay == null,
      why: m.official ? '' : '1원이라도 적으면 시간당 최저임금에 못 미쳐서 원 미만은 올려요.' },
  ];
  if (m.monthlyPay != null) {
    steps.push({ name: '내 월급의 시간당 환산', amount: won(m.perHour), tag: '식',
      calc: m.official ? `${won(m.monthlyPay)} ÷ ${hoursTxt} → 원 미만 버림` : `${won(m.monthlyPay)} ÷ (${lawTxt}) = ${ratioText(m.monthlyPay * m.hoursDen, m.hoursNum)}원 → 원 미만 버림` });
    steps.push({ name: m.ok ? '판정: 최저임금 이상' : '판정: 최저임금 미만', amount: m.ok ? '이상' : `−${won(m.shortfall)}`, tag: '법', total: true,
      calc: m.ok ? `${won(m.monthlyPay)} ≥ ${won(m.minimumMonthly)}` : `${won(m.monthlyPay)} < ${won(m.minimumMonthly)}`,
      why: '기본급·고정수당·매달 주는 상여금과 현금 복리후생비만 넣어야 해요. 연장·야간·휴일수당은 빼요.' });
  }
  // 40시간을 넘게 정했으면: 5명 이상 사업장 기준(40시간까지)으로 계산하고, 5명 미만 사업장 기준(정한 시간 전부)도 알린다
  const notes = [];
  // 주 5일이면 하루 시간 = 1주 ÷ 5 — 셋째 자리까지 정확히(40.01시간 → 8.002시간). 예전 toFixed(2) 는 8시간으로 보여
  // '8시간을 넘으면 … 주 5일 × 8시간이면' 처럼 스스로 어긋났다
  const day5 = ratioText(Math.round(inp.weeklyHours * 100), 500);
  // 주 40시간인데 월급이 법 계산식(208.57시간) 최소 월급 이상, 고시의 209시간 최소 월급 미만 — '미만' 판정은 209시간 관행 때문이라고 밝힌다
  if (m.official && m.monthlyPay != null && !m.ok && m.monthlyPay >= m.lawMinimumMonthly) {
    notes.push(`법 계산식(${m.lawHours}시간)으로는 최소 월급이 ${won(m.lawMinimumMonthly)}이라 내 월급이 그보다 많아요. 하지만 최저임금 고시와 고용노동부는 주 40시간의 월 환산 시간을 ${m.hours}시간으로 보고 판단해서, 이 계산도 ${m.hours}시간 기준으로 미만이라고 했어요.`);
  }
  // 209시간은 주 5일 × 8시간(주휴 8시간) 기준이다. 월~토 하루 6시간 40분(주 6일)이면 고용노동부 상담 사례는 주휴를 6시간 40분으로
  // 봐서 월 환산 시간이 (40 + 40/6) × 365 ÷ 84 ≈ 202.78시간이다(근로기준과-4615 도 약 203시간으로 본다고 알려져 있다 — 검색 요약 수준)
  // 그 해석의 최소 월급 = 시급 × (40 + 40/6) × 365 ÷ 84 = 시급 × 12,775 ÷ 63, 원 미만 올림(주 40시간이 아닌 경우와 같은 처리).
  // 209시간 기준으로는 미만인데 이 기준으로는 이상인 월급(시급 10,320원이면 2,092,667원~2,156,879원)은 판정이 갈린다고 적는다
  if (m.official && !m.over40) {
    const sixNum = m.hourly * 12_775;
    const six = Math.floor(sixNum / 63) + (sixNum % 63 ? 1 : 0);
    const sixJudge = m.monthlyPay == null || m.ok ? '' : m.monthlyPay >= six ? ' 이 기준이면 내 월급은 최저임금 이상이에요.' : ` 이 기준으로도 내 월급이 ${won(six - m.monthlyPay)} 모자라요.`;
    notes.push(`${m.hours}시간은 주 5일 × 8시간(주휴 8시간) 기준이에요. 같은 주 40시간이라도 월~토 하루 6시간 40분씩 주 6일 일하면, 고용노동부 상담 사례는 주휴시간을 하루치인 6시간 40분으로 봐서 월 환산 시간이 (40 + 40 ÷ 6)시간 × 365 ÷ 7 ÷ 12 ≈ ${Math.round((40 + 40 / 6) * 365 / 84 * 100) / 100}시간이에요. 그러면 최소 월급은 ${won(six)}이에요(원 미만 올림).${sixJudge}`);
  }
  if (m.over40) {
    notes.push(`40시간을 넘는 ${m.over40}시간은 연장근로라 최저임금 비교에서 뺐어요(상시 5명 이상 사업장). 그 시간 임금은 따로 받아야 해요.`);
    // 5명 미만 사업장 줄은 주휴 8시간 기준이라고 밝히고(주휴수당 계산기와 같게), 하루 8시간을 넘는 흔한 경우(주 5일)도 함께 적는다
    const all = m.minimumMonthlyAll, all5 = m.minimumMonthlyAll5Day;
    const judge = (min) => (m.monthlyPay == null ? '' : m.monthlyPay >= min ? ' 내 월급은 이 기준으로도 최저임금 이상이에요.' : ` 이 기준이면 내 월급이 ${won(min - m.monthlyPay)} 모자라요.`);
    notes.push(`상시 5명 미만 사업장은 주 40시간 제한이 없어서 정한 ${inp.weeklyHours}시간 전부가 소정근로시간이에요. 주휴 8시간 기준으로 최소 월급은 ${won(all)}(${m.hoursAll}시간)이에요.${judge(all)}`
      + ` 다만 5명 미만 사업장에서 하루 소정근로시간이 8시간을 넘으면 주휴시간도 그 하루치라 최소 월급이 더 많아요. 주 5일 × ${day5}시간이면 주휴 ${day5}시간이라 ${won(all5)}(${m.hoursAll5Day}시간)이에요.${judge(all5)}`);
  }
  const net = m.monthlyPay == null
    ? { label: `${inp.year}년 최소 월급`, amount: m.minimumMonthly, unit: '원', sub: `1주 ${w}시간 기준이에요.`, check: m.official ? `${won(m.hourly)} × ${hoursTxt}` : `${won(m.hourly)} × ${lawTxt}` }
    : m.ok
      ? { label: '최저임금 이상', amount: m.monthlyPay - m.minimumMonthly, unit: '원 더', sub: `최소 월급 ${won(m.minimumMonthly)}보다 많아요`, check: `시간당 ${won(m.perHour)} ≥ ${won(m.hourly)}` }
      : { label: '최저임금 미만', amount: m.shortfall, unit: '원 부족', sub: `최소 월급 ${won(m.minimumMonthly)}보다 적어요`, check: `시간당 ${won(m.perHour)} < ${won(m.hourly)}`, warn: true };
  return {
    key: 'minimum',
    caption: `${inp.year}년 최저임금 시급 ${won(m.hourly)}${m.assumed ? '(결정 전)' : ''}으로 계산했어요.`,
    title: '최저임금 계산 결과', subtitle: `${inp.year}년 · ${hoursLabel}`, note: DISCLAIM, colHead: '시간·금액',
    fields: [['적용 연도', `${inp.year}년`], ['시급', `${won(m.hourly)}`], ['1주 소정근로시간', `${w}시간`], ['월 환산 시간', hoursTxt]],
    groups, net,
    after: m.assumed ? `${inp.year}년 최저임금은 아직 결정 전이라 직전 해 금액으로 계산했어요.` : `${inp.year}년 1월 1일부터 12월 31일까지 적용되는 금액이에요.`,
    summary: m.monthlyPay == null ? `${inp.year}년 최소 월급 ${won(m.minimumMonthly)}` : (m.ok ? `최저임금 이상, ${won(m.monthlyPay - m.minimumMonthly)} 더 많아요` : `최저임금보다 ${won(m.shortfall)} 적어요`),
    notes,
    steps,
    provisionalCopy: m.assumed ? [mwAssumedText(inp.year, m.hourly, R).copy] : [],
    copy: `[Walapp 최저임금, ${inp.year}년, 참고용]\n시급 ${won(m.hourly)} · ${m.over40 ? hoursLabel : `1주 ${w}시간`} → 월 ${hoursTxt}\n최소 월급 ${won(m.minimumMonthly)}`
      + (m.monthlyPay != null ? `\n내 월급 ${won(m.monthlyPay)} → ${m.ok ? '최저임금 이상' : `${won(m.shortfall)} 부족`}` : '')
      + (m.over40 ? `\n상시 5명 미만 사업장이면 ${m.hoursAll}시간(주휴 8시간 기준) → 최소 월급 ${won(m.minimumMonthlyAll)}, 주 5일 × ${day5}시간이면 ${won(m.minimumMonthlyAll5Day)}` : ''),
  };
}

// ── 퇴직금 ───────────────────────────────────────────────────────────────
/** 평균임금 3개월 임금의 달별 구간 → '9.2~9.30 3,000,000원 × 29/30일 = 2,900,000원 + 10월 3,000,000원 + …' */
function segmentsText(segs, monthly) {
  const md = (d) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
  return segs.map((g) => (g.full
    ? `${+g.from.slice(5, 7)}월 ${won(g.amount)}`
    : `${g.from === g.to ? md(g.from) : `${md(g.from)}~${md(g.to)}`} ${won(monthly)} × ${g.days}/${g.monthDays}일 = ${won(g.amount)}`)).join(' + ');
}
/** 3개월 임금 줄(퇴직금·실업급여 같은 모양) */
function wagesStep(x) {
  if (x.wagesSource === 'input') return { name: '3개월 임금', amount: won(x.wages3m), tag: '식', calc: `직접 넣은 3개월 임금 총액 ${won(x.wages3m)}` };
  const partial = x.segments.some((g) => !g.full);
  return { name: '3개월 임금', amount: won(x.wages3m), tag: '식',
    calc: partial ? `${segmentsText(x.segments, x.monthlyWage)} = ${won(x.wages3m)}` : `월 임금 ${won(x.monthlyWage)} × 3개월(${x.segments.map((g) => `${+g.from.slice(5, 7)}월`).join('·')})`,
    why: partial ? '평균임금 기간이 달 중간에 시작하거나 끝나서, 그 달 임금은 날수로 나눠 넣었어요(월 임금 × 그 달에 든 날 ÷ 그 달 날수, 원 미만 버림). 회사가 다르게 계산했다면 3개월 임금 총액 칸에 실제로 받은 금액을 넣으세요.' : '' };
}
const ROUNDING_NOTE = '끝수 처리 방식에 따라 몇 원 다를 수 있어요.';
/** 칸이 비었을 때의 전용 안내 — e.empty 를 달지 않아 app.mjs 가 일반 문구('칸이 비어 있거나…')로 덮지 않는다 */
const emptyField = (v) => v == null || Number.isNaN(v);
/** 체크 상자 '월 임금이 모두 매달 고정으로 받는 돈이에요'(퇴직금·실업급여 공통): 체크면 월 통상임금 = 월 임금, 풀면 월 통상임금 칸.
 *  월 임금 칸은 3개월 임금 총액을 넣었고 체크를 풀었으면 쓰이지 않아 비워도 된다. 반환: 월 통상임금 */
function fixedPayInputs(inp) {
  const allFixed = inp.allFixed !== false;
  if (!allFixed) {
    if (emptyField(inp.ordinaryMonthly)) throw new E.InputError('월 통상임금을 넣어 주세요. 기본급과 매달 고정으로 받는 수당을 더한 금액이에요.', 'ordinaryMonthly');
    needPlausible(inp.ordinaryMonthly, 100_000, 'ordinaryMonthly');
  }
  // 체크 그대로면 3개월 임금 총액을 넣어도 1일 통상임금은 월 임금 칸에서 온다 — 그 칸이 비면 통상임금 칸이 아니라 월 임금 칸에서 막는다
  if (allFixed && emptyField(inp.monthlyWage)) {
    throw new E.InputError('월 임금을 넣어 주세요. ‘월 임금이 모두 매달 고정으로 받는 돈이에요’를 체크하면 이 금액을 월 통상임금으로 써서 1일 통상임금을 계산해요. 월급에 고정급이 아닌 돈이 섞였다면 체크를 풀고 월 통상임금을 넣으세요.', 'monthlyWage');
  }
  if (inp.wages3m == null && emptyField(inp.monthlyWage)) throw new E.InputError('월 임금을 넣어 주세요. 3개월 임금 총액을 넣으면 비워도 돼요.', 'monthlyWage');
  if (inp.wages3m == null || allFixed) needPlausible(inp.monthlyWage, 100_000, 'monthlyWage');
  if (inp.wages3m != null) needPlausible(inp.wages3m, 300_000, 'wages3m');
  return { allFixed, ordinaryMonthly: allFixed ? inp.monthlyWage : inp.ordinaryMonthly, monthlyWage: emptyField(inp.monthlyWage) ? null : inp.monthlyWage };
}
/** 3개월 임금 총액을 넣었는데 체크 그대로: 통상임금의 출처(월 임금 칸)를 밝히고, 그 칸으로 센 3개월 임금이 넣은 총액과
 *  10% 넘게 다르면 경고한다(월 임금 칸이 기본값 그대로면 통상임금이 실제 월급과 동떨어진다). 퇴직금·실업급여 공통 */
function fixedSourceNotes(allFixed, x, ordinaryMonthly, use) {
  if (!allFixed || x.wagesSource !== 'input') return [];
  const out = [`${josa(use, '은', '는')} ‘월 임금’ 칸의 ${won(ordinaryMonthly)}을 월 통상임금으로 보고 계산했어요(‘월 임금이 모두 매달 고정으로 받는 돈이에요’ 체크). 3개월 임금 총액은 1일 평균임금에만 써요.`];
  // 넣은 총액이 10% 넘게 많은 쪽만 알린다 — 적은 쪽은 fixedMismatch 가 계산 전에 막는다
  if (x.wagesFromMonthly != null && (x.wages3m - x.wagesFromMonthly) * 10 > x.wagesFromMonthly) {
    out.push(`월 임금 ${won(ordinaryMonthly)}으로 센 3개월 임금(${won(x.wagesFromMonthly)})이 직접 넣은 3개월 임금 총액(${won(x.wages3m)})과 많이 달라요. 월 임금 칸이 실제 월급과 맞는지 확인하세요. 월급에 고정급이 아닌 돈이 섞였다면 체크를 풀고 월 통상임금을 넣으세요.`);
  }
  return out;
}
/** 체크 그대로인데 직접 넣은 3개월 임금 총액이 ‘월 임금’ 칸으로 센 3개월 임금보다 10% 넘게 적으면 계산하지 않는다(퇴직금·실업급여 공통).
 *  체크하면 월 임금 칸이 월 통상임금이 되는데, 그 칸이 기본값(3,000,000원) 그대로면 1일 통상임금이 실제보다 커서 결과가 부푼다
 *  — 예전(정확성 재검증 5)에는 퇴직금 23,841,122원(평균임금 기준 13,688,995원)을 내고 알림만 달았다. 월급은 맞는데 결근·무급휴가로
 *  덜 받은 사람은 체크를 풀고 월 통상임금을 넣으면 계산한다(그때도 통상임금이 더 크면 통상임금으로 — 근로기준법 제2조 제2항). */
function fixedMismatch(allFixed, x, ordinaryMonthly) {
  if (!allFixed || x.wagesSource !== 'input' || x.wagesFromMonthly == null) return;
  if ((x.wagesFromMonthly - x.wages3m) * 10 <= x.wagesFromMonthly) return;
  // 칸 아래에는 짧은 문장(short), 계산하기 버튼 위 오류 자리에는 전체 문장 — 같은 긴 글이 두 번 보이지 않게(app.mjs showError)
  // 평균임금에서 빼는 기간(근로기준법 시행령 제2조 제1항: 육아휴직·출산전후휴가·업무상 요양·사용자 승인 휴업 등)은 통상임금으로 바꿀 일이
  // 아니라 기간과 임금을 빼야 하는 경우라 따로 알린다(이 계산기는 그 계산을 하지 않는다)
  const err = new E.InputError(`직접 넣은 3개월 임금 총액(${won(x.wages3m)})이 월 임금 ${won(ordinaryMonthly)}으로 센 3개월 임금(${won(x.wagesFromMonthly)})보다 10% 넘게 적어요. `
    + '‘월 임금이 모두 매달 고정으로 받는 돈이에요’를 체크한 채로 두면 월 임금을 월 통상임금으로 써서 결과가 실제보다 많아질 수 있어요. '
    + '월 임금이 실제 월급과 다르면 고쳐 주세요. 결근·무급휴가로 덜 받았거나 최근에 임금이 올랐다면 체크를 풀고 지금의 월 통상임금을 넣어 주세요. '
    + '육아휴직·출산전후휴가·업무상 요양·회사가 승인한 휴직 기간이 들어 있으면 그 기간과 임금은 평균임금에서 빼야 하는데(근로기준법 시행령 제2조), 이 계산기는 그 계산을 하지 않아요.', 'monthlyWage');
  err.short = '이 월 임금으로 센 3개월 임금이 직접 넣은 3개월 임금 총액보다 10% 넘게 많아요. 실제 월급으로 고치거나, 체크를 풀고 월 통상임금을 넣어 주세요.';
  throw err;
}
/** 엔진의 유리수 시간 { n, d }(문자열) → 끝나는 소수면 '6.4'·'7.0048'·'40', 아니면 셋째 자리까지 버리고 '…' */
function qText(q) {
  const n = BigInt(q.n), d = BigInt(q.d);
  let r = d;
  while (r % 2n === 0n) r /= 2n;
  while (r % 5n === 0n) r /= 5n;
  if (r !== 1n) return `${ratioText(n, d)}…`;
  let k = 0, p = 1n;
  while ((n * p) % d !== 0n) { p *= 10n; k += 1; }
  const digitsStr = (n * p / d).toString().padStart(k + 1, '0');
  return k ? `${digitsStr.slice(0, -k)}.${digitsStr.slice(-k)}` : digitsStr;
}
/** 40 ÷ 주 근무일수 시간을 '6시간 40분' 으로(분이 정수일 때만) */
const fortyPerDay = (d) => (2400 % d === 0 ? `${Math.floor(2400 / d / 60)}시간${(2400 / d) % 60 ? ` ${(2400 / d) % 60}분` : ''}` : `${ratioText(40, d)}…시간`);
/** 1일 통상임금의 식과 설명(퇴직금·실업급여 공통). b = 엔진의 ordinaryDayBasis, entered = 넣은 하루 시간.
 *  식에는 반올림한 기준시간(166.86시간) 대신 계산식을 그대로 넣는다 — 손으로 다시 하면 같은 답이 나오게(최저임금 계산기와 같은 방식).
 *  1주 40시간으로 본 주 6일 × 6.67시간은 하루를 '(40 ÷ 6)' 으로 적는다(6.67 은 6시간 40분을 어림한 값이라).
 *  반환 { day: 식 안의 하루 시간('6.4' | '(40 ÷ 6)'), dayT: 글 안의 하루 시간, expr: '209시간' | '((32 + 6.4)시간 × 365 ÷ 7 ÷ 12)', bare, why } */
function ordinaryDayText(b, entered, daysPerWeek) {
  const W = qText(b.week);
  const snapDay = b.fullTime && b.snapped;
  const dayT = snapDay ? `40 ÷ ${daysPerWeek}` : qText(b.day);
  const day = snapDay ? `(${dayT})` : dayT;
  const holT = b.holidayHours === 0 ? '0' : b.holiday8 ? '8' : dayT;
  const oh = b.hours;
  const expr = oh.official ? `${oh.hours}시간` : `((${W} + ${holT})시간 × 365 ÷ 7 ÷ 12)`;
  const bare = oh.official ? `${oh.hours}` : `((${W} + ${holT}) × 365 ÷ 7 ÷ 12)`;
  const work = `주 ${daysPerWeek}일, 하루 ${entered}시간 근무`;
  // 5명 미만 사업장이라 8시간·40시간 한도가 없어 정한 시간이 모두 소정근로시간인 경우
  const NO_LIMIT = ' 상시 5명 미만 사업장이라 하루 8시간·1주 40시간 한도(근로기준법 제50조)가 적용되지 않아 정한 시간이 모두 소정근로시간이에요.';
  const overLimit = b.under5 && (entered > 8 || b.weeklyHours > 40);
  // 5명 미만 사업장에는 1주 40시간 한도가 없어 '통상 근로자' 의 1주 시간도 정해져 있지 않다 — 1주 40시간을 기준으로 본 것은 가정이라고 적는다
  const NO_COMPARATOR = ' 상시 5명 미만 사업장은 1주 40시간 한도(근로기준법 제50조)가 없어 통상 근로자의 1주 시간도 정해져 있지 않아요.';
  let why;
  if (b.fullTime) {
    // 흔한 주 5일 × 8시간은 한 문장으로
    if (oh.official && !b.holiday8) {
      why = `${work}라 1주 소정근로시간이 40시간이에요. 월 통상임금을 월 ${oh.hours}시간으로 나눠 시간급으로 바꾸고 하루 ${dayT}시간을 곱해요(근로기준법 시행령 제6조).`;
    } else {
      why = `${work}예요.`;
      why += snapDay
        ? ` 하루 ${entered}시간은 40 ÷ ${daysPerWeek} = ${fortyPerDay(daysPerWeek)}을 어림한 값이라 1주 소정근로시간을 40시간, 하루를 40 ÷ ${daysPerWeek}시간으로 계산해요.`
        : ` 1주 소정근로시간이 ${W}시간이에요.`;
      if (overLimit) why += `${NO_LIMIT} 그래서 통상 근로자의 1주 시간도 정해져 있지 않은데, 이 계산기는 1주 40시간 이상이면 통상 근로자로 봐요.`;
      // 주 6일·주 40시간이면 고용노동부 상담 사례(월~토 하루 6시간 40분 → 주휴 6시간 40분)를 함께 든다
      if (!b.holiday8) {
        why += ` 주휴시간은 하루치(${snapDay ? fortyPerDay(daysPerWeek) : `${dayT}시간`})예요(근로기준법 제55조, 시행령 제30조).`;
        if (daysPerWeek === 6) why += ' 고용노동부 상담 사례도 월~토 하루 6시간 40분 근무면 주휴를 6시간 40분으로 봐요.';
      }
      why += ` 월 통상임금을 ${oh.official ? `월 ${oh.hours}시간` : `(${W} + ${holT})시간 × 365 ÷ 7 ÷ 12 ≈ ${oh.hours}시간`}으로 나눠 시간급으로 바꾸고 하루 ${dayT}시간을 곱해요(근로기준법 시행령 제6조).`;
    }
  } else {
    const C = b.fullTimeDays;
    if (b.under5) {
      // 5명 미만: 통상 근로자의 1주 40시간·주 C일은 이 계산기의 가정이다(주 5일 미만·하루 8시간 초과면 다른 해석의 금액을 알림으로)
      // 하루 8시간 한도가 없다는 말은 1주 시간을 말할 때 먼저 한다 — 별표 2 의 1일 소정근로시간(7.992시간)을 말한 뒤에
      // '정한 시간이 모두 소정근로시간' 이라고 하면 서로 어긋나 보인다
      why = `${work}예요.${overLimit ? ` 하루 8시간 한도가 없어 넣은 하루 ${entered}시간이 모두 소정근로시간이라, 1주 소정근로시간이 ${W}시간이에요.` : ` 1주 소정근로시간이 ${W}시간이에요.`}${NO_COMPARATOR} 이 계산기는 같은 사업장 통상 근로자가 1주 40시간, 주 ${C}일 일한다고 봐요.`
        + ` 그러면 이 사람은 그보다 짧게 일하는 단시간근로자라, 1일 소정근로시간은 4주 소정근로시간을 그 기간 통상 근로자의 총 소정근로일수로 나눈 ${W} ÷ ${C} = ${dayT}시간이에요(근로기준법 시행령 별표 2).`;
    } else {
      why = `${work}예요. 1주 소정근로시간이 ${W}시간으로 통상 근로자(주 40시간)보다 짧은 단시간근로자라서, 1일 소정근로시간은 4주 소정근로시간을 그 기간 통상 근로자의 총 소정근로일수로 나눈 시간이에요(근로기준법 시행령 별표 2).`
        + ` 같은 사업장 통상 근로자가 주 ${C}일 일한다고 보고 ${W} ÷ ${C} = ${dayT}시간으로 계산해요.`;
    }
    why += b.holidayHours === 0 ? ' 1주 15시간 미만이라 주휴시간은 없어요.' : ` 주휴시간도 이 하루치(${holT}시간)예요.`;
    why += ` 시간급은 월 통상임금을 (주 ${W}시간 + 주휴 ${holT}시간) × 365 ÷ 7 ÷ 12 ≈ ${oh.hours}시간으로 나눈 금액이고, 끝수를 자르지 않고 계산에 넣어요(근로기준법 시행령 제6조).`;
  }
  return { day, dayT, expr, bare, why };
}
/** 1일 통상임금의 다른 해석(퇴직금·실업급여 공통) — 엔진을 그 해석으로 다시 돌려(rerun) 알림 문장을 만든다. 없으면 [].
 *  · 주 6일 단시간근로자: 이 계산기는 통상 근로자도 주 6일로 보지만, 통상 근로자가 주 5일이면 1일 소정근로시간은 1주 ÷ 5(별표 2).
 *  · 상시 5명 미만·주 5일 미만·하루 8시간 초과: 통상 근로자의 1주 시간이 정해져 있지 않아 1주 40시간 경계에서 결과가 뛴다
 *    (4 × 9.99 → 하루 7.992시간, 4 × 10 → 10시간). 단시간 쪽은 통상 근로자도 같은 날수로 일하는 경우(하루 = 넣은 시간),
 *    통상 쪽은 통상 근로자가 주 5일·더 길게 일하는 경우(단시간근로자, 하루 = 1주 ÷ 5)를 함께 보인다.
 *  · 주휴시간이 8시간이 아닌 통상 근로자(주 6일·주 40시간 등): 이 계산기는 주휴를 하루치로 보지만 8시간으로 계산하는 곳도 있다.
 *  dailyText(x) = 다시 돌린 결과의 1일 통상임금 글, amountOf(x) = 결과 금액, label = '퇴직금은' 처럼 */
function ordinaryAlternatives(b, daysPerWeek, rerun, dailyText, amountOf, mainAmount, label) {
  const out = [];
  // '1일 통상임금이 X원이에요. 퇴직금은 같아요.' 또는 '1일 통상임금이 X원이고, 퇴직금은 Y원이에요.'
  const result = (x) => (amountOf(x) === mainAmount ? `1일 통상임금이 ${dailyText(x)}이에요. ${label} 같아요.`
    : `1일 통상임금이 ${dailyText(x)}이고, ${label} ${won(amountOf(x))}이에요.`);
  if (b.partTime && b.fullTimeDays !== 5) {
    const x = rerun({ fullTimeDays: 5 });
    out.push(`같은 사업장 통상 근로자가 주 5일 일한다면 1일 소정근로시간은 ${qText(b.week)} ÷ 5 = ${qText(x.basis.day)}시간이라(근로기준법 시행령 별표 2) ${result(x)}`
      + ` 이 계산기는 주 ${daysPerWeek}일 일하는 사람의 통상 근로자도 주 ${daysPerWeek}일 일한다고 봤어요.`);
  }
  const longDay = b.under5 && daysPerWeek < 5 && b.weeklyHours / daysPerWeek > 8;
  if (longDay && b.partTime) {
    const x = rerun({ fullTimeDays: daysPerWeek });
    out.push(`상시 5명 미만 사업장은 통상 근로자의 1주 시간이 정해져 있지 않아요. 같은 사업장 통상 근로자도 주 ${daysPerWeek}일, 1주 ${qText(b.week)}시간 이하로 일한다면 이 사람은 단시간근로자가 아니어서 1일 소정근로시간이 넣은 하루 ${qText(x.basis.day)}시간 그대로예요. 그러면 ${result(x)}`
      + ' 이 계산기는 통상 근로자가 1주 40시간, 주 5일 일한다고 봤어요.');
  }
  if (longDay && b.fullTime) {
    const x = rerun({ assumePartTime: true });
    out.push(`상시 5명 미만 사업장은 통상 근로자의 1주 시간이 정해져 있지 않아요. 같은 사업장 통상 근로자가 주 5일 일하고 1주 소정근로시간이 이 사람보다 길다면 이 사람은 단시간근로자라 1일 소정근로시간이 ${qText(b.week)} ÷ 5 = ${qText(x.basis.day)}시간이에요(근로기준법 시행령 별표 2). 그러면 ${result(x)}`
      + ' 이 계산기는 1주 40시간 이상이면 통상 근로자로 봤어요.');
  }
  if (b.fullTime && b.holidayHours !== 0 && !b.holiday8 && b.holidayHours !== 8) {
    const x = rerun({ holiday8: true });
    out.push(`주휴시간을 하루치 대신 8시간으로 계산하는 곳도 있어요. 그러면 월 기준시간이 ${x.basis.hours.official ? '' : '약 '}${x.basis.hours.hours}시간이라 ${result(x)}`);
  }
  return out;
}
/** 넣은 값 줄의 임금 칸들(퇴직금·실업급여 공통) */
function wageFields(allFixed, monthlyWage, ordinaryMonthly, x) {
  return [
    ...(monthlyWage != null ? [['월 임금', won(monthlyWage)]] : []),
    ...(x.wagesSource === 'input' ? [['3개월 임금 총액', won(x.wages3m)]] : []),
    ['월 통상임금', allFixed ? `월 임금과 같음(${won(ordinaryMonthly)})` : won(ordinaryMonthly)],
  ];
}
function severance(inp, R) {
  const fx = fixedPayInputs(inp);
  const sevInput = { ...inp, monthlyWage: fx.monthlyWage, ordinaryMonthly: fx.ordinaryMonthly,
    dailyHours: inp.dailyHours ?? 8, daysPerWeek: inp.daysPerWeek ?? 5, under5: Boolean(inp.under5), fullTimeDays: null, holiday8: false };
  const s = E.severance(sevInput, R);
  // 체크 그대로인데 3개월 총액이 월 임금 칸과 크게 어긋나면(적은 쪽) 계산하지 않고 월 임금 칸에서 까닭을 말한다
  if (s.eligible) fixedMismatch(fx.allFixed, s, fx.ordinaryMonthly);
  const o = s.ordinary;
  const useOrd = s.baseFrom === 'ordinary';
  const tenure = s.years ? `${s.years}년 ${s.restDays}일` : `${s.restDays}일`;
  const avg = centsText(s.avgDailyCents);
  const ordTxt = centsText(o.dailyCents);
  const ot = ordinaryDayText(o.basis, s.dailyHours, s.daysPerWeek);
  // 1일 통상임금 = oN ÷ oD (엔진과 같은 정수 식: 월 × ratio)
  const oN = BigInt(o.monthly) * BigInt(o.basis.ratio.n), oD = BigInt(o.basis.ratio.d);
  const workTxt = `주 ${s.daysPerWeek}일, 하루 ${s.dailyHours}시간${s.under5 ? ', 상시 5명 미만 사업장' : ''}`;
  const NOT_YET = '1년 미만이라 평균임금은 계산하지 않았어요';
  // 상시 5명 미만 사업장 특례(근로자퇴직급여 보장법 부칙): 2010.12.1부터 적용, 2012.12.31까지 근무분은 50%, 그 전은 빼고 센다.
  // 2010.12.1 전에 입사했으면 계속근로기간도 2010.12.1부터
  const sm = s.small;
  const D2 = BigInt(s.countedDays2);
  const countTxt = `${comma(Math.floor(s.countedDays2 / 2))}${s.countedDays2 % 2 ? '.5' : ''}`;
  const SMALL_LAW = '근로자퇴직급여 보장법 부칙';
  const lateFrom = s.under5 && s.countFrom !== s.start;   // 2010.12.1 전 입사 — 계속근로기간을 2010.12.1부터 셌다
  // 2010.12.1 전에 그만뒀으면(퇴직일 ≤ 2010.12.1) '1년 미만' 이 아니라 퇴직금 제도가 적용되기 전이라 퇴직금이 없다
  const preSmall = lateFrom && s.retire <= s.countFrom;
  const SMALL_TENURE = '상시 5명 미만 사업장은 2010년 12월 1일부터 퇴직금 제도가 적용돼서, 그 전에 입사했으면 계속근로기간을 2010년 12월 1일부터 세요';
  const PRE_SMALL = '2010년 11월 30일까지만 일하고 그만둬서 퇴직금이 없어요. 상시 5명 미만 사업장은 2010년 12월 1일부터 퇴직금 제도가 적용됐어요';
  // 4주 평균 1주 소정근로시간 15시간 미만 — 근로자퇴직급여 보장법 제4조 제1항 단서(넣은 주 근무일수 × 하루 시간으로 본다)
  const H15 = '1주 소정근로시간이 15시간 미만이라 퇴직금이 없어요';
  // 지금은 15시간 미만이어도, 4주 평균 15시간 이상이던 기간은 계속근로기간에 든다(고용노동부 근로기준정책과-4361, 2015.9.10)
  const EARLIER15 = '예전에 주 15시간 이상 일한 기간이 1년 이상이면 그 기간의 퇴직금은 받을 수 있어요(4주 평균 1주 15시간 이상인 기간을 계속근로기간으로 쳐요).';
  const noReason = preSmall ? '2010.11.30까지 근무(상시 5명 미만 사업장)' : !s.eligibleTenure ? NOT_YET : s.under15 ? H15 : '';
  // 근거 문장 — 결과·알림·복사 글이 같은 말을 쓴다
  const LAW = '평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 해요(근로기준법 제2조 제2항). 고용노동부(근로기준정책과-579, 2023.2.22)와 법제처(법령해석 26-0209, 2026.5.26)도 퇴직금을 이렇게 계산한다고 봐요.';
  const ordDaily = ratioText(oN, oD);
  // 퇴직금에 세는 날수(5명 미만 특례가 없으면 재직일수) — 엔진과 같은 반나절 단위 정수 식
  const ordExact = ratioText(oN * 30n * D2, oD * 730n);
  const avgExact = ratioText(BigInt(s.total3) * 30n * D2, BigInt(s.periodDays) * 730n);
  const steps = [
    { name: '퇴직일', amount: dateLabel(s.retire), tag: '법', calc: `마지막 근무일 ${dateLabel(s.lastWork)}의 다음 날` },
    // 2010.12.1 전 입사자는 2010.12.1부터 센 1년이 까닭이라 그 말을 먼저 한다(달력으로 몇 년을 일했어도)
    { name: '재직일수', amount: `${comma(s.serviceDays)}일`, tag: '식', calc: `${dateLabel(s.start)}~${dateLabel(s.lastWork)} (달력으로 ${tenure})`,
      why: s.eligibleTenure ? '' : preSmall ? `${PRE_SMALL}(${SMALL_LAW}).`
        : lateFrom ? `${SMALL_TENURE}(${SMALL_LAW}). 그렇게 세면 계속근로 1년이 되지 않아 퇴직금이 생기지 않아요(근로자퇴직급여 보장법 제4조).`
          : '계속근로 1년이 되지 않아 퇴직금이 생기지 않아요(근로자퇴직급여 보장법 제4조).' },
  ];
  if (s.eligible && sm) {
    // '2013.1.1~2026.12.1 5,083일 + 2011.3.2~2012.12.31 671일 × 50%' (2010.11.30 이전 근무분은 뺀다). 하루뿐인 구간은 날짜 하나로
    const range = (a, b) => (a === b ? dateLabel(a) : `${dateLabel(a)}~${dateLabel(b)}`);
    const parts = [
      ...(sm.fullDays ? [`${range('2013-01-01', s.lastWork)} ${comma(sm.fullDays)}일`] : []),
      ...(sm.halfDays ? [`${range(s.countFrom, s.retire > '2013-01-01' ? '2012-12-31' : s.lastWork)} ${comma(sm.halfDays)}일 × 50%`] : []),
    ];
    // 넣은 날짜로 센 날수라 '식'(법령이 정한 값이 아니다). 부칙은 2010.12.1~2012.12.31 기간의 수준을 '100분의 50 이상' 으로 정해
    // (법률 제10967호 부칙 제8조 제2항 — 검색 요약으로 확인) 50%는 법이 정한 최소다
    steps.push({ name: '퇴직금에 세는 날수', amount: `${countTxt}일`, tag: '식',
      calc: parts.join(' + ') + (sm.excludedDays ? `, 2010.11.30 이전 ${comma(sm.excludedDays)}일은 빼요` : ''),
      why: `상시 5명 미만 사업장은 2010년 12월 1일부터 퇴직금 제도가 적용됐어요. 2010년 12월 1일부터 2012년 12월 31일까지 일한 기간은 법정 퇴직금의 50% 이상, 2013년 1월 1일부터는 100%를 줘야 해서 이 계산기는 그 기간을 법이 정한 최소인 50%로 쳐요. 2010년 11월 30일까지 일한 기간은 대상이 아니에요(${SMALL_LAW}). 그동안 상시 5명 이상이던 기간이 있으면 그 기간은 100%예요.` });
  }
  if (s.eligible) {
    const extra = (s.bonus3 ? ` + 상여금 3/12 ${won(s.bonus3)}` : '') + (s.leave3 ? ` + 연차수당 3/12 ${won(s.leave3)}` : '');
    steps.push(
      { name: '평균임금 기간', amount: `${s.periodDays}일`, tag: '법', calc: `${dateLabel(s.periodStart)}~${dateLabel(s.periodEnd)} (퇴직일 전 3개월)` },
      wagesStep(s),
      ...(extra ? [{ name: '3개월 임금 총액', amount: won(s.total3), tag: '식', calc: `임금 ${won(s.wages3m)}${extra}` }] : []),
      { name: '1일 평균임금', amount: `${avg}원`, tag: '식', calc: `${won(s.total3)} ÷ ${s.periodDays}일 → 소수 둘째 자리까지(버림)`,
        why: '보여 주기만 하는 값이에요. 퇴직금은 버리지 않은 값으로 계산해요.' },
      // 주 5일 × 8시간이면 '월 통상임금 3,000,000원 × 8시간 ÷ 209시간 = 114,832.535원'(예전과 같은 식)
      { name: '1일 통상임금', amount: `${ordTxt}원`, tag: '식', calc: `월 통상임금 ${won(o.monthly)} × ${ot.day}시간 ÷ ${ot.expr} = ${ordDaily}원${ordDaily !== ordTxt ? ' → 소수 둘째 자리까지(버림)' : ''}`,
        why: ot.why },
      { name: '퇴직금 계산에 쓰는 하루 임금', amount: useOrd ? '1일 통상임금' : '1일 평균임금', tag: '법',
        calc: `1일 평균임금 ${avg}원과 1일 통상임금 ${ordTxt}원 중 큰 금액`,
        why: useOrd ? `1일 통상임금이 더 커서 통상임금으로 계산해요. ${LAW}` : s.baseFrom === 'same' ? '두 금액이 같아요.' : '평균임금이 더 커서 평균임금으로 계산해요.' },
      { name: '퇴직금', amount: won(s.amount), tag: '식', total: true,
        calc: useOrd
          ? `${won(o.monthly)} × ${ot.day} ÷ ${ot.bare} × 30일 × ${countTxt}일 ÷ 365 = ${ordExact}원 → 원 미만 버림`
          : `${won(s.total3)} × 30일 × ${countTxt}일 ÷ (${s.periodDays}일 × 365) = ${avgExact}원 → 원 미만 버림`,
        why: `세금을 빼기 전 금액이에요. 하루 임금을 미리 버리지 않고 끝에서 한 번만 원 미만을 버렸어요. ${ROUNDING_NOTE}` },
    );
  } else if (s.eligibleTenure) {
    // 넣은 값으로 한 셈이라 '식'(법령이 정한 값이 아니다). 근거 조문은 why 에
    steps.push({ name: '퇴직금', amount: won(0), tag: '식', total: true, calc: `주 ${s.daysPerWeek}일 × 하루 ${s.dailyHours}시간 = 1주 ${s.weeklyHours}시간`,
      why: `1주 소정근로시간이 15시간 미만이라 퇴직금이 생기지 않아요(근로자퇴직급여 보장법 제4조 제1항 단서). 법은 4주 평균으로 봐요. ${EARLIER15}` });
  } else {
    steps.push({ name: '퇴직금', amount: won(0), tag: '법', total: true,
      calc: preSmall ? '2010.11.30까지 근무(상시 5명 미만 사업장)' : lateFrom ? '2010.12.1부터 1년 미만' : '1년 미만 근무',
      why: preSmall ? '퇴직금이 없어 평균임금은 계산하지 않았어요. 일한 동안 상시 5명 이상이던 사업장이었다면 체크를 풀고 계산하세요.' : `${NOT_YET}.` });
  }
  // 알림: 통상임금으로 계산했으면 평균임금 기준 금액과 반대 판결을 함께(회사가 평균임금으로 계산했을 때 차이를 알 수 있게)
  const altNote = s.eligible && useOrd
    ? `평균임금으로만 계산하면 ${won(s.amountAverage)}이에요. 이 계산기가 따른 고용노동부(근로기준정책과-579)·법제처(법령해석 26-0209) 해석과 달리 대구지방법원 2024나318050 판결(2025.8.21)은 평균임금이 평소 임금을 제대로 반영하면 통상임금이 더 많다는 이유만으로는 통상임금을 쓸 수 없다고 봤어요. 회사가 평균임금으로 계산했다면 이 차이(${won(s.amount - s.amountAverage)})를 두고 다툼이 생길 수 있어요.` : '';
  // 체크 그대로인데 상여금을 넣었으면: 정기상여금이면 통상임금에 들어간다(대법원 2024.12.19 2020다247190(재직 조건)·2023다302838(근무일수 조건) 전원합의체)
  const bonusNote = s.eligible && fx.allFixed && s.bonus3 > 0
    ? '연간 상여금이 정기상여금(정해진 때 정해진 금액을 주는 상여금)이면 통상임금에도 들어가요(대법원 2024.12.19 선고 2020다247190, 2023다302838 전원합의체). 그렇다면 체크를 풀고 월 통상임금에 상여금의 1/12을 더해 넣으세요. 지금은 월 임금만 통상임금으로 봤어요.' : '';
  // 주 40시간보다 짧게 일하면 퇴직금 대상(4주 평균 15시간 이상)인지 넣은 시간으로 봤다고 적는다
  const hoursNote = s.eligible && s.weeklyHours < 40
    ? `넣은 근무 시간(주 ${s.daysPerWeek}일, 하루 ${s.dailyHours}시간)으로 1주 소정근로시간이 ${s.weeklyHours}시간이라 퇴직금 대상이라고 봤어요. 법은 4주 평균 1주 15시간 이상인지로 봐요(근로자퇴직급여 보장법 제4조 제1항).` : '';
  // 1일 통상임금의 다른 해석(통상 근로자의 주 근무일수, 주휴시간) — 같은 입력으로 엔진을 다시 돌려 금액이 달라지면 함께 보인다
  const alts = s.eligible ? ordinaryAlternatives(o.basis, s.daysPerWeek, (over) => {
    const x = E.severance({ ...sevInput, ...over }, R);
    return { ...x, basis: x.ordinary.basis };
  }, (x) => `${centsText(x.ordinary.dailyCents)}원`, (x) => x.amount, s.amount, '퇴직금은') : [];
  // 상시 5명 미만 사업장 특례로 줄인 경우: 전 기간 100%면 얼마인지(그동안 5명 이상이던 기간이 있으면 그 기간은 100%)
  const smallOld = s.eligible && sm && sm.amountFull !== s.amount
    ? `상시 5명 미만 사업장이라 2010년 12월부터 2012년 12월까지 일한 기간은 법이 정한 최소인 50%로${sm.excludedDays ? ', 그 전 기간은 빼고' : ''} 계산했어요(${SMALL_LAW}). 일한 동안 상시 5명 이상이던 기간이 있으면 그 기간은 100%라 더 많아요. 전 기간을 100%로 세면 ${won(sm.amountFull)}이에요.` : '';
  const notes = s.eligible ? [
    ...(hoursNote ? [hoursNote] : []),
    ...fixedSourceNotes(fx.allFixed, s, fx.ordinaryMonthly, '1일 통상임금'),
    ...(bonusNote ? [bonusNote] : []),
    ...(altNote ? [altNote] : []),
    ...alts,
    ...(smallOld ? [smallOld] : []),
  ] : [];
  return {
    key: 'severance',
    caption: `퇴직일 ${dateLabel(s.retire)} 기준, 세금 빼기 전 금액이에요.`,
    title: '퇴직금 계산 결과', subtitle: `재직 ${tenure}, 세금 빼기 전`, note: DISCLAIM,
    fields: [['입사일', dateLabel(s.start)], ['퇴직일', dateLabel(s.retire)], ['재직일수', `${comma(s.serviceDays)}일`],
      ...(s.eligible ? [['평균임금 기간', `${s.periodDays}일`]] : []),
      ...wageFields(fx.allFixed, fx.monthlyWage, fx.ordinaryMonthly, s), ['근무', workTxt]],
    groups: s.eligible ? [
      { name: '하루 임금', rows: [
        { label: '3개월 임금', basis: s.wagesSource === 'input' ? '직접 넣은 금액' : `${dateLabel(s.periodStart)}~${dateLabel(s.periodEnd)}`, amount: s.wages3m },
        { label: '상여금 3/12', basis: '연간 상여금 × 3 ÷ 12', amount: s.bonus3 },
        { label: '연차수당 3/12', basis: '연간 연차수당 × 3 ÷ 12', amount: s.leave3 },
        { label: '1일 평균임금', basis: `${won(s.total3)} ÷ ${s.periodDays}일`, amount: null, text: `${avg}원` },
        { label: '1일 통상임금', basis: `월 ${won(o.monthly)} × ${ot.day}시간 ÷ ${ot.expr}`, amount: null, text: `${ordTxt}원` },
        { label: '퇴직금에 쓰는 하루 임금', basis: `둘 중 큰 금액(${useOrd ? '통상임금' : '평균임금'})`, amount: null, text: `${useOrd ? ordTxt : avg}원`, kind: 'sum' },
      ] },
      { name: '퇴직금', rows: [
        // 2010.12.1 전 입사자는 그 전 기간을 뺐다고 함께 적는다('2012년까지 50%' 만 쓰면 2005~2010년도 50%로 읽힌다)
        { label: '퇴직금(세전)', basis: `하루 임금 × 30 × ${countTxt}일 ÷ 365${!sm ? '' : sm.excludedDays ? '(2010.12~2012.12 50%, 그 전 제외)' : '(2012년까지 50%)'}`, amount: s.amount, kind: 'sum' },
      ] },
    ] : [
      { name: '퇴직금', rows: [
        { label: '퇴직금(세전)', basis: noReason, amount: 0, kind: 'sum' },
      ] },
    ],
    net: { label: s.eligible ? '퇴직금' : '퇴직금 없음', amount: s.amount, unit: '원',
      sub: s.eligible ? `세금 빼기 전 금액이에요.${useOrd ? ' 1일 통상임금으로 계산했어요.' : ''}${!sm ? ''
        : sm.excludedDays ? ' 상시 5명 미만 사업장이라 2010년 11월까지 일한 기간은 빼고, 2010년 12월부터 2012년까지는 50%로 계산했어요.'
          : ' 상시 5명 미만 사업장이라 2012년까지 일한 기간은 50%로 계산했어요.'}`
        : s.eligibleTenure ? '4주 평균 1주 15시간 이상 일하면 생겨요'
          : preSmall ? '2010년 11월 30일까지만 일하고 그만둬 퇴직금 제도가 적용되지 않았어요'
            : lateFrom ? '2010년 12월 1일부터 센 계속근로가 1년이 되면 생겨요' : '계속근로 1년이 되면 생겨요',
      check: s.eligible ? `1년 치(30일분) ${won(s.yearPay)}` : '', warn: !s.eligible },
    after: s.eligible ? '회사는 퇴직한 날부터 14일 안에 퇴직금을 줘야 해요. 늦으면 연 20%의 지연이자가 붙어요.'
      : s.eligibleTenure ? `4주 평균 1주 소정근로시간이 15시간 이상이면 퇴직금이 생겨요. ${EARLIER15}`
        : preSmall ? `${PRE_SMALL}(${SMALL_LAW}). 일한 동안 상시 5명 이상이던 사업장이었다면 체크를 풀고 계산하세요.`
          : lateFrom ? `${SMALL_TENURE}. 그날부터 같은 회사에서 1년을 채우면 퇴직금이 생겨요.` : '같은 회사에서 1년을 채우면 퇴직금이 생겨요.',
    summary: s.eligible ? `퇴직금 ${won(s.amount)}(세전), 재직 ${comma(s.serviceDays)}일`
      : s.eligibleTenure ? `${H15}.` : preSmall ? `${PRE_SMALL}.`
        : lateFrom ? '2010년 12월 1일부터 센 계속근로가 1년 미만이라 퇴직금이 없어요. 평균임금은 계산하지 않았어요' : `계속근로 1년 미만이라 퇴직금이 없어요. ${NOT_YET}`,
    notes,
    steps,
    // 복사 글: 한 줄에 괄호를 겹치지 않는다. 통상임금으로 계산했으면 근거를 마지막 줄에
    copy: `[Walapp 퇴직금, 참고용]\n${dateLabel(s.start)} 입사 · ${dateLabel(s.lastWork)} 마지막 근무(재직 ${comma(s.serviceDays)}일) · 주 ${s.daysPerWeek}일 하루 ${s.dailyHours}시간${s.under5 ? ' · 상시 5명 미만 사업장' : ''}\n`
      + (s.eligible
        ? `1일 평균임금 ${avg}원 · 1일 통상임금 ${ordTxt}원(월 통상임금 ${won(o.monthly)})\n`
          + `퇴직금(세전) ${won(s.amount)}` + (useOrd ? ` · 1일 통상임금 기준, 평균임금 기준이면 ${won(s.amountAverage)}` : '')
          + (sm ? `\n상시 5명 미만 사업장: 2010.12.1~2012.12.31 근무분 50%, 그 전 근무분 제외, 퇴직금에 세는 날수 ${countTxt}일${sm.amountFull !== s.amount ? `, 전 기간 100%면 ${won(sm.amountFull)}` : ''} · 근로자퇴직급여 보장법 부칙` : '')
          + (useOrd ? '\n근거: 근로기준법 제2조 제2항, 고용노동부 근로기준정책과-579, 법제처 법령해석 26-0209' : '')
        : s.eligibleTenure ? `${H15}(근로자퇴직급여 보장법 제4조 제1항 단서).`
          : preSmall ? `2010.11.30까지만 일하고 그만둬 퇴직금이 없어요(상시 5명 미만 사업장은 2010.12.1부터 적용, ${SMALL_LAW})`
            : lateFrom ? `2010.12.1부터 센 계속근로가 1년 미만이라 퇴직금이 없어요(상시 5명 미만 사업장, ${SMALL_LAW})` : `계속근로 1년 미만이라 퇴직금이 없어요(${NOT_YET})`),
  };
}

// ── 연차 ─────────────────────────────────────────────────────────────────
function leave(inp, R) {
  // 통상임금은 비워도 되는 칸이다. 0을 넣어도 비운 것과 같이 본다('금액을 넣어 주세요' 라고 막지 않게)
  const wageType = inp.wageType !== 'none' && inp.wage === 0 ? 'none' : inp.wageType;
  if (wageType === 'monthly') needPlausible(inp.wage, 100_000, 'wage');
  else if (wageType === 'hourly') needPlausible(inp.wage, 1_000, 'wage', E.minimumWage(R, +String(inp.asOfDate ?? '').slice(0, 4) || +E.todayKST().slice(0, 4)).hourly);
  const a = E.annualLeave({
    startDate: inp.startDate, asOfDate: inp.asOfDate, used: inp.used, dailyHours: inp.dailyHours, daysPerWeek: inp.daysPerWeek ?? 5,
    hourly: wageType === 'hourly' ? inp.wage : null,
    monthlyOrdinary: wageType === 'monthly' ? inp.wage : null,
  }, R);
  const span = `${a.years ? `${a.years}년 ` : ''}${a.months % 12}개월`;
  const days = (d) => `${+(+d).toFixed(2)}일`;
  const ruleTxt = a.kind === 'none'
    ? `1주 소정근로시간 ${a.weeklyHours}시간: 15시간 미만이라 연차 규정이 적용되지 않아요`
    : a.kind === 'monthly'
      ? `입사 첫해: 한 달 개근마다 1일(지금까지 ${a.months}개월, 최대 11일)`
      : `근속 ${a.years}년: 기본 15일${a.base > 15 ? ` + 가산 ${a.base - 15}일(첫 1년 뒤 2년마다 1일)` : ''}${a.base === 25 ? ', 최대 25일' : ''}`;
  const pt = a.partTime && a.kind !== 'none';   // 단시간근로자 — 연차를 시간으로 센다(시행령 별표 2)
  // ÷ 40 × 8 = ÷ 5 = 일수 × (백분의 일 시간) ÷ 500. 소수 셋째 자리까지 생길 수 있어 정수로 정확히 보인다
  // (toFixed(2) 로 자르면 1일 × 20.01 ÷ 5 = 4.002 가 4 가 되어 '4시간 → 올려서 5시간' 처럼 보였다).
  const rawNum = a.base * Math.round(a.weeklyHours * 100);
  // 입사 첫해는 한 달 개근마다 1일씩 따로 생긴다. 엔진은 지금까지 생긴 날수를 합쳐 한 번만 1시간 미만을 올린다(별표 2 를
  // 누적 일수에 적용). 달마다 생기는 1일에 따로 올려야 하는지는 고용노동부 자료로 확인하지 못해, 그렇게 세면 얼마인지 함께 보인다.
  const perMonthH = Math.ceil(Math.round(a.weeklyHours * 100) / 500);
  const monthlyEach = pt && a.kind === 'monthly' && perMonthH * a.base !== a.totalHours
    ? ` 지금까지 생긴 ${a.base}일을 합쳐 한 번 올렸어요. 달마다 1시간 단위로 올려 세면 ${perMonthH * a.base}시간이에요(${a.base}개월 × ${perMonthH}시간). 회사 규정이나 고용노동부 해석에 따라 다를 수 있어요.` : '';
  const ptTxt = pt ? `주 ${a.weeklyHours}시간 근무라 시간으로 비례해요: ${a.base}일 × ${a.weeklyHours} ÷ 40 × 8시간 = ${ratioText(rawNum, 500)}시간`
    + (rawNum % 500 ? ` → 1시간 미만 끝수는 1시간으로 쳐서 ${a.totalHours}시간` : '') + '이에요.' + monthlyEach : '';
  // 남은 시간 — 하루 시간이 7.33처럼 홀수 백분의 일이고 반차를 쓰면 60.005시간처럼 셋째 자리가 생긴다
  const leftH = (h) => `${ratioText(Math.round(h * 1000), 1000)}시간`;
  const curTxt = pt ? `${hoursText(a.totalHours)}(${days(a.current)})` : days(a.current);
  const unusedTxt = pt ? `${leftH(a.unusedHours)}(${days(a.unused)})` : days(a.unused);
  const steps = [
    { name: '근속 기간', amount: span, tag: '식', calc: `${dateLabel(a.start)}~${dateLabel(a.asOf)}` },
    { name: '지금 연차', amount: pt ? hoursText(a.totalHours) : days(a.current), tag: '법', calc: ruleTxt,
      why: ptTxt || (a.kind === 'annual' ? '1년 동안 80% 이상 출근했다고 보고 계산했어요.' : a.kind === 'monthly' ? '한 달을 개근할 때마다 생겨요.' : '') },
    { name: '남은 연차', amount: pt ? leftH(a.unusedHours) : days(a.unused), tag: '식',
      calc: pt ? `${hoursText(a.totalHours)} − 쓴 ${a.used}일 × ${a.dailyHours}시간` : `${days(a.current)} − 쓴 연차 ${a.used}일` },
  ];
  // 월 통상임금 → 시간당 통상임금: 월 통상임금 산정 기준시간(근로기준법 시행령 제6조 제2항 제4호). 주 40시간 이상은 209시간,
  // 단시간근로자는 (1주 소정 + 주휴) × 365 ÷ 7 ÷ 12 를 반올림하지 않고 그대로 — 실업급여·최저임금 계산기와 같은 값(엔진 ordinaryHours).
  // 식에도 반올림한 시간(104.29) 대신 식을 그대로 적어, 손으로 다시 하면 같은 답이 나오게 한다.
  const oh = a.ordinaryHours;
  const ohC = Math.min(Math.round(a.weeklyHours * 100), 4000);
  const ohExpr = !oh ? '' : oh.official ? `${oh.hours}시간` : `((${ohC / 100} + ${a.weeklyHours >= 15 ? +(ohC / 500).toFixed(3) : 0})시간 × 365 ÷ 7 ÷ 12)`;
  const u2 = BigInt(Math.round(a.unusedHours * 200));     // 남은 시간 × 200 (반차로 0.005시간이 남을 수 있다)
  const cut = (x, n) => (x !== comma(n) ? ' → 원 미만 버림' : '');
  if (a.dailyOrdinary != null && a.kind !== 'none') {
    const om = wageType === 'monthly' ? BigInt(inp.wage) : null;
    // 시간당 통상임금(분자 ÷ 분모) — 월급이면 월 × 분모 ÷ 분자, 시급이면 그대로
    const [hn, hd] = om != null ? [om * BigInt(oh.den), BigInt(oh.num)] : [BigInt(inp.wage), 1n];
    if (a.partTime) {
      const hx = ratioText(hn, hd);
      steps.push({ name: '시간당 통상임금', amount: won(Math.floor(a.hourly)), tag: '식',
        calc: om != null ? `월 통상임금 ${won(inp.wage)} ÷ ${ohExpr} = ${hx}원${cut(hx, Math.floor(a.hourly))}` : `시급 ${won(inp.wage)}`,
        why: om != null ? '연차수당은 원 미만을 버리기 전 시간당 통상임금으로 계산해요.' : '' });
      const px = ratioText(hn * u2, hd * 200n);
      steps.push({ name: '연차수당', amount: won(a.leavePay), tag: '식', total: true,
        calc: om != null ? `월 통상임금 ${won(inp.wage)} × 남은 ${leftH(a.unusedHours)} ÷ ${ohExpr} = ${px}원${cut(px, a.leavePay)}`
          : `시급 ${won(inp.wage)} × 남은 ${leftH(a.unusedHours)} = ${px}원${cut(px, a.leavePay)}`,
        why: '회사가 연차 사용 촉진 절차를 밟았다면 수당이 없을 수 있어요.' });
    } else {
      const dx = ratioText(hn * BigInt(Math.round(a.dailyHours * 100)), hd * 100n);
      steps.push({ name: '1일 통상임금', amount: won(a.dailyOrdinary), tag: '식',
        calc: om != null ? `월 통상임금 ${won(inp.wage)} ÷ ${ohExpr} × ${a.dailyHours}시간 = ${dx}원${cut(dx, a.dailyOrdinary)}`
          : `시급 ${won(inp.wage)} × ${a.dailyHours}시간${cut(dx, a.dailyOrdinary)}` });
      steps.push({ name: '연차수당', amount: won(a.leavePay), tag: '식', total: true,
        calc: `${won(a.dailyOrdinary)} × ${days(a.unused)}${a.leavePay !== a.dailyOrdinary * a.unused ? ' → 원 미만 버림' : ''}`,
        why: '회사가 연차 사용 촉진 절차를 밟았다면 수당이 없을 수 있어요.' });
    }
  }
  // 다음에 생기는 연차 — 단시간근로자는 통상근로자 일수가 아니라 비례한 시간으로
  const nextTxt = pt ? `${hoursText(a.nextHours)}(하루 ${a.dailyHours}시간으로 ${days(a.nextHours / a.dailyHours)})` : `${a.nextDays}일`;
  const after = a.kind === 'none'
    ? '1주 소정근로시간이 15시간 이상이 되면 연차가 생겨요.'
    : `${dateLabel(a.nextGrant)}부터 ${nextTxt}이 새로 생겨요(그날까지 근로관계가 이어져 있어야 해요).`;
  return {
    key: 'leave',
    caption: `입사일 기준으로 ${dateLabel(a.asOf)}에 계산했어요.`,
    title: '연차 계산 결과', subtitle: `${dateLabel(a.asOf)} 기준, 입사일 기준 계산`, note: DISCLAIM, colHead: '일수·금액',
    fields: [['입사일', dateLabel(a.start)], ['기준일', dateLabel(a.asOf)], ['근속', span], ['근무', `주 ${a.daysPerWeek}일, 하루 ${a.dailyHours}시간`]],
    groups: [
      { name: '연차', rows: [
        { label: a.kind === 'monthly' ? '첫해 연차' : a.kind === 'none' ? '연차' : `${a.years + 1}년 차 연차`, basis: a.kind === 'monthly' ? '한 달 개근마다 1일' : a.kind === 'none' ? '주 15시간 미만' : a.partTime ? `${a.base}일을 시간으로 비례` : '근로기준법 제60조', amount: null, text: pt ? hoursText(a.totalHours) : days(a.current) },
        { label: '쓴 연차', basis: '입력값', amount: null, text: `${a.used}일`, kind: 'minus' },
        { label: '남은 연차', basis: '', amount: null, text: pt ? leftH(a.unusedHours) : days(a.unused), kind: 'sum' },
      ] },
      ...(a.leavePay != null && a.kind !== 'none' ? [{ name: '연차수당', rows: [
        a.partTime
          ? { label: '시간당 통상임금', basis: wageType === 'monthly' ? `월 ${won(inp.wage)} ÷ ${ohExpr}` : '시급', amount: Math.floor(a.hourly) }
          : { label: '1일 통상임금', basis: wageType === 'monthly' ? `월 ${won(inp.wage)} ÷ ${ohExpr} × ${a.dailyHours}시간` : `시급 × ${a.dailyHours}시간`, amount: a.dailyOrdinary },
        { label: '연차수당', basis: a.partTime ? `× 남은 ${leftH(a.unusedHours)}` : `× 남은 ${days(a.unused)}`, amount: a.leavePay, kind: 'sum' },
      ] }] : []),
    ],
    // 단시간근로자는 큰 숫자를 시간으로 — 일수로 바꾸면 12.83일처럼 소수가 되고, 법도 시간으로 준다
    net: { label: '지금 연차', amount: pt ? a.totalHours : a.current, unit: pt ? '시간' : '일',
      sub: a.kind === 'none' ? '주 15시간 미만이라 연차가 없어요' : a.leavePay != null ? `남은 연차를 수당으로 받으면 ${won(a.leavePay)}` : `남은 연차 ${unusedTxt}`,
      check: pt ? `하루 ${a.dailyHours}시간으로 치면 ${days(a.current)}` : ruleTxt, warn: a.kind === 'none' },
    after,
    summary: `지금 연차 ${curTxt}, 남은 연차 ${unusedTxt}${a.leavePay != null && a.kind !== 'none' ? `, 연차수당 ${won(a.leavePay)}` : ''}`,
    notes: [],
    steps,
    copy: `[Walapp 연차, 참고용]\n입사 ${dateLabel(a.start)} · ${dateLabel(a.asOf)} 기준 · 주 ${a.daysPerWeek}일 하루 ${a.dailyHours}시간\n지금 연차 ${curTxt} · 남은 연차 ${unusedTxt}` + (a.leavePay != null && a.kind !== 'none' ? `\n연차수당 ${won(a.leavePay)}` : ''),
  };
}

// ── 실업급여 ─────────────────────────────────────────────────────────────
export const RULE_LABEL = { raw: '60% 그대로', floor: '하한', cap: '상한', 'floor-over-cap': '하한(상한보다 높음)' };
function unemployment(inp, R) {
  // 체크 상자 '월 임금이 모두 매달 고정으로 받는 돈이에요'(기본 체크)면 월 통상임금 = 월 임금. 풀면 월 통상임금을 꼭 넣는다(퇴직금과 같은 규칙)
  const fx = fixedPayInputs(inp);
  const allFixed = fx.allFixed;
  const unInput = { ...inp, monthlyWage: fx.monthlyWage, ordinaryMonthly: fx.ordinaryMonthly, daysPerWeek: inp.daysPerWeek ?? 5,
    floorHours: inp.floorHours ?? null, under5: Boolean(inp.under5), fullTimeDays: null, holiday8: false };
  const u = E.unemployment(unInput, R);
  // 체크 그대로인데 3개월 총액이 월 임금 칸으로 센 금액보다 10% 넘게 적으면 계산하지 않는다(퇴직금과 같은 규칙)
  fixedMismatch(allFixed, u, u.ordinaryMonthly);
  // 3개월 임금 총액을 직접 넣었는데 체크 그대로: 통상임금의 출처(월 임금 칸)를 밝히고, 크게 다르면 경고한다
  const srcNotes = fixedSourceNotes(allFixed, u, u.ordinaryMonthly, '1일 통상임금');
  const ruleTxt = { raw: '기초일액의 60% 그대로', floor: '하한 적용', cap: '상한 적용', 'floor-over-cap': '하한 적용(하한이 상한보다 높아요)' }[u.rule];
  // 복사 글은 '하루 68,480원(…)' 처럼 괄호 안에 들어가서 괄호를 겹치지 않는 말로
  const ruleCopy = { raw: '기초일액의 60% 그대로', floor: '하한 적용', cap: '상한 적용', 'floor-over-cap': '하한 적용, 하한이 상한보다 높음' }[u.rule];
  const baseWhy = { ordinary: '통상임금이 더 커서 통상임금으로 계산했어요(고용보험법 제45조 제2항).',
    average: '평균임금이 더 커서 평균임금으로 계산했어요.', same: '두 금액이 같아요.' }[u.baseFrom];
  const oh = u.ordinaryHours;
  // 1일 통상임금의 하루 시간·주휴·월 기준시간 식과 설명 — 퇴직금과 같은 함수(ordinaryDayText). 단시간근로자의 하루 시간은
  // 1주 소정 ÷ 통상 근로자의 주 근무일수(시행령 별표 2), 5명 미만 사업장이면 8시간·40시간 한도가 없다고 적는다
  const ot = u.ordinaryBasis ? ordinaryDayText(u.ordinaryBasis, u.enteredHours, u.daysPerWeek) : null;
  const ohExpr = ot ? ot.expr : '';
  const ordExact = ot ? ratioText(BigInt(u.ordinaryMonthly) * BigInt(u.ordinaryBasis.ratio.n), BigInt(u.ordinaryBasis.ratio.d)) : '';
  // 하한의 시간: '하한액 계산용 1일 소정근로시간'(넣었으면) 또는 하루 소정근로시간. 소수면 올려 정수로, 8시간까지(급여기초임금일액 산정규정 제3조).
  // 넣은 시간과 다르면 둘 다 보인다
  const src = u.floorSource;
  const srcName = u.floorHours != null ? '하한액 계산용 1일 소정근로시간' : '하루 소정근로시간';
  const floorRounded = src !== u.hoursForFloor;
  const floorHoursTxt = floorRounded ? `${src}시간 → ${u.hoursForFloor}시간` : `${u.hoursForFloor}시간`;
  const srcLabel = u.floorHours != null ? `${srcName}(고용보험법 시행규칙 제91조의2)` : srcName;
  const floorWhy = !floorRounded ? (u.floorHours != null ? `${srcLabel}으로 계산해요.` : '')
    : src > 8 ? `${srcLabel}은 8시간까지만 쳐요(${src}시간 → 8시간).`
      : `${srcLabel} ${src}시간 → ${u.hoursForFloor}시간: 소수점 이하는 올려 정수 시간으로 계산해요(급여기초임금일액 산정규정 제3조).`;
  const steps = [
    { name: '평균임금 기간', amount: `${u.periodDays}일`, tag: '법', calc: `${dateLabel(u.periodStart)}~${dateLabel(u.periodEnd)} (이직일 이전 3개월)` },
    wagesStep(u),
    { name: '1일 평균임금', amount: won(u.avgDaily), tag: '식', calc: `${won(u.wages3m)} ÷ ${u.periodDays}일 → 원 미만 버림` },
    ...(u.ordinaryDaily != null ? [
      { name: '1일 통상임금', amount: won(u.ordinaryDaily), tag: '식',
        calc: `월 통상임금 ${won(u.ordinaryMonthly)} × ${ot.day}시간 ÷ ${ohExpr} = ${ordExact}원${ordExact !== comma(u.ordinaryDaily) ? ' → 원 미만 버림' : ''}`, why: ot.why },
      { name: '기초일액', amount: won(u.base), tag: '법',
        calc: `1일 평균임금 ${won(u.avgDaily)}과 1일 통상임금 ${won(u.ordinaryDaily)} 중 큰 금액`, why: baseWhy },
    ] : []),
    { name: '기초일액의 60%', amount: won(u.raw), tag: '식', calc: `${won(u.base)} × 60% → 원 미만 버림`,
      why: '원 미만을 버리는 순서에 따라 고용센터 산정과 1원 정도 다를 수 있어요.' },
    { name: '하한액', amount: won(u.floor), tag: '법', calc: `최저임금 ${won(u.minimumHourly)} × 80% × ${u.hoursForFloor}시간`, why: floorWhy },
    { name: '상한액', amount: won(u.cap), tag: '법', calc: `${u.ym.slice(0, 4)}년 이직자 기준${u.provisional ? '(발표 전, 직전 값)' : ''}` },
    { name: '하루 구직급여', amount: won(u.daily), tag: '식', calc: ruleTxt },
    { name: '받는 날수', amount: `${u.days}일`, tag: '표', calc: `${u.older ? '50세 이상·장애인' : '50세 미만'}, 고용보험 ${u.insuredLabel}` },
    { name: '총액', amount: won(u.total), tag: '식', total: true, calc: `${won(u.daily)} × ${u.days}일`,
      why: '처음 7일은 대기 기간이라 지급되지 않지만, 받는 날수는 줄지 않아요.' },
  ];
  const notes = [
    ...srcNotes,
    // 고용보험법 제10조 제2항: 65세 이후에 새로 고용된 사람에게는 실업급여(제4장)를 적용하지 않는다. 입사 시점을 묻지 않으므로 계산은 막지 않는다
    ...(inp.age >= 65 ? ['65세 이후에 새로 입사했다면 실업급여 대상이 아니에요(고용보험법 제10조 제2항). 65세 전부터 같은 회사에서 고용보험을 유지하며 계속 일했다면 받을 수 있어요.'] : []),
    // 고용보험법 개정(법률 제21473호, 2026.3.17 공포, 구직급여 부분은 2028.1.1 시행): 2028년부터 이직하는 사람은
    // 이직 전 1년간 보수로 계산한다. 이 계산기는 아직 지금 방식(이직 전 3개월 평균임금)만 안다.
    ...(u.ym >= '2028-01' ? ['2028년 1월 1일 이후 이직하면 구직급여를 이직 전 1년간 받은 보수로 계산하도록 법이 바뀌어요(고용보험법 2026.3.17 개정). 이 결과는 지금 방식(이직 전 3개월 평균임금)으로 계산한 참고값이에요.'] : []),
    ...rateNotes(R, u.ym, ['unemployment']),
    // 이직한 해의 최저임금이 자료에 아직 없으면 하한을 직전 해 최저임금으로 계산했다(결과의 '하한액' 줄만으로는 알 수 없다)
    ...(u.minimumAssumed ? [mwAssumedText(+u.ym.slice(0, 4), u.minimumHourly, R).note] : []),
    // 1일 통상임금의 다른 해석(통상 근로자의 주 근무일수, 주휴시간) — 같은 입력으로 다시 돌려 총액이 달라지면 함께 보인다
    ...(u.ordinaryBasis ? ordinaryAlternatives(u.ordinaryBasis, u.daysPerWeek, (over) => {
      const x = E.unemployment({ ...unInput, ...over }, R);
      return { ...x, basis: x.ordinaryBasis };
    }, (x) => won(x.ordinaryDaily), (x) => x.total, u.total, '총 구직급여는') : []),
  ];
  const provisionalCopy = [...rateCopy(R, u.ym, ['unemployment']), ...(u.minimumAssumed ? [mwAssumedText(+u.ym.slice(0, 4), u.minimumHourly, R).copy] : [])];
  const unStageCopy = stageCopy(R, u.ym, ['unemployment']);
  const baseLabel = u.baseFrom === 'ordinary' ? '통상임금' : '평균임금';
  return {
    key: 'unemployment',
    caption: `${dateLabel(u.leave)} 이직, ${u.ym.slice(0, 4)}년 기준으로 계산했어요.`,
    title: '구직급여 계산 결과', subtitle: `이직일 ${dateLabel(u.leave)}, 예상액`, note: DISCLAIM, colHead: '일수·금액',
    fields: [['이직일', dateLabel(u.leave)], ['나이', `${inp.age}세${inp.disabled ? ', 장애인' : ''}`], ['고용보험', u.insuredLabel],
      ...wageFields(allFixed, fx.monthlyWage, u.ordinaryMonthly, u), ['근무', `주 ${u.daysPerWeek}일, 하루 ${u.enteredHours}시간${u.under5 ? ', 상시 5명 미만 사업장' : ''}`],
      ...(u.floorHours != null ? [['하한액 계산용 하루 시간', `${u.floorHours}시간`]] : [])],
    groups: [
      { name: '하루 금액', rows: [
        { label: '1일 평균임금', basis: `${won(u.wages3m)} ÷ ${u.periodDays}일`, amount: u.avgDaily },
        ...(u.ordinaryDaily != null ? [
          { label: '1일 통상임금', basis: `월 ${won(u.ordinaryMonthly)} × ${ot.day}시간 ÷ ${ohExpr}`, amount: u.ordinaryDaily },
          { label: '기초일액', basis: `둘 중 큰 금액(${baseLabel})`, amount: u.base },
        ] : []),
        { label: '60%', basis: '기초일액 × 60%', amount: u.raw },
        { label: '하한', basis: `최저임금 × 80% × ${floorHoursTxt}`, amount: u.floor },
        { label: '상한', basis: `${u.ym.slice(0, 4)}년 이직자`, amount: u.cap },
        { label: '하루 구직급여', basis: ruleTxt, amount: u.daily, kind: 'sum' },
      ] },
      { name: '받는 기간', rows: [
        { label: '소정급여일수', basis: `${u.older ? '50세 이상·장애인' : '50세 미만'}, ${u.insuredLabel}`, amount: null, text: `${u.days}일` },
        { label: '총액', basis: `${won(u.daily)} × ${u.days}일`, amount: u.total, kind: 'sum' },
      ] },
    ],
    net: { label: '총 구직급여', amount: u.total, unit: '원',
      sub: `하루 ${won(u.daily)}씩 ${u.days}일 받아요. 30일이면 약 ${won(u.per30)}이에요.`,
      check: ruleTxt },
    after: '이직 다음 날부터 12개월 안에 다 받아야 해요. 늦게 신청하면 남은 날수를 못 받을 수 있어요.',
    summary: `하루 ${won(u.daily)}, ${u.days}일, 총 ${won(u.total)}`,
    notes,
    steps,
    provisionalCopy,
    stageCopy: unStageCopy,
    // 결과를 바꾸는 입력은 모두 적는다 — 장애(받는 날수), 주 근무일수·하루 시간(하한·1일 통상임금)
    copy: `[Walapp 실업급여, 참고용]\n${dateLabel(u.leave)} 이직 · ${inp.age}세${inp.disabled ? '(장애인)' : ''} · 고용보험 ${u.insuredLabel} · 주 ${u.daysPerWeek}일 하루 ${u.enteredHours}시간`
      + `${u.floorHours != null ? ` · 하한액 계산용 하루 ${u.floorHours}시간` : ''}${u.under5 ? ' · 상시 5명 미만 사업장' : ''}\n`
      + `기초일액 ${won(u.base)}(1일 ${baseLabel}) · 하루 ${won(u.daily)}(${ruleCopy}) × ${u.days}일 = ${won(u.total)}`,
  };
}

export const BUILDERS = { salary, insurance, weekly, minimum, severance, leave, unemployment };
export function buildView(key, input, R, tables) {
  const b = BUILDERS[key];
  if (!b) throw new Error(`알 수 없는 계산기: ${key}`);
  const v = b(input, R, tables);
  // 발표 전 값으로 계산했으면 '결과 복사' 글에도 그렇다고 적는다(화면의 notes 와 같은 사실). 까닭이 둘이어도 한 줄로.
  // 정했지만 공포 전인 값(stageCopy)은 '예상' 이 아니라 '정해진 값으로 계산했어요(공포 전)' 라 따로 붙인다
  const tail = [];
  if (v.provisionalCopy && v.provisionalCopy.length) tail.push(`예상 금액이에요. ${v.provisionalCopy.join(' ')}`);
  if (v.stageCopy && v.stageCopy.length) tail.push(v.stageCopy.join(' '));
  if (tail.length) v.copy += `\n${tail.join(' ')}`;
  return v;
}
