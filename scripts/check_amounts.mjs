/**
 * 화면에 보이는 금액이 모두 '세 자리 쉼표 + 원' 인지 본다 — 3,333,333원, −148,810원, 2,935,813원.
 *
 * 왜 기계가 보나: 금액은 템플릿(Liquid)·계산기 자바스크립트·마크다운 표 세 곳에서 나온다. 한 곳을 고쳐도
 * 다른 곳에 '3,333,333'(원 없음)이나 '4,000만 원'(정확한 금액 없음)이 남기 쉽고, 눈으로는 다 못 찾는다.
 *
 * 빌드한 쪽마다 실제 브라우저로 열어(390px·1280px, 접힌 칸은 펼쳐서) 보이는 글자를 읽고, 계산기는 기본값과
 * 공유 주소로 넣은 다른 값으로 계산한 결과와 '결과 복사' 글, 잘못 넣었을 때의 오류 문구까지 읽는다.
 * 아래 중 하나라도 있으면 실패한다.
 *
 *  ① 쉼표 없는 네 자리 이상 숫자 — 40000000, 4000만. 연도(2026년)·날짜(2026.3.1)·판례 번호(2007다90760)·
 *     법령 번호(제21473호)·전화번호(1350, 1833-6972)·주소창 글자는 금액이 아니라 뺀다.
 *  ② 쉼표가 든 숫자 뒤에 '원' 이 없다 — 3,333,333 · (410,000~6,590,000). 금액이 아닌 단위
 *     (명·인·일·시간·%·년·월·호·건·개·세·주·회·곳·구간 …)가 붙은 수는 괜찮다.
 *  ③ 만·억 표기 — '연봉 4,000만 원', '293만 5,813원', '100억 원'. 정확한 금액(2,935,813원)이 곁에 있어도
 *     실패한다 — 사장님 요청이 '모든 화면의 금액 데이터' 라 읽기 도움으로 붙이는 것도 쓰지 않는다.
 *  ④ 숫자 없이 '천 원'·'만 원'·'억 원' 으로 쓴 금액 — '천 원 미만' 은 '1,000원 미만' 으로.
 *  ⑤ 머리에 '(원)' — 칸마다 원을 붙이므로 '금액(원)' 같은 단위 머리를 두지 않는다.
 *  ⑥ 표 칸·계산 과정·결과 줄에 숫자만 덩그러니 — '0', '500'. 단위를 붙인다.
 *  ⑦ 금액 입력칸이 쉼표로 바뀌지 않거나(1234567 → 1,234,567) 뒤에 '원' 이 없다.
 *  ⑧ title·meta description·aria-label·title·placeholder 에도 ①~④.
 *  ⑨ 오류 문구에도 ①~④ — 계산하기를 누르면 나오는 '연봉 … 안에서 찾을 수 있어요' 같은 글. 오류가 안 나오면 그것도 실패
 *     (검사할 글이 없어 조용히 넘어가지 않게).
 *
 * 이 검사를 만든 날(2026-12-01), 금액에 원을 붙이기 전 빌드(615e9f32a)에서는 3,573건(45곳)이 걸렸다.
 *
 *   node scripts/check_amounts.mjs [빌드경로]
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ARG = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '_site_check';
const ROOT = path.resolve(process.cwd(), ARG);
const BASEURL = '/walapp';
if (!fs.existsSync(ROOT)) { console.error(`빌드 결과가 없어요: ${ROOT}`); process.exit(1); }

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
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
const origin = `http://127.0.0.1:${server.address().port}`;
const base = origin + BASEURL;

// ── 글자 규칙(①②④⑤) ─────────────────────────────────────────────────────
// 금액이 아닌 숫자를 먼저 가린다. 가린 자리는 같은 길이의 '§' 로 바꿔 앞뒤 글자 위치가 그대로 남게 한다.
const MASKS = [
  /https?:\/\/\S+/g,                                                   // 주소(공유 주소의 amount=40000000 등)
  /[\w.+-]+@[\w.-]+/g,                                                 // 메일
  /\b[\w.-]+\.(?:io|com|kr|net|org)(?:\/\S*)?/g,                       // 도메인
  /(?<!\d)(?:19|20|21)\d{2}(?:\s?[.\-/]\s?\d{1,2}){1,2}\.?(?!\d)/g,    // 날짜 2026.3.1 · 2026-03-01 · 2026. 2. 27. · 2026.7
  /(?<!\d)(?:19|20|21)\d{2}(?=\s?(?:년|[·~\-–]\s?(?:19|20|21)\d{2}))/g, // 연도 2026년 · 2026·2027년 · 2026~2027
  /(?<!\d)(?:19|20)\d{2}\s?[가-힣]{1,2}\s?\d{2,}/g,                    // 판례 번호 2007다90760
  /법령해석[\s(]*\d{2}-\d{4}(?!\d)/g,                                  // 법제처 법령해석 안건번호 26-0209
  /[가-힣]+과-\d{3,5}(?!\d)/g,                                         // 행정해석 문서번호 근로기준과-4615 · 근로기준정책과-4361
  /제\s?\d[\d-]*\s?호/g,                                               // 법령·고시 번호 제21473호 · 제2025-41호
  /(?<!\d)\d{2,4}-\d{3,4}-\d{4}(?!\d)/g, /(?<!\d)1\d{3}-\d{4}(?!\d)/g, // 전화번호
  /국번\s?없이\s?\d{4}/g,
];
const mask = (s) => MASKS.reduce((t, re) => t.replace(re, (m) => '§'.repeat(m.length)), s);

// 금액이 아닌 단위 — 이 단위가 붙은 쉼표 숫자는 원이 없어도 된다
const NON_MONEY = '(?:명|인|일|시간|%|퍼센트|년|개월|월|호|건|개|세|주|회|곳|줄|칸|구간|쪽|자|분|초|번|배|ppm|만|억|천)';
const COMMA_NUM = /(?<![\d.,])\d{1,3}(?:,\d{3})+(?:\.\d+)?/g;
const PLAIN_LONG = /(?<![\d.,§])\d{4,}(?![\d,§])/g;
const AFTER_OK = new RegExp(`^(?:[\\s\\u00A0]?원|[\\s\\u00A0]?${NON_MONEY}|\\.\\d|[\\s\\u00A0]?~[\\s\\u00A0]?[\\d,.]+[\\s\\u00A0]?${NON_MONEY})`);
const KWORD = /(?<![\d,가-힣])(?:천만|백만|천|만|억)[\s ]?원(?![천칙문래하리인본])/g;
const HEADUNIT = /\((?:단위[:\s]*)?원\)/g;

function textProblems(raw) {
  const out = [];
  const s = raw.replace(/ /g, ' ');
  const m = mask(s);
  const ctx = (i, len) => s.slice(Math.max(0, i - 24), i + len + 24).replace(/\s+/g, ' ').trim();
  for (const x of m.matchAll(PLAIN_LONG)) out.push(['① 쉼표 없는 숫자', ctx(x.index, x[0].length)]);
  for (const x of m.matchAll(COMMA_NUM)) {
    const after = m.slice(x.index + x[0].length, x.index + x[0].length + 24);
    if (!AFTER_OK.test(after)) out.push(['② 원 없는 금액', ctx(x.index, x[0].length)]);
  }
  for (const x of m.matchAll(KWORD)) out.push(['④ 숫자 없는 금액', ctx(x.index, x[0].length)]);
  for (const x of m.matchAll(HEADUNIT)) out.push(['⑤ 단위 머리 (원)', ctx(x.index, x[0].length)]);
  return out;
}

// ── 만·억 표기(③) — 쓰지 않는다. 정확한 금액이 곁에 있어도 실패한다 ────────────────
// '293만 5,813원', '4,000만 원', '1억 원', '3천만 원', '41만~659만 원'
const MAN_SRC = String.raw`(?<![\d,.])(\d[\d,]*[\s\u00A0]?(?:억|천만|만|천)(?:[\s\u00A0]?\d[\d,]*[\s\u00A0]?(?:천만|만|천))*(?:[\s\u00A0]?\d[\d,]*)?)(?:[\s\u00A0]?~[\s\u00A0]?(\d[\d,]*[\s\u00A0]?(?:억|천만|만|천)(?:[\s\u00A0]?\d[\d,]*[\s\u00A0]?(?:천만|만|천))*(?:[\s\u00A0]?\d[\d,]*)?))?[\s\u00A0]?원`;
function manValue(u) {
  let v = 0;
  for (const [, n, unit] of u.replace(/[\s\u00A0]/g, '').matchAll(/(\d[\d,]*)(억|천만|만|천)?/g)) {
    v += Number(n.replace(/,/g, '')) * ({ 억: 1e8, 천만: 1e7, 만: 1e4, 천: 1e3 }[unit] || 1);
  }
  return v;
}
const exact = (v) => `${v.toLocaleString('en-US')}원`;
/** 글 하나(복사 글·title·오류 문구 등) 안에서 ③ */
function manProblemsIn(str) {
  const s = str.replace(/\u00A0/g, ' ');
  const out = [];
  for (const x of s.matchAll(new RegExp(MAN_SRC, 'g'))) {
    const want = [x[1], x[2]].filter(Boolean).map((u) => exact(manValue(u)));
    out.push(['③ 만·억 표기', `${x[0].trim()} (${want.join('~')} 로)`]);
  }
  return out;
}

