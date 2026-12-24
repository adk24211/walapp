// 해설 글 guide/unemployment-cap-floor.md(월급이 얼마면 실업급여 하한·상한에 걸리나요?)의 숫자 — scripts/calc/guides/unemployment-cap-floor.mjs.
//
// 기대값은 엔진이 아니라 법령의 식에서 손으로 계산했다(정수 연산, 엔진 함수를 부르지 않는다).
//  · 구직급여일액 = 기초일액 × 60%(고용보험법 제46조), 원 미만 버림. 기초일액 = 1일 평균임금과 1일 통상임금 중 큰 금액(제45조).
//  · 1일 평균임금 = 3개월 임금 ÷ 그 기간 날수(말일 이직이면 월급 × 3). 12월 31일 이직 → 10.1~12.31 = 92일, 4월 30일 → 2.1~4.30 = 89일(평년).
//  · 1일 통상임금(주 5일): 하루 8시간 = 월급 × 8 ÷ 209, 그보다 짧으면 월급 × h ÷ ((5h + h) × 365 ÷ 84)
//    (근로기준법 시행령 제6조, 주휴 = 하루치). 원 미만 버림.
//  · 하한 = 최저임금 × 80% × 하루 시간(소수 올림, 최대 8시간 — 급여기초임금일액 산정규정 제3조), 원 미만 버림.
//    2026년 10,320원 × 80% × 8 = 66,048원, 2027년 10,700원 × 80% × 8 = 68,480원.
//  · 상한 = 시행령 제68조: 2026년 68,100원. 2027년은 발표 전(자료는 68,100원, provisional). 하한 > 상한이면 하한(제46조 제2항).
//  · 날수: 고용보험법 별표 1 — 120일(가입 1년 미만)~270일(50세 이상·10년 이상).
// 상태(2027년 상한 발표 전 등)에 기대는 검사는 tests/fixtures/rates-2026-12-01.json(얼린 자료, 이 글에 쓰는 칸은 지금 자료와 같다)으로 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/unemployment-cap-floor.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const LIVE = read('_data/rates.json');
const FROZEN = read('tests/fixtures/rates-2026-12-01.json');
const at = (ym, R = FROZEN) => build({ E, R, ym, year: +ym.slice(0, 4) });

// ── 손계산 ──
const floorOf = (mw, h) => Math.floor(mw * 80 * Math.min(8, Math.ceil(h)) / 100);
/** 주 5일·하루 h시간, 월급 m 의 1일 통상임금(원 미만 버림) */
function ordinaryDaily(m, h) {
  if (h === 8) return Math.floor(m * 8 / 209);
  // 월 기준시간 = (5h + h) × 365 ÷ 84 → 1일 통상임금 = m × h × 84 ÷ (6h × 365)
  return Number(BigInt(m) * BigInt(h * 84) / BigInt(6 * h * 365));
}
const daily = (base, floor, cap) => {
  const raw = Math.floor(base * 60 / 100);
  if (floor > cap) return { d: floor, rule: 'floor-over-cap' };
  if (raw < floor) return { d: floor, rule: 'floor' };
  if (raw > cap) return { d: cap, rule: 'cap' };
  return { d: raw, rule: 'raw' };
};
/** 10,000원씩 올리며 하한을 벗어나는 첫 월급과 상한에 닿는 첫 월급 */
function bandsByHand(baseOf, floor, cap) {
  let raw_from = null, cap_from = null, raw_steps = 0;
  for (let m = 500_000; m <= 30_000_000; m += 10_000) {
    const r = daily(baseOf(m), floor, cap).rule;
    if (r === 'raw') { raw_steps += 1; raw_from ??= m; }
    if (r === 'cap') { cap_from = m; break; }
  }
  return { raw_from, cap_from, raw_steps, floor_to: raw_from - 10_000 };
}

