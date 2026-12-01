// 퇴직금·실업급여 페이지 예시의 입력 — build_examples.mjs 와 검사(tests/accuracy-leave-unemp.test.mjs)가 같은 함수를 쓴다.
// 파일을 쓰지 않는다(build_examples.mjs 는 부르면 _data 를 덮어써서 검사가 부를 수 없다).
import * as E from '../../assets/js/calc/engine.mjs';

/** 그달 말일(month: 1~12) */
export const lastDayOf = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const pad = (n) => String(n).padStart(2, '0');

/**
 * 퇴직금 예시. 제목('3년 근무'·'5년 근무')이 계산기 화면의 '재직 3년 0일'·'5년 0일'과 같게 달력으로 꼭 채운다(민법 제160조:
 * 1월 1일 입사면 3년 뒤 12월 31일까지 일해야 3년). 예전(2023-01-02 입사)에는 화면이 '재직 2년 364일' 이었다.
 * 5년 예는 '2월이 낀 3개월은 짧다' 를 보이려고 그해 2월 말일까지 일한다 — 윤년(2028·2032)이면 2월 29일.
 * 예전에는 2월 28일로 박아 두어 윤년 빌드에 퇴직일이 2월 29일, 기간이 92일이 되어 '92일이었다면과 0원 차이' 라고 말했다.
 * 두 예 모두 퇴직일이 1일이라 3개월이 다 든 달이다(일할 없음).
 *
 * 계산기의 기본(‘월 임금이 모두 매달 고정으로 받는 돈이에요’ 체크)과 같게 월 통상임금 = 월 임금으로 넘긴다 — 홈 카드와 페이지
 * 예시가 같은 값을 넣은 계산기 결과와 같게. 3년 예는 1일 통상임금이 더 커서 통상임금 기준(근로기준법 제2조 제2항),
 * 5년 예는 실적 성과급(통상임금이 아닌 상여금)이 커서 평균임금이 더 큰 사람이다: (10,500,000 + 2,000,000) ÷ 90~91일
 * > 3,500,000 × 8 ÷ 209 = 133,971원. 그래서 5년 예는 평균임금 기간 날수에 따라 퇴직금이 달라지는 예로 남는다.
 * (2026-12-01 오전까지 5년 예의 상여금은 4,000,000원이었다 — 통상임금 기준으로 바뀌면 기간 날수 이야기가 맞지 않는다.)
 */
export function severanceExamples(year, R) {
  const three = E.severance({ startDate: `${year - 3}-01-01`, lastWorkDate: `${year - 1}-12-31`, monthlyWage: 3_000_000, ordinaryMonthly: 3_000_000 }, R);
  const five = E.severance({ startDate: `${year - 5}-03-01`, lastWorkDate: `${year}-02-${lastDayOf(year, 2)}`, monthlyWage: 3_500_000, ordinaryMonthly: 3_500_000, bonusAnnual: 8_000_000 }, R);
  // 같은 3개월 임금이라도 기간이 92일이었다면 — 엔진과 같은 끝수 처리(끝에서 한 번 버림). 92일이어도 평균임금이 더 크다
  const five_if92 = Number(BigInt(five.total3) * 30n * BigInt(five.serviceDays) / (92n * 365n));
  return { three_years: three, five_years: five, five_if92 };
}

/**
 * 홈의 큰 숫자와 계산기 카드 7개가 발표 전 값(provisional)이나 확인하지 못한 달(stale)에 기대는지.
 * 기대면 홈이 그 금액 옆에 '(예상)' 을 붙이고 /rates/ 로 잇는다(계산기 결과 화면은 이미 notes 로 알린다).
 * 카드의 예시 입력은 build_examples.mjs 와 같다: 연봉 4,000만 원(가족 1명, 비과세 식대), 월 보수 3,000,000원,
 * 그해 최저임금 시급(주휴수당·최저임금 카드), 빌드한 달 말일 이직(실업급여 카드). 퇴직금·연차는 요율을 쓰지 않는다.
 */
export function homeProvisional(R, tables, ym) {
  const year = +ym.slice(0, 4), month = +ym.slice(5, 7);
  const p = E.netPay({ annual: 40_000_000, nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ym }, R, tables);
  const ins = E.insurance({ monthlyPay: 3_000_000, ym, companySize: 'under150' }, R);
  const mw = E.minimumWage(R, year);
  const un = unemploymentExamples(R, year, month).low;
  const cards = {
    salary: Boolean(p.provisional || p.stale),
    insurance: Boolean(ins.provisional || ins.stale),
    weekly: Boolean(mw.assumed),
    minimum: Boolean(mw.assumed),
    severance: false,
    leave: false,
    unemployment: Boolean(un.provisional || E.isStale(R, un.ym)),
  };
  return { cards, any: Object.values(cards).some(Boolean) };
}

/**
 * 실업급여 예시. 이직일은 빌드한 달의 말일 — 3개월이 다 든 달이라(일할 없음) 표의 '월 임금 → 1일 평균임금' 을 손으로 다시 할 수 있고,
 * 이직한 해가 빌드한 해와 같다(상한·하한이 그해 값). 월 임금은 모두 매달 고정으로 받는 돈(월 통상임금 = 월 임금)으로 본다 —
 * 계산기의 기본 체크와 같다. mixed 는 같은 월급 중 통상임금이 일부(나머지는 연장수당 등)여서 평균임금으로 계산되는 사람.
 */
export function unemploymentExamples(R, year, month) {
  const leave_day = `${year}-${pad(month)}-${pad(lastDayOf(year, month))}`;
  const un = (o) => E.unemployment({ leaveDate: leave_day, ...o, ordinaryMonthly: o.ordinaryMonthly ?? o.monthlyWage }, R);
  return {
    leave_day,
    low: un({ age: 35, insuredYears: 4, monthlyWage: 3_000_000 }),
    mixed: un({ age: 35, insuredYears: 4, monthlyWage: 3_000_000, ordinaryMonthly: 2_400_000 }),
    high: un({ age: 52, insuredYears: 12, monthlyWage: 6_000_000 }),
    part: un({ age: 28, insuredYears: 2, monthlyWage: 1_100_000, dailyHours: 4 }),
  };
}
