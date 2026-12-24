// 계산기 페이지의 '예시' 숫자를 계산 엔진으로 만든다 → _data/examples.json
//
// 왜 손으로 적지 않는가: 해설 문장의 숫자를 사람이 적으면 요율이 바뀌는 1월마다
// 글과 계산기가 어긋난다. 예시도 계산기와 같은 엔진·같은 요율 파일에서 나와야 한다.
//
// 기준 달은 빌드하는 날(한국 시간)이다. 워크플로가 매일 다시 빌드하므로 1월 1일
// 빌드부터 예시가 새 요율로 바뀐다. 날짜를 고정하려면: node build_examples.mjs 2026-11
import fs from 'node:fs';
import * as E from '../../assets/js/calc/engine.mjs';
import { won, wonRange } from '../../assets/js/calc/views.mjs';
import { severanceExamples, unemploymentExamples, homeProvisional } from './examples.mjs';

const root = new URL('../../', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('_data/rates.json', root)));
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = JSON.parse(fs.readFileSync(new URL(`_data/${t.data}.json`, root)));

const today = process.argv[2] ? `${process.argv[2]}-01` : E.todayKST();
const ym = E.ymOf(today);
const year = +ym.slice(0, 4);
const label = `${year}년 ${+ym.slice(5, 7)}월`;
const mealNT = R.income_tax.meal_nontaxable_monthly;

const salaryRow = (annual, family = 1, children = 0) => {
  const p = E.netPay({ annual, nonTaxable: mealNT, family, children, ym }, R, tables);
  return { annual, monthly: p.gross, taxable: p.taxable, pension: p.ins.pension.employee, health: p.ins.health.employee,
           ltc: p.ins.ltc.employee, employment: p.ins.employment.employee, incomeTax: p.tax.incomeTax, localTax: p.tax.localTax,
           deductions: p.deductions, net: p.net, annualNet: p.annualNet, bracket: p.tax.bracket };
};

const basic = E.netPay({ annual: 40_000_000, nonTaxable: mealNT, family: 1, children: 0, ym }, R, tables);
const familyCases = [
  { label: '혼자(가족 1명)', family: 1, children: 0 },
  { label: '배우자와 둘(2명)', family: 2, children: 0 },
  { label: '배우자·자녀 1명(3명, 8~20세 자녀 1)', family: 3, children: 1 },
  { label: '배우자·자녀 2명(4명, 8~20세 자녀 2)', family: 4, children: 2 },
].map((c) => {
  const p = E.netPay({ monthly: 3_000_000, nonTaxable: mealNT, family: c.family, children: c.children, ym }, R, tables);
  return { ...c, incomeTax: p.tax.incomeTax, localTax: p.tax.localTax, tableAmount: p.tax.tableAmount, childCredit: p.tax.childCredit, net: p.net };
});

const ins300 = E.insurance({ monthlyPay: 3_000_000, ym, companySize: 'under150' }, R);
const mw = E.minimumWage(R, year);
const mwNext = E.minimumWage(R, year + 1);

// 퇴직금·실업급여 예시 입력은 scripts/calc/examples.mjs(검사가 2026~2034년 빌드를 모두 돌려 본다)
const sevEx = severanceExamples(year, R);
const unEx = unemploymentExamples(R, year, +ym.slice(5, 7));

