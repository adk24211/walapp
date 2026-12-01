// 정확성 재검증 7(2026-12-01 밤) — 정확성 재검증 6(369aee906)을 법령·숫자·화면 세 갈래로 따로 다시 본 검토가 찾은 것.
//
// 기대값은 엔진이 아니라 법령에서 왔다. 독립 계산은 BigInt 정수로 하고 엔진 함수로 기대값을 만들지 않는다.
//  · 1일 통상임금 = 시간급 × 1일 소정근로시간(근로기준법 시행령 제6조 제3항), 시간급 = 월 ÷ ((1주 소정 + 주휴) × 365 ÷ 7 ÷ 12)
//    (제6조 제2항 제4호), 주 40시간·주휴 8시간은 고용노동부가 쓰는 209시간.
//  · 단시간근로자의 1일 소정근로시간 = 4주 소정근로시간 ÷ 그 기간 '통상 근로자'의 총 소정근로일 수(시행령 별표 2 제2호 나목).
//    재검증 6은 통상 근로자를 언제나 주 5일(4주 20일)로 봐서, 주 6일 근무자는 1주 40시간에서 0.01시간만 모자라도 하루 시간이
//    실제보다 길어져(6일 × 6시간 → 7.2시간) 결과가 16% 뛰었다. 이제 통상 근로자의 주 근무일수를 max(5, 주 근무일수)로 본다
//    — 주 6일 근무자는 같은 사업장 통상 근로자도 주 6일(4주 24일)이라고 보고, 주 5일이라면 얼마인지 알림으로 함께 보인다.
//  · 주휴시간 = 1일 소정근로시간(근로기준법 제55조, 시행령 제30조. 고용노동부 상담: 월~토 하루 6시간 40분이면 주휴 6시간 40분,
//    단시간근로자는 별표 2 의 1일 소정근로시간). 그래서 주 6일 근무자의 1일 통상임금은 시간과 상관없이
//    월 × h ÷ ((6h + h) × 365 ÷ 84) = 월 × 12 ÷ 365, 주 5일 이하 단시간근로자는 월 × 14 ÷ 365, 주 5일 × 8시간은 월 × 8 ÷ 209.
//  · 상시 5명 이상 사업장의 소정근로시간은 하루 8시간·1주 40시간까지(근로기준법 제2조 제1항 제8호·제50조) — 그보다 길게 넣으면
//    연장근로가 섞인 것이라 계산하지 않고 그 칸에서 알린다. 상시 5명 미만은 제50조가 적용되지 않아(시행령 별표 1) 정한 시간이
//    모두 소정근로시간이다(체크 상자 '상시 5명 미만 사업장이에요').
//  · 퇴직금 대상(1주 15시간 이상, 근로자퇴직급여 보장법 제4조 제1항 단서)과 1일 통상임금은 같은 1주 소정근로시간으로 본다.
//  · 구직급여 하한의 하루 시간은 고용보험법 시행규칙 제91조의2(일 단위면 그 시간, 주 단위 (주 소정 + 유급휴일) ÷ 48 × 8,
//    월 단위 ÷ 209 × 8)라 1일 통상임금의 하루 시간과 다를 수 있다 — '하한액 계산용 1일 소정근로시간' 칸을 따로 둔다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const R = read('_data/rates.json');
const tables = { withholding_2026_03: read('_data/withholding_2026_03.json') };
const DAY = 86_400_000;
const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const days = (a, b) => Math.round((t(b) - t(a)) / DAY);
const cents = (c) => `${(c / 100n).toLocaleString('en-US')}.${String(c % 100n).padStart(2, '0')}원`;
const won = (n) => `${BigInt(n).toLocaleString('en-US')}원`;
const step = (v, name) => v.steps.find((s) => s.name === name);
const isHours = (e) => e instanceof E.InputError && e.field === 'dailyHours';

