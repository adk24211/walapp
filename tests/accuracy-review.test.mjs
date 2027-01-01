// 정확성 재검증 4(2026-12-01) — 고친 뒤 다시 본 검토에서 나온 금액·식·문구가 다시 틀리지 않게.
//
// 기대값은 엔진이 아니라 바깥에서 왔다(주석에 근거):
//  · 구직급여 하한의 '이직 전 1일 소정근로시간'은 소수점 이하를 올려 정수로, 8시간을 넘으면 8시간:
//    급여기초임금일액 산정규정(고용노동부 예규) 제3조 — '소숫점 이하로 산정된 때에는 올림하여 정수로 한다'.
//    2023.12.1 개정은 '3시간 이하면 4시간' 만 지웠고 올림은 남겼다(세계일보 2023.12.10, 조세일보, 고용노동부 민원 답변
//    202401081454527371000). 하한 = 최저임금 × 80% × 그 시간(고용보험법 제46조).
//  · 월 통상임금 산정 기준시간 = (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12(근로기준법 시행령 제6조 제2항 제4호),
//    끝수 처리 규정 없음 — 주 20시간이면 24 × 365 ÷ 84 = 104.2857…시간
// 독립 계산은 BigInt 정수로 한다(엔진 함수를 부르지 않는다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const R = read('_data/rates.json');
const FIX = read('tests/fixtures/rates-2026-12-01.json');
const tables = { withholding_2026_03: read('_data/withholding_2026_03.json') };

// ── 1. 구직급여 하한: 1일 소정근로시간 소수점 올림 ─────────────────────────
const UN = { leaveDate: '2026-11-30', age: 40, insuredYears: 4, monthlyWage: 1_000_000 };
test('구직급여 하한 — 하루 시간이 소수면 올려 정수 시간으로(급여기초임금일액 산정규정)', () => {
  // 2026년 최저임금 10,320원 × 80% = 8,256원/시간
  const at = (h, leaveDate = UN.leaveDate) => E.unemployment({ ...UN, leaveDate, dailyHours: h }, R);
  assert.equal(at(7.5).floor, 8_256 * 8);      // 66,048원 — 7.5시간 → 8시간
  assert.equal(at(6.4).floor, 8_256 * 7);      // 57,792원 — 주 32시간 ÷ 48 × 8 = 6.4시간 → 7시간
  assert.equal(at(4.5).floor, 8_256 * 5);      // 41,280원
  assert.equal(at(4.01).floor, 8_256 * 5);
  assert.equal(at(4).floor, 8_256 * 4);        // 정수는 그대로
  assert.equal(at(0.5).floor, 8_256 * 1);
  // 8시간을 넘으면 8시간 — 정확성 재검증 7부터 하루 소정근로시간 칸은 상시 5명 이상이면 8시간을 넘게 넣을 수 없어서(근로기준법 제50조)
  // 하한액 계산용 시간 칸과 5명 미만 체크로 확인한다
  assert.equal(E.unemployment({ ...UN, floorHours: 10 }, R).floor, 8_256 * 8);
  assert.equal(E.unemployment({ ...UN, dailyHours: 10, under5: true }, R).floor, 8_256 * 8);
  assert.throws(() => at(10), (e) => e instanceof E.InputError && e.field === 'dailyHours');
  assert.equal(at(7.5).hoursForFloor, 8);
  assert.equal(at(6.4).hoursForFloor, 7);
  // 2027년 이직(최저임금 10,700원): 7.5시간 → 8시간 → 68,480원(상한보다 높아 하한을 준다)
  const y27 = at(7.5, '2027-01-15');
  assert.equal(y27.floor, 10_700 * 8 * 8 / 10);
  assert.equal(y27.daily, 68_480);
  assert.equal(y27.rule, 'floor-over-cap');
  // 1일 통상임금은 넣은 시간 그대로 쓴다(올림은 하한의 시간에만)
  const ord = E.unemployment({ ...UN, ordinaryMonthly: 2_000_000, dailyHours: 7.5 }, R);
  assert.equal(ord.ordinaryDailyHours, 7.5);
});