test('2026년 하루 8시간 하한·상한과 모두 고정급일 때의 경계(2,880,000원·2,970,000원)', () => {
  const g = at('2026-12');
  const c = g.cur;
  assert.equal(c.leave_day, '2026-12-31');
  assert.equal(c.floor8, 10_320 * 8 * 8 / 10);   // 66,048
  assert.equal(c.floor8, 66_048);
  assert.equal(c.cap, 68_100);
  assert.equal(c.over, false);
  assert.equal(c.est, false);
  const hand = bandsByHand((m) => ordinaryDaily(m, 8), 66_048, 68_100);
  // 손으로: 66,048 ÷ 0.6 = 110,080원 → 월급 ≥ 110,080 × 209 ÷ 8 = 2,875,840원 → 10,000원 단위 2,880,000원
  //         68,100원을 넘으려면 기초일액 ≥ 113,502원 → 월급 ≥ 113,502 × 209 ÷ 8 = 2,965,239.75원 → 2,970,000원
  assert.equal(hand.raw_from, 2_880_000);
  assert.equal(hand.cap_from, 2_970_000);
  assert.equal(c.fixed.raw_from, hand.raw_from);
  assert.equal(c.fixed.cap_from, hand.cap_from);
  assert.equal(c.fixed.floor_to, 2_870_000);
  assert.equal(c.fixed.raw_to, 2_960_000);
  assert.equal(c.fixed.raw_steps, 9);
  assert.equal(c.fixed_band_width, 90_000);
  // 경계 월급의 하루 금액: 2,880,000 × 8 ÷ 209 = 110,239.23 → 110,239원 × 60% = 66,143.4 → 66,143원
  assert.equal(c.fixed.raw_from_daily, 66_143);
  assert.equal(c.fixed.raw_to_daily, Math.floor(Math.floor(2_960_000 * 8 / 209) * 0.6));   // 67,980원
  assert.equal(c.fixed.raw_to_daily, 67_980);
  // 통상임금 시급의 끝 = 최저임금 × 80 ÷ 60 = 13,760원(× 209 = 2,875,840원)
  assert.equal(c.floor_hourly, 13_760);
  assert.equal(c.floor_hourly_exact, true);
  assert.equal(c.min_monthly_8h, 10_320 * 209);   // 2,156,880원
  // 모두 고정급이면 1일 통상임금이 늘 더 커서(월급 ÷ 26.125 > 월급 × 3 ÷ 89) 이직일이 달라도 경계가 같다
  assert.equal(c.fixed_same_any_day, true);
  assert.equal(c.fixed_short.raw_from, 2_880_000);
});

test('평균임금으로 계산될 때의 경계는 3개월 날수에 따라 달라진다(92일 3,380,000원·3,490,000원, 89일 3,270,000원·3,370,000원)', () => {
  const c = at('2026-12').cur;
  assert.equal(c.period_days, 31 + 30 + 31);     // 10.1~12.31
  assert.equal(c.short_leave_day, '2026-04-30');
  assert.equal(c.short_days, 28 + 31 + 30);      // 2.1~4.30
  assert.equal(c.long_days, 92);
  const h92 = bandsByHand((m) => Math.floor(3 * m / 92), 66_048, 68_100);
  const h89 = bandsByHand((m) => Math.floor(3 * m / 89), 66_048, 68_100);
  // 손으로: 110,080 × 92 ÷ 3 = 3,375,786.7 → 3,380,000원, 113,502 × 92 ÷ 3 = 3,480,728 → 3,490,000원
  assert.deepEqual([h92.raw_from, h92.cap_from], [3_380_000, 3_490_000]);
  assert.deepEqual([h89.raw_from, h89.cap_from], [3_270_000, 3_370_000]);
  assert.equal(c.avg.raw_from, h92.raw_from);
  assert.equal(c.avg.cap_from, h92.cap_from);
  assert.equal(c.avg_short.raw_from, h89.raw_from);
  assert.equal(c.avg_short.cap_from, h89.cap_from);
  assert.deepEqual(c.avg.base_from, ['average'], '월 임금의 80%만 고정급이면 평균임금으로 계산한다');
  assert.equal(c.avg_shift_raw, 3_380_000 - 2_880_000);
  assert.equal(c.avg_shift_cap, 3_490_000 - 2_970_000);
  assert.equal(c.short_shift_raw, 110_000);
  assert.equal(c.short_shift_cap, 120_000);
  // 평균임금이 쓰이는 고정급 비율의 끝 = 3 × 209 ÷ (8 × 날수): 92일 85.19% → 약 85%, 89일 88.06% → 약 88%
  assert.equal(c.share_pct_long, 85);
  assert.equal(c.share_pct_short, 88);
});

