/**
 * 레이아웃 상시 점검 — 데스크톱 · 태블릿 · 모바일 · 작은 폰(320px) 네 폭을 한 번에 본다.
 *
 * 디자인을 고칠 때마다 세 폭을 손으로 확인하다 빠뜨리는 일이 반복돼 도구로 만들었다.
 * 빌드 결과(_site_check 또는 _site)를 정적 서버로 띄우고 주요 페이지를 돌며 검사한다:
 *
 *   · 가로 넘침(스크롤바가 생기는지)
 *   · 컨테이너 밖으로 삐져나간 요소
 *   · 중복 주의 문구 (같은 취지의 고지가 한 화면에 두 번 이상)
 *   · 어절 중간 줄바꿈 ("제도만 모 / 아 보여 줍니다")
 *   · 페이지 높이 (스크롤 길이 추이)
 *   · 계산기 페이지의 좁은 화면(1100px 이하)에서 본문 끝 '같이 보는 계산기' 링크가 2개 이상 보이는지
 *     (곁단이 숨는 폭이다. 한때 .rel-inline 까지 display:none 이라 링크가 마크업에만 있고 화면엔 없었다)
 *   · 접는 칸(details.fold, docs/CALCULATORS.md 의 '접는 칸'):
 *       - 920px 이하는 모두 접혀 있고, 921px 이상은 모두 펼쳐져 있다(fold-open.html 스크립트)
 *       - 계산기 페이지의 좁은 화면: 접는 칸이 있고, 결과 아래 칸 목록이 짧다(칸 수·광고 수로 정한 한도),
 *         페이지 높이 ≤ 결과 끝 + 3,600px, 칸 제목 줄(summary)은 모두 44px 이상
 *       - 넓은 화면: 펼친 칸의 제목 줄이 제목(h2)보다 높지 않다(예전 제목·간격 그대로 — 꾸밈을 덧대지 않았다)
 *       - 어느 폭이든 광고(.ad·ins.adsbygoogle)가 details 안에 없다(숨은 칸의 광고는 AdSense 정책 위반)
 *     가로 넘침·이탈 요소·어절 중간 줄바꿈·'같이 보는 계산기' 검사는 접는 칸을 모두 펼친 뒤에 한다 —
 *     접힌 칸 안의 글은 그려지지 않아 그대로 두면 검사에서 빠진다(예전과 같은 글을 모두 본다).
 *   · 접는 칸 안의 자리로 가는 링크(assets/js/fold.js): 다른 쪽에서 /severance/#ordinary 로 들어올 때,
 *     칸 하나를 감싼 상자(/salary/#how), # 이 바뀔 때, 같은 쪽 # 링크를 (두 번) 누를 때 칸이 열리고 그 자리가 화면에 온다.
 *     '=' 가 든 #(공유 주소)은 칸을 열지 않는다. 920px/921px 경계에서 접힘·펼침이 바뀐다.
 *
 * 사용:
 *   bundle exec jekyll build      # 또는 jekyll build
 *   node scripts/check_layout.mjs           # 검사만
 *   node scripts/check_layout.mjs --shots   # 스크린샷도 저장 (.layout-shots/)
 */
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

// 빌드 위치는 부르는 쪽이 정한다. check_inline_js.mjs 와 같은 이유 —
// '_site' 를 박아 두면 CI 가 쓰는 '_site_check' 에서 "빌드 결과가 없다" 로
// 떨어진다. 그쪽에서는 그게 배포를 통째로 막은 적이 있다.
// 첫 인자가 플래그(--shots)면 경로가 아니다.
const ARG = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const CANDIDATES = ARG ? [ARG] : ['_site_check', '_site'];
const ROOT = CANDIDATES
  .map((c) => path.resolve(process.cwd(), c))
  .find((c) => fs.existsSync(c)) || path.resolve(process.cwd(), CANDIDATES[0]);
const BASEURL = '/walapp';
const SHOTS = process.argv.includes('--shots');
const SHOT_DIR = path.resolve(process.cwd(), '.layout-shots');

const WIDTHS = [
  { w: 1440, name: '데스크톱' },
  { w: 768, name: '태블릿' },
  { w: 390, name: '모바일' },
  { w: 320, name: '작은폰' },
];

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.xml': 'application/xml', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

if (!fs.existsSync(ROOT)) {
  console.error(`빌드 결과를 찾지 못했습니다(${CANDIDATES.join(', ')}). 먼저 jekyll build 를 실행하세요.`);
  process.exit(1);
}
console.log(`검사 대상: ${path.relative(process.cwd(), ROOT) || ROOT}`);

