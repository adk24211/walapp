// 정확성 재검증(2026-12-01) 3 — 근거·날짜·상태 표시와 법령 설명이 다시 틀리지 않게.
//
// 금액 계산식은 바꾸지 않았다. 여기서는 '누가 언제 정했는지', '아직 정해지지 않은 것이 무엇인지', 판례·법령 문장을 본다.
// 기대값의 출처(주석에도 적었다):
//  · 국민연금: 법률 제20903호(2025.3.20 국회 의결, 2025.4.2 공포, 2026.1.1 시행). 2026~2032년 해마다 요율은 부칙 제4조,
//    2033년 13%는 제88조 제3항 — law.go.kr/LSW/nwRvsLsInfoR.do?lsiSeq=270511
//  · 최저임금: 최저임금법 제8조 제1항 — 고용노동부장관이 8월 5일까지 결정. 2027년분은 2026.7.14 최저임금위원회 의결,
//    2026.8.5 고용노동부 결정·고시(moel.go.kr news_seq=19659). 2026년분은 고용노동부고시 제2025-47호(2025.8.5).
//    2025년분 '제2024-46호' 는 원문으로 확인하지 못해 번호를 뺀다
//  · 건강보험료 하한: 보건복지부 부과체계 개편안(2026.7.23 건강보험정책심의위원회 소위원회 보고) — 하한을 최저임금에 연동,
//    2027.1~2028.12 인상분 절반, 2029.1 전액. 확정 아님(세계일보 20260726501049, 이코노미스트 ecn202607260008)
//  · 구직급여 주 6일 지급: 2026.9.1 고용보험위원회 제도개편 방안 — 법률 개정 필요, 2026-12-01 현재 국회 통과 보도 없음
//  · 장기요양 0.9994%: 2026.10.30 장기요양위원회 의결. 효력은 노인장기요양보험법 시행령 제4조 개정으로 생긴다(공포 미확인)
//  · 고용보험료 부과: 2026년까지 전년도 보수로 정한 월평균보수 × 요율, 다음 해 보수총액 신고로 정산(징수법 제16조의3).
//    2027.1.1부터 해당 연도 월 보수(징수법 개정 법률 제21472호, 2026.3.17 공포)
//  · 퇴직금 분할 약정: 대법원 2010.5.20 선고 2007다90760 전원합의체(부당이득 반환, 퇴직금채권 1/2 초과분만 상계),
//    대법원 2012.12.13 선고 2012다77006(실질적인 분할 약정이 있을 때만)
//  · 통상임금: 대법원 2024.12.19 선고 2020다247190·2023다302838 전원합의체(재직 조건·근무일수 조건 상여금, 고정성 폐기)
//  · 기본공제대상자 나이: 소득세법 제50조 제1항(직계존속 60세 이상, 직계비속 20세 이하, 장애인은 나이 무관)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as V from '../assets/js/calc/views.mjs';
import { buildChanges, STATUS } from '../scripts/calc/changes.mjs';
import { homeProvisional } from '../scripts/calc/examples.mjs';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url)));
const text = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const LIVE = read('_data/rates.json');
// 상태를 보는 검사는 2026-12-01 의 얼린 자료로 한다(매일 루틴이 새 발표를 넣어도 깨지지 않게 — tests/fixtures/README.md)
const FIX = read('tests/fixtures/rates-2026-12-01.json');
const T = read('_data/withholding_2026_03.json');
const tables = { withholding_2026_03: T };
const item = (C, key) => C.items.find((i) => i.key === key);