// 퇴직금 기본 예시: 2023.12.1 입사, 2026.12.1 마지막 근무 → 재직 1,097일, 평균임금 기간 2026.9.2~12.1(91일)
const DEF = { startDate: '2023-12-01', lastWorkDate: '2026-12-01', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
const SERVICE = BigInt(days('2023-12-01', '2026-12-02'));
const W3 = 3_000_000n * 29n / 30n + 3_000_000n * 2n + 3_000_000n / 31n;   // 8,996,774원
const PERIOD = 91n;
const AVG_AMOUNT = W3 * 30n * SERVICE / (PERIOD * 365n);                     // 8,914,160원
/** 1일 통상임금 = 월 × num ÷ den 일 때 퇴직금(끝에서 한 번 버림) */
const sevOrd = (num, den, m = 3_000_000n, service = SERVICE) => m * num * 30n * service / (den * 365n);
// 실업급여 기본: 2026.12.1 이직, 35세, 가입 4년(180일), 월 3,000,000원 모두 고정급 — 1일 평균임금 = W3 ÷ 91(원 미만 버림)
const UN = { leaveDate: '2026-12-01', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null };
const UN_AVG = W3 / PERIOD;                                                  // 98,865원
const FLOOR = (h) => 10_320 * 80 * h / 100;                                  // 2026년 최저임금 × 80% × 시간

test('주 6일 근무자 — 하루 6.66시간도 6.67시간도 6시간도 1일 통상임금은 월 × 12 ÷ 365(40시간 경계에서 결과가 뛰지 않는다)', () => {
  assert.equal(SERVICE, 1_097n);
  assert.equal(AVG_AMOUNT, 8_914_160n);
  const ordC = 3_000_000n * 12n * 100n / 365n;                                 // 98,630.13원 < 1일 평균임금 98,865.64원
  assert.equal(cents(ordC), '98,630.13원');
  assert.ok(3_000_000n * 12n * PERIOD < W3 * 365n);
  for (const h of [6.67, 40 / 6, 6.666, 6.66, 6.5, 6, 3]) {
    const v = V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: h }, R, tables);
    assert.equal(v.net.amount, Number(AVG_AMOUNT), String(h));                // 재검증 6: 6.66·6.5·6시간이면 10,375,079원
    assert.equal(step(v, '1일 통상임금').amount, '98,630.13원', String(h));
    assert.equal(step(v, '퇴직금 계산에 쓰는 하루 임금').amount, '1일 평균임금', String(h));
  }
  // 하루 6.67시간(= 40 ÷ 6 을 반올림한 값)은 1주 40시간으로 본다 — '40.02시간이지만 40시간까지' 처럼 제50조를 들먹이지 않는다
  const v = V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: 6.67 }, R, tables);
  const st = step(v, '1일 통상임금');
  assert.ok(st.calc.includes('× (40 ÷ 6)시간 ÷ ((40 + 40 ÷ 6)시간 × 365 ÷ 7 ÷ 12) = 98,630.136원'), st.calc);
  assert.doesNotMatch(st.why, /40\.02/);
  assert.doesNotMatch(st.why, /제50조/);
  assert.match(st.why, /6시간 40분/);
  // 6.66시간(39.96시간)은 단시간근로자 — 하루 시간은 39.96 ÷ 6 = 6.66시간(통상 근로자도 주 6일로 본다), 주휴도 6.66시간
  const p = step(V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: 6.66 }, R, tables), '1일 통상임금');
  assert.ok(p.calc.includes('× 6.66시간 ÷ ((39.96 + 6.66)시간 × 365 ÷ 7 ÷ 12)'), p.calc);
  assert.match(p.why, /39\.96 ÷ 6 = 6\.66시간/);
  assert.match(p.why, /주 6일 일한다고 보고/);
  assert.doesNotMatch(p.why, /20일/);                                           // '통상 근로자의 4주 소정근로일수 20일' 을 사실처럼 적지 않는다
  assert.match(p.why, /1주 소정근로시간이 39\.96시간으로 통상 근로자\(주 40시간\)보다 짧은 단시간근로자라서/);
  // 실업급여도 같다: 6일 × 6.5시간 → 1일 통상임금 98,630원 < 평균 98,865원 → 60% 59,319원, 하한 7시간 57,792원 → 10,677,420원
  for (const h of [6.5, 6.66, 6.67]) {
    const u = V.buildView('unemployment', { ...UN, daysPerWeek: 6, dailyHours: h }, R, tables);
    assert.equal(step(u, '1일 통상임금').amount, won(3_000_000n * 12n / 365n), String(h));
    assert.equal(u.net.amount, Number(UN_AVG * 60n / 100n) * 180, String(h));   // 재검증 6: 6.5·6.66시간이면 상한 12,258,000원
  }
});

