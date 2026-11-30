// /changes/ 페이지 자료(scripts/calc/changes.mjs → _data/changes.json) 검사 — node --test tests/
//
// 이 페이지는 '무엇이 확정됐고 무엇이 추진 중인지' 를 말한다. 그래서 두 가지를 기계가 본다.
//  · 상태(확정·추진 중·발표 전·적용)가 rates.json 의 기간·provisional·pending·decided 에서 나오고,
//    날짜가 지나면 저절로 바뀌는가(2026년 11월, 2027년 1월, 2027년 8월에 빌드했다고 치고 본다)
//  · 화면에 나오는 줄마다 근거(basis)와 확인한 자료(checked)가 있는가. '발표 전' 이 아닌 줄은
//    무언가를 주장하므로 확인 자료가 반드시 있어야 한다.
// 연봉별 차이의 기대값은 엔진이 아니라 손으로 푼 값이다(아래 주석).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildChanges, STATUS } from '../scripts/calc/changes.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const T = JSON.parse(fs.readFileSync(new URL('../_data/withholding_2026_03.json', import.meta.url)));
const tables = { withholding_2026_03: T };
const at = (today) => buildChanges({ R, tables, today });
const item = (C, key) => C.items.find((i) => i.key === key);

test('2026년 11월 빌드 — 2027년 1월을 예고하고, 항목마다 상태가 자료에서 나온다', () => {
  const C = at('2026-11-30');
  assert.equal(C.year, 2027);
  assert.equal(C.mode, 'upcoming');
  assert.equal(C.title, '2027년 1월부터 바뀌는 월급·4대보험');
  assert.equal(C.before_ym, '2026-12');
  assert.equal(C.after_ym, '2027-01');

  const p = item(C, 'pension_rate');
  assert.equal(p.status, STATUS.decided);
  assert.equal(p.from, 95000); assert.equal(p.to, 100000);
  assert.equal(p.effective, '2027-01-01');
  assert.equal(p.decided_on, '2025-03-20');

  const h = item(C, 'health_rate');
  assert.equal(h.status, STATUS.decided);
  assert.equal(h.same, true);
  assert.equal(h.decided_on, '2026-09-08');

  const l = item(C, 'ltc_rate');
  assert.equal(l.status, STATUS.decided);
  assert.equal(l.from, 9448); assert.equal(l.to, 9994);
  assert.equal(l.decided_on, '2026-10-30');
  assert.equal(l.from_of_health, '13.14'); assert.equal(l.to_of_health, '13.90');

  // 보수월액 상·하한은 2027-01 항목이 있지만 provisional — 아직 발표 전
  const hb = item(C, 'health_band');
  assert.equal(hb.status, STATUS.unknown);
  assert.equal(hb.to, null);
  assert.deepEqual(hb.from, { floor: 280528, ceiling: 127725730 });

  // 고용보험: 0.9% 그대로 계산하고, 1.0% 안이 추진 중
  const e = item(C, 'employment_rate');
  assert.equal(e.status, STATUS.pending);
  assert.equal(e.from, 9000); assert.equal(e.to, null);
  assert.equal(e.proposed, 10000);
  assert.equal(e.proposed_on, '2026-09-01');

  const mw = item(C, 'min_wage');
  assert.equal(mw.status, STATUS.decided);
  assert.equal(mw.from, 10320); assert.equal(mw.to, 10700);
  assert.equal(mw.decided_on, '2026-07-14');

  // 구직급여 하한 = 최저임금 × 80% × 8시간 → 10,320원이면 66,048원, 10,700원이면 68,480원
  const uf = item(C, 'ui_floor');
  assert.equal(uf.status, STATUS.decided);
  assert.equal(uf.from, 66048); assert.equal(uf.to, 68480);
  assert.equal(item(C, 'ui_cap').status, STATUS.pending);
  assert.equal(item(C, 'ui_cap').floor_over_cap, true);   // 2027년 하한이 지금 상한보다 높다
  assert.equal(item(C, 'ui_cap').floor_is_next, true);

  // 2027년 7월 국민연금 기준소득월액은 아직 자료에 없다
  const pb = item(C, 'pension_band');
  assert.equal(pb.status, STATUS.unknown);
  assert.equal(pb.effective, '2027-07-01');
  assert.deepEqual(pb.from, { floor: 410000, ceiling: 6590000 });

  // 법령 밖 일정(milestones)
  assert.equal(item(C, 'employment_coverage').status, STATUS.pending);
  assert.equal(item(C, 'health_premium_cap').status, STATUS.pending);
  assert.equal(item(C, 'hourly_leave').status, STATUS.decided);

  // 묶음은 정해진 순서로, 빈 묶음 없이
  const order = [STATUS.applied, STATUS.decided, STATUS.pending, STATUS.unknown];
  const seen = C.groups.map((g) => g.status);
  assert.deepEqual(seen, order.filter((s) => seen.includes(s)));
  for (const g of C.groups) assert.ok(g.items.length > 0);
  assert.equal(C.groups.reduce((n, g) => n + g.items.length, 0), C.items.length);
});

