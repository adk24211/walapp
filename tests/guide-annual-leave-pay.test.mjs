// 해설 글 guide/annual-leave-pay.md(못 쓴 연차 15일의 연차수당은 얼마인가요?)의 숫자 — scripts/calc/guides/annual-leave-pay.mjs.
//
// 기대값은 엔진이 아니라 법령의 식에서 손으로 계산했다(정수 연산).
//  · 1일 통상임금 = 월 통상임금 ÷ 209 × 8, 원 미만 버림(근로기준법 시행령 제6조 — 주 40시간의 월 기준시간은 고용노동부·최저임금
//    고시가 쓰는 209시간). 연차수당 = 1일 통상임금 × 못 쓴 일수. 근속 1년 15일, 입사 첫해 최대 11일(근로기준법 제60조).
//  · 단시간근로자 연차 시간 = 통상 근로자 연차일수 × 1주 소정근로시간 ÷ 40 × 8, 1시간 미만은 1시간(시행령 별표 2).
//    1주 15시간 미만이면 연차 없음(근로기준법 제18조 제3항).
//  · 최저임금: 2026년 10,320원(월 2,156,880원), 2027년 10,700원(월 2,236,300원) — _data/rates.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/annual-leave-pay.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const at = (ym, rates = R, today) => build({ E, R: rates, ym, year: +ym.slice(0, 4), today });

/** 1일 통상임금(주 5일 × 8시간) = 월 × 8 ÷ 209, 원 미만 버림 */
const dailyByLaw = (monthly) => Math.floor(monthly * 8 / 209);
/** 별표 2: 일수 × 주 시간 ÷ 40 × 8 시간, 1시간 미만은 1시간 = ceil(일수 × 주 시간 ÷ 5) */
const ptHours = (days, weekly) => Math.ceil(days * weekly / 5);

test('월 통상임금별 1일 통상임금과 연차 15일·11일 수당 — 손계산과 같다', () => {
  const g = at('2026-12');
  assert.equal(g.std_hours, 209);
  // 손으로 센 값: 2,500,000 × 8 ÷ 209 = 95,693.77… → 95,693원, × 15 = 1,435,395원
  const expected = {
    2_500_000: [95_693, 1_435_395, 1_052_623],
    3_000_000: [114_832, 1_722_480, 1_263_152],
    4_000_000: [153_110, 2_296_650, 1_684_210],
    5_000_000: [191_387, 2_870_805, 2_105_257],
  };
  assert.deepEqual(g.rows.map((r) => r.monthly), [2_500_000, 3_000_000, 4_000_000, 5_000_000]);
  for (const r of g.rows) {
    const [daily, pay15, pay11] = expected[r.monthly];
    assert.equal(r.daily, daily, `${r.monthly}원 1일 통상임금`);
    assert.equal(r.daily, dailyByLaw(r.monthly));
    assert.equal(r.pay15, pay15, `${r.monthly}원 15일`);
    assert.equal(r.pay15, dailyByLaw(r.monthly) * 15);
    assert.equal(r.pay11, pay11, `${r.monthly}원 11일`);
    assert.equal(r.pay11, dailyByLaw(r.monthly) * 11);
  }
  // 손으로 따라 하는 예: 3,000,000 × 8 ÷ 209 = 114,832.535… → 표시 114,832.53원
  assert.equal(g.ex.daily_exact, '114832.53');
  assert.equal(g.ex.daily, 114_832);
  assert.match(g.ex.share, /wageType=monthly&wage=3000000&daysPerWeek=5&dailyHours=8$/);
  // 끝에서 한 번 버리면: 2,500,000 × 8 × 15 ÷ 209 = 1,435,406.69… → 1,435,406원, 표와 11원 차이(표의 모든 칸에서 가장 큼)
  assert.equal(g.rounding_gap, 1_435_406 - 1_435_395);
  // 시간당 통상임금을 먼저 버리면: 4,000,000 ÷ 209 = 19,138.75… → 19,138원 × 8 × 15 = 2,296,560원, 표(2,296,650원)보다 90원 적다
  //   (2,500,000원: 11,961원 × 120 = 1,435,320원 → 75원, 5,000,000원: 23,923원 × 120 = 2,870,760원 → 45원)
  assert.equal(g.rounding_gap_hourly, 2_296_650 - 19_138 * 8 * 15);
  assert.equal(g.rounding_gap_hourly, 90);
});

test('최저임금 월급이면 1일 통상임금 = 최저임금 × 8 — 2026년 1,238,400원, 2027년 1,284,000원', () => {
  const g = at('2026-12');
  assert.equal(g.mw.year, 2026);
  assert.equal(g.mw.assumed, false);
  assert.equal(g.mw.monthly, 10_320 * 209);          // 2,156,880원
  assert.equal(g.mw.daily, 10_320 * 8);              // 82,560원
  assert.equal(g.mw.pay15, 10_320 * 8 * 15);         // 1,238,400원
  assert.equal(g.mw.pay11, 10_320 * 8 * 11);         // 908,160원
  assert.ok(g.mw_next, '2027년 최저임금은 2026.8.5 고시돼 자료에 있다');
  assert.equal(g.mw_next.monthly, 2_236_300);
  assert.equal(g.mw_next.daily, 85_600);
  assert.equal(g.mw_next.pay15, 1_284_000);
  assert.equal(g.mw_next.pay11, 941_600);
});