test('주 6일 단시간근로자 — 통상 근로자가 주 5일이면 얼마인지(1주 ÷ 5) 알림으로 함께 보인다', () => {
  // 주 6일 × 6시간 = 36시간: 통상 근로자 주 5일이면 1일 소정 = 144 ÷ 20 = 7.2시간 → 월 × 14 ÷ 365 = 115,068.49원 > 평균 → 10,375,079원
  const alt = sevOrd(14n, 365n);
  assert.equal(alt, 10_375_079n);
  const v = V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: 6 }, R, tables);
  assert.equal(v.net.amount, Number(AVG_AMOUNT));
  const note = v.notes.find((n) => /주 5일/.test(n));
  assert.ok(note, v.notes.join('\n'));
  assert.match(note, /36 ÷ 5 = 7\.2시간/);
  assert.match(note, /115,068\.49원/);
  assert.ok(note.includes(won(alt)), note);
  assert.match(note, /별표 2/);
  // 실업급여: 1일 통상임금 115,068원 → 60% 69,040원 → 상한 68,100원 × 180 = 12,258,000원
  const u = V.buildView('unemployment', { ...UN, daysPerWeek: 6, dailyHours: 6 }, R, tables);
  const un = u.notes.find((n) => /주 5일/.test(n));
  assert.ok(un, u.notes.join('\n'));
  assert.ok(un.includes(won(68_100 * 180)), un);
  // 주 5일 이하·주 40시간에는 이 알림이 없다
  assert.ok(!V.buildView('severance', { ...DEF, daysPerWeek: 4, dailyHours: 8 }, R, tables).notes.some((n) => /통상 근로자가 주 5일/.test(n)));
});

test('주 6일·주 40시간 — 주휴는 하루치(6시간 40분)라 월 기준시간 202.78시간, 주휴 8시간(209시간)이면 얼마인지 함께 보인다', () => {
  // 2023.9.1 입사, 2026.8.31 마지막 근무: 재직 1,096일, 기간 6.1~8.31(92일), 3개월 9,000,000원 → 1일 평균 97,826.08원
  const inp = { ...DEF, startDate: '2023-09-01', lastWorkDate: '2026-08-31', daysPerWeek: 6, dailyHours: 6.67 };
  const service = BigInt(days('2023-09-01', '2026-09-01'));
  assert.equal(service, 1_096n);
  assert.ok(3_000_000n * 12n * 92n > 9_000_000n * 365n);                      // 1일 통상 98,630.13원 > 평균 97,826.08원
  const want = sevOrd(12n, 365n, 3_000_000n, service);
  const v = V.buildView('severance', inp, R, tables);
  assert.equal(v.net.amount, Number(want));                                   // 재검증 6(6.67 ÷ 209): 평균임금 기준 8,812,388원
  assert.equal(step(v, '퇴직금 계산에 쓰는 하루 임금').amount, '1일 통상임금');
  // 주휴 8시간으로 보면: 월 × (40/6) ÷ 209 = 95,693.77원 < 평균 → 평균임금 기준 9,000,000 × 30 × 1,096 ÷ (92 × 365)
  const avgAlt = 9_000_000n * 30n * service / (92n * 365n);
  assert.equal(avgAlt, 8_812_388n);
  const note = v.notes.find((n) => /주휴/.test(n) && /209시간/.test(n));
  assert.ok(note, v.notes.join('\n'));
  assert.match(note, /95,693\.77원/);
  assert.ok(note.includes(won(avgAlt)), note);
  assert.match(step(v, '1일 통상임금').why, /주휴시간은 하루치/);
  // 주 5일 × 8시간은 그대로 209시간(알림 없음)
  const d = V.buildView('severance', DEF, R, tables);
  assert.equal(d.net.amount, Number(sevOrd(8n, 209n)));
  assert.ok(!d.notes.some((n) => /209시간/.test(n)));
});

