// 보기(view) → HTML 문자열. 빌드(Node)와 브라우저가 같은 함수를 쓴다.
import { comma } from './views.mjs';

/** 결과의 큰 숫자 — 정수는 1,234 처럼, 소수(단시간근로자 연차 9.63일 등)는 버리지 않고 둘째 자리까지 */
const num = (n) => (Number.isInteger(n) ? comma(n) : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function amountCell(r) {
  if (r.amount == null) return esc(r.text ?? '');
  return comma(r.amount);
}

/** 계산표 본문(제목·기입란·장부·결과). seal 은 요율을 확인한 날 'YY.MM.DD' — 페이지당 하나만, 인쇄에는 안 나온다.
 *  좁은 화면에서 표를 grid 로 접어도 표의 뜻이 남도록 role 을 명시한다(WebKit 이 display 를 바꾸면 표 의미를 버린다). */
export function slipHTML(v, { seal = '' } = {}) {
  const fields = v.fields.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('');
  const groups = v.groups.map((g) => {
    const rows = g.rows.map((r) => {
      const cls = r.kind === 'sum' ? ' class="sum"' : r.kind === 'minus' ? ' class="minus"' : '';
      return `<tr role="row"${cls}><th scope="row" role="rowheader">${esc(r.label)}</th><td class="basis" role="cell">${esc(r.basis)}</td><td class="n" role="cell">${amountCell(r)}</td></tr>`;
    }).join('');
    return `<tbody role="rowgroup"><tr class="grp" role="row"><th colspan="3" scope="colgroup" role="columnheader">${esc(g.name)}</th></tr>${rows}</tbody>`;
  }).join('');
  const sealHTML = seal ? `<span class="seal" aria-hidden="true" title="요율을 확인한 날"><b>요율</b><i>${esc(seal)}</i></span>` : '';
  const unit = v.net.unit || '원';
  return `
<div class="slip-title"><h2 id="r-title">${esc(v.title)}</h2><p>${esc(v.subtitle)}</p>${v.note ? `<p class="slip-note">${esc(v.note)}</p>` : ''}</div>
<dl class="slip-fields">${fields}</dl>
<table class="ledger" role="table"><caption class="vh">${esc(v.title)} — 항목, 산출 근거, ${esc(v.colHead || '금액(원)')}</caption>
<thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">항목</th><th scope="col" class="b" role="columnheader">산출 근거</th><th scope="col" class="n" role="columnheader">${esc(v.colHead || '금액(원)')}</th></tr></thead>
${groups}
</table>
<div class="net${v.net.warn ? ' warn' : ''}">
<p class="net-label"><strong>${esc(v.net.label)}</strong>${sealHTML}</p>
<p class="net-amt">${num(v.net.amount)}<small>${esc(unit)}</small></p>
<p class="net-sub">${esc(v.net.sub)}</p>
${v.net.check ? `<p class="net-check">${esc(v.net.check)}</p>` : ''}
</div>`.trim();
}

/** 결과 맨 위의 한 줄 답(좁은 화면에서 계산하기 바로 아래 보이도록) */
export function answerHTML(v) {
  const unit = v.net.unit || '원';
  return `<span class="ans-label">${esc(v.net.label)}</span> <b class="ans-amt">${num(v.net.amount)}<small>${esc(unit)}</small></b> <span class="ans-sub">${esc(v.net.sub)}</span>`;
}

export function notesHTML(v) {
  if (!v.notes?.length) return '';
  return v.notes.map((n) => `<p class="rate-note">${esc(n)}</p>`).join('');
}

export function stepsHTML(v) {
  return v.steps.map((s) => `
<li${s.total ? ' class="total"' : ''}>
<p class="s-head"><span class="s-name">${esc(s.name)}</span><span class="s-dots" aria-hidden="true"></span><span class="s-amt">${esc(s.amount)}</span></p>
<p class="s-calc"><span class="tag" title="${s.tag === '표' ? '표에서 읽음' : s.tag === '법' ? '법령이 정한 값' : '계산식'}">${esc(s.tag)}</span><span>${esc(s.calc)}</span></p>
${s.why ? `<p class="s-why">${esc(s.why)}</p>` : ''}
</li>`.trim()).join('\n');
}
