// 계산 엔진 검사 — node --test tests/
//
// 기대값은 엔진이 아니라 바깥에서 왔다:
//  · 4대보험: 4대사회보험 정보연계센터 모의계산 결과 96건(tests/fixtures). 월 130,000,000원 4건의 건강보험은
//    고시의 보험료 상한(9,183,480원 ÷ 2 = 4,591,740원)을 따라 모의계산(4,591,730원)과 일부러 다르다 — 고정 자료의 intentional
//  · 간이세액: 소득세법 시행령 [별표 2] 원문의 행 값과 표 아래 계산식
//  · 최저임금 월급: 고용노동부 발표값(2026년 2,156,880원 · 2027년 2,236,300원)
//  · 나머지는 법조문의 계산식을 손으로 푼 값
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';
import * as H from '../assets/js/calc/render.mjs';
// 모의계산 고정 자료 파일 이름은 검산 기록 생성기의 상수 한 곳에서만 정한다(/verification/ 과 같은 파일을 보게)
import { FIXTURE_4INSURE, SIZE_BY_CODE } from '../scripts/calc/verification.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const T = JSON.parse(fs.readFileSync(new URL('../_data/withholding_2026_03.json', import.meta.url)));
const tables = { withholding_2026_03: T };

test('4대보험 — 정보연계센터 모의계산 96건과 원 단위까지 같다(고시를 따라 일부러 다른 칸은 적어 둔 값과)', () => {
  const fx = JSON.parse(fs.readFileSync(new URL(`../${FIXTURE_4INSURE}`, import.meta.url)));
  const size = SIZE_BY_CODE;
  for (const r of fx.results) {
    const a = E.insurance({ monthlyPay: r.salAmt, ym: fx.month, companySize: size[r.size] }, R);
    const ctx = `${r.salAmt}원 ${r.size}`;
    const want = (f) => (r.intentional && f in r.intentional ? r.intentional[f] : r[f]);
    assert.equal(a.pension.base, r.npsSalAmt, `국민연금 기준소득월액 ${ctx}`);
    assert.equal(a.pension.employee, r.npsWrkrAmt, `국민연금 근로자 ${ctx}`);
    assert.equal(a.pension.employer, r.npsBizprAmt, `국민연금 사업주 ${ctx}`);
    assert.equal(a.health.employee, want('nhiWrkrAmt'), `건강보험 근로자 ${ctx}`);
    assert.equal(a.health.employer, want('nhiBizprAmt'), `건강보험 사업주 ${ctx}`);
    assert.equal(a.ltc.employee, r.nhiLngtCnvlWrkrAmt, `장기요양 근로자 ${ctx}`);
    assert.equal(a.ltc.employer, r.nhiLngtCnvlBizprAmt, `장기요양 사업주 ${ctx}`);
    assert.equal(a.employment.employee, r.epiWrkrAmt, `고용보험 근로자 ${ctx}`);
    assert.equal(a.employment.employer, r.epiBizprAmt, `고용보험 사업주 ${ctx}`);
  }
});

test('간이세액표 — 원문 PDF 를 다시 읽으면 데이터 파일과 같다', (t) => {
  const pdf = new URL('../docs/sources/income-tax-annex2-2026-02-27.pdf', import.meta.url).pathname;
  let text;
  try { text = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' }); }
  catch { t.skip('pdftotext 가 없어 건너뜀'); return; }
  const rows = [];
  for (const line of text.split('\n')) {
    const toks = line.trim().split(/\s+/);
    if (toks.length >= 13 && toks.slice(0, 13).every((x) => /^[\d,]+$|^-$/.test(x))) {
      rows.push(toks.slice(0, 13).map((x) => (x === '-' ? 0 : Number(x.replaceAll(',', '')))));
    }
  }
  assert.deepEqual(rows, T.rows);
});

test('간이세액표 — 표의 모양(구간 연속·급여가 많을수록 세액↑·가족이 많을수록 세액↓)', () => {
  for (let i = 1; i < T.rows.length; i++) {
    assert.equal(T.rows[i][0], T.rows[i - 1][1], `구간 연속 ${T.rows[i][0]}`);
    for (let f = 2; f < 13; f++) assert.ok(T.rows[i][f] >= T.rows[i - 1][f], `급여 단조 ${T.rows[i][0]} 가족${f - 1}`);
  }
  for (const r of T.rows) for (let f = 3; f < 13; f++) assert.ok(r[f] <= r[f - 1], `가족 단조 ${r[0]}`);
  assert.equal(T.rows.length, 646);
});

test('간이세액 — 원문 값과 비고(자녀·비율·11명 초과·1천만원 초과)', () => {
  const ym = '2026-11';
  const tax = (pay, family = 1, children = 0, ratio = 100) => E.incomeTax({ taxablePay: pay, family, children, ratio, ym }, R, tables);
  assert.equal(tax(3_000_000).incomeTax, 74_350);            // 3,000~3,020천원 · 1명
  assert.equal(tax(3_019_999, 3).incomeTax, 31_940);         // 같은 구간 · 3명
  assert.equal(tax(769_999).incomeTax, 0);                   // 표 시작 전
  assert.equal(tax(3_000_000, 3, 1).incomeTax, 31_940 - 20_830);           // 자녀 1명
  assert.equal(tax(3_000_000, 4, 2).incomeTax, 26_690 - 45_830 < 0 ? 0 : 26_690 - 45_830); // 음수면 0
  assert.equal(tax(3_000_000, 1, 0, 80).incomeTax, E.floor10(Math.floor(74_350 * 0.8)));
  assert.equal(tax(3_000_000, 1, 0, 120).incomeTax, 89_220);
  assert.equal(tax(3_000_000).localTax, 7_430);
  // 11명 초과: 11명 세액 − (10명 − 11명) × 초과 인원
  const r = T.rows.find((x) => x[0] === 7000);
  assert.equal(tax(7_000_000, 13).tableAmount, r[12] - (r[11] - r[12]) * 2);
  // 1천만원 정확히, 1,200만원(1명): 1,507,400 + 25,000 + 2,000,000 × 98% × 35%
  assert.equal(tax(10_000_000).incomeTax, 1_507_400);
  assert.equal(tax(12_000_000).tableAmount, 1_507_400 + 25_000 + 686_000);
  // 3,000만원(1명): 1,507,400 + 6,610,600 + 2,000,000 × 98% × 40%
  assert.equal(tax(30_000_000).tableAmount, 1_507_400 + 6_610_600 + 784_000);
});

test('실수령액 — 연봉 4,000만원 · 비과세 20만원 · 1명 (2026-10)', () => {
  const p = E.netPay({ annual: 40_000_000, nonTaxable: 200_000, family: 1, children: 0, ym: '2026-10' }, R, tables);
  assert.equal(p.gross, 3_333_333);
  assert.equal(p.taxable, 3_133_333);
  assert.equal(p.ins.pension.employee, 148_810);
  assert.equal(p.ins.health.employee, 112_640);
  assert.equal(p.ins.ltc.employee, 14_800);
  assert.equal(p.ins.employment.employee, 28_190);
  assert.equal(p.tax.incomeTax, 84_620);
  assert.equal(p.tax.localTax, 8_460);
  assert.equal(p.deductions, 397_520);
  assert.equal(p.net, 2_935_813);
});

test('요율 기간 — 2026년 7월에 국민연금 상·하한, 2027년 1월에 요율이 바뀐다', () => {
  const pay = 7_000_000;
  assert.equal(E.insurance({ monthlyPay: pay, ym: '2026-06' }, R).pension.employee, E.floor10(6_370_000 * 0.0475));
  assert.equal(E.insurance({ monthlyPay: pay, ym: '2026-07' }, R).pension.employee, E.floor10(6_590_000 * 0.0475));
  assert.equal(E.insurance({ monthlyPay: pay, ym: '2027-01' }, R).pension.employee, E.floor10(6_590_000 * 0.05));
  assert.equal(E.insurance({ monthlyPay: pay, ym: '2027-01' }, R).provisional, false);   // 2027년 1월 보험료 고시·공포 완료
  assert.equal(E.insurance({ monthlyPay: pay, ym: '2026-11' }, R).provisional, false);
});

test('주휴수당 — 주 40시간·20시간·14시간', () => {
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 40 }).weekly, 82_560);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 20 }).weekly, 41_280);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 15 }).weekly, 30_960);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 14 }).weekly, 0);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 50 }).hours, 8);
});

