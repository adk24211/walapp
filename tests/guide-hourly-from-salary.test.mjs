// 해설 글 guide/hourly-from-salary.md(연봉 30,000,000원은 시급으로 얼마인가요?)의 숫자 — scripts/calc/guides/hourly-from-salary.mjs.
//
// 기대값은 모듈이 부르는 엔진이 아니라 식에서 손으로 계산했다(정수 연산).
//  · 월급 = 연봉 ÷ 12(퇴직금 포함 연봉이면 ÷ 13), 원 미만 버림 — 실수령액 계산기의 규칙(salary.md, ‘퇴직금 포함 연봉’ 칸 안내).
//  · 주 40시간 최저임금 월급 = 시급 × 209시간(최저임금 고시의 월 환산 시간): 2026년 10,320원 × 209 = 2,156,880원,
//    2027년 10,700원 × 209 = 2,236,300원(_data/rates.json, 고용노동부고시 제2025-47호 · 2026.8.5 결정·고시).
//  · 시간당 금액 = 월급 ÷ 209시간, 원 미만 버림. 판정: 월급 ≥ 최저임금 월급이면 이상(최저임금 계산기와 같은 규칙).
//  · 최저임금과 같아지는 연봉 = 최저임금 월급 × 12(퇴직금 포함이면 × 13).
//  · 최저임금에 넣지 않는 돈(최저임금법 제6조 제4항, minimum-wage.md #check): 명절 상여금(한 달을 넘는 간격), 연장근로 수당, 퇴직금 몫.
//  · 고정 연장수당 시간 = 수당 ÷ (기본급 ÷ 209시간 × 1.5)(근로기준법 제56조).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../assets/js/calc/engine.mjs';
import { build } from '../scripts/calc/guides/hourly-from-salary.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const R = read('_data/rates.json');
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = read(`_data/${t.data}.json`);
const ctxOf = (ym, RR = R) => ({ E, R: RR, tables, ym, year: +ym.slice(0, 4), today: `${ym}-01`, label: ym,
  mealNT: RR.income_tax.meal_nontaxable_monthly, examples: {} });

// ── 손계산(엔진을 부르지 않는다) ──
const H = 209;
const monthlyOf = (annual, div = 12) => Math.floor(annual / div);
const perHour = (monthly) => Math.floor(monthly / H);
function judge(hourly, monthly) {
  const min = hourly * H;
  return { ok: monthly >= min, shortfall: Math.max(0, min - monthly), surplus: monthly >= min ? monthly - min : 0 };
}

test('2026-12 — 연봉 30,000,000원 ÷ 12 ÷ 209시간 = 11,961원, 2026·2027년 모두 최저임금 이상', () => {
  const g = build(ctxOf('2026-12'));
  assert.equal(g.ex.annual, 30_000_000);
  assert.equal(g.ex.monthly, 2_500_000);                 // 30,000,000 ÷ 12
  assert.equal(g.ex.per_hour, 11_961);                    // 2,500,000 ÷ 209 = 11,961.72… → 버림
  assert.equal(209 * 11_961 + 151, 2_500_000);
  assert.equal(g.ex.cur.ok, true);
  assert.equal(g.ex.cur.surplus, 2_500_000 - 2_156_880);
  assert.ok(g.next, '2027년 최저임금은 2026.8.5 고시돼 자료에 있다');
  assert.equal(g.ex.next.ok, true);
  assert.equal(g.ex.next.surplus, 2_500_000 - 2_236_300);
  assert.equal(g.ex.cur.hash, 'year=2026&weeklyHours=40&monthlyPay=2500000');
  assert.equal(g.ex.next.hash, 'year=2027&weeklyHours=40&monthlyPay=2500000');
});

