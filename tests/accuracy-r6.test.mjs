// 정확성 재검증 9(2026-12-01) — 정확성 재검증 8(5a0d59bbd)을 따로 다시 본 검토가 찾은 것.
//
//  · 상시 5명 미만 사업장 퇴직금: 2010.12.1 전에 입사한 사람은 2010.11.30 이전 근무분을 빼고(0%) 2010.12.1~2012.12.31 근무분을
//    50%로 센다. 금액은 맞았지만 결과 맨 위 한 줄·장부 줄·체크 상자 글이 '2012년까지 일한 기간은 50%' 라고만 해서, 2005년 입사자라면
//    2005~2010년도 50%로 센 것처럼 읽혔다(같은 화면의 계산 과정·알림은 그 전 기간을 뺐다고 적어 서로 어긋났다).
//  · 부칙(법률 제10967호 부칙 제8조 제2항 — 검색 요약으로 확인, law.go.kr 원문은 이 환경에서 열리지 않는다)은 2010.12.1~2012.12.31
//    기간의 퇴직금 수준을 '100분의 50 이상' 으로 정한다. 법이 정한 최소가 50%라 '50%만 쳐요' 가 아니라 최소 50%로 쓴다.
//  · 최저임금 주 40시간 결과의 주 6일(하루 6시간 40분) 알림에 그 해석의 최소 월급도 적는다:
//    시급 × (40 + 40 ÷ 6) × 365 ÷ 7 ÷ 12 = 시급 × 12,775 ÷ 63, 원 미만 올림(최저임금법 시행령 제5조의 식, 계산기의 다른 시간과 같게).
// 기대값은 엔진이 아니라 법령에서 왔다(BigInt 정수).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as V from '../assets/js/calc/views.mjs';
import { stepsHTML, slipHTML } from '../assets/js/calc/render.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const R = read('_data/rates.json');
const tables = { withholding_2026_03: read('_data/withholding_2026_03.json') };
const won = (n) => `${BigInt(n).toLocaleString('en-US')}원`;
const step = (v, name) => v.steps.find((s) => s.name === name);
const DEF = { startDate: '2023-12-01', lastWorkDate: '2026-12-01', monthlyWage: 3_000_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 };
const sevRow = (v) => v.groups.flatMap((g) => g.rows).find((r) => r.label === '퇴직금(세전)');

test('5명 미만 — 2010.12.1 전 입사자의 결과 한 줄·장부 줄은 그 전 기간을 뺐다고 말한다(50%로 셌다고 하지 않는다)', () => {
  // 2005.1.3 입사, 2026.11.30 마지막 근무: 2010.11.30 이전 2,158일 제외, 762일 × 50%, 5,082일 → 5,463일
  const v = V.buildView('severance', { ...DEF, startDate: '2005-01-03', lastWorkDate: '2026-11-30', under5: true }, R, tables);
  assert.equal(v.net.amount, Number(3_000_000n * 8n * 30n * 10_926n / (209n * 730n)));   // 51,561,381원(금액은 그대로)
  assert.doesNotMatch(v.net.sub, /2012년까지 일한 기간은 50%/, v.net.sub);
  assert.match(v.net.sub, /2010년 11월까지 일한 기간은 빼고/);
  assert.match(v.net.sub, /2010년 12월부터 2012년까지[^.]*50%/);
  const row = sevRow(v);
  assert.doesNotMatch(row.basis, /\(2012년까지 50%\)/, row.basis);
  assert.match(row.basis, /2010\.12~2012\.12 50%, 그 전 제외/);
  // 2010.12.1 뒤 입사자(빼는 기간 없음)는 짧게 그대로
  const w = V.buildView('severance', { ...DEF, startDate: '2011-03-02', under5: true }, R, tables);
  assert.match(w.net.sub, /2012년까지 일한 기간은 50%로 계산했어요/);
  assert.doesNotMatch(w.net.sub, /빼고/);
  assert.doesNotMatch(sevRow(w).basis, /제외/);
  assert.doesNotMatch(w.notes.join(' '), /그 전 기간은 빼고/);
  // 체크 상자 글
  const label = text('_includes/calc/form-severance.html').match(/name="under5"[^>]*>([^<]*)<\/label>/)[1];
  assert.doesNotMatch(label, /2012년까지 일한 기간은 퇴직금 50%/, label);
  assert.match(label, /2010\.12~2012\.12/);
  assert.match(label, /그 전 제외/);
});

