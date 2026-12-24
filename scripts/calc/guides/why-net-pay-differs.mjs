// 해설 글 guide/why-net-pay-differs.md 의 숫자 확인. build_examples.mjs 가 부른다.
//
// 글의 표와 문장은 build_examples.mjs 의 salary.why_differ 를 읽는다(salary.md #why-differ 의 요약도 같은 값).
// 이 모듈은 같은 가정을 엔진(E.netPay)으로 따로 계산해 그 값과 같은지 확인하고, 다르면 멈춘다 — 글의 숫자가
// 계산기 기본값(비과세 식대 rates.json meal_nontaxable_monthly, 가족 1명, 원천징수 100%, 기준 달 요율)에서
// 가정 하나만 바꾼 계산이라는 것을 테스트(tests/guide-why-net-pay-differs.test.mjs)가 법의 식으로 손계산해 확인할 수 있게.
//  · 줄: 비과세 식대 0원, 퇴직금 포함 연봉(÷ 13), 원천징수 80·120%, 가족 4명(8~20세 자녀 2명), 다른 달 요율
//    (10~12월엔 내년 1월, 그 밖엔 지난해 12월), 국민연금 상·하한을 지금 값 전으로(salary.why_differ.band 가 있을 때만).
//    그 달 자료가 없어 엔진이 InputError 를 내면 그 줄은 없다(글도 줄이 있을 때만 그린다).
//  · 글이 말로 하는 것: '원천징수 80%로 바꾼 차이는 매달 떼는 소득세·지방소득세의 20%쯤' — ratio80_share_pct(연봉마다 %).
const ANNUALS = [30_000_000, 50_000_000, 100_000_000];
const PARAMS = {
  nontax0: { nonTaxable: 0 },
  severance: { severanceIncluded: true },
  ratio80: { ratio: 80 },
  ratio120: { ratio: 120 },
  family4: { family: 4, children: 2 },
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function build({ E, R, tables, ym, year, mealNT, examples }) {
  const base = { nonTaxable: mealNT, family: 1, children: 0, ratio: 100 };
  const otherYm = +ym.slice(5, 7) >= 10 ? `${year + 1}-01` : `${year - 1}-12`;
  const pay = (annual, o = {}, RR = R) => E.netPay({ annual, ...base, ym, ...o }, RR, tables);
  const basePays = ANNUALS.map((a) => pay(a));
  const w = examples && examples.salary && examples.salary.why_differ;

  const variants = Object.entries(PARAMS).map(([k, o]) => [k, (a) => pay(a, o)]);
  variants.push(['other_ym', (a) => pay(a, { ym: otherYm })]);
  // 국민연금 상·하한을 지금 값이 시작한 달(band.from) 전 값으로 — build_examples.mjs 가 그 줄을 낼 때만
  if (w && w.band) {
    const Rold = { ...R, pension_band: R.pension_band.filter((p) => p.from < w.band.from) };
    variants.push(['old_band', (a) => pay(a, {}, Rold)]);
  }
  const d = {};
  for (const [k, f] of variants) {
    try { d[k] = ANNUALS.map((a, i) => f(a).net - basePays[i].net); } catch (e) { if (e instanceof E.InputError) continue; throw e; }
  }
  const baseTax = basePays.map((p) => p.tax.incomeTax + p.tax.localTax);

  // 글이 읽는 salary.why_differ 와 같은가 — 다르면 글이 이 계산과 다른 숫자를 말하게 된다
  if (w) {
    const bad = [];
    if (!same(w.annuals, ANNUALS)) bad.push('annuals');
    if (!same(w.base, basePays.map((p) => p.net))) bad.push('base');
    if (w.other_ym !== otherYm) bad.push('other_ym');
    if (!same(w.params.base, base)) bad.push('params.base');
    for (const [k, o] of Object.entries(PARAMS)) if (!same(w.params[k], o)) bad.push(`params.${k}`);
    for (const k of new Set([...Object.keys(d), ...Object.keys(w.d)])) if (!same(w.d[k], d[k])) bad.push(`d.${k}`);
    if (bad.length) throw new Error(`실수령액이 다른 이유 표(salary.why_differ)가 이 글의 계산과 달라요: ${bad.join(', ')}`);
  }

  return {
    annuals: ANNUALS, base: basePays.map((p) => p.net), base_tax: baseTax, d, other_ym: otherYm,
    band_from: w && w.band ? w.band.from : null,
    ratio80_share_pct: d.ratio80 ? d.ratio80.map((x, i) => (baseTax[i] ? Math.round(x / baseTax[i] * 1000) / 10 : null)) : null,
  };
}