// 브라우저 안에서 ③: 글자를 가진 덩어리(블록)마다 만·억 표기를 찾아 그 덩어리 글과 함께 알린다.
function pageManProblems([src, rootSel]) {
  const re = new RegExp(src, 'g');
  const fmt = (v) => `${v.toLocaleString('en-US')}원`;
  const value = (u) => {
    let v = 0;
    for (const [, n, unit] of u.replace(/[\s\u00A0]/g, '').matchAll(/(\d[\d,]*)(억|천만|만|천)?/g)) v += Number(n.replace(/,/g, '')) * ({ 억: 1e8, 천만: 1e7, 만: 1e4, 천: 1e3 }[unit] || 1);
    return v;
  };
  const out = [];
  const seen = new Set();
  const roots = rootSel ? [...document.querySelectorAll(rootSel)] : [document.body];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.nextNode(); el; el = walker.nextNode()) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|svg)$/i.test(el.tagName)) continue;
      // 글자를 직접 가진 요소에서만 찾는다(같은 글을 조상마다 되풀이하지 않게). 인라인 자식은 innerText 로 함께 읽는다.
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && /\d/.test(n.textContent));
      if (!own || !el.getClientRects().length) continue;
      let block = el;
      if (getComputedStyle(el).display.startsWith('inline')) { while (block.parentElement && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement; }
      if (seen.has(block)) continue;
      seen.add(block);
      const text = block.innerText.replace(/\u00A0/g, ' ');
      for (const x of text.matchAll(re)) {
        const want = [x[1], x[2]].filter(Boolean).map((u) => fmt(value(u)));
        out.push(`③ 만·억 표기: ${x[0].trim()} (${want.join('~')} 로) — “${text.replace(/\s+/g, ' ').trim().slice(0, 90)}”`);
      }
    }
  }
  return out;
}