test('최저임금 월급 — 고용노동부 발표값', () => {
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 40 }, R).minimumMonthly, 2_156_880);
  assert.equal(E.minimumWageMonthly({ year: 2027, weeklyHours: 40 }, R).minimumMonthly, 2_236_300);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 40 }, R).hours, 209);
  assert.equal(E.minimumWageMonthly({ year: 2028, weeklyHours: 40 }, R).assumed, true);
  const chk = E.minimumWageMonthly({ year: 2026, weeklyHours: 40, monthlyPay: 2_100_000 }, R);
  assert.equal(chk.ok, false);
  assert.equal(chk.shortfall, 56_880);
});

test('퇴직금 — 3년 근무 · 월 300만원', () => {
  const s = E.severance({ startDate: '2023-01-02', lastWorkDate: '2025-12-31', monthlyWage: 3_000_000 });
  assert.equal(s.retire, '2026-01-01');
  assert.equal(s.serviceDays, 1095);
  assert.equal(s.periodStart, '2025-10-01');
  assert.equal(s.periodDays, 92);
  // 9,000,000 ÷ 92 × 30 × 1095 ÷ 365 = 9,000,000 × 90 ÷ 92
  assert.equal(s.amount, Math.floor(9_000_000 * 30 * 1095 / 92 / 365));
  assert.equal(E.severance({ startDate: '2025-06-01', lastWorkDate: '2026-05-30', monthlyWage: 3_000_000 }).eligible, false);
  assert.equal(E.severance({ startDate: '2025-06-01', lastWorkDate: '2026-05-31', monthlyWage: 3_000_000 }).eligible, true);
  // 윤년(2024)이 낀 해: 365일 근무해도 1년이 안 된다
  assert.equal(E.severance({ startDate: '2024-01-01', lastWorkDate: '2024-12-30', monthlyWage: 3_000_000 }).serviceDays, 365);
  assert.equal(E.severance({ startDate: '2024-01-01', lastWorkDate: '2024-12-30', monthlyWage: 3_000_000 }).eligible, false);
  assert.equal(E.severance({ startDate: '2024-01-01', lastWorkDate: '2024-12-31', monthlyWage: 3_000_000 }).eligible, true);
  // 상여금·연차수당은 3/12
  const b = E.severance({ startDate: '2023-01-02', lastWorkDate: '2025-12-31', monthlyWage: 3_000_000, bonusAnnual: 4_000_000, leavePayAnnual: 1_200_000 });
  assert.equal(b.total3, 9_000_000 + 1_000_000 + 300_000);
});

test('연차 — 근로기준법 제60조', () => {
  assert.equal(E.leaveDaysForYear(1), 15);
  assert.equal(E.leaveDaysForYear(2), 15);
  assert.equal(E.leaveDaysForYear(3), 16);
  assert.equal(E.leaveDaysForYear(5), 17);
  assert.equal(E.leaveDaysForYear(21), 25);
  assert.equal(E.leaveDaysForYear(30), 25);
  const a = E.annualLeave({ startDate: '2026-03-01', asOfDate: '2026-11-29' });
  assert.equal(a.kind, 'monthly');
  assert.equal(a.current, 8);
  const b = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-29', used: 4, hourly: 12_000 });
  assert.equal(b.years, 3);
  assert.equal(b.current, 16);
  assert.equal(b.leavePay, 12 * 96_000);
});