// ── 1. 국민연금: 정한 날은 공포일, 근거는 부칙 제4조 ───────────────────────────
test('국민연금 2026~2028년 요율 — 근거는 법률 제20903호 부칙 제4조, 정한 날은 공포일(2025.4.2)', () => {
  for (const R of [LIVE, FIX]) {
    for (const p of R.pension_rate.filter((x) => x.from >= '2026-01')) {
      assert.match(p.basis, /부칙 제4조/, `${p.from}: ${p.basis}`);
      assert.match(p.basis, /제20903호/, p.from);
      assert.doesNotMatch(p.basis, /2025\.3\.20 개정/, p.from);   // 3.20 은 국회 의결일이지 개정(공포)일이 아니다
      for (const d of p.decided || []) {
        assert.equal(d.on, '2025-04-02', p.from);
        assert.match(d.by, /공포/, p.from);
      }
    }
    // 2025년 9% 는 제88조 그대로
    assert.match(R.pension_rate.find((x) => x.from === '2025-01').basis, /제88조/);
    // 새해 달력의 근거에도 부칙을 적는다
    assert.match(R.pay_calendar.find((e) => e.key === 'new_year').basis, /부칙 제4조/);
  }
  const C = buildChanges({ R: FIX, tables, today: '2026-12-01' });
  assert.equal(item(C, 'pension_rate').decided_on, '2025-04-02');
});

// ── 2. 최저임금: 결정·고시는 고용노동부(8.5), 위원회 의결(7.14)은 경과로만 ──────────
test('2027년 최저임금은 2026.8.5 고용노동부 결정·고시로 정해졌다(7.14 위원회 의결은 근거 문구에)', () => {
  for (const R of [LIVE, FIX]) {
    const m27 = R.minimum_wage.find((m) => m.year === 2027);
    assert.equal(m27.decided[0].on, '2026-08-05');
    assert.match(m27.decided[0].by, /고용노동부/);
    assert.match(m27.basis, /2026\.7\.14/);
    assert.match(m27.basis, /2026\.8\.5/);
    assert.ok(m27.checked.some((u) => /moel\.go\.kr/.test(u)), '고시 보도자료');
    assert.match(R.minimum_wage.find((m) => m.year === 2026).basis, /제2025-47호/);
    assert.doesNotMatch(R.minimum_wage.find((m) => m.year === 2025).basis, /제2024-46호/);   // 원문으로 확인하지 못한 번호
  }
  const C = buildChanges({ R: FIX, tables, today: '2026-12-01' });
  assert.equal(item(C, 'min_wage').decided_on, '2026-08-05');
  assert.match(item(C, 'min_wage').decided_by, /고용노동부/);
  // 구직급여 하한은 최저임금을 따른다 — 같은 날, 같은 기관
  assert.equal(item(C, 'ui_floor').decided_on, '2026-08-05');
  const ev = C.calendar.find((e) => e.key === 'min_wage_notice');
  assert.equal(ev.last.on, '2026-08-05');
  assert.match(ev.last.by, /고용노동부/);
});

// ── 3. 2027년 건강보험료 하한·상한: 하한 연동 안은 추진 중, 고시는 아직 ──────────────
test('2027년 건강보험료 하한은 개편안이 추진 중(2026.7.23), 상한·하한 고시는 아직 — /changes/ 는 추진 중으로 말한다', () => {
  for (const R of [LIVE, FIX]) {
    const h27 = R.health.find((p) => p.from === '2027-01');
    const floor = h27.pending.find((x) => x.fields.includes('premium_floor'));
    const ceil = h27.pending.find((x) => x.fields.includes('premium_ceiling'));
    assert.equal(floor.status, '추진 중');
    assert.equal(floor.on, '2026-07-23');
    assert.match(floor.by, /보건복지부/);
    assert.match(floor.what, /최저임금/);
    assert.equal(ceil.status, '미발표');   // 상한 40배 안은 시행 시기가 없어 2027년 상한의 안이 아니다(milestone 으로 따로)
  }
  const C = buildChanges({ R: FIX, tables, today: '2026-12-01' });
  const hb = item(C, 'health_band');
  assert.equal(hb.status, STATUS.pending);
  assert.equal(hb.proposed_on, '2026-07-23');
  assert.equal(hb.also_unannounced, true);    // 고시도 아직이라고 함께 말한다
  assert.deepEqual(hb.from, { floor: 20160, ceiling: 9183480 });
  assert.equal(hb.to, null);
  // 상한 40배 안의 '시행 시기도 정해지지 않았어요' 는 그대로 둔다(보도에도 시행 시기가 없다)
  const cap = FIX.milestones.find((m) => m.key === 'health_premium_cap');
  assert.match(cap.what, /시행 시기도 정해지지 않았어요/);
});

