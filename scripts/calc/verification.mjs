// 검산 기록 만들기 — /verification/ 이 보여 주는 숫자는 모두 여기서 나온다.
//
// 왜 따로 만드는가: '공식 결과와 대조했다' 는 말은 그 결과를 보여 주지 않으면 확인할 수 없다.
// 검사(tests/)가 쓰는 것과 같은 고정 자료·같은 엔진·같은 원문 PDF 로 표를 만들어,
// 화면이 검사와 다른 말을 할 수 없게 한다. tests/verification.test.mjs 가 _data/verification.json 이
// 지금 자료로 다시 만든 것과 같은지 보므로, 자료나 엔진이 바뀌었는데 이 파일을 다시 만들지 않으면 검사가 실패한다.
//
// 빌드 날짜에 따라 달라지는 값은 넣지 않는다(매일 빌드해도 같은 파일이 나와야 '낡았는지' 를 잴 수 있다).
// '지금 계산기가 쓰는 요율과 같은가' 는 페이지가 _data/examples.json 의 달과 비교해 Liquid 로 정한다.
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import * as E from '../../assets/js/calc/engine.mjs';
import { comma, won } from '../../assets/js/calc/views.mjs';   // 화면과 같은 금액 표기(3,333,333원)

const root = new URL('../../', import.meta.url);
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, root)));
const sum = (xs) => xs.reduce((s, x) => s + x, 0);

// ── 4대보험 ──────────────────────────────────────────────────────────────
export const FIXTURE_4INSURE = 'tests/fixtures/4insure-2026-10.json';
export const FIXTURE_LAW = 'tests/fixtures/law-cases.json';
/** 고정 자료의 회사 규모 표시(A~D) → rates.json 의 employer_stability_ppm 키 */
export const SIZE_BY_CODE = { A: 'under150', B: 'priority', C: 'under1000', D: 'over1000' };
/** 모의계산이 돌려준 필드 가운데 대조하는 아홉 가지 */
export const INSURE_FIELDS = ['npsSalAmt', 'npsWrkrAmt', 'npsBizprAmt', 'nhiWrkrAmt', 'nhiBizprAmt',
  'nhiLngtCnvlWrkrAmt', 'nhiLngtCnvlBizprAmt', 'epiWrkrAmt', 'epiBizprAmt'];
export const FIELD_LABEL = {
  npsSalAmt: '국민연금 기준소득월액', npsWrkrAmt: '국민연금 근로자', npsBizprAmt: '국민연금 회사',
  nhiWrkrAmt: '건강보험 근로자', nhiBizprAmt: '건강보험 회사',
  nhiLngtCnvlWrkrAmt: '장기요양 근로자', nhiLngtCnvlBizprAmt: '장기요양 회사',
  epiWrkrAmt: '고용보험 근로자', epiBizprAmt: '고용보험 회사',
};

/** 엔진 결과를 모의계산 필드 이름으로 */
export function engineAsFixture(a) {
  return {
    npsSalAmt: a.pension.base, npsWrkrAmt: a.pension.employee, npsBizprAmt: a.pension.employer,
    nhiWrkrAmt: a.health.employee, nhiBizprAmt: a.health.employer,
    nhiLngtCnvlWrkrAmt: a.ltc.employee, nhiLngtCnvlBizprAmt: a.ltc.employer,
    epiWrkrAmt: a.employment.employee, epiBizprAmt: a.employment.employer,
  };
}

/**
 * 4대보험을 '규칙 하나를 바꿔서' 계산한다. 옵션이 없으면 엔진(assets/js/calc/engine.mjs 의 insurance)과
 * 똑같은 순서다 — 검사가 96건에서 그것을 확인한다. 옵션 하나를 켜면 그 규칙만 흔히 하는 다른 방식으로 바꾼다.
 * 그렇게 바꿨을 때 모의계산과 몇 건이 달라지는지가 '이 96건이 그 규칙을 붙잡는가' 의 답이다.
 *   noThousand    국민연금: 월 보수의 천 원 미만을 버리지 않는다
 *   noPensionBand 국민연금: 기준소득월액 하한·상한을 적용하지 않는다
 *   noHealthBand  건강보험: 고시의 보험료 하한·상한을 적용하지 않는다
 *   halfRate      건강보험: 전체 보험료를 구해 반으로 나누지 않고 절반 요율을 바로 곱한다
 *   ltcPct        장기요양: 건강보험료 × (장기요양 요율 ÷ 건강보험 요율) 대신 반올림한 백분율(만분율)을 곱한다
 *   ltcOnPay      장기요양: 건강보험료가 아니라 보수월액에 장기요양 요율을 곱해 반으로 나눈다
 *   empThousand   고용보험: 월 보수의 천 원 미만을 버리고 곱한다
 *   combined      회사 고용보험: 실업급여 몫과 고용안정 몫을 합친 요율로 한 번에 계산한다
 *   round         10원 미만을 버리지 않고 반올림한다
 */