test('상시 5명 이상 — 하루 8시간·1주 40시간을 넘게 넣으면 계산하지 않고 하루 시간 칸에서 알린다(연장근로가 섞였다)', () => {
  for (const [d, h] of [[6, 8], [5, 9], [1, 16], [6, 7], [4, 10], [2, 12], [6, 6.68]]) {
    assert.throws(() => V.buildView('severance', { ...DEF, daysPerWeek: d, dailyHours: h }, R, tables), isHours, `${d}×${h}`);
    assert.throws(() => V.buildView('unemployment', { ...UN, daysPerWeek: d, dailyHours: h }, R, tables), isHours, `${d}×${h}`);
    assert.throws(() => E.severance({ ...DEF, daysPerWeek: d, dailyHours: h }), isHours, `${d}×${h}`);
  }
  let msg = '';
  try { V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: 8 }, R, tables); } catch (e) { msg = e.message; }
  assert.match(msg, /1주 48시간/);
  assert.match(msg, /40시간/);
  assert.match(msg, /연장근로/);
  assert.match(msg, /상시 5명 미만 사업장이에요/);
  try { V.buildView('severance', { ...DEF, daysPerWeek: 5, dailyHours: 9 }, R, tables); } catch (e) { msg = e.message; }
  assert.match(msg, /8시간/);
  // 6.67·6.674(= 40 ÷ 6 을 반올림한 값)는 받는다
  for (const h of [6.67, 6.674, 8]) assert.doesNotThrow(() => V.buildView('severance', { ...DEF, daysPerWeek: h === 8 ? 5 : 6, dailyHours: h }, R, tables));
});

