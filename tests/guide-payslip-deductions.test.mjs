// 해설 글 guide/payslip-deductions.md(급여명세서 공제 6줄은 어떻게 계산된 건가요?)의 숫자.
//
// 기대값은 모듈이 부르는 엔진이 아니라 법 조문·고시의 식으로 따로 손계산한 값이다(연봉 40,000,000원, 식대 200,000원, 가족 1명):
//  · 월 급여: 40,000,000 ÷ 12 = 3,333,333.333 → 원 미만 버림 3,333,333원. 과세 대상 = 3,333,333 − 200,000 = 3,133,333원
//    (식대 월 200,000원 비과세 — 소득세법 제12조 제3호)
//  · 국민연금: 기준소득월액 = 3,133,333 의 1,000원 미만 버림 3,133,000원(상·하한 410,000~6,590,000원 사이) × 보험료율 ÷ 2,
//    10원 미만 버림. 2026년 9.5%(4.75%) → 148,817.5 → 148,810원, 2027년 10%(5%) → 156,650원, 2028년 10.5% → 164,482.5 → 164,480원
//    (국민연금법 부칙 제4조, 법률 제20903호)
//  · 건강보험: 3,133,333 × 7.19% = 225,286.642… → 10원 미만 버림 225,280원(전체) → 절반 112,640원(국민건강보험법 제76조)
//  · 장기요양: 112,640 × 장기요양보험료율 ÷ 7.19%, 10원 미만 버림. 2026년 0.9448% → 14,801.43… → 14,800원,
//    2027년 0.9994% → 15,656.80… → 15,650원
//  · 고용보험: 3,133,333 × 0.9% = 28,199.997 → 28,190원(고용보험료징수법 시행령 제12조). 반올림하면 28,200원
//  · 소득세: 소득세법 시행령 별표 2(2026.2.27 개정) '3,120천원 이상 3,140천원 미만' 줄의 가족 1명 칸 84,620원 —
//    다음 줄(3,140천원 이상)은 86,330원. 지방소득세는 그 10% 8,462 → 8,460원
//  · 합계 2026-12: 148,810 + 112,640 + 14,800 + 28,190 + 84,620 + 8,460 = 397,520원, 실수령액 3,333,333 − 397,520 = 2,935,813원
//    2027-01: 156,650 + 112,640 + 15,650 + 28,190 + 84,620 + 8,460 = 406,210원 → 2,927,123원
//    고용보험료율이 정부안 1.0%가 되면 3,133,333 × 1% = 31,333.33 → 31,330원, 실수령액 2,927,123 − 3,140 = 2,923,983원
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/payslip-deductions.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = read(`_data/${t.data}.json`);

const ctxOf = (ym, RR = R) => ({ E, R: RR, tables, ym, year: +ym.slice(0, 4), today: `${ym}-01`, label: ym,
  mealNT: RR.income_tax.meal_nontaxable_monthly, examples: {} });

