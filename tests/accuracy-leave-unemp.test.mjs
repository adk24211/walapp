// 정확성 재검증(2026-12-01) — 퇴직금·연차·실업급여에서 바로잡은 금액과 문구가 다시 틀리지 않게.
//
// 기대값은 엔진이 아니라 바깥에서 왔다(주석에 근거):
//  · 실업급여 기초일액 = 1일 평균임금과 1일 통상임금 중 큰 금액: 고용보험법 제45조 제1항·제2항(일용근로자 제외)
//    1일 통상임금 = 월 통상임금 ÷ 월 통상임금 산정 기준시간 × 1일 소정근로시간: 근로기준법 시행령 제6조 제2항 제4호
//    (주 40시간이면 209시간 — 최저임금 고시·고용노동부와 같은 값, 그 밖은 (1주 소정 + 주휴) × 365 ÷ 7 ÷ 12)
//    상한 113,500원 × 60% = 68,100원: 고용보험법 시행령 제68조, 법 제46조
//  · 평균임금 3개월 임금: 근로기준법 제2조 제1항 제6호('그 기간에 지급된 임금의 총액'). 기간이 달 중간에 걸치면 그 달 임금은
//    역일로 일할(월 임금 × 그 달에 든 날 ÷ 그 달 날수) — 감사 반대 검증의 계산과 같다(퇴직일 5/28 → 8,720,045원)
//  · 평균임금 기간 시작일: 고용노동부 빠른인터넷상담 답변(민법 제160조 제3항 역산, 그날이 없으면 그 달 말일)
//    https://www.moel.go.kr/minwon/fastcounsel/fastcounselView.do?inetDcssMngId=202405281024144750163
//    퇴직일 5.30 → 2.28~5.29(윤년 2.29~5.29), 5.31 → 2.28(윤년 2.29)~5.30, 7.31 → 4.30~7.30
//  · 퇴직금 = 3개월 임금 총액 ÷ 기간 일수 × 30 × 재직일수 ÷ 365, 끝에서 한 번만 원 미만 버림(근로자퇴직급여 보장법 제8조)
//  · 퇴직금 대상: 계속근로 1년 이상, 4주 평균 1주 소정근로시간 15시간 이상(같은 법 제4조 제1항)
//  · 단시간근로자 연차: 근로기준법 시행령 별표 2(통상근로자 일수 × 주 소정 ÷ 40 × 8시간, 1시간 미만은 1시간)
//  · 65세 이후 새로 고용된 사람은 실업급여 적용 제외: 고용보험법 제10조 제2항
// 독립 계산은 BigInt 와 날짜 하루씩 세기로 한다(엔진 함수를 부르지 않는다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';
import * as H from '../assets/js/calc/render.mjs';
import { buildChanges } from '../scripts/calc/changes.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const R = read('_data/rates.json');
const tables = { withholding_2026_03: read('_data/withholding_2026_03.json') };

// ── 독립 계산 도구 ──────────────────────────────────────────────────────
const DAY = 86_400_000;
const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((t(b) - t(a)) / DAY);
/** [start, end) 를 하루씩 세어 달별로 묶고, 다 든 달은 월 임금 그대로, 일부만 든 달은 월 임금 × 든 날 ÷ 그 달 날수(원 미만 버림) */
function prorate(start, endExclusive, monthly) {
  const byMonth = new Map();
  for (let d = t(start); d < t(endExclusive); d += DAY) {
    const k = iso(d).slice(0, 7);
    byMonth.set(k, (byMonth.get(k) || 0) + 1);
  }
  let total = 0n;
  for (const [k, n] of byMonth) {
    const monthDays = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();
    total += n === monthDays ? BigInt(monthly) : BigInt(monthly) * BigInt(n) / BigInt(monthDays);
  }
  return Number(total);
}
const sevAmount = (total3, serviceDays, periodDays) => Number(BigInt(total3) * 30n * BigInt(serviceDays) / (BigInt(periodDays) * 365n));

