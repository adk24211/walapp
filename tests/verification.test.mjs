// 검산 기록(/verification/) 검사 — node --test tests/
//
// /verification/ 은 _data/verification.json 을 그대로 그린다. 그 파일은 scripts/calc/build_verification.mjs 가
// 이 검사들과 같은 고정 자료(tests/fixtures)·같은 엔진·같은 원문 PDF 로 만든다. 여기서는
//  · 파일이 지금 자료로 다시 만든 것과 같은지(낡았으면 실패 — 화면이 검사와 다른 말을 하지 않게)
//  · 대조한 것이 모두 맞는지(하나라도 다르면 실패 — 틀린 금액을 '같다' 고 싣지 않게)
//  · 끝수 규칙 분석의 '기준 계산' 이 엔진과 똑같은지(아니면 '이 규칙을 빼면 n건 틀려요' 가 엉뚱한 말이 된다)
// 를 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as VF from '../scripts/calc/verification.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/4insure-2026-10.json', import.meta.url)));
const law = JSON.parse(fs.readFileSync(new URL('./fixtures/law-cases.json', import.meta.url)));
const stored = JSON.parse(fs.readFileSync(new URL('../_data/verification.json', import.meta.url)));
const pdfOk = VF.hasPdftotext();

test('검산 기록 — _data/verification.json 이 지금 자료·엔진으로 다시 만든 것과 같다', (t) => {
  const fresh = VF.buildVerification({ withPdf: pdfOk });
  if (!pdfOk) {
    t.diagnostic('pdftotext 가 없어 간이세액표 원문 부분은 비교하지 않음');
    fresh.withholding = stored.withholding;
    fresh.all_ok = stored.all_ok;
  }
  assert.deepEqual(fresh, stored, '검산 기록이 낡았어요. node scripts/calc/build_verification.mjs 로 다시 만드세요');
});

test('검산 기록 — 대조한 것이 모두 같다(4대보험·간이세액표·법 계산식)', () => {
  const ins = stored.insurance;
  assert.equal(ins.cases, fx.results.length);
  assert.equal(ins.cases_matched, ins.cases, '모의계산과 다른 경우가 있음');
  assert.equal(ins.matched, ins.compared);
  assert.equal(ins.compared, fx.results.length * VF.INSURE_FIELDS.length);
  assert.equal(ins.diff_total, 0);
  assert.equal(ins.rows.reduce((s, r) => s + r.cases, 0), ins.cases);
  for (const w of stored.withholding) {
    assert.equal(w.cells_matched, w.cells_compared, `${w.data} 원문과 다른 칸`);
    assert.equal(w.lookups_matched, w.lookups, `${w.data} 엔진 조회가 원문과 다름`);
    assert.equal(w.at_10000_ok, true);
    assert.equal(w.formulas_matched, w.formulas);
    assert.equal(w.child_credit_ok, true);
    assert.ok(w.samples.every((s) => s.same));
  }
  assert.equal(stored.law.matched, stored.law.total);
  assert.equal(stored.law.total, law.cases.length);
  assert.equal(stored.all_ok, true);
});

test('끝수 규칙 — 아무것도 바꾸지 않은 기준 계산은 96건 모두 엔진과 같다', () => {
  const size = VF.SIZE_BY_CODE;
  for (const r of fx.results) {
    const a = E.insurance({ monthlyPay: r.salAmt, ym: fx.month, companySize: size[r.size] }, R);
    const b = VF.insuranceVariant({ pay: r.salAmt, ym: fx.month, companySize: size[r.size] }, R, {});
    assert.deepEqual(b, VF.engineAsFixture(a), `${r.salAmt}원 ${r.size}`);
  }
});

test('끝수 규칙 — 규칙마다 바꿔 본 계산이 실제로 다른 결과를 낸다(0건이라고 적은 규칙만 빼고)', () => {
  const byKey = Object.fromEntries(stored.insurance.rules.map((x) => [x.key, x]));
  // 국민연금 천 원 미만 버림을 빼면: 월 999,999원은 기준소득월액이 999,000원이 아니라 999,999원
  const v = VF.insuranceVariant({ pay: 999_999, ym: fx.month, companySize: 'under150' }, R, { noThousand: true });
  assert.equal(v.npsSalAmt, 999_999);
  for (const r of stored.insurance.rules) {
    if (r.wrong === 0) { assert.equal(r.example, null); continue; }
    assert.ok(r.example && r.example.official !== r.example.alt, r.key);
  }
  // 건강보험은 전체 요율로 구해 반으로 나누든 절반 요율을 바로 곱하든 같다 — 정수 버림에서는 늘 같은 값
  assert.equal(byKey.health_half.wrong, 0);
  for (let pay = 279_000; pay < 279_000 + 50_000; pay += 7) {
    const a = VF.insuranceVariant({ pay, ym: fx.month }, R, {});
    const b = VF.insuranceVariant({ pay, ym: fx.month }, R, { halfRate: true });
    assert.equal(a.nhiWrkrAmt, b.nhiWrkrAmt, `${pay}`);
  }
});

test('간이세액표 원문 — 표 아래 계산식 6개와 자녀 세액공제 금액도 원문과 같다', (t) => {
  if (!pdfOk) { t.skip('pdftotext 가 없어 건너뜀'); return; }
  const T = JSON.parse(fs.readFileSync(new URL('../_data/withholding_2026_03.json', import.meta.url)));
  const doc = VF.readAnnex2(new URL(`../${T.source_pdf}`, import.meta.url).pathname);
  assert.equal(doc.revised, T.revised);
  assert.deepEqual(doc.rows, T.rows);
  assert.deepEqual(doc.at_10000, T.at_10000);
  assert.deepEqual(doc.above_10m, T.above_10m);
  const cc = E.pick(R.income_tax.child_credit, '2026-03');
  assert.deepEqual(doc.child_credit, { one: cc.one, two: cc.two, per_extra: cc.per_extra });
});

test('법 계산식 예시 — tests/fixtures/law-cases.json 의 손계산 답을 엔진이 그대로 낸다', () => {
  for (const c of law.cases) {
    const out = VF.runLawCase(c, R);
    for (const [k, want] of Object.entries(c.expect)) assert.equal(out[k], want, `${c.id} ${k}`);
  }
});