test('연봉별 실수령액 차이 — 2026년 12월 요율과 2027년 1월 요율을 엔진으로 계산', () => {
  const C = at('2026-11-30');
  const byAnnual = Object.fromEntries(C.salary.rows.map((r) => [r.annual, r]));
  assert.deepEqual(C.salary.rows.map((r) => r.annual), [30_000_000, 40_000_000, 50_000_000, 70_000_000, 100_000_000]);
  // 연봉 3,000만 원, 비과세 20만 원 → 과세 2,300,000원
  //   국민연금 2,300,000 × 4.75% = 109,250 → 5% = 115,000 (+5,750)
  //   건강 2,300,000 × 7.19% = 165,370 → 반 82,685 → 82,680. 장기요양 82,680 × 9448/71900 = 10,864.6 → 10,860,
  //   × 9994/71900 = 11,492.4 → 11,490 (+630). 합계 6,380원 더 빠진다
  assert.equal(byAnnual[30_000_000].diff.net, -6380);
  assert.equal(byAnnual[30_000_000].diff.pension, -5750);
  assert.equal(byAnnual[30_000_000].diff.ltc, -630);
  assert.equal(byAnnual[30_000_000].diff.tax, 0);
  assert.equal(byAnnual[50_000_000].diff.net, -11010);
  // 연봉 1억 원: 국민연금은 상한 6,590,000원 × 0.25%p = 16,475 → 10원 미만 버림 차이 16,480
  assert.equal(byAnnual[100_000_000].diff.pension, -16480);
  assert.equal(byAnnual[100_000_000].diff.net, -18700);
  // 바뀐 줄만 표의 칸이 된다
  assert.deepEqual(C.salary.lines, ['pension', 'ltc']);
  // 추진 중인 고용보험 1.0% 안이 확정되면 더 빠지는 돈(과세 급여 × 0.1%p, 10원 미만 버림)
  assert.ok(C.salary.scenario);
  assert.deepEqual(C.salary.scenario.items.map((s) => [s.key, s.from, s.proposed]), [['employment_rate', 9000, 10000]]);
  assert.equal(byAnnual[30_000_000].scenario_extra, -2300);
  assert.equal(byAnnual[50_000_000].scenario_extra, -3970);
  // 1억 원: 과세 8,133,333원 × 0.9% = 73,199.99 → 73,190, × 1.0% = 81,333.33 → 81,330. 차이 8,140원
  assert.equal(byAnnual[100_000_000].scenario_extra, -8140);
  // 계산기 기본값(연봉 4,000만 원)과 같은 엔진: 1월 값은 2027-01 로 계산한 실수령액
  assert.equal(byAnnual[40_000_000].after.net + 0, byAnnual[40_000_000].before.net + byAnnual[40_000_000].diff.net);
});

test('최저임금·실업급여 — 그만두는 날이 해를 넘기면 하한이 바뀐다', () => {
  const C = at('2026-11-30');
  assert.equal(C.minimum.before_year, 2026);
  assert.equal(C.minimum.after_year, 2027);
  assert.equal(C.minimum.after_decided, true);
  const h40 = C.minimum.rows.find((r) => r.weeklyHours === 40);
  assert.equal(h40.hours, 209);
  assert.equal(h40.before, 2156880);   // 고용노동부 발표 월 환산액
  assert.equal(h40.after, 2236300);

  const u = C.unemployment;
  assert.equal(u.before_day, '2026-12-31');
  assert.equal(u.after_day, '2027-01-01');
  const low = u.cases.find((c) => c.key === 'low');
  assert.equal(low.before.daily, 66048); assert.equal(low.after.daily, 68480);
  assert.equal(low.before.total, 66048 * 180); assert.equal(low.after.total, 68480 * 180);
  // 2027년 하한(68,480원)이 2026년 상한(68,100원)보다 높아 월급이 많던 사람도 하한을 받는다
  const high = u.cases.find((c) => c.key === 'high');
  assert.equal(high.before.daily, 68100);
  assert.equal(high.after.daily, 68480);
  assert.equal(high.after.rule, 'floor-over-cap');
});