// ── 1. 실업급여: 기초일액 = max(1일 평균임금, 1일 통상임금) ────────────────────
test('실업급여 기본 예시 — 월 3,000,000원 전부 고정급이면 통상임금 114,832원이 기초일액, 상한 68,100원 × 180일', () => {
  const ordinary = Number(3_000_000n * 8n / 209n);              // 근로기준법 시행령 제6조: 월급 ÷ 209시간 × 8시간
  assert.equal(ordinary, 114_832);
  const raw = Number(BigInt(ordinary) * 60n / 100n);              // 고용보험법 제46조 60%
  assert.equal(raw, 68_899);
  const u = E.unemployment({ leaveDate: '2026-12-01', age: 35, insuredYears: 4, monthlyWage: 3_000_000, ordinaryMonthly: 3_000_000, dailyHours: 8 }, R);
  assert.equal(u.ordinaryDaily, ordinary);
  assert.equal(u.base, ordinary);
  assert.equal(u.baseFrom, 'ordinary');
  assert.equal(u.raw, raw);
  assert.equal(u.cap, 68_100);
  assert.equal(u.rule, 'cap');
  assert.equal(u.daily, 68_100);
  assert.equal(u.days, 180);
  assert.equal(u.total, 12_258_000);
  // 계산기 기본값(체크 상자 '월 임금이 모두 매달 고정으로 받는 돈이에요' 기본 체크)도 같은 답
  const v = V.buildView('unemployment', V.defaults('2026-12-01', R).unemployment, R, tables);
  assert.equal(v.net.amount, 12_258_000);
  const base = v.steps.find((s) => s.name === '기초일액');
  assert.equal(base.amount, '114,832원');
  assert.match(base.why, /통상임금이 더 커서 통상임금으로 계산했어요/);
  const ord = v.steps.find((s) => s.name === '1일 통상임금');
  assert.match(ord.calc, /월 통상임금 3,000,000원 × 8시간 ÷ 209시간 = 114,832\.535원 → 원 미만 버림/);
  // 장부에 두 값이 모두 보인다
  const rows = v.groups.flatMap((g) => g.rows).map((r) => r.label);
  for (const label of ['1일 평균임금', '1일 통상임금', '기초일액']) assert.ok(rows.includes(label), label);
});

