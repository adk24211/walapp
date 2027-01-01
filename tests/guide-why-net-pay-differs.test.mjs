// 해설 글 guide/why-net-pay-differs.md 의 숫자(build_examples.mjs 의 salary.why_differ — scripts/calc/guides/why-net-pay-differs.mjs
// 가 같은 가정으로 따로 계산해 같은지 확인한다).
//
// 기대값은 엔진을 부르지 않고 법의 식으로 다시 계산한 월 실수령액(handNet)과 견준다(월 급여 10,000,000원 미만 — 표의 범위):
//  · 월 급여 = 연봉 ÷ 12(퇴직금 포함이면 ÷ 13), 원 미만 버림. 과세 대상 = 월 급여 − 비과세 식대.
//  · 국민연금 = 기준소득월액(과세 대상에서 1,000원 미만 버리고 상·하한 안으로) × 요율 ÷ 2(국민연금법 제88조, 보건복지부 고시)
//  · 건강보험 = 과세 대상 × 요율(10원 미만 버림, 보험료 하한·상한 안으로) ÷ 2(국민건강보험법 시행령 제44조)
//  · 장기요양 = 건강보험료 × 장기요양보험료율 ÷ 건강보험료율, 고용보험 = 과세 대상 × 근로자 요율. 모두 10원 미만 버림.
//  · 소득세 = 간이세액표(소득세법 시행령 별표 2)의 과세 대상·가족 수 칸 − 8~20세 자녀 공제(비고 3), × 원천징수 비율
//    (80·100·120%, 시행령 제194조) 뒤 10원 미만 버림. 지방소득세 = 소득세 × 10%, 10원 미만 버림.
//  · 2026년 12월, 연봉 50,000,000원: 월 급여 4,166,666원, 과세 대상 3,966,666원.
//    국민연금 3,966,000 × 4.75% = 188,385 → 188,380원, 건강보험 285,200 ÷ 2 = 142,600원, 장기요양 142,600 × 0.9448 ÷ 7.19 = 18,730원,
//    고용보험 35,690원 → 4대보험 385,400원. 간이세액표 3,960~3,980천원 가족 1명 190,620원 + 지방소득세 19,060원 = 209,680원.
//    실수령액 4,166,666 − 385,400 − 209,680 = 3,571,586원.
//    퇴직금 포함(÷ 13): 월 급여 3,846,153원 → 3,333,113원(238,473원 적다).
//    가족 4명(자녀 2명): 88,250 − 45,830 = 42,420원 + 4,240원 = 46,660원 → 163,020원 많다.
//    원천징수 80%: 190,620 × 0.8 = 152,490원 + 15,240원 = 167,730원 → 41,950원 많다(소득세·지방소득세 209,680원의 20.0%).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/why-net-pay-differs.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = read(`_data/${t.data}.json`);
const mealNT = R.income_tax.meal_nontaxable_monthly;
const at = (ym, examples = null) => build({ E, R, tables, ym, year: +ym.slice(0, 4), mealNT, examples });

// ── 손계산(엔진을 부르지 않는다) ──
const pick = (list, ym) => list.filter((x) => x.from <= ym).pop();
const f10 = (n) => Math.floor(n / 10) * 10;
function handNet(annual, ym, { nonTaxable = mealNT, family = 1, children = 0, ratio = 100, div = 12, bands = R.pension_band } = {}) {
  const gross = Math.floor(annual / div);
  const pay = Math.max(0, gross - nonTaxable);
  assert.ok(pay < 10_000_000, '손계산은 월 1,000만 원 미만 칸만');
  const pr = pick(R.pension_rate, ym), pb = pick(bands, ym), h = pick(R.health, ym), em = pick(R.employment, ym);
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
  const credit = children === 0 ? 0 : children === 1 ? cc.one : cc.two + cc.per_extra * (children - 2);
  let income = row ? f10(Math.floor(Math.max(0, row[1 + family] - credit) * ratio / 100)) : 0;
  if (income > 0 && income < 1000) income = 0;   // 소득세법 제86조(소액 부징수)
  const local = f10(Math.floor(income * R.income_tax.local_tax_ratio_pct / 100));
  return { net: gross - pension - health - ltc - employment - income - local, tax: income + local };
}
const ANNUALS = [30_000_000, 50_000_000, 100_000_000];
const handRows = (ym) => {
  const y = +ym.slice(0, 4), mo = +ym.slice(5, 7);
  const other = mo >= 10 ? `${y + 1}-01` : `${y - 1}-12`;
  const base = ANNUALS.map((a) => handNet(a, ym).net);
  const diff = (o, yy = ym) => ANNUALS.map((a, i) => handNet(a, yy, o).net - base[i]);
  return { base, other, d: {
    nontax0: diff({ nonTaxable: 0 }), severance: diff({ div: 13 }), ratio80: diff({ ratio: 80 }), ratio120: diff({ ratio: 120 }),
    family4: diff({ family: 4, children: 2 }), other_ym: diff({}, other),
  } };
};