test('실업급여 — 하한·상한·소정급여일수', () => {
  const low = E.unemployment({ leaveDate: '2026-11-30', age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R);
  assert.equal(low.periodDays, 91);
  assert.equal(low.floor, 66_048);
  assert.equal(low.rule, 'floor');
  assert.equal(low.daily, 66_048);
  assert.equal(low.days, 180);
  assert.equal(low.total, 66_048 * 180);
  const high = E.unemployment({ leaveDate: '2026-11-30', age: 52, insuredYears: 12, monthlyWage: 6_000_000 }, R);
  assert.equal(high.rule, 'cap');
  assert.equal(high.daily, 68_100);
  assert.equal(high.days, 270);
  const part = E.unemployment({ leaveDate: '2026-11-30', age: 30, insuredYears: 0.8, monthlyWage: 1_000_000, dailyHours: 4 }, R);
  assert.equal(part.floor, Math.floor(10_320 * 0.8 * 4));
  assert.equal(part.days, 120);
  // 2027년 이직: 하한(68,480원)이 상한(68,100원)보다 커서 하한을 준다
  const y27 = E.unemployment({ leaveDate: '2027-02-28', age: 40, insuredYears: 6, monthlyWage: 9_000_000 }, R);
  assert.equal(y27.rule, 'floor-over-cap');
  assert.equal(y27.daily, 68_480);
  assert.equal(y27.provisional, true);
});

test('입력 오류는 사람이 읽을 수 있는 말로 막는다', () => {
  assert.equal(E.josa('나이', '은', '는'), '나이는');
  assert.equal(E.josa('연봉', '을', '를'), '연봉을');
  assert.equal(E.josa('시급', '이', '가'), '시급이');
  assert.throws(() => E.netPay({ annual: -1, ym: '2026-11' }, R, tables), E.InputError);
  assert.throws(() => E.incomeTax({ taxablePay: 3e6, family: 2, children: 2, ym: '2026-11' }, R, tables), /자녀/);
  assert.throws(() => E.severance({ startDate: '2026-02-30', lastWorkDate: '2026-12-01', monthlyWage: 1 }), /없는 날짜예요/);
});

// ── 독립 리뷰(2026-11-30)가 찾은 것 — 다시 생기지 않게 ──────────────────────
test('2027년 장기요양보험료율 0.9994% (2026.10.30 장기요양위원회)', () => {
  const i = E.insurance({ monthlyPay: 3_000_000, ym: '2027-01' }, R);
  assert.equal(i.ltc.ltc_ppm, 9994);
  assert.equal(i.ltc.employee, E.floor10(Math.floor(i.health.employee * 9994 / 71900)));
  assert.equal(i.ltc.employee, 14_990);
});

test('주휴수당은 정수로 계산한다 — 4.6 × 10,320 이 47,471 이 되지 않게', () => {
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 23 }).weekly, 47_472);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 28 }).weekly, 57_792);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_700, weeklyHours: 28 }).weekly, 59_920);
  assert.equal(E.weeklyHolidayPay({ hourly: 10_320, weeklyHours: 22.75 }).weekly, Math.floor(10_320 * 455 / 100));
  assert.equal(E.monthlyStandardHours(40, R).hours, 209);
});

test('퇴직금 — 끝에서 한 번만 원 미만을 버리고(1일 평균임금은 보여 주기용), 1년은 달력으로', () => {
  const s = E.severance({ startDate: '2023-11-30', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000 });
  // 2026-12-01 정확성 재검증: 보이는 1일 평균임금(소수 둘째 자리 버림)으로 곱하던 것을 총액 × 30 × 재직일수 ÷ (기간 × 365) 한 번 버림으로
  assert.equal(s.amount, Number(BigInt(s.total3) * 30n * BigInt(s.serviceDays) / (BigInt(s.periodDays) * 365n)));
  assert.equal(s.avgDaily, 98_901.09);
  assert.equal(s.years, 3);
  assert.equal(s.restDays, 1);          // 365일로 나누면 '3년 2일' 이 됐다
  // 2월 29일 입사: 다음 해 2월 28일까지 일해야 1년(민법 제160조)
  assert.equal(E.severance({ startDate: '2024-02-29', lastWorkDate: '2025-02-27', monthlyWage: 3_000_000 }).eligible, false);
  assert.equal(E.severance({ startDate: '2024-02-29', lastWorkDate: '2025-02-28', monthlyWage: 3_000_000 }).eligible, true);
  // 1년 하고 0일 — '재직 1년 0일'
  const one = E.severance({ startDate: '2025-03-02', lastWorkDate: '2026-03-01', monthlyWage: 2_000_000 });
  assert.equal(one.years, 1); assert.equal(one.restDays, 0); assert.equal(one.eligible, true);
});

test('연차 — 주 15시간 미만은 없고, 단시간근로자는 시간으로 비례(시행령 별표 2)', () => {
  const none = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 2, daysPerWeek: 5 });
  assert.equal(none.kind, 'none'); assert.equal(none.current, 0);
  const pt = E.annualLeave({ startDate: '2025-03-02', asOfDate: '2026-11-30', dailyHours: 8, daysPerWeek: 3, hourly: 12_000 });
  assert.equal(pt.totalHours, 72);      // 15일 × 24/40 × 8
  assert.equal(pt.current, 9);
  assert.equal(pt.leavePay, 12_000 * 72);
  const six = E.annualLeave({ startDate: '2025-03-02', asOfDate: '2026-11-30', dailyHours: 6, daysPerWeek: 5 });
  assert.equal(six.totalHours, 90); assert.equal(six.current, 15);
  assert.throws(() => E.annualLeave({ startDate: '2025-03-02', asOfDate: '2026-11-30', dailyHours: 0 }), /하루 소정근로시간/);
  assert.equal(E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30' }).nextGrant, '2027-03-02');
});

