// 해설 글 guide/salary-for-net-pay.md 의 숫자. build_examples.mjs 가 부른다.
//
// 질문: 월 실수령액 얼마를 받으려면 연봉이 얼마여야 하나요?
//  · 목표별 필요한 연봉은 실수령액 계산기와 같은 E.annualForNet(10,000원 단위로 목표 이상을 받는 가장 적은 연봉)으로 찾는다.
//    가정은 계산기 기본값 — 비과세 식대(rates.json meal_nontaxable_monthly), 가족 1명, 원천징수 100%, 기준 달 요율.
//    글의 표는 build_examples.mjs 의 salary.reverse 를 그대로 그리므로, 그 값이 있으면 이 모듈이 찾은 연봉·가정과 같은지
//    확인하고 다르면 멈춘다(표와 글의 숫자가 어긋나지 않게).
//  · 여기서 더 내는 것: 월 급여에서 빠지는 돈과 비율, 목표가 한 줄 오를 때 월 급여·연봉이 얼마나 더 올라야 하나,
//    목표 3,000,000원에서 가정을 하나씩 바꿔 다시 찾은 연봉 — 비과세 식대 0원, 가족 4명(8~20세 자녀 2명),
//    퇴직금 포함 연봉(÷ 13), 다른 달 요율(10~12월엔 내년 1월, 그 밖엔 지난해 12월 — salary.why_differ.other_ym 과 같은 규칙).
//    다른 달의 값 가운데 발표 전인 것은 엔진이 지금 값으로 계산하고 provisional 로 알린다 — 글이 '(예상)' 과 그 이름을 적는다.
//    그 달 자료가 없어 엔진이 InputError 를 내면 그 줄만 뺀다(글은 줄이 있을 때만 그린다).
const TARGETS = [2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000];
const TARGET = 3_000_000;
const FAMILY4 = { family: 4, children: 2 };
const pct1 = (a, b) => Math.round(a / b * 1000) / 10;

export function build({ E, R, tables, ym, year, mealNT, examples }) {
  const base = { nonTaxable: mealNT, family: 1, children: 0, ratio: 100 };
  const month = +ym.slice(5, 7);
  const otherYm = month >= 10 ? `${year + 1}-01` : `${year - 1}-12`;
  const find = (targetNet, o = {}) => E.annualForNet({ targetNet, ...base, ym, ...o }, R, tables);

  const rows = TARGETS.map((target) => {
    const r = find(target);
    const monthly = r.pay.gross, net = r.pay.net;
    const ins = r.pay.ins.totalEmployee, tax = r.pay.tax.incomeTax + r.pay.tax.localTax;
    if (ins + tax !== monthly - net) throw new Error(`공제액이 4대보험 + 세금과 달라요(${target})`);
    return {
      target, annual: r.annual, monthly, net,
      deductions: monthly - net,                       // 월 급여에서 빠지는 4대보험·소득세·지방소득세
      ded_pct: pct1(monthly - net, monthly),           // 그 비율(%)
      ins, tax, ins_pct: pct1(ins, monthly), tax_pct: pct1(tax, monthly),   // 그 가운데 4대보험과 소득세·지방소득세(월 급여에 대한 %)
      over_pct: Math.round((monthly / net - 1) * 1000) / 10,   // 월 급여가 실수령액보다 몇 % 많은가
      steps: r.path.length, path: r.path,              // 계산기가 거쳐 간 연봉(결과의 '찾는 방법' 줄)
    };
  }).map((r) => ({
    ...r,
    // 글에 적는 모양(소수 첫째 자리까지, 1 → '1.0') — 위 숫자는 글의 크기 비교(Liquid)에 그대로 쓴다
    ded_pct_t: r.ded_pct.toFixed(1), ins_pct_t: r.ins_pct.toFixed(1), tax_pct_t: r.tax_pct.toFixed(1), over_pct_t: r.over_pct.toFixed(1),
  }));
  // 글의 표(salary.reverse)·가정(salary.why_differ)과 같은지 — 다르면 글이 서로 다른 두 계산을 섞어 말하게 된다
  const s = examples && examples.salary;
  if (s) {
    const same = s.reverse.length === rows.length && s.reverse.every((x, i) => x.target === rows[i].target && x.annual === rows[i].annual && x.net === rows[i].net);
    const b = s.why_differ.params.base;
    if (!same || b.nonTaxable !== base.nonTaxable || b.family !== base.family || b.children !== base.children || b.ratio !== base.ratio
        || s.why_differ.other_ym !== otherYm) throw new Error('실수령액 표(salary.reverse)·가정(salary.why_differ)이 이 글의 계산과 달라요');
  }
  // 목표가 한 줄 오를 때 실수령액·월 급여·연봉이 얼마나 오르나(이웃한 두 줄)
  const steps = rows.slice(1).map((r, i) => ({
    from: rows[i].target, to: r.target, net_up: r.target - rows[i].target,
    monthly_up: r.monthly - rows[i].monthly, annual_up: r.annual - rows[i].annual,
    monthly_per_net: Math.round((r.monthly - rows[i].monthly) / (r.target - rows[i].target) * 100) / 100,
  }));

  // 실수령액을 같은 금액(500,000원)만큼 더 받으려면 — 처음 칸과 마지막 칸을 견준다
  const same = steps.filter((x) => x.net_up === steps[0].net_up);
  const mid = rows.find((r) => r.target === TARGET);
  const variants = [
    ['nontax0', { nonTaxable: 0 }],
    ['family4', FAMILY4],
    ['severance', { severanceIncluded: true }],
    ['other_ym', { ym: otherYm }],
  ];
  const conditions = [];
  for (const [key, o] of variants) {
    let r;
    try { r = find(TARGET, o); } catch (e) { if (e instanceof E.InputError) continue; throw e; }
    conditions.push({ key, annual: r.annual, monthly: r.pay.gross, net: r.pay.net, diff: r.annual - mid.annual,
      provisional: Boolean(r.pay.provisional) });
  }
  // 그 달 값 가운데 발표 전인 것의 이름(build_examples.mjs 의 provWhat 과 같은 규칙) — 기준 달과 다른 달
  const provWhat = (m) => [...new Set(['pension_rate', 'pension_band', 'health', 'employment']
    .map((k) => E.pick(R[k], m)).filter((p) => p && p.provisional).map((p) => p.provisional_what || p.basis))];

  return {
    target: TARGET,
    mid,
    rows,
    steps,
    step_a: same[0], step_b: same.length > 1 ? same[same.length - 1] : null,
    first: rows[0], last: rows[rows.length - 1],
    // 기준 달 값이 발표 전이거나(provisional) 자료가 확인하지 못한 달이면(stale) 글이 '예상' 이라고 적는다
    base_provisional: provWhat(ym), base_stale: E.isStale(R, ym), supported_until: R.supported_until,
    nontax_base: base.nonTaxable,
    family4: FAMILY4,
    other_ym: otherYm, other_is_next: otherYm > ym, other_provisional: provWhat(otherYm),
    conditions,
  };
}