export function insuranceVariant({ pay, ym, companySize = 'under150' }, R, o = {}) {
  const rate = E.pick(R.pension_rate, ym), band = E.pick(R.pension_band, ym);
  const h = E.pick(R.health, ym), e = E.pick(R.employment, ym);
  const size = R.employer_stability_ppm[companySize];
  const cut = o.round ? (x) => Math.round(x / 10) * 10 : E.floor10;
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

  const p0 = o.noThousand ? pay : Math.floor(pay / 1000) * 1000;
  const pensionBase = o.noPensionBand ? p0 : clamp(p0, band.floor, band.ceiling);
  const pension = cut(E.mulPpm(pensionBase, rate.total_ppm / 2));
  // 건강보험: 전체 보험료를 고시의 보험료 하한·상한 사이로 자른 뒤 반(엔진 healthPremium 과 같은 순서)
  const hBand = (x, lo, hi) => (o.noHealthBand ? x : clamp(x, lo, hi));
  const health = o.halfRate
    ? hBand(cut(E.mulPpm(pay, h.rate_ppm / 2)), h.premium_floor / 2, h.premium_ceiling / 2)
    : cut(Math.floor(hBand(cut(E.mulPpm(pay, h.rate_ppm)), h.premium_floor, h.premium_ceiling) / 2));
  let ltc;
  if (o.ltcPct) ltc = cut(Math.floor((health * ltcOfHealthBp(h)) / 10000));
  else if (o.ltcOnPay) {
    const hb = E.healthPayBounds(h);   // 보험료 상·하한에서 거꾸로 계산한 보수월액 경계로 자른 월 보수
    ltc = cut(Math.floor(E.mulPpm(clamp(pay, hb.floor, hb.ceiling), h.ltc_ppm) / 2));
  }
  else ltc = cut(Math.floor((health * h.ltc_ppm) / h.rate_ppm));
  const employment = cut(E.mulPpm(o.empThousand ? Math.floor(pay / 1000) * 1000 : pay, e.employee_ppm));
  const employer = o.combined
    ? cut(E.mulPpm(pay, e.employee_ppm + size.ppm))
    : employment + cut(E.mulPpm(pay, size.ppm));
  return {
    npsSalAmt: pensionBase, npsWrkrAmt: pension, npsBizprAmt: pension,
    nhiWrkrAmt: health, nhiBizprAmt: health, nhiLngtCnvlWrkrAmt: ltc, nhiLngtCnvlBizprAmt: ltc,
    epiWrkrAmt: employment, epiBizprAmt: employer,
  };
}
/** 장기요양보험료율 ÷ 건강보험료율을 만분율로 반올림(2026년이면 1314 = 13.14%) — 고시가 '건강보험료의 n%' 로 알리는 값 */
const ltcOfHealthBp = (h) => Math.round((h.ltc_ppm / h.rate_ppm) * 10000);

/** 페이지의 '끝수 규칙' 표 — 순서대로 보여 준다 */
export const RULES = [
  { key: 'pension_thousand', opt: { noThousand: true } },
  { key: 'pension_band', opt: { noPensionBand: true } },
  { key: 'health_band', opt: { noHealthBand: true } },
  { key: 'health_half', opt: { halfRate: true } },
  { key: 'ltc_ratio', opt: { ltcPct: true } },
  { key: 'ltc_on_health', opt: { ltcOnPay: true } },
  { key: 'employment_whole', opt: { empThousand: true } },
  { key: 'employer_split', opt: { combined: true } },
  { key: 'floor_not_round', opt: { round: true } },
];

