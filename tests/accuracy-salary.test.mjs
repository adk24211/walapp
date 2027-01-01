// 정확성 재검증(2026-12-01) — 실수령액·4대보험·최저임금·주휴수당에서 바로잡은 금액이 다시 틀리지 않게.
//
// 기대값은 엔진이 아니라 바깥에서 왔다(주석에 근거):
//  · 건강보험 상·하한: 보건복지부고시 '월별 건강보험료액의 상한과 하한에 관한 고시'(2026년 제2025-222호: 보험료 상한 9,183,480원·
//    하한 20,160원, 2025년 제2024-289호: 9,008,340원·19,780원)와 국민건강보험법 제76조(근로자·사업주 반씩)
//  · 소액부징수: 소득세법 제86조 제1호(원천징수세액이 1천원 미만이면 징수하지 않는다)
//  · 1,000만 원 초과: 소득세법 시행령 [별표 2] 표 아래 계산식(10,000천원 칸 + 넘는 금액 × 비율)
//  · 최저임금 월 환산: 최저임금법 시행령 제5조 제1항 제3호((1주 소정근로 + 주휴) × 365 ÷ 7 ÷ 12), 주 40시간은 고시의 209시간
//  · 주휴수당: 근로기준법 제55조·시행령 제30조(주휴시간 = 1주 소정근로시간 ÷ 40 × 8, 40시간이면 8시간)
// 독립 계산은 BigInt 로 한다(엔진 함수를 부르지 않는다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';
import { buildChanges } from '../scripts/calc/changes.mjs';
import { FIXTURE_4INSURE, SIZE_BY_CODE, INSURE_FIELDS } from '../scripts/calc/verification.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const T = read('_data/withholding_2026_03.json');
const tables = { withholding_2026_03: T };
const stored = read('_data/verification.json');

// ── 1. 건강보험: 고시의 '보험료' 상·하한으로 자른 뒤 반씩 ───────────────────────
test('건강보험 상·하한은 고시의 보험료 금액이다(보수월액은 거꾸로 계산한 값일 뿐)', () => {
  const byFrom = Object.fromEntries(R.health.map((p) => [p.from, p]));
  assert.equal(byFrom['2025-01'].premium_floor, 19_780);
  assert.equal(byFrom['2025-01'].premium_ceiling, 9_008_340);
  assert.equal(byFrom['2026-01'].premium_floor, 20_160);
  assert.equal(byFrom['2026-01'].premium_ceiling, 9_183_480);
  // 2027년 보건복지부고시 제2026-280호(2026.12.28), 2027년 1월분부터
  assert.equal(byFrom['2027-01'].premium_floor, 20_160);
  assert.equal(byFrom['2027-01'].premium_ceiling, 9_431_580);
  assert.equal(Boolean(byFrom['2027-01'].provisional), false);
  assert.equal(byFrom['2027-01'].pending, undefined);
  // 손으로 거꾸로 계산해 넣던 보수월액 상·하한은 두지 않는다(해마다 올림·버림이 달라 10원이 틀렸다)
  for (const p of R.health) {
    assert.equal(p.base_floor, undefined, p.from);
    assert.equal(p.base_ceiling, undefined, p.from);
  }
});

