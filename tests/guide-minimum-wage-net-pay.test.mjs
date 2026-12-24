// 해설 글 guide/minimum-wage-net-pay.md(최저임금 받으면 통장에 얼마 들어오나요?)의 숫자.
//
// 기대값은 모듈이 부르는 엔진이 아니라 법 조문의 식으로 따로 손계산한 값이다:
//  · 최저임금 월급: 시급 × 209시간(최저임금 고시의 주 40시간 월 환산 시간). 2026년 10,320원(고용노동부고시 제2025-47호),
//    2027년 10,700원(2026.8.5 고시). 주 15·20·30시간은 최저임금법 시행령 제5조 제1항 제3호
//    (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12, 주휴시간 = 1주 시간 ÷ 40 × 8(근로기준법 제55조·시행령 제30조), 원 미만 올림.
//  · 국민연금: 기준소득월액(1,000원 미만 버림) × 보험료율 ÷ 2, 10원 미만 버림. 2026년 9.5%, 2027년 10%(국민연금법 부칙 제4조)
//  · 건강보험: 보수월액 × 7.19% = 전체 보험료(10원 미만 버림) → 절반, 10원 미만 버림(국민건강보험법 제76조)
//  · 장기요양: 근로자 건강보험료 × 장기요양보험료율 ÷ 건강보험료율, 10원 미만 버림
//  · 고용보험: 보수 × 근로자 요율(0.9%), 10원 미만 버림(고용보험료징수법 시행령 제12조)
//  · 소득세: 소득세법 시행령 별표 2 간이세액표에서 월급여(천 원) '이상~미만' 칸의 가족 1명 금액, 지방소득세는 그 10%(10원 미만 버림)
//  · 비과세 식대(소득세법 제12조 제3호): 월 200,000원까지 과세 대상과 4대보험 보수에서 뺀다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/minimum-wage-net-pay.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = read(`_data/${t.data}.json`);

const ctxOf = (ym, RR = R) => ({ E, R: RR, tables, ym, year: +ym.slice(0, 4), today: `${ym}-01`, label: ym,
  mealNT: RR.income_tax.meal_nontaxable_monthly, examples: {} });

// ── 손계산(엔진을 부르지 않는다) ──
const f10 = (x) => Math.floor(x / 10) * 10;
const T = tables.withholding_2026_03;
function tableTax(pay) {                         // 가족 1명, 1,000만 원 이하만(이 글의 월급)
  const k = Math.floor(pay / 1000);
  const row = T.rows.find((r) => r[0] <= k && k < r[1]);
  return row ? row[2] : 0;                       // 첫 칸(770천원)보다 적으면 0원
}
function hand(gross, nonTaxable, r) {
  const pay = gross - nonTaxable;
  const pension = f10(Math.floor(Math.floor(pay / 1000) * 1000 * r.pension / 2 / 1e6));
  const healthTotal = f10(Math.floor(pay * r.health / 1e6));
  const health = f10(Math.floor(healthTotal / 2));
  const ltc = f10(Math.floor(health * r.ltc / r.health));
  const employment = f10(Math.floor(pay * r.employment / 1e6));
  const t = tableTax(pay);
  const incomeTax = t > 0 && t < 1000 ? 0 : t;
  const localTax = f10(Math.floor(incomeTax / 10));
  const ins = pension + health + ltc + employment;
  return { pension, health, ltc, employment, ins, incomeTax, localTax, net: gross - ins - incomeTax - localTax };
}
// 2026년 요율(모두 확정): 국민연금 9.5%, 건강보험 7.19%, 장기요양 0.9448%, 고용보험 0.9%
const RATES_2026 = { pension: 95_000, health: 71_900, ltc: 9_448, employment: 9_000 };
const ratesOf = (ym) => ({ pension: E.pick(R.pension_rate, ym).total_ppm, health: E.pick(R.health, ym).rate_ppm,
  ltc: E.pick(R.health, ym).ltc_ppm, employment: E.pick(R.employment, ym).employee_ppm });
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const KEYS = ['pension', 'health', 'ltc', 'employment', 'ins', 'incomeTax', 'localTax', 'net'];

test('2026-12 — 주 40시간 최저임금 월급: 시급 × 209시간', () => {
  const g = build(ctxOf('2026-12'));
  assert.equal(g.cur.hourly, 10_320);
  assert.equal(g.cur.monthly, 10_320 * 209);
  assert.equal(g.cur.monthly, 2_156_880);
  assert.equal(g.next.year, 2027);
  assert.equal(g.next.ym, '2027-01');
  assert.equal(g.next.monthly, 10_700 * 209);
  assert.equal(g.next.monthly, 2_236_300);
});