// ── 감사(2026-11-30)가 찾은 것 ─────────────────────────────────────────────
test('소정근로시간은 주 40시간까지 — 넘는 시간은 연장근로라 최저임금·연차수당 시급에서 뺀다', () => {
  assert.equal(E.monthlyStandardHours(48, R).hours, 209);
  assert.equal(E.monthlyStandardHours(45, R).hours, 209);
  assert.equal(E.monthlyStandardHours(40, R).hours, 209);
  const m = E.minimumWageMonthly({ year: 2026, weeklyHours: 48, monthlyPay: 2_156_880 }, R);
  assert.equal(m.hours, 209);
  assert.equal(m.minimumMonthly, 2_156_880);
  assert.equal(m.ok, true);
  assert.equal(m.counted, 40);
  assert.equal(m.over40, 8);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 30 }, R).over40, 0);
  // 5명 미만 사업장은 40시간 제한이 없다 — 정한 48시간 전부로 함께 낸다. 주 40시간이 아니라 고시의 209시간이 아니고
  // 법 계산식 그대로: (48 + 8) × 365 ÷ 7 ÷ 12 = 243.33시간, 10,320원 × 243.33… = 2,511,200원(2026-12-01 정확성 재검증 전에는
  // 243시간으로 반올림해 2,507,760원이었다)
  assert.equal(m.hoursAll, 243.33);
  assert.equal(m.minimumMonthlyAll, 2_511_200);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 40 }, R).hoursAll, undefined);
  assert.equal(E.minimumWageMonthly({ year: 2026, weeklyHours: 52 }, R).hoursAll, 260.71);
  // 주 6일 × 8시간도 월 통상임금 ÷ 209시간
  const six = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 8, daysPerWeek: 6, monthlyOrdinary: 3_000_000 }, R);
  assert.equal(six.leavePay, 1_837_312);
  // 화면: 40시간으로 계산하고, 뺀 8시간을 알린다
  const v = V.buildView('minimum', { year: 2026, weeklyHours: 48, monthlyPay: 2_156_880 }, R, tables);
  assert.equal(v.net.label, '최저임금 이상');
  assert.match(v.notes.join(' '), /40시간을 넘는 8시간은 연장근로라/);
  // 연장 시간은 소정근로시간이 아니다 — 칸은 40시간, 나눈 것은 제목에
  assert.deepEqual(v.fields.find((f) => f[0] === '1주 소정근로시간'), ['1주 소정근로시간', '40시간']);
  assert.equal(v.subtitle, '2026년 · 1주 48시간 중 소정근로 40시간');
  assert.doesNotMatch(v.copy, /소정근로시간 40시간 \+ 연장/);
  // 5명 미만 가게: 주 6일 × 8시간에 220만 원이면 243.33시간 기준으로는 311,200원 모자란다고 알린다
  const small = V.buildView('minimum', { year: 2026, weeklyHours: 48, monthlyPay: 2_200_000 }, R, tables);
  assert.match(small.notes[1], /상시 5명 미만 사업장은 주 40시간 제한이 없어서 정한 48시간 전부가 소정근로시간이에요\. 주휴 8시간 기준으로 최소 월급은 2,511,200원\(243\.33시간\)이에요\. 이 기준이면 내 월급이 311,200원 모자라요\./);
  // 주 5일 × 9.6시간이면 주휴도 9.6시간(5명 미만 사업장): (48 + 9.6) × 365 ÷ 84 → 10,320 × 57.6 × 365 ÷ 84 = 2,582,948.5… → 2,582,949원
  assert.equal(Math.ceil(10_320 * 576 * 365 / 840), 2_582_949);
  assert.match(small.notes[1], /주 5일 × 9\.6시간이면 주휴 9\.6시간이라 2,582,949원\(250\.29시간\)이에요\. 이 기준이면 내 월급이 382,949원 모자라요\./);
  assert.match(small.copy, /상시 5명 미만 사업장이면 243\.33시간\(주휴 8시간 기준\) → 최소 월급 2,511,200원, 주 5일 × 9\.6시간이면 2,582,949원/);
  assert.match(V.buildView('minimum', { year: 2026, weeklyHours: 48, monthlyPay: 2_600_000 }, R, tables).notes[1], /이 기준으로도 최저임금 이상이에요/);
  const mh = v.steps.find((s) => s.name === '월 환산 시간');
  assert.match(mh.calc, /^\(40 \+ 8\)시간 × 365 ÷ 7 ÷ 12 = 208\.57/);
  // 주 40시간은 알림 하나뿐: 209시간은 주 5일 기준이고 주 6일(하루 6시간 40분)이면 주휴가 6시간 40분이라는 것(정확성 재검증 8)
  const n40 = V.buildView('minimum', { year: 2026, weeklyHours: 40 }, R, tables).notes;
  assert.equal(n40.length, 1);
  assert.match(n40[0], /주 5일 × 8시간\(주휴 8시간\) 기준/);
});

test('2월 29일 입사자의 기념일은 평년에 3월 1일(민법 제160조)', () => {
  const a = E.annualLeave({ startDate: '2024-02-29', asOfDate: '2025-02-28' });
  assert.equal(a.kind, 'monthly');
  assert.equal(a.nextGrant, '2025-03-01');
  assert.equal(E.annualLeave({ startDate: '2024-02-29', asOfDate: '2025-03-01' }).nextGrant, '2026-03-01');
  assert.equal(E.annualLeave({ startDate: '2024-02-29', asOfDate: '2027-03-01' }).nextGrant, '2028-02-29');
  const s = E.severance({ startDate: '2024-02-29', lastWorkDate: '2025-02-28', monthlyWage: 3_000_000 });
  assert.equal(s.years, 1);
  assert.equal(s.restDays, 0);
  const s2 = E.severance({ startDate: '2024-02-29', lastWorkDate: '2026-03-05', monthlyWage: 3_000_000 });
  assert.equal(s2.years, 2);
  assert.equal(s2.restDays, 5);     // 2026-03-01 이 2년 되는 날, 퇴직일 03-06 까지 5일
  // 보통 날짜는 그대로
  assert.equal(E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30' }).nextGrant, '2027-03-02');
});

test('연차 시간은 백분의 일 시간 정수로 — 15.600000000000001 이나 1원 모자람이 없게', () => {
  const a = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 2.6, daysPerWeek: 6 });
  assert.equal(a.weeklyHours, 15.6);
  assert.equal(a.totalHours, 50);            // 16일 × 15.6 ÷ 40 × 8 = 49.92 → 50
  const b = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 2.51, daysPerWeek: 6, used: 2 });
  assert.equal(b.unusedHours, 43.98);
  const c = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 5.2, daysPerWeek: 3, used: 1, hourly: 10_320 });
  assert.equal(c.unusedHours, 44.8);
  assert.equal(c.leavePay, 462_336);         // 10,320 × 44.8 — 부동소수로는 462,335
  assert.equal(E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 5.1, daysPerWeek: 3 }).weeklyHours, 15.3);
  // 15시간·40시간 경계도 정수로 본다
  assert.equal(E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 2.5, daysPerWeek: 6 }).kind, 'annual');
  assert.equal(E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 6.67, daysPerWeek: 6 }).partTime, false);
  assert.throws(() => E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 0.004 }), /하루 소정근로시간/);
});