test('건강보험 근로자 몫 — 상한 4,591,740원(9,183,480 ÷ 2), 하한 10,080원(20,160 ÷ 2)', () => {
  const at = (pay, ym = '2026-12') => E.insurance({ monthlyPay: pay, ym }, R);
  const top = at(130_000_000);
  assert.equal(top.health.employee, 4_591_740);
  assert.equal(top.health.employer, 4_591_740);
  assert.equal(top.health.total, 9_183_480);
  assert.equal(top.health.clamped, 'ceiling');
  // 장기요양은 근로자 건강보험료 × 장기요양 ÷ 건강 요율(모의계산과 같은 방식) — 4,591,740 × 9448/71900 = 603,376.4
  assert.equal(top.ltc.employee, 603_370);
  // 경계: 127,725,730원은 9,183,479.98 → 9,183,470원으로 아직 상한 아래, 127,725,731원부터 상한
  assert.equal(at(127_725_730).health.employee, 4_591_730);
  assert.equal(at(127_725_730).health.clamped, null);
  assert.equal(at(127_725_731).health.employee, 4_591_740);
  assert.equal(at(10_000_000_000).health.employee, 4_591_740);
  // 하한: 월 보수가 적어도 전체 20,160원 → 각 10,080원
  assert.equal(at(100_000).health.employee, 10_080);
  assert.equal(at(100_000).health.clamped, 'floor');
  assert.equal(at(280_528).health.employee, 10_080);
  assert.equal(at(280_529).health.total, 20_170);          // 하한을 넘은 첫 금액
  assert.equal(at(280_529).health.employee, 10_080);       // 20,170 ÷ 2 = 10,085 → 10원 미만 버림
  // 2027년 1월부터 상한 9,431,580원의 절반. 130,000,000원은 새 상한 미만이다.
  const y27 = at(135_000_000, '2027-01');
  assert.equal(y27.health.employee, 4_715_790);
  assert.equal(y27.health.employer, 4_715_790);
  assert.equal(y27.health.clamped, 'ceiling');
  assert.equal(at(130_000_000, '2027-01').health.employee, 4_673_500);
  assert.equal(at(100_000, '2027-01').health.employee, 10_080);
  assert.equal(at(131_176_356, '2027-01').health.clamped, null);
  assert.equal(at(131_176_356, '2027-01').health.employee, 4_715_780);
  assert.equal(at(131_176_357, '2027-01').health.employee, 4_715_790);
  // 2025년은 고시 상한 9,008,340원의 절반 4,504,170원, 하한 19,780원의 절반 9,890원
  assert.equal(at(200_000_000, '2025-09').health.employee, 4_504_170);
  assert.equal(at(100_000, '2025-09').health.employee, 9_890);
});

test('건강보험 — 거꾸로 계산한 보수월액 경계는 보험료 상·하한에서 만든다', () => {
  const h = E.pick(R.health, '2026-12');
  assert.deepEqual(E.healthPayBounds(h), { floor: 280_528, ceiling: 127_725_731 });
  assert.deepEqual(E.healthPayBounds(E.pick(R.health, '2025-09')), { floor: 279_125, ceiling: 127_056_982 });
});

test('4대보험 모의계산 96건 — 상한 구간 4건(8칸)만 고시 금액을 따라 일부러 10원 다르고, 나머지는 모두 같다', () => {
  const fx = read(FIXTURE_4INSURE);
  let intentionalRows = 0, intentionalFields = 0;
  for (const r of fx.results) {
    const a = E.insurance({ monthlyPay: r.salAmt, ym: fx.month, companySize: SIZE_BY_CODE[r.size] }, R);
    const w = { npsSalAmt: a.pension.base, npsWrkrAmt: a.pension.employee, npsBizprAmt: a.pension.employer,
      nhiWrkrAmt: a.health.employee, nhiBizprAmt: a.health.employer, nhiLngtCnvlWrkrAmt: a.ltc.employee,
      nhiLngtCnvlBizprAmt: a.ltc.employer, epiWrkrAmt: a.employment.employee, epiBizprAmt: a.employment.employer };
    const own = r.intentional || {};
    if (r.intentional) intentionalRows++;
    for (const f of INSURE_FIELDS) {
      if (f in own) {
        intentionalFields++;
        assert.equal(w[f], own[f], `${r.salAmt}원 ${r.size} ${f}: 적어 둔 Walapp 값`);
        assert.notEqual(own[f], r[f], `${r.salAmt}원 ${r.size} ${f}: 정말 다른 칸만 적는다`);
      } else {
        assert.equal(w[f], r[f], `${r.salAmt}원 ${r.size} ${f}`);
      }
    }
  }
  assert.equal(intentionalRows, 4);
  assert.equal(intentionalFields, 8);
  for (const r of fx.results.filter((x) => x.intentional)) {
    assert.equal(r.salAmt, 130_000_000);
    assert.equal(r.nhiWrkrAmt, 4_591_730);           // 모의계산이 낸 값은 지우지 않고 그대로 둔다
    assert.equal(r.intentional.nhiWrkrAmt, 4_591_740);
  }
  assert.ok(fx.intentional_about && /9,183,480/.test(fx.intentional_about));
  // 검산 기록도 같은 말을 한다
  const ins = stored.insurance;
  assert.equal(ins.intentional_fields, 8);
  assert.equal(ins.intentional_cases, 4);
  assert.equal(ins.matched + ins.intentional_fields, ins.compared);
  assert.equal(ins.diff_total, 0);
  assert.ok(ins.intentional.every((d) => d.official === 4_591_730 && d.walapp === 4_591_740));
});