test('2026-12 — 최저임금과 같아지는 연봉: 최저임금 월급 × 12, 퇴직금 포함이면 × 13', () => {
  const g = build(ctxOf('2026-12'));
  assert.equal(g.cur.hourly, 10_320);
  assert.equal(g.cur.hours, 209);
  assert.equal(g.cur.monthly, 2_156_880);                 // 10,320 × 209
  assert.equal(g.cur.annual12, 25_882_560);               // 2,156,880 × 12
  assert.equal(g.cur.annual13, 28_039_440);               // 2,156,880 × 13
  assert.equal(g.next.hourly, 10_700);
  assert.equal(g.next.monthly, 2_236_300);                // 10,700 × 209
  assert.equal(g.next.annual12, 26_835_600);
  assert.equal(g.next.annual13, 29_071_900);
  assert.equal(g.cur.annual13 - g.cur.annual12, g.cur.monthly);
  // 경계: 그 연봉이면 이상, 1원 적으면 미만(월급의 원 미만을 버리므로)
  for (const b of [g.cur, g.next]) {
    for (const div of [12, 13]) {
      const a = div === 12 ? b.annual12 : b.annual13;
      assert.equal(judge(b.hourly, monthlyOf(a, div)).ok, true, `${b.year} ÷ ${div}`);
      assert.equal(judge(b.hourly, monthlyOf(a - 1, div)).ok, false, `${b.year} ÷ ${div} − 1원`);
    }
    assert.equal(b.per_hour_at_break, b.hourly);
  }
});

test('2026-12 — 연봉 24,000,000원~36,000,000원 표가 손계산과 같다', () => {
  const g = build(ctxOf('2026-12'));
  assert.deepEqual(g.rows.map((r) => r.annual), [24_000_000, 25_000_000, 26_000_000, 27_000_000, 28_000_000, 30_000_000, 33_000_000, 36_000_000]);
  for (const r of g.rows) {
    const m = monthlyOf(r.annual);
    assert.equal(r.monthly, m, `${r.annual} 월급`);
    assert.equal(r.per_hour, perHour(m), `${r.annual} 시간당`);
    assert.deepEqual({ ok: r.cur.ok, shortfall: r.cur.shortfall, surplus: r.cur.surplus }, judge(10_320, m), `${r.annual} 2026`);
    assert.deepEqual({ ok: r.next.ok, shortfall: r.next.shortfall, surplus: r.next.surplus }, judge(10_700, m), `${r.annual} 2027`);
    assert.equal(r.salary_hash, `basis=year&amount=${r.annual}`);
    // 시간당 금액끼리 견줘도 같은 판정(시간당 금액은 원 미만 버림)
    assert.equal(r.per_hour >= 10_320, r.cur.ok);
    assert.equal(r.per_hour >= 10_700, r.next.ok);
  }
  const row = (a) => g.rows.find((r) => r.annual === a);
  // 손으로 확인한 값
  assert.equal(row(24_000_000).per_hour, 9_569);                  // 2,000,000 ÷ 209
  assert.equal(row(24_000_000).cur.shortfall, 156_880);          // 2,156,880 − 2,000,000
  assert.equal(row(25_000_000).monthly, 2_083_333);               // 25,000,000 ÷ 12 = 2,083,333.33…
  assert.equal(row(26_000_000).monthly, 2_166_666);
  assert.equal(row(26_000_000).per_hour, 10_366);
  assert.equal(row(26_000_000).cur.ok, true);                     // 2,166,666 ≥ 2,156,880
  assert.equal(row(26_000_000).next.shortfall, 69_634);           // 2,236,300 − 2,166,666
  assert.equal(row(27_000_000).next.ok, true);                    // 2,250,000 ≥ 2,236,300
  assert.equal(row(36_000_000).per_hour, 14_354);                 // 3,000,000 ÷ 209
  // 2026년엔 이상, 2027년 1월부터 미만이 되는 연봉
  assert.deepEqual(g.flip, [26_000_000]);
  assert.equal(g.first_ok_cur, 26_000_000);
  assert.equal(g.first_ok_next, 27_000_000);
});

