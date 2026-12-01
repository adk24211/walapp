// 정확성 재검증 6(2026-12-01 저녁) — 정확성 재검증 5(33f3335e2)를 따로 다시 확인한 검토가 찾은 것과, 그 수정을 하며 찾은 것.
//
// 기대값은 엔진이 아니라 법령에서 왔다. 독립 계산은 BigInt 정수로 하고 엔진 함수로 기대값을 만들지 않는다.
//  · 1일 통상임금 = 시간급 × 1일 소정근로시간(근로기준법 시행령 제6조 제3항). 시간급 = 월 통상임금 ÷ 월 기준시간,
//    월 기준시간 = (1주 소정 + 주휴) × 365 ÷ 7 ÷ 12(제6조 제2항 제4호), 주 40시간은 고용노동부가 쓰는 209시간.
//  · 주 6일·주 40시간 근무자의 1일 소정근로시간은 40 ÷ 6 = 6.67시간이다(하루 8시간이 아니다).
//  · 1주 소정근로시간이 통상 근로자(주 40시간·5일)보다 짧은 단시간근로자의 1일 소정근로시간은 '4주 동안의 소정근로시간을
//    그 기간의 통상 근로자의 총 소정근로일 수로 나눈 시간'이다(근로기준법 시행령 별표 2 제2호 나목) — 주 4일 × 8시간(32시간)이면
//    128 ÷ 20 = 6.4시간. 일급 통상임금은 이 시간 × 시간급(같은 별표 제2호 가목). 고용노동부 상담 예: 주 20시간 → 80 ÷ 20 = 4시간.
//    그래서 단시간근로자의 1일 통상임금은 월 통상임금 × (W ÷ 5) ÷ ((W + W ÷ 5) × 365 ÷ 84) = 월 통상임금 × 14 ÷ 365 (주 15시간 이상).
//  · 퇴직금: 4주 평균 1주 소정근로시간 15시간 미만이면 퇴직급여 제도가 적용되지 않는다(근로자퇴직급여 보장법 제4조 제1항 단서).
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

// 퇴직금 기본 예시: 2023.12.1 입사, 2026.12.1 마지막 근무 → 재직 1,097일, 평균임금 기간 2026.9.2~12.1(91일)
// 3개월 임금 = 9월 29/30 + 10월 + 11월 + 12월 1/31(원 미만 버림)
const DEF = { startDate: '2023-12-01', lastWorkDate: '2026-12-01', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
const SERVICE = BigInt(days('2023-12-01', '2026-12-02'));
const W3 = 3_000_000n * 29n / 30n + 3_000_000n * 2n + 3_000_000n / 31n;
const PERIOD = 91n;
const avgAmount = (total3) => total3 * 30n * SERVICE / (PERIOD * 365n);

test('퇴직금 — 주 6일·주 40시간이면 1일 통상임금은 하루 6시간 40분으로(× 8 ÷ 209 가 아니다)', () => {
  assert.equal(SERVICE, 1_097n);
  assert.equal(W3, 8_996_774n);
  // 정확성 재검증 7: 6.67시간은 40 ÷ 6 을 반올림한 값이라 하루 40/6시간, 주휴도 하루치(고용노동부 상담: 월~토 6시간 40분이면
  // 주휴 6시간 40분) → 1일 통상임금 = 3,000,000 × (40/6) ÷ ((40 + 40/6) × 365 ÷ 84) = 3,000,000 × 12 ÷ 365 = 98,630.13원
  // (재검증 6 은 6.67 ÷ 209 = 95,741.62원 — 주휴 8시간과 하루 6.67시간을 섞은, 어느 해석보다 낮은 값이었다)
  const ordCents = 3_000_000n * 12n * 100n / 365n;
  assert.equal(cents(ordCents), '98,630.13원');
  // 1일 평균임금 98,865.64원이 더 크다
  assert.ok(3_000_000n * 12n * PERIOD < 365n * W3);
  const want = Number(avgAmount(W3));
  assert.equal(want, 8_914_160);
  for (const h of [6.67, 40 / 6]) {
    const v = V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: h }, R, tables);
    assert.equal(v.net.amount, want, String(h));                 // 예전(주 40시간 = 하루 8시간으로 봄) 10,353,804원
    assert.equal(v.steps.find((s) => s.name === '1일 통상임금').amount, '98,630.13원');
    assert.equal(v.steps.find((s) => s.name === '퇴직금 계산에 쓰는 하루 임금').amount, '1일 평균임금');
    assert.equal(Object.fromEntries(v.fields)['근무'], `주 6일, 하루 ${+h.toFixed(6)}시간`);
  }
});