test('2026-12 — 2026년 실수령액을 조문의 식으로 손계산한 값과 맞춘다(식대 0원·200,000원)', () => {
  const g = build(ctxOf('2026-12'));
  const h0 = hand(2_156_880, 0, RATES_2026);
  const hm = hand(2_156_880, 200_000, RATES_2026);
  assert.deepEqual(pick(g.cur.c0, KEYS), h0);
  assert.deepEqual(pick(g.cur.cm, KEYS), hm);
  // 손으로 한 줄씩: 2,156,000 × 4.75% = 102,410 / 2,156,880 × 7.19% = 155,079.67 → 155,070 → ÷2 → 77,530
  //   77,530 × 0.9448 ÷ 7.19 = 10,187.8 → 10,180 / 2,156,880 × 0.9% = 19,411.9 → 19,410 → 4대보험 209,530
  //   간이세액표 2,150~2,160천원 칸 가족 1명 24,340원, 지방소득세 2,430원
  assert.equal(h0.pension, 102_410);
  assert.equal(h0.health, 77_530);
  assert.equal(h0.ltc, 10_180);
  assert.equal(h0.employment, 19_410);
  assert.equal(h0.ins, 209_530);
  assert.equal(h0.incomeTax, 24_340);
  assert.equal(h0.localTax, 2_430);
  assert.equal(g.cur.c0.net, 1_920_580);
  assert.equal(g.cur.cm.net, 1_946_750);
  // 식대는 월급 안에 든 돈 — 세전 월급은 같고 과세 대상만 200,000원 적다
  assert.equal(g.cur.cm.gross, g.cur.c0.gross);
  assert.equal(g.cur.cm.taxable, 2_156_880 - 200_000);
  assert.equal(g.cur.meal_gain, 1_946_750 - 1_920_580);
  assert.equal(g.cur.meal_gain, g.cur.meal_gain_ins + g.cur.meal_gain_tax);
  assert.equal(g.cur.meal_gain_year, g.cur.meal_gain * 12);
  assert.equal(g.cur.c0.pension_base, 2_156_000);
  assert.equal(g.cur.estimate, false);
  assert.equal(g.cur.c0.hash, 'basis=month&amount=2156880&nonTaxable=0');
  assert.equal(g.local_tax_pct, 10);
});

test('2026-12 — 2027년(1월 요율) 실수령액과 (예상) 표시', () => {
  const g = build(ctxOf('2026-12'));
  const r = ratesOf('2027-01');
  assert.equal(r.pension, 100_000);               // 국민연금법 부칙 제4조: 2027년 10%
  assert.deepEqual(pick(g.next.c0, KEYS), hand(2_236_300, 0, r));
  assert.deepEqual(pick(g.next.cm, KEYS), hand(2_236_300, 200_000, r));
  // 국민연금 2,236,000 × 5% = 111,800
  assert.equal(g.next.c0.pension, 111_800);
  // 정해지지 않은 요율이 있으면 (예상)과 그 이름 — rates.json 의 provisional_what 그대로
  const prov = ['pension_rate', 'pension_band', 'health', 'employment'].map((k) => E.pick(R[k], '2027-01')).filter((p) => p && p.provisional);
  assert.equal(g.next.provisional, prov.length > 0);
  assert.equal(g.next.estimate, prov.length > 0);
  assert.deepEqual(g.next.provisional_what, [...new Set(prov.map((p) => p.provisional_what || p.basis))]);
  // 차이: 올해 → 다음 해
  assert.equal(g.diff.c0.gross, 2_236_300 - 2_156_880);
  assert.equal(g.diff.c0.net, g.next.c0.net - g.cur.c0.net);
  assert.equal(g.diff.c0.deductions, g.diff.c0.ins + g.diff.c0.tax);
  assert.ok(g.diff.changed.includes('pension_ppm'));
  // 10~12월에는 실수령액 계산기에 '내년 1월부터' 가 있어 링크가 ym 을 싣는다
  assert.equal(g.next.c0.hash, 'basis=month&amount=2236300&nonTaxable=0&ym=2027-01');
});

test('2026-12 — 고용보험료율 정부안이 있으면 그 요율로 손계산한 고용보험·실수령액', () => {
  const g = build(ctxOf('2026-12'));
  const e = E.pick(R.employment, '2027-01');
  const pend = e.provisional && (e.pending || []).find((x) => x.fields.includes('employee_ppm') && x.proposed);
  if (!pend) { assert.equal(g.next.proposed, null); return; }
  const r = { ...ratesOf('2027-01'), employment: pend.proposed.employee_ppm };
  const h0 = hand(2_236_300, 0, r), hm = hand(2_236_300, 200_000, r);
  assert.equal(g.next.proposed.c0.employment, h0.employment);
  assert.equal(g.next.proposed.c0.net, h0.net);
  assert.equal(g.next.proposed.cm.net, hm.net);
  if (pend.proposed.employee_ppm === 10_000) assert.equal(h0.employment, 22_360);   // 2,236,300 × 1.0% = 22,363 → 22,360
});

