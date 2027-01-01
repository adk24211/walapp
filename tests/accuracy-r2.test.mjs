// 정확성 재검증 5(2026-12-01 오후) — 세 갈래 검토(법령·숫자·화면)가 정확성 재검증 4 뒤에 찾은 것.
//
// 기대값은 엔진이 아니라 바깥에서 왔다(주석에 근거). 독립 계산은 BigInt 정수로 하고, 엔진 함수(severance 등)를 불러
// 기대값을 만들지 않는다 — 날짜 사이 날수와 3개월 일할도 여기서 따로 센다.
//  · 퇴직금: 근로기준법 제2조 제2항 '평균임금이 통상임금보다 적으면 통상임금액을 평균임금으로 한다'. 고용노동부 행정해석
//    (근로기준정책과-579, 2023.2.22)과 법제처 법령해석 26-0209(2026.5.26 회신, '평균임금이 통상임금보다 적은 경우 퇴직금
//    산정 방법') 모두 이때 통상임금으로 퇴직금을 계산한다고 봤고, 고용노동부 퇴직금 계산기도 1일 통상임금이 더 크면 그것으로
//    계산한다. 1일 통상임금 = 월 통상임금 × 8 ÷ 209(주 40시간, 근로기준법 시행령 제6조 제2항 제4호).
//    퇴직금 = 1일 (평균·통상)임금 × 30 × 재직일수 ÷ 365(근로자퇴직급여 보장법 제8조), 끝에서 한 번 원 미만 버림.
//  · 구직급여 하한의 1일 소정근로시간: 급여기초임금일액 산정규정 제3조 '소숫점 이하로 산정된 때에는 올림하여 정수로'.
//    7.0048시간처럼 둘째 자리 아래에 소수가 있어도 정수로 올린다.
//  · 1일 통상임금의 월 기준시간 = (1주 소정 + 주휴) × 365 ÷ 7 ÷ 12(근로기준법 시행령 제6조 제2항 제4호),
//    주휴 = 1주 소정 ÷ 40 × 8(시행령 제30조, 주 15시간 이상). 주 4일 × 8시간이면 (32 + 6.4) × 365 ÷ 84.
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
const DAY = 86_400_000;
const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const days = (a, b) => Math.round((t(b) - t(a)) / DAY);
const fmt = (n) => `${Number(n).toLocaleString('en-US')}원`;

// 퇴직금 기대값(BigInt): 평균임금 기준·통상임금 기준(주 40시간 209시간)
const avgAmount = (total3, service, period) => BigInt(total3) * 30n * BigInt(service) / (BigInt(period) * 365n);
const ordAmount = (monthly, service) => BigInt(monthly) * 8n * 30n * BigInt(service) / (209n * 365n);