// ⑥ 숫자만 있는 칸
function pageBareCells() {
  const out = [];
  const bare = /^[−+\-]?\d[\d,]*(?:\.\d+)?$/;
  for (const el of document.querySelectorAll('td, .s-amt, .cl-eg b, .ans-amt, .net-amt, .ch-val b')) {
    if (!el.getClientRects().length) continue;
    const t = el.innerText.replace(/[\s ]+/g, '');
    if (!bare.test(t)) continue;
    // 금액이 아닌 단위를 머리에 적은 표(예: '날수(일)')는 괜찮다
    const table = el.closest('table');
    const head = table?.tHead?.rows[table.tHead.rows.length - 1]?.cells[el.cellIndex]?.innerText || '';
    if (/\((?:일|명|시간|%|개|건|년|개월|세|주)\)/.test(head)) continue;
    out.push(`'${t}' — ${el.closest('tr, li, p, div')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 80)}`);
  }
  return out;
}

// ── 쪽 목록 ─────────────────────────────────────────────────────────────
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.html')) files.push(f); } })(ROOT);
const pages = files
  .filter((f) => !/http-equiv="refresh"/.test(fs.readFileSync(f, 'utf8')))
  .map((f) => '/' + path.relative(ROOT, f).replace(/index\.html$/, ''))
  .sort();