test('쓴 연차는 반차(0.5일) 단위로 받고, 생긴 연차보다 많이 쓰면 알려 준다', () => {
  const base = { startDate: '2023-03-02', asOfDate: '2026-11-30', hourly: 12_000 };
  const half = E.annualLeave({ ...base, used: 7.5 });
  assert.equal(half.current, 16);
  assert.equal(half.unused, 8.5);
  assert.equal(half.leavePay, 96_000 * 8.5);
  assert.equal(E.annualLeave({ ...base, used: 0.5 }).unused, 15.5);
  assert.throws(() => E.annualLeave({ ...base, used: 1.3 }), /0\.5일\(반차\) 단위/);
  // 2026-12-01: 25일 고정 상한을 없앴다(주 6일 단시간근로자는 30일까지 생긴다) — 넘으면 '생긴 연차보다 많아요'
  assert.throws(() => E.annualLeave({ ...base, used: -1 }), /0일 이상, 0\.5일\(반차\) 단위/);
  assert.throws(() => E.annualLeave({ ...base, used: 25.5 }), /쓴 날\(25\.5일\)이 지금 생긴 연차\(16일\)보다 많아요/);
  assert.throws(() => E.annualLeave({ ...base, used: NaN }), /0일 이상/);
  // 생긴 연차보다 많이 쓰면 조용히 0일로 만들지 않는다
  assert.throws(() => E.annualLeave({ ...base, used: 20 }), (e) => e.field === 'used' && /쓴 날\(20일\)이 지금 생긴 연차\(16일\)보다 많아요/.test(e.message));
  assert.throws(() => E.annualLeave({ startDate: '2026-03-01', asOfDate: '2026-09-05', used: 8 }), /지금 생긴 연차\(6일\)/);
  assert.equal(E.annualLeave({ ...base, used: 16 }).unused, 0);
  // 단시간근로자: 77시간 = 9.63일. 9.5일(76시간)은 되고 10일(80시간)은 많다
  const pt = { startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 8, daysPerWeek: 3 };
  assert.equal(E.annualLeave({ ...pt, used: 9.5 }).unusedHours, 1);
  assert.throws(() => E.annualLeave({ ...pt, used: 10 }), /9\.63일/);
  // 반차 × 홀수 1일 통상임금은 원 미만을 버린다
  const odd = E.annualLeave({ startDate: '2023-03-02', asOfDate: '2026-11-30', dailyHours: 7, daysPerWeek: 6, used: 0.5, hourly: 10_321 });
  assert.equal(odd.dailyOrdinary, 72_247);
  assert.equal(odd.leavePay, 1_119_828);
});

test('단시간근로자 연차 화면 — 큰 숫자는 시간으로, 소수를 버리지 않고, 올림을 보여 준다', () => {
  const inp = { startDate: '2023-03-02', asOfDate: '2026-11-30', used: 0, wageType: 'none', wage: 0, dailyHours: 6, daysPerWeek: 4 };
  const v = V.buildView('leave', inp, R, tables);
  assert.equal(v.net.amount, 77);
  assert.equal(v.net.unit, '시간');
  assert.equal(v.net.check, '하루 6시간으로 치면 12.83일');
  const slip = H.slipHTML(v);
  assert.match(slip, /<p class="net-amt">77<small>시간<\/small><\/p>/);
  assert.doesNotMatch(slip.match(/<p class="net-amt">.*?<\/p>/)[0], />12</);
  const now = v.steps.find((s) => s.name === '지금 연차');
  assert.match(now.why, /16일 × 24 ÷ 40 × 8시간 = 76\.8시간 → 1시간 미만 끝수는 1시간으로 쳐서 77시간/);
  assert.match(v.after, /^2027\.3\.2부터 77시간\(하루 6시간으로 12\.83일\)이 새로 생겨요/);
  assert.match(v.summary, /^지금 연차 77시간\(12\.83일\)/);
  // 나누어떨어지면 올림 문구를 붙이지 않는다
  const even = V.buildView('leave', { ...inp, startDate: '2025-03-02', dailyHours: 8, daysPerWeek: 3 }, R, tables);
  assert.match(even.steps.find((s) => s.name === '지금 연차').why, /= 72시간이에요\.$/);
  // 통상근로자는 그대로 일수
  const full = V.buildView('leave', { ...inp, dailyHours: 8, daysPerWeek: 5 }, R, tables);
  assert.equal(full.net.amount, 16); assert.equal(full.net.unit, '일');
  assert.match(full.after, /^2027\.3\.2부터 16일이 새로 생겨요/);
  // 큰 숫자는 어떤 경우에도 소수를 버리지 않는다
  const bare = { title: '', fields: [], groups: [] };
  assert.match(H.slipHTML({ ...bare, net: { label: '지금 연차', amount: 9.63, unit: '일', sub: '' } }), /9\.63<small>/);
  assert.match(H.slipHTML({ ...bare, net: { label: '금액', amount: 2_935_813, unit: '원', sub: '' } }), /2,935,813<small>/);
  // 반차로 1일 통상임금 × 15.5일이 원 미만을 남기면 버린다고 적는다
  const half = V.buildView('leave', { ...inp, used: 0.5, wageType: 'hourly', wage: 10_321, dailyHours: 7, daysPerWeek: 6 }, R, tables);
  assert.match(half.steps.find((s) => s.name === '연차수당').calc, /72,247원 × 15\.5일 → 원 미만 버림/);
  // 비례 시간은 소수 셋째 자리까지 정확히 — 20.004 를 '20시간' 으로 보이고 '올려서 21시간' 이라 하지 않는다
  const first = V.buildView('leave', { ...inp, startDate: '2026-10-15', dailyHours: 6.67, daysPerWeek: 3 }, R, tables);
  assert.match(first.steps.find((s) => s.name === '지금 연차').why, /1일 × 20\.01 ÷ 40 × 8시간 = 4\.002시간 → 1시간 미만 끝수는 1시간으로 쳐서 5시간/);
  // 하루 7.33시간에 반차를 쓰면 남은 시간이 110 − 10.995 = 99.005시간 — 시급 × 남은 시간이 화면 금액과 맞게 셋째 자리까지
  const odd = V.buildView('leave', { ...inp, startDate: '2025-03-02', used: 1.5, wageType: 'hourly', wage: 10_320, dailyHours: 7.33, daysPerWeek: 5 }, R, tables);
  const pay = odd.steps.find((s) => s.name === '연차수당');
  assert.match(pay.calc, /남은 99\.005시간/);
  assert.equal(pay.amount, '1,021,731원');     // 10,320 × 99.005 = 1,021,731.6
  assert.match(odd.summary, /남은 연차 99\.005시간/);
});

