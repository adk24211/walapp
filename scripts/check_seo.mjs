/**
 * 페이지가 검색엔진에 자기를 뭐라고 소개하는지 본다. 화면은 멀쩡한데 조용히 틀리는 부류라 기계가 본다.
 * (옛 제도 사이트에서 실제로 meta description 201개가 전부 본문 조각이었다.)
 *
 *  · title 이 페이지마다 다르고, 계산기 페이지는 연도를 달고 있는가
 *  · meta description 이 front matter 에서 온 문장인가(본문 조각·빈 값이 아닌가), 길이는 적당한가
 *  · canonical 이 자기 주소를 가리키는가, h1 이 하나인가
 *  · JSON-LD 가 BlogPosting 같은 엉뚱한 타입을 주장하지 않는가
 *  · 옮긴 주소(redirect)는 noindex + canonical 로 새 주소를 가리키는가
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
  if (problems.length) { bad++; console.log(`✗ ${rel}\n   ${problems.join('\n   ')}`); }
}
if (bad) { console.log(`\n문제 ${bad}쪽`); process.exit(1); }
console.log(`검색 메타데이터 이상 없음 ✓ (${files.length}쪽)`);