test('상시 5명 미만 — 정한 시간이 모두 소정근로시간: 주 6일 × 8시간이면 월 × 8 ÷ ((48 + 8) × 365 ÷ 84) = 월 × 12 ÷ 365', () => {
  const small = { ...DEF, under5: true };
  // 주 6일 × 8시간: 98,630.13원 < 평균 → 8,914,160원(재검증 6: 8시간·209시간으로 잘라 통상임금 기준 10,353,804원)
  const v = V.buildView('severance', { ...small, daysPerWeek: 6, dailyHours: 8 }, R, tables);
  assert.equal(v.net.amount, Number(AVG_AMOUNT));
  const st = step(v, '1일 통상임금');
  assert.equal(st.amount, cents(3_000_000n * 1200n / 365n));
  assert.ok(st.calc.includes('× 8시간 ÷ ((48 + 8)시간 × 365 ÷ 7 ÷ 12)'), st.calc);
  assert.match(st.why, /5명 미만/);
  assert.match(Object.fromEntries(v.fields)['근무'], /상시 5명 미만/);
  assert.match(v.copy, /상시 5명 미만/);
  // 주 5일 × 9시간: 월 × 9 ÷ ((45 + 9) × 365 ÷ 84) = 월 × 14 ÷ 365 > 평균 → 10,375,079원
  assert.equal(V.buildView('severance', { ...small, daysPerWeek: 5, dailyHours: 9 }, R, tables).net.amount, Number(sevOrd(14n, 365n)));
  // 주 1일 × 16시간: 1주 16시간(15시간 이상)이라 대상, 단시간근로자 하루 = 16 ÷ 5 = 3.2시간, 주휴 3.2시간 → 월 × 14 ÷ 365
  const one = V.buildView('severance', { ...small, daysPerWeek: 1, dailyHours: 16 }, R, tables);
  assert.equal(one.net.amount, Number(sevOrd(14n, 365n)));                     // 재검증 6: 8시간으로 잘라 주휴 0 → 12,450,095원
  const ow = step(one, '1일 통상임금').why;
  assert.match(ow, /1주 소정근로시간이 16시간/);
  assert.match(ow, /16 ÷ 5 = 3\.2시간/);
  assert.match(ow, /주휴 3\.2시간/);
  assert.doesNotMatch(ow, /8시간까지/);
  assert.match(one.notes.join(' '), /1주 소정근로시간이 16시간이라 퇴직금 대상/);
  // 주 2일 × 12시간: 알림과 계산 과정이 같은 1주 24시간을 말한다
  const two = V.buildView('severance', { ...small, daysPerWeek: 2, dailyHours: 12 }, R, tables);
  assert.match(two.notes.join(' '), /1주 소정근로시간이 24시간/);
  assert.match(step(two, '1일 통상임금').why, /24 ÷ 5 = 4\.8시간/);
  assert.doesNotMatch(step(two, '1일 통상임금').why, /16시간/);
  // 15시간 미만은 5명 미만이어도 0원
  assert.equal(V.buildView('severance', { ...small, daysPerWeek: 2, dailyHours: 7 }, R, tables).net.amount, 0);
  // 실업급여 주 6일 × 8시간(5명 미만): 1일 통상 98,630원 < 평균 98,865원 → 60% 59,319원 < 하한 8시간 66,048원 → 11,888,640원
  const u = V.buildView('unemployment', { ...UN, under5: true, daysPerWeek: 6, dailyHours: 8 }, R, tables);
  assert.equal(u.net.amount, FLOOR(8) * 180);                                 // 재검증 6: 8시간·209시간으로 잘라 상한 12,258,000원
  // 5명 미만 사업장에서 2012년까지 일한 기간은 50%이거나 대상이 아니라고 알린다(근로자퇴직급여 보장법 부칙)
  const old = V.buildView('severance', { ...small, startDate: '2011-03-02' }, R, tables);
  assert.match(old.notes.join(' '), /2012년/);
  assert.doesNotMatch(V.buildView('severance', { ...DEF, startDate: '2011-03-02' }, R, tables).notes.join(' '), /2012년 12월까지/);
});

test('하루 시간은 넣은 값 그대로(유리수) — 둘째 자리 아래를 반올림해 15시간 판정·설명이 넣은 값과 어긋나지 않는다', () => {
  // 주 2일 × 7.499시간 = 14.998시간 < 15시간 → 퇴직금 0원(재검증 6: 7.5시간으로 반올림해 10,375,079원)
  assert.equal(V.buildView('severance', { ...DEF, daysPerWeek: 2, dailyHours: 7.499 }, R, tables).net.amount, 0);
  // 주 5일 × 7.0048시간: 1주 35.024시간, 하루 35.024 ÷ 5 = 7.0048시간(재검증 6: '35시간 … 7시간')
  const u = V.buildView('unemployment', { ...UN, monthlyWage: 1_000_000, daysPerWeek: 5, dailyHours: 7.0048 }, R, tables);
  const w = step(u, '1일 통상임금').why;
  assert.match(w, /35\.024 ÷ 5 = 7\.0048시간/);
  assert.equal(step(u, '하한액').amount, won(FLOOR(8)));                       // 하한은 그대로 올려 8시간
});