test('구직급여 화면 — 하한 줄에 올린 시간을 적고, 넣은 시간 그대로라는 옛 안내는 없다', () => {
  const inp = { ...UN, disabled: false, allFixed: true, wages3m: null, dailyHours: 7.5 };
  const v = V.buildView('unemployment', inp, R, tables);
  const st = v.steps.find((s) => s.name === '하한액');
  assert.equal(st.amount, '66,048원');
  assert.match(st.calc, /× 8시간/);
  assert.match(st.why, /7\.5시간 → 8시간/);
  assert.match(st.why, /급여기초임금일액 산정규정/);
  assert.doesNotMatch(v.notes.join(' '), /넣은 7\.5시간 그대로/);
  assert.match(v.groups[0].rows.find((r) => r.label === '하한').basis, /7\.5시간 → 8시간/);
  // 정수 시간이면 올림 설명이 없다
  const whole = V.buildView('unemployment', { ...inp, dailyHours: 8 }, R, tables);
  assert.doesNotMatch(whole.steps.find((s) => s.name === '하한액').why || '', /올려/);
  // 입력 안내와 페이지
  assert.match(text('_includes/calc/form-unemployment.html'), /소수점 이하는 올려/);
  assert.match(text('unemployment.md'), /소수점 이하는 올려/);
});

// ── 1-2. 1일 통상임금의 식을 손으로 다시 하면 같은 답 ──────────────────────
test('구직급여 1일 통상임금 — 하루 8시간이 아니면 반올림한 기준시간(104.29시간) 대신 식 그대로 보인다', () => {
  const base = { leaveDate: '2026-12-31', age: 35, disabled: false, insuredYears: 4, allFixed: true, ordinaryMonthly: null, wages3m: null };
  // 월 × h ÷ ((5h + 주휴) × 365 ÷ 7 ÷ 12) = 월 × h × 84 ÷ ((5h + 주휴) × 365), 주휴 = h(주 15시간 이상일 때) — 소수 셋째 자리까지 버린 값
  const exact = (M, hC) => {   // hC = 백분의 일 시간
    const holC = 5 * hC >= 1500 ? hC : 0;
    const num = BigInt(M) * BigInt(hC) * 84n, den = BigInt(5 * hC + holC) * 365n;
    const ip = num / den, frac = (num % den) * 1000n / den;
    return `${Number(ip).toLocaleString('en-US')}${frac ? '.' + String(frac).padStart(3, '0').replace(/0+$/, '') : ''}`;
  };
  for (const [M, h, amount] of [[1_100_000, 4, 42_191], [3_500_000, 7.5, 134_246], [4_000_000, 1.04, 184_109]]) {
    const v = V.buildView('unemployment', { ...base, monthlyWage: M, dailyHours: h }, R, tables);
    const st = v.steps.find((s) => s.name === '1일 통상임금');
    assert.equal(st.amount, `${amount.toLocaleString('en-US')}원`);
    const hol = 5 * h >= 15 ? h : 0;
    assert.ok(st.calc.includes(`((${+(5 * h).toFixed(2)} + ${hol})시간 × 365 ÷ 7 ÷ 12)`), st.calc);
    assert.ok(st.calc.includes(`= ${exact(M, Math.round(h * 100))}원 → 원 미만 버림`), st.calc);
    assert.doesNotMatch(st.calc, /104\.29|195\.54/);
    const row = v.groups[0].rows.find((r) => r.label === '1일 통상임금');
    assert.ok(row.basis.includes(`((${+(5 * h).toFixed(2)} + ${hol})시간 × 365 ÷ 7 ÷ 12)`), row.basis);
  }
  // 하루 8시간은 고시의 209시간 그대로
  const full = V.buildView('unemployment', { ...base, monthlyWage: 3_000_000, dailyHours: 8 }, R, tables);
  assert.match(full.steps.find((s) => s.name === '1일 통상임금').calc, /÷ 209시간/);
});

