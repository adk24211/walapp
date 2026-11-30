/**
 * 계산기 7개를 실제 브라우저로 돌려 본다. 엔진 검사(tests/)가 통과해도 화면에서 깨질 수 있다 —
 * 입력칸 이름이 하나 틀리거나, 쉼표가 든 금액을 못 읽거나, 결과를 그릴 자리를 못 찾으면.
 *
 *  ① 미리 그린 결과 = 브라우저가 다시 그린 결과  (빌드와 화면이 같은 함수를 쓰는지)
 *  ② 값을 바꿔 계산하면, 화면의 금액 = 엔진이 계산한 금액
 *  ③ 잘못된 값을 넣으면 사람이 읽는 오류 문구가 나오고 결과는 그대로
 *  ④ 광고 자리는 입력칸·버튼에서 150px 이상 떨어져 있다(실수 클릭 방지, AdSense 정책)
 *  ⑤ 모바일(390px)에서 계산하기를 누르면 답이 버튼 바로 아래(한 화면 안)에 보인다
 *  ⑥ 자바스크립트 오류 없음, 가로 넘침 없음
 *
 *   bundle exec jekyll build -d _site_check && node scripts/check_calculators.mjs _site_check
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as V from '../assets/js/calc/views.mjs';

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
};

const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
let failed = 0;
const fail = (msg) => { failed++; console.log(`  ✗ ${msg}`); };
const norm = (s) => s.replace(/\s+/g, ' ').trim();

for (const [key, sc] of Object.entries(SCENARIOS)) {
  console.log(`▸ ${key}  ${sc.url}`);
  for (const vp of [{ width: 1280, height: 900, name: '데스크톱' }, { width: 390, height: 844, name: '모바일' }]) {
    const page = await browser.newPage({ viewport: vp });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => (route.request().url().startsWith(base.split('/walapp')[0]) ? route.continue() : route.abort()));
    await page.goto(base + sc.url, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    // ① 미리 그린 것과 다시 그린 것
    if (vp.name === '데스크톱') {
      const raw = fs.readFileSync(path.join(ROOT, sc.url, 'index.html'), 'utf8');
      const pre = raw.match(/<div class="slip" data-slot="slip">([\s\S]*?)<\/div>\s*<div class="after-slip">/)?.[1] ?? '';
      const now = await page.$eval('[data-slot="slip"]', (el) => el.innerHTML);
      const textOf = async (html) => page.evaluate((h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; }, html);
      if (norm(await textOf(pre)) !== norm(await textOf(now))) fail('미리 그린 명세서와 브라우저가 다시 그린 명세서가 다릅니다');
    }

    // ② 값 바꾸고 계산
    for (const [name, val] of Object.entries(sc.set)) {
      const el = await page.$(`#calc-form [name="${name}"]`);
      if (!el) { fail(`입력칸 ${name} 이 없습니다`); continue; }
      const type = await el.evaluate((e) => (e.tagName === 'SELECT' ? 'select' : e.type));
      if (type === 'radio') {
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
    const shown = Number((await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent)).replace(/[^\d]/g, ''));
    const expected = V.buildView(key, sc.input, R, tables).net.amount;
    if (shown !== expected) fail(`${vp.name}: 화면 ${shown.toLocaleString()} ≠ 엔진 ${expected.toLocaleString()}`);
    const err = await page.$eval('[data-slot="error"]', (e) => e.textContent);
    if (err) fail(`${vp.name}: 정상 입력인데 오류 문구 "${err}"`);

    // ⑤ 모바일: 답이 버튼 바로 아래
    if (vp.name === '모바일') {
      const gap = await page.evaluate(() => {
        const b = document.querySelector('#calc-form button[type="submit"]').getBoundingClientRect();
        const a = document.querySelector('[data-slot="answer"]').getBoundingClientRect();
        return a.top - b.bottom;
      });
      if (gap > 200) fail(`모바일: 답이 계산하기 버튼에서 ${Math.round(gap)}px 아래에 있습니다(200px 이내여야)`);
    }

    // ④ 광고 자리와 입력칸·버튼 거리
    const adGap = await page.evaluate(() => {
      const ads = [...document.querySelectorAll('.ad')].filter((a) => a.getBoundingClientRect().height > 0);
      const ctrls = [...document.querySelectorAll('#calc-form, .actions .btn, .go')].map((e) => e.getBoundingClientRect());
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
    if (adGap !== null && adGap < 150) fail(`${vp.name}: 광고 자리가 입력칸·버튼에서 ${adGap}px 떨어져 있습니다(150px 이상이어야)`);

    // ③ 잘못된 값
    for (const [name, val] of Object.entries(sc.bad)) {
      const el = await page.$(`#calc-form [name="${name}"]`);
      if ((await el.getAttribute('type')) === 'date') { await el.fill(val); continue; }
      await el.fill(''); if (val) await el.type(val);
    }
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(150);
    const badErr = await page.$eval('[data-slot="error"]', (e) => e.textContent);
    const after = Number((await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent)).replace(/[^\d]/g, ''));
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
  await page.route('**/*', (route) => (route.request().url().startsWith(base.split('/walapp')[0]) ? route.continue() : route.abort()));
  await page.goto(base + '/salary/#annual=50000000&family=2&evil=1', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ href: location.href, amount: document.querySelector('#calc-form [name="amount"]').value,
    family: document.querySelector('#calc-form [name="family"]').value }));
  const expected = V.buildView('salary', { basis: 'year', amount: 50_000_000, nonTaxable: 200_000, family: 2, children: 0, ratio: 100,
    ym: await page.$eval('#calc-form [name="ym"]:checked, #calc-form input[type="hidden"][name="ym"]', (e) => e.value) }, R, tables).net.amount;
  const shown = Number((await page.$eval('[data-slot="slip"] .net-amt', (e) => e.textContent)).replace(/[^\d]/g, ''));
  if (/[#?]/.test(st.href.replace(base, ''))) fail(`공유 주소의 입력값이 주소창에 남아 있습니다: ${st.href}`);
  if (st.amount !== '50,000,000' || st.family !== '2') fail(`공유 주소의 값을 채우지 못했습니다(${st.amount}, ${st.family})`);
  if (shown !== expected) fail(`공유 주소: 화면 ${shown.toLocaleString()} ≠ 엔진 ${expected.toLocaleString()}`);
  else console.log(`  ✓ 값 채움·주소 지움 — ${shown.toLocaleString()}`);
  await page.close();
}
await browser.close();
server.close();
if (failed) { console.log(`\n문제 ${failed}건`); process.exit(1); }
console.log('\n계산기 7개 모두 통과');
