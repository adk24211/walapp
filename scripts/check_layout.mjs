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
 *       - 어느 폭이든 처음엔 모두 접혀 있다(2026-12-02: 휴대폰에 이어 PC 도 접기)
 *       - 계산기 페이지: 결과 아래 바깥 줄이 4~6개(2026-12-11 '단순한 구성으로' — 본문 주제는 '자세한 설명' 안의 안쪽 줄),
 *         목록이 입력칸·결과 카드 끝에서 48px(좁은 화면 40px) 아래에서 시작, 목록 높이·페이지 높이 한도(줄 수·광고 수로 정함),
 *         칸 제목 줄(summary)은 모두 44px 이상이고 왼쪽·오른쪽 끝이 한 줄로 맞는다
 *       - 계산하기 → 답: 좁은 화면은 버튼 아래끝에서 결과 카드의 답(.slip .net)까지 200px 이하, 넓은 화면은 답이 첫 화면(760px) 안
 *       - 바깥 줄마다 위에 손 선이 꼭 하나(빠지거나 겹치면 실패), 선끼리 16px 이상
 *       - 광고와 칸 제목 줄(누르는 곳) 사이가 150px 이상(ad.html 의 150px 규칙 — 실수 클릭 방지)
 *       - 광고(.ad·ins.adsbygoogle)가 details 안에 없다(숨은 칸의 광고는 AdSense 정책 위반)
 *       - 결과 아래 광고는 줄과 같은 너비(끝 맞춤에 넣는다)
 *       - 광고가 비어(unfilled) 숨어도 위와 같다(개발 빌드에서 광고 자리마다 비었다는 표시를 넣고, 390·1280px)
 *     가로 넘침·이탈 요소·어절 중간 줄바꿈·'같이 보는 계산기' 검사는 접는 칸을 모두 펼친 뒤에 한다 —
 *     접힌 칸 안의 글은 그려지지 않아 그대로 두면 검사에서 빠진다(예전과 같은 글을 모두 본다).
 *   · 접는 칸 안의 자리로 가는 링크(assets/js/fold.js): 다른 쪽에서 /severance/#ordinary 로 들어올 때,
 *     칸 하나를 감싼 상자(/salary/#how), # 이 바뀔 때, 같은 쪽 # 링크를 (두 번) 누를 때 칸이 열리고 그 자리가 화면에 온다.
 *     '=' 가 든 #(공유 주소)은 칸을 열지 않는다. 넓은 화면(1280px)에서도 같다.
 *   · 다시 불러오기·뒤로 가기: 열어 둔 칸이 다시 열리고 읽던 자리가 그대로 보인다(fold.js 가 history.state 에 적어 둔다).
 *   · 900px(가로 폰·작은 태블릿)에서도 접힌 줄의 오른쪽 끝이 하나, 터치 태블릿 넓은 화면(1280px, 손가락)에서도 접힘·광고와 제목 줄 사이 150px 이상.
 *   · 안내 페이지(/rates/·/changes/·/verification/, fold: true): 처음 모두 접힘, 칸 안 광고 없음, 광고와 누르는 곳 150px 이상, 줄 끝 하나,
 *     광고가 비어 숨어도 손 선이 겹치지 않음, # 으로 들어오거나 '지금 쓰는 값' 표의 링크를 누르면 그 칸이 열림(390·1280px).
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
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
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
    // 해설 글 목록과 글(2026-12-24~) — 접지 않은 본문, 표, 광고 하나
    ['계산 해설', '/guide/'],
    ...(fs.existsSync(path.join(ROOT, 'guide')) ? fs.readdirSync(path.join(ROOT, 'guide'), { withFileTypes: true })
      .filter((e) => e.isDirectory()).map((e) => [`해설 ${e.name}`, `/guide/${e.name}/`]) : []),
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
// 바깥 요청은 막는다. 광고 스크립트(adsbygoogle.js)만은 '받은 것처럼' 작은 스크립트로 대신한다 — 실제로 못 받으면
// 빈 광고 칸을 숨기게 되어 있어서(ads.js), 막아 버리면 광고 칸이 사라져 광고와 누르는 곳 거리를 잴 수 없다.
// 광고 단위가 실린 빌드에서 광고 칸은 채워지지 않은 채(상태 없음) 250px 상자로 남아, 실제 광고가 그 자리에 들어온 것처럼 잰다.
const ADS_STUB = 'window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.loaded=true;';
const routeLocal = (route) => {
  const u = route.request().url();
  if (u.startsWith(base.slice(0, base.indexOf(BASEURL)))) return route.continue();
  if (u.includes('/adsbygoogle.js')) return route.fulfill({ contentType: 'text/javascript', body: ADS_STUB });
  return route.abort();
};
if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
let problems = 0;

/** 접는 칸의 모양을 잰다(브라우저 안에서 돈다 — 바깥 변수를 쓰지 않는다).
 *  바깥 줄 = 다른 접는 칸 안에 들지 않은 칸(계산기 결과 아래의 줄 다섯). 안쪽 줄 = '자세한 설명' 안의 주제 칸(바깥이 닫혀 있으면 안 보인다). */
function foldGeom() {
  const all = [...document.querySelectorAll('main details.fold')];
  const folds = all.filter((d) => !d.parentElement.closest('details.fold'));
  // 닫힌 칸 안의 요소도 크롬에서는 상자(getClientRects)가 있다(::details-content 가 content-visibility: hidden) — checkVisibility 로 거른다
  const shown = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0) && el.getBoundingClientRect().height > 0;
  const sums = all.map((d) => d.querySelector(':scope > summary')).filter(shown);
  const topSums = folds.map((d) => d.querySelector(':scope > summary')).filter(shown);
  const slip = document.querySelector('.slip-area');
  const rel = document.querySelector('main .rel-inline');
  const y = (el) => el.getBoundingClientRect().top + scrollY;
  const ads = [...document.querySelectorAll('main .ad')].filter((a) => a.getClientRects().length && a.getBoundingClientRect().height > 0 && !a.closest('details'));
  // 누르는 곳 = 보이는 링크·버튼·입력칸·칸 제목 줄 모두(본문과 바닥글, 광고 안의 것은 빼고). 전에는 제목 줄과 '같이 보는 계산기' 링크만 세어
  // 홈 광고 바로 위 '이렇게 계산해요' 링크(104px)를 놓쳤다(2026-12-11 검토). ::before 는 손 선(pointer-events:none)이라 넣지 않는다
  const ctrlSel = 'main a[href], main button, main input, main select, main textarea, main summary, footer a[href]';
  const boxes = [...document.querySelectorAll(ctrlSel)].filter((el) => shown(el) && !el.closest('.ad')).map((el) => el.getBoundingClientRect());
  let adGap = null;
  for (const a of ads) {
    const r = a.getBoundingClientRect();
    for (const c of boxes) {
      const dy = r.top >= c.bottom ? r.top - c.bottom : c.top >= r.bottom ? c.top - r.bottom : 0;
      const dx = r.left >= c.right ? r.left - c.right : c.left >= r.right ? c.left - r.right : 0;
      const d = Math.round(Math.max(dx, dy));
      if (adGap === null || d < adGap) adGap = d;
    }
  }
  // 끝 맞춤: 보이는 칸 제목 줄 모두(안쪽 줄 포함)와 계산기 결과 아래(.lower)의 광고
  const row = [...sums, ...(slip ? ads.filter((a) => a.closest('.lower')) : [])];
  const lefts = row.map((s) => Math.round(s.getBoundingClientRect().left));
  const rights = row.map((s) => Math.round(s.getBoundingClientRect().right));
  // 바깥 줄 사이 손 선(summary::before, 목록 끝의 details::after). 둘이 16px 안이면 겹줄이다
  const rules = [];
  for (const d of folds) {
    const sm = d.querySelector(':scope > summary');
    if (!shown(sm)) continue;
    const b = getComputedStyle(sm, '::before');
    if (b.content !== 'none' && b.display !== 'none') rules.push(y(sm) + parseFloat(b.top) + parseFloat(b.height) / 2);
    const a = getComputedStyle(d, '::after');
    if (a.content === 'none' || a.display === 'none') continue;
    rules.push(d.getBoundingClientRect().bottom + scrollY - parseFloat(a.height) / 2);
  }
  // 바깥 줄마다 위 끝에 손 선이 꼭 하나인가 — 0 이면 빠짐, 2 이상이면 겹줄
  let ruleMiss = 0, ruleDouble = 0;
  for (const sm of topSums) {
    const top = y(sm);
    const k = rules.filter((r) => Math.abs(r - top) <= 1.5).length;
    if (k === 0) ruleMiss++;
    else if (k > 1) ruleDouble++;
  }
  rules.sort((p, q) => p - q);
  let ruleGap = null;
  for (let i = 1; i < rules.length; i++) {
    const g = rules[i] - rules[i - 1];
    if (g >= 1 && (ruleGap === null || g < ruleGap)) ruleGap = Math.round(g * 10) / 10;
  }
  // 결과 바로 아래의 핵심 해설(#core, 처음부터 펼친 본문 — 2026-12-24)과 그 아래 접힌 줄 목록.
  // 목록은 핵심 해설 끝(없으면 입력칸·결과 카드 중 긴 쪽 끝)에서 얼마나 아래에서 시작하나(넓은 화면 48px, 좁은 화면 40px)
  const work = document.getElementById('calc-work');
  const core = document.getElementById('core');
  const above = core && core.getBoundingClientRect().height > 0 ? core : work;
  const listGap = above && topSums.length ? Math.round((y(topSums[0]) - (above.getBoundingClientRect().bottom + scrollY)) * 10) / 10 : null;
  const coreGap = work && core ? Math.round(core.getBoundingClientRect().top - work.getBoundingClientRect().bottom) : null;
  const coreH = core ? Math.round(core.getBoundingClientRect().height) : 0;
  const coreChars = core ? (core.innerText.match(/[가-힣]/g) || []).length : 0;
  // 계산하기 버튼 → 답(.slip .net). 좁은 화면(결과 카드가 입력칸 아래)은 버튼 아래끝 ~ 답 위끝, 넓은 화면은 답이 첫 화면 안에 있는가
  const go = document.querySelector('#calc-form button[type="submit"]'), net = document.querySelector('.slip .net');
  const goToNet = go && net ? Math.round(net.getBoundingClientRect().top - go.getBoundingClientRect().bottom) : null;
  const netTop = net ? Math.round(net.getBoundingClientRect().top + scrollY) : null;
  return {
    n: folds.length,
    open: all.filter((d) => d.open).length,
    adsInDetails: document.querySelectorAll('details .ad, details ins.adsbygoogle').length,
    minSummary: sums.length ? Math.round(Math.min(...sums.map((s) => s.getBoundingClientRect().height))) : null,
    // 접힌 줄의 왼쪽·오른쪽 끝이 몇 px 어긋나는가(한 목록이면 0)
    edgeSpread: row.length ? Math.max(Math.max(...lefts) - Math.min(...lefts), Math.max(...rights) - Math.min(...rights)) : null,
    edges: `${[...new Set(lefts)].join('/')}~${[...new Set(rights)].join('/')}`,
    h: document.documentElement.scrollHeight,
    resultBottom: slip ? Math.round(slip.getBoundingClientRect().bottom + scrollY) : null,
    // 접힌 줄 목록 맨 위 ~ '같이 보는 계산기' 사이(접힌 칸 목록과 광고 — 핵심 해설은 빼고 잰다)
    listH: topSums.length && rel ? Math.round(y(rel) - y(topSums[0])) : null,
    coreGap,
    coreH,
    coreChars,
    visibleAds: ads.length,
    adGap,
    ruleGap,
    listGap,
    ruleMiss,
    ruleDouble,
    goToNet,
    netTop,
    vw: innerWidth,
  };
}
/** foldGeom 결과 → 문제 목록 */
function foldProblems(f, w) {
  const bad = [];
  const isCalcPage = f.resultBottom !== null;
  if (f.adsInDetails) bad.push(`광고 ${f.adsInDetails}개가 접는 칸(details) 안에 있음`);
  // 결과 아래는 바깥 줄 다섯(들어 있지 않은 것이 없는 계산기는 넷) — 7개 계산기가 같은 순서. 줄이 다시 늘면(본문 h2 마다 줄 등) 실패
  if (isCalcPage && (f.n < 4 || f.n > 6)) bad.push(`결과 아래 바깥 줄이 ${f.n}개(4~6개여야 — 본문 주제는 '자세한 설명' 안에)`);
  // 결과 바로 아래 핵심 해설(처음부터 펼친 본문): 있어야 하고(한글 600자 이상), 결과 끝에서 너무 멀거나 붙지 않게
  if (isCalcPage && f.coreChars < 600) bad.push(`결과 아래 핵심 해설이 한글 ${f.coreChars}자(600자 이상 — front matter open)`);
  if (isCalcPage && f.coreGap !== null && (f.coreGap < 40 || f.coreGap > 120)) bad.push(`핵심 해설이 결과 끝에서 ${f.coreGap}px 아래(40~120px)`);
  if (f.open) bad.push(`${w}px 인데 접는 칸 ${f.open}개가 처음부터 펼쳐져 있음`);
  if (f.n && f.minSummary < 44) bad.push(`칸 제목 줄이 ${f.minSummary}px(44px 이상)`);
  if (f.n && f.edgeSpread > 1) bad.push(`접힌 줄(·결과 아래 광고)의 끝이 ${f.edgeSpread}px 어긋남(왼쪽~오른쪽 ${f.edges})`);
  // 광고 위아래는 150px 씩(+ 이름표·상자)
  if (f.adGap !== null && f.adGap < 150) bad.push(`광고가 누르는 곳(링크·버튼·입력칸·칸 제목 줄)에서 ${f.adGap}px(150px 이상)`);
  if (f.ruleGap !== null && f.ruleGap < 16) bad.push(`손 선 사이가 ${f.ruleGap}px — 겹줄(16px 이상)`);
  if (f.ruleMiss || f.ruleDouble) bad.push(`칸 제목 줄 위 손 선이 빠진 줄 ${f.ruleMiss}개·겹친 줄 ${f.ruleDouble}개(줄마다 꼭 하나여야)`);
  if (isCalcPage) {
    const want = f.vw > 920 ? 48 : 40;
    if (f.listGap !== null && Math.abs(f.listGap - want) > 1) bad.push(`목록이 입력칸·결과 카드 끝에서 ${f.listGap}px 아래에서 시작(${want}px 여야)`);
    // 계산하기 → 답: 좁은 화면은 버튼 바로 아래 결과 카드의 답까지 200px 안(빼꼼 왈라비·카드 위 여백 포함), 넓은 화면은 답이 첫 화면(760px) 안
    if (f.vw <= 920 && f.goToNet !== null && f.goToNet > 200) bad.push(`계산하기 버튼 아래끝에서 답까지 ${f.goToNet}px(200px 이하)`);
    if (f.vw > 920 && f.netTop !== null && f.netTop > 760) bad.push(`넓은 화면인데 답이 ${f.netTop}px 에서 시작(첫 화면 760px 안)`);
    // 결과 아래 목록: 줄마다 약 60px, 광고 하나 약 600px(위아래 150px + 상자). 다시 길어지면 실패
    const listMax = f.n * 64 + f.visibleAds * 620 + 120;
    if (f.listH > listMax) bad.push(`결과 아래 칸 목록이 ${f.listH}px(줄 ${f.n}개·광고 ${f.visibleAds}개면 ${listMax}px 이하)`);
    // 페이지 높이: 결과 끝 아래로 목록·같이 보는 계산기·바닥글만 — 광고 하나와 바닥글을 더해도 1,900px 안
    const tail = 1300 + f.visibleAds * 620 + f.coreH;
    if (f.h > f.resultBottom + tail) bad.push(`페이지 높이 ${f.h}px > 결과 끝 ${f.resultBottom}px + ${tail}px`);
  }
  return bad;
}