// ── 1-3. 연차수당도 같은 월 기준시간(반올림하지 않은 유리수) ─────────────────
test('연차수당 — 월 통상임금을 시간급으로 바꿀 때 실업급여·최저임금 계산기와 같은 기준시간(주 20시간: 104.2857…시간)', () => {
  // 하루 4시간 × 주 5일 = 주 20시간, 근속 1년 이상 → 15일 × 20 ÷ 40 × 8 = 60시간.
  // 시간당 통상임금 = 1,000,000 ÷ ((20 + 4) × 365 ÷ 84) = 1,000,000 × 84 ÷ 8,760 = 9,589.04…원(예전: ÷ 104시간 = 9,615.38원)
  const inp = { startDate: '2025-03-02', asOfDate: '2026-11-30', dailyHours: 4, daysPerWeek: 5, monthlyOrdinary: 1_000_000 };
  const a = E.annualLeave(inp, R);
  assert.equal(a.totalHours, 60);
  assert.equal(a.leavePay, Number(1_000_000n * 60n * 84n / 8_760n));      // 575,342원(예전 576,923원)
  assert.equal(Math.floor(a.hourly), 9_589);
  // 주 35시간(7시간 × 5일): (35 + 7) × 365 ÷ 84 = 182.5시간 — 예전 183시간보다 짧아 수당이 조금 늘어난다
  const b = E.annualLeave({ ...inp, dailyHours: 7 }, R);
  assert.equal(b.totalHours, Math.ceil(15 * 3_500 / 500));
  assert.equal(b.leavePay, Number(1_000_000n * BigInt(b.totalHours) * 84n / (42n * 365n)));
  assert.notEqual(b.leavePay, Math.floor(1_000_000 * b.totalHours / 183));
  // 같은 월 통상임금이면 실업급여 계산기의 기준시간과 같은 값
  const u = E.unemployment({ leaveDate: '2026-11-30', age: 30, insuredYears: 2, monthlyWage: 1_000_000, ordinaryMonthly: 1_000_000, dailyHours: 4 }, R);
  assert.equal(a.dailyOrdinary, u.ordinaryDaily);
  // 주 40시간 이상은 고시의 209시간 그대로(바뀌지 않는다): 3,000,000 × 8 ÷ 209 = 114,832원
  assert.equal(E.annualLeave({ ...inp, dailyHours: 8, monthlyOrdinary: 3_000_000 }, R).dailyOrdinary, 114_832);
  // 화면: 반올림한 104시간 대신 식 그대로, 연차수당 식을 손으로 다시 하면 같은 답
  const v = V.buildView('leave', { startDate: inp.startDate, asOfDate: inp.asOfDate, used: 0, wageType: 'monthly', wage: 1_000_000, dailyHours: 4, daysPerWeek: 5 }, R, tables);
  const row = v.groups[1].rows.find((r) => r.label === '시간당 통상임금');
  assert.ok(row.basis.includes('((20 + 4)시간 × 365 ÷ 7 ÷ 12)'), row.basis);
  const pay = v.steps.find((s) => s.name === '연차수당');
  assert.equal(pay.amount, '575,342원');
  assert.ok(pay.calc.includes('= 575,342.465원'), pay.calc);
  assert.doesNotMatch(JSON.stringify(v), /÷ 104시간/);
  assert.match(text('annual-leave.md'), /575,342원/);   // 바뀐 내용(changelog)
});