test('2027년 1월 빌드 — 같은 주소가 바뀐 것을 말하고, 확정된 줄은 적용으로 바뀐다', () => {
  const C = at('2027-01-01');
  assert.equal(C.year, 2027);
  assert.equal(C.mode, 'applied');
  assert.equal(C.title, '2027년 1월에 바뀐 월급·4대보험');
  assert.equal(item(C, 'pension_rate').status, STATUS.applied);
  assert.equal(item(C, 'min_wage').status, STATUS.applied);
  // 발표되지 않은 것은 날짜가 지나도 '적용' 이 되지 않는다
  assert.equal(item(C, 'employment_rate').status, STATUS.pending);
  assert.equal(item(C, 'health_band').status, STATUS.unknown);
  // 7월 것과 6월 10일 시행 법은 아직 적용 전
  assert.equal(item(C, 'pension_band').status, STATUS.unknown);
  assert.equal(item(C, 'hourly_leave').status, STATUS.decided);
  // 연봉별 차이는 같은 두 달을 비교한다
  assert.equal(C.salary.rows.find((r) => r.annual === 30_000_000).diff.net, -6380);
  // 다음 해(2028년)에 이미 정해진 것 — 국민연금 10.5%
  assert.ok(C.next);
  assert.equal(C.next.year, 2028);
  const np = C.next.items.find((i) => i.key === 'pension_rate');
  assert.equal(np.status, STATUS.decided);
  assert.equal(np.to, 105000);
  assert.ok(C.next.items.every((i) => i.status === STATUS.decided));
});

test('2027년 8월 빌드 — 다음 해(2028년)로 넘어가고, 자료에 없는 것은 발표 전이라고 말한다', () => {
  const C = at('2027-08-01');
  assert.equal(C.year, 2028);
  assert.equal(C.mode, 'upcoming');
  assert.equal(C.title, '2028년 1월부터 바뀌는 월급·4대보험');
  const p = item(C, 'pension_rate');
  assert.equal(p.status, STATUS.decided);
  assert.equal(p.from, 100000); assert.equal(p.to, 105000);
  for (const k of ['health_rate', 'ltc_rate', 'health_band', 'min_wage', 'ui_floor', 'pension_band']) {
    assert.equal(item(C, k).status, STATUS.unknown, k);
  }
  // 2028년 항목은 없지만 2027년 정부안이 자료에서 아직 추진 중이면 '미발표' 가 아니라 '추진 중' 이라고 이어 말한다
  assert.equal(item(C, 'employment_rate').status, STATUS.pending);
  assert.equal(item(C, 'employment_rate').carried, true);
  assert.equal(item(C, 'ui_cap').status, STATUS.pending);
  // 2028년 하한은 아직 모르므로 '2028년 1월 이후 하한' 이라고 말하지 않는다
  assert.equal(item(C, 'ui_cap').floor_is_next, false);
  assert.equal(C.minimum.after_decided, false);
  assert.equal(C.minimum.deadline, '2027-08-05');
  assert.equal(C.minimum.deadline_passed, false);
  assert.deepEqual(C.salary.undecided, ['건강보험료율', '장기요양보험료율', '건강보험 보수월액 상한과 하한', '고용보험료율']);
  // 고시 기한이 지났는데 자료에 아직 없으면 그렇다고 말할 수 있게
  const late = at('2027-08-20');
  assert.equal(late.minimum.deadline_passed, true);
  const ev = late.calendar.find((e) => e.key === 'min_wage_notice');
  assert.equal(ev.target_year, 2028);
  assert.equal(ev.target_deadline_passed, true);
  // 2027년에 날짜가 있는 일정은 2028년 표에 다시 나오지 않는다(확정된 것). 추진 중인데 날짜가 지난 것은 남는다
  assert.equal(item(C, 'hourly_leave'), undefined);
  assert.ok(item(C, 'employment_coverage'));
  assert.equal(C.next, null);
});