// 기본값과 다른 입력 — 공유 주소(# 뒤)로 넣는다. 결과 상자·계산 과정·복사 글만 읽는다(본문은 위에서 읽었다).
const SCENARIOS = [
  '/salary/#basis=net&amount=3000000',
  '/salary/#basis=month&amount=3500000&family=3&children=1&ratio=120',
  '/salary/#basis=year&amount=123456789&family=4&children=2',
  '/salary/#basis=year&amount=12000000&severanceIncluded=1&nonTaxable=',
  '/insurance/#pay=12345678&companySize=over1000',
  '/weekly-holiday-pay/#hourly=12345&weeklyHours=52',
  '/weekly-holiday-pay/#hourly=9000&weeklyHours=10',
  '/minimum-wage/#weeklyHours=48&monthlyPay=1500000',
  '/minimum-wage/#weeklyHours=40&monthlyPay=2600000',
  '/severance/#startDate=2010-01-01&monthlyWage=4000000&bonusAnnual=6000000&leavePayAnnual=1200000',
  '/severance/#startDate=2026-06-01&monthlyWage=2500000',
  '/annual-leave/#wageType=hourly&wage=11000&daysPerWeek=3&dailyHours=4&used=1.5',
  '/annual-leave/#wageType=monthly&wage=4500000&startDate=2015-03-02',
  '/unemployment/#age=55&insuredYears=12&monthlyWage=9000000',
  '/unemployment/#age=30&insuredYears=1&monthlyWage=1500000',
  // 일할한 3개월(달별 구간 식), 통상임금 칸, 3개월 임금 총액 직접 넣기
  '/unemployment/#leaveDate=2026-05-27&allFixed=0&ordinaryMonthly=2600000&monthlyWage=3500000&dailyHours=7.5',
  '/unemployment/#leaveDate=2026-05-27&wages3m=9100000',
  '/severance/#startDate=2019-04-15&lastWorkDate=2026-05-27&monthlyWage=3456789',
  '/severance/#startDate=2019-04-15&lastWorkDate=2026-05-27&wages3m=8800000',
];

// ⑨ 잘못 넣은 값 — 계산하기를 누르면 그 칸의 오류 문구가 나와야 하고, 그 글에도 금액 규칙을 본다
const ERROR_SCENARIOS = [
  '/salary/#basis=net&amount=2000000000',     // 목표 실수령액이 너무 큼 — 연봉 10,000,000,000원 안에서
  '/salary/#basis=year&amount=4000',          // 만 원 단위로 넣은 듯한 금액 — 10,000원 단위로 넣었다면 40,000,000원
  '/salary/#basis=net&amount=300',
  '/insurance/#pay=300',
  '/weekly-holiday-pay/#hourly=10',           // 시급 — 예: 10,320원
  '/severance/#monthlyWage=300',
  '/annual-leave/#wageType=monthly&wage=300',
  '/unemployment/#monthlyWage=300',
  '/unemployment/#allFixed=0&ordinaryMonthly=',
  '/severance/#wages3m=9000',
];

const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const found = new Map();   // 쪽 → Set(문제)
const add = (where, list) => { if (!list.length) return; if (!found.has(where)) found.set(where, new Set()); for (const p of list) found.get(where).add(Array.isArray(p) ? `${p[0]}: ${p[1]}` : p); };

async function open(url, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
  });
  await page.goto(base + url, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  return { ctx, page };
}

async function readCopy(page) {
  const btn = await page.$('[data-act="copy"]');
  if (!btn) return '';
  await btn.click();
  await page.waitForTimeout(80);
  return page.evaluate(() => window.__copied || '');
}