// 이 달에 적용되는 값 — 해설 문장이 이것만 읽는다(Liquid 에서 기간을 고르지 않도록).
const pr = E.pick(R.pension_rate, ym), pb = E.pick(R.pension_band, ym), h = E.pick(R.health, ym);
const em = E.pick(R.employment, ym), cc = E.pick(R.income_tax.child_credit, ym), tx = E.pick(R.income_tax.tables, ym);
const un = E.pick(R.unemployment, ym);
// 칸(필드) 하나가 발표 전인가 — 항목이 provisional 이고 그 칸을 정한 기록(decided[])이 없을 때. 정했지만 효력 단계가 남았으면 그 단계
const fieldEst = (p, f) => Boolean(p && p.provisional) && !((p.decided || []).some((d) => (d.fields || []).includes(f)));
const fieldStage = (p, f) => ((p && p.decided) || []).find((d) => (d.fields || []).includes(f) && d.stage)?.stage || null;
const now = {
  pension_total_ppm: pr.total_ppm, pension_employee_ppm: pr.total_ppm / 2, pension_floor: pb.floor, pension_ceiling: pb.ceiling,
  pension_band_from: pb.from,
  health_ppm: h.rate_ppm, health_employee_ppm: h.rate_ppm / 2, ltc_ppm: h.ltc_ppm,
  // 건강보험료 하한·상한(고시의 보험료 금액, 근로자·회사 합계)과 거기서 거꾸로 계산한 보수월액 경계(참고용)
  health_premium_floor: h.premium_floor, health_premium_ceiling: h.premium_ceiling,
  // 근로자 몫의 하한·상한 — 엔진처럼 절반에서 10원 미만 버림(고시 금액이 10원의 홀수 배면 ÷ 2 가 5원 단위가 된다)
  health_employee_floor: E.floor10(Math.floor(h.premium_floor / 2)), health_employee_ceiling: E.floor10(Math.floor(h.premium_ceiling / 2)),
  health_pay_floor: E.healthPayBounds(h).floor, health_pay_ceiling: E.healthPayBounds(h).ceiling,
  ltc_of_health_pct: Math.round(h.ltc_ppm / h.rate_ppm * 10000) / 100, // 13.14 (%)
  employment_employee_ppm: em.employee_ppm,
  child_one: cc.one, child_two: cc.two, child_extra: cc.per_extra,
  tax_table_basis: tx.basis,
  min_wage: mw.hourly, min_wage_basis: mw.basis, min_wage_assumed: mw.assumed,
  min_monthly_40h: mw.hourly * R.monthly_standard_hours,
  next_min_wage: mwNext.hourly, next_min_wage_assumed: mwNext.assumed,
  unemployment_cap: un.daily_cap, unemployment_cap_provisional: fieldEst(un, 'daily_cap'),
  // /rates/ 맨 위 '지금 쓰는 값' 표 — 발표 전 값으로 계산하는 칸에 '(예상)', 정했지만 효력 단계가 남은 칸에 '(공포 전)'.
  // 칸(필드) 단위로 본다: 항목이 provisional 이어도 그 칸이 decided[] 에 있으면 정해진 값이다
  // (2027-01 건강보험: 요율·장기요양은 정했고 보험료 상·하한만 발표 전 — 항목 단위로 보면 정해진 7.19% 에 (예상)이 붙었다)
  pension_provisional: fieldEst(pr, 'total_ppm'), pension_band_provisional: fieldEst(pb, 'floor') || fieldEst(pb, 'ceiling'),
  health_provisional: fieldEst(h, 'rate_ppm'), ltc_provisional: fieldEst(h, 'ltc_ppm'), ltc_stage: fieldStage(h, 'ltc_ppm'),
  health_band_provisional: fieldEst(h, 'premium_floor') || fieldEst(h, 'premium_ceiling'),
  employment_provisional: fieldEst(em, 'employee_ppm'),
  tax_table_from: tx.from,
  unemployment_floor_8h: Math.floor(mw.hourly * R.unemployment_floor_ratio_pct / 100 * 8),
};

