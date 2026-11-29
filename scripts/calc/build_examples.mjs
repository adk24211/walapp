// 계산기 페이지의 '예시' 숫자를 계산 엔진으로 만든다 → _data/examples.json
//
// 왜 손으로 적지 않는가: 해설 문장의 숫자를 사람이 적으면 요율이 바뀌는 1월마다
// 글과 계산기가 어긋난다. 예시도 계산기와 같은 엔진·같은 요율 파일에서 나와야 한다.
//
// 기준 달은 빌드하는 날(한국 시간)이다. 워크플로가 매일 다시 빌드하므로 1월 1일
// 빌드부터 예시가 새 요율로 바뀐다. 날짜를 고정하려면: node build_examples.mjs 2026-11
import fs from 'node:fs';
import * as E from '../../assets/js/calc/engine.mjs';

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

const sev3 = E.severance({ startDate: `${year - 3}-01-02`, lastWorkDate: `${year - 1}-12-31`, monthlyWage: 3_000_000 });
const sev5 = E.severance({ startDate: `${year - 5}-03-02`, lastWorkDate: `${year}-02-28`, monthlyWage: 3_500_000, bonusAnnual: 4_000_000 });

// 이 달에 적용되는 값 — 해설 문장이 이것만 읽는다(Liquid 에서 기간을 고르지 않도록).
const pr = E.pick(R.pension_rate, ym), pb = E.pick(R.pension_band, ym), h = E.pick(R.health, ym);
const em = E.pick(R.employment, ym), cc = E.pick(R.income_tax.child_credit, ym), tx = E.pick(R.income_tax.tables, ym);
const un = E.pick(R.unemployment, ym);
const now = {
  pension_total_ppm: pr.total_ppm, pension_employee_ppm: pr.total_ppm / 2, pension_floor: pb.floor, pension_ceiling: pb.ceiling,
  pension_band_from: pb.from,
  health_ppm: h.rate_ppm, health_employee_ppm: h.rate_ppm / 2, ltc_ppm: h.ltc_ppm,
  ltc_of_health_pct: Math.round(h.ltc_ppm / h.rate_ppm * 10000) / 100, // 13.14 (%)
  employment_employee_ppm: em.employee_ppm,
  child_one: cc.one, child_two: cc.two, child_extra: cc.per_extra,
  tax_table_basis: tx.basis,
  min_wage: mw.hourly, min_wage_basis: mw.basis, min_wage_assumed: mw.assumed,
  min_monthly_40h: mw.hourly * R.monthly_standard_hours,
  next_min_wage: mwNext.hourly, next_min_wage_assumed: mwNext.assumed,
  unemployment_cap: un.daily_cap, unemployment_cap_provisional: Boolean(un.provisional),
  unemployment_floor_8h: Math.floor(mw.hourly * R.unemployment_floor_ratio_pct / 100 * 8),
};

const out = {
  _about: 'scripts/calc/build_examples.mjs 가 만든 파일. 손으로 고치지 말 것 — 다음 빌드에서 덮어쓴다.',
  as_of: today,
  ym,
  label,
  year,
  provisional: basic.provisional,
  stale: basic.stale,
  meal_nontaxable: mealNT,
  now,
  salary: {
    basic: salaryRow(40_000_000),
    by_annual: [24, 30, 36, 40, 45, 50, 60, 70, 80, 100].map((m) => salaryRow(m * 1_000_000)),
    family_300: familyCases,
  },
  insurance: {
    basic: {
      pay: 3_000_000,
      pension: ins300.pension.employee, health: ins300.health.employee, ltc: ins300.ltc.employee, employment: ins300.employment.employee,
      employee: ins300.totalEmployee,
      pension_er: ins300.pension.employer, health_er: ins300.health.employer, ltc_er: ins300.ltc.employer, employment_er: ins300.employment.employer,
      employer: ins300.totalEmployer,
    },
    by_pay: [2_156_880, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000].map((pay) => {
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
    by_hours: [40, 35, 30, 25, 20, 15].map((h) => ({
      weeklyHours: h,
      ...E.monthlyHours(h),
      monthly: E.minimumWageMonthly({ year, weeklyHours: h }, R).minimumMonthly,
      next_monthly: E.minimumWageMonthly({ year: year + 1, weeklyHours: h }, R).minimumMonthly,
    })),
  },
  severance: { three_years: sev3, five_years: sev5 },
  leave: {
    schedule: E.annualLeave({ startDate: `${year - 1}-01-02`, asOfDate: today }).schedule,
    example: E.annualLeave({ startDate: `${year - 3}-03-02`, asOfDate: `${year}-03-02`, used: 10, monthlyOrdinary: 3_000_000 }),
  },
  unemployment: {
    low: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R),
    high: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 52, insuredYears: 12, monthlyWage: 6_000_000 }, R),
    part: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 28, insuredYears: 2, monthlyWage: 1_100_000, dailyHours: 4 }, R),
    days: R.unemployment_days,
  },
};
fs.writeFileSync(new URL('_data/examples.json', root), JSON.stringify(out, null, 1) + '\n');
console.log(`_data/examples.json — ${label} 기준 (연봉 4,000만원 → 월 ${out.salary.basic.net.toLocaleString('ko-KR')}원)`);

// ── 미리 그린 결과(_data/views.json) ─────────────────────────────────────
// 계산기 페이지는 기본값으로 계산한 명세서를 HTML 에 넣어 둔다. 브라우저의 계산기와
// 같은 함수(views.mjs · render.mjs)로 그리므로 둘이 어긋날 수 없다.
const V = await import('../../assets/js/calc/views.mjs');
const H = await import('../../assets/js/calc/render.mjs');
const defs = V.defaults(today, R);
const seal = R.checked_on.slice(2).replaceAll('-', '.');
const views = { _about: 'scripts/calc/build_examples.mjs 가 만든 파일. 손으로 고치지 말 것.', as_of: today, seal, ym_choices: V.ymChoices(today) };
for (const key of Object.keys(V.BUILDERS)) {
  const v = V.buildView(key, defs[key], R, tables);
  views[key] = {
    defaults: defs[key],
    slip_html: H.slipHTML(v, { seal }),
    answer_html: H.answerHTML(v),
    notes_html: H.notesHTML(v),
    steps_html: H.stepsHTML(v),
    summary: v.summary,
    caption: v.caption,
    after: v.after,
    net: v.net,
  };
}
fs.writeFileSync(new URL('_data/views.json', root), JSON.stringify(views, null, 1) + '\n');
console.log(`_data/views.json — 계산기 ${Object.keys(V.BUILDERS).length}개의 기본 결과`);