test('/changes/ 건강보험료 상한 — 고시 보험료 상한을 먼저, 보수월액은 거꾸로 계산한 값으로', () => {
  const C = buildChanges({ R, tables, today: '2026-11-30' });
  const hc = C.health_cap.now;
  assert.equal(hc.premium_ceiling, 9_183_480);
  assert.equal(hc.premium_floor, 20_160);
  assert.equal(hc.employee, 4_591_740);
  assert.equal(hc.employee_floor, 10_080);
  assert.equal(hc.ltc, 603_370);
  assert.equal(hc.pay_ceiling, 127_725_731);
  assert.equal(hc.pay_floor, 280_528);
  assert.equal(hc.base_ceiling, undefined);
  const md = fs.readFileSync(new URL('../changes.md', import.meta.url), 'utf8');
  const faq = md.slice(md.indexOf('### 건강보험료 상한은 얼마인가요?'), md.indexOf('<section class="sec quiet" id="log"'));
  assert.match(faq, /hc\.premium_ceiling/);
  assert.match(faq, /거꾸로 계산/);
  assert.doesNotMatch(faq, /이 금액에 요율을 곱한 만큼만 내서/);
});

test('4대보험 화면 — 상한 구간의 식이 보험료 상한을 보여 주고, 회사 비용을 다 셌다고 말하지 않는다', () => {
  const v = V.buildView('insurance', { pay: 130_000_000, companySize: 'under150', ym: '2026-12' }, R, tables);
  const h = v.steps.find((s) => s.name === '건강보험');
  assert.equal(h.amount, '4,591,740원');
  assert.match(h.calc, /9,183,480원/);
  const low = V.buildView('insurance', { pay: 100_000, companySize: 'under150', ym: '2026-12' }, R, tables).steps.find((s) => s.name === '건강보험');
  assert.equal(low.amount, '10,080원');
  assert.match(low.calc, /20,160원/);
  // IMW-6: '한 달 인건비는 … 금액이에요' 처럼 다 셌다고 단정하지 않고, 퇴직급여 같은 빠진 것을 말한다
  assert.doesNotMatch(v.after, /한 달 인건비는/);
  assert.match(v.after, /4대보험/);
  assert.match(v.after, /퇴직/);
  const s = V.buildView('salary', { basis: 'month', amount: 130_000_000, nonTaxable: 0, family: 1, children: 0, ratio: 100, ym: '2026-12' }, R, tables);
  const sh = s.steps.find((x) => x.name === '건강보험');
  assert.equal(sh.amount, '4,591,740원');
  assert.match(sh.calc, /보험료 상한 9,183,480원/);
});

// ── 2. 소액부징수(소득세법 제86조) ──────────────────────────────────────────
test('원천징수 소득세가 1,000원 미만이면 걷지 않는다 — 지방소득세도 0원', () => {
  const tax = (pay, family = 1, children = 0, ratio = 100) => E.incomeTax({ taxablePay: pay, family, children, ratio, ym: '2026-12' }, R, tables);
  // 간이세액표 자체에 1~999원 칸이 없다(가장 작은 칸이 1,030원) — 표도 같은 규칙으로 만들어졌다
  let small = 0;
  for (const row of T.rows) for (const v of row.slice(2)) if (v > 0 && v < 1000) small++;
  assert.equal(small, 0);
  // 1,060,000원 · 1명 · 80%: 표 1,040원 × 80% = 832 → 830원 → 1,000원 미만이라 0원
  const a = tax(1_060_000, 1, 0, 80);
  assert.equal(a.beforeExempt, 830);
  assert.equal(a.smallExempt, true);
  assert.equal(a.incomeTax, 0);
  assert.equal(a.localTax, 0);
  // 경계: 1,075,000원 · 1명 · 80%는 1,250 × 80% = 1,000원이라 걷는다(1,000원 '미만'이 아니다)
  const b = tax(1_075_000, 1, 0, 80);
  assert.equal(b.smallExempt, false);
  assert.equal(b.incomeTax, 1_000);
  assert.equal(b.localTax, 100);
  // 자녀 세액공제를 빼고 남은 50원·690원도 걷지 않는다
  assert.equal(tax(2_260_000, 2, 1).incomeTax, 0);       // 20,880 − 20,830 = 50
  assert.equal(tax(2_260_000, 2, 1).beforeExempt, 50);
  assert.equal(tax(2_280_000, 2, 1).incomeTax, 0);       // 21,520 − 20,830 = 690
  assert.equal(tax(2_280_000, 2, 1).localTax, 0);
  // 0원은 '걷지 않음' 표시를 하지 않는다
  assert.equal(tax(800_000).smallExempt, false);
  // 실수령액도 그만큼 많다: 소득세 830 + 지방소득세 80 = 910원
  const p = E.netPay({ monthly: 1_260_000, nonTaxable: 200_000, family: 1, ratio: 80, ym: '2026-12' }, R, tables);
  assert.equal(p.tax.incomeTax + p.tax.localTax, 0);
  assert.equal(p.net, p.gross - p.ins.totalEmployee);
});