test('구직급여 하한 — ‘하한액 계산용 1일 소정근로시간’ 칸을 따로 둔다(고용보험법 시행규칙 제91조의2)', () => {
  // 계약서에 '주 16시간'(주 2일)만 적힌 시급 30,000원 근로자: 월 = 30,000 × (16 + 3.2) × 365 ÷ 84 → 2,502,857원
  const m = 30_000n * 192n * 365n / (84n * 10n);
  assert.equal(m, 2_502_857n);
  const inp = { ...UN, leaveDate: '2026-12-31', monthlyWage: Number(m), daysPerWeek: 2, dailyHours: 8 };
  // 1일 통상임금 = 월 × 14 ÷ 365(하루 = 16 ÷ 5 = 3.2시간), 하한 시간 = (16 + 3.2) ÷ 48 × 8 = 3.2 → 4시간
  const ord = m * 14n / 365n;
  const raw = ord * 60n / 100n;
  const f4 = FLOOR(4);
  assert.ok(raw > BigInt(f4) && raw < 68_100n);
  const v = V.buildView('unemployment', { ...inp, floorHours: 3.2 }, R, tables);
  assert.equal(step(v, '1일 통상임금').amount, won(ord));
  assert.equal(step(v, '하한액').amount, won(f4));
  assert.equal(v.net.amount, Number(raw) * 180);                              // 재검증 6(하루 칸에 3.2): 상한 12,258,000원
  assert.match(step(v, '하한액').why, /3\.2시간 → 4시간/);
  assert.match(step(v, '1일 통상임금').why, /1주 소정근로시간이 16시간/);
  assert.equal(Object.fromEntries(v.fields)['하한액 계산용 하루 시간'], '3.2시간');
  assert.match(v.copy, /하한액 계산용 하루 3\.2시간/);
  // 칸을 비우면 하루 소정근로시간(8시간)으로: 하한 66,048원 — 예전 공유 주소(하루 칸 7.0048)도 그대로 8시간
  assert.equal(V.buildView('unemployment', inp, R, tables).net.amount, FLOOR(8) * 180);
  assert.equal(E.unemployment({ ...UN, ordinaryMonthly: 3_000_000, dailyHours: 7.0048 }, R).hoursForFloor, 8);
  assert.throws(() => V.buildView('unemployment', { ...inp, floorHours: 0 }, R, tables), (e) => e instanceof E.InputError && e.field === 'floorHours');
  // 칸과 안내
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /name="floorHours"/);
  assert.match(form, /제91조의2/);
  assert.match(form, /name="under5"/);
  const sev = text('_includes/calc/form-severance.html');
  assert.match(sev, /name="under5"/);
  assert.match(sev, /주 근무일수<small>퇴직금 대상·1일 통상임금 계산용<\/small>/);
  assert.doesNotMatch(sev, /\(8시간까지\)/);
  assert.equal(V.defaults('2026-12-01', R).unemployment.floorHours, null);
  assert.equal(V.defaults('2026-12-01', R).severance.under5, false);
});