test('5명 미만 — 세는 날수 줄은 넣은 값으로 센 값(식), 50%는 법이 정한 최소, 하루뿐인 구간은 날짜 하나로', () => {
  const v = V.buildView('severance', { ...DEF, startDate: '2011-03-02', under5: true }, R, tables);
  const st = step(v, '퇴직금에 세는 날수');
  assert.equal(st.tag, '식');
  assert.doesNotMatch(stepsHTML(v), /5,418\.5일[^<]*\(법령이 정한 값\)/);
  assert.doesNotMatch(st.why, /50%만/);
  assert.match(st.why, /50% 이상/);
  assert.match(st.why, /2010년 11월 30일까지 일한 기간은 대상이 아니에요/);
  // 2012.12.31 입사: 50% 구간이 하루뿐 — '2012.12.31~2012.12.31' 이 아니라 '2012.12.31 1일 × 50%'
  const one = V.buildView('severance', { ...DEF, startDate: '2012-12-31', lastWorkDate: '2026-11-30', under5: true }, R, tables);
  const oc = step(one, '퇴직금에 세는 날수').calc;
  assert.doesNotMatch(oc, /2012\.12\.31~2012\.12\.31/, oc);
  assert.match(oc, /\+ 2012\.12\.31 1일 × 50%/);
  // 1일 + 5,082일 × 2 = 10,165 반나절 → 퇴직금 = 월 × 8 ÷ 209 × 30 × 10,165 ÷ 730
  assert.equal(one.net.amount, Number(3_000_000n * 8n * 30n * 10_165n / (209n * 730n)));
  // 본문도 '50%' 를 최소로 적는다
  assert.match(text('severance.md'), /2010년 12월부터 2012년 12월까지 근무분은 50% 이상/);
});

test('5명 미만 — 2010.12.1 전에 그만뒀으면 퇴직금 제도가 적용되지 않았다고, 그 뒤면 2010.12.1부터 센 1년을 먼저 말한다', () => {
  // 2005.1.3~2009.11.30: 퇴직금 0원, 까닭은 '1년 미만' 이 아니라 제도 적용 전 퇴직
  const pre = V.buildView('severance', { ...DEF, startDate: '2005-01-03', lastWorkDate: '2009-11-30', under5: true }, R, tables);
  assert.equal(pre.net.amount, 0);
  for (const [k, s] of [['sub', pre.net.sub], ['summary', pre.summary], ['after', pre.after], ['copy', pre.copy]]) {
    assert.match(s, /2010(년 11월 30일|\.11\.30)까지만 일하고 그만둬/, `${k}: ${s}`);
    assert.doesNotMatch(s, /12월 1일 전에 그만둬|12\.1 전에 그만둬/, `${k}: ${s}`);
    assert.doesNotMatch(s, /1년을 채우면|1년이 되면|1년 미만/, `${k}: ${s}`);
  }
  assert.doesNotMatch(step(pre, '재직일수').why, /계속근로 1년이 되지 않아/);
  assert.doesNotMatch(step(pre, '퇴직금').why + step(pre, '퇴직금').calc, /1년 미만/);
  assert.doesNotMatch(sevRow(pre).basis, /1년 미만/);
  // 마지막 근무일 2010.11.30 → 퇴직일 2010.12.1. '퇴직일 2010.12.1' 과 '12월 1일 전에 그만둬' 가 한 화면에 같이 나오면 안 된다
  const edge = V.buildView('severance', { ...DEF, startDate: '2005-01-03', lastWorkDate: '2010-11-30', under5: true }, R, tables);
  assert.equal(edge.net.amount, 0);
  for (const s of [edge.net.sub, edge.summary, edge.after, edge.copy, step(edge, '퇴직금').calc, step(edge, '퇴직금').why]) {
    assert.doesNotMatch(s, /12월 1일 전에 그만둬|12\.1 전에 그만둬|12\.1 전 퇴직/, s);
  }
  assert.match(step(edge, '퇴직금').calc, /2010\.11\.30까지 근무/);
  // 2009.1.1~2011.6.30: 2010.12.1부터 7개월이라 0원. 맨 위 한 줄과 계산 과정이 2010.12.1부터 센 1년을 먼저 말한다
  const late = V.buildView('severance', { ...DEF, startDate: '2009-01-01', lastWorkDate: '2011-06-30', under5: true }, R, tables);
  assert.equal(late.net.amount, 0);
  assert.match(late.net.sub, /2010년 12월 1일부터 센 계속근로가 1년이 되면 생겨요/);
  assert.match(step(late, '재직일수').why, /^상시 5명 미만 사업장은 2010년 12월 1일부터/);
  assert.equal(late.summary.match(/1년 미만/g).length, 1, late.summary);
  // 5명 이상(체크 없음) 1년 미만은 예전 그대로
  const short = V.buildView('severance', { ...DEF, startDate: '2026-03-01' }, R, tables);
  assert.equal(short.net.sub, '계속근로 1년이 되면 생겨요');
});