// ── 4. 구직급여 주 6일 지급 개편안(추진 중) ──────────────────────────────────────
test('구직급여를 주 6일 기준으로 주는 개편안이 추진 중으로 자료에 있다', () => {
  for (const R of [LIVE, FIX]) {
    const m = R.milestones.find((x) => x.key === 'ui_six_day');
    assert.ok(m, 'ui_six_day');
    assert.equal(m.status, '추진 중');
    assert.equal(m.on, '2026-09-01');
    assert.match(m.what, /주 6일/);
    assert.match(m.what, /법/);
    assert.equal(m.calc, '/unemployment/');
    // 상한 = 하한의 103% 안은 그대로 남아 있다
    const u27 = R.unemployment.find((p) => p.from === '2027-01');
    assert.match(u27.pending[0].what, /103%/);
    assert.match(u27.basis, /주 6일/);
  }
  const C = buildChanges({ R: FIX, tables, today: '2026-12-01' });
  assert.equal(item(C, 'ui_six_day').status, STATUS.pending);
});

// ── 5. 장기요양 0.9994%: 위원회 의결, 시행령 공포 전 ───────────────────────────
test('2027년 장기요양보험료율은 위원회 의결 단계(시행령 공포 전)라고 적는다 — 값은 그대로', () => {
  for (const R of [LIVE, FIX]) {
    const h27 = R.health.find((p) => p.from === '2027-01');
    assert.equal(h27.ltc_ppm, 9994);
    const d = h27.decided.find((x) => x.fields.includes('ltc_ppm'));
    assert.equal(d.on, '2026-10-30');
    assert.match(d.by, /장기요양위원회 의결/);
    assert.match(d.stage, /시행령/);
  }
  const C = buildChanges({ R: FIX, tables, today: '2026-12-01' });
  const l = item(C, 'ltc_rate');
  assert.equal(l.status, STATUS.decided);
  assert.match(l.decided_stage, /시행령/);
  // 시행령 공포를 확인하기 전에는 1월 1일이 지나도 '적용' 이라고 하지 않는다
  const J = buildChanges({ R: FIX, tables, today: '2027-01-01' });
  assert.equal(item(J, 'ltc_rate').status, STATUS.decided);
  assert.equal(item(J, 'pension_rate').status, STATUS.applied);
});

// ── 6. 결과 복사 문구에도 '아직 정해지지 않은 값' 을 붙인다 ─────────────────────
test('발표 전 값으로 계산한 결과는 복사 문구에도 그렇다고 적는다', () => {
  const base = { nonTaxable: 200_000, family: 1, children: 0, ratio: 100 };
  const sal = (ym) => V.buildView('salary', { basis: 'year', amount: 40_000_000, ...base, ym }, FIX, tables).copy;
  assert.match(sal('2027-01'), /아직 정해지지 않은 값: .*2027년 건강보험료 상·하한/);
  assert.doesNotMatch(sal('2026-12'), /정해지지 않은/);
  const net = V.buildView('salary', { basis: 'net', amount: 3_000_000, ...base, ym: '2027-01' }, FIX, tables).copy;
  assert.match(net, /아직 정해지지 않은 값/);
  const ins = (ym) => V.buildView('insurance', { pay: 3_000_000, companySize: 'under150', ym }, FIX, tables).copy;
  assert.match(ins('2027-01'), /아직 정해지지 않은 값: .*고용보험료율/);
  assert.doesNotMatch(ins('2026-12'), /정해지지 않은/);
  const un = (leaveDate) => V.buildView('unemployment', { leaveDate, age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 }, FIX, tables).copy;
  assert.match(un('2027-01-15'), /아직 정해지지 않은 값: 2027년 구직급여 상한액/);
  assert.doesNotMatch(un('2026-12-15'), /정해지지 않은/);
  // 까닭이 둘이면(자료가 다루는 달을 지났고, 그해 최저임금도 없다) 한 줄에 함께 — '예상 금액이에요' 는 한 번만
  const u28 = un('2028-03-02');
  assert.equal(u28.match(/예상 금액이에요/g).length, 1);
  assert.match(u28, /2028년 3월의 요율은 아직 확인하지 못해/);
  assert.match(u28, /2028년 최저임금은 아직 정해지지 않아 2027년 금액\(10,700원\)으로 계산/);
  assert.ok(V.buildView('unemployment', { leaveDate: '2028-03-02', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 }, FIX, tables)
    .notes.some((n) => n === '2028년 최저임금이 아직 정해지지 않아 2027년 금액(10,700원)으로 계산했어요.'));
  // 그해 최저임금이 자료에 없으면(2028년) 직전 해 금액으로 계산했다고
  const mn = (year) => V.buildView('minimum', { year, weeklyHours: 40 }, FIX, tables);
  assert.match(mn(2028).copy, /2028년 최저임금은 아직 정해지지 않아 2027년 금액\(10,700원\)으로 계산/);
  assert.doesNotMatch(mn(2027).copy, /정해지지 않아/);
  // 화면 notes 의 문장은 그대로(복사 문구와 같은 사실)
  const v = V.buildView('salary', { basis: 'year', amount: 40_000_000, ...base, ym: '2027-01' }, FIX, tables);
  assert.ok(v.notes.some((n) => /아직 정해지지 않은 값이 있어요/.test(n)));
});