test('퇴직금·실업급여 — 주 40시간보다 짧은 단시간근로자의 하루 시간은 1주 소정 ÷ 5(근로기준법 시행령 별표 2)', () => {
  // 주 4일 × 8시간 = 32시간: 1일 소정 = 32 × 4 ÷ 20 = 6.4시간, 월 기준시간 (32 + 6.4) × 365 ÷ 84
  // 1일 통상임금 = 월 × 6.4 × 84 ÷ (38.4 × 365) = 월 × 64 × 84 ÷ (384 × 365) — 100배는 소수 둘째 자리까지
  const ord = (m, k = 1n) => m * 64n * 84n * k / (384n * 365n);
  assert.equal(ord(3_000_000n), 3_000_000n * 14n / 365n);       // 단시간근로자는 월 × 14 ÷ 365
  assert.equal(cents(ord(3_000_000n, 100n)), '115,068.49원');
  // 퇴직금: 115,068.49원 > 98,865.64원 → 통상임금 기준 = 월 × 64 × 84 × 30 × 재직일수 ÷ (384 × 365 × 365)
  const sevWant = Number(3_000_000n * 64n * 84n * 30n * SERVICE / (384n * 365n * 365n));
  const wrong = Number(3_000_000n * 80n * 84n * 30n * SERVICE / (384n * 365n * 365n));   // 하루 8시간을 곱하면(정확성 재검증 5의 실업급여 방식) 25% 많다
  assert.ok(wrong > sevWant * 1.2);
  const s = V.buildView('severance', { ...DEF, daysPerWeek: 4, dailyHours: 8 }, R, tables);
  assert.equal(s.net.amount, sevWant);
  const st = s.steps.find((x) => x.name === '1일 통상임금');
  assert.equal(st.amount, '115,068.49원');
  assert.ok(st.calc.includes('× 6.4시간 ÷ ((32 + 6.4)시간 × 365 ÷ 7 ÷ 12)'), st.calc);
  assert.match(st.why, /별표 2/);
  // 주 3일 × 7시간(21시간)이어도 같은 월 × 14 ÷ 365
  const s3 = V.buildView('severance', { ...DEF, daysPerWeek: 3, dailyHours: 7 }, R, tables);
  assert.equal(s3.steps.find((x) => x.name === '1일 통상임금').amount, cents(3_000_000n * 1400n / 365n));
  // 실업급여 주 4일 × 8시간, 월 2,400,000원, 2026.12.31 이직(35세·가입 4년): 1일 통상임금 92,054원 → 60% 55,232원 < 하한 66,048원
  const inp = { leaveDate: '2026-12-31', age: 35, disabled: false, insuredYears: 4, monthlyWage: 2_400_000, allFixed: true, ordinaryMonthly: null, wages3m: null, dailyHours: 8, daysPerWeek: 4 };
  const uOrd = Number(ord(2_400_000n));
  assert.equal(uOrd, 92_054);
  const u = E.unemployment({ ...inp, ordinaryMonthly: 2_400_000 }, R);
  assert.equal(u.ordinaryDaily, uOrd);                           // 정확성 재검증 5 에서는 115,068원
  assert.equal(u.daily, 10_320 * 8 * 8 / 10);                     // 하한 66,048원(하한의 하루 시간은 계약서의 8시간 그대로)
  const v = V.buildView('unemployment', inp, R, tables);
  assert.equal(v.net.amount, 66_048 * 180);                       // 11,888,640원(정확성 재검증 5 에서는 12,258,000원)
  const ust = v.steps.find((x) => x.name === '1일 통상임금');
  assert.ok(ust.calc.includes('× 6.4시간 ÷ ((32 + 6.4)시간 × 365 ÷ 7 ÷ 12)'), ust.calc);
  assert.match(ust.why, /별표 2/);
  // 주 5일 × 4시간(페이지 예시 줄): 1,100,000 × 14 ÷ 365 = 42,191원 — 예전과 같다
  assert.equal(E.unemployment({ ...inp, monthlyWage: 1_100_000, ordinaryMonthly: 1_100_000, daysPerWeek: 5, dailyHours: 4 }, R).ordinaryDaily, Number(1_100_000n * 14n / 365n));
  // 주 4일 × 4시간이어도 같다(단시간근로자는 하루 시간이 1주 소정 ÷ 5)
  assert.equal(E.unemployment({ ...inp, monthlyWage: 1_100_000, ordinaryMonthly: 1_100_000, daysPerWeek: 4, dailyHours: 4 }, R).ordinaryDaily, Number(1_100_000n * 14n / 365n));
  // 주 40시간(5일 × 8시간)은 그대로 209시간: 3,000,000 × 8 ÷ 209
  assert.equal(E.unemployment({ ...inp, ordinaryMonthly: 3_000_000, daysPerWeek: 5 }, R).ordinaryDaily, Number(3_000_000n * 8n / 209n));
});