test('2026년 12월 — 연봉 50,000,000원 기본값 3,571,586원, 퇴직금 포함 −238,473원, 가족 4명 +163,020원(손계산)', () => {
  const g = at('2026-12');
  assert.equal(handNet(50_000_000, '2026-12').net, 4_166_666 - 385_400 - 209_680);
  assert.equal(g.base[1], 3_571_586);
  assert.equal(handNet(50_000_000, '2026-12', { div: 13 }).net, 3_333_113);
  assert.equal(g.d.severance[1], 3_333_113 - 3_571_586);   // −238,473원
  assert.equal(g.d.family4[1], 209_680 - 46_660);
  assert.equal(g.d.ratio80[1], 209_680 - 167_730);
  // 표의 가로: 30,000,000원 · 100,000,000원
  assert.deepEqual(g.base, [2_244_440, 3_571_586, 6_530_923]);
  assert.deepEqual(g.d.ratio80, [6_420, 41_950, 217_090]);
  assert.deepEqual(g.d.family4, [32_070, 163_020, 295_530]);
  assert.deepEqual(g.d.nontax0, [-26_520, -48_810, -59_820]);
  assert.equal(g.other_ym, '2027-01');
  // 기존 보험료 차이에 고용보험 인상분(2,300원·3,970원·8,140원)을 더한다.
  assert.deepEqual(g.d.other_ym, [-8_680, -14_980, -26_840]);
  // '소득세·지방소득세의 20%쯤' — 6,420 ÷ 32,070, 41,950 ÷ 209,680, 217,090 ÷ 1,085,390
  assert.deepEqual(g.base_tax, [32_070, 209_680, 1_085_390]);
  assert.deepEqual(g.ratio80_share_pct, [20, 20, 20]);
});

for (const ym of ['2026-12', '2027-01', '2027-07']) {
  test(`${ym} — 표의 줄마다 손계산과 같다(기본값, 비과세 0원, 퇴직금 포함, 80·120%, 가족 4명, 다른 달 요율)`, () => {
    const g = at(ym), h = handRows(ym);
    assert.deepEqual(g.base, h.base, ym);
    assert.equal(g.other_ym, h.other);
    for (const k of Object.keys(h.d)) assert.deepEqual(g.d[k], h.d[k], `${ym} ${k}`);
    // 글이 말로 하는 것: 연봉이 높을수록 차이가 커진다(가장 낮은 연봉 < 가장 높은 연봉, 절댓값), 80% 는 세금의 20%쯤
    for (const k of ['nontax0', 'severance', 'ratio80', 'family4']) assert.ok(Math.abs(g.d[k][2]) > Math.abs(g.d[k][0]), `${ym} ${k}`);
    for (const p of g.ratio80_share_pct) assert.ok(p >= 19 && p <= 21, `${ym} ${p}%`);
    // 퇴직금 포함이 가운데 연봉에서 가장 큰 차이(글의 '표에서 차이가 가장 커요' — 글은 build_examples 의 biggest 를 읽는다)
    const biggest = Object.entries(g.d).sort((x, y) => Math.abs(y[1][1]) - Math.abs(x[1][1]))[0][0];
    assert.equal(biggest, 'severance');
  });
}

test('국민연금 상·하한을 2026년 7월 전 값으로(6,370,000원) — 연봉 100,000,000원만 (6,590,000 − 6,370,000) × 4.75% = 10,450원 많다', () => {
  const old = R.pension_band.filter((p) => p.from < '2026-07');
  const hand = ANNUALS.map((a) => handNet(a, '2026-12', { bands: old }).net - handNet(a, '2026-12').net);
  assert.deepEqual(hand, [0, 0, (6_590_000 - 6_370_000) * 475 / 10_000]);
  // 글이 읽는 salary.why_differ 를 손계산 값으로 만들어 넘기면 모듈은 멈추지 않는다(같다)
  const h = handRows('2026-12');
  const examples = { salary: { why_differ: {
    annuals: ANNUALS, base: h.base, other_ym: h.other, d: { ...h.d, old_band: hand }, band: { from: '2026-07' },
    params: { base: { nonTaxable: mealNT, family: 1, children: 0, ratio: 100 }, nontax0: { nonTaxable: 0 }, severance: { severanceIncluded: true },
      ratio80: { ratio: 80 }, ratio120: { ratio: 120 }, family4: { family: 4, children: 2 } },
  } } };
  const g = at('2026-12', examples);
  assert.deepEqual(g.d.old_band, hand);
  // 한 칸이라도 다르면 멈춘다
  examples.salary.why_differ.d.family4[1] += 10;
  assert.throws(() => at('2026-12', examples), /달라요/);
});