test('소액부징수 화면 — 계산 과정에 1,000원 미만이라 걷지 않는다고 보인다', () => {
  const v = V.buildView('salary', { basis: 'month', amount: 1_260_000, nonTaxable: 200_000, family: 1, children: 0, ratio: 80, ym: '2026-12' }, R, tables);
  const t = v.steps.find((s) => s.name === '소득세');
  assert.equal(t.amount, '0원');
  assert.match(t.calc, /830원/);
  assert.match(t.calc, /1,000원 미만이라 걷지 않아요/);
  assert.match(t.why, /소득세법 제86조/);
  const l = v.steps.find((s) => s.name === '지방소득세');
  assert.equal(l.amount, '0원');
});

// ── 3. 월급여 1,000만 원 초과: 표가 아니라 별표 2 아래 계산식 ────────────────────
test('간이세액 — 10,000천원은 그 금액 한 점, 1원이라도 넘으면 계산식(원 단위로 넘는 금액)', () => {
  const amt = (pay) => E.taxTableAmount(pay, 1, T).amount;
  assert.equal(amt(9_999_999), 1_503_990);                // 9,980~10,000천원 구간
  assert.equal(amt(10_000_000), 1_507_400);               // '10,000천원' 줄
  assert.equal(amt(10_000_001), 1_532_400);               // 1,507,400 + 25,000 + 1 × 98% × 35% → 10원 미만 버림
  assert.equal(amt(10_001_000), 1_532_740);               // + 1,000 × 0.343 = 343 → 1,532,743 → 1,532,740
  assert.equal(amt(14_000_000), 2_904_400);               // 1,507,400 + 25,000 + 4,000,000 × 34.3%
  assert.equal(amt(14_000_001), 2_904_400);               // 다음 식(1,507,400 + 1,397,000 + 넘는 금액 × 98% × 38%)과 이어진다
  assert.equal(amt(45_000_001), 1_507_400 + 13_394_600);  // 45,000천원 초과: × 42%(98% 없음), 0.42원은 버림
});

test('1,000만 원 초과 화면 — 표에서 읽었다고 하지 않고 계산식을 펼쳐 보인다', () => {
  const v = V.buildView('salary', { basis: 'month', amount: 12_000_000, nonTaxable: 0, family: 1, children: 0, ratio: 100, ym: '2026-12' }, R, tables);
  const t = v.steps.find((s) => s.name === '소득세');
  assert.equal(t.amount, '2,218,400원');
  assert.equal(t.tag, '식');
  assert.match(t.calc, /표 끝 줄\(10,000,000원\) 1,507,400원 \+ 25,000원 \+ \(12,000,000원 − 10,000,000원\) × 98% × 35% = 2,218,400원/);
  assert.doesNotMatch(t.calc + t.why, /천원|만 원/);   // 화면 금액은 '#,###원' 만(별표 2 의 '10,000천원' 도 원 단위로)
  assert.doesNotMatch(t.why, /그대로 읽어요/);
  assert.match(t.why, /계산식/);
  const big = V.buildView('salary', { basis: 'month', amount: 50_000_000, nonTaxable: 0, family: 1, children: 0, ratio: 100, ym: '2026-12' }, R, tables);
  const bt = big.steps.find((s) => s.name === '소득세');
  assert.match(bt.calc, /1,507,400원 \+ 13,394,600원 \+ \(50,000,000원 − 45,000,000원\) × 42% = 17,002,000원/);
  // 표 안의 금액은 그대로 '표'
  const mid = V.buildView('salary', { basis: 'month', amount: 3_000_000, nonTaxable: 0, family: 1, children: 0, ratio: 100, ym: '2026-12' }, R, tables);
  assert.equal(mid.steps.find((s) => s.name === '소득세').tag, '표');
});