test('실업급여 — 통상임금이 평균임금보다 적으면 평균임금으로, 둘 사이 금액은 60% 그대로', () => {
  // 월 2,900,000원 고정급: 111,004원 × 60% = 66,602원 — 하한 66,048원과 상한 68,100원 사이
  const u29 = E.unemployment({ leaveDate: '2026-11-30', age: 35, insuredYears: 4, monthlyWage: 2_900_000, ordinaryMonthly: 2_900_000 }, R);
  assert.equal(u29.ordinaryDaily, Number(2_900_000n * 8n / 209n));
  assert.equal(u29.rule, 'raw');
  assert.equal(u29.daily, 66_602);
  // 월 3,000,000원 중 통상임금 2,000,000원(나머지는 연장수당): 평균임금 98,901원이 더 크다 → 60% 59,340원 → 하한
  const mix = E.unemployment({ leaveDate: '2026-11-30', age: 35, insuredYears: 4, monthlyWage: 3_000_000, ordinaryMonthly: 2_000_000 }, R);
  assert.equal(mix.avgDaily, Math.floor(9_000_000 / 91));
  assert.equal(mix.ordinaryDaily, Number(2_000_000n * 8n / 209n));
  assert.equal(mix.baseFrom, 'average');
  assert.equal(mix.base, mix.avgDaily);
  assert.equal(mix.rule, 'floor');
  assert.equal(mix.daily, 66_048);
  const v = V.buildView('unemployment', { leaveDate: '2026-11-30', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: false, ordinaryMonthly: 2_000_000, dailyHours: 8 }, R, tables);
  assert.match(v.steps.find((s) => s.name === '기초일액').why, /평균임금이 더 커서 평균임금으로 계산했어요/);
  // 체크를 풀면 월 통상임금은 꼭 넣어야 한다
  assert.throws(() => V.buildView('unemployment', { leaveDate: '2026-11-30', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: false, ordinaryMonthly: null, dailyHours: 8 }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'ordinaryMonthly');
});

test('실업급여 1일 통상임금 — 주 5일로 보고 월 기준시간은 최저임금 계산기와 같은 값(하루 4시간이면 104.29시간)', () => {
  // 하루 4시간 × 주 5일 = 주 20시간, 주휴 4시간 → (20 + 4) × 365 ÷ 7 ÷ 12 시간. 1일 통상임금 = 월 × 4 ÷ 그 시간
  const M = 1_100_000n;
  const expected = Number(M * 4n * 84n / (24n * 365n));
  const u = E.unemployment({ leaveDate: '2026-11-30', age: 28, insuredYears: 2, monthlyWage: 1_100_000, ordinaryMonthly: 1_100_000, dailyHours: 4 }, R);
  assert.equal(u.ordinaryDaily, expected);
  const mw = E.minimumWageMonthly({ year: 2026, weeklyHours: 20 }, R);
  assert.equal(u.ordinaryHours.num * mw.hoursDen, mw.hoursNum * u.ordinaryHours.den);   // 두 계산기의 월 환산 시간이 같다
  assert.equal(u.ordinaryHours.hours, 104.29);
  // 하루 8시간을 넘게 넣으면: 상시 5명 이상은 연장근로가 섞인 것이라 그 칸에서 막는다(근로기준법 제50조, 정확성 재검증 7 — 예전에는
  // 8시간·209시간으로 잘라 114,832원). 5명 미만이면 정한 시간이 모두 소정근로시간: 5일 × 10시간, 주휴 10시간 →
  // 3,000,000 × 10 ÷ ((50 + 10) × 365 ÷ 84) = 3,000,000 × 14 ÷ 365
  const longIn = { leaveDate: '2026-11-30', age: 35, insuredYears: 4, monthlyWage: 3_000_000, ordinaryMonthly: 3_000_000, dailyHours: 10 };
  assert.throws(() => E.unemployment(longIn, R), (e) => e instanceof E.InputError && e.field === 'dailyHours');
  const long = E.unemployment({ ...longIn, under5: true }, R);
  assert.equal(long.ordinaryDaily, Number(3_000_000n * 14n / 365n));
  // 백분의 일 시간으로 0이 되는 값은 그 칸에서 막는다(기준시간 0으로 나누지 않게)
  assert.throws(() => E.unemployment({ leaveDate: '2026-11-30', age: 35, insuredYears: 4, monthlyWage: 3_000_000, ordinaryMonthly: 3_000_000, dailyHours: 0.004 }, R),
    (e) => e instanceof E.InputError && e.field === 'dailyHours');
});

test('실업급여 페이지 — 기초일액 규칙과 일용근로자 제외를 적는다', () => {
  const md = text('unemployment.md');
  assert.match(md, /구직급여일액 = 기초일액 × 60%/);
  assert.match(md, /1일 통상임금/);
  assert.match(md, /고용보험법 제45조/);
  assert.match(md, /일용근로자/);
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /name="allFixed"[^>]*checked/);
  assert.match(form, /월 임금이 모두 매달 고정으로 받는 돈이에요\(상여금·연차수당·연장수당 없음\)/);
  assert.match(form, /name="ordinaryMonthly"/);
  assert.match(form, /name="wages3m"/);
});