for (const url of pages) {
  for (const width of [390, 1280]) {
    const { ctx, page } = await open(url, width);
    const where = `${url} (${width}px)`;
    const got = await page.evaluate(() => ({
      text: document.body.innerText,
      meta: [document.title, document.querySelector('meta[name="description"]')?.content || '',
        ...[...document.querySelectorAll('[aria-label], [title], [placeholder]')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('placeholder')].filter(Boolean).join(' '))].join('\n'),
    }));
    add(where, textProblems(got.text));
    add(`${url} (title·meta·aria)`, [...textProblems(got.meta), ...got.meta.split('\n').flatMap(manProblemsIn)]);
    add(where, await page.evaluate(pageManProblems, [MAN_SRC, null]));
    add(where, (await page.evaluate(pageBareCells)).map((p) => `⑥ 숫자만 있는 칸: ${p}`));
    if (width === 1280) {
      const copied = await readCopy(page);
      if (copied) add(`${url} (결과 복사)`, [...textProblems(copied), ...manProblemsIn(copied.replace(/https?:\/\/\S+/g, ''))]);
      // ⑦ 금액 입력칸: 뒤에 '원', 치는 동안 쉼표
      const inputs = await page.$$('.money input');
      for (const el of inputs) {
        const info = await el.evaluate((i) => ({ id: i.id, value: i.value, unit: i.nextElementSibling?.textContent?.trim() || '', hidden: !i.getClientRects().length }));
        if (info.hidden) continue;
        const probs = [];
        if (info.unit !== '원') probs.push(`⑦ 금액 칸 #${info.id} 뒤에 '원' 이 없음('${info.unit}')`);
        if (info.value && !/^\d{1,3}(?:,\d{3})*$/.test(info.value)) probs.push(`⑦ 금액 칸 #${info.id} 의 처음 값 '${info.value}' 에 쉼표가 없음`);
        await el.fill('');
        await el.type('1234567');
        const typed = await el.inputValue();
        if (typed !== '1,234,567') probs.push(`⑦ 금액 칸 #${info.id} 에 1234567 을 치면 '${typed}'(1,234,567 이어야)`);
        add(where, probs);
      }
    }
    await ctx.close();
  }
}

for (const url of SCENARIOS) {
  const { ctx, page } = await open(url, 390);
  const where = `${url}`;
  const got = await page.evaluate(() => [...document.querySelectorAll('#calc-work, [data-slot="steps"]')].map((e) => e.innerText).join('\n'));
  add(where, textProblems(got));
  add(where, await page.evaluate(pageManProblems, [MAN_SRC, '#calc-work, [data-slot="steps"]']));
  add(where, (await page.evaluate(pageBareCells)).map((p) => `⑥ 숫자만 있는 칸: ${p}`));
  const copied = await readCopy(page);
  if (copied) add(`${url} (결과 복사)`, [...textProblems(copied), ...manProblemsIn(copied.replace(/https?:\/\/\S+/g, ''))]);
  await ctx.close();
}

for (const url of ERROR_SCENARIOS) {
  const { ctx, page } = await open(url, 390);
  const where = `${url} (오류 문구)`;
  await page.click('#calc-form button[type="submit"]');
  await page.waitForTimeout(250);
  const err = await page.evaluate(() => [...document.querySelectorAll('[data-slot="error"], [role="alert"]')].map((e) => e.innerText.trim()).filter(Boolean).join('\n'));
  if (!err) add(where, ['⑨ 계산하기를 눌렀는데 오류 문구가 없음 — 검사할 글이 없다']);
  else add(where, [...textProblems(err), ...manProblemsIn(err)]);
  await ctx.close();
}

await browser.close();
server.close();

let n = 0;
for (const [where, set] of found) {
  console.log(`✗ ${where}`);
  for (const p of set) { n++; console.log(`   ${p}`); }
}
// process.exit 는 파이프로 보낸 출력을 다 쓰기 전에 끝낼 수 있어 exitCode 로 알린다
if (n) { console.log(`\n금액 표기 문제 ${n}건(${found.size}곳)`); process.exitCode = 1; }
else console.log(`금액 표기 이상 없음 ✓ (${pages.length}쪽 × 2폭, 다른 입력 ${SCENARIOS.length}개, 결과 복사 포함, 오류 문구 ${ERROR_SCENARIOS.length}개)`);