// ── 4. 최저임금 월 환산: 주 40시간은 고시 209시간, 그 밖은 법 계산식 그대로 ──────────
const ceilDiv = (a, b) => (a + b - 1n) / b;
/** 독립 계산: 1주 소정근로 c(백분의 일 시간) → 법정 최소 월급(원 미만 올림) */
const lawMinimum = (hourly, c, holiday = c >= 1500 ? Math.min(c, 4000) : 0) =>
  Number(ceilDiv(BigInt(hourly) * BigInt(5 * c + holiday) * 73n, 8400n));

test('최저임금 최소 월급 — 주 40시간 209시간(고시), 다른 시간은 (소정 + 주휴) × 365 ÷ 7 ÷ 12 를 반올림하지 않고', () => {
  const mm = (year, h) => E.minimumWageMonthly({ year, weeklyHours: h }, R);
  assert.equal(mm(2026, 40).minimumMonthly, 2_156_880);
  assert.equal(mm(2026, 40).hours, 209);
  assert.equal(mm(2027, 40).minimumMonthly, 2_236_300);
  const want2026 = { 35: 1_883_400, 30: 1_614_343, 25: 1_345_286, 20: 1_076_229, 15: 807_172 };
  const want2027 = { 35: 1_952_750, 30: 1_673_786, 25: 1_394_822, 20: 1_115_858, 15: 836_893 };
  for (const [h, w] of Object.entries(want2026)) assert.equal(mm(2026, +h).minimumMonthly, w, `2026 ${h}h`);
  for (const [h, w] of Object.entries(want2027)) assert.equal(mm(2027, +h).minimumMonthly, w, `2027 ${h}h`);
  // 화면에 보이는 월 환산 시간은 소수 둘째 자리까지
  assert.equal(mm(2026, 35).hours, 182.5);
  assert.equal(mm(2026, 20).hours, 104.29);
  assert.equal(mm(2026, 15).hours, 78.21);
  // 0.01시간 단위 전부 독립 계산과 같다(40시간만 209시간)
  for (let c = 100; c <= 5200; c += 1) {
    const h = c / 100;
    const got = mm(2026, h).minimumMonthly;
    const want = c >= 4000 ? 10_320 * 209 : lawMinimum(10_320, c);
    assert.equal(got, want, `${h}h`);
  }
});

test('최저임금 판정 — 정수로 법 계산식과 맞대 이상·미만이 거꾸로 나오지 않는다', () => {
  const chk = (h, pay) => E.minimumWageMonthly({ year: 2026, weeklyHours: h, monthlyPay: pay }, R);
  // 반올림한 78시간으로는 '이상' 이었지만 법정 78.21시간이면 미만
  assert.equal(chk(15, 805_000).ok, false);
  assert.equal(chk(15, 805_000).shortfall, 2_172);
  assert.equal(chk(15, 805_000).perHour, 10_292);
  assert.equal(chk(20, 1_074_000).ok, false);
  // 반올림한 183·167시간으로는 '미만' 이었지만 법정으로는 이상
  assert.equal(chk(35, 1_885_000).ok, true);
  assert.equal(chk(32, 1_722_000).ok, true);
  // 경계: 최소 월급 1원 아래는 미만, 최소 월급은 이상
  for (const h of [15, 20, 25, 30, 35, 37.5]) {
    const m = chk(h, 1_000_000).minimumMonthly;
    assert.equal(chk(h, m - 1).ok, false, `${h}h −1`);
    assert.equal(chk(h, m - 1).shortfall, 1);
    assert.equal(chk(h, m).ok, true, `${h}h`);
    assert.ok(chk(h, m).perHour >= 10_320);
    assert.ok(chk(h, m - 1).perHour < 10_320);
  }
  // 5명 미만 사업장(주 40시간 제한 없음): 48시간 전부 → 243.33시간, 52시간 → 260.71시간
  const all48 = chk(48, 2_200_000);
  assert.equal(all48.hoursAll, 243.33);
  assert.equal(all48.minimumMonthlyAll, 2_511_200);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 52 }, R).minimumMonthlyAll, 2_690_572);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 52 }, R).hoursAll, 260.71);
});

