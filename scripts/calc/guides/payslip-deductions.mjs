// 해설 글 guide/payslip-deductions.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 급여명세서 공제 6줄(국민연금·건강보험·장기요양보험·고용보험·소득세·지방소득세)은 어떻게 계산된 건가요?
//  · 예시는 실수령액 계산기의 기본값과 같다 — 연봉 40,000,000원(퇴직금 별도, ÷ 12), 비과세 식대 rates.json
//    meal_nontaxable_monthly(200,000원), 공제대상 가족 1명(본인), 8~20세 자녀 0명, 원천징수 100%, 기준 달(ym) 요율.
//  · 줄마다 '어느 금액에 몇 %를 곱했나, 끝수를 버리기 전 값은 얼마인가, 간이세액표 어느 줄을 읽었나' 를 엔진(E.netPay)의 결과에서
//    꺼낸다. 끝수를 버리기 전 값은 views.mjs 의 계산 과정 줄처럼 정수로 나눠 소수 셋째 자리까지(버림) 적는다 — 부동소수로 곱하면
//    28,199.997 이 28,200 으로 보일 수 있다. 문자열에는 쉼표를 넣지 않는다(글이 won 필터로 쉼표와 '원' 을 붙인다).
//  · 엔진 결과와 이 모듈이 다시 맞춘 식(버리기 전 값 → 10원 미만 버림)이 다르면 멈춘다 — 글의 식과 금액이 어긋나지 않게.
//  · 다음 해 1월 요율로 같은 명세서를 다시 계산한 줄(next). 발표 전 값(provisional)·확인하지 못한 달(stale)은 그대로 내보내
//    글이 '(예상)' 과 그 이름을 적는다(이름은 views.provisionalItems·stageItems — 계산기 결과 알림과 같은 말).
//    그 달 자료가 없어 엔진이 InputError 를 내면 next 는 null(글은 그 문단을 뺀다).
import { provisionalItems, stageItems, ymChoices } from '../../../assets/js/calc/views.mjs';

const ANNUAL = 40_000_000;
const DIVISOR = 12;
const FAMILY = 1;
const RATE_KEYS = ['pension_rate', 'pension_band', 'health', 'employment'];

/** num / den 을 소수 셋째 자리까지 버린 문자열(쉼표 없음): (40000000, 12) → "3333333.333", (1488175, 10) → "148817.5" */
function exact(num, den) {
  const n = BigInt(num), d = BigInt(den);
  const ip = n / d, rem = n % d;
  const frac = (rem * 1000n / d).toString().padStart(3, '0').replace(/0+$/, '');
  return ip.toString() + (frac ? `.${frac}` : '');
}
const floor10 = (x) => Math.floor(x / 10) * 10;
/** a × ppm ÷ 1,000,000 을 10원 단위로 반올림 — '반올림하는 계산기' 와 견줄 값 */
const round10ppm = (a, ppm) => Math.floor((a * ppm + 5_000_000) / 10_000_000) * 10;