test('퇴직금 — 1주 소정근로시간이 15시간 미만이면 퇴직금이 없다(근로자퇴직급여 보장법 제4조 제1항 단서)', () => {
  const v = V.buildView('severance', { ...DEF, daysPerWeek: 2, dailyHours: 7 }, R, tables);
  assert.equal(v.net.amount, 0);
  assert.equal(v.net.label, '퇴직금 없음');
  const st = v.steps.find((s) => s.name === '퇴직금');
  assert.match(st.why, /15시간 미만/);
  assert.match(st.why, /제4조 제1항/);
  assert.doesNotMatch(v.summary, /1년 미만/);
  assert.match(v.copy, /15시간 미만/);
  // 꼭 15시간(3일 × 5시간)이면 받는다: 월 1,000,000원 → 단시간근로자 1일 통상임금 1,000,000 × 14 ÷ 365 > 1일 평균임금
  const w3 = 1_000_000n * 29n / 30n + 2_000_000n + 1_000_000n / 31n;
  assert.ok(1_000_000n * 14n * PERIOD > w3 * 365n);
  const ok = V.buildView('severance', { ...DEF, monthlyWage: 1_000_000, daysPerWeek: 3, dailyHours: 5 }, R, tables);
  assert.equal(ok.net.amount, Number(1_000_000n * 14n * 30n * SERVICE / (365n * 365n)));
  // 기본(주 5일·하루 8시간)은 그대로 통상임금 기준 10,353,804원
  const d = V.buildView('severance', DEF, R, tables);
  assert.equal(d.net.amount, Number(3_000_000n * 8n * 30n * SERVICE / (209n * 365n)));
  assert.equal(Object.fromEntries(d.fields)['근무'], '주 5일, 하루 8시간');
  assert.throws(() => V.buildView('severance', { ...DEF, daysPerWeek: 7 }, R, tables), (e) => e instanceof E.InputError && e.field === 'daysPerWeek');
  assert.throws(() => V.buildView('severance', { ...DEF, dailyHours: 0 }, R, tables), (e) => e instanceof E.InputError && e.field === 'dailyHours');
  // 입력칸
  const form = text('_includes/calc/form-severance.html');
  assert.match(form, /name="daysPerWeek"/);
  assert.match(form, /name="dailyHours"/);
  assert.doesNotMatch(form, /주 40시간이면 월 통상임금 × 8 ÷ 209/);
  assert.equal(V.defaults('2026-12-01', R).severance.daysPerWeek, 5);
  assert.equal(V.defaults('2026-12-01', R).severance.dailyHours, 8);
});

test('실업급여 — 1주 40시간을 넘게 넣으면 상시 5명 이상은 그 칸에서 막고, 5명 미만이면 한도가 없다고 적는다', () => {
  // 정확성 재검증 7: 재검증 6 은 40시간까지로 잘라 계산하고 까닭만 적었다(연장수당이 든 월 임금을 209시간으로 나눠 1일 통상임금이 부풀었다)
  const inp = { leaveDate: '2026-11-30', age: 40, disabled: false, insuredYears: 4, monthlyWage: 2_400_000, allFixed: true,
    ordinaryMonthly: null, wages3m: null, daysPerWeek: 6, dailyHours: 7 };
  assert.throws(() => V.buildView('unemployment', inp, R, tables), (e) => e instanceof E.InputError && e.field === 'dailyHours' && /1주 42시간/.test(e.message) && /5명 미만/.test(e.message));
  const st = V.buildView('unemployment', { ...inp, under5: true }, R, tables).steps.find((s) => s.name === '1일 통상임금');
  assert.match(st.why, /1주 소정근로시간이 42시간/);
  assert.match(st.why, /5명 미만/);
  assert.match(text('unemployment.md').split(/^---$/m)[1], /5명 미만/);
});