test('정기상여금 연 6,000,000원을 넣으면 월 통상임금 3,000,000원, 15일분 287,085원 많다', () => {
  const b = at('2026-12').bonus;
  assert.equal(b.per_month, 6_000_000 / 12);
  assert.equal(b.total, 2_500_000 + 500_000);
  assert.equal(b.pay15_base, 1_435_395);
  assert.equal(b.pay15_total, 1_722_480);
  assert.equal(b.diff, 287_085);
});

test('단시간근로자 연차 시간 — 별표 2 식, 근속 1년은 1주 시간 × 3, 15시간 미만은 없음', () => {
  const g = at('2026-12');
  const want = {   // '주 N일 × H시간': [근속 1년 시간, 내 하루로 며칠, 근속 3년 시간]
    '3x4': null,
    '3x5': [45, 9, 48], '2x8': [48, 6, 52], '5x4': [60, 15, 64], '3x8': [72, 9, 77], '4x6': [72, 12, 77],
    '5x6': [90, 15, 96], '4x8': [96, 12, 103], '6x6': [108, 18, 116], '5x8': [120, 15, 128],
  };
  assert.deepEqual(g.pt.map((r) => `${r.days}x${r.daily}`), Object.keys(want));
  for (const r of g.pt) {
    const w = want[`${r.days}x${r.daily}`];
    assert.equal(r.weekly, r.days * r.daily);
    if (!w) {
      assert.equal(r.eligible, false, '주 12시간은 연차 없음(제18조 제3항)');
      assert.equal(r.hours15, 0);
      continue;
    }
    assert.equal(r.eligible, true);
    assert.deepEqual([r.hours15, r.own_days, r.hours16], w, `주 ${r.days}일 × ${r.daily}시간`);
    assert.equal(r.hours15, ptHours(15, r.weekly));
    assert.equal(r.hours15, 3 * r.weekly);
    assert.equal(r.own_days, 3 * r.days);
    // 주 40시간(통상 근로자)은 일수 × 하루 8시간 = 16 × 8 = 128시간, 그 밖은 별표 2 의 올림
    assert.equal(r.hours16, r.weekly === 40 ? 128 : ptHours(16, r.weekly));
    // 최저임금 시급이면 근속 1년분 연차수당 = 10,320원 × 시간
    assert.equal(r.pay15, 10_320 * r.hours15);
  }
  // 주 3일 × 8시간: 16 × 24 ÷ 40 × 8 = 76.8시간 → 77시간(검산 기록의 '연차 77시간' 과 같은 경우)
  assert.equal(g.p38.exact16, 76.8);
  assert.equal(g.p38.hours16, 77);
  assert.equal(g.p38.pay15, 743_040);
  assert.equal(g.p46.hours15, g.p38.hours15);
  assert.equal(g.p34.eligible, false);
  assert.match(g.p38.share, /wageType=hourly&wage=10320&daysPerWeek=3&dailyHours=8$/);
});

test('해가 바뀌어도 던지지 않고, 다음 해 최저임금이 없으면 그 줄을 비운다', () => {
  const jan = at('2027-01');
  assert.equal(jan.mw.monthly, 2_236_300);
  assert.equal(jan.mw.pay15, 1_284_000);
  assert.equal(jan.mw_next, null);
  assert.equal(jan.next_maybe_decided, false);
  assert.equal(jan.p38.pay15, 10_700 * 72);          // 770,400원
  assert.equal(jan.pt_hourly, 10_700);
  // 해와 상관없는 줄은 그대로
  assert.deepEqual(jan.rows, at('2026-12').rows);
  // 2027년 7월(요율 자료 supported_until 이 지난 달)도 그대로 계산한다
  const jul = at('2027-07');
  assert.equal(jul.mw.pay15, 1_284_000);
  // 고시 기한(8월 5일)이 지난 뒤에만 자료에 없어도 '아직 정해지지 않음' 이라고 단정하지 않는다(다른 해설 글·/changes/ 와 같은 규칙)
  assert.equal(jul.next_maybe_decided, false);
  assert.equal(at('2027-06').next_maybe_decided, false);
  assert.equal(at('2027-08', R, '2027-08-05').next_maybe_decided, false);
  assert.equal(at('2027-08', R, '2027-08-06').next_maybe_decided, true);
  // 2028년 1월에 자료가 2027년까지뿐이면 2027년 값으로 계산하고 그렇다고 알린다
  const y28 = at('2028-01');
  assert.equal(y28.mw.assumed, true);
  assert.equal(y28.mw.used_year, 2027);
  assert.equal(y28.mw.pay15, 1_284_000);
  assert.equal(y28.pt_hourly_year, 2027);
  // 다음 해 값이 자료에 들어오면 그 값으로
  const R2 = structuredClone(R);
  R2.minimum_wage.push({ year: 2028, hourly: 11_001, basis: '시험용' });
  const sep = at('2027-09', R2);
  assert.equal(sep.mw_next.monthly, 11_001 * 209);
  assert.equal(sep.mw_next.daily, 11_001 * 8);
  assert.equal(sep.mw_next.pay15, 11_001 * 8 * 15);
});

test('글에 금액을 손으로 적지 않는다(모든 금액은 이 모듈의 값)', () => {
  const md = fs.readFileSync(new URL('../guide/annual-leave-pay.md', import.meta.url), 'utf8');
  const body = md.split('\n---\n').slice(1).join('\n---\n');
  assert.deepEqual(body.match(/\d{1,3}(?:,\d{3})+\s*원/g) || [], []);
  assert.deepEqual(body.match(/\d{4,}\s*원/g) || [], []);
  // 입사 첫해 단시간근로자를 시간으로 세는 방식은 확인하지 못해 '불확실' 이라고 적는다
  assert.match(body, /불확실/);
});