// 기본 예시: 2023.12.1 입사, 2026.12.1 마지막 근무 → 퇴직일 2026.12.2, 재직 1,097일(2024년 2월 29일 포함)
// 평균임금 기간 2026.9.2~12.1(91일): 9월 29/30 + 10월 + 11월 + 12월 1/31
const DEF = { startDate: '2023-12-01', lastWorkDate: '2026-12-01', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
const DEF_SERVICE = days('2023-12-01', '2026-12-02');
const DEF_W3 = 3_000_000 * 29 / 30 + 3_000_000 + 3_000_000 + Math.floor(3_000_000 / 31);

test('퇴직금 — 1일 통상임금이 더 크면 통상임금으로 계산한다(근로기준법 제2조 제2항, 고용노동부·법제처 해석)', () => {
  assert.equal(DEF_SERVICE, 1_097);
  assert.equal(DEF_W3, 8_996_774);
  const ord = Number(ordAmount(3_000_000, 1_097));
  const avg = Number(avgAmount(DEF_W3, 1_097, 91));
  assert.equal(ord, 10_353_804);
  assert.equal(avg, 8_914_160);
  // 기본(‘월 임금이 모두 매달 고정으로 받는 돈이에요’ 체크): 월 통상임금 = 월 임금
  const v = V.buildView('severance', DEF, R, tables);
  assert.equal(v.net.amount, ord);                       // 예전 8,914,160원 → 10,353,804원
  assert.match(v.summary, /10,353,804원/);
  const stOrd = v.steps.find((s) => s.name === '1일 통상임금');
  assert.match(stOrd.calc, /^월 통상임금 3,000,000원 × 8시간 ÷ 209시간 = 114,832\.535원 → 소수 둘째 자리까지\(버림\)$/);
  assert.match(stOrd.why, /주 5일, 하루 8시간 근무라 1주 소정근로시간이 40시간이에요/);
  const stBase = v.steps.find((s) => s.name === '퇴직금 계산에 쓰는 하루 임금');
  assert.match(stBase.calc, /1일 평균임금 98,865\.64원과 1일 통상임금 114,832\.53원 중 큰 금액/);
  assert.match(stBase.why, /근로기준법 제2조 제2항/);
  const pay = v.steps.find((s) => s.name === '퇴직금');
  assert.match(pay.calc, /^3,000,000원 × 8 ÷ 209 × 30일 × 1,097일 ÷ 365 = 10,353,804\.\d+원 → 원 미만 버림$/);
  // 평균임금 기준 금액과 반대 판결도 함께 알린다
  const notes = v.notes.join(' ');
  assert.ok(notes.includes(fmt(avg)), notes);
  assert.match(notes, /근로기준정책과-579/);
  assert.match(notes, /법령해석 26-0209/);
  assert.match(notes, /대구지방법원 2024나318050/);
  assert.doesNotMatch(notes, /엇갈려|아직 정리되지 않았/);
  assert.match(v.copy, /퇴직금\(세전\) 10,353,804원/);
  assert.ok(v.copy.includes(`평균임금 기준이면 ${fmt(avg)}`), v.copy);
  assert.doesNotMatch(v.copy, /엇갈려|\(.*\(/);
  // 계산표: 하루 임금 두 줄과 큰 쪽
  const rows = v.groups.flatMap((g) => g.rows);
  assert.equal(rows.find((r) => r.label === '퇴직금(세전)').amount, ord);
  assert.ok(rows.some((r) => r.label === '1일 통상임금'));
});

test('퇴직금 — 평균임금이 더 크면 평균임금 그대로, 통상임금은 비교만 보인다', () => {
  // 월 통상임금을 따로 2,400,000원으로 넣으면(체크를 풀고) 1일 통상임금 91,866.02원 < 1일 평균임금 98,865.64원
  const v = V.buildView('severance', { ...DEF, allFixed: false, ordinaryMonthly: 2_400_000 }, R, tables);
  assert.equal(v.net.amount, Number(avgAmount(DEF_W3, 1_097, 91)));
  assert.match(v.steps.find((s) => s.name === '퇴직금 계산에 쓰는 하루 임금').why, /평균임금이 더 커서/);
  assert.doesNotMatch(v.notes.join(' '), /2024나318050/);
  // 연간 상여금이 성과급이라 평균임금만 올리면: (8,996,774 + 1,500,000) ÷ 91 = 115,349.16원 > 114,832.53원
  const b = V.buildView('severance', { ...DEF, bonusAnnual: 6_000_000 }, R, tables);
  assert.equal(b.net.amount, Number(avgAmount(DEF_W3 + 1_500_000, 1_097, 91)));   // 10,400,386원
  assert.equal(b.net.amount, 10_400_386);
});

test('퇴직금 — 상여금을 넣고 체크 그대로면 정기상여금은 통상임금에 들어간다고 알리고, 월 통상임금에 넣으면 비교에 쓴다', () => {
  // 대법원 2024.12.19 선고 2020다247190(재직 조건)·2023다302838(근무일수 조건) 전원합의체: 정기상여금은 조건이 붙어도 통상임금
  const b = V.buildView('severance', { ...DEF, bonusAnnual: 6_000_000 }, R, tables);
  const notes = b.notes.join(' ');
  assert.match(notes, /정기상여금/);
  assert.match(notes, /체크를 풀고/);
  // 상여금이 정기상여금이면 월 통상임금 = 3,000,000 + 6,000,000 ÷ 12 = 3,500,000원 → 1일 133,971.29원
  const o = V.buildView('severance', { ...DEF, bonusAnnual: 6_000_000, allFixed: false, ordinaryMonthly: 3_500_000 }, R, tables);
  assert.equal(o.net.amount, Number(ordAmount(3_500_000, 1_097)));
  assert.equal(o.net.amount, 12_079_438);
  assert.doesNotMatch(o.notes.join(' '), /체크를 풀고/);
  // 상여금이 없으면 정기상여금 안내도 없다
  assert.doesNotMatch(V.buildView('severance', DEF, R, tables).notes.join(' '), /정기상여금/);
});

test('퇴직금 — 3개월 임금 총액을 넣으면 통상임금 출처를 밝히고, 월 임금과 크게 다르면 경고한다', () => {
  // 2019.4.15 입사·2026.11.30 마지막 근무: 퇴직일 2026.12.1, 기간 9.1~11.30(91일, 다 든 달 셋)
  const inp = { startDate: '2020-01-01', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, wages3m: 6_000_000, bonusAnnual: 0, leavePayAnnual: 0 };
  const service = days('2020-01-01', '2026-12-01');
  // 넣은 총액이 월 임금으로 센 9,000,000원보다 10% 넘게 적으면 계산하지 않는다(정확성 재검증 6 — tests/accuracy-r3.test.mjs).
  // 예전에는 월 임금 칸(기본값)으로 통상임금을 잡아 23,841,122원을 냈다
  assert.throws(() => V.buildView('severance', inp, R, tables), (e) => e instanceof E.InputError && e.field === 'monthlyWage');
  // 10% 넘게 많으면 계산하고 알린다: 12,000,000 ÷ 91 = 131,868.13원 > 1일 통상임금 114,832.53원 → 평균임금 기준
  const v = V.buildView('severance', { ...inp, wages3m: 12_000_000 }, R, tables);
  assert.equal(v.net.amount, Number(avgAmount(12_000_000, service, 91)));
  const notes = v.notes.join(' ');
  assert.match(notes, /‘월 임금’ 칸의 3,000,000원을 월 통상임금으로 보고/);
  assert.match(notes, /9,000,000원/);   // 월 임금으로 센 3개월 임금
  assert.match(notes, /많이 달라요/);
  // 월 임금이 3개월 총액과 맞으면 경고는 없다
  const ok = V.buildView('severance', { ...inp, monthlyWage: 2_000_000 }, R, tables).notes.join(' ');
  assert.match(ok, /‘월 임금’ 칸의 2,000,000원을 월 통상임금으로 보고/);
  assert.doesNotMatch(ok, /많이 달라요/);
  // 체크를 풀면 월 임금 칸은 비워도 된다(평균임금은 총액, 통상임금은 월 통상임금)
  const free = V.buildView('severance', { ...inp, monthlyWage: null, allFixed: false, ordinaryMonthly: 2_000_000 }, R, tables);
  assert.equal(free.net.amount, Number(ordAmount(2_000_000, service)));
  // 체크 그대로 월 임금을 비우면 그 칸에서 까닭을 말한다(일반 문구로 덮지 않게 empty 를 달지 않는다)
  assert.throws(() => V.buildView('severance', { ...inp, monthlyWage: null }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'monthlyWage' && /월 통상임금/.test(e.message) && !e.empty);
  assert.throws(() => V.buildView('severance', { ...inp, allFixed: false, ordinaryMonthly: null }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'ordinaryMonthly' && !e.empty);
  // 3개월 총액이 없으면 월 임금은 꼭 넣는다
  assert.throws(() => V.buildView('severance', { ...inp, wages3m: null, monthlyWage: null, allFixed: false, ordinaryMonthly: 2_000_000 }, R, tables),
    (e) => e instanceof E.InputError && e.field === 'monthlyWage');
  // 넣은 값 줄에 월 임금·3개월 총액·월 통상임금이 보인다
  const f = Object.fromEntries(v.fields);
  assert.equal(f['월 임금'], '3,000,000원');
  assert.equal(f['3개월 임금 총액'], '12,000,000원');
  assert.equal(f['월 통상임금'], '월 임금과 같음(3,000,000원)');
});

test('퇴직금 — 1년 미만은 그대로 0원, 페이지 예시와 홈 카드는 계산기 기본(체크)과 같은 금액', async () => {
  const short = V.buildView('severance', { ...DEF, startDate: '2026-11-20', lastWorkDate: '2026-11-30' }, R, tables);
  assert.equal(short.net.amount, 0);
  assert.equal(short.steps.find((s) => s.name === '1일 통상임금'), undefined);
  const { severanceExamples } = await import('../scripts/calc/examples.mjs');
  const ex = severanceExamples(2026, R);
  // 3년(2023.1.1~2025.12.31, 1,096일), 월 3,000,000원 모두 고정급 → 통상임금 기준
  assert.equal(ex.three_years.serviceDays, days('2023-01-01', '2026-01-01'));
  assert.equal(ex.three_years.amount, Number(ordAmount(3_000_000, ex.three_years.serviceDays)));
  assert.equal(ex.three_years.amountAverage, Number(avgAmount(9_000_000, ex.three_years.serviceDays, 92)));
  // 5년 예(성과급이 커서 평균임금이 더 큰 사람): 3개월 임금이 기간 날수에 따라 달라지는 예로 남는다
  const five = ex.five_years;
  assert.equal(five.baseFrom, 'average');
  assert.equal(five.amount, Number(avgAmount(five.total3, five.serviceDays, five.periodDays)));
  assert.ok(five.amount > ex.five_if92);
  const v = V.buildView('severance', { startDate: '2023-01-01', lastWorkDate: '2025-12-31', monthlyWage: 3_000_000, bonusAnnual: 0, leavePayAnnual: 0 }, R, tables);
  assert.equal(v.net.amount, ex.three_years.amount);
});

test('퇴직금 페이지·안내 — 법제처 해석을 적고 ‘아직 정리되지 않았어요’·‘15~17%’ 를 쓰지 않는다', () => {
  // '1일 통상임금이 더 많으면' 절은 2026-12-24 해설 글로 옮겼다(계산기에는 요약과 링크) — 둘을 함께 본다
  const md = text('severance.md') + text('guide/severance-ordinary-wage.md');
  assert.match(text('severance.md'), /\/guide\/severance-ordinary-wage\//);
  assert.match(md, /법령해석 26-0209/);
  assert.match(md, /근로기준정책과-579/);
  assert.match(md, /2024나318050/);
  assert.doesNotMatch(md, /아직 정리되지 않았어요|15~17%|견해가 갈려/);
  // 89~92일이면 8 × 기간 ÷ (209 × 3) − 1 은 13.6%~17.4%
  assert.ok((8 * 89 / 627 - 1) < 0.14 && (8 * 92 / 627 - 1) > 0.17);
  assert.match(md, /약 14~17%/);
  assert.match(text('assets/js/calc/engine.mjs'), /약 14~17%/);
  const form = text('_includes/calc/form-severance.html');
  assert.match(form, /name="allFixed"[^>]*checked/);
  assert.match(form, /월 임금이 모두 매달 고정으로 받는 돈이에요/);
  assert.match(form, /name="ordinaryMonthly"[^>]*data-optional/);
  assert.match(form, /name="monthlyWage"[^>]*data-optional/);
  assert.match(form, /aria-controls="row-ordinary"/);
  assert.match(form, /마지막 근무일이 말일이 아니면/);
  assert.doesNotMatch(form, /퇴직일이 1일이 아니면/);
  assert.doesNotMatch(md.replace(/^changelog:[\s\S]*?^basis_text:/m, ''), /퇴직일이 1일이 아니면/);   // 지난 변경 이력은 그때 말 그대로
});

// ── 실업급여 ───────────────────────────────────────────────────────────
const UN = { leaveDate: '2026-11-30', age: 40, disabled: false, insuredYears: 4, monthlyWage: 1_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null };
test('구직급여 하한 — 둘째 자리 아래 소수도 올린다(7.0048시간 → 8시간, 6.001시간 → 7시간)', () => {
  // 2026년 최저임금 10,320원 × 80% = 8,256원/시간. 월 단위 계약 (152.5 + 30.5) ÷ 209 × 8 = 7.0047…시간
  assert.ok(183 * 8 / 209 > 7);
  for (const [h, hours] of [[7.0048, 8], [183 * 8 / 209, 8], [6.001, 7], [7.004, 8], [7.01, 8], [7, 7], [4, 4]]) {
    const u = E.unemployment({ ...UN, ordinaryMonthly: 1_000_000, dailyHours: h }, R);
    assert.equal(u.hoursForFloor, hours, String(h));
    assert.equal(u.floor, 8_256 * hours, String(h));
  }
  const v = V.buildView('unemployment', { ...UN, dailyHours: 7.0048 }, R, tables);
  assert.match(v.steps.find((s) => s.name === '하한액').why, /7\.0048시간 → 8시간/);
  assert.equal(v.steps.find((s) => s.name === '하한액').amount, '66,048원');
});

test('구직급여 1일 통상임금 — 주 근무일수로 월 기준시간을 만든다(주 4일 × 8시간: (32 + 6.4) × 365 ÷ 84)', () => {
  // 이직 2026.12.31, 35세, 가입 4년, 월 2,400,000원 모두 고정급, 주 4일 하루 8시간
  // 정확성 재검증 6: 단시간근로자(1주 32시간)의 하루 시간은 32 ÷ 5 = 6.4시간(근로기준법 시행령 별표 2) — 8시간을 곱하던 115,068원은 25% 많았다
  const inp = { leaveDate: '2026-12-31', age: 35, disabled: false, insuredYears: 4, monthlyWage: 2_400_000, allFixed: true, ordinaryMonthly: null, wages3m: null, dailyHours: 8, daysPerWeek: 4 };
  const ord = Number(2_400_000n * 640n * 84n / (3_840n * 365n));       // 92,054원
  assert.equal(ord, 92_054);
  const u = E.unemployment({ ...inp, ordinaryMonthly: 2_400_000 }, R);
  assert.equal(u.ordinaryDaily, ord);
  assert.equal(u.raw, Math.floor(ord * 60 / 100));                     // 55,232원 < 하한 66,048원
  assert.equal(u.daily, 66_048);
  assert.equal(u.total, 66_048 * 180);                                // 11,888,640원
  const v = V.buildView('unemployment', inp, R, tables);
  assert.equal(v.net.amount, 11_888_640);
  const st = v.steps.find((s) => s.name === '1일 통상임금');
  assert.ok(st.calc.includes('((32 + 6.4)시간 × 365 ÷ 7 ÷ 12)'), st.calc);
  assert.match(st.why, /주 4일/);
  assert.equal(Object.fromEntries(v.fields)['근무'], '주 4일, 하루 8시간');
  // 주 6일 × 6.67시간(= 40 ÷ 6 을 반올림) → 1주 40시간, 하루 40 ÷ 6시간, 주휴도 하루치(정확성 재검증 7 — 고용노동부 상담: 월~토 6시간 40분이면
  // 주휴 6시간 40분) → 2,400,000 × (40/6) ÷ ((40 + 40/6) × 365 ÷ 84) = 2,400,000 × 12 ÷ 365(예전 6.67 ÷ 209)
  const six = E.unemployment({ ...inp, ordinaryMonthly: 2_400_000, daysPerWeek: 6, dailyHours: 6.67 }, R);
  assert.equal(six.ordinaryDaily, Number(2_400_000n * 12n / 365n));
  // 기본은 주 5일(바뀌지 않는다): 3,000,000 × 8 ÷ 209 = 114,832원
  assert.equal(E.unemployment({ ...inp, ordinaryMonthly: 3_000_000, daysPerWeek: undefined }, R).ordinaryDaily, 114_832);
  assert.throws(() => E.unemployment({ ...inp, ordinaryMonthly: 2_400_000, daysPerWeek: 7 }, R), (e) => e.field === 'daysPerWeek');
  // 하루 8시간을 넘게 넣으면 상시 5명 이상은 그 칸에서 막고(정확성 재검증 7), 5명 미만이면 한도가 없다고 그 줄에 적는다
  assert.throws(() => V.buildView('unemployment', { ...inp, daysPerWeek: 5, dailyHours: 10 }, R, tables), (e) => e.field === 'dailyHours' && /8시간/.test(e.message));
  const long = V.buildView('unemployment', { ...inp, daysPerWeek: 5, dailyHours: 10, under5: true }, R, tables);
  assert.match(long.steps.find((s) => s.name === '1일 통상임금').why, /5명 미만/);
  // 입력 안내·페이지
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /name="daysPerWeek"/);
  assert.match(form, /상시 5명 이상 사업장은 하루 8시간·1주 40시간까지/);
  assert.match(form, /aria-controls="row-ordinary"/);
  assert.doesNotMatch(text('unemployment.md').split('---')[1], /주 5일이 아닌 근무의 1일 통상임금/);
});

test('구직급여 화면 — 복사 글은 괄호가 겹치지 않고 장애·하루 시간을 적고, 넣은 값에 월 임금·3개월 총액이 보인다', () => {
  const v = V.buildView('unemployment', { ...UN, monthlyWage: 3_000_000, leaveDate: '2027-01-15', dailyHours: 7.5 }, R, tables);
  assert.doesNotMatch(v.copy, /\([^)]*\(/);
  assert.match(v.copy, /하한 적용, 하한이 상한보다 높음/);
  assert.match(v.copy, /하루 7\.5시간/);
  const dis = V.buildView('unemployment', { ...UN, monthlyWage: 3_000_000, age: 30, disabled: true, insuredYears: 0.5, dailyHours: 8 }, R, tables);
  assert.match(dis.copy, /30세\(장애인\)/);
  const f = Object.fromEntries(V.buildView('unemployment', { ...UN, monthlyWage: 3_500_000, allFixed: false, ordinaryMonthly: 2_600_000, wages3m: 10_000_000, dailyHours: 7 }, R, tables).fields);
  assert.equal(f['월 임금'], '3,500,000원');
  assert.equal(f['3개월 임금 총액'], '10,000,000원');
  assert.equal(f['월 통상임금'], '2,600,000원');
  // 체크를 풀고 3개월 총액을 넣었으면 월 임금은 비워도 된다
  const free = V.buildView('unemployment', { ...UN, monthlyWage: null, allFixed: false, ordinaryMonthly: 2_600_000, wages3m: 10_000_000, dailyHours: 7 }, R, tables);
  assert.ok(free.net.amount > 0);
  assert.equal(Object.fromEntries(free.fields)['월 임금'], undefined);
  // 전용 문구는 일반 문구로 덮이지 않게 empty 를 달지 않는다
  assert.throws(() => V.buildView('unemployment', { ...UN, allFixed: false, ordinaryMonthly: null, dailyHours: 8 }, R, tables),
    (e) => e.field === 'ordinaryMonthly' && !e.empty && /월 통상임금을 넣어 주세요/.test(e.message));
  // 월 임금 칸은 비울 수 있는 칸(data-optional)이고, 통상임금 칸도 그렇다 — 비웠을 때의 안내는 views 가 한다
  const form = text('_includes/calc/form-unemployment.html');
  assert.match(form, /name="monthlyWage"[^>]*data-optional/);
  assert.match(form, /name="ordinaryMonthly"[^>]*data-optional/);
});

// ── 최저임금 ────────────────────────────────────────────────────────────
test('최저임금 — 5명 미만 사업장 줄은 주휴 8시간 기준이라고 밝힌다', () => {
  // 주 45시간: (45 + 8) × 365 ÷ 84 = 230.3시간 → 10,320 × 53 × 365 ÷ 84 = 2,376,671.4… → 2,376,672원
  assert.equal(Math.ceil(10_320 * 53 * 365 / 84), 2_376_672);
  const v = V.buildView('minimum', { year: 2026, weeklyHours: 45, monthlyPay: 2_400_000 }, R, tables);
  const notes = v.notes.join(' ');
  assert.match(notes, /2,376,672원/);
  assert.match(notes, /주휴 8시간 기준/);
  assert.match(notes, /하루 소정근로시간이 8시간을 넘으면/);
  // 5일 × 9시간이면 주휴 9시간: (45 + 9) × 365 ÷ 84 → 10,320 × 54 × 365 ÷ 84 = 2,421,514.2… → 2,421,515원
  assert.match(notes, /2,421,515원/);
  assert.match(v.copy, /주휴 8시간 기준/);
});

// ── 페이지 자료 ─────────────────────────────────────────────────────────
test('페이지 front matter — limits·notes 항목은 모두 글자(‘a: b’ 가 YAML 사전으로 읽히지 않게)', () => {
  const pages = fs.readdirSync(new URL('../', import.meta.url)).filter((f) => f.endsWith('.md') || f === 'index.html');
  let checked = 0;
  for (const f of pages) {
    const fm = text(f).split(/^---$/m)[1] || '';
    let inList = null;
    for (const line of fm.split('\n')) {
      if (/^[^\s-]/.test(line)) inList = /^(limits|notes):\s*$/.exec(line)?.[1] || null;
      if (!inList) continue;
      // limits: '- 글자'. notes: '- k: …' / '  v: …' (값 안에 ': ' 가 있으면 YAML 이 오류를 내거나 사전으로 읽는다)
      const item = inList === 'limits' ? /^- (.*)$/.exec(line)?.[1] : /^\s*-?\s*[kv]: (.*)$/.exec(line)?.[1];
      if (item == null) continue;
      checked++;
      if (/^["'{[]/.test(item)) continue;
      assert.doesNotMatch(item, /: |:$/, `${f}: ${line}`);
    }
  }
  assert.ok(checked > 50, `확인한 항목 ${checked}개`);
});

test('요율이 정해졌지만 공포 전인 값은 ‘아직 정해지지 않은 값’ 과 따로, 그 값으로 계산했다고 적는다', () => {
  const v = V.buildView('insurance', { pay: 3_000_000, ym: '2027-01', companySize: 'under150' }, FIX, tables);
  const notes = v.notes.join(' ');
  const pending = notes.match(/아직 정해지지 않은 값이 있어요: ([^.]*)\./)?.[1] || '';
  assert.ok(pending, notes);
  assert.doesNotMatch(pending, /장기요양/);
  assert.match(notes, /2027년 장기요양보험료율 0\.9994%는 정해진 값으로 계산했어요\(노인장기요양보험법 시행령 제4조 개정·공포 전\)/);
  assert.match(v.copy, /장기요양보험료율 0\.9994%는 정해진 값으로 계산했어요/);
  const copyPending = v.copy.match(/아직 정해지지 않은 값: ([^.]*)\./)?.[1] || '';
  assert.doesNotMatch(copyPending, /장기요양/);
  // 실제로 0.9994% 로 계산했다
  assert.match(v.steps.find((s) => s.name === '장기요양보험').calc, /0\.9994%/);
});

test('4대보험·소개 페이지 — 모의계산과 ‘모두 같다’ 고 하지 않고 일부러 다른 칸을 밝힌다', () => {
  const ins = text('insurance.md');
  assert.doesNotMatch(ins, /모두 1원 단위까지 같은 것을 확인했어요/);
  assert.match(ins, /vins\.matched/);
  assert.match(ins, /vins\.intentional_fields/);
  const about = text('about.md');
  assert.doesNotMatch(about, /건\([^)]*\)과 1원 단위까지 같아야 하고/);
  assert.match(about, /vins\.intentional_fields/);
});

test('기준표 — 고용보험 줄도 그 달에 적용되는 기간을 고른다(2027년 개편안을 12월 표에 쓰지 않게)', () => {
  const inc = text('_includes/basis-table.html');
  assert.match(inc, /R\.employment \| where_exp: "x", "x\.from <= ym" \| last/);
  assert.doesNotMatch(inc, /R\.employment \| last/);
});