test('2026-12 — 공제 6줄을 법 조문의 식으로 손계산한 값과 같다', () => {
  const g = build(ctxOf('2026-12'));
  assert.equal(g.gross, 3_333_333);
  assert.equal(g.gross_exact, '3333333.333');
  assert.equal(g.meal, 200_000);
  assert.equal(g.taxable, 3_133_333);
  // 국민연금
  assert.equal(g.pension.cut, 3_133_000);
  assert.equal(g.pension.dropped, 333);
  assert.equal(g.pension.base, 3_133_000);
  assert.equal(g.pension.clamped, null);
  assert.equal(g.pension.employee_ppm, 47_500);
  assert.equal(g.pension.exact, '148817.5');
  assert.equal(g.pension.amount, 148_810);
  assert.equal(g.pension.round10, 148_820);
  // 건강보험
  assert.equal(g.health.exact, '225286.642');
  assert.equal(g.health.raw, 225_280);
  assert.equal(g.health.half, 112_640);
  assert.equal(g.health.amount, 112_640);
  assert.equal(g.health.clamped, null);
  // 장기요양
  assert.equal(g.ltc.exact, '14801.428');
  assert.equal(g.ltc.amount, 14_800);
  assert.equal(g.ltc.ratio_pct, 13.14);
  assert.equal(g.ltc.rounded_ratio_amount, 14_800);      // 112,640 × 13.14% = 14,800.896 → 14,800
  // 고용보험
  assert.equal(g.employment.exact, '28199.997');
  assert.equal(g.employment.amount, 28_190);
  assert.equal(g.employment.round10, 28_200);
  // 소득세·지방소득세
  assert.equal(g.tax.bracket_lo, 3_120_000);
  assert.equal(g.tax.bracket_hi, 3_140_000);
  assert.equal(g.tax.width, 20_000);
  assert.equal(g.tax.table_amount, 84_620);
  assert.equal(g.tax.amount, 84_620);
  assert.equal(g.tax.child_credit, 0);
  assert.equal(g.tax.next_row_amount, 86_330);
  assert.equal(g.tax.next_row_diff, 1_710);
  assert.equal(g.tax.to_next_row, 3_140_000 - 3_133_333);
  assert.equal(g.local.exact, '8462');
  assert.equal(g.local.amount, 8_460);
  assert.equal(g.local.cut, true);
  // 합계
  assert.equal(g.ins_total, 148_810 + 112_640 + 14_800 + 28_190);
  assert.equal(g.tax_total, 84_620 + 8_460);
  assert.equal(g.deductions, 397_520);
  assert.equal(g.net, 2_935_813);
  assert.equal(g.estimate, false);
  assert.deepEqual(g.provisional_what, []);
  assert.equal(g.salary_hash, 'basis=year&amount=40000000&nonTaxable=200000&family=1');
  assert.equal(g.insurance_hash, 'pay=3133333&companySize=under150');
});

// 2027년 근로자 고용보험료율은 자료에서 읽어 손계산한다 — 지금(2026-12) 자료는 0.9%(인상 추진 중, provisional)이고, 정해지면 그 값이다
const e27 = E.pick(R.employment, '2027-01');
const emp27 = Math.floor(Math.floor(3_133_333 * e27.employee_ppm / 1e6) / 10) * 10;
const ded27 = 156_650 + 112_640 + 15_650 + emp27 + 84_620 + 8_460;

test('2026-12 — 다음 해 1월(2027-01) 요율로 같은 명세서: 국민연금 5%, 장기요양 0.9994%, 발표 전 값은 예상', () => {
  const n = build(ctxOf('2026-12')).next;
  assert.ok(n);
  assert.equal(n.ym, '2027-01');
  assert.deepEqual(n.lines.filter((l) => l.key !== 'employment').map((l) => [l.key, l.from, l.to]), [['pension', 148_810, 156_650], ['ltc', 14_800, 15_650]]);
  assert.equal(n.lines[0].subj, '국민연금이');
  assert.equal(n.deductions, ded27);
  assert.equal(n.net, 3_333_333 - ded27);
  assert.deepEqual(n.rates.filter((r) => r.name !== '근로자 고용보험료율').map((r) => [r.name, r.from_ppm, r.to_ppm]),
    [['국민연금 보험료율', 95_000, 100_000], ['장기요양보험료율', 9_448, 9_994]]);
  assert.equal(n.stale, false);
  if (e27.provisional) {
    // 지금 자료: 2027년 건강보험료 상·하한과 고용보험료율이 발표 전 → 예상, 정부안(1.0%)으로도 계산
    assert.equal(n.estimate, true);
    assert.ok(n.provisional_what.some((x) => x.includes('고용보험료율')));
    assert.equal(n.deductions, 406_210);
    assert.equal(n.net, 2_927_123);
    assert.ok(n.proposed);
    assert.equal(n.proposed.employee_ppm, 10_000);
    assert.equal(n.proposed.employment, 31_330);
    assert.equal(n.proposed.net, 2_923_983);
  } else {
    assert.equal(n.proposed, null);
  }
  // 12월에는 계산기가 내년 1월을 고를 수 있다 — 링크에 ym 을 싣는다
  assert.equal(n.hash, 'basis=year&amount=40000000&nonTaxable=200000&family=1&ym=2027-01');
});