test('주 15·20·30시간 최소 월급: (시간 + 주휴) × 365 ÷ 7 ÷ 12 × 시급, 원 미만 올림 → 손계산 실수령액', () => {
  const g = build(ctxOf('2026-12'));
  const minMonthly = (hourly, h) => Math.ceil(hourly * (h + h / 40 * 8) * 365 / 84 - 1e-9);
  assert.deepEqual(g.part.map((p) => p.weeklyHours), [15, 20, 30]);
  for (const p of g.part) {
    assert.equal(p.cur.monthly, minMonthly(10_320, p.weeklyHours), `2026 주 ${p.weeklyHours}시간`);
    assert.equal(p.next.monthly, minMonthly(10_700, p.weeklyHours), `2027 주 ${p.weeklyHours}시간`);
    assert.equal(p.cur.net, hand(p.cur.monthly, 0, RATES_2026).net, `2026 주 ${p.weeklyHours}시간 실수령액`);
    assert.equal(p.next.net, hand(p.next.monthly, 0, ratesOf('2027-01')).net, `2027 주 ${p.weeklyHours}시간 실수령액`);
  }
  // 10,320 × 18 × 365 ÷ 84 = 807,171.4 → 807,172 / 주 20시간 1,076,229 / 주 30시간 1,614,343
  assert.deepEqual(g.part.map((p) => p.cur.monthly), [807_172, 1_076_229, 1_614_343]);
  assert.deepEqual(g.part.map((p) => p.next.monthly), [836_893, 1_115_858, 1_673_786]);
  // 주 15시간: 4대보험 78,410원(38,330 + 29,010 + 3,810 + 7,260), 간이세액표 첫 세액 칸(1,060천원)보다 적어 소득세 0원
  assert.equal(g.part[0].cur.ins, 78_410);
  assert.equal(g.part[0].cur.tax, 0);
  assert.equal(g.part[0].cur.net, 807_172 - 78_410);
  assert.equal(g.tax_free_below, 1_060_000);
  assert.ok(g.part[1].cur.tax > 0);
  // 한 달 소정근로시간(주휴 제외) 15 × 365 ÷ 7 ÷ 12 = 65.18 → 국민연금·건강보험의 '월 60시간 미만' 이 아니다
  assert.equal(g.part[0].month_work_hours, 65.2);
});

test('2027-01 — 올해가 2027년이 되면 2026-12 의 다음 해 값과 같고, 2028년 열은 빠진다', () => {
  const dec = build(ctxOf('2026-12'));
  const g = build(ctxOf('2027-01'));
  assert.equal(g.cur.year, 2027);
  assert.deepEqual(g.cur.c0, { ...dec.next.c0, hash: 'basis=month&amount=2236300&nonTaxable=0' });
  assert.equal(g.cur.cm.net, dec.next.cm.net);
  const has2028 = R.minimum_wage.some((m) => m.year === 2028);
  assert.equal(g.next === null, !has2028);
  if (!has2028) { assert.equal(g.diff, null); assert.equal(g.next_assumed, true); }
  for (const p of g.part) assert.equal(p.next === null, !has2028);
});

test('2026-09 — 내년 1월이 실수령액 계산기 선택지에 없는 달에는 다음 해 링크를 만들지 않는다', () => {
  const g = build(ctxOf('2026-09'));
  assert.equal(g.next.ym, '2027-01');
  assert.equal(g.next.c0.hash, null);
  assert.equal(g.next.cm.hash, null);
  assert.equal(g.part[0].next.hash, null);
  assert.equal(g.cur.c0.hash, 'basis=month&amount=2156880&nonTaxable=0');
});