// ── 2. 평균임금 3개월 임금: 달 중간에 걸친 첫 달·마지막 달은 일할 ──────────────────
test('퇴직일이 1일이 아니면 첫 달·마지막 달을 날수로 일할한다(퇴직일 5/28 → 8,720,045원)', () => {
  const s = E.severance({ startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000 });
  assert.equal(s.periodStart, '2026-02-28');
  assert.equal(s.periodDays, 89);
  const expected = prorate('2026-02-28', '2026-05-28', 3_000_000);
  assert.equal(expected, 107_142 + 3_000_000 + 3_000_000 + 2_612_903);
  assert.equal(s.wages3m, expected);
  assert.equal(s.amount, sevAmount(expected, s.serviceDays, 89));
  // 계산 과정에 달별 구간이 보인다
  const v = V.buildView('severance', { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 }, R, tables);
  const w = v.steps.find((s2) => s2.name === '3개월 임금');
  assert.match(w.calc, /^2\.28 3,000,000원 × 1\/28일 = 107,142원 \+ /);
  assert.match(w.calc, /3월 3,000,000원/);
  assert.match(w.calc, /5\.1~5\.27 3,000,000원 × 27\/31일 = 2,612,903원/);
  assert.match(w.calc, /= 8,720,045원$/);
});

