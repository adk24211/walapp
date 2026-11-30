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

// ── 내년 1월에 바뀌는 것(홈의 '예고' 상자) ──
// 내년 1월부터 적용되는 항목이 자료에 '실제로' 있을 때만 줄을 낸다. 없으면 말하지 않는다.
const nextYm = `${year + 1}-01`;
const has = (list, ym) => list.some((p) => p.from === ym);
const nextChanges = [];
{
  const mwN = R.minimum_wage.find((m) => m.year === year + 1);
  if (mwN) nextChanges.push({ key: 'min_wage', label: '최저임금 시급', from: mw.hourly, to: mwN.hourly, unit: '원', diff: mwN.hourly - mw.hourly,
    sub: `월 209시간 환산 ${(mwN.hourly * 209).toLocaleString('en-US')}원` });
  if (has(R.pension_rate, nextYm)) { const a = E.pick(R.pension_rate, ym), b = E.pick(R.pension_rate, nextYm);
    if (b.total_ppm !== a.total_ppm) nextChanges.push({ key: 'pension', label: '국민연금 보험료율', from_ppm: a.total_ppm, to_ppm: b.total_ppm, diff_ppm: b.total_ppm - a.total_ppm,
      employee_diff_300: Math.floor(3_000_000 * (b.total_ppm - a.total_ppm) / 2 / 1e6), provisional: !!b.provisional }); }
  if (has(R.health, nextYm)) { const a = E.pick(R.health, ym), b = E.pick(R.health, nextYm);
    nextChanges.push({ key: 'health', label: '건강보험료율', from_ppm: a.rate_ppm, to_ppm: b.rate_ppm, same: a.rate_ppm === b.rate_ppm });
    if (b.ltc_ppm !== a.ltc_ppm) nextChanges.push({ key: 'ltc', label: '장기요양보험료율', from_ppm: a.ltc_ppm, to_ppm: b.ltc_ppm, diff_ppm: b.ltc_ppm - a.ltc_ppm,
      to_of_health_pct: (Math.round(b.ltc_ppm / b.rate_ppm * 10000) / 100).toFixed(2) }); }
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
    by_hours: [40, 35, 30, 25, 20, 15].map((h) => ({
      weeklyHours: h,
      ...E.monthlyHours(h),
      monthly: E.minimumWageMonthly({ year, weeklyHours: h }, R).minimumMonthly,
      next_monthly: E.minimumWageMonthly({ year: year + 1, weeklyHours: h }, R).minimumMonthly,
    })),
  },
  severance: {
    three_years: sev3, five_years: sev5,
    // 같은 3개월 임금이라도 기간이 92일이었다면 — 퇴사 시기에 따라 얼마나 달라지는지 보여 주려고
    five_if92: Math.floor(Math.floor(sev5.total3 * 100 / 92) * 30 * sev5.serviceDays / 36500),
  },
  leave: {
    schedule: E.annualLeave({ startDate: `${year - 1}-01-02`, asOfDate: today }).schedule,
    example: E.annualLeave({ startDate: `${year - 3}-03-02`, asOfDate: `${year}-03-02`, used: 10, monthlyOrdinary: 3_000_000 }),
  },
  unemployment: {
    low: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R),
    high: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 52, insuredYears: 12, monthlyWage: 6_000_000 }, R),
    part: E.unemployment({ leaveDate: `${year}-${ym.slice(5, 7)}-01`, age: 28, insuredYears: 2, monthlyWage: 1_100_000, dailyHours: 4 }, R),
    days: R.unemployment_days,
    leave_day: `${year}-${ym.slice(5, 7)}-01`,
    rule_labels: { raw: '60% 그대로', floor: '하한', cap: '상한', 'floor-over-cap': '하한' },
  },
};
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
    slip_html: H.slipHTML(v),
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
