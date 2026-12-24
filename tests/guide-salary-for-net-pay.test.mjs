// 해설 글 guide/salary-for-net-pay.md 의 숫자(scripts/calc/guides/salary-for-net-pay.mjs).
//
// 기대값은 엔진을 부르지 않고 법의 식으로 다시 계산한 실수령액(handNet)과 견준다(월 급여 10,000,000원 미만만 — 표의 범위):
//  · 월 급여 = 연봉 ÷ 12(퇴직금 포함이면 ÷ 13), 원 미만 버림. 과세 대상 = 월 급여 − 비과세 식대(rates.json meal_nontaxable_monthly).
//  · 국민연금 = 기준소득월액(과세 대상에서 1,000원 미만 버리고 상·하한 안으로) × 요율 ÷ 2(국민연금법 제88조, 보건복지부 고시)
//  · 건강보험 = 과세 대상 × 요율(10원 미만 버림, 보험료 하한·상한 안으로) ÷ 2(국민건강보험법 시행령 제44조)
//  · 장기요양 = 건강보험료 × 장기요양보험료율 ÷ 건강보험료율(노인장기요양보험법)
//  · 고용보험 = 과세 대상 × 근로자 요율(고용보험료징수법 시행령 제12조). 모든 보험료·세금은 10원 미만 버림.
//  · 소득세 = 간이세액표(소득세법 시행령 별표 2 — _data 의 표를 이 파일이 직접 찾는다)에서 과세 대상·가족 수 칸,
//    8~20세 자녀 2명이면 비고 3 의 금액을 빼고, 지방소득세 = 소득세 × 10%(지방세법).
//  · 2026년 12월, 연봉 40,960,000원: 월 급여 3,413,333원, 과세 대상 3,213,333원
//    국민연금 3,213,000 × 4.75% = 152,610원, 건강보험 231,030 ÷ 2 = 115,510원, 장기요양 115,510 × 0.9448 ÷ 7.19 = 15,170원,
//    고용보험 28,910원 → 4대보험 312,200원. 간이세액표 3,200~3,220천원 가족 1명 91,460원 + 지방소득세 9,140원 = 100,600원.
//    실수령액 3,413,333 − 312,200 − 100,600 = 3,000,533원 ≥ 3,000,000원. 10,000원 적은 40,950,000원은 2,999,770원.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/salary-for-net-pay.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = read(`_data/${t.data}.json`);
const mealNT = R.income_tax.meal_nontaxable_monthly;
const at = (ym) => build({ E, R, tables, ym, year: +ym.slice(0, 4), today: `${ym}-01`, mealNT, examples: null });

// ── 손계산(엔진을 부르지 않는다) ──
const pick = (list, ym) => list.filter((x) => x.from <= ym).pop();
const f10 = (n) => Math.floor(n / 10) * 10;
function handNet(annual, ym, { nonTaxable = mealNT, family = 1, children = 0, div = 12 } = {}) {
  const gross = Math.floor(annual / div);
  const pay = Math.max(0, gross - nonTaxable);
  assert.ok(pay < 10_000_000, '손계산은 월 1,000만 원 미만 칸만');
  const pr = pick(R.pension_rate, ym), pb = pick(R.pension_band, ym), h = pick(R.health, ym), em = pick(R.employment, ym);
  const base = Math.min(Math.max(Math.floor(pay / 1000) * 1000, pb.floor), pb.ceiling);
  const pension = f10(Math.floor(base * (pr.total_ppm / 2) / 1e6));
  const hTotal = Math.min(Math.max(f10(Math.floor(pay * h.rate_ppm / 1e6)), h.premium_floor), h.premium_ceiling);
  const health = f10(Math.floor(hTotal / 2));
  const ltc = f10(Math.floor(health * h.ltc_ppm / h.rate_ppm));
  const employment = f10(Math.floor(pay * em.employee_ppm / 1e6));
  const T = tables[pick(R.income_tax.tables, ym).data];
  const k = Math.floor(pay / 1000);
  const row = T.rows.find((r) => r[0] <= k && k < r[1]);
  const cc = pick(R.income_tax.child_credit, ym);
  const credit = children === 0 ? 0 : children === 1 ? cc.one : children === 2 ? cc.two : null;
  const income = row ? f10(Math.max(0, row[1 + family] - credit)) : 0;
  const local = f10(Math.floor(income * R.income_tax.local_tax_ratio_pct / 100));
  return { gross, ins: pension + health + ltc + employment, tax: income + local, net: gross - pension - health - ltc - employment - income - local };
}