test('2027-01 — 새 요율이 기준이 되고, 다음 해 1월(2028-01)은 확인하지 못한 달이라 예상', () => {
  const g = build(ctxOf('2027-01'));
  assert.equal(g.pension.exact, '156650');
  assert.equal(g.pension.amount, 156_650);
  assert.equal(g.ltc.exact, '15656.803');
  assert.equal(g.ltc.amount, 15_650);
  assert.equal(g.deductions, ded27);
  assert.equal(g.net, 3_333_333 - ded27);
  if (e27.provisional) assert.equal(g.estimate, true);   // 고용보험료율 등 발표 전
  assert.equal(g.stale, false);
  assert.ok(g.next);
  assert.equal(g.next.ym, '2028-01');
  assert.equal(g.next.stale, true);
  assert.deepEqual(g.next.lines.map((l) => [l.key, l.from, l.to]), [['pension', 156_650, 164_480]]);   // 3,133,000 × 5.25% = 164,482.5
  assert.equal(g.next.net, 3_333_333 - ded27 - 7_830);
  assert.equal(g.next.proposed, null);
  assert.equal(g.next.hash, null);          // 1월에는 계산기 선택지에 내년 1월이 없다
});

test('2027-07·2028-01 — 확인하지 못한 달에도 build 가 던지지 않고, 바뀌는 값이 없는 다음 해는 문단을 뺀다', () => {
  const jul = build(ctxOf('2027-07'));
  assert.equal(jul.stale, true);
  assert.equal(jul.estimate, true);
  assert.deepEqual(jul.provisional_what, []);   // stale 이면 '확인하지 못함' 한 가지로 말한다
  assert.equal(jul.net, 3_333_333 - ded27);
  assert.equal(jul.next.ym, '2028-01');
  const y28 = build(ctxOf('2028-01'));
  assert.equal(y28.pension.amount, 164_480);
  assert.equal(y28.next, null);                  // 2029년 값이 자료에 없다
  for (const g of [jul, y28]) {
    assert.equal(g.gross - g.deductions, g.net);
    assert.equal(g.ins_total + g.tax_total, g.deductions);
  }
});

test('고용보험료율 1.0%가 확정되면 다음 해 줄에 고용보험이 들어가고 정부안 문장은 빠진다', () => {
  const R2 = structuredClone(R);
  const e = R2.employment.find((x) => x.from === '2027-01');
  e.employee_ppm = 10_000; delete e.provisional; delete e.provisional_what; delete e.pending;
  const n = build(ctxOf('2026-12', R2)).next;
  assert.equal(n.proposed, null);
  assert.deepEqual(n.lines.find((l) => l.key === 'employment'), { key: 'employment', name: '고용보험', subj: '고용보험이', from: 28_190, to: 31_330, diff: 3_140 });
  assert.equal(n.net, 2_923_983);
  assert.ok(n.rates.some((r) => r.name === '근로자 고용보험료율' && r.to_ppm === 10_000));
});

test('끝수를 버렸는지(trim) — 곱한 값이 10원 단위로 떨어지면 글이 "10원 미만 버림" 을 붙이지 않는다', () => {
  const dec = build(ctxOf('2026-12'));
  // 3,133,000 × 4.75% = 148,817.5 / 3,133,333 × 7.19% = 225,286.64… / 112,640 × 0.9448 ÷ 7.19 = 14,801.43… / × 0.9% = 28,199.997
  assert.deepEqual([dec.pension.trim, dec.health.trim, dec.ltc.trim, dec.employment.trim], [true, true, true, true]);
  // 2027년 5%: 3,133,000 × 5% = 156,650 — 끝수 없음
  const jan = build(ctxOf('2027-01'));
  assert.equal(jan.pension.exact, '156650');
  assert.equal(jan.pension.trim, false);
  // 2028년 5.25%: 164,482.5 → 164,480
  assert.equal(build(ctxOf('2028-01')).pension.trim, true);
});

test('글에 금액을 손으로 적지 않는다 — 숫자는 모두 모듈 값에서', () => {
  const md = fs.readFileSync(new URL('../guide/payslip-deductions.md', import.meta.url), 'utf8');
  const body = md.split(/^---$/m).slice(2).join('---').replace(/{% comment %}[\s\S]*?{% endcomment %}/g, '');
  // '1,000원 미만' 은 국민연금 기준소득월액의 끝수 규칙(요율에서 나온 금액이 아니다)
  assert.deepEqual((body.match(/\d{1,3}(,\d{3})+원/g) || []).filter((x) => x !== '1,000원'), []);
  assert.ok(md.includes('ex.guides["payslip-deductions"]'));
  for (const k of ['permalink:', 'title:', 'h1:', 'description:', 'lede:', 'summary:', 'calcs:', 'order: 25', 'updated:']) assert.ok(md.includes(k), k);
});