export function build({ E, R, tables, ym, year, today, mealNT }) {
  const supportedLabel = `${+R.supported_until.slice(0, 4)}년 ${+R.supported_until.slice(5, 7)}월`;
  const choices = ymChoices(today || `${ym}-01`).map((c) => c.value);
  const salaryHash = (rateYm) => {
    // 계산기의 기준 달 선택지에 없는 달이면 링크를 만들지 않는다(계산기는 모르는 ym 을 버리고 오늘 요율로 계산한다)
    if (rateYm !== ym && !choices.includes(rateYm)) return null;
    return `basis=year&amount=${ANNUAL}&nonTaxable=${mealNT}&family=${FAMILY}${rateYm !== ym ? `&ym=${rateYm}` : ''}`;
  };
  const pay = (rateYm) => E.netPay({ annual: ANNUAL, nonTaxable: mealNT, family: FAMILY, children: 0, ratio: 100, ym: rateYm }, R, tables);
  const notice = (rateYm, p) => ({
    provisional: p.provisional, stale: p.stale, estimate: Boolean(p.provisional || p.stale),
    provisional_what: p.stale ? [] : provisionalItems(R, rateYm, RATE_KEYS),
    // 정했지만 공포 전인 값 — 계산은 그 정한 값으로 했다(계산기 결과 알림과 같은 문장)
    stage: p.stale ? [] : stageItems(R, rateYm, RATE_KEYS).map((x) => `${E.josa(x.text, '은', '는')} 정해진 값으로 계산했어요(${x.stage}).`),
  });

  const p = pay(ym);
  const { ins, tax } = p;
  const taxable = p.taxable;

  // ── 4대보험 네 줄: 엔진과 같은 순서로 다시 맞춰 보고(다르면 멈춘다) 글이 읽을 값을 만든다 ──
  const pens = ins.pension;
  const pensEmpPpm = pens.total_ppm / 2;
  const pensionCut = Math.floor(taxable / 1000) * 1000;         // 1,000원 미만 버림(상·하한 맞추기 전)
  const pensionRaw = pens.base * pensEmpPpm;                     // ÷ 1,000,000 하기 전
  if (floor10(Math.floor(pensionRaw / 1_000_000)) !== pens.employee) throw new Error('국민연금 식과 엔진 금액이 달라요');

  const h = ins.health;
  const healthRaw = taxable * h.rate_ppm;
  if (floor10(Math.floor(healthRaw / 1_000_000)) !== h.raw) throw new Error('건강보험 전체 보험료 식과 엔진 금액이 달라요');
  if (floor10(Math.floor(h.total / 2)) !== h.employee) throw new Error('건강보험 근로자 몫 식과 엔진 금액이 달라요');

  const l = ins.ltc;
  const ltcNum = h.employee * l.ltc_ppm;                         // ÷ 건강보험료율(ppm) 하기 전
  if (floor10(Math.floor(ltcNum / l.rate_ppm)) !== l.employee) throw new Error('장기요양 식과 엔진 금액이 달라요');
  const ltcRatioPct = Math.round(l.ltc_ppm / l.rate_ppm * 10000) / 100;          // 13.14 (%)
  const ltcRoundedRatio = floor10(Math.floor(h.employee * Math.round(l.ltc_ppm / l.rate_ppm * 10000) / 10000));

  const em = ins.employment;
  const empRaw = taxable * em.employee_ppm;
  if (floor10(Math.floor(empRaw / 1_000_000)) !== em.employee) throw new Error('고용보험 식과 엔진 금액이 달라요');

  // ── 세금 두 줄 ──
  const tableMeta = E.pick(R.income_tax.tables, ym);
  const T = tables[tableMeta.data];
  const localPct = R.income_tax.local_tax_ratio_pct;
  if (floor10(Math.floor(tax.incomeTax * localPct / 100)) !== tax.localTax) throw new Error('지방소득세 식과 엔진 금액이 달라요');
  // 다음 줄(과세 대상이 이 줄의 '미만' 금액에 닿으면 읽는 줄) — 간이세액표가 계단이라는 것을 보이려고
  const nextRow = tax.bracket && !tax.formula && tax.bracket[1] < 10_000_000 ? E.taxTableAmount(tax.bracket[1], FAMILY, T) : null;

  const insTotal = ins.totalEmployee;
  const taxTotal = tax.incomeTax + tax.localTax;
  if (insTotal + taxTotal !== p.deductions || p.gross - p.deductions !== p.net) throw new Error('공제 합계·실수령액이 줄의 합과 달라요');

  // ── 다음 해 1월 요율로 같은 명세서 ──
  const nextYm = `${year + 1}-01`;
  let next = null;
  try {
    const q = pay(nextYm);
    const LINES = [
      ['pension', '국민연금', (x) => x.ins.pension.employee],
      ['health', '건강보험', (x) => x.ins.health.employee],
      ['ltc', '장기요양보험', (x) => x.ins.ltc.employee],
      ['employment', '고용보험', (x) => x.ins.employment.employee],
      ['incomeTax', '소득세', (x) => x.tax.incomeTax],
      ['localTax', '지방소득세', (x) => x.tax.localTax],
    ];
    const pr0 = E.pick(R.pension_rate, ym), pr1 = E.pick(R.pension_rate, nextYm);
    const h0 = E.pick(R.health, ym), h1 = E.pick(R.health, nextYm);
    const e0 = E.pick(R.employment, ym), e1 = E.pick(R.employment, nextYm);
    // 근로자 고용보험료율 인상안(pending.proposed)이 있으면 그 요율로도 — 정해지면(provisional 이 지워지면) 사라진다
    let proposed = null;
    if (!q.stale && e1 && e1.provisional) {
      const pend = (e1.pending || []).find((x) => (x.fields || []).includes('employee_ppm') && x.proposed && x.proposed.employee_ppm != null);
      if (pend && pend.proposed.employee_ppm !== e1.employee_ppm) {
        const RR = { ...R, employment: R.employment.map((x) => (x === e1 ? { ...x, employee_ppm: pend.proposed.employee_ppm } : x)) };
        const qq = E.netPay({ annual: ANNUAL, nonTaxable: mealNT, family: FAMILY, children: 0, ratio: 100, ym: nextYm }, RR, tables);
        proposed = { employee_ppm: pend.proposed.employee_ppm, status: pend.status || null,
          employment: qq.ins.employment.employee, net: qq.net, deductions: qq.deductions };
      }
    }
    next = {
      ym: nextYm, year: year + 1,
      lines: LINES.map(([key, name, f]) => ({ key, name, subj: E.josa(name, '이', '가'), from: f(p), to: f(q), diff: f(q) - f(p) })).filter((x) => x.diff !== 0),
      deductions: q.deductions, net: q.net, net_diff: q.net - p.net, deductions_diff: q.deductions - p.deductions,
      // 바뀌는 요율(글이 '○○이 ○%에서 ○%로' 를 붙인다) — 값이 같으면 빠진다
      rates: [
        ['국민연금 보험료율', pr0.total_ppm, pr1.total_ppm],
        ['건강보험료율', h0.rate_ppm, h1.rate_ppm],
        ['장기요양보험료율', h0.ltc_ppm, h1.ltc_ppm],
        ['근로자 고용보험료율', e0.employee_ppm, e1.employee_ppm],
      ].filter(([, a, b]) => a !== b).map(([name, from_ppm, to_ppm]) => ({ name, subj: E.josa(name, '이', '가'), from_ppm, to_ppm })),
      ...notice(nextYm, q),
      proposed,
      hash: salaryHash(nextYm),
    };
    // 확인하지 못한 달(stale)인데 자료에 바뀌는 값도 없으면 '같아요' 라고 말할 근거가 없다 — 문단을 뺀다
    if (next.stale && next.lines.length === 0) next = null;
  } catch (e) {
    if (!(e instanceof E.InputError)) throw e;
  }

  // 명세서와 견줄 때 쓰는 달 — rates.json pay_calendar(건강보험 정산 달, 국민연금 상·하한이 바뀌는 달)
  const cal = (k) => (R.pay_calendar || []).find((x) => x.key === k) || null;

  return {
    ym, year,
    annual: ANNUAL, divisor: DIVISOR, family: FAMILY,
    gross: p.gross, gross_exact: exact(ANNUAL, DIVISOR), gross_cut: ANNUAL % DIVISOR !== 0,
    meal: p.nonTaxable, taxable,
    ...notice(ym, p), supported_label: supportedLabel,
    pension: {
      cut: pensionCut, dropped: taxable - pensionCut, base: pens.base, floor: pens.floor, ceiling: pens.ceiling,
      clamped: !pens.clamped ? null : pens.base === pens.floor ? 'floor' : 'ceiling',
      total_ppm: pens.total_ppm, employee_ppm: pensEmpPpm,
      exact: exact(pensionRaw, 1_000_000), amount: pens.employee, round10: round10ppm(pens.base, pensEmpPpm),
      // 곱한 값이 10원 단위로 떨어지면 버린 끝수가 없다 — 글이 '10원 미만 버림' 을 붙이지 않는다(2027년 5%: 156,650원)
      trim: pensionRaw !== pens.employee * 1_000_000,
    },
    health: {
      rate_ppm: h.rate_ppm, employee_ppm: h.rate_ppm / 2,
      exact: exact(healthRaw, 1_000_000), raw: h.raw, trim: healthRaw !== h.raw * 1_000_000, total: h.total, clamped: h.clamped,
      premium_floor: h.premium_floor, premium_ceiling: h.premium_ceiling,
      half: h.total / 2, amount: h.employee,
    },
    ltc: {
      ltc_ppm: l.ltc_ppm, rate_ppm: l.rate_ppm, ratio_pct: ltcRatioPct,
      exact: exact(ltcNum, l.rate_ppm), amount: l.employee, trim: ltcNum !== l.employee * l.rate_ppm, rounded_ratio_amount: ltcRoundedRatio,
    },
    employment: { employee_ppm: em.employee_ppm, exact: exact(empRaw, 1_000_000), amount: em.employee, trim: empRaw !== em.employee * 1_000_000,
      round10: round10ppm(taxable, em.employee_ppm) },
    tax: {
      table_from: tableMeta.from, table_basis: tableMeta.basis,
      formula: Boolean(tax.formula), small_exempt: tax.smallExempt,
      bracket_lo: tax.bracket ? tax.bracket[0] : null, bracket_hi: tax.bracket ? tax.bracket[1] : null,
      width: tax.bracket ? tax.bracket[1] - tax.bracket[0] : null,
      table_amount: tax.tableAmount, child_credit: tax.childCredit, ratio: tax.ratio, amount: tax.incomeTax,
      next_row_amount: nextRow ? nextRow.amount : null, next_row_diff: nextRow ? nextRow.amount - tax.tableAmount : null,
      // 이 줄의 '미만' 금액까지 과세 대상이 얼마 남았나
      to_next_row: tax.bracket && !tax.formula ? tax.bracket[1] - taxable : null,
    },
    local: { pct: localPct, exact: exact(tax.incomeTax * localPct, 100), amount: tax.localTax, cut: tax.incomeTax * localPct !== tax.localTax * 100 },
    ins_total: insTotal, tax_total: taxTotal, deductions: p.deductions, net: p.net,
    share_pct: Math.round(p.deductions / p.gross * 1000) / 10,
    next,
    health_settle_month: cal('health_settle')?.month ?? null,
    pension_band_month: cal('pension_band')?.month ?? null,
    salary_hash: salaryHash(ym),
    insurance_hash: `pay=${taxable}&companySize=under150`,
  };
}