// ── 내년 1월에 바뀌는 것(홈의 '예고' 상자) ──
// 내년 1월부터 적용되는 항목이 자료에 '실제로' 있을 때만 줄을 낸다. 없으면 말하지 않는다.
const nextYm = `${year + 1}-01`;
const has = (list, ym) => list.some((p) => p.from === ym);
const nextChanges = [];
{
  const mwN = R.minimum_wage.find((m) => m.year === year + 1);
  if (mwN) nextChanges.push({ key: 'min_wage', label: '최저임금 시급', from: mw.hourly, to: mwN.hourly, unit: '원', diff: mwN.hourly - mw.hourly,
    sub: `월 209시간 환산 ${won(mwN.hourly * 209)}` });
  if (has(R.pension_rate, nextYm)) { const a = E.pick(R.pension_rate, ym), b = E.pick(R.pension_rate, nextYm);
    if (b.total_ppm !== a.total_ppm) nextChanges.push({ key: 'pension', label: '국민연금 보험료율', from_ppm: a.total_ppm, to_ppm: b.total_ppm, diff_ppm: b.total_ppm - a.total_ppm,
      employee_diff_300: Math.floor(3_000_000 * (b.total_ppm - a.total_ppm) / 2 / 1e6), provisional: !!b.provisional }); }
  if (has(R.health, nextYm)) { const a = E.pick(R.health, ym), b = E.pick(R.health, nextYm);
    nextChanges.push({ key: 'health', label: '건강보험료율', from_ppm: a.rate_ppm, to_ppm: b.rate_ppm, same: a.rate_ppm === b.rate_ppm });
    // 위원회 의결 뒤 시행령 공포 전처럼 효력이 생기는 단계가 남았으면(decided[].stage) 상자에도 그렇다고 적는다
    const ltcDec = (b.decided || []).find((d) => d.fields.includes('ltc_ppm'));
    if (b.ltc_ppm !== a.ltc_ppm) nextChanges.push({ key: 'ltc', label: '장기요양보험료율', from_ppm: a.ltc_ppm, to_ppm: b.ltc_ppm, diff_ppm: b.ltc_ppm - a.ltc_ppm,
      to_of_health_pct: (Math.round(b.ltc_ppm / b.rate_ppm * 10000) / 100).toFixed(2),
      decided_by: ltcDec?.by || null, stage: ltcDec?.stage || null }); }
  if (has(R.employment, nextYm)) { const a = E.pick(R.employment, ym), b = E.pick(R.employment, nextYm);
    // 정부안 값(pending.proposed)이 있으면 그 값을 함께 낸다 — 홈 상자가 '0.9% → 1.0%' 를 박아 두지 않게
    const pend = (b.pending || []).find((x) => x.fields.includes('employee_ppm'));
    if (b.provisional) nextChanges.push({ key: 'employment_pending', label: '고용보험료율', note: b.provisional_what || b.basis,
      from_ppm: a.employee_ppm, proposed_ppm: pend?.proposed?.employee_ppm ?? null, status: pend?.status || null }); }
}

// ── 연봉 3,000만 → 4,000만 원: 월 급여가 오른 만큼 실수령액이 안 오르는 이유를 숫자로 ──
const s30 = salaryRow(30_000_000), s40 = salaryRow(40_000_000);
const insOf = (r) => r.pension + r.health + r.ltc + r.employment;
const raise = { gross: s40.monthly - s30.monthly, net: s40.net - s30.net,
  ins: insOf(s40) - insOf(s30), tax: (s40.incomeTax + s40.localTax) - (s30.incomeTax + s30.localTax) };
raise.gap = raise.gross - raise.net;

// ── 계산기마다 실수령액이 다른 이유(guide/why-net-pay-differs.md, 요약은 salary.md #why-differ) ──
// 같은 연봉이라도 계산기가 깔고 있는 가정 하나만 달라도 실수령액이 달라진다. 가정을 하나씩만 바꿔
// 엔진으로 다시 계산하고, 기본(비과세 식대·가족 1명·100%·이 달 요율)과의 차이를 낸다. 숫자는 모두 이 계산이다.
const provWhat = (ymX) => [...new Set(['pension_rate', 'pension_band', 'health', 'employment']
  .map((k) => E.pick(R[k], ymX)).filter((p) => p && p.provisional).map((p) => p.provisional_what || p.basis))];
