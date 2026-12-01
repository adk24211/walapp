// 보기(view) → HTML 문자열. 빌드(Node)와 브라우저가 같은 함수를 쓴다.
import { comma, won } from './views.mjs';

/** 결과의 큰 숫자 — 정수는 1,234 처럼, 소수(단시간근로자 연차 9.63일 등)는 버리지 않고 둘째 자리까지 */
const num = (n) => (Number.isInteger(n) ? comma(n) : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 명세서 금액 칸 — 칸마다 원을 붙인다(3,333,333원). 시간·일수 칸은 text 를 그대로 */
function amountCell(r) {
  if (r.amount == null) return esc(r.text ?? '');
  return won(r.amount);
}

/** 연필 동그라미를 두를 큰 숫자. 글자 수(--len)를 바깥 상자에 넘겨 CSS 가 상자 폭에 맞춰 글자 크기를 줄인다 —
 *  9자리 퇴직금도 320px 화면에서 넘치지 않게. 동그라미는 CSS 테두리라 숫자가 길어져도 찌그러지지 않는다. */
const bigLen = (v) => num(v.net.amount).length + (v.net.unit || '원').length * 1.6;
const bigNumber = (v) => `${num(v.net.amount)}<small>${esc(v.net.unit || '원')}</small>`;

/** 결과지 본문: 답(큰 숫자·한 줄 풀이·넣은 값) → 한 줄씩 장부 → 검산 메모 → 인쇄할 때만 보이는 '참고용' 한 줄.
 *  화면에는 바닥글이 같은 말을 하지만, 인쇄하면 바닥글이 빠져 명세서처럼 보이는 종이만 남기 때문이다.
 *  두 번째 인자(옛 도장 날짜)는 받기만 하고 쓰지 않는다 — 결과지에 도장을 찍지 않는다.
 *  좁은 화면에서 표를 grid 로 접어도 표의 뜻이 남도록 role 을 명시한다(WebKit 이 display 를 바꾸면 표 의미를 버린다). */
export function slipHTML(v) {
  const cond = v.fields.map(([k, val]) => `${esc(k)} ${esc(val)}`).join(', ');
  const groups = v.groups.map((g) => {
    const rows = g.rows.map((r) => {
      const cls = r.kind === 'sum' ? ' class="sum"' : r.kind === 'minus' ? ' class="minus"' : '';
      // 날짜 구간(2026.9.1~2026.11.30)은 물결표 뒤에서 줄을 바꿀 수 있게 — 좁은 화면에서 '2026.11.3 / 0' 처럼 숫자 가운데가 끊기지 않게
      return `<tr role="row"${cls}><th scope="row" role="rowheader">${esc(r.label)}</th><td class="basis" role="cell">${esc(r.basis).replace(/~/g, '~<wbr>')}</td><td class="n" role="cell">${amountCell(r)}</td></tr>`;
    }).join('');
    return `<tbody role="rowgroup"><tr class="grp" role="row"><th colspan="3" scope="colgroup" role="columnheader"><span>${esc(g.name)}</span></th></tr>${rows}</tbody>`;
  }).join('');
  const colHead = v.colHead || '금액';
  return `
<div class="net${v.net.warn ? ' warn' : ''}" style="--len:${bigLen(v)}">
<h2 id="r-title" class="net-label">${esc(v.net.label)}</h2>
<p class="net-amt">${bigNumber(v)}</p>
<p class="net-sub">${esc(v.net.sub)}</p>
<p class="net-cond">넣은 값: ${cond}</p>
</div>
<table class="ledger" role="table"><caption class="vh">${esc(v.title)}: 항목, 계산 근거, ${esc(colHead)}</caption>
<thead class="vh" role="rowgroup"><tr role="row"><th scope="col" role="columnheader">항목</th><th scope="col" role="columnheader">계산 근거</th><th scope="col" role="columnheader">${esc(colHead)}</th></tr></thead>
${groups}
</table>
${v.net.check ? `<p class="net-check">${esc(v.net.check)}</p>` : ''}
${v.note ? `<p class="print-note">${esc(v.note)}</p>` : ''}`.trim();
}

/** 좁은 화면에서 계산하기 버튼 바로 아래 보이는 답 */
export function answerHTML(v) {
  return `<span class="ans-label">${esc(v.net.label)}</span> <b class="ans-amt" style="--len:${bigLen(v)}">${bigNumber(v)}</b> <span class="ans-sub">${esc(v.net.sub)}</span>`;
}

export function notesHTML(v) {
  if (!v.notes?.length) return '';
  return v.notes.map((n) => `<p class="rate-note">${esc(n)}</p>`).join('');
}

const SRC = { '표': '표에서 읽은 값', '법': '법령이 정한 값' };
export function stepsHTML(v) {
  return v.steps.map((s) => `
<li${s.total ? ' class="total"' : ''}>
<p class="s-head"><span class="s-name">${esc(s.name)}</span><span class="s-amt">${esc(s.amount)}</span></p>
<p class="s-calc">${esc(s.calc)}${SRC[s.tag] ? ` <span class="s-src">(${SRC[s.tag]})</span>` : ''}</p>
${s.why ? `<p class="s-why">${esc(s.why)}</p>` : ''}
</li>`.trim()).join('\n');
}