test('5명 미만·긴 하루의 다른 해석 알림과 1일 통상임금 설명의 문장을 바로잡는다', () => {
  const small = { ...DEF, under5: true };
  const a = V.buildView('severance', { ...small, daysPerWeek: 4, dailyHours: 9.99 }, R, tables);
  const an = a.notes.find((n) => /통상 근로자도 주 4일/.test(n));
  assert.doesNotMatch(an, /단시간근로자가 아니라 1일/, an);
  assert.match(an, /단시간근로자가 아니어서 1일 소정근로시간이 넣은 하루 9\.99시간 그대로예요/);
  // 계산 과정: 7.992시간이라고 한 뒤에 '정한 시간이 모두 소정근로시간' 이라고 하지 않는다 — 한도가 없다는 말을 먼저
  const aw = step(a, '1일 통상임금').why;
  assert.ok(aw.indexOf('하루 8시간 한도') >= 0 && aw.indexOf('하루 8시간 한도') < aw.indexOf('7.992시간'), aw);
  assert.doesNotMatch(aw, /한도도 적용되지 않아 정한 시간이 모두 소정근로시간이에요/);
  const b = V.buildView('severance', { ...small, daysPerWeek: 4, dailyHours: 10 }, R, tables);
  const bn = b.notes.find((n) => /단시간근로자/.test(n) && /주 5일/.test(n));
  assert.doesNotMatch(bn, /길게 일한다면/, bn);
  assert.match(bn, /주 5일 일하고 1주 소정근로시간이 이 사람보다 길다면/);
});

test('최저임금 주 40시간 — 주 6일(하루 6시간 40분) 해석의 최소 월급과 판정도 알린다', () => {
  // 2026년 시급 10,320원: 10,320 × 12,775 ÷ 63 = 2,092,666.67 → 원 미만 올림 2,092,667원
  const hourly = 10_320n;
  const num = hourly * 12_775n;
  const six = num / 63n + (num % 63n ? 1n : 0n);
  assert.equal(six, 2_092_667n);
  const note = (v) => v.notes.find((n) => /6시간 40분/.test(n));
  const m0 = V.buildView('minimum', { year: 2026, weeklyHours: 40 }, R, tables);
  assert.ok(note(m0).includes(won(six)), note(m0));
  // 월 2,100,000원: 209시간 기준 미만(2,156,880원), 202.78시간 기준이면 이상
  const m1 = V.buildView('minimum', { year: 2026, weeklyHours: 40, monthlyPay: 2_100_000 }, R, tables);
  assert.equal(m1.net.amount, 2_156_880 - 2_100_000);
  assert.match(note(m1), /이 기준이면 내 월급은 최저임금 이상이에요/);
  // 월 2,000,000원: 두 기준 모두 미만 — 202.78시간 기준으로도 92,667원 모자라요
  const m2 = V.buildView('minimum', { year: 2026, weeklyHours: 40, monthlyPay: 2_000_000 }, R, tables);
  assert.ok(note(m2).includes(`${won(six - 2_000_000n)} 모자라요`), note(m2));
  // 월 2,200,000원: 둘 다 이상이면 판정 문장을 덧붙이지 않는다
  const m3 = V.buildView('minimum', { year: 2026, weeklyHours: 40, monthlyPay: 2_200_000 }, R, tables);
  assert.doesNotMatch(note(m3), /모자라요|이 기준이면/);
  // 2027년 시급 10,700원도 같은 식
  const m27 = V.buildView('minimum', { year: 2027, weeklyHours: 40 }, R, tables);
  const n27 = 10_700n * 12_775n;
  assert.ok(note(m27).includes(won(n27 / 63n + (n27 % 63n ? 1n : 0n))), note(m27));
});

test('본문 — 주휴 식의 주 5일은 통상 근로자 기준, 검산 기록은 고용노동부 해석도 따른다고 적는다', () => {
  const weekly = text('weekly-holiday-pay.md');
  assert.doesNotMatch(weekly, /이 식은 주 5일 근무 기준이에요/);
  assert.match(weekly, /40시간과 8시간은 통상 근로자가 주 5일 × 8시간 일하는 것을 기준으로[^\n]*6시간 40분/);
  // 한 달 금액 문장은 식 설명 문단에 그대로
  assert.match(weekly, /주휴시간을 8시간까지로 계산해요\. 한 달 금액은/);
  const ver = text('verification.md');
  assert.doesNotMatch(ver, /법조문과 판례대로/);
  assert.match(ver, /법조문·판례·고용노동부 해석대로/);
});

test('장부 줄의 날짜 구간은 물결표 뒤에서만 줄을 바꾼다(320px 에서 숫자 가운데가 끊기지 않게)', () => {
  const v = V.buildView('severance', { ...DEF, startDate: '2005-01-03', lastWorkDate: '2026-11-30', under5: true }, R, tables);
  const html = slipHTML(v);
  assert.match(html, /2026\.9\.1~<wbr>2026\.11\.30/);
});
