/**
 * 빌드된 페이지가 불러오는 외부 호스트(스크립트·스타일·글꼴·이미지·iframe)가 모두
 * 개인정보처리방침(privacy.md)에 적혀 있는지 본다. 새 외부 서비스를 붙이고 처리방침을
 * 고치지 않으면 여기서 멈춘다.
 *
 *   node scripts/check_hosts.mjs _site_check
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || '_site_check');
const privacy = fs.readFileSync(new URL('../privacy.md', import.meta.url), 'utf8');

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) files.push(p);
  }
})(dir);

const hosts = new Map(); // host → 처음 본 파일
const tagRe = /<(script|link|img|iframe|source|video|audio)\b[^>]*>/gi;
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(tagRe)) {
    const tag = m[0];
    const name = m[1].toLowerCase();
    if (name === 'link') {
      const rel = (tag.match(/\brel=["']?([^"'>]+)/i) || [])[1] || '';
      if (/\b(canonical|alternate|me|author|license)\b/i.test(rel)) continue; // 주소만 적는 링크
    }
    const attr = name === 'link' ? 'href' : 'src';
    const url = (tag.match(new RegExp(`\\b${attr}=["']?([^"'\\s>]+)`, 'i')) || [])[1];
    if (!url || !/^(https?:)?\/\//i.test(url)) continue;
    let host;
    try { host = new URL(url, 'https://example.invalid').hostname; } catch { continue; }
    if (!hosts.has(host)) hosts.set(host, path.relative(dir, f));
  }
}

const missing = [];
for (const [host, file] of hosts) {
  const labels = host.split('.');
  // 호스트 자체나 상위 도메인(두 단계 이상)이 처리방침에 적혀 있으면 된다. 예: adk24211.github.io → github.io
  const ok = labels.some((_, i) => labels.length - i >= 2 && privacy.includes(labels.slice(i).join('.')));
  if (!ok) missing.push(`${host} (${file})`);
}
console.log(`외부 호스트 ${hosts.size}개: ${[...hosts.keys()].join(', ') || '없음'}`);
if (missing.length) {
  console.error('개인정보처리방침(privacy.md)에 없는 외부 호스트:\n  ' + missing.join('\n  '));
  process.exit(1);
}
console.log('모두 개인정보처리방침에 적혀 있어요.');