test('최저임금 화면 — 209와 208.57의 차이를 한 문장으로, 다른 시간은 식이 결과를 다시 만든다', () => {
  const v20 = V.buildView('minimum', { year: 2026, weeklyHours: 20 }, R, tables);
  assert.deepEqual(v20.fields.find((f) => f[0] === '월 환산 시간'), ['월 환산 시간', '104.29시간']);
  const step = v20.steps.find((s) => s.name === '최소 월급');
  assert.equal(step.amount, '1,076,229원');
  assert.match(step.calc, /10,320원 × \(20 \+ 4\)시간 × 365 ÷ 7 ÷ 12 = 1,076,228\.571원 → 원 미만 올림/);
  assert.doesNotMatch(JSON.stringify(v20.steps), /반올림/);
  const v40 = V.buildView('minimum', { year: 2026, weeklyHours: 40 }, R, tables);
  const mh = v40.steps.find((s) => s.name === '월 환산 시간');
  assert.match(mh.calc, /208\.57/);
  assert.match(mh.why, /209시간/);
  assert.equal(v40.net.amount, 2_156_880);
  // 주휴시간은 소수 셋째 자리까지 그대로 — 15.33시간이면 3.066시간
  const odd = V.buildView('minimum', { year: 2026, weeklyHours: 15.33 }, R, tables);
  assert.match(odd.steps.find((s) => s.name === '월 환산 시간').calc, /^\(15\.33 \+ 3\.066\)시간 × 365 ÷ 7 ÷ 12/);
  assert.match(odd.steps.find((s) => s.name === '월 환산 시간').amount, /^79\.94시간$/);
  // 내 월급 판정 줄의 시간당 환산도 식이 결과를 다시 만든다
  const pay = V.buildView('minimum', { year: 2026, weeklyHours: 15, monthlyPay: 805_000 }, R, tables);
  assert.equal(pay.net.label, '최저임금 미만');
  assert.equal(pay.net.amount, 2_172);
  assert.match(pay.steps.find((s) => s.name === '내 월급의 시간당 환산').calc, /805,000원 ÷ \(\(15 \+ 3\)시간 × 365 ÷ 7 ÷ 12\) = 10,292\.237원 → 원 미만 버림/);
  // 페이지도 같은 한 문장을 둔다
  const md = fs.readFileSync(new URL('../minimum-wage.md', import.meta.url), 'utf8');
  assert.match(md, /208\.57/);
  assert.doesNotMatch(md, /208\.6을 반올림한 209시간/);
});

// ── 5. 주휴수당: 정수 계산, 주휴시간을 식이 맞게 보이고, 40시간 넘는 시간은 연장근로 ────────
test('주휴수당은 min(백분의 일 시간, 4000) × 시급 ÷ 500 을 정수로 — 15.02시간에서도 1원이 모자라지 않다', () => {
  assert.equal(E.weeklyHolidayPay({ hourly: 10_250, weeklyHours: 15.02 }).weekly, 30_791);
  const w = E.weeklyHolidayPay({ hourly: 1_000, weeklyHours: 25.64 });
  assert.equal(w.weekly, 5_128);
  assert.equal(w.monthly, 22_282);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 15.33 }).hours, 3.066);
  for (const hourly of [10_030, 10_250, 10_320, 10_700, 11_111, 12_345]) {
    for (let c = 1500; c <= 4000; c++) {
      const want = Number(BigInt(c) * BigInt(hourly) / 500n);
      assert.equal(E.weeklyHolidayPay({ hourly, weeklyHours: c / 100 }).weekly, want, `${hourly}원 ${c / 100}h`);
    }
  }
});

test('주휴수당 화면 — 보이는 주휴시간 × 시급이 결과와 맞는다', () => {
  const v = V.buildView('weekly', { hourly: 10_320, weeklyHours: 15.33, year: 2026 }, R, tables);
  assert.equal(v.net.amount, 31_641);
  assert.equal(v.steps[0].amount, '3.066시간');
  assert.match(v.steps[1].calc, /^3\.066시간 × 시급 10,320원 = 31,641\.12원 → 원 미만 버림$/);
  assert.equal(v.net.check, '3.066시간 × 10,320원');
});