test('2026-12 — 연봉 30,000,000원이 짜인 모양에 따라(퇴직금 포함·명절 상여금·고정 연장수당)', () => {
  const g = build(ctxOf('2026-12'));
  assert.deepEqual(g.cases.map((c) => c.key), ['plain', 'sev', 'bonus', 'ot']);
  // 퇴직금 포함: 30,000,000 ÷ 13 = 2,307,692.3… → 2,307,692원, ÷ 209 → 11,041원
  assert.equal(g.sev.monthly, 2_307_692);
  assert.equal(g.sev.per_hour, 11_041);
  assert.deepEqual({ ok: g.sev.cur.ok, shortfall: g.sev.cur.shortfall, surplus: g.sev.cur.surplus }, judge(10_320, 2_307_692));
  assert.deepEqual({ ok: g.sev.next.ok, shortfall: g.sev.next.shortfall, surplus: g.sev.next.surplus }, judge(10_700, 2_307_692));
  assert.equal(g.sev.salary_hash, 'basis=year&amount=30000000&severanceIncluded=1');
  // 명절 상여금 2,000,000원(설·추석 1,000,000원씩)은 빼고 ÷ 12: 28,000,000 ÷ 12 = 2,333,333원 → 11,164원
  assert.equal(g.bonus.bonus, 2_000_000);
  assert.equal(g.bonus.bonus_each * g.bonus.bonus_times, g.bonus.bonus);
  assert.equal(g.bonus.monthly, 2_333_333);
  assert.equal(g.bonus.per_hour, 11_164);
  assert.equal(g.bonus.cur.ok && g.bonus.next.ok, true);
  // 고정 연장수당 300,000원: 기본급 2,500,000 − 300,000 = 2,200,000원 → 10,526원.
  // 2026년 이상(2,200,000 ≥ 2,156,880), 2027년 미만 — 2,236,300 − 2,200,000 = 36,300원 부족
  assert.equal(g.ot.gross, 2_500_000);
  assert.equal(g.ot.ot, 300_000);
  assert.equal(g.ot.base, 2_200_000);
  assert.equal(g.ot.monthly, 2_200_000);
  assert.equal(g.ot.per_hour, 10_526);
  assert.equal(g.ot.cur.ok, true);
  assert.equal(g.ot.cur.surplus, 43_120);
  assert.equal(g.ot.next.ok, false);
  assert.equal(g.ot.next.shortfall, 36_300);
  // 몇 시간분: 300,000 ÷ (2,200,000 ÷ 209 × 1.5) = 300,000 × 209 × 2 ÷ (2,200,000 × 3) = 19시간
  assert.equal(300_000 * 209 * 2 / (2_200_000 * 3), 19);
  assert.equal(g.ot.ot_hours, 19);
  assert.equal(g.ot.ot_hours_exact, true);
  assert.equal(g.ot.std_hours, 209);
  assert.equal(g.ex.per_hour - g.ot.per_hour, 1_435);
});

test('2027-01·2027-07 — 2028년 최저임금이 자료에 없으면 다음 해 열이 빠지고, 2027년 값으로 판정한다', () => {
  const has2028 = R.minimum_wage.some((m) => m.year === 2028);
  for (const ym of ['2027-01', '2027-07']) {
    const g = build(ctxOf(ym));
    assert.equal(g.cur.year, 2027);
    assert.equal(g.cur.hourly, 10_700);
    assert.equal(g.cur.assumed, false);
    assert.equal(g.cur.annual12, 26_835_600);
    assert.equal(g.next === null, !has2028, ym);
    assert.equal(g.next_maybe_decided, false, ym);         // 8월 5일 전에는 '아직 정해지지 않음'
    if (!has2028) {
      assert.deepEqual(g.flip, []);
      assert.equal(g.first_ok_next, null);
      for (const r of [...g.rows, ...g.cases]) assert.equal(r.next, null);
    }
    const row = (a) => g.rows.find((r) => r.annual === a);
    assert.equal(row(26_000_000).cur.ok, false);
    assert.equal(row(26_000_000).cur.shortfall, 69_634);
    assert.equal(g.ot.cur.shortfall, 36_300);
    assert.equal(g.ex.cur.hash, 'year=2027&weeklyHours=40&monthlyPay=2500000');
  }
});

test('2027-09·2028-01 — 다음 해가 자료에 없을 때의 표시, 올해 값이 없으면 직전 해 시급(assumed)', () => {
  const has2028 = R.minimum_wage.some((m) => m.year === 2028);
  const g9 = build(ctxOf('2027-09'));
  assert.equal(g9.next_maybe_decided, !has2028);           // 8월 이후 자료에 없으면 '이미 고시됐을 수 있음'
  const g28 = build(ctxOf('2028-01'));
  assert.equal(g28.cur.year, 2028);
  assert.equal(g28.cur.assumed, !has2028);
  if (!has2028) {
    assert.equal(g28.cur.used_year, 2027);
    assert.equal(g28.cur.hourly, 10_700);
    assert.equal(g28.next, null);
  }
  // 어느 달이든 시간당 금액은 연봉에서만 나온다
  assert.equal(g28.ex.per_hour, 11_961);
});

