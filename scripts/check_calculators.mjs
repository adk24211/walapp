/**
 * 계산기 7개를 실제 브라우저로 돌려 본다. 엔진 검사(tests/)가 통과해도 화면에서 깨질 수 있다 —
 * 입력칸 이름이 하나 틀리거나, 쉼표가 든 금액을 못 읽거나, 결과를 그릴 자리를 못 찾으면.
 *
 *  ① 미리 그린 결과 = 브라우저가 다시 그린 결과  (빌드와 화면이 같은 함수를 쓰는지)
 *  ② 값을 바꿔 계산하면, 화면의 금액 = 엔진이 계산한 금액
 *  ③ 잘못된 값을 넣으면 사람이 읽는 오류 문구가 나오고 결과는 그대로
 *  ④ 광고 자리는 입력칸·버튼·접는 칸 제목 줄에서 150px 이상 떨어져 있다(실수 클릭 방지, AdSense 정책)
 *  ⑤ 모바일(390px)에서 계산하기를 누르면 답(결과 카드의 큰 숫자)이 버튼 바로 아래(200px 안)에 보인다
 *  ⑥ 자바스크립트 오류 없음, 가로 넘침 없음
 *  ⑦ 공유 주소로 들어오면 값을 채워 계산하고 주소창에서 지운다. 답이 화면 안에 보인다
 *  ⑧ 비운 선택 칸(비과세·통상임금)도 공유 주소에 남아, 받은 사람이 같은 결과를 본다
 *  ⑨ 지난 기준 달(ym)이 든 공유 주소는 오늘 기준 달을 덮어쓰지 않는다
 *  ⑩ 값을 바꾸고 계산하기를 누르지 않으면 지난 결과라고 표시하고, 되돌리면 표시를 지운다
 *  ⑪ 연차: 반차(0.5일)를 받고, 스테퍼가 소수를 지키고, 스테퍼 이름이 겹치지 않는다
 *  ⑫ 실수령액: '실수령액으로 연봉 찾기' 의 큰 숫자·검산 줄 = 엔진, 퇴직금 포함 연봉(÷ 13) = 엔진,
 *     칸을 바꾸면 방금 결과로 금액을 옮기고(4,000만 원 → 그 실수령액 → 다시 4,000만 원), 공유 주소로 같은 결과
 *  ⑬ 발표 전 값으로 계산한 달(실수령액·4대보험·실업급여): 화면의 '아직 정해지지 않은 값' 이 결과 복사 글에도 붙는다
 *
 *   bundle exec jekyll build -d _site_check && node scripts/check_calculators.mjs _site_check
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as V from '../assets/js/calc/views.mjs';
import * as E from '../assets/js/calc/engine.mjs';

const ARG = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '_site_check';
const ROOT = path.resolve(process.cwd(), ARG);
const BASEURL = '/walapp';
const R = JSON.parse(fs.readFileSync(new URL('../_data/rates.json', import.meta.url)));
const tables = {};
for (const t of R.income_tax.tables) tables[t.data] = JSON.parse(fs.readFileSync(new URL(`../_data/${t.data}.json`, import.meta.url)));

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.startsWith(BASEURL)) p = p.slice(BASEURL.length);
  let f = path.join(ROOT, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}${BASEURL}`;

// 바꿔 넣을 값 — 기본값과 일부러 다르게, 경계(윤년 2월·상한·자녀 공제·50세 이상)를 섞었다.
const SCENARIOS = {
  salary: { url: '/salary/', set: { basis: 'month', amount: '3,000,000', nonTaxable: '200000', family: '3', children: '1', ratio: '120' },
    input: { basis: 'month', amount: 3_000_000, nonTaxable: 200_000, family: 3, children: 1, ratio: 120 }, ym: true,
    bad: { amount: '' } },
  // 같은 계산기의 다른 방식 — calc 가 엔진 쪽 이름
  salarySeverance: { calc: 'salary', url: '/salary/', set: { basis: 'year', amount: '52,000,000', severanceIncluded: true, nonTaxable: '200000', family: '2', children: '0', ratio: '100' },
    input: { basis: 'year', amount: 52_000_000, severanceIncluded: true, nonTaxable: 200_000, family: 2, children: 0, ratio: 100 }, ym: true,
    bad: { amount: '1000' } },
  salaryNet: { calc: 'salary', url: '/salary/', set: { basis: 'net', amount: '3,000,000', nonTaxable: '200000', family: '3', children: '1', ratio: '100' },
    input: { basis: 'net', amount: 3_000_000, nonTaxable: 200_000, family: 3, children: 1, ratio: 100 }, ym: true,
    bad: { amount: '300' } },
  insurance: { url: '/insurance/', set: { pay: '7000000', companySize: 'over1000' }, input: { pay: 7_000_000, companySize: 'over1000' }, ym: true,
    bad: { pay: 'abc' } },
  weekly: { url: '/weekly-holiday-pay/', set: { hourly: '12000', weeklyHours: '25' }, input: { hourly: 12_000, weeklyHours: 25 }, bad: { weeklyHours: '80' } },
  minimum: { url: '/minimum-wage/', set: { year: 'next', weeklyHours: '30', monthlyPay: '1,500,000' }, input: { weeklyHours: 30, monthlyPay: 1_500_000 }, bad: { weeklyHours: '' } },
  severance: { url: '/severance/', set: { startDate: '2020-02-29', lastWorkDate: '2026-02-27', monthlyWage: '4200000', bonusAnnual: '3000000' },
    input: { startDate: '2020-02-29', lastWorkDate: '2026-02-27', monthlyWage: 4_200_000, bonusAnnual: 3_000_000, leavePayAnnual: 0 },
    bad: { lastWorkDate: '2019-01-01' } },
  leave: { url: '/annual-leave/', set: { startDate: '2023-06-01', asOfDate: '2026-03-15', used: '2', wageType: 'hourly', wage: '11000', daysPerWeek: '4', dailyHours: '6' },
    input: { startDate: '2023-06-01', asOfDate: '2026-03-15', used: 2, wageType: 'hourly', wage: 11_000, daysPerWeek: 4, dailyHours: 6 }, bad: { asOfDate: '2022-01-01' } },
  unemployment: { url: '/unemployment/', set: { leaveDate: '2026-10-31', age: '55', insuredYears: '12', monthlyWage: '2500000', dailyHours: '8' },
    input: { leaveDate: '2026-10-31', age: 55, disabled: false, insuredYears: 12, monthlyWage: 2_500_000, dailyHours: 8 }, bad: { age: '7' } },
  // 체크 상자('월 임금이 모두 매달 고정으로 받는 돈이에요')를 풀면 월 통상임금 칸이 열린다 — 비우면 그 칸의 오류
  unemploymentOrdinary: { calc: 'unemployment', url: '/unemployment/',
    set: { leaveDate: '2026-05-27', age: '40', insuredYears: '7', monthlyWage: '3,500,000', allFixed: false, ordinaryMonthly: '2,600,000', dailyHours: '7' },
    input: { leaveDate: '2026-05-27', age: 40, disabled: false, insuredYears: 7, monthlyWage: 3_500_000, allFixed: false, ordinaryMonthly: 2_600_000, wages3m: null, dailyHours: 7 },
    bad: { ordinaryMonthly: '' } },
  // 3개월 임금 총액만 넣고 월 임금 칸은 기본값(3,000,000원) 그대로, '모두 고정급' 체크 그대로 — 1일 통상임금은 월 임금 칸에서 오므로
  // 화면이 그 출처와 '3개월 총액과 많이 달라요' 를 알려야 한다(notes). 총액이 10% 넘게 적으면 계산하지 않는다(아래 ⑧-4)
  unemploymentWages3m: { calc: 'unemployment', url: '/unemployment/',
    set: { leaveDate: '2026-12-01', age: '35', insuredYears: '4', wages3m: '12,000,000', dailyHours: '8' },
    input: { leaveDate: '2026-12-01', age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: 12_000_000, dailyHours: 8 },
    notes: [/‘월 임금’ 칸의 3,000,000원을 월 통상임금으로 보고/, /많이 달라요/],
    bad: { monthlyWage: '' } },
  // 퇴직금도 같은 체크 상자 — 풀고 월 통상임금을 적게 넣으면 평균임금으로, 비우면 그 칸의 오류(2026-12-01 정확성 재검증 5)
  severanceOrdinary: { calc: 'severance', url: '/severance/',
    set: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: '3,500,000', allFixed: false, ordinaryMonthly: '2,600,000' },
    input: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_500_000, allFixed: false, ordinaryMonthly: 2_600_000, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0 },
    bad: { ordinaryMonthly: '' } },
  // 실업급여 주 근무일수 — 주 4일 × 8시간이면 월 기준시간이 (32 + 6.4) × 365 ÷ 84(1일 통상임금이 주 5일보다 크다)
  unemploymentDays: { calc: 'unemployment', url: '/unemployment/',
    set: { leaveDate: '2026-11-30', age: '35', insuredYears: '4', monthlyWage: '2,400,000', daysPerWeek: '4', dailyHours: '8' },
    input: { leaveDate: '2026-11-30', age: 35, disabled: false, insuredYears: 4, monthlyWage: 2_400_000, allFixed: true, ordinaryMonthly: null, wages3m: null, dailyHours: 8, daysPerWeek: 4 },
    bad: { daysPerWeek: '9' } },
  // 퇴직금 근무 시간(정확성 재검증 6·7) — 주 6일·하루 6.67시간이면 1일 통상임금이 하루 40/6시간·주휴 하루치 기준이라 평균임금이 더 크다.
  // 잘못된 값: 상시 5명 이상인데 하루 9시간(근로기준법 제50조) — 하루 시간 칸에서 막는다(정확성 재검증 7)
  severanceDays: { calc: 'severance', url: '/severance/',
    set: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: '3,000,000', daysPerWeek: '6', dailyHours: '6.67' },
    input: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0, daysPerWeek: 6, dailyHours: 6.67 },
    notes: [/주휴시간을 하루치 대신 8시간으로/],
    bad: { dailyHours: '9' } },
  // 상시 5명 미만 체크(정확성 재검증 7) — 주 6일 × 8시간을 자르지 않고 (48 + 8)시간으로
  severanceUnder5: { calc: 'severance', url: '/severance/',
    set: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: '3,000,000', daysPerWeek: '6', dailyHours: '8', under5: true },
    input: { startDate: '2021-03-02', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0, daysPerWeek: 6, dailyHours: 8, under5: true },
    bad: { dailyHours: '0' } },
  // 상시 5명 미만 사업장의 2012년 이전 근무분(정확성 재검증 8) — 2010.12.1~2012.12.31 은 50%, 그 전은 빼고 센다(근로자퇴직급여 보장법 부칙)
  severanceSmallOld: { calc: 'severance', url: '/severance/',
    set: { startDate: '2011-03-02', lastWorkDate: '2026-11-30', monthlyWage: '3,000,000', daysPerWeek: '5', dailyHours: '8', under5: true },
    input: { startDate: '2011-03-02', lastWorkDate: '2026-11-30', monthlyWage: 3_000_000, allFixed: true, ordinaryMonthly: null, wages3m: null, bonusAnnual: 0, leavePayAnnual: 0, daysPerWeek: 5, dailyHours: 8, under5: true },
    notes: [/전 기간을 100%로 세면/],
    bad: { lastWorkDate: '2010-01-01' } },
  // 하한액 계산용 1일 소정근로시간(접어 둔 칸, 정확성 재검증 7) — 주 16시간 계약: 1일 통상임금은 16 ÷ 5 = 3.2시간, 하한은 (16 + 3.2) ÷ 48 × 8 → 4시간
  unemploymentFloor: { calc: 'unemployment', url: '/unemployment/',
    set: { leaveDate: '2026-12-31', age: '35', insuredYears: '4', monthlyWage: '2,502,857', daysPerWeek: '2', dailyHours: '8', floorHours: '3.2' },
    input: { leaveDate: '2026-12-31', age: 35, disabled: false, insuredYears: 4, monthlyWage: 2_502_857, allFixed: true, ordinaryMonthly: null, wages3m: null, dailyHours: 8, daysPerWeek: 2, floorHours: 3.2 },
    bad: { floorHours: '30' } },
  // 3개월 임금 총액 직접 넣기(접어 둔 칸)
  severanceWages3m: { calc: 'severance', url: '/severance/', set: { startDate: '2019-04-15', lastWorkDate: '2026-05-27', monthlyWage: '3,000,000', wages3m: '8,800,000' },
    input: { startDate: '2019-04-15', lastWorkDate: '2026-05-27', monthlyWage: 3_000_000, wages3m: 8_800_000, bonusAnnual: 0, leavePayAnnual: 0 },
    bad: { wages3m: '9000' } },
};

const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
let failed = 0;
const fail = (msg) => { failed++; console.log(`  ✗ ${msg}`); };
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const amountOf = (t) => Number(t.replace(/[^\d.]/g, ''));
// 바깥 요청은 막는다. 광고 스크립트(adsbygoogle.js)만은 '받은 것처럼' 작은 스크립트로 대신한다 — 실제로 못 받으면
// 빈 광고 칸을 숨기게 되어 있어서(ads.js), 막아 버리면 광고 칸이 사라져 광고와 누르는 곳 거리를 잴 수 없다.
// 광고 단위가 실린 빌드에서 광고 칸은 채워지지 않은 채(상태 없음) 250px 상자로 남아, 실제 광고가 그 자리에 들어온 것처럼 잰다.
const ADS_STUB = 'window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.loaded=true;';
const localOnly = (route) => {
  const u = route.request().url();
  if (u.startsWith(base.split('/walapp')[0])) return route.continue();
  if (u.includes('/adsbygoogle.js')) return route.fulfill({ contentType: 'text/javascript', body: ADS_STUB });
  return route.abort();
};
async function open(url, viewport = { width: 1280, height: 900 }, before) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', localOnly);
  if (before) await before(page);
  await page.goto(base + url, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  page.jsErrors = errors;
  return page;
}
const asOf = fs.readFileSync(path.join(ROOT, 'salary', 'index.html'), 'utf8').match(/data-asof="(\d{4}-\d{2}-\d{2})"/)?.[1];

for (const [name, sc] of Object.entries(SCENARIOS)) {
  const key = sc.calc || name;
  console.log(`▸ ${name}  ${sc.url}`);
  for (const vp of [{ width: 1280, height: 900, name: '데스크톱' }, { width: 390, height: 844, name: '모바일' }]) {
    const page = await browser.newPage({ viewport: vp });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', localOnly);
    await page.goto(base + sc.url, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    // ① 미리 그린 것과 다시 그린 것(같은 페이지의 다른 방식에서는 되풀이하지 않는다)
    if (vp.name === '데스크톱' && !sc.calc) {
      const raw = fs.readFileSync(path.join(ROOT, sc.url, 'index.html'), 'utf8');
      const pre = raw.match(/<div class="slip" data-slot="slip">([\s\S]*?)<\/div>\s*<div class="after-slip">/)?.[1] ?? '';
      const now = await page.$eval('[data-slot="slip"]', (el) => el.innerHTML);
      const textOf = async (html) => page.evaluate((h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; }, html);
      if (norm(await textOf(pre)) !== norm(await textOf(now))) fail('미리 그린 명세서와 브라우저가 다시 그린 명세서가 다릅니다');
    }

    // ② 값 바꾸고 계산 — 좁은 화면에서 접어 둔 부가 조건(details.more)은 사람이 하듯 펼친 뒤 넣는다
    await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
    for (const [name, val] of Object.entries(sc.set)) {
      const el = await page.$(`#calc-form [name="${name}"]`);
      if (!el) { fail(`입력칸 ${name} 이 없습니다`); continue; }
      const type = await el.evaluate((e) => (e.tagName === 'SELECT' ? 'select' : e.type));
      if (type === 'checkbox') {
        await page.setChecked(`#calc-form [name="${name}"]`, Boolean(val));
      } else if (type === 'radio') {
        const v = val === 'next' ? await page.$$eval(`#calc-form [name="${name}"]`, (els) => els[els.length - 1].value) : val;
        await page.check(`#calc-form [name="${name}"][value="${v}"]`, { force: true });
        if (name === 'year') sc.input.year = Number(v);
      } else if (type === 'select') await page.selectOption(`#calc-form [name="${name}"]`, val);
      else if (type === 'date') await el.fill(val);
      else { await el.fill(''); await el.type(val); }
    }
    if (sc.ym) sc.input.ym = await page.$eval('#calc-form [name="ym"]:checked, #calc-form input[type="hidden"][name="ym"]', (e) => e.value);
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(250);
    const shown = amountOf(await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent));
    const view = V.buildView(key, sc.input, R, tables);
    const expected = view.net.amount;
    if (shown !== expected) fail(`${vp.name}: 화면 ${shown.toLocaleString()} ≠ 엔진 ${expected.toLocaleString()}`);
    const unit = await page.$eval('[data-slot="slip"] .net-amt small', (e) => e.textContent);
    if (unit !== view.net.unit) fail(`${vp.name}: 단위 '${unit}' ≠ 엔진 '${view.net.unit}'`);
    const err = await page.$eval('[data-slot="error"]', (e) => e.textContent);
    if (err) fail(`${vp.name}: 정상 입력인데 오류 문구 "${err}"`);
    // 결과 아래 알림(notes)에 꼭 나와야 하는 문장
    if (sc.notes) {
      const notesText = norm(await page.$eval('[data-slot="notes"]', (e) => e.textContent));
      for (const re of sc.notes) if (!re.test(notesText)) fail(`${vp.name}: 결과 알림에 ${re} 가 없습니다`);
    }

    // ⑤ 모바일: 답(결과 카드의 제목·큰 숫자 .slip .net)이 버튼 바로 아래 — 결과 카드는 어느 폭이든 한 장(따로 그린 답 상자 없음)
    if (vp.name === '모바일') {
      const gap = await page.evaluate(() => {
        const b = document.querySelector('#calc-form button[type="submit"]').getBoundingClientRect();
        const a = document.querySelector('.slip .net').getBoundingClientRect();
        return a.top - b.bottom;
      });
      if (gap > 200) fail(`모바일: 답이 계산하기 버튼에서 ${Math.round(gap)}px 아래에 있습니다(200px 이내여야)`);
    }

    // ④ 광고 자리와 입력칸·버튼 거리. 결과 아래 접는 칸의 제목 줄(details.fold > summary)도 누르는 곳이라 같이 잰다 —
    //   어느 폭이든 접힌 줄이 붙은 목록 사이에 광고가 있다(docs/CALCULATORS.md 의 '접는 칸').
    const adGap = await page.evaluate(() => {
      const ads = [...document.querySelectorAll('.ad')].filter((a) => a.getBoundingClientRect().height > 0);
      // 닫힌 칸 안의 제목 줄(안쪽 줄)은 보이지 않는다 — 크롬에서도 상자가 있어 checkVisibility 로 거른다
      const vis = (e) => (e.checkVisibility ? e.checkVisibility() : e.getClientRects().length > 0);
      // 광고 바로 아래 '같이 보는 계산기' 링크도 누르는 곳이다(광고는 목록과 그 링크 사이에 하나)
      const ctrls = [...document.querySelectorAll('#calc-form, .actions .btn, .go, details.fold > summary, .rel-inline a')].filter(vis).map((e) => e.getBoundingClientRect());
      let min = Infinity;
      for (const a of ads) {
        const r = a.getBoundingClientRect();
        for (const c of ctrls) {
          const dy = r.top >= c.bottom ? r.top - c.bottom : c.top >= r.bottom ? c.top - r.bottom : 0;
          const dx = r.left >= c.right ? r.left - c.right : c.left >= r.right ? c.left - r.right : 0;
          min = Math.min(min, Math.max(dx, dy));
        }
      }
      return ads.length ? Math.round(min) : null;
    });
    if (adGap !== null && adGap < 150) fail(`${vp.name}: 광고 자리가 입력칸·버튼·접는 칸 제목 줄에서 ${adGap}px 떨어져 있습니다(150px 이상이어야)`);

    // ③ 잘못된 값
    for (const [name, val] of Object.entries(sc.bad)) {
      const el = await page.$(`#calc-form [name="${name}"]`);
      if ((await el.getAttribute('type')) === 'date') { await el.fill(val); continue; }
      await el.fill(''); if (val) await el.type(val);
    }
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(150);
    const badErr = await page.$eval('[data-slot="error"]', (e) => e.textContent);
    const after = amountOf(await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent));
    if (!badErr) fail(`${vp.name}: 잘못된 값(${JSON.stringify(sc.bad)})인데 오류 문구가 없습니다`);
    if (after !== expected) fail(`${vp.name}: 오류가 났는데 결과가 바뀌었습니다`);
    const errState = await page.evaluate(() => ({
      field: !!document.querySelector('#calc-form .field-err'),
      invalid: !!document.querySelector('#calc-form [aria-invalid="true"]'),
      stale: !!document.querySelector('.slip-area.is-stale'),
    }));
    if (!errState.field || !errState.invalid) fail(`${vp.name}: 잘못된 칸 옆에 오류 표시(field-err·aria-invalid)가 없습니다`);
    if (!errState.stale) fail(`${vp.name}: 오류가 났는데 지난 결과라는 표시(is-stale)가 없습니다`);

    // ⑥
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 0) fail(`${vp.name}: 가로 넘침 ${ov}px`);
    if (errors.length) fail(`${vp.name}: 자바스크립트 오류 — ${errors.join(' | ')}`);
    if (!failed) console.log(`  ✓ ${vp.name} — ${shown.toLocaleString()}${badErr ? ` · 오류 문구 "${badErr}"` : ''}${adGap !== null ? ` · 광고 거리 ${adGap}px` : ''}`);
    await page.close();
  }
}
// ⑦ 공유 주소로 들어오면: 값을 채워 계산하고, 주소창에서는 바로 지운다
{
  console.log('▸ 공유 주소');
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/*', localOnly);
  await page.goto(base + '/salary/#annual=50000000&family=2&evil=1', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ href: location.href, amount: document.querySelector('#calc-form [name="amount"]').value,
    family: document.querySelector('#calc-form [name="family"]').value }));
  const expected = V.buildView('salary', { basis: 'year', amount: 50_000_000, nonTaxable: 200_000, family: 2, children: 0, ratio: 100,
    ym: await page.$eval('#calc-form [name="ym"]:checked, #calc-form input[type="hidden"][name="ym"]', (e) => e.value) }, R, tables).net.amount;
  const shown = amountOf(await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent));
  if (/[#?]/.test(st.href.replace(base, ''))) fail(`공유 주소의 입력값이 주소창에 남아 있습니다: ${st.href}`);
  if (st.amount !== '50,000,000' || st.family !== '2') fail(`공유 주소의 값을 채우지 못했습니다(${st.amount}, ${st.family})`);
  if (shown !== expected) fail(`공유 주소: 화면 ${shown.toLocaleString()} ≠ 엔진 ${expected.toLocaleString()}`);
  else console.log(`  ✓ 값 채움·주소 지움 — ${shown.toLocaleString()}`);
  await page.close();

  // 홈 빠른 계산(?annual=)·공유 주소로 들어오면 답(결과 카드의 큰 숫자)이 화면 안에 있어야 한다
  for (const vp of [{ width: 390, height: 844, name: '모바일' }, { width: 1366, height: 900, name: '데스크톱' }]) {
    const pg = await open('/salary/?annual=52000000', vp);
    const r = await pg.evaluate(() => {
      const b = document.querySelector('.slip .net').getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: innerHeight, which: '답' };
    });
    if (r.top < 0 || r.bottom > r.h) fail(`${vp.name}: 빠른 계산으로 들어왔는데 ${r.which}가 화면 밖(${r.top}~${r.bottom}, 화면 ${r.h})`);
    else console.log(`  ✓ ${vp.name}: 들어오자마자 ${r.which}가 화면 안(${r.top}~${r.bottom})`);
    await pg.close();
  }
  // 연봉을 만 원 단위로 넣은 빠른 계산('4000') — 음수 실수령액 대신 그 칸의 오류, 칸이 화면 안
  {
    const pg = await open('/salary/?annual=4000', { width: 390, height: 844 });
    const r = await pg.evaluate(() => {
      const b = document.querySelector('#f-amount').getBoundingClientRect();
      return { err: document.querySelector('[data-slot="error"]').textContent, invalid: document.querySelector('#f-amount').getAttribute('aria-invalid'),
        top: Math.round(b.top), bottom: Math.round(b.bottom), h: innerHeight };
    });
    if (!/10,000원 단위로 넣었다면 40,000,000원이에요/.test(r.err) || r.invalid !== 'true') fail(`연봉 4000: 오류 문구가 "${r.err}"(aria-invalid ${r.invalid})`);
    else if (r.top < 0 || r.bottom > r.h) fail(`연봉 4000: 오류가 난 칸이 화면 밖(${r.top}~${r.bottom})`);
    else console.log(`  ✓ 연봉 4000 → "${r.err}"`);
    await pg.close();
  }
}

// ⑧ 비운 선택 칸도 공유 주소에 — 빠지면 받은 사람에게 빌드 기본값(비과세 20만 원 등)이 돌아온다
{
  console.log('▸ 비운 칸과 공유 주소');
  for (const c of [{ url: '/salary/', clear: 'nonTaxable' }, { url: '/annual-leave/', clear: 'wage' }]) {
    const page = await open(c.url);
    await page.evaluate(() => {
      window.__copied = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
    });
    await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
    await page.fill(`#calc-form [name="${c.clear}"]`, '');
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(250);
    const sent = norm(await page.$eval('.slip .net', (e) => e.textContent));
    await page.click('[data-act="copy"]');
    await page.waitForTimeout(100);
    const link = String(await page.evaluate(() => window.__copied)).trim().split('\n').pop();
    await page.close();
    if (!new RegExp(`[#&]${c.clear}=(&|$)`).test(link)) { fail(`${c.url}: 비운 ${c.clear} 칸이 공유 주소에 없습니다 — ${link}`); continue; }
    const recv = await open(link.replace(base, ''));
    const got = norm(await recv.$eval('.slip .net', (e) => e.textContent));
    const field = await recv.$eval(`#calc-form [name="${c.clear}"]`, (e) => e.value);
    if (field !== '') fail(`${c.url}: 공유 주소를 열었는데 ${c.clear} 칸이 '${field}'로 돌아왔습니다`);
    if (got !== sent) fail(`${c.url}: 보낸 결과 "${sent}" ≠ 받은 결과 "${got}"`);
    else console.log(`  ✓ ${c.url} ${c.clear} 비움 — 받은 사람도 "${got.slice(0, 40)}"`);
    if (recv.jsErrors.length) fail(`${c.url}: 자바스크립트 오류 — ${recv.jsErrors.join(' | ')}`);
    await recv.close();
  }
}

// ⑧-2 새 칸도 공유 주소로 같은 답 — 실업급여 체크 해제(allFixed=0)·월 통상임금·3개월 임금 총액, 퇴직금 3개월 임금 총액
{
  console.log('▸ 실업급여·퇴직금 새 칸과 공유 주소');
  const cases = [
    { url: '/unemployment/', key: 'unemployment', uncheck: 'allFixed', fill: { ordinaryMonthly: '2600000', wages3m: '9100000' },
      want: ['allFixed=0', 'ordinaryMonthly=2600000', 'wages3m=9100000'] },
    { url: '/severance/', key: 'severance', fill: { wages3m: '8800000' }, want: ['wages3m=8800000'] },
    { url: '/severance/', key: 'severance', uncheck: 'allFixed', fill: { ordinaryMonthly: '2400000', wages3m: '8800000', monthlyWage: '' },
      want: ['allFixed=0', 'ordinaryMonthly=2400000', 'wages3m=8800000', 'monthlyWage=&'] },
    { url: '/unemployment/', key: 'unemployment', fill: { daysPerWeek: '4' }, want: ['daysPerWeek=4'] },
    { url: '/severance/', key: 'severance', fill: { daysPerWeek: '6', dailyHours: '6.67' }, want: ['daysPerWeek=6', 'dailyHours=6.67'] },
    // 정확성 재검증 7: 상시 5명 미만 체크와 하한액 계산용 시간(접어 둔 칸)도 공유 주소로 같은 답, 받은 쪽에서 그 칸이 펼쳐진다
    { url: '/unemployment/', key: 'unemployment', check: 'under5', fill: { daysPerWeek: '6', dailyHours: '8', floorHours: '7.5' }, want: ['under5=1', 'floorHours=7.5'] },
    { url: '/severance/', key: 'severance', check: 'under5', fill: { daysPerWeek: '6', dailyHours: '9' }, want: ['under5=1', 'dailyHours=9'] },
  ];
  for (const c of cases) {
    const before = failed;
    const page = await open(c.url);
    await page.evaluate(() => {
      window.__copied = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
    });
    await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
    if (c.uncheck) {
      const aria0 = await page.$eval(`#calc-form [name="${c.uncheck}"]`, (e) => e.getAttribute('aria-expanded'));
      await page.setChecked(`#calc-form [name="${c.uncheck}"]`, false);
      const shown = await page.$eval('#calc-form [name="ordinaryMonthly"]', (e) => !e.closest('[hidden]'));
      if (!shown) fail(`${c.url}: 체크를 풀었는데 월 통상임금 칸이 숨어 있습니다`);
      // 낭독기에도 칸이 열린 것을 알린다(aria-controls 가 가리키는 칸, aria-expanded)
      const aria = await page.$eval(`#calc-form [name="${c.uncheck}"]`, (e) => ({ ctl: e.getAttribute('aria-controls'), exp: e.getAttribute('aria-expanded') }));
      const target = aria.ctl && await page.$(`#${aria.ctl} [name="ordinaryMonthly"]`);
      if (aria0 !== 'false' || aria.exp !== 'true' || !target) fail(`${c.url}: 체크 상자의 aria-controls·aria-expanded 가 맞지 않습니다(${aria0} → ${aria.exp}, ${aria.ctl})`);
    }
    if (c.check) await page.setChecked(`#calc-form [name="${c.check}"]`, true);
    for (const [k, v] of Object.entries(c.fill)) await page.fill(`#calc-form [name="${k}"]`, v);
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(250);
    const err = await page.$eval('[data-slot="error"]', (e) => e.textContent);
    if (err) fail(`${c.url}: 오류 문구 "${err}"`);
    const sent = norm(await page.$eval('.slip .net', (e) => e.textContent));
    await page.click('[data-act="copy"]');
    await page.waitForTimeout(100);
    const link = String(await page.evaluate(() => window.__copied)).trim().split('\n').pop();
    await page.close();
    for (const w of c.want) if (!link.includes(w)) fail(`${c.url}: 공유 주소에 ${w} 가 없습니다 — ${link}`);
    const recv = await open(link.replace(base, ''));
    const got = norm(await recv.$eval('.slip .net', (e) => e.textContent));
    const st = await recv.evaluate(() => ({
      checked: document.querySelector('#calc-form [name="allFixed"]')?.checked ?? null,
      expanded: document.querySelector('#calc-form [name="allFixed"]')?.getAttribute('aria-expanded') ?? null,
      ordShown: document.querySelector('#calc-form [name="ordinaryMonthly"]') ? !document.querySelector('#calc-form [name="ordinaryMonthly"]').closest('[hidden]') : null,
      w3open: document.querySelector('#calc-form [name="wages3m"]').closest('details').open,
      checkOn: document.querySelector('#calc-form [name="under5"]')?.checked ?? null,
      floorOpen: document.querySelector('#calc-form [name="floorHours"]')?.closest('details').open ?? null,
    }));
    if (got !== sent) fail(`${c.url}: 보낸 결과 "${sent}" ≠ 받은 결과 "${got}"`);
    if (c.uncheck && (st.checked !== false || st.ordShown !== true || st.expanded !== 'true')) fail(`${c.url}: 받은 쪽 체크 ${st.checked}, 통상임금 칸 보임 ${st.ordShown}, aria-expanded ${st.expanded}`);
    if (c.fill.wages3m && !st.w3open) fail(`${c.url}: 받은 쪽에서 3개월 임금 총액 칸이 접혀 있습니다`);
    if (c.check && st.checkOn !== true) fail(`${c.url}: 받은 쪽에서 ${c.check} 체크가 풀려 있습니다`);
    if (c.fill.floorHours && !st.floorOpen) fail(`${c.url}: 받은 쪽에서 하한액 계산용 시간 칸이 접혀 있습니다`);
    if (recv.jsErrors.length) fail(`${c.url}: 자바스크립트 오류 — ${recv.jsErrors.join(' | ')}`);
    await recv.close();
    if (failed === before) console.log(`  ✓ ${c.url} — 받은 사람도 "${got.slice(0, 40)}"`);
  }
}

// ⑧-3 같은 계산기 페이지에서 공유 주소를 주소창에 붙여 넣으면(# 뒤만 바뀜) 다시 열어 그 값으로 계산한다
{
  console.log('▸ 같은 페이지에 붙여 넣은 공유 주소');
  const page = await open('/unemployment/');
  const want = V.buildView('unemployment', { leaveDate: '2026-10-31', age: 55, disabled: false, insuredYears: 12, monthlyWage: 2_500_000, dailyHours: 8 }, R, tables).net.amount;
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => { location.hash = 'leaveDate=2026-10-31&age=55&insuredYears=12&monthlyWage=2500000&dailyHours=8'; })]);
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ age: document.querySelector('#calc-form [name="age"]').value, href: location.href,
    shown: document.querySelector('[data-slot="slip"] .net-amt').textContent }));
  if (st.age !== '55' || amountOf(st.shown) !== want) fail(`같은 페이지 공유 주소: 나이 ${st.age}, 화면 ${st.shown}(엔진 ${want.toLocaleString()})`);
  else if (/#/.test(st.href)) fail(`같은 페이지 공유 주소: 입력값이 주소창에 남았습니다 — ${st.href}`);
  else console.log(`  ✓ 다시 열어 ${amountOf(st.shown).toLocaleString()}`);
  await page.close();

  // 입력값이 없는 # 이동(본문 안 링크 '#ratio', '#family' — /salary/ 는 칸 이름과 제목 id 가 같다)은 다시 열지 않는다.
  // 전에는 # 뒤의 이름이 칸 이름과 같기만 하면 다시 열어, 넣은 연봉과 결과가 빌드 기본값으로 돌아갔다
  for (const anchor of ['ratio', 'family']) {
    const pg = await open('/salary/');
    if (!(await pg.$(`a[href="#${anchor}"]`))) { fail(`/salary/: a[href="#${anchor}"] 링크가 없습니다(이 검사를 고치세요)`); await pg.close(); continue; }
    await pg.fill('#calc-form [name="amount"]', '55000000');
    await pg.click('#calc-form button[type="submit"]');
    await pg.waitForTimeout(250);
    const before = await pg.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent);
    let loads = 0;
    pg.on('load', () => { loads++; });
    // 링크는 '자세한 설명' 안의 주제 칸 안에 있다(어느 폭이든 처음엔 접힘) — 사람처럼 바깥 칸부터 연다
    await pg.$eval(`a[href="#${anchor}"]`, (a) => { for (let d = a.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
    await pg.click(`a[href="#${anchor}"]`);
    await pg.waitForTimeout(600);
    const st = await pg.evaluate(() => ({ amount: document.querySelector('#calc-form [name="amount"]').value,
      shown: document.querySelector('[data-slot="slip"] .net-amt').textContent, hash: location.hash }));
    if (loads || st.amount !== '55,000,000' || st.shown !== before) fail(`/salary/ #${anchor} 링크: 페이지를 다시 열었습니다(load ${loads}번, 연봉 칸 ${st.amount}, 결과 ${st.shown} ← ${before})`);
    else console.log(`  ✓ /salary/ #${anchor} 링크는 다시 열지 않고 넣은 값 그대로(${st.hash})`);
    await pg.close();
  }
}

// ⑧-4 '모두 고정급' 체크 그대로 넣은 3개월 임금 총액이 월 임금 칸으로 센 금액보다 10% 넘게 적으면 계산하지 않고 월 임금 칸에 오류
// (정확성 재검증 6 — 전에는 월 임금 기본값으로 통상임금을 잡아 퇴직금이 크게 나왔다)
{
  console.log('▸ 3개월 임금 총액과 월 임금이 어긋날 때');
  for (const url of ['/severance/', '/unemployment/']) {
    const page = await open(url);
    await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
    const before = await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent);
    await page.fill('#calc-form [name="wages3m"]', '6000000');
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(250);
    const st = await page.evaluate(() => ({ err: document.querySelector('[data-slot="error"]').textContent,
      invalid: document.querySelector('#calc-form [name="monthlyWage"]').getAttribute('aria-invalid'),
      fieldErr: !!document.querySelector('#calc-form [name="monthlyWage"]').closest('.fcell')?.querySelector('.field-err'),
      shown: document.querySelector('[data-slot="slip"] .net-amt').textContent }));
    if (!/10% 넘게 적어요/.test(st.err) || st.invalid !== 'true' || !st.fieldErr || st.shown !== before) fail(`${url}: 어긋난 3개월 총액인데 "${st.err}"(월 임금 칸 aria-invalid ${st.invalid}, 칸 오류 ${st.fieldErr}, 결과 ${st.shown} ← ${before})`);
    // 칸 아래에는 짧은 문장만(같은 긴 글이 두 번 보이지 않게, 정확성 재검증 7)
    const fieldText = await page.$eval('#calc-form .field-err', (e) => e.textContent);
    if (!(fieldText.length * 2 < st.err.length)) fail(`${url}: 칸 아래 오류가 짧지 않아요 — "${fieldText}"`);
    else console.log(`  ✓ ${url} 월 임금 칸에 오류 — "${st.err.slice(0, 40)}…"`);
    if (page.jsErrors.length) fail(`${url}: 자바스크립트 오류 — ${page.jsErrors.join(' | ')}`);
    await page.close();
  }
}

// ⑨ 10~12월에 복사한 링크(ym=그해 12월)를 1월에 열면: 라디오가 하나뿐이어도 값을 덮어쓰지 않고 오늘 기준 달로 계산
{
  console.log('▸ 지난 기준 달이 든 공유 주소');
  const y = +asOf.slice(0, 4);
  const page = await open(`/salary/#annual=40000000&ym=${y}-12`, undefined,
    (p) => p.clock.setFixedTime(new Date(`${y + 1}-01-02T03:00:00Z`)));
  const st = await page.evaluate(() => ({
    // 1~9월에 만든 사이트는 라디오 대신 숨은 칸 하나 — 숨은 칸은 늘 '고른 값'으로 센다
    radios: [...document.querySelectorAll('#calc-form [name="ym"]')].map((r) => r.value + (r.type === 'hidden' || r.checked ? '*' : '')).join(','),
    caption: document.querySelector('[data-slot="caption"]').textContent,
    err: document.querySelector('[data-slot="error"]').textContent,
    net: document.querySelector('.slip .net-amt').textContent,
  }));
  const exp = V.buildView('salary', { basis: 'year', amount: 40_000_000, nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ratio: 100, ym: `${y + 1}-01` }, R, tables).net.amount;
  const before = failed;
  if (st.radios !== `${y + 1}-01*`) fail(`기준 달 라디오가 바뀌었습니다: ${st.radios}`);
  if (!st.caption.startsWith(`${y + 1}년 1월 요율`)) fail(`기준 달 설명이 '${st.caption}'입니다(${y + 1}년 1월이어야)`);
  if (st.err) fail(`오류 문구 "${st.err}"`);
  if (amountOf(st.net) !== exp) fail(`화면 ${st.net} ≠ ${y + 1}년 1월 요율 ${exp.toLocaleString()}`);
  if (failed === before) console.log(`  ✓ ${y + 1}-01-02에 ym=${y}-12 링크 — ${st.caption} · ${st.net}`);
  await page.close();
  // 손으로 만든 주소의 없는 달은 무시한다(오류가 남아 고칠 수 없게 되지 않게)
  const p2 = await open('/salary/#annual=40000000&ym=1999-01');
  const st2 = await p2.evaluate(() => ({ err: document.querySelector('[data-slot="error"]').textContent,
    ym: document.querySelector('#calc-form [name="ym"]:checked, #calc-form input[type="hidden"][name="ym"]')?.value }));
  if (st2.err || st2.ym === '1999-01') fail(`없는 기준 달 ym=1999-01 이 들어갔습니다(${st2.ym}, "${st2.err}")`);
  else console.log(`  ✓ 없는 기준 달은 무시 — ${st2.ym}`);
  await p2.close();
}

// ⑩ 값을 바꾸고 계산하기를 누르지 않으면 — 결과 카드를 흐리게 하고 '지난 결과예요' 를 보인다
{
  console.log('▸ 바꾼 뒤 계산 전');
  const page = await open('/salary/', { width: 390, height: 844 });
  const state = () => page.evaluate(() => {
    const m = document.querySelector('.slip-area .stale-msg');
    return { stale: !!document.querySelector('.slip-area.is-stale'), msg: !!m && getComputedStyle(m).display !== 'none' ? m.textContent : '',
      ans: document.querySelector('.slip .net-label').textContent };
  });
  const before = failed;
  await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
  await page.fill('#calc-form [name="amount"]', '60000000');
  await page.click('#calc-form [data-for="f-family"][data-step="1"]');
  const s1 = await state();
  if (!s1.stale || !/지난 결과예요/.test(s1.msg)) fail(`값을 바꿨는데 지난 결과 표시가 없습니다(${JSON.stringify(s1)})`);
  await page.click('#calc-form [data-for="f-family"][data-step="-1"]');
  await page.fill('#calc-form [name="amount"]', '40000000');
  const s2 = await state();
  if (s2.stale || s2.msg || !/월 실수령액/.test(s2.ans)) fail(`처음 값으로 되돌렸는데 지난 결과 표시가 남았습니다(${JSON.stringify(s2)})`);
  await page.fill('#calc-form [name="amount"]', '60000000');
  await page.click('#calc-form button[type="submit"]');
  await page.waitForTimeout(250);
  const s3 = await state();
  if (s3.stale || s3.msg || !/월 실수령액/.test(s3.ans)) fail(`다시 계산했는데 지난 결과 표시가 남았습니다(${JSON.stringify(s3)})`);
  if (failed === before) console.log('  ✓ 바꾸면 표시, 되돌리거나 계산하면 지움');
  await page.close();
}

// ⑪ 연차: 반차와 스테퍼
{
  console.log('▸ 연차 반차·스테퍼');
  const page = await open('/annual-leave/');
  const before = failed;
  // 근무 시간(주 근무일수·하루 시간)은 어느 폭이든 접혀 있다 — 사람처럼 펼친다
  await page.$$eval('#calc-form details', (ds) => ds.forEach((d) => { d.open = true; }));
  await page.fill('#f-used', '1.5');
  await page.click('#calc-form [data-for="f-used"][data-step="1"]');
  const v1 = await page.$eval('#f-used', (e) => e.value);
  await page.click('#calc-form [data-for="f-dpw"][data-step="1"]');
  await page.click('#calc-form [data-for="f-dpw"][data-step="-1"]');
  const dpw = await page.$eval('#f-dpw', (e) => e.value);
  await page.click('#calc-form button[type="submit"]');
  await page.waitForTimeout(250);
  const err1 = await page.$eval('[data-slot="error"]', (e) => e.textContent);
  const sub = await page.$eval('.slip .net-sub', (e) => e.textContent);
  if (v1 !== '2.5') fail(`쓴 날 1.5 에서 + 를 누르면 2.5 여야 하는데 '${v1}'`);
  if (dpw !== '5') fail(`주 근무일 스테퍼가 정수를 지키지 않습니다('${dpw}')`);
  if (err1) fail(`반차 2.5일인데 오류 "${err1}"`);
  const labels = await page.$$eval('#calc-form .stepper button', (bs) => bs.map((b) => b.getAttribute('aria-label')));
  if (new Set(labels).size !== labels.length) fail(`스테퍼 버튼 이름이 겹칩니다: ${labels.join(', ')}`);
  await page.fill('#f-used', '30');
  await page.click('#calc-form button[type="submit"]');
  await page.waitForTimeout(150);
  const err2 = await page.$eval('[data-slot="error"]', (e) => e.textContent);
  if (!err2) fail('쓴 날 30일인데 오류가 없습니다');
  await page.fill('#f-used', '20');
  await page.click('#calc-form button[type="submit"]');
  await page.waitForTimeout(150);
  const err3 = await page.$eval('[data-slot="error"]', (e) => e.textContent);
  if (!/많아요/.test(err3)) fail(`생긴 연차보다 많이 쓴 20일인데 오류가 "${err3}"`);
  if (failed === before) console.log(`  ✓ 1.5 + 1 = ${v1} · ${sub} · 20일 → "${err3}"`);
  if (page.jsErrors.length) fail(`자바스크립트 오류 — ${page.jsErrors.join(' | ')}`);
  await page.close();
}

// ⑫ 실수령액으로 연봉 찾기 · 퇴직금 포함 연봉
{
  console.log('▸ 실수령액으로 연봉 찾기 · 퇴직금 포함 연봉');
  const before = failed;
  const page = await open('/salary/');
  await page.evaluate(() => {
    window.__copied = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
  });
  const ym = await page.$eval('#calc-form [name="ym"]:checked, #calc-form input[type="hidden"][name="ym"]', (e) => e.value);
  const sb = { nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ratio: 100, ym };
  const st = () => page.evaluate(() => ({
    amount: document.querySelector('#f-amount').value,
    label: document.querySelector('[data-label-for="basis"]').textContent,
    sevHidden: document.querySelector('[data-sev]').hidden,
    big: document.querySelector('[data-slot="slip"] .net-amt').textContent,
    title: document.querySelector('[data-slot="slip"] .net-label').textContent,
    rows: [...document.querySelectorAll('[data-slot="slip"] tbody')].map((tb) => ({
      name: tb.querySelector('.grp span')?.textContent,
      amounts: [...tb.querySelectorAll('td.n')].map((td) => td.textContent),
    })),
    first: document.querySelector('[data-slot="steps"] .s-name')?.textContent,
    after: document.querySelector('[data-slot="after"]').textContent,
    err: document.querySelector('[data-slot="error"]').textContent,
  }));
  const calc = async () => { await page.click('#calc-form button[type="submit"]'); await page.waitForTimeout(250); };
  // 기본(연봉 4,000만 원) → 실수령액 칸으로 바꾸면 그 실수령액이 옮겨 오고, 계산하면 4,000만 원이 돌아온다
  const fwd = V.buildView('salary', { ...sb, basis: 'year', amount: 40_000_000 }, R, tables);
  await page.check('#calc-form [name="basis"][value="net"]', { force: true });
  const s1 = await st();
  if (amountOf(s1.amount) !== fwd.net.amount) fail(`실수령액으로 바꿨는데 금액이 ${s1.amount}(방금 결과 ${fwd.net.amount.toLocaleString()}이어야)`);
  if (s1.label !== '원하는 실수령액' || s1.sevHidden) fail(`실수령액 칸의 라벨 '${s1.label}', 퇴직금 칸 숨김 ${s1.sevHidden}`);
  await calc();
  const s2 = await st();
  const r = E.annualForNet({ ...sb, targetNet: fwd.net.amount }, R, tables);
  if (amountOf(s2.big) !== r.annual || r.annual !== 40_000_000) fail(`실수령액 ${fwd.net.amount.toLocaleString()} → 화면 ${s2.big}, 엔진 ${r.annual.toLocaleString()}(4,000만 원이어야)`);
  const chk = s2.rows.find((g) => g.name === '검산');
  const want = [fwd.net.amount, r.pay.net, r.below.net].map((n) => V.won(n));   // 명세서 칸은 '2,935,813원'
  if (!chk || chk.amounts.join('|') !== want.join('|')) fail(`검산 줄 ${JSON.stringify(chk)} ≠ 엔진 ${want.join(', ')}`);
  if (s2.title !== '필요한 연봉' || s2.first !== '찾는 방법' || s2.err) fail(`실수령액 결과: 제목 '${s2.title}', 첫 계산 과정 '${s2.first}', 오류 '${s2.err}'`);
  // 다시 연봉으로 바꾸면 찾은 연봉이 옮겨 온다
  await page.check('#calc-form [name="basis"][value="year"]', { force: true });
  const s3 = await st();
  if (amountOf(s3.amount) !== r.annual || s3.label !== '연봉') fail(`연봉으로 되돌렸는데 금액 ${s3.amount}, 라벨 '${s3.label}'`);
  // 퇴직금 포함: ÷ 13, 입력칸 아래 월 급여 표시도 13으로. 월급 칸에서는 숨는다
  await page.setChecked('#calc-form [name="severanceIncluded"]', true);
  const live = await page.$eval('[data-live="amount"]', (e) => e.textContent);
  if (!live.includes(`월 ${V.won(Math.floor(r.annual / 13))}`)) fail(`퇴직금 포함인데 월 급여 표시가 '${live}'`);
  await calc();
  const s4 = await st();
  const sev = V.buildView('salary', { ...sb, basis: 'year', amount: r.annual, severanceIncluded: true }, R, tables);
  if (amountOf(s4.big) !== sev.net.amount) fail(`퇴직금 포함 화면 ${s4.big} ≠ 엔진 ${sev.net.amount.toLocaleString()}`);
  if (s4.rows[0].amounts[0] !== V.won(Math.floor(r.annual / 13))) fail(`퇴직금 포함인데 월 급여 줄이 ${s4.rows[0].amounts[0]}`);
  await page.check('#calc-form [name="basis"][value="month"]', { force: true });
  if (!(await st()).sevHidden) fail('월급 칸인데 퇴직금 포함 칸이 보입니다');
  await page.check('#calc-form [name="basis"][value="year"]', { force: true });
  // 실수령액 + 퇴직금 포함으로 찾고 공유 주소를 열면 같은 결과
  await page.check('#calc-form [name="basis"][value="net"]', { force: true });
  await page.fill('#f-amount', '3500000');
  await calc();
  const s5 = await st();
  const r5 = E.annualForNet({ ...sb, targetNet: 3_500_000, severanceIncluded: true }, R, tables);
  if (amountOf(s5.big) !== r5.annual) fail(`실수령액 350만 원(퇴직금 포함) 화면 ${s5.big} ≠ 엔진 ${r5.annual.toLocaleString()}`);
  await page.click('[data-act="copy"]');
  await page.waitForTimeout(100);
  const link = String(await page.evaluate(() => window.__copied)).trim().split('\n').pop();
  if (!/basis=net/.test(link) || !/severanceIncluded=1/.test(link)) fail(`공유 주소에 방식·퇴직금 포함이 없습니다: ${link}`);
  if (page.jsErrors.length) fail(`자바스크립트 오류 — ${page.jsErrors.join(' | ')}`);
  await page.close();
  for (const vp of [{ width: 1280, height: 900, name: '데스크톱' }, { width: 390, height: 844, name: '모바일' }]) {
    const recv = await open(link.replace(base, ''), vp);
    const s6 = await recv.evaluate(() => ({
      big: document.querySelector('[data-slot="slip"] .net-amt').textContent,
      label: document.querySelector('[data-label-for="basis"]').textContent,
      sev: document.querySelector('[name="severanceIncluded"]').checked,
      ans: document.querySelector('.slip .net-label').textContent.trim(),
      ov: document.documentElement.scrollWidth - innerWidth,
    }));
    if (amountOf(s6.big) !== r5.annual || s6.label !== '원하는 실수령액' || !s6.sev) fail(`${vp.name}: 공유 주소로 연 결과 ${JSON.stringify(s6)}`);
    if (!s6.ans.startsWith('필요한 연봉')) fail(`${vp.name}: 결과 카드 제목이 '${s6.ans.slice(0, 30)}'`);
    if (s6.ov > 0) fail(`${vp.name}: 가로 넘침 ${s6.ov}px`);
    if (recv.jsErrors.length) fail(`${vp.name}: 자바스크립트 오류 — ${recv.jsErrors.join(' | ')}`);
    await recv.close();
  }
  if (failed === before) console.log(`  ✓ 4,000만 원 → ${fwd.net.amount.toLocaleString()}원 → ${r.annual.toLocaleString()}원 · 퇴직금 포함 ${sev.net.amount.toLocaleString()}원 · 350만 원(퇴직금 포함) → ${r5.annual.toLocaleString()}원, 공유 주소 같음`);
}
// ⑬ 발표 전 값(provisional)으로 계산한 달 — 화면의 '아직 정해지지 않은 값' 문장이 '결과 복사' 글에도 붙는다.
//    정해지지 않은 금액이 '2027년 1월 요율' 이라는 확정 표현으로만 복사되어 퍼지지 않게(2026-12-01 정확성 재검증).
//    자료에서 그런 달을 찾아 브라우저 시계를 그달로 돌린다(실업급여는 그달에 이직한 날). 그런 달이 자료에 없으면 건너뛴다.
{
  console.log('▸ 발표 전 값으로 계산한 달의 결과 복사');
  const before = failed;
  const INS = ['pension_rate', 'pension_band', 'health', 'employment'];
  const ymAdd = (ym, n) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; return `${y + Math.floor(m / 12)}-${String(((m % 12) + 12) % 12 + 1).padStart(2, '0')}`; };
  let provYm = null;
  for (let ym = asOf.slice(0, 7); ym <= R.supported_until && !provYm; ym = ymAdd(ym, 1)) if (V.provisionalItems(R, ym, INS).length) provYm = ym;
  const uProv = R.unemployment.find((p) => p.provisional);
  const cases = [];
  if (provYm) {
    const base = { nonTaxable: R.income_tax.meal_nontaxable_monthly, family: 1, children: 0, ratio: 100, ym: provYm };
    cases.push({ url: '/salary/#annual=40000000', clock: provYm, items: V.provisionalItems(R, provYm, INS),
      want: V.buildView('salary', { basis: 'year', amount: 40_000_000, ...base }, R, tables).copy });
    cases.push({ url: '/insurance/#pay=3000000', clock: provYm, items: V.provisionalItems(R, provYm, INS),
      want: V.buildView('insurance', { pay: 3_000_000, companySize: 'under150', ym: provYm }, R, tables).copy });
  }
  if (uProv) {
    const leaveDate = `${uProv.from}-15`;
    cases.push({ url: `/unemployment/#leaveDate=${leaveDate}&age=35&insuredYears=4&monthlyWage=3000000&dailyHours=8`, clock: null,
      items: V.provisionalItems(R, uProv.from, ['unemployment']),
      want: V.buildView('unemployment', { leaveDate, age: 35, disabled: false, insuredYears: 4, monthlyWage: 3_000_000, dailyHours: 8 }, R, tables).copy });
  }
  if (!cases.length) console.log('  · 자료에 발표 전 값이 없어 건너뜀');
  for (const c of cases) {
    const page = await open(c.url, undefined, async (p) => {
      if (c.clock) await p.clock.setFixedTime(new Date(`${c.clock}-02T03:00:00Z`));
      await p.addInitScript(() => {
        window.__copied = '';
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
      });
    });
    const notes = norm(await page.$eval('[data-slot="notes"]', (e) => e.textContent));
    await page.click('[data-act="copy"]');
    await page.waitForTimeout(100);
    const copied = String(await page.evaluate(() => window.__copied));
    const body = copied.trim().split('\n').slice(0, -1).join('\n');   // 마지막 줄은 공유 주소
    const path0 = c.url.split('#')[0];
    if (!/아직 정해지지 않은 값이 있어요/.test(notes)) fail(`${path0}: 화면에 발표 전 값 안내가 없습니다 — "${notes.slice(0, 80)}"`);
    if (!c.items.every((it) => body.includes(it)) || !/예상 금액이에요\. 아직 정해지지 않은 값: /.test(body)) fail(`${path0}: 복사한 글에 발표 전 값 줄이 없습니다 — ${JSON.stringify(body)}`);
    else if (body !== c.want) fail(`${path0}: 복사한 글이 엔진과 다릅니다\n    화면 ${JSON.stringify(body)}\n    엔진 ${JSON.stringify(c.want)}`);
    if (page.jsErrors.length) fail(`${path0}: 자바스크립트 오류 — ${page.jsErrors.join(' | ')}`);
    await page.close();
  }
  if (cases.length && failed === before) console.log(`  ✓ ${cases.map((c) => c.url.split('#')[0]).join(' · ')} — 복사한 글에도 '아직 정해지지 않은 값' 줄${provYm ? `(${provYm})` : ''}`);
}

await browser.close();
server.close();
if (failed) { console.log(`\n문제 ${failed}건`); process.exit(1); }
console.log('\n계산기 7개 모두 통과');
