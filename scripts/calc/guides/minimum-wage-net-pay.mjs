// 해설 글 guide/minimum-wage-net-pay.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 최저임금을 받으면 통장에 얼마 들어오나 — 주 40시간 최소 월급(시급 × 209시간)에서 4대보험·소득세·지방소득세를 뺀 금액.
//  · 올해: 이 달(ym) 요율. 다음 해: 최저임금이 정해졌을 때만, 그 해 1월 요율.
//  · 비과세 식대 0원과 R.income_tax.meal_nontaxable_monthly(200,000원)를 나눠 — 식대는 최저임금 월급 안에 든다(최저임금법 제6조 제4항,
//    현금 복리후생비는 2024년부터 전액 산입). 월급(세전)은 같고 과세 대상만 다르다.
//  · 주 15·20·30시간 최소 월급(minimumWageMonthly) → netPay. 비과세 0원.
//  · 가족 1명, 원천징수 100%, 150인 미만 회사(근로자 몫에는 회사 규모가 들어가지 않는다).
// 아직 정해지지 않은 요율(netPay().provisional)·확인하지 못한 달(stale)·아직 고시되지 않은 최저임금(assumed)은 그대로 내보내
// 글이 '(예상)' 과 그 이름을 적는다. 이름은 rates.json 의 provisional_what(views.provisionalItems 와 같은 규칙)에서 읽는다.
import { provisionalItems, stageItems, ymChoices } from '../../../assets/js/calc/views.mjs';

const RATE_KEYS = ['pension_rate', 'pension_band', 'health', 'employment'];
const PART_HOURS = [15, 20, 30];