test('주 40시간을 넘게 넣으면 — 주급 합계는 40시간분, 넘는 시간은 연장근로(5명 이상 50% 가산)로 따로', () => {
  const v = V.buildView('weekly', { hourly: 10_320, weeklyHours: 45, year: 2026 }, R, tables);
  const rows = v.groups[0].rows;
  assert.equal(rows.find((r) => r.label === '주급 합계').amount, 412_800 + 82_560);
  assert.match(rows.find((r) => r.label === '주급 합계').basis, /40시간/);
  assert.deepEqual(v.fields.find((f) => f[0] === '40시간분 주급'), ['40시간분 주급', '412,800원']);
  const over = v.groups[1];
  assert.match(over.name, /40시간을 넘는 5시간/);
  // 5명 이상: 5시간 × 10,320 × 1.5 = 77,400원 더, 5명 미만: 5시간 × 10,320 = 51,600원 더
  assert.deepEqual(over.rows.map((r) => r.amount), [495_360 + 77_400, 495_360 + 51_600]);
  assert.match(v.notes.join(' '), /40시간을 넘는 5시간은/);
  assert.match(v.notes.join(' '), /50%/);
  assert.match(v.notes.join(' '), /근로기준법 제56조/);
  // 40시간까지는 따로 묶음·안내가 없다
  const v20 = V.buildView('weekly', { hourly: 10_320, weeklyHours: 20, year: 2026 }, R, tables);
  assert.equal(v20.groups.length, 1);
  assert.equal(v20.notes.length, 0);
  assert.equal(v20.groups[0].rows.find((r) => r.label === '주급 합계').amount, 206_400 + 41_280);
});

// ── 7. 계산하지 않는 것: 나이 ───────────────────────────────────────────────
test('실수령액·4대보험 계산기는 만 60세 이상·65세 이후 새로 고용된 경우를 계산하지 않는다고 적는다', () => {
  for (const page of ['salary.md', 'insurance.md']) {
    const md = fs.readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    const limits = md.split('\nlimits:')[1].split('\n---')[0];
    assert.match(limits, /만 60세 이상/, page);
    assert.match(limits, /국민연금/, page);
    assert.match(limits, /65세 이후/, page);
    assert.match(limits, /실업급여 보험료/, page);
  }
});

// 2027-01-01 보험료 법령·고시(대통령령 제37053호, 제37003호, 보건복지부고시 제2026-280호).
test('새해 확정 보험료 — 12월을 보존하고 1월 계산·화면·변경 상태에 반영한다', () => {
  const dec = E.insurance({ monthlyPay: 3_000_000, ym: '2026-12' }, R);
  const jan = E.insurance({ monthlyPay: 3_000_000, ym: '2027-01' }, R);
  assert.equal(dec.employment.employee, 27_000);
  assert.equal(jan.employment.employee, 30_000);
  assert.equal(jan.employment.employer - dec.employment.employer, 3_000);
  assert.equal(jan.health.employee, 107_850); // 건강보험료율 7.19% 유지
  assert.equal(jan.ltc.employee, 14_990); // 107,850 × 0.9994 ÷ 7.19, 10원 미만 버림
  assert.equal(jan.provisional, false);
  const v = V.buildView('insurance', { pay: 3_000_000, ym: '2027-01', companySize: 'under150' }, R, tables);
  assert.equal(v.steps.find((s) => s.name === '고용보험(근로자)').amount, '30,000원');
  assert.doesNotMatch(v.notes.join(' '), /아직 정해지지 않은|공포 전/);
  assert.doesNotMatch(v.copy, /아직 정해지지 않은|공포 전/);
  const C = buildChanges({ R, tables, today: '2027-01-01' });
  const item = (key) => C.items.find((x) => x.key === key);
  assert.equal(item('employment_rate').status, '적용');
  assert.equal(item('employment_rate').to, 10000);
  assert.equal(item('health_band').status, '적용');
  assert.deepEqual(item('health_band').to, { floor: 20160, ceiling: 9431580 });
  assert.equal(item('ltc_rate').status, '적용');
  assert.equal(item('ltc_rate').decided_stage, null);
  assert.ok(C.salary.lines.includes('employment'));
  assert.equal(C.salary.scenario, null);
});