test('2026-12·2027-01·2027-07·2028-01 빌드 — 던지지 않고 값이 말이 된다', () => {
  for (const ym of ['2026-12', '2027-01', '2027-07', '2028-01']) {
    const g = build(ctxOf(ym));
    const blocks = [g.cur, g.next].filter(Boolean);
    for (const b of blocks) {
      assert.equal(b.monthly, b.hourly * 209, `${ym} ${b.year}`);
      for (const c of [b.c0, b.cm]) {
        assert.equal(c.gross, b.monthly);
        assert.ok(c.net > 0 && c.net < c.gross, `${ym} ${b.year} 실수령액`);
        assert.equal(c.net, c.gross - c.deductions);
        assert.equal(c.deductions, c.ins + c.tax);
      }
      assert.ok(b.cm.net > b.c0.net, `${ym} ${b.year} 식대가 있으면 더 받는다`);
      assert.equal(b.estimate, Boolean(b.provisional || b.stale || b.assumed));
      if (b.stale) assert.deepEqual(b.provisional_what, []);   // 확인하지 못한 달은 '마지막으로 확인한 값' 한 줄로
    }
    for (const p of g.part) {
      assert.ok(p.cur.net > 0 && p.cur.net < p.cur.monthly);
      assert.ok(p.cur.monthly < g.cur.monthly);
    }
    assert.doesNotThrow(() => JSON.stringify(g));
  }
  // 자료가 다루는 달(supported_until)을 넘으면 확인하지 못한 요율이라고 알린다
  assert.equal(build(ctxOf('2027-07')).cur.stale, '2027-07' > R.supported_until);
  // 2028년 최저임금이 자료에 없으면 직전 값으로 계산하고 '고시 전' 으로 표시한다
  const g28 = build(ctxOf('2028-01'));
  assert.equal(g28.cur.assumed, !R.minimum_wage.some((m) => m.year === 2028));
  assert.equal(g28.cur.estimate, true);
});

test('글에 금액을 손으로 적지 않는다 — 숫자는 모두 모듈 값에서', () => {
  const md = fs.readFileSync(new URL('../guide/minimum-wage-net-pay.md', import.meta.url), 'utf8');
  const body = md.split(/^---$/m).slice(2).join('---');
  // '1,000원 미만을 버린' 은 국민연금 기준소득월액의 끝수 규칙(요율·최저임금에서 나온 금액이 아니다)
  assert.deepEqual((body.match(/\d{1,3}(,\d{3})+원/g) || []).filter((x) => x !== '1,000원'), []);
  assert.ok(md.includes('ex.guides["minimum-wage-net-pay"]'));
  for (const k of ['permalink:', 'title:', 'h1:', 'description:', 'lede:', 'summary:', 'calcs:', 'order: 40', 'updated:']) assert.ok(md.includes(k), k);
});

test('다음 해 최저임금이 자료에 없을 때 — 고시 기한(8월 5일)이 지났는지로 문장을 고른다', () => {
  // 2027-01: 2028년 최저임금은 2027.8.5까지 고시(최저임금법 제8조) — 아직 기한 전
  const jan = build(ctxOf('2027-01'));
  if (jan.next === null) {
    assert.equal(jan.next_deadline, '2027-08-05');
    assert.equal(jan.next_deadline_passed, false);
    // 기한 당일까지는 '아직 고시되지 않았어요', 다음 날부터는 '자료에 들어오지 않았어요'
    assert.equal(build({ ...ctxOf('2027-08'), today: '2027-08-05' }).next_deadline_passed, false);
    assert.equal(build({ ...ctxOf('2027-08'), today: '2027-08-06' }).next_deadline_passed, true);
  }
  // 다음 해 값이 있으면 기한과 관계없이 false(표에 다음 해 열이 있다)
  assert.equal(build(ctxOf('2026-12')).next_deadline_passed, false);
});

test('소득세가 0원인 경계 — 간이세액표에서 가족 1명 금액이 1,000원 이상인 첫 칸(소액부징수)', () => {
  const g = build(ctxOf('2026-12'));
  const row = T.rows.find((r) => r[2] >= 1000);
  assert.deepEqual(row.slice(0, 3), [1060, 1065, 1040]);
  assert.equal(g.tax_free_below, 1_060_000);
  assert.equal(tableTax(1_059_999), 0);
  assert.equal(tableTax(1_060_000), 1_040);
  // 국민연금 2,156,000 × 4.75% = 102,410 — 10원 단위로 떨어져 버린 끝수가 없다
  assert.equal(g.cur.c0.pension_trim, false);
  assert.equal(2_156_000 * 47_500 % 10_000_000, 0);
});

test('정했지만 공포 전인 요율 — 다음 해 문단이 그 단계를 붙인다(rates.json decided[].stage)', () => {
  const g = build(ctxOf('2026-12'));
  const h = E.pick(R.health, '2027-01');
  const d = (h.decided || []).find((x) => x.fields.includes('ltc_ppm') && x.stage);
  assert.equal(g.next.stage_of.ltc_ppm, d ? d.stage : undefined);
  assert.deepEqual(g.cur.stage_of, {});                  // 2026년 요율은 모두 시행 중
  assert.deepEqual(build(ctxOf('2027-07')).cur.stage_of, {});   // 확인하지 못한 달에는 말하지 않는다
});