test('3개월 임금 총액이 ‘월 임금’ 으로 센 금액보다 10% 넘게 적은데 체크 그대로면 계산하지 않고 월 임금 칸에서 까닭을 말한다', () => {
  // 퇴직금: 2020.1.1~2026.11.30, 기간 9.1~11.30(다 든 달 셋) → 월 3,000,000원으로 센 3개월 9,000,000원, 넣은 총액 6,000,000원
  const inp = { startDate: '2020-01-01', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, wages3m: 6_000_000, bonusAnnual: 0, leavePayAnnual: 0 };
  const isMismatch = (e) => e instanceof E.InputError && e.field === 'monthlyWage' && !e.empty && /10% 넘게 적어요/.test(e.message) && /체크를 풀고/.test(e.message);
  assert.throws(() => V.buildView('severance', inp, R, tables), isMismatch);   // 예전: 통상임금(월 임금 칸) 기준 23,841,122원
  // 체크를 풀고 월 통상임금을 넣으면 계산한다(결근·무급휴가로 덜 받은 경우)
  const free = V.buildView('severance', { ...inp, allFixed: false, ordinaryMonthly: 3_000_000 }, R, tables);
  assert.ok(free.net.amount > 0);
  // 꼭 10%(8,100,000원)면 막지 않는다. 10% 넘게 많으면 막지 않고 알린다(통상임금이 부풀지 않는다)
  assert.doesNotThrow(() => V.buildView('severance', { ...inp, wages3m: 8_100_000 }, R, tables));
  const more = V.buildView('severance', { ...inp, wages3m: 12_000_000 }, R, tables).notes.join(' ');
  assert.match(more, /많이 달라요/);
  // 실업급여도 같은 규칙(같은 체크 상자)
  const un = { leaveDate: '2026-11-30', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: 6_000_000, dailyHours: 8 };
  assert.throws(() => V.buildView('unemployment', un, R, tables), isMismatch);
  assert.match(V.buildView('unemployment', { ...un, wages3m: 12_000_000 }, R, tables).notes.join(' '), /많이 달라요/);
  // 3개월 임금 총액 칸 이름이 '월 임금은 안 쓴다' 고 읽히지 않게
  for (const f of ['_includes/calc/form-severance.html', '_includes/calc/form-unemployment.html']) {
    assert.doesNotMatch(text(f), /비우면 월 임금으로 계산<\/small>/, f);
    assert.match(text(f), /3개월 임금 총액<small>1일 평균임금에만 써요<\/small>/, f);
  }
});

test('퇴직금 복사 글 — 통상임금으로 계산했으면 근거를 적고, 한 줄에 괄호를 겹치지 않는다', () => {
  const v = V.buildView('severance', DEF, R, tables);
  assert.match(v.copy, /근로기준법 제2조 제2항/);
  assert.match(v.copy, /근로기준정책과-579/);
  assert.match(v.copy, /법령해석 26-0209/);
  assert.match(v.copy, /주 5일 하루 8시간/);
  for (const line of v.copy.split('\n')) assert.doesNotMatch(line, /\(.*\(/, line);
  // 평균임금 기준이면 근거 줄이 없다
  assert.doesNotMatch(V.buildView('severance', { ...DEF, daysPerWeek: 6, dailyHours: 6.67 }, R, tables).copy, /26-0209/);
});

test('최저임금 — 주 40.01시간의 5명 미만 문장은 하루 8.002시간으로(8시간으로 반올림해 스스로 어긋나지 않게)', () => {
  const v = V.buildView('minimum', { year: 2026, weeklyHours: 40.01, monthlyPay: 2_400_000 }, R, tables);
  const note = v.notes.find((n) => /5명 미만/.test(n));
  assert.match(note, /주 5일 × 8\.002시간이면 주휴 8\.002시간/);
  assert.doesNotMatch(note, /주 5일 × 8시간이면/);
  assert.match(v.copy, /주 5일 × 8\.002시간이면/);
  // 주 45시간은 그대로 9시간
  assert.match(V.buildView('minimum', { year: 2026, weeklyHours: 45, monthlyPay: 2_400_000 }, R, tables).notes.join(' '), /주 5일 × 9시간이면 주휴 9시간/);
});

test('페이지 글 — 퇴직금 카드·검산 방법·첫 문장이 통상임금 비교를 말하고, 소개 페이지는 같은 금액 수를 856개로', () => {
  const yml = text('_data/calculators.yml');
  const sev = yml.split('- key: severance')[1].split('- key:')[0];
  assert.match(sev, /desc: .*통상임금/);
  assert.match(sev, /check: .*근로기준법 제2조 제2항/);
  assert.doesNotMatch(sev, /desc: 마지막 3개월 평균임금 × 30일/);
  const md = text('severance.md');
  assert.doesNotMatch(md, /lede: 퇴직금은 '마지막 3개월'로 정해져요/);
  assert.match(md.match(/^lede: .*$/m)[0], /통상임금/);
  const about = text('about.md');
  assert.match(about, /vins\.compared \| comma \}\}개 가운데 \{\{ vins\.matched \| comma \}\}개와 1원 단위까지 같아야/);
  assert.doesNotMatch(about, /vins\.compared \| comma \}\}개와 1원 단위까지 같아야/);
  // 실업급여 예시 표의 단시간 줄은 주 근무일수까지 적는다
  assert.match(text('unemployment.md'), /when "part" %\}28세 · 가입 2년 · 주 5일 · 하루 4시간/);
});