test('하루 4·6·8시간 하한과 경계(2026·2027년), 소수 시간은 올림', () => {
  const g = at('2026-12');
  const c = g.cur;
  assert.deepEqual(c.hours.map((r) => r.h), [4, 6, 8]);
  assert.deepEqual(c.hours.map((r) => r.floor), [33_024, 49_536, 66_048]);
  assert.deepEqual(c.hours.map((r) => r.floor), [4, 6, 8].map((h) => floorOf(10_320, h)));
  assert.deepEqual(g.hours_years.map((y) => y.year), [2026, 2027]);
  assert.deepEqual(g.hours_years[1].floors, [34_240, 51_360, 68_480]);
  assert.deepEqual(g.hours_years[1].floors, [4, 6, 8].map((h) => floorOf(10_700, h)));
  // 그 시간의 최저임금 월급(주 5일, 주휴 포함, 원 미만 올림): 10,320 × 24 × 365 ÷ 84 = 1,076,228.57 → 1,076,229원
  assert.deepEqual(c.hours.map((r) => r.min_monthly), [1_076_229, 1_614_343, 2_156_880]);
  for (const r of c.hours) {
    const hand = bandsByHand((m) => ordinaryDaily(m, r.h), floorOf(10_320, r.h), 68_100);
    assert.equal(r.raw_from, hand.raw_from, `${r.h}시간 하한 경계`);
    assert.equal(r.cap_from, hand.cap_from, `${r.h}시간 상한 경계`);
  }
  assert.deepEqual(c.hours.map((r) => r.raw_from), [1_440_000, 2_160_000, 2_880_000]);
  assert.deepEqual(c.hours.map((r) => r.cap_from), [2_960_000, 2_960_000, 2_970_000]);
  // 5.5시간 → 6시간, 8시간 넘게 넣어도 8시간
  assert.deepEqual(c.round_example, { entered: 5.5, hours: 6, floor: 49_536 });
  assert.equal(c.max_floor_hours, 8);
});

test('받을 수 있는 총액 — 2026년 최대 18,387,000원, 최소 7,925,760원(하루 8시간)', () => {
  const t = at('2026-12').cur.totals;
  assert.equal(t.days_min, 120);
  assert.equal(t.days_max, 270);
  assert.equal(t.max.total, 68_100 * 270);       // 18,387,000원
  assert.equal(t.max.total, 18_387_000);
  assert.equal(t.min.total, 66_048 * 120);       // 7,925,760원
  assert.equal(t.min.total, 7_925_760);
  assert.equal(t.cap_min.total, 68_100 * 120);   // 8,172,000원
  assert.equal(t.floor_max.total, 66_048 * 270); // 17,832,960원
  assert.equal(t.gap_same_min_days, 8_172_000 - 7_925_760);   // 246,240원
  assert.equal(t.gap_days_at_cap, 18_387_000 - 8_172_000);   // 10,215,000원
});

test('2027년 이직: 하한 68,480원이 상한(발표 전 68,100원)보다 커서 하루 8시간은 월급과 관계없이 하한(예상)', () => {
  const nx = at('2026-12').next;
  assert.equal(nx.mw_decided, true);
  assert.equal(nx.floor8, 10_700 * 8 * 8 / 10);   // 68,480
  assert.equal(nx.cap, 68_100);
  assert.equal(nx.cap_est, true);
  assert.equal(nx.est, true);
  assert.equal(nx.over, true);
  assert.equal(nx.totals.max.total, 68_480 * 270);   // 18,489,600원
  assert.equal(nx.pending.length, 1);
  assert.match(nx.pending[0].what, /103%/);
  // 하루 4·6시간은 하한이 상한보다 낮아 경계가 남는다
  assert.equal(nx.hours[0].over, false);
  assert.equal(nx.hours[0].raw_from, bandsByHand((m) => ordinaryDaily(m, 4), 34_240, 68_100).raw_from);
  assert.equal(nx.hours[2].over, true);
});