const whyDiffer = (() => {
  const base = { nonTaxable: mealNT, family: 1, children: 0, ratio: 100 };
  // 가정 하나씩만 바꾼 값 — 페이지의 줄 이름과 문장('원천징수 80%로', '가족 4명(8~20세 자녀 2명)')도 이것을 읽는다
  const params = {
    nontax0: { nonTaxable: 0 },
    severance: { severanceIncluded: true },
    ratio80: { ratio: 80 },
    ratio120: { ratio: 120 },
    family4: { family: 4, children: 2 },
  };
  const annuals = [30, 50, 100].map((m) => m * 1_000_000);
  const netOf = (annual, o = {}, RR = R) => E.netPay({ annual, ...base, ym, ...o }, RR, tables).net;
  // 요율이 다른 달: 10~12월에는 내년 1월(곧 바뀔 요율), 그 밖에는 지난해 12월(바뀌기 전 요율)
  const otherYm = +ym.slice(5, 7) >= 10 ? `${year + 1}-01` : `${year - 1}-12`;
  // 두 달 사이에 실제로 바뀌는(바뀐) 요율 — 바뀌는 달마다 묶는다. 이름은 모두 받침으로 끝난다(페이지가 '이' 를 붙인다).
  const otherChanges = (() => {
    const [lo, hi] = otherYm < ym ? [otherYm, ym] : [ym, otherYm];
    const items = [
      ['국민연금 보험료율', R.pension_rate, (x) => x.total_ppm],
      ['국민연금 상·하한', R.pension_band, (x) => `${x.floor}-${x.ceiling}`],
      ['건강보험료율', R.health, (x) => x.rate_ppm],
      ['장기요양보험료율', R.health, (x) => x.ltc_ppm, 'ltc_ppm'],
      ['고용보험료율', R.employment, (x) => x.employee_ppm],
    ];
    const groups = [];
    for (const [what, list, val, field] of items) {
      const a = E.pick(list, lo), b = E.pick(list, hi);
      if (!a || !b || val(a) === val(b)) continue;
      // 의결했지만 효력 단계(시행령 공포 등)가 남은 값은 '바뀌어요' 라고 단정하지 않게 그 단계를 붙인다(홈 상자의 next_changes 와 같은 자료).
      // 적용 달이 지나도 단계가 남아 있으면 '바뀌었어요' 로 묶지 않는다 — changes.mjs finish() 와 같은 규칙
      const stage = field ? fieldStage(b, field) : null;
      const past = b.from <= ym && !stage;
      let g = groups.find((x) => x.from === b.from && x.past === past);
      if (!g) groups.push(g = { from: b.from, past, what: [] });
      g.what.push(stage ? `${what}(${/시행령/.test(stage) && /공포 전/.test(stage) ? '시행령 공포 전' : stage})` : what);
    }
    return groups.sort((x, y) => (x.from < y.from ? -1 : 1));
  })();
  // 국민연금 상·하한을 7월에 바뀌기 전 값으로: 지금 상·하한 항목(과 그 뒤)을 뺀 자료로 계산한다.
  // 지금 상·하한이 12개월을 넘게 묵었거나(다음 7월 값이 자료에 아직 없다) 자료가 다루는 달을 지났으면 줄을 뺀다 —
  // '7월부터 올랐어요' 가 지난해 이야기를 최신처럼 말하게 되니까.
  const monthsSince = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const bandFresh = monthsSince(pb.from, ym) < 12 && !(R.supported_until && ym > R.supported_until);
  const prevBand = bandFresh ? R.pension_band.filter((p) => p.from < pb.from).pop() || null : null;
  const Rold = prevBand ? { ...R, pension_band: R.pension_band.filter((p) => p.from < pb.from) } : null;
  const variants = {
    nontax0: (a) => netOf(a, params.nontax0),
    severance: (a) => netOf(a, params.severance),
    other_ym: (a) => netOf(a, { ym: otherYm }),
    old_band: Rold ? (a) => netOf(a, {}, Rold) : null,
    ratio80: (a) => netOf(a, params.ratio80),
    ratio120: (a) => netOf(a, params.ratio120),
    family4: (a) => netOf(a, params.family4),
  };
  const baseNet = annuals.map((a) => netOf(a));
  const d = {};
  for (const [k, f] of Object.entries(variants)) {
    if (!f) continue;
    // 자료가 없는 달(간이세액표 시행 전 등)이면 그 줄만 뺀다 — 페이지는 줄이 있을 때만 그린다
    try { d[k] = annuals.map((a, i) => f(a) - baseNet[i]); } catch (e) { if (!(e instanceof E.InputError)) throw e; }
  }
  // 가운데 연봉에서 차이가 가장 큰 가정 — 본문이 '가장 커요' 라고 말해도 되는지
  const mid = 1;
  const biggest = Object.entries(d).sort((x, y) => Math.abs(y[1][mid]) - Math.abs(x[1][mid]))[0]?.[0] ?? null;
  return {
    annuals, base: baseNet, d, mid, biggest, params: { base, ...params },
    other_ym: otherYm, other_is_next: otherYm > ym, other_provisional: provWhat(otherYm), other_changes: otherChanges,
    band: prevBand && { from: pb.from, floor: pb.floor, ceiling: pb.ceiling, prev_from: prevBand.from, prev_floor: prevBand.floor, prev_ceiling: prevBand.ceiling },
  };
})();