const prevMonth = (ym) => {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/** 고정 자료의 달과 '같은 요율' 이 쓰이는 기간, 그리고 그다음에 바뀌는 것 */
function rateWindow(R, ym) {
  const lists = [R.pension_rate, R.pension_band, R.health, R.employment];
  const sig = (m) => {
    const p = E.pick(R.pension_rate, m), b = E.pick(R.pension_band, m), h = E.pick(R.health, m), e = E.pick(R.employment, m);
    return {
      '국민연금 보험료율': p.total_ppm,
      '국민연금 기준소득월액 상·하한': `${b.floor}~${b.ceiling}`,
      '건강보험료율': h.rate_ppm,
      '장기요양보험료율': h.ltc_ppm,
      '건강보험료 상·하한': `${h.premium_floor}~${h.premium_ceiling}`,
      '고용보험료율': e.employee_ppm,
    };
  };
  const from = lists.map((l) => E.pick(l, ym).from).sort().pop();
  const later = [...new Set(lists.flat().map((p) => p.from).filter((f) => f > ym))].sort();
  const base = sig(ym);
  for (const m of later) {
    const s = sig(m);
    const changed = Object.keys(base).filter((k) => s[k] !== base[k]);
    if (changed.length) return { rates_from: from, rates_until: prevMonth(m), next_change: m, next_changed: changed };
  }
  return { rates_from: from, rates_until: null, next_change: null, next_changed: [] };
}

function buildInsurance(R, fx) {
  const ym = fx.month;
  const band = E.pick(R.pension_band, ym), h = E.pick(R.health, ym), pr = E.pick(R.pension_rate, ym), em = E.pick(R.employment, ym);
  const codes = Object.keys(SIZE_BY_CODE);
  const walapp = new Map(fx.results.map((r) => [r, engineAsFixture(E.insurance({ monthlyPay: r.salAmt, ym, companySize: SIZE_BY_CODE[r.size] }, R))]));
  // Walapp 이 맞춰야 하는 값: 모의계산 값, 다만 고정 자료에 '일부러 다름(intentional)' 으로 적은 칸은 거기 적은 Walapp 값
  // (월 130,000,000원 건강보험 — 고시의 보험료 상한 9,183,480원 ÷ 2. 고정 자료의 intentional_about 에 까닭).
  const expected = (r, f) => (r.intentional && f in r.intentional ? r.intentional[f] : r[f]);

  const pays = [...new Set(fx.results.map((r) => r.salAmt))].sort((a, b) => a - b);
  const rows = pays.map((pay) => {
    const cases = codes.map((c) => fx.results.find((r) => r.salAmt === pay && r.size === c)).filter(Boolean);
    const first = cases[0];
    // 표는 근로자 쪽 값을 월 보수마다 한 번만 적는다 — 회사 규모와 상관없고, 국민연금·건강·장기요양은 회사 몫이 같아야 한다
    for (const c of cases) {
      for (const f of ['npsSalAmt', 'npsWrkrAmt', 'nhiWrkrAmt', 'nhiLngtCnvlWrkrAmt', 'epiWrkrAmt']) {
        if (c[f] !== first[f]) throw new Error(`모의계산 ${pay}원: 회사 규모에 따라 ${FIELD_LABEL[f]}이 달라 표 모양을 바꿔야 해요`);
      }
      for (const [a, b] of [['npsWrkrAmt', 'npsBizprAmt'], ['nhiWrkrAmt', 'nhiBizprAmt'], ['nhiLngtCnvlWrkrAmt', 'nhiLngtCnvlBizprAmt']]) {
        if (c[a] !== c[b]) throw new Error(`모의계산 ${pay}원 ${c.size}: ${FIELD_LABEL[a]}와 ${FIELD_LABEL[b]}가 달라 표 모양을 바꿔야 해요`);
      }
    }
    const mismatches = [], intentional = [];
    let compared = 0, matched = 0, diff = 0;
    for (const c of cases) {
      const w = walapp.get(c);
      for (const f of INSURE_FIELDS) {
        compared++;
        const one = { field: FIELD_LABEL[f], size: R.employer_stability_ppm[SIZE_BY_CODE[c.size]].label, official: c[f], walapp: w[f] };
        if (w[f] === c[f]) matched++;
        else if (w[f] === expected(c, f)) intentional.push(one);   // 고시를 따라 일부러 다른 칸 — 숨기지 않고 따로 센다
        else {
          diff += Math.abs(w[f] - expected(c, f));
          mismatches.push(one);
        }
      }
    }
    const p0 = Math.floor(pay / 1000) * 1000;
    return {
      pay,
      pension_base: first.npsSalAmt,
      pension_mark: p0 < band.floor ? 'floor' : p0 > band.ceiling ? 'ceiling' : pay !== p0 ? 'cut' : null,
      pension: first.npsWrkrAmt,
      health: first.nhiWrkrAmt,
      health_mark: E.healthPremium(pay, h).clamped,
      ltc: first.nhiLngtCnvlWrkrAmt,
      employment: first.epiWrkrAmt,
      employer_employment: cases.map((c) => c.epiBizprAmt),
      cases: cases.length,
      compared, matched, diff,
      mismatches,
      intentional,
    };
  });

  const rules = RULES.map(({ key, opt }) => {
    let wrong = 0, example = null;
    const fields = new Set();
    for (const r of fx.results) {
      const alt = insuranceVariant({ pay: r.salAmt, ym, companySize: SIZE_BY_CODE[r.size] }, R, opt);
      // '틀린다' 는 Walapp 이 맞춰야 하는 값(모의계산, 일부러 다른 칸은 고시 금액)과 다르다는 뜻
      const bad = INSURE_FIELDS.filter((f) => alt[f] !== expected(r, f));
      if (!bad.length) continue;
      wrong++;
      bad.forEach((f) => fields.add(FIELD_LABEL[f]));
      const f0 = bad.find((f) => !(r.intentional && f in r.intentional));   // 첫 예는 모의계산 값과 맞대는 칸으로
      if (!example && f0) {
        example = { pay: r.salAmt, size: R.employer_stability_ppm[SIZE_BY_CODE[r.size]].label, field: FIELD_LABEL[f0], official: r[f0], alt: alt[f0] };
      }
    }
    return { key, wrong, fields: [...fields], example };
  });

  const compared = sum(rows.map((r) => r.compared)), matched = sum(rows.map((r) => r.matched));
  const intentionalList = rows.flatMap((r) => r.intentional.map((d) => ({ pay: r.pay, ...d })));
  return {
    file: FIXTURE_4INSURE,
    endpoint: fx.source,
    fetched_on: E.todayKST(Date.parse(fx.fetched_at)),
    month: ym,
    cases: fx.results.length,
    pays: rows.length,
    sizes: codes.map((c) => ({ code: c, key: SIZE_BY_CODE[c], label: R.employer_stability_ppm[SIZE_BY_CODE[c]].label, ppm: R.employer_stability_ppm[SIZE_BY_CODE[c]].ppm })),
    fields: INSURE_FIELDS.length,
    compared, matched,
    // 맞춰야 하는 값과 모두 같은 경우(일부러 다른 칸은 적어 둔 Walapp 값과 같으면 같다고 센다)
    cases_matched: fx.results.filter((r) => INSURE_FIELDS.every((f) => walapp.get(r)[f] === expected(r, f))).length,
    // 고시를 따라 모의계산과 일부러 다른 칸 — 칸 수, 경우 수, 목록과 까닭
    intentional_fields: intentionalList.length,
    intentional_cases: fx.results.filter((r) => r.intentional && Object.keys(r.intentional).some((f) => walapp.get(r)[f] !== r[f])).length,
    intentional: intentionalList,
    intentional_about: fx.intentional_about || null,
    diff_total: sum(rows.map((r) => r.diff)),
    min_pay: rows[0].pay, max_pay: rows[rows.length - 1].pay,
    rates: {
      pension_total_ppm: pr.total_ppm, pension_employee_ppm: pr.total_ppm / 2, pension_floor: band.floor, pension_ceiling: band.ceiling,
      health_ppm: h.rate_ppm, health_employee_ppm: h.rate_ppm / 2,
      health_premium_floor: h.premium_floor, health_premium_ceiling: h.premium_ceiling,
      health_pay_floor: E.healthPayBounds(h).floor, health_pay_ceiling: E.healthPayBounds(h).ceiling,
      ltc_ppm: h.ltc_ppm, ltc_of_health_ppm: ltcOfHealthBp(h) * 100, employment_ppm: em.employee_ppm,
    },
    ...rateWindow(R, ym),
    rows,
    rules,
  };
}

// ── 간이세액표 원문 ──────────────────────────────────────────────────────
export function hasPdftotext() {
  const r = spawnSync('pdftotext', ['-v'], { stdio: 'ignore' });
  return !r.error;
}
const int = (s) => Number(String(s).replaceAll(',', ''));
const NUM = /^[\d,]+$|^-$/;

/**
 * 소득세법 시행령 [별표 2] PDF 를 pdftotext 로 다시 읽는다. scripts/calc/parse_withholding.py 와 따로 짠 읽기다 —
 * 같은 값이 나오면 데이터 파일이 원문과 같다는 뜻이다. 표(구간·가족 1~11명), 1,000만 원 정확히인 줄,
 * 표 아래 1,000만 원 초과 계산식, 비고 3 의 자녀 세액공제 금액을 읽는다.
 */
export function parseAnnex2(text) {
  const head = text.slice(0, 400).match(/<개정\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.>/);
  const rows = [];
  let at10000 = null;
  const formulas = [];
  for (const line of text.split('\n')) {
    const toks = line.trim().split(/\s+/);
    if (toks.length >= 13 && toks.slice(0, 13).every((x) => NUM.test(x))) {
      rows.push(toks.slice(0, 13).map((x) => (x === '-' ? 0 : int(x))));
      continue;
    }
    if (!at10000 && toks[0] === '10,000천원' && toks.length >= 12 && toks.slice(1, 12).every((x) => /^[\d,]+$/.test(x))) {
      at10000 = toks.slice(1, 12).map(int);
      continue;
    }
    const f = line.match(/^\s*([\d,]+)천원 초과 \(10,000천원인 경우의 해당 세액\)(.*)$/);
    if (f) {
      const base = f[2].match(/\(([\d,]+)원\)/);
      const rate = f[2].match(/초과하는 금액(?:에 (\d+)%를 곱한 금액)?의 (\d+)% 상당액/);
      if (!base || !rate) throw new Error(`계산식을 읽지 못했어요: ${line.trim()}`);
      formulas.push({ over: int(f[1]) * 1000, base: int(base[1]), rate_ppm: rate[1] ? +rate[1] * +rate[2] * 100 : +rate[2] * 10000 });
    }
  }
  const above = formulas.map((x, i) => ({ upto: formulas[i + 1] ? formulas[i + 1].over : null, ...x }));
  const cc1 = text.match(/자녀가 1명인 경우\s*:\s*([\d,]+)원/);
  const cc2 = text.match(/자녀가 2명인 경우\s*:\s*([\d,]+)원/);
  const cc3 = text.match(/자녀가 3명 이상인 경우\s*:\s*[\d,]+원\s*\+\s*2명 초과 자녀 1명당\s*([\d,]+)원/);
  return {
    revised: head ? `${head[1]}-${head[2].padStart(2, '0')}-${head[3].padStart(2, '0')}` : null,
    rows,
    at_10000: at10000,
    above_10m: above,
    child_credit: cc1 && cc2 && cc3 ? { one: int(cc1[1]), two: int(cc2[1]), per_extra: int(cc3[1]) } : null,
  };
}
export function readAnnex2(pdfPath) {
  return parseAnnex2(execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
}

/** 표 비교에 보여 줄 표본 — 월급여 몇 가지 × 가족 1~4명. 1,000만 원은 표 끝 줄(10,000천원)이다 */
const SAMPLE_PAYS = [2_000_000, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 7_000_000, 10_000_000];
const SAMPLE_FAMILIES = [1, 2, 3, 4];

function buildWithholding(R) {
  return R.income_tax.tables.map((meta) => {
    const T = readJson(`_data/${meta.data}.json`);
    const doc = readAnnex2(new URL(T.source_pdf, root).pathname);
    const tables = { [meta.data]: T };
    // 1) 원문 표와 데이터 파일: 구간마다 13칸(이상·미만·가족 1~11명)
    let cellsMatched = 0;
    T.rows.forEach((row, i) => row.forEach((v, j) => { if (doc.rows[i] && doc.rows[i][j] === v) cellsMatched++; }));
    // 2) 엔진이 원문의 각 구간 첫 금액과 마지막 금액(미만 − 1원)으로 표를 찾아 원문과 같은 세액을 내는가
    let lookups = 0, lookupsMatched = 0;
    for (const row of doc.rows) {
      for (const pay of [row[0] * 1000, row[1] * 1000 - 1]) {
        for (let fam = 1; fam <= 11; fam++) {
          lookups++;
          if (E.taxTableAmount(pay, fam, T).amount === row[fam + 1]) lookupsMatched++;
        }
      }
    }
    const atTop = T.rows[T.rows.length - 1][1] * 1000;   // 표가 끝나는 월급여(1,000만 원)
    for (let fam = 1; fam <= 11; fam++) {
      lookups++;
      if (doc.at_10000 && E.taxTableAmount(atTop, fam, T).amount === doc.at_10000[fam - 1]) lookupsMatched++;
    }
    // 3) 1,000만 원 초과 계산식·자녀 세액공제
    const formulasMatched = T.above_10m.filter((f, i) => {
      const d = doc.above_10m[i];
      return d && d.over === f.over && d.upto === f.upto && d.base === f.base && d.rate_ppm === f.rate_ppm;
    }).length;
    const cc = E.pick(R.income_tax.child_credit, meta.from);
    const childOk = !!doc.child_credit && !!cc && doc.child_credit.one === cc.one && doc.child_credit.two === cc.two && doc.child_credit.per_extra === cc.per_extra;
    // 4) 화면에 보여 줄 표본: 원문 칸 옆에 Walapp 이 내는 소득세(자녀 없음, 100%)
    const samples = SAMPLE_PAYS.map((pay) => {
      const row = pay < atTop ? doc.rows.find((r) => r[0] * 1000 <= pay && pay < r[1] * 1000) : null;
      return {
        pay,
        lo: row ? row[0] * 1000 : atTop,
        hi: row ? row[1] * 1000 : null,
        cells: SAMPLE_FAMILIES.map((family) => {
          const pdf = row ? row[family + 1] : doc.at_10000[family - 1];
          const walapp = E.incomeTax({ taxablePay: pay, family, children: 0, ratio: 100, ym: meta.from }, R, tables).incomeTax;
          return { family, pdf, walapp, same: pdf === walapp };
        }),
      };
    }).map((s) => ({ ...s, same: s.cells.every((c) => c.same) }));
    return {
      data: meta.data,
      from: meta.from,
      basis: meta.basis,
      url: meta.url,
      pdf: T.source_pdf,
      revised: T.revised,
      revised_pdf: doc.revised,
      rows: T.rows.length,
      pdf_rows: doc.rows.length,
      families: T.rows[0].length - 2,
      first_pay: T.rows[0][0] * 1000,
      top_pay: atTop,
      cells_compared: T.rows.length * T.rows[0].length,
      cells_matched: doc.rows.length === T.rows.length ? cellsMatched : 0,
      at_10000_ok: JSON.stringify(doc.at_10000) === JSON.stringify(T.at_10000),
      lookups, lookups_matched: lookupsMatched,
      formulas: T.above_10m.length,
      formulas_matched: doc.above_10m.length === T.above_10m.length ? formulasMatched : 0,
      child_credit_ok: childOk,
      child_credit: cc ? { one: cc.one, two: cc.two, per_extra: cc.per_extra } : null,
      samples,
      sample_families: SAMPLE_FAMILIES,
    };
  });
}

// ── 법 계산식 예시 ───────────────────────────────────────────────────────
export function runLawCase(c, R) {
  switch (c.calc) {
    case 'severance': return E.severance(c.input, R);
    case 'leave': return E.annualLeave(c.input, R);
    case 'weekly': return E.weeklyHolidayPay(c.input);
    case 'minimum': return E.minimumWageMonthly(c.input, R);
    case 'unemployment': return E.unemployment(c.input, R);
    default: throw new Error(`law-cases.json: 모르는 계산기 ${c.calc}`);
  }
}
const CALCS = {
  severance: { label: '퇴직금', url: '/severance/' },
  leave: { label: '연차', url: '/annual-leave/' },
  weekly: { label: '주휴수당', url: '/weekly-holiday-pay/' },
  minimum: { label: '최저임금 월급', url: '/minimum-wage/' },
  unemployment: { label: '실업급여', url: '/unemployment/' },
};
/** 사이트의 점 표기(_plugins 의 dotdate 와 같게): 2024-02-29 → 2024.2.29 */
const dot = (s) => s.split('-').map((x, i) => (i ? String(+x) : x)).join('.');

function inputText(c) {
  const i = c.input;
  switch (c.calc) {
    case 'severance': return `${dot(i.startDate)} 입사, ${dot(i.lastWorkDate)}까지 근무, 월 ${won(i.monthlyWage)}`
      + (i.ordinaryMonthly != null ? (i.ordinaryMonthly === i.monthlyWage ? '(모두 고정급)' : `, 월 통상임금 ${won(i.ordinaryMonthly)}`) : '')
      + (i.daysPerWeek != null ? `, 주 ${i.daysPerWeek}일 하루 ${i.dailyHours}시간` : '') + (i.under5 ? ', 상시 5명 미만 사업장' : '');
    case 'leave': return `${dot(i.startDate)} 입사, ${dot(i.asOfDate)} 기준${i.dailyHours ? `, 하루 ${i.dailyHours}시간씩 주 ${i.daysPerWeek}일` : ''}`;
    case 'weekly': return `시급 ${won(i.hourly)}, 주 ${i.weeklyHours}시간`;
    case 'minimum': return `${i.year}년, 주 ${i.weeklyHours}시간`;
    case 'unemployment': return `${dot(i.leaveDate)} 이직, 월 ${won(i.monthlyWage)}${i.ordinaryMonthly != null ? (i.ordinaryMonthly === i.monthlyWage ? '(모두 고정급)' : `, 월 통상임금 ${won(i.ordinaryMonthly)}`) : ''}`;
    default: return '';
  }
}
const RULE_TEXT = { 'floor-over-cap': '하한이 상한보다 커서 하한', floor: '하한', cap: '상한', raw: '기초일액의 60%' };
function valuesText(keys, v) {
  const out = [];
  for (const k of keys) {
    if (k === 'restDays') continue;
    switch (k) {
      case 'serviceDays': out.push(`재직 ${comma(v[k])}일`); break;
      case 'eligible': out.push(v[k] ? '퇴직금 있음' : '퇴직금 없음'); break;
      case 'years': out.push(keys.includes('restDays') ? `${v.years}년 ${v.restDays}일 근무` : `${v.years}년 근무`); break;
      case 'current': out.push(`연차 ${v[k]}일`); break;
      case 'nextGrant': out.push(`${dot(v[k])}에 새 연차`); break;
      case 'totalHours': out.push(`연차 ${v[k]}시간`); break;
      case 'weekly': out.push(`주휴수당 ${won(v[k])}`); break;
      case 'hours': out.push(`${v[k]}시간`); break;
      case 'minimumMonthly': out.push(`월 ${won(v[k])}`); break;
      case 'rule': out.push(RULE_TEXT[v[k]] || v[k]); break;
      case 'daily': out.push(`하루 ${won(v[k])}`); break;
      case 'ordinaryDaily': out.push(`1일 통상임금 ${won(v[k])}`); break;
      case 'amount': out.push(`퇴직금 ${won(v[k])}`); break;
      case 'amountAverage': out.push(`평균임금 기준 퇴직금 ${won(v[k])}`); break;
      case 'baseFrom': out.push(v[k] === 'ordinary' ? '1일 통상임금 기준' : v[k] === 'average' ? '1일 평균임금 기준' : '두 금액이 같음'); break;
      case 'periodDays': out.push(`평균임금 기간 ${v[k]}일`); break;
      case 'wages3m': out.push(`3개월 임금 ${won(v[k])}`); break;
      default: throw new Error(`law-cases.json: 화면에 적는 법을 모르는 값 ${k}`);
    }
  }
  return out.join(', ');
}

/**
 * 답이 아직 발표 전인 값에 기대면 그렇다고 적는 한 줄(아니면 null).
 * '발표 전인가' 는 엔진이 정한다(실업급여 provisional — 상한액이 provisional 이거나 그해 최저임금이 없음,
 * 최저임금 assumed). 무엇이 정해지지 않았는지는 rates.json 의 provisional_what 을 그대로 쓴다.
 * 그 값이 정해져 rates.json 이 바뀌면 손으로 푼 답과 엔진이 달라져 검사가 실패하니, 그때 다시 푼다.
 */
function pendingNote(c, R, out) {
  if (!(out.provisional || out.assumed)) return null;
  const what = [];
  if (c.calc === 'unemployment') {
    const cap = E.pick(R.unemployment, out.ym);
    if (cap && cap.provisional) what.push(cap.provisional_what || '구직급여 상한액');
    if (out.minimumAssumed) what.push(`${out.ym.slice(0, 4)}년 최저임금`);
  }
  if (c.calc === 'minimum' && out.assumed) what.push(`${c.input.year}년 최저임금`);
  if (!what.length) throw new Error(`law-cases.json ${c.id}: 발표 전인 값이 무엇인지 몰라요. verification.mjs 의 pendingNote 에 더하세요`);
  return `${E.josa(what.join(', '), '이', '가')} 아직 발표 전이라 지금 규정대로 푼 답이에요. 정해지면 다시 풀어요.`;
}

export function buildLaw(R, law) {
  const cases = law.cases.map((c) => {
    const out = runLawCase(c, R);
    const keys = Object.keys(c.expect);
    const note = pendingNote(c, R, out);
    // 같은 입력의 다른 해석(alt: 화면이 알림으로 보이는 금액) — 손으로 푼 답과 엔진을 함께 맞대고, 두 칸 끝에 '…으로 보면 …' 을 붙인다
    const alt = c.alt ? (() => {
      const o = runLawCase({ ...c, input: { ...c.input, ...c.alt.input } }, R);
      const ak = Object.keys(c.alt.expect);
      return { label: c.alt.label, same: ak.every((k) => o[k] === c.alt.expect[k]),
        expect_text: valuesText(ak, c.alt.expect), walapp_text: valuesText(ak, o) };
    })() : null;
    const tail = (x) => (alt ? `; ${alt.label} ${x}` : '');
    return {
      id: c.id,
      calc: c.calc,
      calc_label: CALCS[c.calc].label,
      url: CALCS[c.calc].url,
      what: c.what,
      basis: c.basis,
      input: c.input,     // 다른 페이지가 값을 그대로 읽을 수 있게(/rates/ 의 최저임금 월 환산액 등)
      expect: c.expect,
      input_text: inputText(c),
      expect_text: valuesText(keys, c.expect) + tail(alt && alt.expect_text),
      walapp_text: valuesText(keys, out) + tail(alt && alt.walapp_text),
      same: keys.every((k) => out[k] === c.expect[k]) && (!alt || alt.same),
      provisional: note !== null,
      provisional_note: note,
    };
  });
  return {
    file: FIXTURE_LAW,
    total: cases.length,
    matched: cases.filter((c) => c.same).length,
    provisional: cases.filter((c) => c.provisional).length,
    cases,
  };
}

// ── 모두 모아서 ──────────────────────────────────────────────────────────
/** withPdf=false 면 원문 PDF 를 읽지 않는다(pdftotext 가 없는 곳의 검사용). 그때 withholding 은 null */
export function buildVerification({ withPdf = true } = {}) {
  const R = readJson('_data/rates.json');
  const insurance = buildInsurance(R, readJson(FIXTURE_4INSURE));
  const withholding = withPdf ? buildWithholding(R) : null;
  const law = buildLaw(R, readJson(FIXTURE_LAW));
  const whOk = !withholding || withholding.every((w) => w.cells_matched === w.cells_compared && w.lookups_matched === w.lookups
    && w.at_10000_ok && w.formulas_matched === w.formulas && w.child_credit_ok && w.samples.every((s) => s.same));
  return {
    _about: 'scripts/calc/build_verification.mjs 가 만든 파일. 손으로 고치지 말 것. tests/verification.test.mjs 가 지금 자료로 다시 만든 것과 같은지 본다.',
    insurance,
    withholding,
    withholding_ratios: E.WITHHOLDING_RATIOS,
    law,
    all_ok: insurance.matched + insurance.intentional_fields === insurance.compared && insurance.diff_total === 0 && whOk && law.matched === law.total,
  };
}