test('화면에 나오는 줄마다 근거와 확인 자료가 있다(2026.11 · 2027.1 · 2027.8 · 2027.12)', () => {
  for (const today of ['2026-11-30', '2027-01-01', '2027-08-01', '2027-12-31']) {
    const C = at(today);
    const rows = [...C.items, ...(C.next ? C.next.items : [])];
    for (const r of rows) {
      const ctx = `${today} ${r.key} ${r.status}`;
      assert.ok(Object.values(STATUS).includes(r.status), ctx);
      if (r.status !== STATUS.unknown || r.backed) {
        assert.ok(r.basis && r.basis.length > 5, `근거 없음: ${ctx}`);
      }
      if (r.status !== STATUS.unknown) {
        assert.ok(Array.isArray(r.checked) && r.checked.length > 0, `확인 자료 없음: ${ctx}`);
        for (const u of r.checked) assert.match(u, /^https:\/\//, ctx);
      }
      if (r.status === STATUS.decided || r.status === STATUS.applied) {
        assert.match(r.decided_on || r.effective, /^\d{4}-\d{2}(-\d{2})?$/, `정해진 날 없음: ${ctx}`);
      }
    }
  }
});

test('rates.json — 발표 전 값(provisional)은 무엇이 남았는지(pending), 2027년 이후 확정 값은 언제 정해졌는지(decided)를 적는다', () => {
  const lists = { pension_rate: ['total_ppm'], pension_band: ['floor', 'ceiling'], health: ['rate_ppm', 'ltc_ppm', 'base_floor', 'base_ceiling'],
    employment: ['employee_ppm'], unemployment: ['daily_cap'] };
  for (const [k, fields] of Object.entries(lists)) {
    for (const p of R[k]) {
      const ctx = `${k} ${p.from}`;
      const pend = (p.pending || []).flatMap((x) => x.fields);
      assert.equal(Boolean(p.provisional), pend.length > 0, `provisional 과 pending 이 어긋남: ${ctx}`);
      for (const x of p.pending || []) {
        assert.ok([STATUS.pending, STATUS.unknown].includes(x.status), ctx);
        for (const f of x.fields) assert.ok(fields.includes(f), `${ctx}: ${f}`);
        if (x.proposed) for (const f of Object.keys(x.proposed)) assert.ok(x.fields.includes(f), `${ctx}: 안의 ${f}`);
      }
      if (p.from >= '2027-01') {
        const dec = (p.decided || []).flatMap((x) => x.fields);
        for (const f of fields) {
          if (pend.includes(f)) continue;
          assert.ok(dec.includes(f), `${ctx}: ${f} 를 언제 정했는지(decided) 없음`);
        }
      }
    }
  }
  for (const m of R.minimum_wage) if (m.year >= 2027) assert.ok(m.decided?.[0]?.on, `minimum_wage ${m.year}`);
  for (const m of R.milestones) {
    assert.ok([STATUS.decided, STATUS.pending, STATUS.unknown].includes(m.status), m.key);
    assert.ok(m.title && m.what && m.basis, m.key);
    assert.ok(m.checked?.length > 0, m.key);
  }
});

test('월급이 달라지는 달 — 해마다 돌아오는 날을 오늘 기준 다음 날짜로', () => {
  const C = at('2026-11-30');
  const ev = Object.fromEntries(C.calendar.map((e) => [e.key, e]));
  assert.equal(ev.new_year.next, '2027-01-01');
  assert.equal(ev.year_end_tax.next, '2027-02');
  assert.equal(ev.health_settle.next, '2027-04');
  assert.equal(ev.pension_band.next, '2027-07-01');
  assert.equal(ev.min_wage_notice.next, '2027-08-05');
  assert.equal(ev.min_wage_notice.target_year, 2028);
  assert.equal(ev.min_wage_notice.target_decided, false);
  assert.equal(ev.min_wage_notice.target_deadline, '2027-08-05');
  assert.equal(ev.min_wage_notice.target_deadline_passed, false);
  assert.equal(ev.min_wage_notice.last.year, 2027);
  assert.equal(ev.tax_table.last.from, '2026-03');
  // 2026년 7월 상한 637만 → 659만 원: 상한을 넘는 월급이면 국민연금이 (6,590,000 − 6,370,000) × 4.75% = 10,450원 늘었다
  assert.equal(ev.pension_band.current.from, '2026-07');
  assert.equal(ev.pension_band.high_delta, 10450);
  // 달 순서
  const months = C.calendar.map((e) => e.month);
  assert.deepEqual(months, [...months].sort((a, b) => a - b));
  // 1월 1일에 빌드하면 '다음 1월 1일' 은 이듬해
  assert.equal(Object.fromEntries(at('2027-01-01').calendar.map((e) => [e.key, e])).new_year.next, '2028-01-01');
});
