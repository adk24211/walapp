/**
 * 페이지가 검색엔진에 자기를 뭐라고 소개하는지 본다. 화면은 멀쩡한데 조용히 틀리는 부류라 기계가 본다.
 * (옛 제도 사이트에서 실제로 meta description 201개가 전부 본문 조각이었다.)
 *
 *  · title 이 페이지마다 다르고, 계산기 페이지는 연도를 달고 있는가
 *  · meta description 이 front matter 에서 온 문장인가(본문 조각·빈 값이 아닌가), 길이는 적당한가
 *  · canonical 이 자기 주소를 가리키는가, h1 이 하나인가
 *  · JSON-LD 가 BlogPosting 같은 엉뚱한 타입을 주장하지 않는가
 *  · 옮긴 주소(redirect)는 noindex + canonical 로 새 주소를 가리키는가
 *  · 사이트 안 링크(주소와 # 뒤 자리)가 빌드 결과에 있는가 — 다른 브랜치에만 있는 쪽으로 가는 링크를 막는다
 *  · 계산기 페이지 본문 끝에 다른 계산기 링크가 2개 이상 있는가 — 곁단은 1100px 이하에서 숨으니,
 *    좁은 화면용 목록(.rel-inline)을 센다. 마크업만 보는 값싼 사전 점검이고, 실제로 보이는지는
 *    check_layout.mjs 가 브라우저로 잰다(1100px 이하에서 보이는 링크 2개 이상).
 *
 *   node scripts/check_seo.mjs [빌드경로]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), process.argv[2] || '_site_check');
if (!fs.existsSync(ROOT)) { console.error(`빌드 결과가 없어요: ${ROOT}`); process.exit(1); }

const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.html')) files.push(f); } })(ROOT);

// 사이트 주소와 baseurl 은 홈의 canonical 에서 읽는다(https://adk24211.github.io + /walapp/)
const homeCanon = (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '';
const SITE = homeCanon ? new URL(homeCanon).origin : '';
const BASE = homeCanon ? new URL(homeCanon).pathname : '/';
const ID_CACHE = new Map();

let bad = 0;
const titles = new Map();
const pick = (html, re) => (html.match(re) || [])[1];
for (const f of files) {
  const rel = '/' + path.relative(ROOT, f).replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');
  const problems = [];
  if (/http-equiv="refresh"/.test(html)) {
    if (!/name="robots" content="noindex"/.test(html)) problems.push('옮긴 주소인데 noindex 가 없음');
    if (!/rel="canonical"/.test(html)) problems.push('옮긴 주소인데 canonical 이 없음');
  } else if (!rel.endsWith('404.html')) {
    const title = pick(html, /<title>([^<]*)<\/title>/);
    const desc = pick(html, /<meta name="description" content="([^"]*)"/);
    const canon = pick(html, /<link rel="canonical" href="([^"]*)"/);
    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    if (!title) problems.push('title 없음');
    else { if (titles.has(title)) problems.push(`title 이 ${titles.get(title)} 와 같음`); titles.set(title, rel); }
    if (!desc) problems.push('meta description 없음');
    else if (desc.length < 50 || desc.length > 200) problems.push(`meta description 길이 ${desc.length}자(50~200)`);
    if (!canon || !canon.endsWith(rel)) problems.push(`canonical 이 자기 주소가 아님: ${canon}`);
    if (h1 !== 1) problems.push(`h1 이 ${h1}개`);
    if (/"@type":"BlogPosting"/.test(html)) problems.push('JSON-LD 가 BlogPosting 이라고 주장함');
    if (/class="work"[^>]*data-calc=/.test(html) && !/\(\d{4}(?:·\d{4})?년 기준\)/.test(title || '')) problems.push('계산기 title 에 연도가 없음');
    if (/class="work"[^>]*data-calc=/.test(html)) {
      const block = (html.match(/<section class="sec rel-inline"[\s\S]*?<\/section>/) || [''])[0];
      const n = (block.match(/<a href="[^"]*\/(?:salary|insurance|weekly-holiday-pay|minimum-wage|severance|annual-leave|unemployment)\/"/g) || []).length;
      if (n < 2) problems.push(`본문 끝 '같이 보는 계산기' 링크가 ${n}개(2개 이상)`);
    }
  }
  problems.push(...deadLinks(f, html));
  if (problems.length) { bad++; console.log(`✗ ${rel}\n   ${problems.join('\n   ')}`); }
}

/**
 * 사이트 안 링크가 빌드 결과에 있는 쪽·자리를 가리키는가.
 * 다른 브랜치에만 있는 쪽(/verification/ 등)으로 가는 링크가 먼저 배포되면 404 인데, 화면 검사는 이것을 못 본다.
 * 주소(/walapp/… 또는 https://…/walapp/…)는 파일이 있어야 하고, # 뒤 이름은 그 쪽에 같은 id 가 있어야 한다.
 * 공유 주소의 '#basis=net&amount=…' 처럼 = 가 든 것은 계산기 입력값이라 id 로 보지 않는다.
 */
function deadLinks(file, html) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) {
    const href = m[1].replace(/&amp;/g, '&');
    let target = file, frag = '';
    const hash = href.indexOf('#');
    const pathPart = (hash < 0 ? href : href.slice(0, hash)).replace(/\?.*$/, '');
    if (hash >= 0) frag = href.slice(hash + 1);
    if (pathPart) {
      let p = null;
      if (SITE && pathPart.startsWith(SITE + BASE)) p = pathPart.slice(SITE.length + BASE.length);
      else if (pathPart.startsWith(BASE)) p = pathPart.slice(BASE.length);
      if (p == null) continue;                       // 바깥 주소·mailto·루트의 다른 저장소
      p = decodeURIComponent(p);
      const cand = p === '' || p.endsWith('/') ? [path.join(ROOT, p, 'index.html')] : [path.join(ROOT, p), path.join(ROOT, p, 'index.html'), path.join(ROOT, p + '.html')];
      target = cand.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (!target) { out.push(`없는 쪽으로 가는 링크: ${href}`); continue; }
    }
    if (!frag || frag.includes('=') || frag === 'top' || !target.endsWith('.html')) continue;
    const id = decodeURIComponent(frag);
    if (!idsOf(target).has(id)) out.push(`${path.relative(ROOT, target)} 에 없는 자리(#${id})로 가는 링크: ${href}`);
  }
  return out;
}
function idsOf(file) {
  if (!ID_CACHE.has(file)) ID_CACHE.set(file, new Set([...fs.readFileSync(file, 'utf8').matchAll(/\s(?:id|name)="([^"]+)"/g)].map((x) => x[1])));
  return ID_CACHE.get(file);
}
if (bad) { console.log(`\n문제 ${bad}쪽`); process.exit(1); }
console.log(`검색 메타데이터 이상 없음 ✓ (${files.length}쪽)`);