test('만 원 단위로 넣은 듯한 금액은 그 칸에서 막는다 — 음수 실수령액·10290% 대신', () => {
  const ym = '2026-11';
  const bad = (key, inp, field, re) => assert.throws(() => V.buildView(key, inp, R, tables),
    (e) => e instanceof E.InputError && e.field === field && (!re || re.test(e.message)));
  const sal = { basis: 'year', amount: 40_000_000, nonTaxable: 200_000, family: 1, children: 0, ratio: 100, ym };
  // 안내도 원 단위 금액만 — '4,000만 원' 같은 만·억 표기 없이
  bad('salary', { ...sal, amount: 4000 }, 'amount', /^금액을 원 단위로 넣었는지 확인해 주세요\. 10,000원 단위로 넣었다면 40,000,000원이에요\.$/);
  bad('salary', { ...sal, basis: 'month', amount: 300 }, 'amount', /^금액을 원 단위로 넣었는지 확인해 주세요\. 10,000원 단위로 넣었다면 3,000,000원이에요\.$/);
  bad('salary', { ...sal, amount: 0 }, 'amount');
  assert.ok(V.buildView('salary', { ...sal, amount: 1_000_000 }, R, tables).net.amount > 0);
  assert.ok(V.buildView('salary', { ...sal, basis: 'month', amount: 100_000, nonTaxable: 200_000 }, R, tables).net.amount > 0);
  bad('insurance', { pay: 300, companySize: 'under150', ym }, 'pay', /10,000원 단위로 넣었다면 3,000,000원이에요/);
  const sev = { startDate: '2023-03-02', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 };
  bad('severance', { ...sev, monthlyWage: 300 }, 'monthlyWage');
  bad('unemployment', { leaveDate: '2026-11-30', age: 35, disabled: false, insuredYears: 4, monthlyWage: 300, dailyHours: 8 }, 'monthlyWage');
  bad('weekly', { hourly: 10, weeklyHours: 20, year: 2026 }, 'hourly');
  const lv = { startDate: '2023-03-02', asOfDate: '2026-11-30', used: 0, wageType: 'monthly', wage: 300, dailyHours: 8, daysPerWeek: 5 };
  bad('leave', lv, 'wage');
  bad('leave', { ...lv, wageType: 'hourly', wage: 10 }, 'wage');
  assert.equal(V.buildView('leave', { ...lv, wageType: 'none', wage: 0 }, R, tables).net.amount, 16);
  // 시급 칸에는 '10만 원이면' 같은 만 원 안내를 하지 않는다
  bad('weekly', { hourly: 10, weeklyHours: 20, year: 2026 }, 'hourly', /^시급은 원 단위로 넣어 주세요\. 예: 10,320원$/);
  bad('leave', { ...lv, wageType: 'hourly', wage: 10 }, 'wage', /^시급은 원 단위로 넣어 주세요\. 예: 10,320원$/);
  // 비워도 되는 통상임금 칸에 0을 넣으면 비운 것과 같다
  const zero = V.buildView('leave', { ...lv, wage: 0 }, R, tables);
  assert.equal(zero.net.amount, 16);
  assert.equal(zero.steps.find((s) => s.name === '연차수당'), undefined);
  assert.equal(V.buildView('leave', { ...lv, wageType: 'hourly', wage: 0 }, R, tables).net.amount, 16);
  // 최저임금보다 적은 시급은 계산하되 알린다
  assert.match(V.buildView('weekly', { hourly: 9_000, weeklyHours: 20, year: 2026 }, R, tables).notes.join(' '), /2026년 최저임금 10,320원보다 적어요/);
  assert.equal(V.buildView('weekly', { hourly: 10_320, weeklyHours: 20, year: 2026 }, R, tables).notes.length, 0);
});

test('안내 문구 — 오래된 요율·발표 전 값·2028년 실업급여 법 개정', () => {
  const ym = '2027-07';
  const sal = V.buildView('salary', { basis: 'year', amount: 40_000_000, nonTaxable: 200_000, family: 1, children: 0, ratio: 100, ym }, R, tables);
  assert.match(sal.notes[0], /마지막으로 확인한 값\(2027년 6월까지\)으로 계산했어요/);
  const un = (leaveDate) => V.buildView('unemployment', { leaveDate, age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 }, R, tables);
  assert.deepEqual(un('2027-02-15').notes, ['아직 정해지지 않은 값이 있어요: 2027년 구직급여 상한액. 지금 값으로 계산했고, 정해지면 바로 바꿀게요.']);
  const n28 = un('2028-03-02').notes;
  assert.match(n28[0], /^2028년 1월 1일 이후 이직하면 구직급여를 이직 전 1년간 받은 보수로 계산하도록 법이 바뀌어요/);
  assert.match(n28[1], /2027년 6월까지/);
  assert.equal(un('2027-12-31').notes.some((n) => /2028년 1월 1일/.test(n)), false);
});

test('4대보험 계산 과정 — 식이 행 금액으로 끝난다', () => {
  const v = V.buildView('insurance', { pay: 3_000_000, companySize: 'under150', ym: '2026-11' }, R, tables);
  const step = (name) => v.steps.find((s) => s.name === name);
  assert.equal(step('고용보험(회사)').calc, '실업급여 27,000원 + 고용안정·직업능력개발(3,000,000원 × 0.25% = 7,500원) = 34,500원');
  assert.equal(step('근로자 합계').calc, '142,500원 + 107,850원 + 14,170원 + 27,000원 = 291,520원');
  const odd = V.buildView('insurance', { pay: 3_123_456, companySize: 'under150', ym: '2026-11' }, R, tables);
  assert.match(odd.steps.find((s) => s.name === '고용보험(회사)').calc, /3,123,456원 × 0\.25% = 7,808\.64원 → 10원 미만 버림 7,800원\) = /);
});

test('자녀 수 오류는 할 일을 알려 준다', () => {
  assert.throws(() => E.incomeTax({ taxablePay: 3e6, family: 1, children: 1, ym: '2026-11' }, R, tables), /가족 수부터 늘려/);
  assert.throws(() => E.incomeTax({ taxablePay: 3e6, family: 3, children: 3, ym: '2026-11' }, R, tables), /2명\)보다 많을 수 없어요/);
});

