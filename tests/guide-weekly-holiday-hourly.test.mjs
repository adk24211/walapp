// 해설 글 guide/weekly-holiday-hourly.md(주휴수당을 포함하면 시급이 얼마인가요?)의 숫자 — scripts/calc/guides/weekly-holiday-hourly.mjs.
//
// 기대값은 엔진이 아니라 법령의 식에서 손으로 계산했다(정수 연산).
//  · 주휴시간 = 1주 소정근로시간 ÷ 40 × 8(근로기준법 제55조·시행령 제30조, 단시간근로자는 시행령 별표 2 — 통상 근로자 주 5일이면
//    1일 소정근로시간 = 1주 ÷ 5). 1주 15시간 미만이면 0(제18조 제3항). 그래서 주 15~40시간의 주휴 포함 시급 = 시급 × 6 ÷ 5.
//  · 한 달 최소 금액 = 시급 × (1주 + 주휴시간) × 365 ÷ 7 ÷ 12, 원 미만 올림(최저임금법 시행령 제5조 제1항 제3호).
//    주 40시간만 최저임금 고시의 209시간(2026년 2,156,880원, 2027년 2,236,300원).
//  · 최저임금: 2026년 10,320원(고용노동부고시 제2025-47호), 2027년 10,700원(2026.8.5 결정·고시) — _data/rates.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/weekly-holiday-hourly.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const at = (ym, rates = R, today) => build({ E, R: rates, ym, year: +ym.slice(0, 4), today });

/** 법 계산식으로 센 한 달 최소 금액. 주휴시간 = h ÷ 5(주 15~40시간) → (h + h/5) = (5h + h) / 5 시간 */
function monthlyByLaw(hourly, h) {
  if (h === 40) return hourly * 209;                                   // 고시의 209시간
  const fifths = 5 * h + (h >= 15 ? h : 0);                            // (1주 + 주휴) × 5
  const num = BigInt(hourly) * BigInt(fifths) * 365n, den = 5n * 84n;  // × 365 ÷ 7 ÷ 12 ÷ 5
  return Number((num + den - 1n) / den);                               // 원 미만 올림
}

test('주휴 포함 시급 = 시급 × 1.2 — 2026년 12,384원, 2027년 12,840원', () => {
  const g = at('2026-12');
  assert.equal(g.cur.hourly, 10_320);
  assert.equal(g.cur.with_holiday, 10_320 * 6 / 5);   // 12,384
  assert.equal(g.cur.with_holiday, 12_384);
  assert.equal(g.cur.per_hour_holiday, 10_320 * 8 / 40);   // 2,064
  assert.equal(g.cur.with_holiday_exact, true);
  assert.ok(g.next, '2027년 최저임금은 2026.8.5 고시돼 자료에 있다');
  assert.equal(g.next.hourly, 10_700);
  assert.equal(g.next.with_holiday, 12_840);
  assert.equal(g.next.per_hour_holiday, 2_140);
  // '시급(주휴수당 포함)' 계약이 최저임금을 지키는 가장 적은 시급: 12,384 ÷ 1.2 = 10,320, 12,383 ÷ 1.2 = 10,319.16… < 10,320
  assert.equal(g.cur.contract_min, 12_384);
  assert.ok(12_384 * 5 >= 10_320 * 6 && 12_383 * 5 < 10_320 * 6);
  assert.equal(g.next.contract_min, 12_840);
});

test('주 근무시간별 한 달 최소 금액이 법 계산식과 같다(2026·2027년)', () => {
  const g = at('2026-12');
  assert.deepEqual(g.rows.map((r) => r.hours), [12, 14, 15, 16, 20, 25, 30, 40]);
  for (const r of g.rows) {
    assert.equal(r.monthly, monthlyByLaw(10_320, r.hours), `2026년 주 ${r.hours}시간`);
    assert.equal(r.next_monthly, monthlyByLaw(10_700, r.hours), `2027년 주 ${r.hours}시간`);
    assert.equal(r.eligible, r.hours >= 15);
    assert.equal(r.holiday, r.hours >= 15 ? r.hours / 5 : 0);
    // 근무 예(주 N일 × H시간)를 곱하면 그 줄의 1주 시간이다
    for (const s of r.shape) {
      const [, d, hh] = s.match(/^주 (\d)일 × (\d+)시간$/);
      assert.equal(+d * +hh, r.hours, s);
    }
  }
  const row = (h) => g.rows.find((r) => r.hours === h);
  // 손으로 확인한 값: 주 12시간(주휴 없음) 10,320 × 12 × 365 ÷ 84 = 538,114.28… → 538,115원
  assert.equal(row(12).monthly, 538_115);
  assert.equal(row(12).next_monthly, 557_929);
  // 주 20시간 2026년 1,076,229원(최저임금 계산기 변경 이력 2026-12-01과 같다), 2027년 1,115,858원
  assert.equal(row(20).monthly, 1_076_229);
  assert.equal(row(20).next_monthly, 1_115_858);
  assert.equal(row(16).next_monthly, 892_686);
  // 주 40시간: 10,320 × 209 = 2,156,880원, 10,700 × 209 = 2,236,300원
  assert.equal(row(40).monthly, 2_156_880);
  assert.equal(row(40).next_monthly, 2_236_300);
  assert.equal(row(40).month_hours, 209);
  assert.equal(g.m40.law_hours, 208.57);
  // 주 15~40시간은 '주휴 포함 시급 × 1주 시간 × 365 ÷ 7 ÷ 12' 를 올림한 것과도 같다(40시간은 209시간이라 제외)
  for (const r of g.rows.filter((x) => x.hours >= 15 && x.hours < 40)) {
    const num = 12_384 * r.hours * 365, den = 84;
    assert.equal(r.monthly, Math.ceil(num / den), `주휴 포함 시급으로 센 주 ${r.hours}시간`);
  }
});

