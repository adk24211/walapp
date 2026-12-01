// 정확성 재검증 8(2026-12-01) — 정확성 재검증 7(3803700d2)을 따로 다시 본 검토가 찾은 것.
//
// 기대값은 엔진이 아니라 법령에서 왔다. 독립 계산은 BigInt 정수로 하고 엔진 함수로 기대값을 만들지 않는다.
//  · 상시 4명 이하(5명 미만) 사업장의 퇴직금: 2010.12.1부터 적용, 2010.12.1~2012.12.31 근무분은 100분의 50,
//    2013.1.1 이후 근무분은 100분의 100(근로자퇴직급여 보장법 부칙 — 법률 제7379호 부칙 제1조 단서, 2011.7.25 전부개정법 부칙).
//    2010.11.30 이전 근무분은 대상이 아니고, 2010.12.1 현재 고용된 근로자의 계속근로기간은 그날부터 센다.
//    (원문 law.go.kr 은 이 환경에서 열리지 않아 검색 요약·고용노동부 지청 예시·노무 상담 글로 확인했다.)
//    재검증 7 은 '5명 미만' 체크가 있는데도 전 기간을 100%로 세고 알림으로만 그렇다고 적었다.
//  · 5명 미만 사업장은 1주 40시간 한도가 없어 '통상 근로자' 의 1주 시간도 정해져 있지 않다. 이 계산기는 통상 근로자를
//    1주 40시간·주 max(5, 주 근무일수)일로 본다(가정). 그 가정으로 주 5일 미만·하루 8시간 넘는 근무는 1주 40시간 경계에서
//    결과가 20~100% 뛴다(4 × 9.99 → 10,375,079원, 4 × 10 → 12,450,095원). 경계 양쪽에서 다른 쪽 해석의 금액을 함께 보인다.
//  · 주휴시간: 주휴수당 계산기의 '1주 ÷ 40 × 8' 과 최저임금 계산기의 209시간은 주 5일 근무 기준이다. 월~토 하루 6시간 40분이면
//    고용노동부 상담 사례는 주휴 6시간 40분(퇴직금·실업급여 계산기와 같은 해석)이라 그 금액·시간을 함께 알린다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import * as V from '../assets/js/calc/views.mjs';
import * as VF from '../scripts/calc/verification.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const R = read('_data/rates.json');
const tables = { withholding_2026_03: read('_data/withholding_2026_03.json') };
const DAY = 86_400_000;
const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const days = (a, b) => BigInt(Math.round((t(b) - t(a)) / DAY));
const won = (n) => `${BigInt(n).toLocaleString('en-US')}원`;
const step = (v, name) => v.steps.find((s) => s.name === name);
const later = (a, b) => (t(a) > t(b) ? a : b);
const earlier = (a, b) => (t(a) < t(b) ? a : b);
/** 5명 미만 부칙: 퇴직금에 세는 날수 × 2(반나절 단위) — 2010.12.1~2012.12.31 은 50%, 2013.1.1 이후 100%, 그 전은 0 */
function smallDays2(start, retire) {
  const h0 = later(start, '2010-12-01'), h1 = earlier(retire, '2013-01-01');
  const half = t(h1) > t(h0) ? days(h0, h1) : 0n;
  const f0 = later(start, '2013-01-01');
  const full = t(retire) > t(f0) ? days(f0, retire) : 0n;
  return { half, full, d2: 2n * full + half };
}