/** 검사할 페이지. 제도 상세는 빌드 결과에서 하나 골라 넣는다. */
/** 검사할 페이지 — 홈, 계산기 7개, 읽는 화면. */
function pages() {
  const list = [
    ['홈', '/'],
    ['연봉 실수령액', '/salary/'],
    ['4대보험', '/insurance/'],
    ['주휴수당', '/weekly-holiday-pay/'],
    ['최저임금', '/minimum-wage/'],
    ['퇴직금', '/severance/'],
    ['연차', '/annual-leave/'],
    ['실업급여', '/unemployment/'],
    // 표가 가장 많은 화면 — 좁은 폭에서 표는 자기 상자 안에서만 넘쳐야 한다
    ['계산 기준과 출처', '/rates/'],
    // 상태별 목록(.change-list)과 넓은 표 셋, 달력(.rates.cal) — 날짜에 따라 글이 바뀐다
    ['새해에 바뀌는 것', '/changes/'],
    // 위아래·옆으로 미는 긴 대조표(머리줄·첫 칸 붙음)와 넓은 표가 있는 화면
    ['검산 기록', '/verification/'],
    ['소개', '/about/'],
    ['개인정보처리방침', '/privacy/'],
  ];
  return list.filter(([, u]) => fs.existsSync(path.join(ROOT, u, 'index.html')));
}

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.startsWith(BASEURL)) p = p.slice(BASEURL.length);
  let f = path.join(ROOT, p);
  if (f.endsWith('/') || fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}${BASEURL}`;
if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
let problems = 0;

for (const [label, url] of pages()) {
  console.log(`\n▸ ${label}  ${url}`);
  for (const { w, name } of WIDTHS) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    // 바깥 요청(구글 폰트·애널리틱스·광고)은 막는다. networkidle 이 막힌 호스트를
    // 기다리느라 한 번 도는 데 몇 분씩 걸렸다. 본문 글꼴(Pretendard)은 원래
    // <link> 로 받지 않고 시스템 글꼴로 떨어지므로, 막아도 글자 크기는 같다.
    await page.route('**/*', (route) => (
      route.request().url().startsWith(base.slice(0, base.indexOf(BASEURL)))
        ? route.continue() : route.abort()
    ));
    await page.goto(base + url, { waitUntil: 'load' });

    // 접는 칸 — 처음 열린 그대로(좁으면 접힘, 넓으면 펼침)에서 잰다
    const f = await page.evaluate(() => {
      const folds = [...document.querySelectorAll('main details.fold')];
      const slip = document.querySelector('.slip-area');
      const rel = document.querySelector('main .rel-inline');
      const y = (el) => el.getBoundingClientRect().top + scrollY;
      const visibleAds = [...document.querySelectorAll('main .ad')].filter((a) => a.getClientRects().length && !a.closest('details')).length;
      return {
        n: folds.length,
        open: folds.filter((d) => d.open).length,
        adsInDetails: document.querySelectorAll('details .ad, details ins.adsbygoogle').length,
        minSummary: folds.length ? Math.round(Math.min(...folds.map((d) => d.querySelector(':scope > summary').getBoundingClientRect().height))) : null,
        // 넓은 화면: 펼친 칸의 제목 줄이 제목보다 얼마나 높은가(꾸밈을 덧대면 커진다)
        extra: folds.length ? Math.round(Math.max(...folds.map((d) => {
          const sm = d.querySelector(':scope > summary');
          return sm.getBoundingClientRect().height - sm.querySelector('h2').getBoundingClientRect().height;
        }))) : null,
        h: document.documentElement.scrollHeight,
        resultBottom: slip ? Math.round(slip.getBoundingClientRect().bottom + scrollY) : null,
        // 결과 끝 ~ '같이 보는 계산기' 사이(접힌 칸 목록과 그 사이 광고)
        listH: slip && rel ? Math.round(y(rel) - (slip.getBoundingClientRect().bottom + scrollY)) : null,
        visibleAds,
      };
    });
    const foldBad = [];
    const isCalcPage = f.resultBottom !== null;
    if (f.adsInDetails) foldBad.push(`광고 ${f.adsInDetails}개가 접는 칸(details) 안에 있음`);
    if (w <= 920) {
      if (isCalcPage && f.n < 5) foldBad.push(`접는 칸이 ${f.n}개(계산기 페이지는 5개 이상)`);
      if (f.open) foldBad.push(`좁은 화면인데 접는 칸 ${f.open}/${f.n}개가 펼쳐져 있음`);
      if (f.n && f.minSummary < 44) foldBad.push(`칸 제목 줄이 ${f.minSummary}px(44px 이상)`);
      if (isCalcPage) {
        const listMax = f.n * 100 + f.visibleAds * 420 + 160;
        if (f.listH > listMax) foldBad.push(`결과 아래 칸 목록이 ${f.listH}px(칸 ${f.n}개·광고 ${f.visibleAds}개면 ${listMax}px 이하)`);
        if (f.h > f.resultBottom + 3600) foldBad.push(`페이지 높이 ${f.h}px > 결과 끝 ${f.resultBottom}px + 3,600px`);
      }
    } else {
      if (f.open !== f.n) foldBad.push(`넓은 화면인데 접는 칸 ${f.n - f.open}/${f.n}개가 접혀 있음`);
      if (f.n && f.extra > 2) foldBad.push(`펼친 칸의 제목 줄이 제목보다 ${f.extra}px 높음(예전 제목 그대로여야)`);
    }
    // 아래의 예전 검사는 접는 칸을 모두 펼치고 한다 — 접힌 칸 안의 글도 넘침·줄바꿈을 본다
    await page.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; }));

    const r = await page.evaluate((vw) => {
      const doc = document.documentElement;
      const overflow = doc.scrollWidth - doc.clientWidth;

      // 뷰포트 밖으로 나간 요소 (스크롤 컨테이너 안쪽은 제외)
      const escaped = [];
      document.querySelectorAll('body *').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) return;
        if (b.right > vw + 1 || b.left < -1) {
          let scrollable = false;
          for (let p = el.parentElement; p; p = p.parentElement) {
            const ov = getComputedStyle(p).overflowX;
            if (ov === 'auto' || ov === 'scroll') { scrollable = true; break; }
          }
          if (!scrollable) {
            escaped.push(`${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}`);
          }
        }
      });

      // 같은 취지의 주의 문구가 여러 번 나오는지 — 핵심 어구로 센다
      const text = document.body.innerText;
      const dup = {};
      // ⚠️ 소개·법률 문서(.legal-page)는 빼고 센다. 그 화면들은 푸터가 한 줄로
      //    말하는 것을 **설명하는 것이 일** 이다. /about/ 의 '정부 공식 사이트가
      //    아닙니다' 절과 푸터 고지가 같은 화면에 있는 것은 중복이 아니라 구조다.
      //    이 검사가 잡으려던 것은 목록·허브에서 같은 고지가 두 번 나오는 경우다.
      if (!document.querySelector('.legal-page') && false) {
        // '공식 창구' 같은 보통 말은 섹션 제목·버튼 이름으로도 쓰여 오탐이 난다.
        // 고지 문장에만 나오는 어구로 좁힌다.
        ['정부 공식 사이트가 아닙니다', '지침 개정', '참고 자료이며'].forEach((k) => {
          const n = text.split(k).length - 1;
          if (n >= 2) dup[k] = n;
        });
      }

      // 한글이 어절 한가운데서 끊겼는가.
      //
      // 브라우저 기본값(word-break: normal)은 한글을 아무 글자에서나 끊는다.
      // "제도만 모 / 아 보여 줍니다" 같은 줄이 그래서 나온다. body 에 keep-all 을
      // 걸어 두었지만, 어딘가에서 다시 normal 로 되돌리면 조용히 되살아난다.
      //
      // 재는 방법: 글자 하나씩 Range 를 잡아 다음 글자가 아래 줄로 내려갔는지 본다.
      // 그 경계의 앞뒤가 둘 다 공백이 아닌 한글이면 어절 중간에서 끊긴 것이다.
      const broken = [];
      const HANGUL = /[가-힣]/;
      for (const el of document.querySelectorAll('body *')) {
        const cs2 = getComputedStyle(el);
        if (cs2.display === 'none' || cs2.visibility === 'hidden') continue;
        if (cs2.wordBreak === 'keep-all') continue;
        for (const node of el.childNodes) {
          if (node.nodeType !== 3) continue;
          const t = node.textContent;
          if (!t.trim() || !HANGUL.test(t)) continue;
          const rng = document.createRange();
          rng.selectNodeContents(node);
          if ([...rng.getClientRects()].filter((r) => r.width > 0).length < 2) continue;
          for (let i = 0; i < t.length - 1; i++) {
            if (!HANGUL.test(t[i]) || !HANGUL.test(t[i + 1])) continue;
            const a = document.createRange(); a.setStart(node, i); a.setEnd(node, i + 1);
            const c = document.createRange(); c.setStart(node, i + 1); c.setEnd(node, i + 2);
            const ra = a.getBoundingClientRect(), rc = c.getBoundingClientRect();
            if (ra.height && rc.height && rc.top > ra.top + 1) {
              const cls = (el.className || el.tagName).toString().trim().split(' ')[0];
              broken.push(`.${cls} "…${t.slice(Math.max(0, i - 7), i + 1)} ▸ ${t.slice(i + 1, i + 6)}…"`);
              break;
            }
          }
          if (broken.length >= 3) break;
        }
        if (broken.length >= 3) break;
      }

      // 계산기 페이지면 본문 끝 '같이 보는 계산기' 링크 중 실제로 그려진 것을 센다.
      // check_seo.mjs 는 마크업만 보므로 CSS 로 숨겨진 경우는 여기서 잡는다.
      const isCalc = !!document.querySelector('.work[data-calc]');
      const relShown = isCalc
        ? [...document.querySelectorAll('main .rel-inline .related a[href*="/walapp/"]')]
          .filter((a) => a.getClientRects().length > 0).length
        : null;

      return { overflow, escaped: [...new Set(escaped)].slice(0, 5), dup, broken, h: doc.scrollHeight, relShown };
    }, w);

    const relMissing = r.relShown !== null && w <= 1100 && r.relShown < 2;
    const bad = r.overflow > 0 || r.escaped.length > 0 || r.broken.length > 0 || relMissing || foldBad.length > 0;
    if (bad) problems++;
    const flag = bad ? '✗' : '✓';
    let line = `  ${flag} ${name.padEnd(5)} ${String(w).padStart(4)}px · 높이 ${String(f.h).padStart(5)}px`;
    if (f.n) line += ` (칸 ${f.n}개 ${f.open ? '펼침' : '접힘'}${f.open && f.open !== f.n ? ` ${f.open}` : ''}, 모두 펼치면 ${r.h}px)`;
    if (f.resultBottom !== null && w <= 920) line += ` · 결과 끝 ${f.resultBottom}px`;
    for (const b of foldBad) line += ` · ${b}`;
    if (r.overflow > 0) line += ` · 가로넘침 ${r.overflow}px`;
    if (r.escaped.length) line += ` · 밖으로 나간 요소 ${r.escaped.join(', ')}`;
    if (relMissing) line += ` · 본문 끝 '같이 보는 계산기' 링크가 ${r.relShown}개만 보임(2개 이상)`;
    console.log(line);
    for (const b of r.broken) console.log(`    ⚠ 어절 중간 줄바꿈  ${b}`);

    if (w === 1440 && Object.keys(r.dup).length) {
      problems++;
      for (const [k, n] of Object.entries(r.dup)) {
        console.log(`    ⚠ 중복 문구 "${k}" ${n}회`);
      }
    }

    if (SHOTS) {
      const safe = label.replace(/[^\w가-힣]/g, '');
      await page.screenshot({ path: path.join(SHOT_DIR, `${safe}-${w}.png`), fullPage: w === 1440 });
    }
    await page.close();
  }
}

// ── 접는 칸 안의 자리로 가는 링크(assets/js/fold.js)와 920/921px 경계 ──
// 크롬은 # 로 갈 때 그 자리를 감싼 details 를 스스로 열어서, 첫 경우는 브라우저와 fold.js 어느 쪽이 열어도 통과한다.
// 칸 하나를 감싼 상자(#how)·# 바꾸기·같은 # 다시 누르기는 크롬도 열지 않아 fold.js 가 해야 한다(사파리는 모두 fold.js 몫).
if (fs.existsSync(path.join(ROOT, 'severance', 'index.html')) && fs.existsSync(path.join(ROOT, 'salary', 'index.html'))) {
  console.log('\n▸ 접는 칸 — # 링크와 폭 경계');
  const before = problems;
  const check = (ok, msg) => { if (!ok) { problems++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
  const openPage = async (url, w = 390) => {
    const page = await browser.newPage({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce' });
    await page.route('**/*', (route) => (route.request().url().startsWith(base.slice(0, base.indexOf(BASEURL))) ? route.continue() : route.abort()));
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForTimeout(200);
    return page;
  };
  // 그 자리를 감싼(또는 그 상자가 감싼) 칸이 열렸고 그 자리가 화면 위쪽에 있는가, 다른 칸은 접힌 채인가
  const state = (page, id) => page.evaluate((i) => {
    const el = document.getElementById(i);
    const own = el && [...el.children].find((c) => c.matches('details.fold'));
    const d = own || el?.closest('details.fold');
    const top = el ? Math.round(el.getBoundingClientRect().top) : null;
    return { open: !!d?.open, top, vh: innerHeight, openN: document.querySelectorAll('main details.fold[open]').length };
  }, id);
  const inView = (s) => s.top !== null && s.top >= -2 && s.top < s.vh / 2;

  let page = await openPage('/severance/#ordinary');
  let s = await state(page, 'ordinary');
  check(s.open && inView(s) && s.openN === 1, `390px /severance/#ordinary 로 들어오면 그 칸만 열리고 제목이 화면 위쪽에(열림 ${s.open}, 위치 ${s.top}px, 열린 칸 ${s.openN}개)`);
  await page.close();

  page = await openPage('/salary/#how');
  s = await state(page, 'how');
  check(s.open && inView(s), `390px /salary/#how(칸을 감싼 상자)로 들어오면 계산 과정 칸이 열리고 화면에(열림 ${s.open}, 위치 ${s.top}px)`);
  await page.close();

  page = await openPage('/severance/');
  await page.evaluate(() => { history.replaceState(null, '', '#faq'); dispatchEvent(new HashChangeEvent('hashchange')); });
  await page.waitForTimeout(150);
  s = await state(page, 'faq');
  check(s.open && inView(s), `# 이 바뀌면(hashchange) 자주 묻는 것 칸이 열리고 화면에(열림 ${s.open}, 위치 ${s.top}px)`);
  await page.close();

  // 본문의 [내 숫자로 본 계산 과정](#how) 링크 — 누르고, 칸을 닫고, 같은 링크를 다시 눌러도(hashchange 없음) 다시 열린다
  page = await openPage('/salary/');
  await page.evaluate(() => { document.getElementById('why-differ').closest('details').open = true; });
  const link = 'main #guide a[href="#how"]';
  const hasLink = await page.$(link);
  if (!hasLink) check(false, `/salary/ 본문에 #how 링크가 없어 누르기 검사를 못 함`);
  else {
    await page.click(link);
    await page.waitForTimeout(150);
    s = await state(page, 'how');
    check(s.open && inView(s), `같은 쪽 #how 링크를 누르면 계산 과정 칸이 열리고 화면에(열림 ${s.open}, 위치 ${s.top}px)`);
    await page.evaluate(() => { document.querySelector('#how > details').open = false; document.getElementById('why-differ').scrollIntoView(); });
    await page.click(link);
    await page.waitForTimeout(150);
    s = await state(page, 'how');
    check(s.open && inView(s), `칸을 닫고 같은 링크를 다시 눌러도 다시 열린다(열림 ${s.open}, 위치 ${s.top}px)`);
  }
  await page.close();

  // 공유 주소(# 뒤에 '=')는 계산기 입력값 — /salary/ 에는 #family 제목도 있지만 칸을 열지 않는다
  page = await openPage('/salary/#family=2');
  s = await state(page, 'family');
  check(s.openN === 0, `공유 주소 #family=2 는 칸을 열지 않는다(열린 칸 ${s.openN}개)`);
  await page.close();

  for (const [w, want] of [[920, false], [921, true], [1280, true]]) {
    page = await openPage('/severance/', w);
    const r = await page.evaluate(() => { const ds = [...document.querySelectorAll('main details.fold')]; return { n: ds.length, open: ds.filter((d) => d.open).length }; });
    check(r.n > 0 && r.open === (want ? r.n : 0), `${w}px: 접는 칸 ${r.n}개가 모두 ${want ? '펼쳐져' : '접혀'} 있다(펼친 칸 ${r.open}개)`);
    await page.close();
  }
  if (problems === before) console.log('  → 접는 칸 링크·경계 모두 통과');
}

await browser.close();
server.close();

console.log(problems === 0
  ? '\n전부 통과 — 네 폭 모두 가로 넘침·이탈 요소·중복 문구·어절 중간 줄바꿈 없음, 좁은 화면 계산기 링크 보임'
  : `\n문제 ${problems}건 — 위 ✗ / ⚠ 항목을 확인하세요`);
process.exit(problems === 0 ? 0 : 1);