// ── 퇴직금 포함 연봉 · 실수령액으로 연봉 찾기 (2026-11-30) ─────────────────────
test('퇴직금 포함 연봉은 13으로 나눈 금액이 월급이다 — 기본(12로 나눔)은 그대로', () => {
  const base = { nonTaxable: 200_000, family: 1, children: 0, ym: '2026-11' };
  const sev = E.netPay({ ...base, annual: 52_000_000, severanceIncluded: true }, R, tables);
  assert.equal(sev.gross, 4_000_000);
  assert.equal(sev.net, E.netPay({ ...base, monthly: 4_000_000 }, R, tables).net);
  assert.equal(E.netPay({ ...base, annual: 52_000_000 }, R, tables).gross, 4_333_333);
  assert.equal(E.netPay({ ...base, annual: 52_000_000, severanceIncluded: false }, R, tables).gross, 4_333_333);
  // 원 미만은 버린다: 40,000,000 ÷ 13 = 3,076,923.07…
  assert.equal(E.netPay({ ...base, annual: 40_000_000, severanceIncluded: true }, R, tables).gross, 3_076_923);
  // 월급으로 넣으면 퇴직금 포함 여부와 상관없다
  assert.equal(E.netPay({ ...base, monthly: 3_000_000, severanceIncluded: true }, R, tables).gross, 3_000_000);
});

test('실수령액으로 연봉 찾기 — 목표 이상인 가장 적은 연봉(만 원 단위), 바로 아래 연봉은 목표 미만', () => {
  const ym = '2026-11';
  const netAt = (annual, o = {}) => E.netPay({ annual, nonTaxable: 200_000, family: 1, children: 0, ratio: 100, ym, ...o }, R, tables).net;
  const cases = [
    { targetNet: 1_500_000 }, { targetNet: 2_000_000 }, { targetNet: 2_935_813 }, { targetNet: 3_000_000 },
    { targetNet: 4_500_000, family: 4, children: 2 }, { targetNet: 3_000_000, ratio: 120 }, { targetNet: 3_000_000, nonTaxable: 0 },
    { targetNet: 3_000_000, severanceIncluded: true }, { targetNet: 9_000_000 },
  ];
  for (const c of cases) {
    const o = { nonTaxable: 200_000, family: 1, children: 0, ratio: 100, ym, ...c };
    const r = E.annualForNet(o, R, tables);
    const opt = { nonTaxable: o.nonTaxable, family: o.family, children: o.children, ratio: o.ratio, severanceIncluded: !!o.severanceIncluded };
    const ctx = JSON.stringify(c);
    assert.equal(r.annual % 10_000, 0, `만 원 단위 ${ctx}`);
    assert.equal(r.pay.net, netAt(r.annual, opt), `찾은 연봉의 실수령액은 엔진 값 ${ctx}`);
    assert.ok(r.pay.net >= c.targetNet, `목표 이상 ${ctx}`);
    assert.equal(r.below.annual, r.annual - 10_000);
    assert.ok(r.below.net < c.targetNet, `만 원 적으면 목표 미만 ${ctx}`);
    // 더 적은 연봉 가운데 목표에 닿는 것이 정말 없는지 하나씩 본다(공제가 0이어도 연봉 ÷ 12 ≥ 목표여야 하므로 거기서부터)
    const div = c.severanceIncluded ? 13 : 12;
    for (let a = Math.ceil(div * c.targetNet / 10_000) * 10_000; a < r.annual; a += 10_000) {
      assert.ok(netAt(a, opt) < c.targetNet, `${a}원이 더 적은데 목표에 닿음 ${ctx}`);
    }
    assert.equal(r.path[r.path.length - 1], r.annual);
    assert.ok(r.path.length < 60, `반복 ${r.path.length}번 ${ctx}`);
    // 찾은 연봉보다 많은데 목표에 못 미치는 첫 연봉(100만 원 위까지 본다)
    const stop = r.dip ? r.dip.annual : r.annual + 100 * 10_000;
    for (let a = r.annual + 10_000; a < stop; a += 10_000) assert.ok(netAt(a, opt) >= c.targetNet, `${a}원은 목표 이상이어야 ${ctx}`);
    if (r.dip) assert.equal(r.dip.net, netAt(r.dip.annual, opt));
    if (r.dip) assert.ok(r.dip.net < c.targetNet);
    else assert.ok(netAt(stop, opt) >= c.targetNet);
  }
  // 연봉 4,000만 원의 실수령액을 넣으면 4,000만 원이 돌아온다
  assert.equal(E.annualForNet({ targetNet: netAt(40_000_000), nonTaxable: 200_000, ym }, R, tables).annual, 40_000_000);
  // 퇴직금 포함이면 13으로 나눈다
  const sev = E.annualForNet({ targetNet: 3_000_000, nonTaxable: 200_000, ym, severanceIncluded: true }, R, tables);
  assert.equal(sev.pay.gross, Math.floor(sev.annual / 13));
});

test('실수령액으로 연봉 찾기 — 1원 단위로 찾으면 실수령액이 목표와 꼭 같다(월급이 1원 늘 때 실수령액은 1원까지만 는다)', () => {
  for (const t of [2_000_000, 2_500_001, 3_000_000, 6_789_012]) {
    const r = E.annualForNet({ targetNet: t, step: 1, nonTaxable: 200_000, ym: '2026-11' }, R, tables);
    assert.equal(r.pay.net, t);
    assert.equal(r.annual % 12, 0);
    assert.ok(r.below.net < t);
  }
});

test('실수령액은 연봉에 대해 단조가 아니다 — 그래서 이분 탐색이 아니라 공제액으로 찾는다', () => {
  // 간이세액표 칸이 바뀌는 곳에서는 연봉이 만 원 늘어도 실수령액이 준다. 이런 곳이 한 번이라도 있으면
  // '실수령액 ≥ 목표' 로 이분 탐색한 답은 가장 적은 연봉이 아닐 수 있다.
  const ym = '2026-11';
  const netAt = (annual) => E.netPay({ annual, nonTaxable: 200_000, ym }, R, tables).net;
  let drops = 0;
  for (let a = 30_000_000; a < 50_000_000; a += 10_000) if (netAt(a + 10_000) < netAt(a)) drops++;
  assert.ok(drops > 10, `실수령액이 줄어드는 곳 ${drops}곳`);
  // 그런 곳 바로 앞의 실수령액을 목표로 하면, 찾은 연봉 바로 위에서 실수령액이 목표 아래로 내려간다
  let a = 30_000_000;
  while (!(netAt(a + 10_000) < netAt(a))) a += 10_000;
  const r = E.annualForNet({ targetNet: netAt(a), nonTaxable: 200_000, ym }, R, tables);
  assert.equal(r.annual, a);
  assert.ok(netAt(a + 10_000) < netAt(a));
  // 그 연봉을 화면이 알려 줄 수 있게 돌려준다
  assert.deepEqual(r.dip, { annual: a + 10_000, net: netAt(a + 10_000) });
});