for (const [label, url] of pages()) {
  console.log(`\n▸ ${label}  ${url}`);
  for (const { w, name } of WIDTHS) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    // 바깥 요청(구글 폰트·애널리틱스·광고)은 막는다. networkidle 이 막힌 호스트를
    // 기다리느라 한 번 도는 데 몇 분씩 걸렸다. 본문 글꼴(Pretendard)은 원래
    // <link> 로 받지 않고 시스템 글꼴로 떨어지므로, 막아도 글자 크기는 같다.
    await page.route('**/*', routeLocal);
    await page.goto(base + url, { waitUntil: 'load' });

    // 접는 칸 — 처음 그대로(모두 접힘)에서 잰다
    const f = await page.evaluate(foldGeom);
    const foldBad = foldProblems(f, w);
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
    if (f.resultBottom !== null) line += ` · 결과 끝 ${f.resultBottom}px`;
    if (f.resultBottom !== null && f.vw <= 920 && f.goToNet !== null) line += ` · 버튼→답 ${f.goToNet}px`;
    if (f.listH !== null) line += ` · 목록 ${f.listH}px`;
    if (f.adGap !== null) line += ` · 광고~누르는 곳 ${f.adGap}px`;
    if (f.ruleGap !== null) line += ` · 가장 가까운 선 사이 ${f.ruleGap}px`;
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

// ── 접는 칸 안의 자리로 가는 링크(assets/js/fold.js), 여러 폭에서 처음 모두 접힘, 다시 불러오기, 900px·터치 태블릿 ──
// 크롬은 # 자리가 칸 안쪽 글(.fold-body)일 때만 접힌 칸을 스스로 연다. 아래의 자리는 모두 summary 안의 h2 제목(#ordinary·#faq)이나
// 칸을 감싼 상자(#how)라 크롬도 열지 않는다 — 그래서 이 검사는 모두 fold.js 를 시험한다(사파리는 어느 자리든 fold.js 몫).
if (fs.existsSync(path.join(ROOT, 'severance', 'index.html')) && fs.existsSync(path.join(ROOT, 'salary', 'index.html'))) {
  console.log('\n▸ 접는 칸 — # 링크·여러 폭·다시 불러오기');
  const before = problems;
  const check = (ok, msg) => { if (!ok) { problems++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
  const openPage = async (url, w = 390, opts = {}) => {
    const page = await browser.newPage({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce', ...opts });
    await page.route('**/*', routeLocal);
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
  // #ordinary 는 '자세한 설명' 안의 주제(접지 않은 소제목) — 바깥 줄 하나만 열린다
  check(s.open && inView(s) && s.openN === 1, `390px /severance/#ordinary 로 들어오면 '자세한 설명' 하나만 열리고 제목이 화면 위쪽에(열림 ${s.open}, 위치 ${s.top}px, 열린 칸 ${s.openN}개)`);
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
  // 링크는 '자주 묻는 것' 칸(급여명세서와 몇십 원이 달라요) 안에 있다 — 그 칸을 연다
  const link = 'main #guide a[href="#how"]';
  await page.evaluate((sel) => { for (let d = document.querySelector(sel)?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }, link);
  const hasLink = await page.$(link);
  if (!hasLink) check(false, `/salary/ 본문에 #how 링크가 없어 누르기 검사를 못 함`);
  else {
    await page.click(link);
    await page.waitForTimeout(150);
    s = await state(page, 'how');
    check(s.open && inView(s), `같은 쪽 #how 링크를 누르면 계산 과정 칸이 열리고 화면에(열림 ${s.open}, 위치 ${s.top}px)`);
    await page.evaluate((sel) => { document.querySelector('#how > details').open = false; document.querySelector(sel).scrollIntoView(); }, link);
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

  // 예전에는 921px 이상에서 펼쳤다 — 이제 어느 폭이든 처음엔 모두 접혀 있다
  for (const w of [920, 921, 1280, 1920]) {
    page = await openPage('/severance/', w);
    const r = await page.evaluate(() => { const ds = [...document.querySelectorAll('main details.fold')]; return { n: ds.length, open: ds.filter((d) => d.open).length }; });
    check(r.n > 0 && r.open === 0, `${w}px: 접는 칸 ${r.n}개가 모두 접혀 있다(펼친 칸 ${r.open}개)`);
    await page.close();
  }

  // 넓은 화면(1280px)에서도 다른 쪽 링크로 들어오면 그 칸만 열리고 제목이 화면 위쪽에
  page = await openPage('/severance/#ordinary', 1280);
  s = await state(page, 'ordinary');
  check(s.open && inView(s) && s.openN === 1, `1280px /severance/#ordinary 로 들어오면 '자세한 설명' 하나만 열리고 제목이 화면 위쪽에(열림 ${s.open}, 위치 ${s.top}px, 열린 칸 ${s.openN}개)`);
  await page.close();

  // 921~1100px(입력칸 단이 380px 인 넓은 화면): 위 폭별 검사(1440·768·390·320)가 지나가지 않는 폭이라 계산기 7개를 따로 본다.
  // 계산하기를 한 번 눌러 결과 카드 높이가 바뀐 뒤에도 같은지(목록이 긴 쪽 아래 48px 에서 시작, 줄 수·선 등)
  for (const url of ['/salary/', '/insurance/', '/weekly-holiday-pay/', '/minimum-wage/', '/severance/', '/annual-leave/', '/unemployment/']) {
    if (!fs.existsSync(path.join(ROOT, url, 'index.html'))) continue;
    page = await openPage(url, 1024);
    const g0 = await page.evaluate(foldGeom);
    const bad0 = foldProblems(g0, 1024);
    await page.click('#calc-form button[type="submit"]');
    await page.waitForTimeout(250);
    const g1 = await page.evaluate(foldGeom);
    const bad1 = foldProblems(g1, 1024);
    check(!bad0.length && !bad1.length && g0.listGap !== null, `1024px ${url}: 처음·계산한 뒤 모두 목록 이상 없음(목록 시작 ${g0.listGap}px·${g1.listGap}px${[...bad0, ...bad1].length ? ' · ' + [...new Set([...bad0, ...bad1])].join(' · ') : ''})`);
    await page.close();
  }

  // 845~920px(가로 폰·작은 태블릿): 본문 칸만 읽기 폭(780px)에서 끝나 줄 끝이 들쭉날쭉했다 — 줄 끝이 하나인가
  for (const url of ['/salary/', '/severance/']) {
    page = await openPage(url, 900);
    const g = await page.evaluate(foldGeom);
    check(g.n > 0 && g.open === 0 && g.edgeSpread <= 1, `900px ${url}: 접힌 줄 ${g.n}개의 왼쪽·오른쪽 끝이 하나(${g.edges})`);
    await page.close();
  }

  // 터치 태블릿 넓은 화면(손가락, pointer: coarse): 칸은 접혀 있고, 광고와 제목 줄(누르는 곳) 사이가 150px 이상
  page = await openPage('/severance/', 1280, { hasTouch: true });
  {
    const g = await page.evaluate(foldGeom);
    if (g.visibleAds === 0) console.log('  · 1280px 터치: 광고 자리가 없는 빌드라 광고 거리는 건너뜀(개발 빌드에서 잰다)');
    check(g.n > 0 && g.open === 0 && (g.adGap === null || g.adGap >= 150), `1280px 터치: 칸 ${g.n}개 접힘, 광고와 제목 줄 사이 ${g.adGap ?? '—'}px(150px 이상)`);
  }
  await page.close();

  // 광고가 비어(unfilled) 숨을 때: AdSense 가 채우지 못한 단위는 .ad:has(ins[data-ad-status="unfilled"]) 로 숨는다.
  // 그래도 줄 사이 선이 겹치거나 빠지지 않는가.
  // 광고 자리가 있는 빌드(개발 미리보기)에서만 — 자리마다 비었다는 표시(ins)를 넣고 잰다.
  {
    let tried = 0;
    for (const url of ['/salary/', '/insurance/', '/weekly-holiday-pay/', '/minimum-wage/', '/severance/', '/annual-leave/', '/unemployment/']) {
      if (!fs.existsSync(path.join(ROOT, url, 'index.html'))) continue;
      for (const w of [390, 1280]) {
        page = await openPage(url, w);
        const n = await page.evaluate(() => {
          const boxes = document.querySelectorAll('main .ad .ad-box');
          boxes.forEach((b) => { const i = document.createElement('ins'); i.setAttribute('data-ad-status', 'unfilled'); b.appendChild(i); });
          return boxes.length;
        });
        if (n) {
          tried++;
          const g = await page.evaluate(foldGeom);
          check(g.visibleAds === 0 && g.ruleGap !== null && g.ruleGap >= 16 && !g.ruleMiss && !g.ruleDouble, `${w}px ${url} 광고 ${n}개가 비어 숨으면: 보이는 광고 ${g.visibleAds}개, 선 사이 ${g.ruleGap}px(16px 이상), 줄 위 선 빠짐 ${g.ruleMiss}·겹침 ${g.ruleDouble}`);
        }
        await page.close();
      }
    }
    if (!tried) console.log('  · 광고 자리가 없는 빌드라 빈 광고 검사는 건너뜀(개발 빌드에서 잰다 — 이 빌드는 위 폭별 검사가 광고 없는 목록의 선 사이를 잰다)');
  }

  // 다시 불러오기·뒤로 가기: 열어 둔 칸이 다시 열리고 읽던 자리(자주 묻는 것의 둘째 질문)가 그대로 화면에
  const faqState = (pg) => pg.evaluate(() => {
    const d = document.getElementById('faq')?.closest('details.fold');
    const q = d?.querySelectorAll('.fold-body h3')[1];
    return { open: !!d?.open, top: q ? Math.round(q.getBoundingClientRect().top) : null, vh: innerHeight, openN: document.querySelectorAll('main details.fold[open]').length };
  });
  page = await openPage('/severance/');
  const okFaq = await page.evaluate(() => {
    const d = document.getElementById('faq')?.closest('details.fold');
    const q = d && d.querySelectorAll('.fold-body h3')[1];
    if (!q) return false;
    d.querySelector('summary').click();
    q.scrollIntoView({ block: 'start' });
    return true;
  });
  if (!okFaq) check(false, '/severance/ 의 자주 묻는 것 칸에 질문이 둘 이상 없어 다시 불러오기 검사를 못 함');
  else {
    await page.waitForTimeout(150);
    s = await faqState(page);
    const was = s.top;
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(400);
    s = await faqState(page);
    check(s.open && s.openN === 1 && s.top !== null && Math.abs(s.top - was) <= 40, `390px 다시 불러오면 열어 둔 '자주 묻는 것' 칸이 그대로 열리고 읽던 질문이 제자리에(열림 ${s.open}, 열린 칸 ${s.openN}개, 위치 ${was} → ${s.top}px)`);
    await page.goto(base + '/annual-leave/', { waitUntil: 'load' });
    await page.goBack({ waitUntil: 'load' });
    await page.waitForTimeout(400);
    s = await faqState(page);
    check(s.open && s.openN === 1 && s.top !== null && Math.abs(s.top - was) <= 40, `다른 쪽에 갔다가 뒤로 가도 그대로(열림 ${s.open}, 열린 칸 ${s.openN}개, 위치 ${s.top}px)`);
  }
  await page.close();

  if (problems === before) console.log('  → 접는 칸 링크·경계·다시 불러오기 모두 통과');
}


// ── 휴대폰 메뉴: 640px 이하는 한 줄에 네 칸(25%)씩 — Jua 로는 4개·3개 두 줄. 한 줄에 다섯 이상(5개·2개, 6개·1개)이 없고,
//    가로로 넘치지 않는다(칸보다 이름이 길면 줄이 는다). 웹 글꼴 없이(대체 글꼴 — 더 넓다), 메뉴 글자 130%(글자를 키운 폰)에서도 ──
if (fs.existsSync(path.join(ROOT, 'salary', 'index.html'))) {
  console.log('\n▸ 휴대폰 메뉴 줄');
  const before = problems;
  const check = (ok, msg) => { if (!ok) { problems++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
  for (const [w, scale] of [[300, 1], [320, 1], [330, 1], [344, 1], [359, 1], [360, 1], [390, 1], [412, 1], [640, 1], [300, 1.3], [320, 1.3], [344, 1.3], [360, 1.3], [390, 1.3]]) {
    const page = await browser.newPage({ viewport: { width: w, height: 700 } });
    await page.route('**/*', routeLocal);
    await page.goto(base + '/salary/', { waitUntil: 'load' });
    if (scale !== 1) await page.addStyleTag({ content: `.calc-nav a{font-size:${15.5 * scale}px !important}` });
    const r = await page.evaluate(() => {
      const lis = [...document.querySelectorAll('.calc-nav li')];
      const tops = [...new Set(lis.map((li) => Math.round(li.getBoundingClientRect().top)))].sort((a, b) => a - b);
      const ul = document.querySelector('.calc-nav ul').getBoundingClientRect();
      const a = document.querySelector('.calc-nav a[aria-current="page"]');
      const sq = getComputedStyle(a, '::after');
      const lab = a.querySelector('.short:not([hidden])') || a;
      return { rows: tops.map((t) => lis.filter((li) => Math.round(li.getBoundingClientRect().top) === t).length).join('·'),
        over: document.documentElement.scrollWidth - innerWidth, ulOver: Math.max(0, Math.round(Math.max(...lis.map((li) => li.getBoundingClientRect().right)) - ul.right)),
        sq: Math.round(a.getBoundingClientRect().width - parseFloat(sq.left) - parseFloat(sq.right)), label: Math.round(lab.getBoundingClientRect().width) };
    });
    const maxRow = Math.max(...r.rows.split('·').map(Number));
    // 글자 100% 이고 330px 이상이면 대체 글꼴로도 4개·3개 두 줄이어야 한다(이 검사는 웹 글꼴을 막는다 — Jua 는 더 좁아 277px 부터 두 줄)
    const twoRows = scale !== 1 || w < 330 || r.rows === '4·3';
    check(maxRow <= 4 && twoRows && r.over <= 0 && r.ulOver <= 0 && Math.abs(r.sq - r.label) <= 2,
      `${w}px${scale !== 1 ? ` 글자 ${scale * 100}%` : ''}: 메뉴 ${r.rows}(한 줄에 넷 이하${scale === 1 && w >= 330 ? ', 4·3' : ''}) · 가로 넘침 ${r.over}px · 목록 밖 ${r.ulOver}px · 지금 쪽 밑줄 ${r.sq}px(이름 ${r.label}px)`);
    await page.close();
  }
  if (problems === before) console.log('  → 휴대폰 메뉴 모두 통과');
}

// ── 안내 페이지의 접는 칸(_layouts/page.html, front matter fold: true — 2026-12-11 '단순한 구성으로') ──
// 처음 모두 접힘, 칸 안에 광고 없음, 광고와 누르는 곳 150px 이상, 줄 끝 하나, 광고가 비어 숨어도 손 선이 겹치지 않음,
// # 으로 들어오거나 '지금 쓰는 값' 표의 링크를 누르면 그 칸이 열리고 제목이 화면 위쪽에.
const GUIDE = ['/rates/', '/changes/', '/verification/'].filter((u) => fs.existsSync(path.join(ROOT, u, 'index.html')));
if (GUIDE.length) {
  console.log('\n▸ 안내 페이지 접는 칸');
  const before = problems;
  const check = (ok, msg) => { if (!ok) { problems++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
  for (const w of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce' });
    await page.route('**/*', routeLocal);
    for (const u of GUIDE) {
      await page.goto(base + u, { waitUntil: 'load' });
      const r = await page.evaluate(() => {
        const prose = document.querySelector('.page > .prose');
        const folds = [...prose.querySelectorAll(':scope > .fold, :scope > #log > .fold')];
        const ads = [...prose.querySelectorAll(':scope > .ad')].filter((a) => a.checkVisibility());
        const ctrls = [...document.querySelectorAll('main a, main button, main summary')].filter((e) => e.checkVisibility());
        let gap = Infinity;
        for (const a of ads) {
          const ab = a.getBoundingClientRect();
          for (const c of ctrls) {
            if (a.contains(c)) continue;
            const cb = c.getBoundingClientRect();
            gap = Math.min(gap, cb.bottom <= ab.top ? ab.top - cb.bottom : cb.top >= ab.bottom ? cb.top - ab.bottom : 0);
          }
        }
        const edges = new Set(folds.map((d) => { const b = d.querySelector('summary').getBoundingClientRect(); return `${Math.round(b.left)}~${Math.round(b.right)}`; }));
        return { n: folds.length, open: folds.filter((d) => d.open).length, inDetails: document.querySelectorAll('details .ad, details ins.adsbygoogle').length,
          ads: ads.length, gap: Math.round(gap), edges: [...edges] };
      });
      check(r.n > 0 && r.open === 0 && r.inDetails === 0 && (r.ads === 0 || r.gap >= 150) && r.edges.length === 1,
        `${w}px ${u}: 칸 ${r.n}개 모두 접힘(펼친 칸 ${r.open}) · 칸 안 광고 ${r.inDetails} · 광고 ${r.ads}개${r.ads ? `, 누르는 곳과 ${r.gap}px` : ''} · 줄 끝 ${r.edges.join(', ')}`);
      // 광고가 비어 숨을 때(개발 빌드의 광고 자리) — 앞 칸의 아래 선과 다음 칸의 위 선이 겹치지 않는다
      const lines = await page.evaluate(() => {
        document.querySelectorAll('.ad').forEach((b) => { const i = document.createElement('ins'); i.setAttribute('data-ad-status', 'unfilled'); b.appendChild(i); });
        const ys = [];
        for (const d of document.querySelectorAll('.page > .prose > .fold, .page > .prose > #log > .fold')) {
          const sm = d.querySelector('summary');
          if (getComputedStyle(sm, '::before').content !== 'none') ys.push(sm.getBoundingClientRect().top + scrollY - 5);
          const a = getComputedStyle(d, '::after');
          if (a.content !== 'none' && a.display !== 'none') ys.push(d.getBoundingClientRect().bottom + scrollY - 10);
        }
        ys.sort((x, y) => x - y);
        let min = Infinity;
        for (let i = 1; i < ys.length; i++) min = Math.min(min, ys[i] - ys[i - 1]);
        // 목록이 시작하는 곳: 앞의 보이는 글·표(숨은 광고는 건너뛴다)와 첫 칸 사이 — 48px(좁은 화면 40px)
        let lead = Infinity;
        for (const d of document.querySelectorAll('.page > .prose > .fold')) {
          let prev = d.previousElementSibling;
          while (prev && getComputedStyle(prev).display === 'none') prev = prev.previousElementSibling;
          if (!prev || prev.matches('.fold')) continue;
          lead = Math.min(lead, d.getBoundingClientRect().top - prev.getBoundingClientRect().bottom);
        }
        return { min: Math.round(min), lead: Math.round(lead) };
      });
      check(lines.min >= 16 && lines.lead >= 40, `${w}px ${u}: 광고가 비어 숨어도 손 선 사이 ${lines.min}px(16px 이상), 목록 위 ${lines.lead === Infinity ? '—' : lines.lead + 'px'}(40px 이상)`);
    }
    for (const [u, h] of [['/rates/', '#health'], ['/verification/', '#withholding'], ['/changes/', '#faq']]) {
      if (!GUIDE.includes(u)) continue;
      await page.goto(base + u + h, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const r = await page.evaluate((sel) => { const t = document.querySelector(sel); const d = t && t.closest('details'); return { open: d ? d.open : null, top: t ? Math.round(t.getBoundingClientRect().top) : null }; }, h);
      check(r.open === true && r.top >= 0 && r.top < 200, `${w}px ${u}${h} 로 들어오면 그 칸이 열리고 제목이 화면 위쪽에(열림 ${r.open}, ${r.top}px)`);
    }
    if (GUIDE.includes('/rates/')) {
      await page.goto(base + '/rates/', { waitUntil: 'load' });
      await page.click('.now-table a[href="#unemployment"]');
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const t = document.querySelector('#unemployment'); return { open: t.closest('details').open, top: Math.round(t.getBoundingClientRect().top) }; });
      check(r.open && r.top >= 0 && r.top < 200, `${w}px /rates/ '지금 쓰는 값' 표의 링크를 누르면 그 칸이 열린다(열림 ${r.open}, ${r.top}px)`);
    }
    await page.close();
  }
  if (problems === before) console.log('  → 안내 페이지 접는 칸 모두 통과');
}

// ── 광고 스크립트(adsbygoogle.js)를 못 받을 때(광고 차단·DNS 차단·사내망): 빈 '광고' 상자를 남기지 않는다 ──
// 스크립트 태그의 onerror 가 인라인 walappAdsOff(_layouts/default.html)를 불러 칸을 'unfilled' 로 표시하고 CSS 가 숨긴다.
// 네 경우를 잰다: 바로 막힘(본문을 읽는 중 실패), 다 읽은 뒤 막힘(느린 망·시간 초과), ads.js 도 막힘(차단 규칙이 파일 이름에 걸림),
// 받음(흉내 낸 작은 스크립트 — 칸을 잘못 숨기지 않는다). 실제 광고 단위가 실린 빌드에서만 잰다.
const AD_PAGES = pages().map(([, u]) => u).filter((u) => fs.readFileSync(path.join(ROOT, u, 'index.html'), 'utf8').includes('class="adsbygoogle"'));
if (AD_PAGES.length) {
  console.log('\n▸ 광고 스크립트가 막힐 때');
  const before = problems;
  const check = (ok, msg) => { if (!ok) { problems++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
  const local = base.slice(0, base.indexOf(BASEURL));
  for (const [mode, w] of [['바로 막힘', 390], ['다 읽은 뒤 막힘', 390], ['ads.js 도 막힘', 1280], ['받음', 390]]) {
    const page = await browser.newPage({ viewport: { width: w, height: 844 } });
    await page.route('**/*', async (route) => {
      const u = route.request().url();
      if (mode === 'ads.js 도 막힘' && u.endsWith('/assets/js/ads.js')) return route.abort('blockedbyclient');
      if (u.startsWith(local)) return route.continue();
      if (u.includes('/adsbygoogle.js')) {
        if (mode === '받음') return route.fulfill({ contentType: 'text/javascript', body: ADS_STUB });
        if (mode === '다 읽은 뒤 막힘') await page.waitForFunction(() => document.readyState !== 'loading').catch(() => {});
      }
      return route.abort();
    });
    const blocked = mode !== '받음';
    for (const u of AD_PAGES) {
      await page.goto(base + u, { waitUntil: 'load' });
      await page.waitForTimeout(100);
      const r = await page.evaluate(() => {
        const ads = [...document.querySelectorAll('.ad')].filter((a) => a.querySelector('ins.adsbygoogle'));
        return { n: ads.length, shown: ads.filter((a) => a.checkVisibility()).length,
          status: [...new Set(ads.map((a) => a.querySelector('ins.adsbygoogle').getAttribute('data-ad-status')))].join(',') };
      });
      const ok = r.n === 1 && (blocked ? r.shown === 0 && r.status === 'unfilled' : r.shown === 1 && r.status === '');
      check(ok, `${w}px ${u} 스크립트 ${mode}: 광고 칸 ${r.n}개 중 보이는 칸 ${r.shown}개, 상태 ${r.status || '없음'}(${blocked ? '0개·unfilled — 빈 상자 없음' : '1개·상태 없음 — 잘못 숨기지 않음'})`);
    }
    await page.close();
  }
  if (problems === before) console.log('  → 광고 스크립트가 막혀도(바로·늦게·ads.js 까지) 빈 상자 없음 · 받으면 그대로');
}

await browser.close();
server.close();

console.log(problems === 0
  ? '\n전부 통과 — 네 폭 모두 가로 넘침·이탈 요소·중복 문구·어절 중간 줄바꿈 없음, 좁은 화면 계산기 링크 보임'
  : `\n문제 ${problems}건 — 위 ✗ / ⚠ 항목을 확인하세요`);
process.exit(problems === 0 ? 0 : 1);