test('다음 해 최저임금이 자료에 들어오면(가상 2028년 11,000원) 그 해 열과 판정이 바뀌는 연봉이 생긴다', () => {
  const RR = { ...R, minimum_wage: [...R.minimum_wage.filter((m) => m.year !== 2028), { year: 2028, hourly: 11_000, basis: '시험용 가상 값' }] };
  const g = build(ctxOf('2027-12', RR));
  assert.equal(g.next.year, 2028);
  assert.equal(g.next.monthly, 11_000 * 209);              // 2,299,000원
  assert.equal(g.next.annual12, 2_299_000 * 12);           // 27,588,000원
  // 2027년엔 이상, 2028년엔 미만: 27,000,000원(2,250,000원) — 2,236,300 ≤ 2,250,000 < 2,299,000
  assert.deepEqual(g.flip, [27_000_000]);
  for (const r of g.rows) assert.deepEqual({ ok: r.next.ok, shortfall: r.next.shortfall, surplus: r.next.surplus }, judge(11_000, r.monthly));
  // 고정 연장수당 예는 두 해 모두 미만
  assert.equal(g.ot.cur.ok, false);
  assert.equal(g.ot.next.shortfall, 2_299_000 - 2_200_000);
});

test('2026-12·2027-01·2027-07·2028-01 빌드 — 던지지 않고 값이 말이 된다', () => {
  for (const ym of ['2026-12', '2027-01', '2027-07', '2027-09', '2028-01']) {
    const g = build(ctxOf(ym));
    assert.ok(g.cur.hourly > 0 && g.cur.monthly === g.cur.hourly * 209, ym);
    for (const r of g.rows) {
      assert.ok(r.per_hour > 0 && r.monthly > 0, ym);
      assert.equal(r.cur.ok, r.monthly >= g.cur.monthly, ym);
    }
    // 연봉이 늘면 시간당 금액도 늘고, 이상이 된 뒤에는 미만으로 돌아가지 않는다
    for (let i = 1; i < g.rows.length; i++) {
      assert.ok(g.rows[i].per_hour > g.rows[i - 1].per_hour, ym);
      if (g.rows[i - 1].cur.ok) assert.ok(g.rows[i].cur.ok, ym);
    }
    assert.ok(JSON.stringify(g).length > 0);
  }
});

test('글에 금액을 손으로 적지 않는다 — 숫자는 모두 모듈 값에서', () => {
  const md = fs.readFileSync(new URL('../guide/hourly-from-salary.md', import.meta.url), 'utf8');
  const [, fm] = md.split(/^---$/m);
  const body = md.split(/^---$/m).slice(2).join('---');
  assert.deepEqual(body.match(/\d{1,3}(,\d{3})+원/g) || [], []);
  assert.ok(md.includes('site.data.examples.guides["hourly-from-salary"]'));
  for (const k of ['permalink:', 'title:', 'h1:', 'description:', 'lede:', 'summary:', 'calcs: [minimum, salary]', 'order: 60', 'updated:']) assert.ok(md.includes(k), k);
  // front matter 의 금액(제목의 질문, 설명의 연봉 범위)은 모듈의 입력과 같아야 한다
  const g = build(ctxOf('2026-12'));
  const w = (n) => `${n.toLocaleString('en-US')}원`;
  assert.ok(fm.includes(`h1: 연봉 ${w(g.ex.annual)}은`), 'h1 의 연봉');
  assert.ok(fm.includes(`연봉 ${w(g.rows[0].annual)}~${w(g.rows[g.rows.length - 1].annual)}`), 'description 의 연봉 범위');
  // 만·억 표기를 쓰지 않는다(scripts/check_amounts.mjs ③)
  assert.equal(/\d\s?(만|억)\s?원/.test(md), false);
});
