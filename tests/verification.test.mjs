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

// 고정 자료 파일 이름은 생성기(scripts/calc/verification.mjs)의 상수 한 곳에서만 정한다 — 새 fixture 로 바꾸면 이 검사도 따라간다
const readRoot = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = readRoot('_data/rates.json');
const fx = readRoot(VF.FIXTURE_4INSURE);
const law = readRoot(VF.FIXTURE_LAW);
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
  // 모의계산과 같은 칸 + 고시를 따라 일부러 다른 칸(고정 자료의 intentional) = 대조한 칸 전부
  assert.equal(ins.matched + ins.intentional_fields, ins.compared);
  assert.equal(ins.intentional_fields, fx.results.reduce((n, r) => n + Object.keys(r.intentional || {}).length, 0));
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

test('끝수 규칙 — 아무것도 바꾸지 않은 기준 계산은 모의계산 모든 경우에서 엔진과 같다', () => {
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

test('간이세액표 원문 — 모든 표의 구간·표 아래 계산식·자녀 세액공제 금액이 원문과 같다', (t) => {
  if (!pdfOk) { t.skip('pdftotext 가 없어 건너뜀'); return; }
  assert.ok(R.income_tax.tables.length > 0);
  // 생성기(buildWithholding)와 같이 rates.json 에 올린 표를 모두 본다 — 새 간이세액표를 더하면 그 표도 검사한다
  for (const meta of R.income_tax.tables) {
    const T = readRoot(`_data/${meta.data}.json`);
    const doc = VF.readAnnex2(new URL(`../${T.source_pdf}`, import.meta.url).pathname);
    assert.equal(doc.revised, T.revised, meta.data);
    assert.deepEqual(doc.rows, T.rows, meta.data);
    assert.deepEqual(doc.at_10000, T.at_10000, meta.data);
    assert.deepEqual(doc.above_10m, T.above_10m, meta.data);
    const cc = E.pick(R.income_tax.child_credit, meta.from);
    assert.deepEqual(doc.child_credit, { one: cc.one, two: cc.two, per_extra: cc.per_extra }, meta.data);
  }
});

test('법 계산식 예시 — tests/fixtures/law-cases.json 의 손계산 답을 엔진이 그대로 낸다', () => {
  for (const c of law.cases) {
    const out = VF.runLawCase(c, R);
    for (const [k, want] of Object.entries(c.expect)) assert.equal(out[k], want, `${c.id} ${k}`);
  }
});

test('법 계산식 예시 — 아직 발표 전인 값으로 푼 답은 모두 발표 전이라고 표시한다', () => {
  // 엔진이 '발표 전 값을 썼다'(provisional)거나 '그해 최저임금이 없어 직전 값을 썼다'(assumed)고 하는 경우가 기준이다.
  // 그런 답은 값이 정해지면 바뀔 수 있어서 화면에 '발표 전' 과, 무엇이 정해지지 않았는지 한 줄을 붙여야 한다.
  let pending = 0;
  for (const c of law.cases) {
    const out = VF.runLawCase(c, R);
    const want = Boolean(out.provisional || out.assumed);
    const s = stored.law.cases.find((x) => x.id === c.id);
    assert.ok(s, c.id);
    assert.equal(s.provisional, want, `${c.id}: 발표 전 표시`);
    if (!want) { assert.equal(s.provisional_note, null, c.id); continue; }
    pending++;
    assert.ok(s.provisional_note && s.provisional_note.length > 0, `${c.id}: 발표 전 안내 문장`);
    // 무엇이 정해지지 않았는지는 rates.json 의 provisional_what 에서 온다(문구를 박아 두지 않는다)
    if (c.calc === 'unemployment') {
      const cap = E.pick(R.unemployment, c.input.leaveDate.slice(0, 7));
      if (cap.provisional) assert.ok(s.provisional_note.includes(cap.provisional_what), `${c.id}: ${cap.provisional_what}`);
    }
  }
  assert.equal(stored.law.provisional, pending);
});

test('간이세액표 — 원천징수 비율은 엔진이 받는 목록 하나에서 온다(/verification/ 이 그 목록을 그대로 적는다)', () => {
  assert.deepEqual(E.WITHHOLDING_RATIOS, [80, 100, 120]);
  const T = readRoot(`_data/${R.income_tax.tables[0].data}.json`);
  const ym = R.income_tax.tables[0].from;
  for (let ratio = 50; ratio <= 150; ratio += 5) {
    const run = () => E.incomeTax({ taxablePay: 3_000_000, family: 1, ratio, ym }, R, { [R.income_tax.tables[0].data]: T });
    if (E.WITHHOLDING_RATIOS.includes(ratio)) assert.doesNotThrow(run, `${ratio}%`);
    else assert.throws(run, /원천징수 비율/, `${ratio}%`);
  }
  assert.deepEqual(stored.withholding_ratios, E.WITHHOLDING_RATIOS);
});

test('계산기 아래 검산 방법 — calculators.yml 의 자리표시는 모두 계산기 레이아웃이 검산 기록 숫자로 채운다', () => {
  // 손으로 적은 건수 대신 자리표시를 쓰므로, 레이아웃이 채우지 않는 자리표시가 있으면 화면에 중괄호가 그대로 나간다
  const yml = fs.readFileSync(new URL('../_data/calculators.yml', import.meta.url), 'utf8');
  const layout = fs.readFileSync(new URL('../_layouts/calculator.html', import.meta.url), 'utf8');
  const checks = yml.split('\n').filter((l) => /^\s+check:/.test(l));
  assert.ok(checks.length > 0);
  const used = new Set(checks.flatMap((l) => l.match(/\{[^}]+\}/g) || []));
  assert.ok(used.size > 0, '자리표시가 하나도 없음. 건수를 손으로 적었나요?');
  for (const ph of used) assert.ok(layout.includes(`replace: '${ph}'`), `${ph} 를 채우는 replace 가 레이아웃에 없음`);
  // 검산 기록에 있는 숫자를 손으로 다시 적지 않는다
  for (const l of checks) {
    assert.ok(!l.includes(`${stored.insurance.cases}건`), `모의계산 건수를 손으로 적음: ${l.trim()}`);
    for (const w of stored.withholding) assert.ok(!l.includes(`${w.rows}행`), `간이세액표 구간 수를 손으로 적음: ${l.trim()}`);
  }
});