test('퇴직금 0원(주 15시간 미만) — 예전 15시간 이상 기간은 받을 수 있다고 알리고, 계산 과정 태그·복사 글을 고친다', () => {
  const v = V.buildView('severance', { ...DEF, daysPerWeek: 2, dailyHours: 7 }, R, tables);
  const st = step(v, '퇴직금');
  assert.equal(st.tag, '식');
  assert.match(v.after + ' ' + st.why, /예전에 주 15시간 이상 일한 기간이 1년 이상이면/);
  assert.match(v.copy, /퇴직금이 없어요\(근로자퇴직급여 보장법 제4조 제1항 단서\)/);
  for (const line of v.copy.split('\n')) assert.doesNotMatch(line, /\(.*\(/, line);
});

test('3개월 총액이 적어 막을 때 — 체크한 채로 두면, 최근 인상·평균임금에서 빼는 기간도 알리고 칸 아래는 짧게', () => {
  const inp = { startDate: '2020-01-01', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, wages3m: 6_000_000, bonusAnnual: 0, leavePayAnnual: 0 };
  let err = null;
  try { V.buildView('severance', inp, R, tables); } catch (e) { err = e; }
  assert.ok(err instanceof E.InputError && err.field === 'monthlyWage');
  assert.match(err.message, /체크한 채로 두면/);
  assert.doesNotMatch(err.message, /를 체크하면 월 임금을/);
  assert.match(err.message, /임금이 올랐다면/);
  assert.match(err.message, /육아휴직/);
  assert.match(err.message, /시행령 제2조/);
  assert.ok(err.short && err.short.length < err.message.length / 2, err.short);
  assert.match(text('assets/js/calc/app.mjs'), /e\.short/);
});

test('글 — 단시간근로자 문장의 주어, 소개 페이지 날짜, 문서의 5명 미만 문장', () => {
  const v = V.buildView('severance', { ...DEF, daysPerWeek: 4, dailyHours: 8 }, R, tables);
  assert.match(step(v, '1일 통상임금').why, /1주 소정근로시간이 32시간으로 통상 근로자\(주 40시간\)보다 짧은 단시간근로자라서/);
  assert.match(text('about.md'), /^updated: 2026-12-01$/m);
  const doc = text('docs/CALCULATORS.md');
  assert.doesNotMatch(doc, /정한 시간 전부가 소정근로시간이라 1일 통상임금이 더 적다/);
  assert.match(doc, /정확성 재검증 7/);
});

test('검산 기록 — 퇴직금 검산 방법이 말하는 경우(통상임금·주 6일·단시간·달 중간 퇴직·15시간 미만)가 /verification/ 에 있다', () => {
  const ver = read('_data/verification.json');
  const sev = ver.law.cases.filter((c) => c.calc === 'severance');
  const has = (f) => sev.some(f);
  assert.ok(has((c) => c.input.ordinaryMonthly != null && c.expect.amount != null && c.same), '통상임금');
  assert.ok(has((c) => c.input.daysPerWeek === 6 && c.same), '주 6일');
  assert.ok(has((c) => c.input.daysPerWeek != null && c.input.daysPerWeek < 5 && c.expect.amount != null && c.same), '단시간');
  assert.ok(has((c) => c.input.lastWorkDate.slice(8) !== '30' && c.input.lastWorkDate.slice(8) !== '31' && !c.input.lastWorkDate.endsWith('02-28') && c.expect.amount != null), '달 중간');
  assert.ok(has((c) => c.expect.eligible === false && c.input.dailyHours != null), '15시간 미만');
  assert.ok(sev.every((c) => c.same));
  // 퇴직금 0원 사례의 화면 글
  assert.ok(sev.some((c) => /퇴직금 \d/.test(c.expect_text) || /퇴직금 [\d,]+원/.test(c.expect_text)));
});

test('공개 변경 기록 — 배포된 적 없는 중간 상태가 아니라 배포된 값에서의 순 변화로 적는다', () => {
  const un = text('unemployment.md').split(/^---$/m)[1];
  assert.doesNotMatch(un, /91,866원 → 115,068원/);
  assert.doesNotMatch(un, /115,068원 → 92,054원/);
  assert.doesNotMatch(un, /12,258,000원 → 11,888,640원/);
  assert.match(un, /91,866원 → 92,054원/);
  const sev = text('severance.md').split(/^---$/m)[1];
  assert.doesNotMatch(sev, /10,353,804원\(누구나 하루 8시간으로 봄\) → 8,914,160원/);
  // 오늘 줄은 한 계산기에 하나로(같은 날 여러 줄을 쌓지 않는다) — 배포된 12-01 줄 다음에 이번 변경 한 줄
  const today = (s) => (s.match(/date: "2026-12-01"/g) || []).length;
  const deployedUn = 4, deployedSev = 4;
  assert.equal(today(un), deployedUn + 1);
  assert.equal(today(sev), deployedSev + 1);
});