// ── 실수령액으로 연봉 찾기(guide/salary-for-net-pay.md, 요약은 salary.md #reverse) — 목표 실수령액마다 필요한 가장 적은 연봉(만 원 단위) ──
const reverseRows = [2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000].map((targetNet) => {
  const r = E.annualForNet({ targetNet, ...whyDiffer.params.base, ym }, R, tables);   // 페이지가 같은 가정(params.base)을 적는다
  return { target: targetNet, annual: r.annual, monthly: r.pay.gross, net: r.pay.net, below_annual: r.below.annual, below_net: r.below.net,
           steps: r.path.length, dip: r.dip };
});
// 연봉이 만 원 늘었는데 실수령액이 준 첫 곳(연봉 4,000만 원부터 찾는다) — 간이세액표 칸이 바뀌는 자리
const dipExample = (() => {
  const row = (annual) => E.netPay({ annual, ...whyDiffer.params.base, ym }, R, tables);
  const bracketText = (b) => (b ? `${wonRange(b[0], b[1])} 구간` : '');
  for (let a = 40_000_000; a < 60_000_000; a += 10_000) {
    const x = row(a), y = row(a + 10_000);
    if (y.net < x.net && !x.tax.formula && !y.tax.formula) {
      return { annual: a, net: x.net, taxable: x.taxable, tax: x.tax.incomeTax + x.tax.localTax, bracket: bracketText(x.tax.bracket),
               next_annual: a + 10_000, next_net: y.net, next_taxable: y.taxable, next_tax: y.tax.incomeTax + y.tax.localTax, next_bracket: bracketText(y.tax.bracket),
               gross_up: y.gross - x.gross, ins_up: y.ins.totalEmployee - x.ins.totalEmployee, tax_up: (y.tax.incomeTax + y.tax.localTax) - (x.tax.incomeTax + x.tax.localTax),
               drop: x.net - y.net };
    }
  }
  return null;
})();
// 10~12월: 실수령액표에 내년 1월 요율 열을 붙인다(발표 전 값은 지금 값으로 계산하고 그렇다고 적는다)
const tableNextYm = +ym.slice(5, 7) >= 10 ? `${year + 1}-01` : null;
const nextNetOf = (annual) => E.netPay({ annual, nonTaxable: mealNT, family: 1, children: 0, ratio: 100, ym: tableNextYm }, R, tables).net;