test('2027년 1월·7월 빌드: 그해 하루 8시간은 경계가 없어 2026년 표를 보이고, 2028년은 최저임금이 정해지기 전이라 숫자를 내지 않는다', () => {
  for (const ym of ['2027-01', '2027-07']) {
    const g = at(ym);
    assert.equal(g.cur.year, 2027);
    assert.equal(g.cur.over, true, ym);
    assert.equal(g.cur.est, true, ym);
    assert.equal(g.cur.floor8, 68_480);
    assert.equal(g.table, 'prev');
    assert.equal(g.prev.year, 2026);
    assert.equal(g.prev.fixed.raw_from, 2_880_000);
    assert.equal(g.next.mw_decided, false);
    assert.equal(g.next.year, 2028);
    assert.deepEqual(g.hours_years.map((y) => y.year), [2026, 2027]);
    assert.equal(g.cur.totals.max.total, 68_480 * 270);
    assert.equal(g.cur.totals.min.total, 68_480 * 120);   // 8,217,600원
    assert.equal(g.cur.share, null);
  }
  assert.equal(at('2027-07').cur.stale, true, '자료는 2027-06 까지 확인했다');
});

test('2028년 1월 빌드: 최저임금·상한 모두 전 해 값(예상)이고 표에 쓸 해가 없어도 던지지 않는다', () => {
  const g = at('2028-01');
  assert.equal(g.cur.mw_assumed, true);
  assert.equal(g.cur.mw_year, 2027);
  assert.equal(g.cur.cap_carried, true);
  assert.equal(g.cur.cap_year, 2027);
  // 이어 쓰는 2027년 항목도 발표 전이라 글은 '2027년 상한' 이 아니라 '지금 자료의 상한' 이라고 적는다
  assert.equal(g.cur.cap_carried_decided, false);
  assert.equal(g.cur.est, true);
  assert.equal(g.table, null);
  assert.deepEqual(g.hours_years.map((y) => [y.year, y.est]), [[2027, false], [2028, true]]);
  // 윤년(2028): 4월 30일 이직의 3개월은 2.1~4.30 = 29 + 31 + 30 = 90일
  assert.equal(g.cur.short_days, 90);
});

test('2027년 상한이 정해지면(예: 하한의 103%) 그해 경계가 다시 생긴다 — 자료만 바꿔 본다', () => {
  const R = structuredClone(FROZEN);
  const e = R.unemployment.find((p) => p.from === '2027-01');
  e.daily_cap = 70_534; delete e.provisional; delete e.pending;
  const g = at('2027-01', R);
  assert.equal(g.cur.over, false);
  assert.equal(g.cur.est, false);
  assert.equal(g.table, 'cur');
  const hand = bandsByHand((m) => ordinaryDaily(m, 8), 68_480, 70_534);
  assert.equal(g.cur.fixed.raw_from, hand.raw_from);
  assert.equal(g.cur.fixed.cap_from, hand.cap_from);
  // 2028년(항목 없음)은 2027년 항목을 이어 써서 발표 전으로 본다
  const g8 = at('2028-01', R);
  assert.equal(g8.cur.cap_carried, true);
  assert.equal(g8.cur.cap_est, true);
  assert.equal(g8.cur.cap_carried_decided, true, '2027년 상한이 발표된 값이면 글이 2027년 상한이라고 부른다');
});

test('지금 자료로 2026-12 ~ 2034-01 어느 달에 빌드해도 던지지 않고 경계가 차례대로다', () => {
  for (let y = 2026; y <= 2034; y += 1) {
    for (const mm of ['01', '07', '12']) {
      const ym = `${y}-${mm}`;
      if (ym < '2026-12') continue;
      const g = at(ym, LIVE);
      for (const yc of [g.cur, g.prev, ...(g.next.mw_decided ? [g.next] : [])]) {
        assert.equal(typeof yc.floor8, 'number', ym);
        if (!yc.over) {
          assert.ok(yc.fixed.floor_to < yc.fixed.cap_from, ym);
          assert.ok(yc.fixed.cap_from <= yc.avg.cap_from, `${ym} 평균임금 경계가 더 높다`);
          assert.equal(yc.fixed_same_any_day, true, ym);
        }
        assert.ok(yc.totals.max.total >= yc.totals.min.total, ym);
        for (const r of yc.hours) assert.ok(r.floor > 0 && r.min_monthly > 0, ym);
      }
      assert.ok(['cur', 'prev', null].includes(g.table), ym);
    }
  }
});
