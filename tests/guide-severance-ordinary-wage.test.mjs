// 해설 글 guide/severance-ordinary-wage.md 의 숫자(scripts/calc/guides/severance-ordinary-wage.mjs).
//
// 기대값은 엔진이 아니라 법의 식으로 손계산했다(BigInt — 끝에서 한 번만 원 미만 버림):
//  · 퇴직금 = 1일 임금 × 30 × 재직일수 ÷ 365(근로자퇴직급여 보장법 제8조), 1일 평균임금 = 3개월 임금 ÷ 그 기간 날수
//    (근로기준법 제2조 제1항 제6호). 평균임금이 통상임금보다 적으면 통상임금(같은 조 제2항).
//  · 1일 통상임금 = 월 통상임금 ÷ ((1주 소정 + 주휴) × 365 ÷ 7 ÷ 12) × 1일 소정근로시간(근로기준법 시행령 제6조).
//    주 5일 × 8시간: 고시의 209시간이라 월 × 8 ÷ 209. 주 6일 × 6시간 40분(주 40시간): 주휴도 6시간 40분이라
//    월 기준시간 (40 + 20/3) × 365 ÷ 84 = 202.78시간, 하루 비율 (20/3) ÷ ((140/3) × 365 ÷ 84) = 12 ÷ 365.
//  · 2026년 빌드: 2023.1.1 입사 ~ 2025.12.31 마지막 근무, 퇴직일 2026.1.1, 재직일수 365 + 366 + 365 = 1,096일,
//    3개월 2025.10.1~12.31 = 31 + 30 + 31 = 92일, 3개월 임금 9,000,000원.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/severance-ordinary-wage.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const at = (ym) => build({ E, R, ym, year: +ym.slice(0, 4), today: `${ym}-01` });
const floorDiv = (n, d) => Number(n / d);   // BigInt 나눗셈 = 버림(양수)
const cents = (n, d) => Number(n * 100n / d) / 100;   // 소수 둘째 자리까지 버림(화면 표시)

test('2026년 빌드 — 주 5일·8시간: 1일 통상임금 3,000,000 × 8 ÷ 209, 퇴직금은 통상임금으로', () => {
  const g = at('2026-12');
  assert.equal(g.start, '2023-01-01');
  assert.equal(g.last_work, '2025-12-31');
  assert.equal(g.retire, '2026-01-01');
  assert.equal(g.service_days, 365 + 366 + 365);
  assert.equal(g.years, 3); assert.equal(g.rest_days, 0);
  assert.equal(g.period_start, '2025-10-01'); assert.equal(g.period_days, 31 + 30 + 31);
  assert.equal(g.total3, 3 * 3_000_000);
  assert.equal(g.five.avg_daily, cents(9_000_000n, 92n));                  // 97,826.08원
  assert.equal(g.five.avg_daily, 97_826.08);
  assert.equal(g.five.ord_daily, cents(3_000_000n * 8n, 209n));             // 114,832.53원
  assert.equal(g.five.ord_daily, 114_832.53);
  assert.equal(g.five.ratio_n, 8); assert.equal(g.five.ratio_d, 209); assert.equal(g.five.month_hours, 209);
  assert.equal(g.five.base_from, 'ordinary');
  // 퇴직금 = 3,000,000 × 8 ÷ 209 × 30 × 1,096 ÷ 365
  assert.equal(g.five.amount, floorDiv(3_000_000n * 8n * 30n * 1096n, 209n * 365n));
  assert.equal(g.five.amount, 10_344_366);
  // 평균임금만 쓰면 = 9,000,000 ÷ 92 × 30 × 1,096 ÷ 365
  assert.equal(g.five.amount_average, floorDiv(9_000_000n * 30n * 1096n, 92n * 365n));
  assert.equal(g.five.amount_average, 8_812_388);
  assert.equal(g.five.diff, 10_344_366 - 8_812_388);
  assert.equal(g.five.ord_over_avg_pct, 17.4);   // 8 × 92 ÷ 627 = 1.1738
});