test('주 14시간 → 15시간 계단: 1주에 받는 시간 14 → 18시간, 한 달 차이', () => {
  const g = at('2026-12');
  assert.equal(g.jump.paid_from, 14);
  assert.equal(g.jump.paid_to, 18);
  assert.equal(g.jump.monthly, 807_172 - 627_800);         // 179,372원
  assert.equal(g.jump.monthly, monthlyByLaw(10_320, 15) - monthlyByLaw(10_320, 14));
  assert.equal(g.jump.next_monthly, monthlyByLaw(10_700, 15) - monthlyByLaw(10_700, 14));   // 185,976원
  assert.equal(g.jump.next_monthly, 185_976);
});

test('주 20시간 한 주: 일한 시간 + 주휴 4시간 = 주휴 포함 시급 × 20, 4주·5주분', () => {
  const g = at('2026-12');
  assert.equal(g.ex20.work_pay, 10_320 * 20);              // 206,400원
  assert.equal(g.ex20.holiday, 4);
  assert.equal(g.ex20.holiday_pay, 10_320 * 4);            // 41,280원
  assert.equal(g.ex20.total, 12_384 * 20);                 // 247,680원
  assert.equal(g.ex20.weeks4, 990_720);
  assert.equal(g.ex20.weeks5, 1_238_400);
  // 주 4일 × 5시간과 주 5일 × 4시간은 같은 줄(1주 20시간) — 주휴시간 = 20 × 4주 ÷ 20일 = 4시간(별표 2, 통상 근로자 주 5일)
  const r20 = g.rows.find((r) => r.hours === 20);
  assert.deepEqual(r20.shape, ['주 4일 × 5시간', '주 5일 × 4시간']);
  assert.equal(r20.holiday, (20 * 4) / 20);
});

test('해가 바뀌어도 던지지 않고, 다음 해 값이 없으면 next 를 비운다', () => {
  // 2027년 1월: 올해 10,700원, 2028년은 자료에 없음
  const jan = at('2027-01');
  assert.equal(jan.cur.hourly, 10_700);
  assert.equal(jan.cur.with_holiday, 12_840);
  assert.equal(jan.cur.assumed, false);
  assert.equal(jan.next, null);
  assert.equal(jan.next_maybe_decided, false);
  assert.ok(jan.rows.every((r) => r.next_monthly === null));
  assert.equal(jan.jump.next_monthly, null);
  assert.equal(jan.rows.find((r) => r.hours === 40).monthly, 2_236_300);
  // 2027년 7월(요율 자료 supported_until 2027-06 이 지난 달)도 그대로 계산한다
  const jul = at('2027-07');
  assert.equal(jul.cur.with_holiday, 12_840);
  assert.equal(jul.next_maybe_decided, false);
  // 8월 5일 고시 뒤인데 자료에 없으면 '아직 정해지지 않음' 이라고 단정하지 않는다
  assert.equal(at('2027-08', R, '2027-08-05').next_maybe_decided, false);
  assert.equal(at('2027-08', R, '2027-08-06').next_maybe_decided, true);
  // 2028년 1월에 자료가 2027년까지뿐이면 직전 해 값으로 계산하고 그렇다고 알린다
  const y28 = at('2028-01');
  assert.equal(y28.cur.assumed, true);
  assert.equal(y28.cur.used_year, 2027);
  assert.equal(y28.cur.hourly, 10_700);
});

test('다음 해 최저임금이 자료에 들어오면 그 값으로, 1.2배가 원 단위로 안 떨어지면 exact 가 거짓', () => {
  const R2 = structuredClone(R);
  R2.minimum_wage.push({ year: 2028, hourly: 10_999, basis: '시험용' });
  const g = at('2027-09', R2);
  assert.ok(g.next);
  assert.equal(g.next.hourly, 10_999);
  assert.equal(g.next.with_holiday_exact, false);        // 10,999 × 1.2 = 13,198.8원
  assert.equal(g.next.with_holiday, 13_198);
  // 계약 시급의 하한은 올림: 13,199 ÷ 1.2 = 10,999.16… ≥ 10,999, 13,198 ÷ 1.2 = 10,998.33… < 10,999
  assert.equal(g.next.contract_min, 13_199);
  assert.ok(13_199 * 5 >= 10_999 * 6 && 13_198 * 5 < 10_999 * 6);
  assert.equal(g.next_maybe_decided, false);
  for (const r of g.rows) assert.equal(r.next_monthly, monthlyByLaw(10_999, r.hours), `2028년(시험) 주 ${r.hours}시간`);
});

test('글에 금액을 손으로 적지 않는다(모든 금액은 이 모듈의 값)', () => {
  const md = fs.readFileSync(new URL('../guide/weekly-holiday-hourly.md', import.meta.url), 'utf8');
  const body = md.split('\n---\n').slice(1).join('\n---\n');
  assert.deepEqual(body.match(/\d{1,3}(?:,\d{3})+\s*원/g) || [], []);
  assert.deepEqual(body.match(/\d{4,}\s*원/g) || [], []);
});