const out = {
  _about: 'scripts/calc/build_examples.mjs 가 만든 파일. 손으로 고치지 말 것 — 다음 빌드에서 덮어쓴다.',
  as_of: today,
  ym,
  label,
  year,
  provisional: basic.provisional,
  stale: basic.stale,
  // 홈의 큰 숫자·계산기 카드가 발표 전 값에 기대는지(카드마다) — 기대면 '(예상)' 과 /rates/ 링크를 붙인다
  home_provisional: homeProvisional(R, tables, ym),
  meal_nontaxable: mealNT,
  now,
  salary: {
    basic: salaryRow(40_000_000),
    by_annual: [24, 30, 36, 40, 45, 50, 60, 70, 80, 100].map((m) => {
      const row = salaryRow(m * 1_000_000);
      return tableNextYm ? { ...row, next_net: nextNetOf(row.annual) } : row;
    }),
    next_ym: tableNextYm,
    next_provisional: tableNextYm ? provWhat(tableNextYm) : [],
    family_300: familyCases,
    why_differ: whyDiffer,
    reverse: reverseRows,
    dip: dipExample,
  },
  next_ym: nextYm,
  next_changes: nextChanges,
  raise_30_40: raise,
  insurance: {
    basic: {
      pay: 3_000_000,
      pension: ins300.pension.employee, health: ins300.health.employee, ltc: ins300.ltc.employee, employment: ins300.employment.employee,
      employee: ins300.totalEmployee,
      pension_er: ins300.pension.employer, health_er: ins300.health.employer, ltc_er: ins300.ltc.employer, employment_er: ins300.employment.employer,
      employer: ins300.totalEmployer,
    },
    // 첫 줄은 그해 최저임금 주 40시간 월급 — 해가 바뀌면 같이 바뀐다(값을 박아 두면 1월 1일에 틀린다)
    by_pay: [mw.hourly * R.monthly_standard_hours, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000].map((pay) => {
      const i = E.insurance({ monthlyPay: pay, ym, companySize: 'under150' }, R);
      return { pay, pension: i.pension.employee, health: i.health.employee, ltc: i.ltc.employee, employment: i.employment.employee, employee: i.totalEmployee, employer: i.totalEmployer };
    }),
  },
  weekly: {
    hourly: mw.hourly,
    by_hours: [14, 15, 20, 25, 30, 40].map((h) => E.weeklyHolidayPay({ hourly: mw.hourly, weeklyHours: h })),
  },
  minimum: {
    year, hourly: mw.hourly, next_year: year + 1, next_hourly: mwNext.hourly, next_assumed: mwNext.assumed,
    // 다음 해 값이 자료에 없는데 고시 기한(8월 5일, pay_calendar min_wage_notice)이 지났으면 '아직 정해지지 않았어요' 라고 쓰지 않는다
    // (해설 글 minimum-wage-net-pay 등과 /changes/ 의 target_deadline_passed 와 같은 규칙)
    next_deadline_passed: (() => {
      const n = (R.pay_calendar || []).find((e) => e.key === 'min_wage_notice');
      const pad = (x) => String(x).padStart(2, '0');
      return Boolean(mwNext.assumed && n && today > `${year}-${pad(n.month)}-${pad(n.day)}`);
    })(),
    // 월 환산 시간: 주 40시간은 고시의 209시간, 그 밖은 법 계산식 그대로(소수 둘째 자리까지 보이는 값) — 계산기와 같은 엔진
    by_hours: [40, 35, 30, 25, 20, 15].map((h) => {
      const m = E.minimumWageMonthly({ year, weeklyHours: h }, R);
      return { weeklyHours: h, holiday: m.holiday, hours: m.hours, official: m.official,
        monthly: m.minimumMonthly, next_monthly: E.minimumWageMonthly({ year: year + 1, weeklyHours: h }, R).minimumMonthly };
    }),
  },
  // five_if92: 같은 3개월 임금이라도 기간이 92일이었다면 — 퇴사 시기에 따라 얼마나 달라지는지 보여 주려고
  severance: sevEx,
  leave: {
    schedule: E.annualLeave({ startDate: `${year - 1}-01-02`, asOfDate: today }).schedule,
    example: E.annualLeave({ startDate: `${year - 3}-03-02`, asOfDate: `${year}-03-02`, used: 10, monthlyOrdinary: 3_000_000 }, R),
  },
  unemployment: {
    ...unEx,
    days: R.unemployment_days,
    rule_labels: { raw: '60% 그대로', floor: '하한', cap: '상한', 'floor-over-cap': '하한' },
  },
};
// ── 해설 글(guide/*.md)의 숫자 — scripts/calc/guides/<글 이름>.mjs 마다 build(ctx) 를 불러 out.guides[글 이름] 에 둔다 ──
// 글 하나 = 모듈 하나(글을 더할 때 이 파일을 고치지 않는다). 모듈은 엔진(E)·요율(R)·간이세액표(tables)·기준 달(ym)만 받아
// 숫자를 낸다 — 글에 숫자를 손으로 적지 않는다. 모듈 하나가 깨지면 빌드를 멈춘다(GUIDES_LENIENT=1 이면 알리고 건너뛴다 —
// 여러 글을 한꺼번에 쓰는 동안만).
const guideDir = new URL('scripts/calc/guides/', root);
out.guides = {};
const guideErrors = [];
for (const f of fs.readdirSync(guideDir).filter((x) => x.endsWith('.mjs')).sort()) {
  const name = f.replace(/\.mjs$/, '');
  try {
    const mod = await import(new URL(f, guideDir));
    out.guides[name] = await mod.build({ E, R, tables, ym, year, today, label, mealNT, won, wonRange, examples: out });
  } catch (e) {
    guideErrors.push(`${f}: ${e && e.stack || e}`);
  }
}
if (guideErrors.length) {
  console.error(`해설 글 숫자를 만들지 못했어요:\n${guideErrors.join('\n')}`);
  if (process.env.GUIDES_LENIENT !== '1') process.exit(1);
}