test('2026년 빌드 — 주 6일·6시간 40분: 1일 통상임금 3,000,000 × 12 ÷ 365, 이 날짜(92일)에서는 통상임금이 조금 많다', () => {
  const g = at('2026-12');
  assert.equal(g.six.day_hm, '6시간 40분');
  assert.equal(g.six.holiday_hm, '6시간 40분');
  assert.equal(g.six.weekly_hours, 40);
  // 하루 비율 = (20/3) ÷ ((40 + 20/3) × 365 ÷ 84) = 20 × 84 ÷ (140 × 365) = 12 ÷ 365
  //   (20/3) × 84 ÷ ((140/3) × 365) = 12 ÷ 365  ⇔  20 × 84 = 12 × 140
  assert.equal(20 * 84, 12 * 140);
  assert.equal(g.six.ratio_n, 12); assert.equal(g.six.ratio_d, 365);
  assert.equal(g.six.ord_daily, cents(3_000_000n * 12n, 365n));           // 98,630.13원
  assert.equal(g.six.ord_daily, 98_630.13);
  assert.equal(g.six.avg_daily, 97_826.08);
  assert.equal(g.six.base_from, 'ordinary');                                // 12 × 92 ÷ 365 = 3.0247 > 3
  assert.equal(g.six.amount, floorDiv(3_000_000n * 12n * 30n * 1096n, 365n * 365n));
  assert.equal(g.six.amount, 8_884_818);
  assert.equal(g.six.amount_average, 8_812_388);
  assert.equal(g.six.ord_over_avg_pct, 0.8);
  // 주 6일은 주 5일보다 1 − (12 ÷ 365) ÷ (8 ÷ 209) = 1 − 2,508 ÷ 2,920 = 14.1% 적다
  assert.equal(g.six_below_five_pct, Math.round((1 - 2508 / 2920) * 1000) / 10);
  assert.equal(g.six_below_five_pct, 14.1);
  // 주휴를 8시간으로 보는 다른 해석(계산기 결과 화면의 알림): 월 기준시간 (40 + 8) × 365 ÷ 84 → 고시의 209시간,
  // 1일 통상임금 = 3,000,000 × (20/3) ÷ 209 = 20,000,000 ÷ 209 = 95,693.77원 < 1일 평균임금 97,826.08원 → 평균임금으로 8,812,388원
  assert.equal(g.six.h8_month_hours, 209);
  assert.equal(g.six.h8_ord_daily, cents(3_000_000n * 20n, 3n * 209n));
  assert.equal(g.six.h8_ord_daily, 95_693.77);
  assert.equal(g.six.h8_base_from, 'average');
  assert.equal(g.six.h8_amount, floorDiv(9_000_000n * 30n * 1096n, 92n * 365n));
  // 주 5일 × 8시간은 하루치 주휴가 곧 8시간 — 금액이 같다
  assert.equal(g.five.h8_amount, g.five.amount);
});

test('3개월 89~92일 — 주 5일은 늘 통상임금이 13.6~17.4%(본문 ‘약 14~17%’) 많고, 주 6일은 92일만 통상임금이 많다', () => {
  const g = at('2026-12');
  assert.deepEqual(g.by_days.map((r) => r.days), [89, 90, 91, 92]);
  for (const r of g.by_days) {
    assert.equal(r.total3, 9_000_000);
    assert.equal(r.avg_daily, cents(9_000_000n, BigInt(r.days)));
    // 1일 통상임금 ÷ 1일 평균임금 = (3,000,000 × 8 ÷ 209) ÷ (9,000,000 ÷ 날수) = 8 × 날수 ÷ 627
    assert.equal(r.five_pct, Math.round((8 * r.days / 627 - 1) * 1000) / 10);
    // 주 6일: (3,000,000 × 12 ÷ 365) ÷ (9,000,000 ÷ 날수) = 4 × 날수 ÷ 365
    assert.equal(r.six_pct, Math.round((4 * r.days / 365 - 1) * 1000) / 10);
    assert.equal(r.five_from, 'ordinary');
    assert.equal(r.six_from, 4 * r.days > 365 ? 'ordinary' : 'average');
  }
  assert.equal(g.five_pct_min, 13.6); assert.equal(g.five_pct_max, 17.4);
  assert.ok(Math.round(g.five_pct_min) === 14 && Math.round(g.five_pct_max) === 17);   // '약 14~17%'
  assert.deepEqual(g.six_average_days, [89, 90, 91]);
  assert.deepEqual(g.six_ordinary_days, [92]);
  assert.equal(g.six_pct_min, -2.5); assert.equal(g.six_pct_max, 0.8);
  assert.equal(g.by_days[0].span, '2025년 2~4월');   // 평년 2·3·4월 = 28 + 31 + 30
});

test('해가 바뀌어도 — 2027-01·2027-07·2028-01·2029-01 빌드에서 3년 0일, 89~92일을 다 찾는다', () => {
  for (const ym of ['2027-01', '2027-07', '2028-01', '2029-01', '2030-12']) {
    const g = at(ym), y = +ym.slice(0, 4);
    assert.equal(g.start, `${y - 3}-01-01`);
    assert.equal(g.last_work, `${y - 1}-12-31`);
    assert.equal(g.years, 3, ym); assert.equal(g.rest_days, 0, ym);
    // 지난해 10~12월 = 92일 — 3개월 임금과 날수는 해와 상관없다
    assert.equal(g.period_days, 92);
    const leapDays = [y - 3, y - 2, y - 1].filter((x) => (x % 4 === 0 && x % 100 !== 0) || x % 400 === 0).length;
    assert.equal(g.service_days, 365 * 3 + leapDays, ym);
    assert.equal(g.five.amount, floorDiv(3_000_000n * 8n * 30n * BigInt(g.service_days), 209n * 365n), ym);
    assert.equal(g.six.amount, floorDiv(3_000_000n * 12n * 30n * BigInt(g.service_days), 365n * 365n), ym);
    assert.equal(g.five.amount_average, floorDiv(9_000_000n * 30n * BigInt(g.service_days), 92n * 365n), ym);
    assert.equal(g.six.h8_amount, g.five.amount_average, ym);   // 주휴 8시간이면 95,693.77원 < 97,826.08원 → 평균임금
    assert.deepEqual(g.by_days.map((r) => r.days), [89, 90, 91, 92], ym);
    assert.match(g.five.share, new RegExp(`^startDate=${y - 3}-01-01&lastWorkDate=${y - 1}-12-31&monthlyWage=3000000&allFixed=1&daysPerWeek=5&dailyHours=8$`));
    assert.match(g.six.share, /daysPerWeek=6&dailyHours=6\.67$/);
  }
});