// 퇴직금 기본 예시와 같은 월급(3,000,000원, 모두 고정급, 주 5일·하루 8시간 → 1일 통상임금 = 월 × 8 ÷ 209)
const DEF = { startDate: '2023-12-01', lastWorkDate: '2026-12-01', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
const SERVICE = days('2023-12-01', '2026-12-02');                            // 1,097일
const W3 = 3_000_000n * 29n / 30n + 3_000_000n * 2n + 3_000_000n / 31n;      // 2026.9.2~12.1 → 8,996,774원
/** 1일 통상임금 = 월 × num ÷ den, 퇴직금에 세는 날수 = d2 ÷ 2 일 때 퇴직금(끝에서 한 번 버림) */
const sevOrd2 = (num, den, d2, m = 3_000_000n) => m * num * 30n * d2 / (den * 730n);

test('상시 5명 미만 사업장 — 2010.12.1~2012.12.31 근무분은 50%, 그 전은 빼고 퇴직금을 계산한다(근로자퇴직급여 보장법 부칙)', () => {
  // 2011.3.2 입사, 2026.12.1 마지막 근무: 재직 5,754일 = 2011.3.2~2012.12.31 671일(50%) + 2013.1.1~2026.12.1 5,083일(100%)
  const a = smallDays2('2011-03-02', '2026-12-02');
  assert.equal(a.half, 671n);
  assert.equal(a.full, 5_083n);
  const want = sevOrd2(8n, 209n, a.d2);
  assert.equal(want, 51_141_377n);
  const full100 = sevOrd2(8n, 209n, 2n * days('2011-03-02', '2026-12-02'));
  assert.equal(full100, 54_307_924n);
  const inp = { ...DEF, startDate: '2011-03-02', under5: true };
  const v = V.buildView('severance', inp, R, tables);
  assert.equal(v.net.amount, Number(want));                                   // 재검증 7: 54,307,924원(전 기간 100%)
  assert.equal(step(v, '퇴직금').amount, won(want));
  // 평균임금 기준 금액도 같은 날수로: 8,996,774 × 30 × 10,837 ÷ (91 × 730)
  const e = E.severance({ ...inp, ordinaryMonthly: 3_000_000 }, R);
  assert.equal(e.amountAverage, Number(W3 * 30n * a.d2 / (91n * 730n)));
  assert.equal(e.amount, Number(want));
  // 퇴직금에 세는 기간 줄, 100% 로 셌을 때의 금액(알림), 결과 아래 줄, 복사 글
  const st = step(v, '퇴직금에 세는 날수');
  assert.ok(st, v.steps.map((s) => s.name).join(' / '));
  assert.equal(st.amount, '5,418.5일');
  assert.match(st.calc, /671일 × 50%/);
  assert.match(st.calc, /5,083일/);
  assert.match(st.why, /부칙/);
  assert.match(step(v, '퇴직금').calc, /5,418\.5일/);
  const note = v.notes.find((n) => /100%/.test(n));
  assert.ok(note && note.includes(won(full100)), v.notes.join('\n'));
  assert.match(note, /5명 이상이던 기간/);
  assert.match(v.net.sub, /50%/);
  assert.match(v.copy, /50%/);
  assert.match(v.copy, /2012\.12\.31/);
  for (const line of v.copy.split('\n')) assert.doesNotMatch(line, /\(.*\(/, line);
  // 2005.1.3 입사, 2026.11.30 마지막 근무: 2010.12.1 전 근무분은 빼고 2010.12.1~2012.12.31 762일 × 50% + 5,082일
  const b = smallDays2('2005-01-03', '2026-12-01');
  assert.equal(b.half, 762n);
  const wantB = sevOrd2(8n, 209n, b.d2);
  assert.equal(wantB, 51_561_381n);
  const vb = V.buildView('severance', { ...DEF, startDate: '2005-01-03', lastWorkDate: '2026-11-30', under5: true }, R, tables);
  assert.equal(vb.net.amount, Number(wantB));                                 // 재검증 7: 75,525,201원
  assert.match(step(vb, '퇴직금에 세는 날수').calc, /2010\.11\.30 이전/);
  // 체크하지 않으면(5명 이상) 전 기간 100% 그대로, 2013년 이후 입사면 5명 미만이어도 그대로
  assert.equal(V.buildView('severance', { ...DEF, startDate: '2011-03-02' }, R, tables).net.amount, Number(full100));
  const late = V.buildView('severance', { ...DEF, startDate: '2013-01-01', under5: true }, R, tables);
  assert.equal(late.net.amount, Number(sevOrd2(8n, 209n, 2n * days('2013-01-01', '2026-12-02'))));
  assert.equal(step(late, '퇴직금에 세는 날수'), undefined);
});

test('상시 5명 미만 사업장 — 2010.12.1 전에 입사했으면 계속근로기간을 2010.12.1부터 센다', () => {
  // 2009.1.1 입사, 2011.6.30 마지막 근무: 2010.12.1부터 7개월 → 1년 미만이라 퇴직금 없음
  const no = V.buildView('severance', { ...DEF, startDate: '2009-01-01', lastWorkDate: '2011-06-30', under5: true }, R, tables);
  assert.equal(no.net.amount, 0);
  assert.match(no.summary + no.after + no.steps.map((s) => s.why || '').join(' '), /2010년 12월 1일부터/);
  // 2011.11.30까지 일하면 1년: 2010.12.1~2011.11.30 365일 × 50% → 3개월 9,000,000원, 1일 통상 114,832.53원 > 평균 98,901.09원
  const yes = smallDays2('2009-01-01', '2011-12-01');
  assert.equal(yes.d2, 365n);
  assert.ok(3_000_000n * 8n * 91n > 9_000_000n * 209n);
  const v = V.buildView('severance', { ...DEF, startDate: '2009-01-01', lastWorkDate: '2011-11-30', under5: true }, R, tables);
  assert.equal(v.net.amount, Number(sevOrd2(8n, 209n, yes.d2)));
  assert.equal(v.net.amount, 1_722_488);
  // 5명 이상이면 2009.1.1부터 센다
  assert.ok(V.buildView('severance', { ...DEF, startDate: '2009-01-01', lastWorkDate: '2011-06-30' }, R, tables).net.amount > 0);
});

test('상시 5명 미만·주 5일 미만·하루 8시간 초과 — 1주 40시간 경계 양쪽에서 다른 해석의 금액을 함께 보인다', () => {
  const small = { ...DEF, under5: true };
  // 4 × 9.99 = 39.96시간(단시간근로자, 통상 근로자 주 5일로 봄): 하루 7.992시간 → 월 × 84 ÷ (6 × 365) → 10,375,079원
  // 통상 근로자도 주 4일이면 하루 9.99시간 → 월 × 84 ÷ (5 × 365) → 12,450,095원 = 4 × 10 의 결과
  const c5 = sevOrd2(84n, 6n * 365n, 2n * SERVICE), c4 = sevOrd2(84n, 5n * 365n, 2n * SERVICE);
  assert.equal(c5, 10_375_079n);
  assert.equal(c4, 12_450_095n);
  const a = V.buildView('severance', { ...small, daysPerWeek: 4, dailyHours: 9.99 }, R, tables);
  assert.equal(a.net.amount, Number(c5));
  const an = a.notes.find((n) => /통상 근로자도 주 4일/.test(n));
  assert.ok(an && an.includes(won(c4)), a.notes.join('\n'));
  assert.match(an, /138,082\.19원/);
  // 계산 과정은 '통상 근로자(주 40시간)' 를 사실처럼 적지 않고 가정이라고 말한다
  const aw = step(a, '1일 통상임금').why;
  assert.doesNotMatch(aw, /통상 근로자\(주 40시간\)보다 짧은/);
  assert.match(aw, /1주 40시간 한도.*통상 근로자의 1주 시간도 정해져 있지 않아요/);
  assert.match(aw, /이 계산기는 같은 사업장 통상 근로자가 1주 40시간, 주 5일 일한다고 봐요/);
  // 4 × 10 = 40시간(통상 근로자로 봄): 12,450,095원. 통상 근로자가 주 5일·더 길게 일하면 단시간근로자 → 하루 8시간 → 209시간
  const b = V.buildView('severance', { ...small, daysPerWeek: 4, dailyHours: 10 }, R, tables);
  assert.equal(b.net.amount, Number(c4));
  const alt209 = sevOrd2(8n, 209n, 2n * SERVICE);
  assert.equal(alt209, 10_353_804n);
  const bn = b.notes.find((n) => /단시간근로자/.test(n) && /주 5일/.test(n));
  assert.ok(bn && bn.includes(won(alt209)), b.notes.join('\n'));
  assert.match(step(b, '1일 통상임금').why, /이 계산기는 1주 40시간 이상이면 통상 근로자로 봐요/);
  // 2 × 19.99 → 10,375,079원(알림: 통상 근로자도 주 2일이면 20,750,159원), 2 × 20 → 20,750,159원(알림: 10,353,804원)
  const c2 = sevOrd2(84n, 3n * 365n, 2n * SERVICE);
  assert.equal(c2, 20_750_159n);
  const c = V.buildView('severance', { ...small, daysPerWeek: 2, dailyHours: 19.99 }, R, tables);
  assert.equal(c.net.amount, Number(c5));
  assert.ok(c.notes.some((n) => /통상 근로자도 주 2일/.test(n) && n.includes(won(c2))), c.notes.join('\n'));
  const d = V.buildView('severance', { ...small, daysPerWeek: 2, dailyHours: 20 }, R, tables);
  assert.equal(d.net.amount, Number(c2));
  assert.ok(d.notes.some((n) => /단시간근로자/.test(n) && n.includes(won(alt209))), d.notes.join('\n'));
  // 5명 이상 주 4일 × 8시간(통상 근로자 주 5일·1주 40시간이 보통)에는 이 알림이 없다
  const p = V.buildView('severance', { ...DEF, daysPerWeek: 4, dailyHours: 8 }, R, tables);
  assert.ok(!p.notes.some((n) => /통상 근로자도 주 4일/.test(n)), p.notes.join('\n'));
  // 실업급여도 같은 알림(총액은 둘 다 상한이라 같다고 적는다)
  const u = V.buildView('unemployment', { leaveDate: '2026-12-01', age: 35, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, under5: true, daysPerWeek: 4, dailyHours: 9.99 }, R, tables);
  assert.ok(u.notes.some((n) => /통상 근로자도 주 4일/.test(n) && /138,082원/.test(n)), u.notes.join('\n'));
  // 문서·페이지의 한계에 가정이라고 적는다
  for (const f of ['severance.md', 'unemployment.md']) assert.match(text(f).split(/^---$/m)[1], /5명 미만 사업장은 통상 근로자의 1주 시간이 정해져 있지 않아/, f);
});

test('주휴수당·최저임금 — 주휴 8시간·209시간은 주 5일 기준, 주 6일(하루 6시간 40분)이면 주휴 6시간 40분이라고 알린다', () => {
  // 시급 10,320원 × 40 ÷ 6시간 = 68,800원(주휴 8시간 82,560원)
  const six = 10_320n * 40n / 6n;
  assert.equal(six, 68_800n);
  const w = V.buildView('weekly', { hourly: 10_320, weeklyHours: 40, year: 2026 }, R, tables);
  assert.equal(w.net.amount, 82_560);
  const wn = w.notes.find((n) => /6시간 40분/.test(n));
  assert.ok(wn && wn.includes(won(six)), w.notes.join('\n'));
  assert.match(wn, /주 5일/);
  assert.match(wn, /고용노동부/);
  assert.ok(!V.buildView('weekly', { hourly: 10_320, weeklyHours: 20, year: 2026 }, R, tables).notes.some((n) => /6시간 40분/.test(n)));
  const m = V.buildView('minimum', { year: 2026, weeklyHours: 40 }, R, tables);
  assert.equal(m.net.amount, 2_156_880);
  const mn = m.notes.find((n) => /6시간 40분/.test(n));
  assert.ok(mn, m.notes.join('\n'));
  assert.match(mn, /209시간은 주 5일/);
  // 월 환산 시간 = (40 + 40/6) × 365 ÷ 84 = 202.777…
  assert.match(mn, /202\.78시간/);
  assert.match(text('weekly-holiday-pay.md'), /주 5일 × 8시간 일하는 것을 기준으로[^\n]*6시간 40분/);
  assert.match(text('minimum-wage.md'), /주 5일[^\n]*기준이에요[^\n]*6시간 40분/);
});

test('작은 것들 — 1주 40시간 초과 오류의 제안 문구, 6.7시간, 어림한 값, 엔진 주석', () => {
  const DEFU = { ...DEF };
  let msg = '';
  try { V.buildView('severance', { ...DEFU, daysPerWeek: 6, dailyHours: 7 }, R, tables); } catch (e) { msg = e.message; }
  assert.match(msg, /토요일 근무가 연장근로면 주 5일, 하루 7시간/);
  assert.doesNotMatch(msg, /하루 8시간\)/);
  try { V.buildView('severance', { ...DEFU, daysPerWeek: 6, dailyHours: 6.7 }, R, tables); } catch (e) { msg = e.message; }
  assert.match(msg, /6\.67/);
  const v = V.buildView('severance', { ...DEFU, daysPerWeek: 6, dailyHours: 6.666 }, R, tables);
  assert.match(step(v, '1일 통상임금').why, /어림한 값/);
  assert.doesNotMatch(step(v, '1일 통상임금').why, /반올림한 값/);
  const eng = text('assets/js/calc/engine.mjs');
  assert.doesNotMatch(eng, /\bday500\b/);
  assert.doesNotMatch(eng, /입력이 없어 화면에 그렇다고 적는다/);
});

test('검산 기록 — 달 중간 퇴직 사례는 계산기와 같은 입력(모두 고정급)으로 두 금액을, 주 6일 사례는 상담 사례와 다른 해석을 적는다', () => {
  const law = read('tests/fixtures/law-cases.json');
  const mid = law.cases.find((c) => c.id === 'severance-mid-month');
  assert.equal(mid.input.ordinaryMonthly, 3_000_000);
  // 2023.5.28~2026.5.27: 재직 1,096일, 1일 통상 = 월 × 8 ÷ 209 > 평균(8,720,045 ÷ 89) → 통상임금 기준
  const service = days('2023-05-28', '2026-05-28');
  assert.equal(service, 1_096n);
  assert.equal(mid.expect.amountAverage, Number(8_720_045n * 30n * service / (89n * 365n)));
  assert.equal(mid.expect.amount, Number(3_000_000n * 8n * 30n * service / (209n * 365n)));
  const six = law.cases.find((c) => c.id === 'severance-six-day');
  assert.match(six.basis, /근로기준과-4615/);
  assert.match(six.basis, /고용노동부 상담/);
  assert.match(six.what, /8시간으로 보는 곳도/);
  const ver = read('_data/verification.json');
  const row = ver.law.cases.find((c) => c.id === 'severance-mid-month');
  assert.match(row.walapp_text, /평균임금 기준 퇴직금 8,826,076원/);
  assert.ok(row.same);
  // 주 6일 사례의 다른 해석(주휴 8시간 → 209시간): 1일 통상 = 월 × (40/6) ÷ 209 < 평균(9,000,000 ÷ 92) → 평균임금 기준
  const s6 = days('2023-01-01', '2026-01-01');
  assert.ok(3_000_000n * 40n * 92n < 9_000_000n * 6n * 209n);
  assert.equal(six.alt.expect.amount, Number(9_000_000n * 30n * s6 / (92n * 365n)));
  const r6 = ver.law.cases.find((c) => c.id === 'severance-six-day');
  assert.ok(r6.same);
  assert.match(r6.expect_text, /주휴 8시간\(월 209시간\)으로 보면 1일 평균임금 기준, 퇴직금 8,812,388원/);
  // 다른 해석의 답도 맞대 본다 — 틀린 답을 적으면 그 줄이 '다름' 이 된다
  const wrong = VF.buildLaw(R, { cases: [{ ...six, alt: { ...six.alt, expect: { ...six.alt.expect, amount: six.alt.expect.amount + 1 } } }] });
  assert.equal(wrong.cases[0].same, false);
});

test('검산 기록 — 상시 5명 미만 사업장 부칙 사례(2011.3.2 입사, 2026.11.30 마지막 근무)', () => {
  const law = read('tests/fixtures/law-cases.json');
  const c = law.cases.find((x) => x.id === 'severance-small-business');
  assert.ok(c && c.input.under5 === true);
  const k = smallDays2('2011-03-02', '2026-12-01');
  assert.equal(k.half, 671n);
  assert.equal(k.full, 5_082n);
  assert.equal(c.expect.amount, Number(sevOrd2(8n, 209n, k.d2)));
  const row = read('_data/verification.json').law.cases.find((x) => x.id === 'severance-small-business');
  assert.ok(row.same);
  assert.match(row.input_text, /상시 5명 미만 사업장/);
});