test('월말에 그만둬 퇴직일이 1일이면 3개월 임금은 그대로 월 임금 × 3', () => {
  for (const last of ['2026-11-30', '2026-02-28', '2025-12-31', '2028-02-29', '2026-06-30']) {
    const s = E.severance({ startDate: '2020-01-01', lastWorkDate: last, monthlyWage: 3_000_000 });
    assert.equal(s.wages3m, 9_000_000, last);
    const u = E.unemployment({ leaveDate: last, age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R);
    assert.equal(u.wages3m, 9_000_000, last);
  }
});

test('퇴직금과 실업급여는 같은 3개월·같은 일할로 평균임금을 구한다', () => {
  for (let d = t('2026-01-01'); d <= t('2027-12-31'); d += 7 * DAY) {
    const last = iso(d);
    const reason = iso(d + DAY);
    const s = E.severance({ startDate: '2015-01-01', lastWorkDate: last, monthlyWage: 3_456_789 });
    const u = E.unemployment({ leaveDate: last, age: 35, insuredYears: 4, monthlyWage: 3_456_789 }, R);
    assert.equal(s.periodStart, u.periodStart, last);
    assert.equal(s.periodDays, u.periodDays, last);
    const expected = prorate(s.periodStart, reason, 3_456_789);
    assert.equal(s.wages3m, expected, last);
    assert.equal(u.wages3m, expected, last);
    assert.equal(u.avgDaily, Math.floor(expected / u.periodDays), last);
  }
});

test('3개월 임금 총액을 직접 넣으면 그 금액을 그대로 쓴다(두 계산기 모두)', () => {
  const s = E.severance({ startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, wages3m: 8_800_000 });
  assert.equal(s.wages3m, 8_800_000);
  assert.equal(s.wagesSource, 'input');
  const u = E.unemployment({ leaveDate: '2026-05-27', age: 35, insuredYears: 4, monthlyWage: 3_000_000, wages3m: 8_800_000 }, R);
  assert.equal(u.wages3m, 8_800_000);
  assert.equal(u.avgDaily, Math.floor(8_800_000 / 89));
  const v = V.buildView('severance', { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, wages3m: 8_800_000, bonusAnnual: 0, leavePayAnnual: 0 }, R, tables);
  assert.match(v.steps.find((x) => x.name === '3개월 임금').calc, /직접 넣은 3개월 임금 총액 8,800,000원/);
  const form = text('_includes/calc/form-severance.html');
  assert.match(form, /name="wages3m"[^>]*data-optional/);
});

// ── 3. 퇴직금 ───────────────────────────────────────────────────────────
test('퇴직금 — 끝에서 한 번만 원 미만 버림, 1일 평균임금은 보여 주기용(소수 둘째 자리 버림)', () => {
  // 오래 일할수록 1일 평균임금을 먼저 버린 값과 차이가 커진다(감사 반대 검증: 근속 26년이면 8원)
  const cases = [
    { startDate: '2000-01-01', lastWorkDate: '2026-07-22', monthlyWage: 3_333_333 },
    { startDate: '2021-03-01', lastWorkDate: '2026-02-28', monthlyWage: 3_500_000, bonusAnnual: 4_000_000 },
    { startDate: '2010-05-17', lastWorkDate: '2026-12-14', monthlyWage: 4_123_457, bonusAnnual: 5_000_000, leavePayAnnual: 1_234_567 },
  ];
  for (const c of cases) {
    const s = E.severance(c);
    const serviceDays = daysBetween(c.startDate, iso(t(c.lastWorkDate) + DAY));
    assert.equal(s.serviceDays, serviceDays);
    const w3 = prorate(s.periodStart, iso(t(c.lastWorkDate) + DAY), c.monthlyWage);
    const total3 = w3 + Math.floor((c.bonusAnnual || 0) * 3 / 12) + Math.floor((c.leavePayAnnual || 0) * 3 / 12);
    assert.equal(s.total3, total3);
    assert.equal(s.amount, sevAmount(total3, serviceDays, s.periodDays), c.startDate);
    assert.equal(s.avgDailyCents, Number(BigInt(total3) * 100n / BigInt(s.periodDays)));
  }
  // 5년 예시(2026년 빌드): 11,500,000원 × 30 × 1,826일 ÷ (90일 × 365) = 19,177,168.9… → 19,177,168원
  const five = E.severance(cases[1]);
  assert.equal(five.serviceDays, 1826);
  assert.equal(five.periodDays, 90);
  assert.equal(five.amount, 19_177_168);
  // 화면의 평균임금 식 — 월 통상임금을 따로 적게 넣어(체크 해제) 평균임금으로 계산되는 경우(2,500,000 × 8 ÷ 209 = 95,693원 < 127,777원)
  const v = V.buildView('severance', { ...cases[1], leavePayAnnual: 0, allFixed: false, ordinaryMonthly: 2_500_000 }, R, tables);
  const avg = v.steps.find((s) => s.name === '1일 평균임금');
  assert.equal(avg.amount, '127,777.77원');
  assert.match(avg.why, /보여 주기만 하는 값/);
  const pay = v.steps.find((s) => s.name === '퇴직금');
  assert.match(pay.calc, /^11,500,000원 × 30일 × 1,826일 ÷ \(90일 × 365\) = 19,177,168\.\d+원 → 원 미만 버림$/);
  assert.match(pay.why, /끝수 처리 방식에 따라 몇 원 다를 수 있어요/);
  assert.match(text('severance.md'), /끝수 처리 방식에 따라 몇 원 다를 수 있어요/);
});

test('퇴직금 — 1년 미만이면 평균임금 줄을 숨기고 계산하지 않았다고 말한다', () => {
  const v = V.buildView('severance', { startDate: '2026-11-20', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 }, R, tables);
  assert.equal(v.net.amount, 0);
  const labels = v.groups.flatMap((g) => g.rows.map((r) => r.label));
  for (const l of ['3개월 임금', '1일 평균임금']) assert.ok(!labels.includes(l), l);
  assert.equal(v.groups.some((g) => g.name === '평균임금'), false);
  for (const n of ['평균임금 기간', '3개월 임금', '1일 평균임금']) assert.equal(v.steps.find((s) => s.name === n), undefined, n);
  assert.equal(v.fields.some(([k]) => k === '평균임금 기간'), false);
  const all = [H.slipHTML(v), H.stepsHTML(v), v.copy, v.summary].join('\n');
  assert.match(all, /1년 미만이라 평균임금은 계산하지 않았어요/);
  assert.doesNotMatch(all, /98,901|2026\.9\.1/);
  assert.doesNotMatch(v.copy, /1일 /);
});

test('퇴직금 — 4주 평균 주 15시간 이상인지 넣은 근무 시간으로 보고, 결과와 limits 에 적는다', () => {
  // 정확성 재검증 6(2026-12-01)부터 주 근무일수·하루 소정근로시간 칸이 있어 '15시간 이상이라고 보고' 가정 대신 넣은 시간으로 본다.
  // 주 40시간보다 짧으면 그 시간으로 대상이라고 봤다고 알린다(15시간 미만이면 0원 — tests/accuracy-r3.test.mjs)
  const base = { startDate: '2023-01-01', lastWorkDate: '2025-12-31', monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 };
  const v = V.buildView('severance', { ...base, daysPerWeek: 4, dailyHours: 5 }, R, tables);
  assert.match(v.notes.join(' '), /1주 소정근로시간이 20시간이라 퇴직금 대상이라고 봤어요\. 법은 4주 평균 1주 15시간 이상인지로 봐요/);
  assert.doesNotMatch(V.buildView('severance', base, R, tables).notes.join(' '), /15시간/);
  const md = text('severance.md');
  assert.match(md.split('---')[1], /limits:[\s\S]*15시간 미만/);
});

test('퇴직금 예시 날짜 — 3년·5년이 달력으로 꼭 차고, 윤년(2028) 빌드에도 2월이 낀 3개월이 92일보다 짧다', async () => {
  const { severanceExamples } = await import('../scripts/calc/examples.mjs');
  for (let year = 2026; year <= 2034; year++) {
    const ex = severanceExamples(year, R);
    const s3 = ex.three_years, s5 = ex.five_years;
    assert.equal(s3.years, 3, `${year} 3년`); assert.equal(s3.restDays, 0, `${year} 3년`);
    assert.equal(s5.years, 5, `${year} 5년`); assert.equal(s5.restDays, 0, `${year} 5년`);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    assert.equal(s5.lastWork, `${year}-02-${leap ? 29 : 28}`, `${year}`);
    assert.equal(s5.retire, `${year}-03-01`, `${year}`);
    assert.equal(s5.periodDays, leap ? 91 : 90, `${year}`);
    assert.ok(s5.periodDays < 92, `${year}`);
    assert.equal(ex.five_if92, sevAmount(s5.total3, s5.serviceDays, 92), `${year}`);
    assert.ok(s5.amount - ex.five_if92 > 0, `${year}: 92일이었다면과의 차이가 0원`);
    assert.equal(s3.wages3m, 9_000_000);   // 퇴직일이 1월 1일이라 일할 없음
    assert.equal(s5.wages3m, 10_500_000);
  }
  const y28 = severanceExamples(2028, R).five_years;
  assert.equal(y28.serviceDays, daysBetween('2023-03-01', '2028-03-01'));
  // 2026-12-01 정확성 재검증 5: 5년 예의 상여금을 성과급 8,000,000원으로(평균임금이 1일 통상임금보다 커서 평균임금 기준)
  assert.equal(y28.amount, sevAmount(10_500_000 + 2_000_000, y28.serviceDays, 91));
});

test('평균임금 기간 — 고용노동부 상담 답변의 말일 사례(퇴직일 5/30·5/31 평년·윤년, 7/31)', () => {
  // [마지막 근무일, 기간 시작, 기간 끝] — 퇴직일(산정 사유 발생일)은 마지막 근무일 다음 날
  const cases = [
    ['2026-05-29', '2026-02-28', '2026-05-29'],
    ['2028-05-29', '2028-02-29', '2028-05-29'],
    ['2026-05-30', '2026-02-28', '2026-05-30'],
    ['2028-05-30', '2028-02-29', '2028-05-30'],
    ['2026-07-30', '2026-04-30', '2026-07-30'],
  ];
  for (const [last, from, to] of cases) {
    const s = E.severance({ startDate: '2015-01-01', lastWorkDate: last, monthlyWage: 3_000_000 });
    assert.equal(s.periodStart, from, last);
    assert.equal(s.periodEnd, to, last);
    assert.equal(s.periodDays, daysBetween(from, to) + 1, last);
    const u = E.unemployment({ leaveDate: last, age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R);
    assert.equal(u.periodStart, from, last);
    assert.equal(u.periodEnd, to, last);
  }
});

// ── 4. 연차 ─────────────────────────────────────────────────────────────
test('연차 — 쓴 날은 25일에서 막지 않고 생긴 연차까지(주 6일 단시간근로자 30일)', () => {
  const base = { startDate: '2000-03-02', asOfDate: '2026-12-01', dailyHours: 6, daysPerWeek: 6, hourly: 12_000 };
  // 별표 2: 25일 × 36 ÷ 40 × 8 = 180시간 = 하루 6시간으로 30일
  assert.equal(25 * 36 * 8 / 40, 180);
  const a = E.annualLeave({ ...base, used: 27 });
  assert.equal(a.totalHours, 180);
  assert.equal(a.current, 30);
  assert.equal(a.unusedHours, 18);
  assert.equal(a.leavePay, 12_000 * 18);
  assert.equal(E.annualLeave({ ...base, used: 30 }).unused, 0);
  assert.throws(() => E.annualLeave({ ...base, used: 30.5 }), (e) => e.field === 'used' && /쓴 날\(30\.5일\)이 지금 생긴 연차\(30일\)보다 많아요/.test(e.message));
  assert.throws(() => E.annualLeave({ ...base, used: -1 }), (e) => e.field === 'used' && /0\.5일\(반차\) 단위/.test(e.message));
  assert.throws(() => E.annualLeave({ ...base, used: NaN }), (e) => e.field === 'used');
  const max = +text('_includes/calc/form-leave.html').match(/id="f-used"[^>]*data-max="(\d+)"/)[1];
  assert.ok(max >= 31, `스테퍼 상한 ${max}`);
});

test('연차 — 입사 첫해 단시간근로자는 누적해 한 번 올리고, 달마다 올리면 얼마인지 함께 알린다', () => {
  // 하루 8시간 × 주 3일(주 24시간): 한 달 개근마다 1일 = 24 ÷ 40 × 8 = 4.8시간. 달마다 올리면 5시간씩
  const inp = { startDate: '2026-01-15', asOfDate: '2026-06-20', used: 0, wageType: 'none', wage: 0, dailyHours: 8, daysPerWeek: 3 };
  const why = (o) => V.buildView('leave', { ...inp, ...o }, R, tables).steps.find((s) => s.name === '지금 연차').why;
  const five = E.annualLeave(inp);
  assert.equal(five.kind, 'monthly');
  assert.equal(five.months, 5);
  assert.equal(five.totalHours, Math.ceil(5 * 4.8));          // 24시간 — 계산은 그대로(누적해 한 번)
  assert.match(why({}), /달마다 1시간 단위로 올려 세면 25시간/);
  const ten = E.annualLeave({ ...inp, asOfDate: '2026-11-20' });
  assert.equal(ten.months, 10);
  assert.equal(ten.totalHours, 48);
  assert.match(why({ asOfDate: '2026-11-20' }), /달마다 1시간 단위로 올려 세면 50시간/);
  // 한 달 몫이 정수(하루 4시간 × 주 5일 → 4시간)면 두 방법이 같아 말하지 않는다
  assert.doesNotMatch(why({ dailyHours: 4, daysPerWeek: 5 }), /달마다/);
  // 1년이 지난 뒤(15일 이상)는 한 번에 생기므로 해당 없음
  assert.doesNotMatch(why({ startDate: '2025-03-02', asOfDate: '2026-11-20' }), /달마다/);
});

// ── 5. 실업급여 문구 ─────────────────────────────────────────────────────
test('실업급여 — 이직일은 고용관계가 끝나는 날(연차 소진 포함), 65세 이후 새로 고용·제외 기간·끝수 안내', () => {
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /이직일<small>회사와의 고용관계가 끝나는 날<\/small>/);
  assert.match(form, /연차를 다 쓰고 그만두면/);
  // 하루 소정근로시간: 시행규칙 제91조의2 — 일 단위면 그 시간, 주 단위 ÷ 48 × 8, 월 단위 ÷ 209 × 8
  assert.match(form, /÷ 48 × 8/);
  assert.match(form, /÷ 209 × 8/);
  assert.throws(() => E.unemployment({ leaveDate: '', age: 35, insuredYears: 4, monthlyWage: 3_000_000 }, R), /이직일을/);
  const md = text('unemployment.md');
  assert.match(md, /65세 이후에 새로 입사했다면/);
  assert.match(md, /고용보험법 제10조 제2항/);
  assert.match(md.split('---')[1], /육아휴직/);
  assert.match(md.split('---')[1], /연차수당/);
  assert.match(md, /고용센터 산정과 1원 정도 다를 수 있어요/);
  const inp = { leaveDate: '2026-11-30', age: 65, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 };
  assert.match(V.buildView('unemployment', inp, R, tables).notes.join(' '), /65세 이후에 새로 입사했다면 실업급여 대상이 아니에요/);
  assert.doesNotMatch(V.buildView('unemployment', { ...inp, age: 64 }, R, tables).notes.join(' '), /65세/);
  // 하루 시간이 소수면 하한은 올린 정수 시간으로(급여기초임금일액 산정규정 제3조 — accuracy-review.test.mjs 가 금액을 본다)
  const odd = V.buildView('unemployment', { ...inp, age: 40, dailyHours: 7.5 }, R, tables);
  assert.equal(E.unemployment({ ...inp, age: 40, dailyHours: 7.5 }, R).floor, 10_320 * 80 * 8 / 100);
  assert.match(odd.steps.find((s) => s.name === '하한액').why, /소수점 이하는 올려/);
  assert.match(V.buildView('unemployment', inp, R, tables).steps.find((s) => s.name === '기초일액의 60%').why, /고용센터 산정과 1원 정도 다를 수 있어요/);
});

// ── 6. 예시·/changes/ ───────────────────────────────────────────────────
test('실업급여 페이지 예시 — 달 끝 이직(3개월이 다 든 달)이라 표의 숫자를 손으로 다시 할 수 있다', async () => {
  const { unemploymentExamples } = await import('../scripts/calc/examples.mjs');
  const ex = unemploymentExamples(R, 2026, 12);
  assert.equal(ex.leave_day, '2026-12-31');
  assert.equal(ex.low.wages3m, 9_000_000);
  assert.equal(ex.low.monthlyWage, 3_000_000);
  assert.equal(ex.low.avgDaily, Math.floor(9_000_000 / 92));
  assert.equal(ex.low.ordinaryDaily, 114_832);
  assert.equal(ex.low.daily, 68_100);
  assert.equal(ex.low.total, 68_100 * 180);
  assert.equal(ex.mixed.ordinaryDaily, Number(2_400_000n * 8n / 209n));
  assert.equal(ex.mixed.rule, 'floor');
  assert.equal(ex.mixed.daily, 66_048);
  const feb = unemploymentExamples(R, 2028, 2);
  assert.equal(feb.leave_day, '2028-02-29');
});

test('/changes/ 실업급여 — 월 3,000,000원 고정급은 12.31 상한 68,100원, 1.1 하한 68,480원(180일 차이 68,400원)', () => {
  const C = buildChanges({ R, tables, today: '2026-12-01' });
  const low = C.unemployment.cases.find((c) => c.key === 'low');
  assert.equal(low.before.daily, 68_100);
  assert.equal(low.before.rule, 'cap');
  assert.equal(low.after.daily, 68_480);
  assert.equal(low.after.rule, 'floor-over-cap');
  assert.equal(low.diff_total, 380 * 180);
});