test('실수령액으로 연봉 찾기 — 너무 큰 목표와 잘못된 값은 그 칸의 오류', () => {
  assert.throws(() => E.annualForNet({ targetNet: 5_000_000_000, ym: '2026-11' }, R, tables), (e) => e instanceof E.InputError && e.field === 'amount' && /^목표 실수령액이 너무 커요\. 연봉 10,000,000,000원 안에서 찾을 수 있어요\.$/.test(e.message));
  // 범위 안내의 금액도 세 자리 쉼표 + 원
  assert.throws(() => E.annualForNet({ targetNet: 3_000_000, step: 0, ym: '2026-11' }, R, tables), (e) => e instanceof E.InputError && /^찾는 단위는 1원~1,000,000원 사이로 넣어 주세요\.$/.test(e.message));
  assert.throws(() => E.annualForNet({ targetNet: -1, ym: '2026-11' }, R, tables), (e) => e instanceof E.InputError && e.field === 'amount');
  assert.throws(() => E.annualForNet({ targetNet: 3_000_000, family: 1, children: 1, ym: '2026-11' }, R, tables), /가족 수부터 늘려/);
});

test('실수령액 화면 — 퇴직금 포함 연봉과 실수령액으로 연봉 찾기', () => {
  const ym = '2026-11';
  const base = { nonTaxable: 200_000, family: 1, children: 0, ratio: 100, ym };
  // 기본값은 퇴직금 미포함
  assert.equal(V.defaults('2026-11-30', R).salary.severanceIncluded, false);
  // 퇴직금 포함: 월 급여 줄이 ÷ 13, 넣은 값에 '퇴직금 포함', 명세서 금액은 월급 4,000,000원과 같다
  const sev = V.buildView('salary', { ...base, basis: 'year', amount: 52_000_000, severanceIncluded: true }, R, tables);
  assert.equal(sev.net.amount, E.netPay({ ...base, monthly: 4_000_000 }, R, tables).net);
  assert.match(sev.steps[0].calc, /^52,000,000원 ÷ 13 = 4,000,000원/);
  assert.deepEqual(sev.fields[0], ['지급 기준', '연봉 52,000,000원(퇴직금 포함)']);
  assert.equal(sev.groups[0].rows[0].basis, '52,000,000원 ÷ 13');
  assert.match(sev.copy, /연봉 52,000,000원\(퇴직금 포함, ÷ 13\)/);
  assert.match(sev.after, /4,000,000원은 퇴직금 몫/);
  // 월급으로 넣으면 퇴직금 칸은 무시한다
  const month = V.buildView('salary', { ...base, basis: 'month', amount: 3_000_000, severanceIncluded: true }, R, tables);
  assert.equal(month.net.amount, E.netPay({ ...base, monthly: 3_000_000 }, R, tables).net);
  assert.doesNotMatch(month.fields[0][1], /퇴직금/);

  // 실수령액으로 연봉 찾기: 큰 숫자는 찾은 연봉, 명세서는 그 연봉의 공제 내역, 마지막 묶음은 검산 두 줄
  const r = E.annualForNet({ ...base, targetNet: 3_000_000 }, R, tables);
  const v = V.buildView('salary', { ...base, basis: 'net', amount: 3_000_000 }, R, tables);
  assert.equal(v.net.label, '필요한 연봉');
  assert.equal(v.net.amount, r.annual);
  assert.equal(v.found.net, r.pay.net);
  const check = v.groups[v.groups.length - 1];
  assert.equal(check.name, '검산');
  assert.deepEqual(check.rows.map((x) => x.amount), [3_000_000, r.pay.net, r.below.net]);
  assert.match(check.rows[1].basis, new RegExp(`연봉 ${V.comma(r.annual)}원`));
  assert.match(check.rows[2].basis, new RegExp(`연봉 ${V.comma(r.annual - 10_000)}원`));
  assert.match(v.net.check, new RegExp(`${V.won(r.pay.net)} ≥ 3,000,000원`));
  assert.equal(v.steps[0].name, '찾는 방법');
  assert.ok(v.steps[0].calc.includes(r.path.map((a) => V.won(a)).join(' → ')));
  assert.equal(v.steps[v.steps.length - 1].name, '검산');
  assert.deepEqual(v.fields[0], ['찾는 것', '월 실수령액 3,000,000원 이상']);
  assert.match(v.summary, new RegExp(`^필요한 연봉 ${V.comma(r.annual)}원`));
  // 만 원 단위로 넣은 듯한 목표는 막는다
  assert.throws(() => V.buildView('salary', { ...base, basis: 'net', amount: 300 }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'amount' && /10,000원 단위로 넣었다면 3,000,000원이에요/.test(e.message));
  // 퇴직금 포함으로 찾으면 13으로 나눈 월급을 쓴다
  const vs = V.buildView('salary', { ...base, basis: 'net', amount: 3_000_000, severanceIncluded: true }, R, tables);
  assert.equal(vs.net.amount, E.annualForNet({ ...base, targetNet: 3_000_000, severanceIncluded: true }, R, tables).annual);
  assert.match(vs.steps[1].calc, /÷ 13/);
  // '찾는 방법' 의 조사: 13(십삼)은 '을', 12(십이)는 '를'
  assert.match(vs.steps[0].why, /13\(퇴직금 포함 연봉\)을 곱해/);
  assert.doesNotMatch(vs.steps[0].why, /\)를 곱해/);
  assert.match(v.steps[0].why, /12를 곱해/);
  // 찾은 연봉보다 많은데 덜 남는 연봉이 있으면 그 연봉과 실수령액을 알린다
  const nAt = (x) => E.netPay({ ...base, annual: x }, R, tables).net;
  let a = 30_000_000;
  while (!(nAt(a + 10_000) < nAt(a))) a += 10_000;
  const vd = V.buildView('salary', { ...base, basis: 'net', amount: nAt(a) }, R, tables);
  assert.equal(vd.net.amount, a);
  assert.match(vd.after, new RegExp(`연봉 ${V.comma(a + 10_000)}원이면 ${V.comma(nAt(a + 10_000))}원`));
  assert.match(vd.after, /간이세액표/);
  // 매달 떼는 소득세만 그렇고 1년 세금은 연말정산에서 총급여로 다시 계산한다는 것을 함께 말한다
  assert.match(vd.after, /매달 떼는 소득세만 그렇고/);
  assert.match(vd.after, /연말정산/);
});