// ── 7. 홈의 큰 숫자·카드: 예시가 발표 전 값에 기대면 '(예상)' ──────────────────────
test('홈 예시가 발표 전 값에 기대는지 — 카드마다', () => {
  const dec = homeProvisional(FIX, tables, '2026-12');
  assert.equal(dec.any, false);
  const jan = homeProvisional(FIX, tables, '2027-01');
  assert.deepEqual({ ...jan.cards }, { salary: true, insurance: true, weekly: false, minimum: false, severance: false, leave: false, unemployment: true });
  assert.equal(jan.any, true);
  // 2028년: 최저임금이 자료에 없어 최저임금·주휴수당 예시도 예상이다(자료가 다루는 달도 지났다)
  const y28 = homeProvisional(FIX, tables, '2028-01');
  assert.equal(y28.cards.minimum, true);
  assert.equal(y28.cards.weekly, true);
  assert.equal(y28.cards.salary, true);
});

// ── 8. 페이지 문장 ────────────────────────────────────────────────────────────
test('페이지 문장 — 고용보험료 부과 기준, 요율·고시 구분, 공제대상 가족 나이, 판례 인용', () => {
  const ins = text('insurance.md');
  assert.doesNotMatch(ins, /고용보험은 매달 실제 지급한 보수로 계산해요/);
  assert.match(ins, /월평균보수/);
  assert.match(ins, /2027년 1월부터/);

  const home = text('index.html');
  assert.doesNotMatch(home, /4대보험 요율과 최저임금은 고시를/);
  assert.match(home, /요율은 법률과 시행령에서/);

  const sal = text('salary.md');
  const famNote = sal.split('\n').find((l) => l.includes('v: 본인과'));
  assert.match(famNote, /60세 이상/);
  assert.match(famNote, /20세 이하/);
  assert.match(famNote, /장애인/);
  assert.match(text('_includes/calc/form-salary.html'), /60세 이상.*20세 이하/);
  // 중소기업 감면: 국회 처리 상태에 기대는 문장은 확인한 날을 함께 적는다
  assert.doesNotMatch(sal, /개정안은 국회에서 심의 중이에요/);
  assert.match(sal, /조세특례제한법 제30조/);

  for (const f of ['severance.md', 'salary.md']) {
    const s = text(f);
    assert.match(s, /2007다90760/, f);
    assert.match(s, /2012다77006/, f);
    assert.match(s, /절반/, f);
    assert.match(s, /상계/, f);
  }

  const al = text('annual-leave.md');
  assert.match(al, /2020다247190/);
  assert.match(al, /2023다302838/);
});