test('2026년 12월 — 월 3,000,000원에 연봉 40,960,000원(손계산 3,000,533원, 10,000원 적으면 2,999,770원)', () => {
  const g = at('2026-12');
  const h = handNet(40_960_000, '2026-12');
  assert.equal(h.gross, 3_413_333);
  assert.equal(h.ins, 152_610 + 115_510 + 15_170 + 28_910);
  assert.equal(h.tax, 91_460 + 9_140);
  assert.equal(h.net, 3_000_533);
  assert.equal(handNet(40_950_000, '2026-12').net, 2_999_770);
  assert.equal(g.mid.target, 3_000_000);
  assert.equal(g.mid.annual, 40_960_000);
  assert.equal(g.mid.net, 3_000_533);
  assert.equal(g.mid.ins, 312_200); assert.equal(g.mid.tax, 100_600);
  // 글의 비율(소수 첫째 자리): 월 2,000,000원 — 월 급여 2,218,333원, 4대보험 196,090원(8.8%), 소득세·지방소득세 21,830원(0.98% → '1.0')
  assert.equal(g.first.monthly, 2_218_333); assert.equal(g.first.ins, 196_090); assert.equal(g.first.tax, 21_830);
  assert.equal(g.first.ins_pct_t, '8.8'); assert.equal(g.first.tax_pct_t, '1.0'); assert.equal(g.first.ded_pct_t, '9.8');
  assert.equal(g.first.over_pct_t, '10.9');   // 2,218,333 ÷ 2,000,413 = 1.1089
  // 월 5,000,000원 — 월 급여 6,105,833원, 공제 1,105,370원(18.1%), 월 급여가 실수령액 5,000,463원보다 22.1% 많다
  assert.equal(g.last.deductions, 1_105_370); assert.equal(g.last.ded_pct_t, '18.1'); assert.equal(g.last.over_pct_t, '22.1');
  assert.deepEqual(g.mid.path, [36_000_000, 40_020_000, 40_780_000, 40_920_000, 40_960_000]);
  assert.equal(g.mid.path[0], Math.ceil(12 * 3_000_000 / 10_000) * 10_000);   // 공제가 0이어도 연봉 ÷ 12 가 목표에 닿아야 한다
});

for (const ym of ['2026-12', '2027-01', '2027-07']) {
  test(`${ym} — 표의 연봉마다 손계산 실수령액이 목표 이상이고 10,000원 적으면 못 미친다`, () => {
    const g = at(ym);
    assert.deepEqual(g.rows.map((r) => r.target), [2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000]);
    for (const r of g.rows) {
      const h = handNet(r.annual, ym);
      assert.equal(r.net, h.net, `${ym} ${r.target}`);
      assert.equal(r.monthly, Math.floor(r.annual / 12));
      assert.equal(r.ins, h.ins); assert.equal(r.tax, h.tax);
      assert.equal(r.deductions, r.monthly - r.net);
      assert.ok(h.net >= r.target, `${ym} ${r.target}`);
      assert.ok(handNet(r.annual - 10_000, ym).net < r.target, `${ym} ${r.target} − 10,000원`);
      assert.equal(r.annual % 10_000, 0);
      assert.equal(r.over_pct, Math.round((r.monthly / r.net - 1) * 1000) / 10);
      assert.equal(r.path[r.path.length - 1], r.annual);
    }
    // 목표가 오를수록 공제 비율이 커진다(소득세 몫이 커져서) — 글의 '비율이 커져요'
    assert.ok(g.last.ded_pct > g.first.ded_pct && g.last.tax_pct > g.first.tax_pct);
    assert.ok(g.last.ins_pct - g.first.ins_pct < 1);   // 글의 '4대보험은 거의 그대로'
    for (const s of g.steps) assert.equal(s.monthly_up, g.rows.find((r) => r.target === s.to).monthly - g.rows.find((r) => r.target === s.from).monthly);
    assert.ok(g.step_b && g.step_b.monthly_up > g.step_a.monthly_up && g.step_a.net_up === g.step_b.net_up);
  });

  test(`${ym} — 조건을 하나 바꿔 찾은 연봉(비과세 0원, 가족 4명, 퇴직금 포함, 다른 달)도 손계산과 맞는다`, () => {
    const g = at(ym);
    const by = Object.fromEntries(g.conditions.map((c) => [c.key, c]));
    const check = (c, o, yy = ym) => {
      assert.ok(handNet(c.annual, yy, o).net >= 3_000_000, `${ym} ${c.key}`);
      assert.ok(handNet(c.annual - 10_000, yy, o).net < 3_000_000, `${ym} ${c.key} − 10,000원`);
      assert.equal(c.net, handNet(c.annual, yy, o).net);
      assert.equal(c.diff, c.annual - g.mid.annual);
    };
    check(by.nontax0, { nonTaxable: 0 });
    check(by.family4, { family: 4, children: 2 });
    check(by.severance, { div: 13 });
    assert.equal(by.severance.monthly, Math.floor(by.severance.annual / 13));
    check(by.other_ym, {}, g.other_ym);
    assert.ok(by.nontax0.diff > 0 && by.family4.diff < 0 && by.severance.diff > 0);
    // 다른 달: 10~12월이면 내년 1월, 그 밖에는 지난해 12월
    const y = +ym.slice(0, 4), mo = +ym.slice(5, 7);
    assert.equal(g.other_ym, mo >= 10 ? `${y + 1}-01` : `${y - 1}-12`);
  });
}

test('글의 표(salary.reverse)·가정과 다르면 멈춘다', () => {
  const g = at('2026-12');
  const examples = { salary: { reverse: g.rows.map((r) => ({ ...r })), why_differ: { other_ym: g.other_ym, params: { base: { nonTaxable: mealNT, family: 1, children: 0, ratio: 100 } } } } };
  assert.doesNotThrow(() => build({ E, R, tables, ym: '2026-12', year: 2026, mealNT, examples }));
  examples.salary.reverse[2].annual += 10_000;
  assert.throws(() => build({ E, R, tables, ym: '2026-12', year: 2026, mealNT, examples }), /달라요/);
});