// ── 1-4. 퇴직금: 1일 통상임금과의 비교(근로기준법 제2조 제2항) ────────────
// 월급이 모두 고정급이면 1일 통상임금(월 × 8 ÷ 209)이 1일 평균임금(3개월 ÷ 89~92일)보다 늘 크다. 정확성 재검증 4에서는 결과를
// 평균임금으로 두고 통상임금 기준 금액을 알림으로만 보였는데, 정확성 재검증 5(같은 날 오후)에서 법제처 법령해석 26-0209(2026.5.26)도
// 고용노동부 행정해석(근로기준정책과-579)과 같이 통상임금으로 계산한다고 본 것을 확인해 결과를 둘 중 큰 금액으로 바꿨다
// (tests/accuracy-r2.test.mjs). 반대 판결(대구지방법원 2024나318050)과 평균임금 기준 금액은 알림으로 남긴다.
test('퇴직금 — 고정급이면 통상임금으로 계산하고, 평균임금 기준 금액과 반대 판결을 함께 보인다', () => {
  const inp = { startDate: '2023-12-01', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
  const v = V.buildView('severance', inp, R, tables);
  const ord = Number(3_000_000n * 8n * 30n * 1_096n / (209n * 365n));            // 10,344,341원
  const avg = Number(9_000_000n * 30n * 1_096n / (91n * 365n));                    // 9.1~11.30(91일), 9,000,000원
  assert.equal(v.net.amount, ord);
  const notes = v.notes.join(' ');
  assert.ok(notes.includes(`${avg.toLocaleString('en-US')}원`), notes);
  assert.match(notes, /근로기준정책과-579/);
  assert.match(notes, /2024나318050/);
  assert.match(v.steps.find((st) => st.name === '1일 통상임금').calc, /3,000,000원 × 8시간 ÷ 209시간 = 114,832\.535원/);
  // 상여금이 커서 평균임금이 더 크면 평균임금 그대로, 반대 판결 알림도 없다: (9,000,000 + 3,000,000) ÷ 91 > 114,832
  const big = V.buildView('severance', { ...inp, bonusAnnual: 12_000_000 }, R, tables);
  assert.equal(big.net.amount, Number(12_000_000n * 30n * 1_096n / (91n * 365n)));
  assert.doesNotMatch(big.notes.join(' '), /2024나318050/);
  // 페이지: '최근 3개월 임금이 평소보다 적었다면' 같은 드문 경우로 적지 않는다
  const md = text('severance.md');
  assert.doesNotMatch(md, /최근 3개월 임금이 평소보다 적었다면/);
  assert.match(md, /근로기준정책과-579/);
  assert.match(md, /2024나318050/);
});

// ── 3. 작은 것들 ─────────────────────────────────────────────────────────
test('작은 것들 — 5명 미만 주휴 단서, 40시간 법 계산식 단서, 건강보험 근로자 몫 범위, 장기요양 공포 전, 연차 문장 끊기', () => {
  // 주휴수당: 5명 미만 사업장 줄은 주휴 8시간 기준이라고 밝힌다(하루 소정근로시간이 8시간을 넘으면 주휴도 그만큼)
  const wk = V.buildView('weekly', { hourly: 10_320, weeklyHours: 45, year: 2026 }, R, tables);
  assert.match(wk.groups[1].rows.find((r) => /5명 미만/.test(r.label)).basis, /주휴 8시간 기준/);
  assert.match(wk.notes.join(' '), /하루 소정근로시간이 8시간을 넘으면/);
  assert.match(text('weekly-holiday-pay.md'), /5명 미만 사업장은 하루 소정근로시간이 8시간을 넘으면/);
  // 최저임금: 주 40시간인데 월급이 법 계산식(208.57시간: 10,320 × 208.571… = 2,152,457.1 → 2,152,458원) 이상, 209시간 기준 미만
  const lawMin = Math.ceil(10_320 * (48 * 365) / 84);
  assert.equal(lawMin, 2_152_458);
  const m = E.minimumWageMonthly({ year: 2026, weeklyHours: 40, monthlyPay: 2_155_000 }, R);
  assert.equal(m.lawMinimumMonthly, lawMin);
  assert.equal(m.ok, false);
  const mv = V.buildView('minimum', { year: 2026, weeklyHours: 40, monthlyPay: 2_155_000 }, R, tables);
  assert.match(mv.notes.join(' '), /법 계산식\(208\.57시간\)으로는 최소 월급이 2,152,458원/);
  assert.doesNotMatch(V.buildView('minimum', { year: 2026, weeklyHours: 40, monthlyPay: 2_100_000 }, R, tables).notes.join(' '), /법 계산식/);
  // 건강보험 근로자 몫 범위: 엔진처럼 10원 미만 버림 — 하한 32,210원이면 16,105원이 아니라 16,100원
  const h = { ...E.pick(R.health, '2026-01'), premium_floor: 32_210 };
  const R2 = { ...R, health: R.health.map((p) => (p.from === '2026-01' ? h : p)) };
  const low = V.buildView('insurance', { pay: 300_000, ym: '2026-01', companySize: 'under150' }, R2, tables);
  const why = low.steps.find((s) => s.name === '건강보험').why;
  assert.match(why, /근로자 몫은 16,100원~/);
  assert.equal(low.steps.find((s) => s.name === '건강보험').amount, '16,100원');
  // 2027년 1월: 장기요양보험료율은 정했지만 시행령 공포 전 — 결과와 복사 글에 함께 적는다(그 값으로 계산했다고: tests/accuracy-r2.test.mjs)
  const y27 = V.buildView('insurance', { pay: 3_000_000, ym: '2027-01', companySize: 'under150' }, FIX, tables);
  assert.match(y27.notes.join(' '), /2027년 장기요양보험료율 0\.9994%는 정해진 값으로 계산했어요\(노인장기요양보험법 시행령 제4조 개정·공포 전\)/);
  assert.match(y27.copy, /장기요양보험료율 0\.9994%는 정해진 값으로 계산했어요\(노인장기요양보험법 시행령 제4조 개정·공포 전\)/);
  assert.doesNotMatch(V.buildView('insurance', { pay: 3_000_000, ym: '2026-12', companySize: 'under150' }, R, tables).notes.join(' '), /장기요양/);
  // 연차: 입사 첫해 단시간근로자 설명이 한 문장으로 이어 붙지 않는다
  const lv = V.buildView('leave', { startDate: '2026-04-02', asOfDate: '2026-11-02', used: 0, wageType: 'none', wage: 0, dailyHours: 8, daysPerWeek: 3 }, R, tables);
  assert.match(lv.steps.find((s) => s.name === '지금 연차').why, /34시간이에요\. 지금까지 생긴 7일을 합쳐/);
});

// ── 2. 3개월 임금 총액을 넣었는데 '모두 고정급' 체크 그대로 ─────────────────
test('구직급여 — 3개월 총액을 넣어도 통상임금은 월 임금 칸에서 온다고 알리고, 둘이 크게 다르면 경고한다', () => {
  // 2026-12-01 이직: 평균임금 기간 2026.9.2~12.1(91일). 월 임금 칸 기본값 3,000,000원이면 그 기간 임금은
  // 9월 29/30 + 10월 + 11월 + 12월 1/31 = 2,900,000 + 3,000,000 + 3,000,000 + 96,774 = 8,996,774원
  const inp = { leaveDate: '2026-12-01', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: 6_000_000, dailyHours: 8 };
  const u = E.unemployment({ ...inp, ordinaryMonthly: 3_000_000 }, R);
  assert.equal(u.wagesFromMonthly, 2_900_000 + 3_000_000 + 3_000_000 + Math.floor(3_000_000 / 31));
  // 넣은 총액이 10% 넘게 적으면(6,000,000원 < 8,996,774원 × 0.9) 계산하지 않고 월 임금 칸에서 막는다(정확성 재검증 6)
  assert.throws(() => V.buildView('unemployment', inp, R, tables),
    (e) => e instanceof E.InputError && e.field === 'monthlyWage' && /8,996,774원/.test(e.message) && /6,000,000원/.test(e.message));
  // 10% 넘게 많으면 계산하고 알린다(통상임금이 부풀지 않는다)
  const v = V.buildView('unemployment', { ...inp, wages3m: 12_000_000 }, R, tables);
  const notes = v.notes.join(' ');
  assert.match(notes, /‘월 임금’ 칸의 3,000,000원을 월 통상임금으로 보고/);
  assert.match(notes, /8,996,774원/);
  assert.match(notes, /12,000,000원/);
  assert.match(notes, /많이 달라요/);
  assert.equal(v.fields.find((f) => f[0] === '월 통상임금')[1], '월 임금과 같음(3,000,000원)');
  // 월 임금이 3개월 총액과 맞으면(2,000,000원 → 5,997,849원, 차이 0.04%) 출처만 알리고 경고는 없다
  const ok = V.buildView('unemployment', { ...inp, monthlyWage: 2_000_000 }, R, tables).notes.join(' ');
  assert.match(ok, /‘월 임금’ 칸의 2,000,000원을 월 통상임금으로 보고/);
  assert.doesNotMatch(ok, /달라요/);
  // 3개월 총액을 비우면 알리지 않는다(월 임금이 곧 3개월 임금)
  assert.doesNotMatch(V.buildView('unemployment', { ...inp, wages3m: null }, R, tables).notes.join(' '), /월 통상임금으로 보고/);
  // 체크를 풀고 월 통상임금을 넣었으면 그 칸을 쓰므로 알리지 않는다
  assert.doesNotMatch(V.buildView('unemployment', { ...inp, allFixed: false, ordinaryMonthly: 2_000_000 }, R, tables).notes.join(' '), /월 통상임금으로 보고/);
  // 월 임금 칸을 비우면 그 칸에서 막고 까닭을 말한다
  assert.throws(() => V.buildView('unemployment', { ...inp, monthlyWage: null }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'monthlyWage' && /월 통상임금/.test(e.message));
  // 입력 안내: 3개월 총액 칸과 체크 상자가 통상임금 출처를 말한다
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /1일 통상임금은 위 ‘월 임금’/);
  assert.match(form, /\(상여금·연차수당·연장수당 없음\)/);
});