fs.writeFileSync(new URL('_data/examples.json', root), JSON.stringify(out, null, 1) + '\n');
console.log(`_data/examples.json — ${label} 기준 (연봉 4,000만원 → 월 ${out.salary.basic.net.toLocaleString('ko-KR')}원)`);

// ── 새해에 바뀌는 것(/changes/) ─────────────────────────────────────────
// 상태(확정·추진 중·미발표·적용)와 연봉별 차이를 rates.json 과 엔진으로 만든다. 날짜가 지나면 저절로 바뀐다.
const { buildChanges } = await import('./changes.mjs');
const changes = buildChanges({ R, tables, today });
fs.writeFileSync(new URL('_data/changes.json', root), JSON.stringify(changes, null, 1) + '\n');
console.log(`_data/changes.json — ${changes.title} (${Object.entries(changes.counts).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ')})`);

// ── 미리 그린 결과(_data/views.json) ─────────────────────────────────────
// 계산기 페이지는 기본값으로 계산한 명세서를 HTML 에 넣어 둔다. 브라우저의 계산기와
// 같은 함수(views.mjs · render.mjs)로 그리므로 둘이 어긋날 수 없다.
const V = await import('../../assets/js/calc/views.mjs');
const H = await import('../../assets/js/calc/render.mjs');
const defs = V.defaults(today, R);
const views = { _about: 'scripts/calc/build_examples.mjs 가 만든 파일. 손으로 고치지 말 것.', as_of: today, ym_choices: V.ymChoices(today) };
for (const key of Object.keys(V.BUILDERS)) {
  const v = V.buildView(key, defs[key], R, tables);
  views[key] = {
    defaults: defs[key],
    slip_html: H.slipHTML(v),   // 알림(notes)도 이 안에 — 답 바로 아래
    steps_html: H.stepsHTML(v),
    summary: v.summary,
    caption: v.caption,
    after: v.after,
    net: v.net,
  };
}
fs.writeFileSync(new URL('_data/views.json', root), JSON.stringify(views, null, 1) + '\n');
console.log(`_data/views.json — 계산기 ${Object.keys(V.BUILDERS).length}개의 기본 결과`);
