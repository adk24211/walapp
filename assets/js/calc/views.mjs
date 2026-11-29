// 계산 결과를 '화면에 보일 모양'으로 바꾼다 — 명세서의 줄, 계산 과정, 한 줄 요약.
//
// 같은 함수를 두 곳에서 쓴다:
//  · 빌드 때(scripts/calc/build_examples.mjs) 기본값으로 한 번 돌려 HTML 에 미리 넣는다.
//    그래서 자바스크립트 없이도 예시 명세서가 보이고, 계산기를 처음 열 때 칸이 비었다가
//    채워지며 화면이 밀리지 않는다.
//  · 브라우저에서 '계산하기' 를 누를 때.
// 둘이 같은 함수라 미리 넣은 명세서와 계산기 결과가 어긋날 수 없다.
import * as E from './engine.mjs';

// ── 숫자 표기 ────────────────────────────────────────────────────────────
export const comma = (n) => Math.trunc(n).toLocaleString('en-US');
/** 글 속 금액: 2935813 → "293만 5813원" (한글 맞춤법 제44항, _plugins/number_filters.rb 의 manwon 과 같다) */
export function manwon(n) {
  n = Math.trunc(n);
  const sign = n < 0 ? '-' : '';
  n = Math.abs(n);
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), won = n % 1e4;
  const parts = [];
  if (eok) parts.push(`${eok}억`);
  if (man) parts.push(`${man}만`);
  if (won) parts.push(String(won));
  return parts.length ? sign + parts.join(' ') + '원' : '0원';
}
/** 백만분율 → "4.75%" */
export const pct = (ppm) => `${+(ppm / 10_000).toFixed(4)}%`;
/** 끝수를 버리기 전 값 — 소수가 있으면 셋째 자리까지(28,199.997 처럼 '왜 버렸는지' 가 보이게) */
export function raw(x) {
  if (Number.isInteger(x)) return comma(x);
  const s = (Math.floor(x * 1000) / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  const [i, f] = s.split('.');
  return comma(+i) + (f ? '.' + f : '');
}
const ymLabel = (ym) => `${+ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월`;
const dateLabel = (d) => d.replaceAll('-', '.');
const won = (n) => `${comma(n)}원`;

const SIZE_LABEL = (R, k) => R.employer_stability_ppm[k]?.label ?? k;

// ── 기본값 ───────────────────────────────────────────────────────────────
/** 오늘(YYYY-MM-DD)에 맞춘 계산기별 기본 입력값. 화면의 입력칸 초기값도 이것이다. */
export function defaults(today, R) {
  const year = +today.slice(0, 4);
  const md = today.slice(5);
  const mw = E.minimumWage(R, year).hourly;
  return {
    salary: { basis: 'year', amount: 40_000_000, nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ratio: 100, ym: E.ymOf(today) },
    insurance: { pay: 3_000_000, companySize: 'under150', ym: E.ymOf(today) },
    weekly: { hourly: mw, weeklyHours: 20 },
    minimum: { year, weeklyHours: 40, monthlyPay: null },
    severance: { startDate: `${year - 3}-${md === '02-29' ? '02-28' : md}`, lastWorkDate: today, monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 },
    leave: { startDate: `${year - 3}-03-02`, asOfDate: today, used: 0, wageType: 'monthly', wage: 3_000_000, dailyHours: 8 },
    unemployment: { leaveDate: today, age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 },
  };
}

/** 기준 달 고르기 — 10~12월에는 '내년 1월부터' 를 함께 보여 준다(1월에 요율이 바뀌므로). */
export function ymChoices(today) {
  const ym = E.ymOf(today);
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  const list = [{ value: ym, label: `${ymLabel(ym)} 기준` }];
  if (m >= 10) list.push({ value: `${y + 1}-01`, label: `${y + 1}년 1월부터` });
  return list;
}

function rateNotes(R, ym, provisional) {
  const notes = [];
  if (E.isStale(R, ym)) notes.push(`${ymLabel(ym)}의 요율은 아직 확인하지 못했어요. 마지막으로 확인한 값(${R.supported_until.replace('-', '년 ')}월까지)으로 계산했어요.`);
  else if (provisional) notes.push('발표 전인 값(2027년 장기요양보험료율·건강보험 상하한 등)은 직전 값으로 계산했어요. 발표되면 바로 바꿀게요.');
  return notes;
}

// ── 연봉 실수령액 ────────────────────────────────────────────────────────
function salary(inp, R, tables) {
  const p = E.netPay({
    annual: inp.basis === 'year' ? inp.amount : null,
    monthly: inp.basis === 'month' ? inp.amount : undefined,
    nonTaxable: inp.nonTaxable, family: inp.family, children: inp.children, ratio: inp.ratio, ym: inp.ym,
  }, R, tables);
  const { ins, tax } = p;
  const pens = ins.pension, h = ins.health;
  const pensRaw = pens.base * (pens.total_ppm / 2) / 1e6;
  const hTotalRaw = h.base * h.rate_ppm / 1e6;
  const hTotal = E.floor10(Math.floor(hTotalRaw));
  const ltcRaw = h.employee * ins.ltc.ltc_ppm / ins.ltc.rate_ppm;
  const empRaw = p.taxable * ins.employment.employee_ppm / 1e6;
  const insSum = ins.totalEmployee;
  const taxSum = tax.incomeTax + tax.localTax;
  const bracket = tax.bracket
    ? (tax.formula ? `월급여 ${comma(tax.bracket[0] / 1000)}천원 초과 계산식` : `${comma(tax.bracket[0] / 1000)}~${comma(tax.bracket[1] / 1000)}천원 구간`)
    : '표 시작 금액 미만';
  const famLabel = inp.family === 1 ? '1명 (본인)' : `${inp.family}명`;
  const share = p.gross ? Math.round(p.deductions / p.gross * 1000) / 10 : 0;

  const steps = [
    { name: '월 급여', amount: won(p.gross), tag: '식',
      calc: inp.basis === 'year' ? `${comma(inp.amount)}원 ÷ 12 = ${raw(inp.amount / 12)}원 → 원 미만 버림` : `월급 ${comma(inp.amount)}원 그대로` },
    { name: '과세 대상', amount: won(p.taxable), tag: '식',
      calc: `${comma(p.gross)}원 − 비과세 ${comma(p.nonTaxable)}원`,
      why: '4대보험과 간이세액표 모두 이 금액을 기준으로 써요.' },
    { name: '국민연금', amount: won(pens.employee), tag: '식',
      calc: `${comma(pens.base)}원 × ${pct(pens.total_ppm / 2)} = ${raw(pensRaw)}원 → 10원 미만 버림`,
      why: pens.clamped
        ? `과세 대상을 상·하한(${comma(pens.floor)}~${comma(pens.ceiling)}원)에 맞춘 ${comma(pens.base)}원이 기준소득월액이에요. 그래서 월급이 더 많아도 국민연금은 그대로예요.`
        : `기준소득월액은 과세 대상에서 천원 미만을 버린 ${comma(pens.base)}원이에요. ${comma(pens.floor)}원보다 적거나 ${comma(pens.ceiling)}원보다 많으면 그 금액으로 맞춰요.` },
    { name: '건강보험', amount: won(h.employee), tag: '식',
      calc: `${comma(h.base)}원 × ${pct(h.rate_ppm)} = ${raw(hTotalRaw)}원 → ${comma(hTotal)}원의 절반 → 10원 미만 버림`,
      why: '전체 보험료를 먼저 구해 끝수를 버린 뒤 회사와 반씩 나눠요.' + (h.clamped ? ' 보수월액이 상·하한 밖이라 그 금액으로 맞췄어요.' : '') },
    { name: '장기요양보험', amount: won(ins.ltc.employee), tag: '식',
      calc: `${comma(h.employee)}원 × (${pct(ins.ltc.ltc_ppm)} ÷ ${pct(ins.ltc.rate_ppm)}) = ${raw(ltcRaw)}원 → 10원 미만 버림`,
      why: '월급이 아니라 방금 구한 건강보험료에 곱해요.' },
    { name: '고용보험', amount: won(ins.employment.employee), tag: '식',
      calc: `${comma(p.taxable)}원 × ${pct(ins.employment.employee_ppm)} = ${raw(empRaw)}원 → 10원 미만 버림` },
    { name: '소득세', amount: won(tax.incomeTax), tag: '표',
      calc: `간이세액표 ${bracket} · 가족 ${inp.family}명 칸 = ${comma(tax.tableAmount)}원`
        + (tax.childCredit ? ` − 자녀 ${inp.children}명 ${comma(tax.childCredit)}원` : '')
        + (tax.ratio !== 100 ? ` → ${tax.ratio}%` : ''),
      why: '소득세는 식으로 계산하지 않고 소득세법 시행령 별표 2의 간이세액표에서 그대로 읽어요.' },
    { name: '지방소득세', amount: won(tax.localTax), tag: '식',
      calc: `${comma(tax.incomeTax)}원 × ${R.income_tax.local_tax_ratio_pct}% → 10원 미만 버림` },
    { name: '월 실수령액', amount: won(p.net), tag: '식', total: true,
      calc: `${comma(p.gross)}원 − 공제 합계 ${comma(p.deductions)}원` },
  ];

  return {
    key: 'salary',
    caption: `${ymLabel(inp.ym)} 요율 · 간이세액표 ${(([y, m]) => `${y}.${+m}.1`)(E.pick(R.income_tax.tables, inp.ym).from.split('-'))} 시행분`,
    title: '급여명세서', subtitle: `${ymLabel(inp.ym)} 요율 기준 · 월 예상액`,
    fields: [
      ['지급 기준', inp.basis === 'year' ? `연봉 ${comma(inp.amount)}원` : `월급 ${comma(inp.amount)}원`],
      ['공제대상 가족', famLabel],
      ['8~20세 자녀', `${inp.children}명`],
      ['원천징수', `${inp.ratio}%`],
    ],
    groups: [
      { name: '지급', rows: [
        { label: '월 급여', basis: inp.basis === 'year' ? `${comma(inp.amount)} ÷ 12` : '월급', amount: p.gross },
        { label: '비과세', basis: '식대 등', amount: p.nonTaxable, kind: 'minus' },
        { label: '과세 대상', basis: '월 급여 − 비과세', amount: p.taxable, kind: 'sum' },
      ] },
      { name: '공제', rows: [
        { label: '국민연금', basis: `${pct(pens.total_ppm / 2)} · 기준소득월액 ${comma(pens.base)}원`, amount: pens.employee },
        { label: '건강보험', basis: `${pct(h.rate_ppm / 2)}`, amount: h.employee },
        { label: '장기요양보험', basis: `건강보험료 × ${Math.round(ins.ltc.ltc_ppm / ins.ltc.rate_ppm * 10000) / 100}%`, amount: ins.ltc.employee },
        { label: '고용보험', basis: pct(ins.employment.employee_ppm), amount: ins.employment.employee },
        { label: '소득세', basis: `간이세액표 ${bracket}, 가족 ${inp.family}명${tax.childCredit ? `, 자녀 ${inp.children}명` : ''}${tax.ratio !== 100 ? `, ${tax.ratio}%` : ''}`, amount: tax.incomeTax },
        { label: '지방소득세', basis: `소득세의 ${R.income_tax.local_tax_ratio_pct}%`, amount: tax.localTax },
        { label: '공제 합계', basis: `4대보험 ${comma(insSum)} · 세금 ${comma(taxSum)}`, amount: p.deductions, kind: 'sum' },
      ] },
    ],
    net: { label: '월 실수령액', amount: p.net, unit: '원',
      sub: `${manwon(p.net)} · 연 환산 약 ${manwon(Math.round(p.annualNet / 10000) * 10000)}`,
      check: `검산: ${comma(p.gross)} − ${comma(p.deductions)} = ${comma(p.net)}원` },
    after: `월급의 ${share}%가 공제돼요. 1년이면 ${manwon(p.deductions * 12)}이에요.`,
    summary: `월 실수령액 ${comma(p.net)}원, 공제 합계 ${comma(p.deductions)}원`,
    notes: rateNotes(R, inp.ym, p.provisional),
    steps,
    copy: `[월앱 연봉 실수령액 · ${ymLabel(inp.ym)} 요율]\n${inp.basis === 'year' ? '연봉' : '월급'} ${comma(inp.amount)}원 · 비과세 ${comma(p.nonTaxable)}원 · 가족 ${inp.family}명 · 자녀 ${inp.children}명\n국민연금 ${comma(pens.employee)} / 건강 ${comma(h.employee)} / 장기요양 ${comma(ins.ltc.employee)} / 고용 ${comma(ins.employment.employee)} / 소득세 ${comma(tax.incomeTax)} / 지방세 ${comma(tax.localTax)}\n월 실수령액 ${comma(p.net)}원`,
  };
}

// ── 4대보험 ──────────────────────────────────────────────────────────────
function insurance(inp, R) {
  const i = E.insurance({ monthlyPay: inp.pay, ym: inp.ym, companySize: inp.companySize }, R);
  const stability = i.employment.employer - i.employment.employee;
  const steps = [
    { name: '국민연금', amount: won(i.pension.employee), tag: '식',
      calc: `${comma(i.pension.base)}원 × ${pct(i.pension.total_ppm / 2)} = ${raw(i.pension.base * i.pension.total_ppm / 2 / 1e6)}원 → 10원 미만 버림`,
      why: `기준소득월액은 월 보수에서 천원 미만을 버리고 ${comma(i.pension.floor)}~${comma(i.pension.ceiling)}원 사이로 맞춘 금액이에요. 회사도 같은 금액을 내요.` },
    { name: '건강보험', amount: won(i.health.employee), tag: '식',
      calc: `${comma(i.health.base)}원 × ${pct(i.health.rate_ppm)} = ${raw(i.health.base * i.health.rate_ppm / 1e6)}원 → 10원 미만 버림 → 절반 → 10원 미만 버림`,
      why: '회사도 같은 금액을 내요.' },
    { name: '장기요양보험', amount: won(i.ltc.employee), tag: '식',
      calc: `${comma(i.health.employee)}원 × (${pct(i.ltc.ltc_ppm)} ÷ ${pct(i.ltc.rate_ppm)}) = ${raw(i.health.employee * i.ltc.ltc_ppm / i.ltc.rate_ppm)}원 → 10원 미만 버림` },
    { name: '고용보험(근로자)', amount: won(i.employment.employee), tag: '식',
      calc: `${comma(inp.pay)}원 × ${pct(i.employment.employee_ppm)} = ${raw(inp.pay * i.employment.employee_ppm / 1e6)}원 → 10원 미만 버림` },
    { name: '고용보험(회사)', amount: won(i.employment.employer), tag: '식',
      calc: `실업급여 ${comma(i.employment.employee)}원 + 고용안정·직업능력개발 ${comma(inp.pay)}원 × ${pct(i.employment.stability_ppm)} → ${comma(stability)}원`,
      why: `${i.employment.sizeLabel} 회사의 요율이에요. 두 가지를 따로 버려서 더해요.` },
    { name: '근로자 합계', amount: won(i.totalEmployee), tag: '식', total: true,
      calc: `${comma(i.pension.employee)} + ${comma(i.health.employee)} + ${comma(i.ltc.employee)} + ${comma(i.employment.employee)}` },
  ];
  return {
    key: 'insurance',
    caption: `${ymLabel(inp.ym)} 요율 · ${i.employment.sizeLabel}`,
    title: '4대보험 산출표', subtitle: `${ymLabel(inp.ym)} 요율 기준 · 월 보험료`,
    fields: [['월 보수', `${comma(inp.pay)}원`], ['회사 규모', i.employment.sizeLabel], ['기준소득월액', `${comma(i.pension.base)}원`], ['산재보험', '제외(회사 전액)']],
    groups: [
      { name: '근로자 부담', rows: [
        { label: '국민연금', basis: pct(i.pension.total_ppm / 2), amount: i.pension.employee },
        { label: '건강보험', basis: pct(i.health.rate_ppm / 2), amount: i.health.employee },
        { label: '장기요양보험', basis: `건강보험료 × ${Math.round(i.ltc.ltc_ppm / i.ltc.rate_ppm * 10000) / 100}%`, amount: i.ltc.employee },
        { label: '고용보험', basis: pct(i.employment.employee_ppm), amount: i.employment.employee },
        { label: '근로자 합계', basis: '월급에서 빠지는 금액', amount: i.totalEmployee, kind: 'sum' },
      ] },
      { name: '회사 부담', rows: [
        { label: '국민연금', basis: pct(i.pension.total_ppm / 2), amount: i.pension.employer },
        { label: '건강보험', basis: pct(i.health.rate_ppm / 2), amount: i.health.employer },
        { label: '장기요양보험', basis: '근로자와 같은 금액', amount: i.ltc.employer },
        { label: '고용보험', basis: `${pct(i.employment.employee_ppm)} + ${pct(i.employment.stability_ppm)}`, amount: i.employment.employer },
        { label: '회사 합계', basis: '산재보험 제외', amount: i.totalEmployer, kind: 'sum' },
      ] },
    ],
    net: { label: '근로자 월 부담', amount: i.totalEmployee, unit: '원',
      sub: `회사 부담 ${manwon(i.totalEmployer)} · 둘을 합치면 ${manwon(i.totalEmployee + i.totalEmployer)}`,
      check: `월 보수의 ${Math.round(i.totalEmployee / Math.max(1, inp.pay) * 1000) / 10}%` },
    after: `회사 입장의 한 달 인건비는 월 보수 ${manwon(inp.pay)}에 ${manwon(i.totalEmployer)}과 산재보험료를 더한 금액이에요.`,
    summary: `근로자 4대보험 월 ${comma(i.totalEmployee)}원, 회사 부담 ${comma(i.totalEmployer)}원`,
    notes: rateNotes(R, inp.ym, i.provisional),
    steps,
    copy: `[월앱 4대보험 · ${ymLabel(inp.ym)} 요율]\n월 보수 ${comma(inp.pay)}원 · ${i.employment.sizeLabel}\n근로자: 국민연금 ${comma(i.pension.employee)} / 건강 ${comma(i.health.employee)} / 장기요양 ${comma(i.ltc.employee)} / 고용 ${comma(i.employment.employee)} = ${comma(i.totalEmployee)}원\n회사: ${comma(i.totalEmployer)}원 (산재 제외)`,
  };
}

// ── 주휴수당 ─────────────────────────────────────────────────────────────
function weekly(inp) {
  const w = E.weeklyHolidayPay({ hourly: inp.hourly, weeklyHours: inp.weeklyHours });
  const basePay = Math.floor(inp.hourly * inp.weeklyHours);
  const hoursTxt = (h) => `${+h.toFixed(2)}시간`;
  const steps = w.eligible ? [
    { name: '주휴시간', amount: hoursTxt(w.hours), tag: '식',
      calc: `${Math.min(inp.weeklyHours, 40)}시간 ÷ 40 × 8${inp.weeklyHours > 40 ? ' (40시간을 넘으면 8시간에서 멈춰요)' : ''}` },
    { name: '1주 주휴수당', amount: won(w.weekly), tag: '식', calc: `${hoursTxt(w.hours)} × 시급 ${comma(inp.hourly)}원 → 원 미만 버림` },
    { name: '한 달 어림값', amount: won(w.monthly), tag: '식', calc: `${comma(w.weekly)}원 × 4.345주(365 ÷ 7 ÷ 12)`, total: true },
  ] : [
    { name: '주휴수당', amount: '0원', tag: '법', total: true,
      calc: `1주 소정근로시간 ${inp.weeklyHours}시간 < 15시간`,
      why: '근로기준법 제18조 제3항에 따라 4주 평균 1주 소정근로시간이 15시간 미만이면 주휴일 규정이 적용되지 않아요.' },
  ];
  return {
    key: 'weekly',
    caption: `시급 ${comma(inp.hourly)}원 · 1주 ${inp.weeklyHours}시간`,
    title: '주휴수당 산출표', subtitle: '그 주 소정근로일을 모두 출근한 경우',
    fields: [['시급', `${comma(inp.hourly)}원`], ['1주 소정근로시간', `${inp.weeklyHours}시간`], ['주급(일한 시간)', `${comma(basePay)}원`], ['주 15시간 이상', w.eligible ? '해당' : '해당 없음']],
    groups: [
      { name: '산출', rows: [
        { label: '주휴시간', basis: w.eligible ? `${Math.min(inp.weeklyHours, 40)} ÷ 40 × 8` : '15시간 미만', amount: null, text: w.eligible ? hoursTxt(w.hours) : '0시간' },
        { label: '1주 주휴수당', basis: '주휴시간 × 시급', amount: w.weekly },
        { label: '한 달(4.345주)', basis: '1주 × 4.345', amount: w.monthly },
        { label: '주급 합계', basis: '일한 시간 + 주휴수당', amount: basePay + w.weekly, kind: 'sum' },
      ] },
    ],
    net: { label: '1주 주휴수당', amount: w.weekly, unit: '원',
      sub: w.eligible ? `한 달이면 약 ${manwon(w.monthly)}` : '주 15시간 미만이라 주휴수당이 없어요',
      check: w.eligible ? `${hoursTxt(w.hours)} × ${comma(inp.hourly)}원` : '' },
    after: w.eligible ? `시급으로 환산하면 주휴수당까지 받는 실제 시급은 약 ${comma(Math.floor((basePay + w.weekly) / inp.weeklyHours))}원이에요.` : '주 15시간이 되면 주휴수당이 생겨요.',
    summary: `1주 주휴수당 ${comma(w.weekly)}원, 한 달 약 ${comma(w.monthly)}원`,
    notes: [],
    steps,
    copy: `[월앱 주휴수당]\n시급 ${comma(inp.hourly)}원 · 1주 ${inp.weeklyHours}시간\n1주 주휴수당 ${comma(w.weekly)}원 · 한 달 약 ${comma(w.monthly)}원`,
  };
}

// ── 최저임금 월급 ────────────────────────────────────────────────────────
function minimum(inp, R) {
  const m = E.minimumWageMonthly({ year: inp.year, weeklyHours: inp.weeklyHours, monthlyPay: inp.monthlyPay ?? null }, R);
  const exact = (inp.weeklyHours + m.holiday) * E.WEEKS_PER_MONTH;
  const rows = [
    { label: '시급', basis: `${inp.year}년 최저임금${m.assumed ? '(결정 전, 직전 값)' : ''}`, amount: m.hourly },
    { label: '주휴시간', basis: inp.weeklyHours >= 15 ? `${Math.min(inp.weeklyHours, 40)} ÷ 40 × 8` : '15시간 미만', amount: null, text: `${+m.holiday.toFixed(2)}시간` },
    { label: '월 환산 시간', basis: `(${inp.weeklyHours} + ${+m.holiday.toFixed(2)}) × 4.345`, amount: null, text: `${m.hours}시간` },
    { label: '최소 월급', basis: `시급 × ${m.hours}시간`, amount: m.minimumMonthly, kind: 'sum' },
  ];
  const groups = [{ name: '최저임금', rows }];
  if (m.monthlyPay != null) {
    groups.push({ name: '내 월급', rows: [
      { label: '최저임금에 들어가는 월급', basis: '입력값', amount: m.monthlyPay },
      { label: '시간당 환산', basis: `월급 ÷ ${m.hours}시간`, amount: m.perHour },
      { label: m.ok ? '최저임금보다 많은 금액' : '모자라는 금액', basis: '최소 월급과 비교', amount: m.ok ? m.monthlyPay - m.minimumMonthly : m.shortfall, kind: 'sum' },
    ] });
  }
  const steps = [
    { name: '주휴시간', amount: `${+m.holiday.toFixed(2)}시간`, tag: '법', calc: inp.weeklyHours >= 15 ? `${Math.min(inp.weeklyHours, 40)}시간 ÷ 40 × 8` : '1주 15시간 미만이면 주휴시간이 없어요' },
    { name: '월 환산 시간', amount: `${m.hours}시간`, tag: '식', calc: `(${inp.weeklyHours} + ${+m.holiday.toFixed(2)})시간 × 365 ÷ 7 ÷ 12 = ${exact.toFixed(2)} → 반올림` },
    { name: '최소 월급', amount: won(m.minimumMonthly), tag: '식', calc: `${comma(m.hourly)}원 × ${m.hours}시간`, total: m.monthlyPay == null },
  ];
  if (m.monthlyPay != null) {
    steps.push({ name: '내 월급의 시간당 환산', amount: won(m.perHour), tag: '식', calc: `${comma(m.monthlyPay)}원 ÷ ${m.hours}시간 → 원 미만 버림` });
    steps.push({ name: m.ok ? '판정: 최저임금 이상' : '판정: 최저임금 미만', amount: m.ok ? '이상' : `−${won(m.shortfall)}`, tag: '법', total: true,
      calc: m.ok ? `${comma(m.monthlyPay)}원 ≥ ${comma(m.minimumMonthly)}원` : `${comma(m.monthlyPay)}원 < ${comma(m.minimumMonthly)}원`,
      why: '기본급·고정수당·매달 주는 상여금과 현금 복리후생비만 넣어야 해요. 연장·야간·휴일수당은 빼요.' });
  }
  const net = m.monthlyPay == null
    ? { label: `${inp.year}년 최소 월급`, amount: m.minimumMonthly, unit: '원', sub: `${manwon(m.minimumMonthly)} · 1주 ${inp.weeklyHours}시간 기준`, check: `${comma(m.hourly)}원 × ${m.hours}시간` }
    : m.ok
      ? { label: '최저임금 이상', amount: m.monthlyPay - m.minimumMonthly, unit: '원 더', sub: `최소 월급 ${manwon(m.minimumMonthly)}보다 많아요`, check: `시간당 ${comma(m.perHour)}원 ≥ ${comma(m.hourly)}원` }
      : { label: '최저임금 미만', amount: m.shortfall, unit: '원 부족', sub: `최소 월급 ${manwon(m.minimumMonthly)}보다 적어요`, check: `시간당 ${comma(m.perHour)}원 < ${comma(m.hourly)}원`, warn: true };
  return {
    key: 'minimum',
    caption: `${inp.year}년 최저임금 시급 ${comma(m.hourly)}원${m.assumed ? ' (결정 전)' : ''}`,
    title: '최저임금 산출표', subtitle: `${inp.year}년 · 1주 소정근로시간 ${inp.weeklyHours}시간`,
    fields: [['적용 연도', `${inp.year}년`], ['시급', `${comma(m.hourly)}원`], ['1주 소정근로시간', `${inp.weeklyHours}시간`], ['월 환산 시간', `${m.hours}시간`]],
    groups, net,
    after: m.assumed ? `${inp.year}년 최저임금은 아직 결정 전이라 직전 해 금액으로 계산했어요.` : `${inp.year}년 1월 1일부터 12월 31일까지 적용되는 금액이에요.`,
    summary: m.monthlyPay == null ? `${inp.year}년 최소 월급 ${comma(m.minimumMonthly)}원` : (m.ok ? `최저임금 이상, ${comma(m.monthlyPay - m.minimumMonthly)}원 더 많아요` : `최저임금보다 ${comma(m.shortfall)}원 적어요`),
    notes: [],
    steps,
    copy: `[월앱 최저임금 · ${inp.year}년]\n시급 ${comma(m.hourly)}원 · 1주 ${inp.weeklyHours}시간 → 월 ${m.hours}시간\n최소 월급 ${comma(m.minimumMonthly)}원` + (m.monthlyPay != null ? `\n내 월급 ${comma(m.monthlyPay)}원 → ${m.ok ? '최저임금 이상' : `${comma(m.shortfall)}원 부족`}` : ''),
  };
}

// ── 퇴직금 ───────────────────────────────────────────────────────────────
function severance(inp) {
  const s = E.severance(inp);
  const steps = [
    { name: '퇴직일', amount: dateLabel(s.retire), tag: '법', calc: `마지막 근무일 ${dateLabel(s.lastWork)}의 다음 날` },
    { name: '재직일수', amount: `${comma(s.serviceDays)}일`, tag: '식', calc: `${dateLabel(s.start)} ~ ${dateLabel(s.lastWork)} (${s.years}년 ${s.restDays}일)`,
      why: s.eligible ? '' : '계속근로 1년이 되지 않아 퇴직금이 생기지 않아요(근로자퇴직급여 보장법 제4조).' },
    { name: '평균임금 기간', amount: `${s.periodDays}일`, tag: '법', calc: `${dateLabel(s.periodStart)} ~ ${dateLabel(s.periodEnd)} (퇴직일 전 3개월)` },
    { name: '3개월 임금 총액', amount: won(s.total3), tag: '식',
      calc: `임금 ${comma(s.wages3m)}원` + (s.bonus3 ? ` + 상여금 3/12 ${comma(s.bonus3)}원` : '') + (s.leave3 ? ` + 연차수당 3/12 ${comma(s.leave3)}원` : '') },
    { name: '1일 평균임금', amount: `${raw(Math.floor(s.avgDaily * 100) / 100)}원`, tag: '식', calc: `${comma(s.total3)}원 ÷ ${s.periodDays}일` },
    { name: '퇴직금', amount: won(s.amount), tag: '식', total: true,
      calc: s.eligible ? `${raw(Math.floor(s.avgDaily * 100) / 100)}원 × 30일 × ${comma(s.serviceDays)} ÷ 365 → 원 미만 버림` : '1년 미만 근무',
      why: '세금을 빼기 전 금액이에요. 1일 평균임금이 1일 통상임금보다 적으면 통상임금으로 계산해요.' },
  ];
  return {
    key: 'severance',
    caption: `퇴직일 ${dateLabel(s.retire)} · 세전`,
    title: '퇴직금 산정서', subtitle: `재직 ${s.years}년 ${s.restDays}일 · 세전 금액`,
    fields: [['입사일', dateLabel(s.start)], ['퇴직일', dateLabel(s.retire)], ['재직일수', `${comma(s.serviceDays)}일`], ['평균임금 기간', `${s.periodDays}일`]],
    groups: [
      { name: '평균임금', rows: [
        { label: '3개월 임금', basis: `${dateLabel(s.periodStart)} ~ ${dateLabel(s.periodEnd)}`, amount: s.wages3m },
        { label: '상여금 3/12', basis: '연간 상여금 × 3 ÷ 12', amount: s.bonus3 },
        { label: '연차수당 3/12', basis: '연간 연차수당 × 3 ÷ 12', amount: s.leave3 },
        { label: '1일 평균임금', basis: `${comma(s.total3)} ÷ ${s.periodDays}일`, amount: null, text: raw(Math.floor(s.avgDaily * 100) / 100), kind: 'sum' },
      ] },
      { name: '퇴직금', rows: [
        { label: '퇴직금(세전)', basis: s.eligible ? `평균임금 × 30 × ${comma(s.serviceDays)} ÷ 365` : '1년 미만 근무', amount: s.amount, kind: 'sum' },
      ] },
    ],
    net: { label: s.eligible ? '퇴직금' : '퇴직금 없음', amount: s.amount, unit: '원',
      sub: s.eligible ? `${manwon(s.amount)} · 세금 빼기 전` : '계속근로 1년이 되면 생겨요',
      check: s.eligible ? `1일 평균임금 × 30일 = ${comma(Math.floor(s.avgDaily * 30))}원 (1년치)` : '', warn: !s.eligible },
    after: s.eligible ? `퇴직한 날부터 14일 안에 받아야 해요. 늦으면 연 20%의 지연이자가 붙어요.` : '같은 회사에서 1년을 채우면 퇴직금이 생겨요.',
    summary: s.eligible ? `퇴직금 ${comma(s.amount)}원(세전), 재직 ${comma(s.serviceDays)}일` : '계속근로 1년 미만이라 퇴직금이 없어요',
    notes: [],
    steps,
    copy: `[월앱 퇴직금]\n${dateLabel(s.start)} 입사 · ${dateLabel(s.lastWork)} 마지막 근무 (재직 ${comma(s.serviceDays)}일)\n3개월 임금 ${comma(s.total3)}원 ÷ ${s.periodDays}일 = 1일 ${raw(Math.floor(s.avgDaily * 100) / 100)}원\n퇴직금(세전) ${comma(s.amount)}원`,
  };
}

// ── 연차 ─────────────────────────────────────────────────────────────────
function leave(inp, R) {
  const a = E.annualLeave({
    startDate: inp.startDate, asOfDate: inp.asOfDate, used: inp.used, dailyHours: inp.dailyHours,
    hourly: inp.wageType === 'hourly' ? inp.wage : null,
    monthlyOrdinary: inp.wageType === 'monthly' ? inp.wage : null,
    weeklyHours: inp.dailyHours * 5,
  });
  const ruleTxt = a.kind === 'monthly'
    ? `입사 1년 미만 — 개근한 달마다 1일 (지금까지 ${a.months}개월, 최대 11일)`
    : `근속 ${a.years}년 — 15일${a.years >= 3 ? ` + 첫 1년을 넘는 근속 2년마다 1일(${a.current - 15}일)` : ''}${a.current === 25 ? ', 최대 25일' : ''}`;
  const steps = [
    { name: '근속 기간', amount: `${a.years}년 ${a.months % 12}개월`, tag: '식', calc: `${dateLabel(a.start)} ~ ${dateLabel(a.asOf)}` },
    { name: '지금 연차', amount: `${a.current}일`, tag: '법', calc: ruleTxt,
      why: a.kind === 'annual' ? '1년 동안 80% 이상 출근했다고 보고 계산했어요.' : '한 달을 개근할 때마다 생겨요.' },
    { name: '남은 연차', amount: `${a.unused}일`, tag: '식', calc: `${a.current}일 − 쓴 연차 ${a.used}일` },
  ];
  if (a.dailyOrdinary != null) {
    steps.push({ name: '1일 통상임금', amount: won(a.dailyOrdinary), tag: '식',
      calc: inp.wageType === 'monthly' ? `월 통상임금 ${comma(inp.wage)}원 ÷ ${E.monthlyHours(inp.dailyHours * 5).hours}시간 × ${inp.dailyHours}시간 → 원 미만 버림` : `시급 ${comma(inp.wage)}원 × ${inp.dailyHours}시간` });
    steps.push({ name: '연차수당', amount: won(a.leavePay), tag: '식', total: true, calc: `${comma(a.dailyOrdinary)}원 × ${a.unused}일`,
      why: '회사가 연차 사용 촉진 절차를 밟았다면 수당이 없을 수 있어요.' });
  }
  return {
    key: 'leave',
    caption: `입사일 기준 · ${dateLabel(a.asOf)} 현재`,
    title: '연차 산정표', subtitle: `${dateLabel(a.asOf)} 기준 · 입사일 기준 계산`,
    fields: [['입사일', dateLabel(a.start)], ['기준일', dateLabel(a.asOf)], ['근속', `${a.years}년 ${a.months % 12}개월`], ['쓴 연차', `${a.used}일`]],
    groups: [
      { name: '연차', rows: [
        { label: a.kind === 'monthly' ? '1년 미만 연차' : `${a.years + 1}년 차 연차`, basis: a.kind === 'monthly' ? '개근한 달마다 1일' : '근로기준법 제60조', amount: null, text: `${a.current}일` },
        { label: '쓴 연차', basis: '입력값', amount: null, text: `${a.used}일`, kind: 'minus' },
        { label: '남은 연차', basis: '', amount: null, text: `${a.unused}일`, kind: 'sum' },
      ] },
      ...(a.dailyOrdinary != null ? [{ name: '연차수당', rows: [
        { label: '1일 통상임금', basis: inp.wageType === 'monthly' ? `월 ${comma(inp.wage)} ÷ ${E.monthlyHours(inp.dailyHours * 5).hours}h × ${inp.dailyHours}h` : `시급 × ${inp.dailyHours}시간`, amount: a.dailyOrdinary },
        { label: '연차수당', basis: `× 남은 ${a.unused}일`, amount: a.leavePay, kind: 'sum' },
      ] }] : []),
    ],
    net: { label: '지금 연차', amount: a.current, unit: '일',
      sub: a.leavePay != null ? `남은 ${a.unused}일을 수당으로 받으면 ${manwon(a.leavePay)}` : `남은 연차 ${a.unused}일`,
      check: ruleTxt },
    after: a.kind === 'monthly' ? '입사 1년이 되는 날 다음 날부터 15일이 새로 생겨요.' : `내년 이맘때는 ${E.leaveDaysForYear(a.years + 1)}일이 생겨요.`,
    summary: `지금 연차 ${a.current}일, 남은 연차 ${a.unused}일${a.leavePay != null ? `, 연차수당 ${comma(a.leavePay)}원` : ''}`,
    notes: [],
    steps,
    copy: `[월앱 연차]\n입사 ${dateLabel(a.start)} · ${dateLabel(a.asOf)} 기준\n지금 연차 ${a.current}일 · 남은 연차 ${a.unused}일` + (a.leavePay != null ? `\n연차수당 ${comma(a.leavePay)}원` : ''),
  };
}

// ── 실업급여 ─────────────────────────────────────────────────────────────
function unemployment(inp, R) {
  const u = E.unemployment(inp, R);
  const ruleTxt = { raw: '60% 그대로', floor: '하한 적용', cap: '상한 적용', 'floor-over-cap': '하한 적용(하한이 상한보다 높음)' }[u.rule];
  const steps = [
    { name: '평균임금 기간', amount: `${u.periodDays}일`, tag: '법', calc: `${dateLabel(u.periodStart)} ~ ${dateLabel(u.periodEnd)} (퇴사일 이전 3개월)` },
    { name: '1일 평균임금', amount: won(u.avgDaily), tag: '식', calc: `${comma(u.wages3m)}원 ÷ ${u.periodDays}일 → 원 미만 버림` },
    { name: '평균임금의 60%', amount: won(u.raw), tag: '식', calc: `${comma(u.avgDaily)}원 × 60%` },
    { name: '하한액', amount: won(u.floor), tag: '법', calc: `최저임금 ${comma(u.minimumHourly)}원 × 80% × ${u.hoursForFloor}시간` },
    { name: '상한액', amount: won(u.cap), tag: '법', calc: `${u.ym.slice(0, 4)}년 퇴사자 기준${u.provisional ? ' (발표 전, 직전 값)' : ''}` },
    { name: '하루 구직급여', amount: won(u.daily), tag: '식', calc: ruleTxt },
    { name: '받는 날수', amount: `${u.days}일`, tag: '표', calc: `${u.older ? '50세 이상·장애인' : '50세 미만'} · 고용보험 ${u.insuredLabel}` },
    { name: '총액', amount: won(u.total), tag: '식', total: true, calc: `${comma(u.daily)}원 × ${u.days}일`,
      why: '처음 7일은 대기 기간이라 지급되지 않지만, 받는 날수는 줄지 않아요.' },
  ];
  return {
    key: 'unemployment',
    caption: `${dateLabel(u.leave)} 퇴사 · ${u.ym.slice(0, 4)}년 기준`,
    title: '구직급여 산정서', subtitle: `${dateLabel(u.leave)} 퇴사 기준 · 예상액`,
    fields: [['퇴사일', dateLabel(u.leave)], ['나이', `${inp.age}세${inp.disabled ? ' · 장애인' : ''}`], ['고용보험', u.insuredLabel], ['하루 소정근로', `${inp.dailyHours}시간`]],
    groups: [
      { name: '하루 금액', rows: [
        { label: '1일 평균임금', basis: `${comma(u.wages3m)} ÷ ${u.periodDays}일`, amount: u.avgDaily },
        { label: '60%', basis: '평균임금 × 60%', amount: u.raw },
        { label: '하한', basis: `최저임금 × 80% × ${u.hoursForFloor}h`, amount: u.floor },
        { label: '상한', basis: `${u.ym.slice(0, 4)}년 퇴사자`, amount: u.cap },
        { label: '하루 구직급여', basis: ruleTxt, amount: u.daily, kind: 'sum' },
      ] },
      { name: '받는 기간', rows: [
        { label: '소정급여일수', basis: `${u.older ? '50세 이상·장애인' : '50세 미만'}, ${u.insuredLabel}`, amount: null, text: `${u.days}일` },
        { label: '총액', basis: `${comma(u.daily)} × ${u.days}일`, amount: u.total, kind: 'sum' },
      ] },
    ],
    net: { label: '총 구직급여', amount: u.total, unit: '원',
      sub: `하루 ${manwon(u.daily)} × ${u.days}일 · 30일이면 약 ${manwon(u.per30)}`,
      check: ruleTxt },
    after: '퇴사 다음 날부터 12개월 안에 다 받아야 해요. 늦게 신청하면 남은 날수를 못 받을 수 있어요.',
    summary: `하루 ${comma(u.daily)}원, ${u.days}일, 총 ${comma(u.total)}원`,
    notes: u.provisional ? ['이 해의 상한액이 아직 발표되지 않아 직전 값으로 계산했어요.'] : [],
    steps,
    copy: `[월앱 실업급여]\n${dateLabel(u.leave)} 퇴사 · ${inp.age}세 · 고용보험 ${u.insuredLabel}\n하루 ${comma(u.daily)}원 (${ruleTxt}) × ${u.days}일 = ${comma(u.total)}원`,
  };
}

export const BUILDERS = { salary, insurance, weekly, minimum, severance, leave, unemployment };
export function buildView(key, input, R, tables) {
  const b = BUILDERS[key];
  if (!b) throw new Error(`알 수 없는 계산기: ${key}`);
  return b(input, R, tables);
}