export function build({ E, R, tables, ym, year, today }) {
  const mealNT = R.income_tax.meal_nontaxable_monthly;
  const choices = ymChoices(today).map((c) => c.value);
  const supportedLabel = `${+R.supported_until.slice(0, 4)}년 ${+R.supported_until.slice(5, 7)}월`;

  // 실수령액 계산기를 이 값으로 여는 # 뒤. 기준 달이 계산기의 선택지에 없으면(1~9월에 내년 1월) 링크를 만들지 않는다 —
  // 계산기는 모르는 ym 을 버리고 오늘 요율로 계산해 표와 다른 금액이 나온다.
  const salaryHash = (gross, nonTaxable, rateYm) => {
    if (rateYm !== ym && !choices.includes(rateYm)) return null;
    return `basis=month&amount=${gross}&nonTaxable=${nonTaxable}${rateYm !== ym ? `&ym=${rateYm}` : ''}`;
  };

  const caseOf = (gross, nonTaxable, rateYm, RR = R) => {
    const p = E.netPay({ monthly: gross, nonTaxable, family: 1, children: 0, ratio: 100, ym: rateYm }, RR, tables);
    const i = p.ins;
    return {
      nonTaxable: p.nonTaxable, gross: p.gross, taxable: p.taxable,
      pension: i.pension.employee, pension_base: i.pension.base, health: i.health.employee, ltc: i.ltc.employee, employment: i.employment.employee,
      // 기준소득월액 × 근로자 요율이 10원 단위로 딱 떨어지지 않으면(끝수를 버렸으면) 글이 '10원 미만을 버려' 를 붙인다
      pension_trim: i.pension.base * (i.pension.total_ppm / 2) !== i.pension.employee * 1_000_000,
      ins: i.totalEmployee, incomeTax: p.tax.incomeTax, localTax: p.tax.localTax, tax: p.tax.incomeTax + p.tax.localTax,
      deductions: p.deductions, net: p.net, provisional: p.provisional, stale: p.stale,
      health_clamped: i.health.clamped, small_exempt: p.tax.smallExempt,
      hash: salaryHash(p.gross, nonTaxable, rateYm),
    };
  };

  // 근로자 고용보험료율 인상안(pending.proposed)이 있으면 그 요율로도 계산한다 — 정해지면(provisional 이 지워지면) 사라진다
  const proposedEmployment = (rateYm, gross, cases) => {
    const entry = E.pick(R.employment, rateYm);
    if (!entry || !entry.provisional) return null;
    const pend = (entry.pending || []).find((x) => (x.fields || []).includes('employee_ppm') && x.proposed && x.proposed.employee_ppm != null);
    if (!pend || pend.proposed.employee_ppm === entry.employee_ppm) return null;
    const RR = { ...R, employment: R.employment.map((x) => (x === entry ? { ...x, employee_ppm: pend.proposed.employee_ppm } : x)) };
    const out = { employee_ppm: pend.proposed.employee_ppm, now_ppm: entry.employee_ppm, status: pend.status || null };
    for (const [k, c] of Object.entries(cases)) {
      const q = caseOf(gross, c.nonTaxable, rateYm, RR);
      out[k] = { employment: q.employment, net: q.net, net_diff: q.net - c.net };
    }
    return out;
  };

  const STAGE_KEY = { 'pension_rate.total_ppm': 'pension_ppm', 'health.rate_ppm': 'health_ppm', 'health.ltc_ppm': 'ltc_ppm', 'employment.employee_ppm': 'employment_ppm' };
  const stageOf = (rateYm) => {
    const out = {};
    for (const k of RATE_KEYS) {
      const p = E.pick(R[k] || [], rateYm);
      for (const d of (p && p.decided) || []) {
        if (!d.stage) continue;
        for (const f of d.fields || []) if (STAGE_KEY[`${k}.${f}`]) out[STAGE_KEY[`${k}.${f}`]] = d.stage;
      }
    }
    return out;
  };

  const yearBlock = (y, rateYm) => {
    const m = E.minimumWageMonthly({ year: y, weeklyHours: 40 }, R);
    const c0 = caseOf(m.minimumMonthly, 0, rateYm);
    const cm = caseOf(m.minimumMonthly, mealNT, rateYm);
    const pr = E.pick(R.pension_rate, rateYm), h = E.pick(R.health, rateYm), em = E.pick(R.employment, rateYm);
    const provisional = c0.provisional || cm.provisional;
    const stale = c0.stale;
    const block = {
      year: y, ym: rateYm, hourly: m.hourly, hours: m.hours, official: m.official, monthly: m.minimumMonthly,
      assumed: m.assumed, basis: m.basis,
      c0, cm,
      meal_gain: cm.net - c0.net, meal_gain_ins: c0.ins - cm.ins, meal_gain_tax: c0.tax - cm.tax, meal_gain_year: (cm.net - c0.net) * 12,
      rates: { pension_ppm: pr.total_ppm, pension_employee_ppm: pr.total_ppm / 2, health_ppm: h.rate_ppm, health_employee_ppm: h.rate_ppm / 2,
               ltc_ppm: h.ltc_ppm, employment_ppm: em.employee_ppm },
      provisional, stale, supported_label: supportedLabel,
      provisional_what: stale ? [] : provisionalItems(R, rateYm, RATE_KEYS),
      // 정했지만 공포 전인 값(예: 장기요양보험료율 0.9994%) — 계산은 그 정한 값으로 했다
      stage: stale ? [] : stageItems(R, rateYm, RATE_KEYS).map((x) => `${E.josa(x.text, '은', '는')} 정해진 값으로 계산했어요(${x.stage}).`),
      // 요율별 '정했지만 공포 전' 단계(rates.json decided[].stage) — 다음 해 문단이 '바뀌어요' 뒤에 붙인다(예: ltc_ppm → '노인장기요양보험법 …공포 전')
      stage_of: stale ? {} : stageOf(rateYm),
      // 건강보험료 상·하한이 이 월급에 걸리는가 — 걸리지 않으면 상·하한이 미정이어도 이 금액은 그대로다
      health_bound_hit: Boolean(c0.health_clamped || cm.health_clamped),
    };
    block.estimate = block.provisional || block.stale || block.assumed;
    block.proposed = stale ? null : proposedEmployment(rateYm, m.minimumMonthly, { c0, cm });
    return block;
  };

  const cur = yearBlock(year, ym);
  const nextYear = year + 1;
  const nextAssumed = E.minimumWage(R, nextYear).assumed;
  const next = nextAssumed ? null : yearBlock(nextYear, `${nextYear}-01`);

  // 올해 → 다음 해: 월급이 오른 만큼 실수령액이 오르지 않는 까닭(항목별 차이)
  const delta = (a, b) => ({
    gross: b.gross - a.gross, pension: b.pension - a.pension, health: b.health - a.health, ltc: b.ltc - a.ltc,
    employment: b.employment - a.employment, ins: b.ins - a.ins, tax: b.tax - a.tax, deductions: b.deductions - a.deductions, net: b.net - a.net,
  });
  const diff = next && { c0: delta(cur.c0, next.c0), cm: delta(cur.cm, next.cm),
    // 요율이 바뀐 것만(글이 '오르고' 를 붙일 것만) — 값이 같으면 빠진다
    changed: ['pension_ppm', 'ltc_ppm', 'health_ppm', 'employment_ppm'].filter((k) => cur.rates[k] !== next.rates[k]) };

  // 주 15·20·30시간 — 최소 월급과 실수령액(비과세 0원)
  const T = tables[E.pick(R.income_tax.tables, ym).data];
  const partRow = (h) => {
    const one = (y, rateYm) => {
      const m = E.minimumWageMonthly({ year: y, weeklyHours: h }, R);
      const c = caseOf(m.minimumMonthly, 0, rateYm);
      return { monthly: m.minimumMonthly, hours: m.hours, holiday: m.holiday, ins: c.ins, tax: c.tax, net: c.net, hash: c.hash };
    };
    return {
      weeklyHours: h,
      // 한 달 소정근로시간(주휴 제외) — 국민연금·건강보험 가입 기준(월 60시간)과 견줄 어림값, 소수 첫째 자리
      month_work_hours: Math.round((h * 365 / 7 / 12) * 10) / 10,
      cur: one(year, ym),
      next: next ? one(nextYear, next.ym) : null,
    };
  };
  const part = PART_HOURS.map(partRow);
  // 간이세액표에서 가족 1명의 소득세가 처음 생기는 월급(천 원 단위 칸의 아래 끝) — 그보다 적으면 소득세가 0원.
  // 표 금액이 1,000원 미만이면 걷지 않으므로(소득세법 제86조 소액부징수, 엔진 incomeTax 와 같은 규칙) 1,000원 이상인 첫 칸을 찾는다
  const firstTaxRow = T.rows.find((r) => r[2] >= 1000);
  const taxFreeBelow = firstTaxRow ? firstTaxRow[0] * 1000 : null;

  // 표에 쓴 달(올해·다음 해) 가운데 건강보험료 하한을 바꾸는 안이 추진 중인 해 — 하한은 월급이 적은 단시간 근로자에게 걸릴 수 있다.
  // 확인하지 못한 달(stale)이면 자료의 안내가 낡았을 수 있어 말하지 않는다.
  const floorPend = (() => {
    for (const b of [cur, next]) {
      if (!b || b.stale) continue;
      const h = E.pick(R.health, b.ym);
      const p = h && h.provisional && (h.pending || []).find((x) => (x.fields || []).includes('premium_floor') && x.what);
      if (p) return { year: b.year, what: p.what, status: p.status || null };
    }
    return null;
  })();

  // 다음 해 최저임금이 자료에 없을 때 — 고시 기한(rates.json pay_calendar min_wage_notice, 최저임금법 제8조: 8월 5일)이
  // 지났으면 '아직 고시되지 않았다' 고 말할 수 없다(자료를 아직 못 넣었을 뿐). /changes/ 의 target_deadline_passed 와 같은 규칙.
  const notice = (R.pay_calendar || []).find((e) => e.key === 'min_wage_notice');
  const pad = (x) => String(x).padStart(2, '0');
  const nextDeadline = notice ? `${year}-${pad(notice.month)}-${pad(notice.day)}` : null;
  const todayStr = today || `${ym}-01`;

  return {
    year, ym, meal: mealNT, local_tax_pct: R.income_tax.local_tax_ratio_pct,
    cur, next, next_year: nextYear, next_assumed: nextAssumed, diff,
    next_deadline: nextDeadline, next_deadline_passed: Boolean(nextAssumed && nextDeadline && todayStr > nextDeadline),
    part, part_hours: PART_HOURS, tax_free_below: taxFreeBelow,
    health_floor_pending: floorPend,
  };
}
