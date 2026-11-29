// 보기(view) → HTML 문자열. 빌드(Node)와 브라우저가 같은 함수를 쓴다.
import { comma } from './views.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function amountCell(r) {
  if (r.amount == null) return esc(r.text ?? '');
  return comma(r.amount);
}

/** 명세서 본문(제목·기입란·장부·실수령액). seal 은 검산 날짜 'YY.MM.DD' — 페이지당 하나만. */
export function slipHTML(v, { seal = '' } = {}) {
  const fields = v.fields.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('');
  const groups = v.groups.map((g) => {
    const rows = g.rows.map((r) => {
      const cls = r.kind === 'sum' ? ' class="sum"' : r.kind === 'minus' ? ' class="minus"' : '';
      return `<tr${cls}><th scope="row">${esc(r.label)}</th><td class="basis">${esc(r.basis)}</td><td class="n">${amountCell(r)}</td></tr>`;
    }).join('');
    return `<tbody><tr class="grp"><th colspan="3" scope="colgroup">${esc(g.name)}</th></tr>${rows}</tbody>`;
  }).join('');
  const sealHTML = seal ? `<span class="seal" aria-hidden="true"><b>검산</b><i>${esc(seal)}</i></span>` : '';
  const unit = v.net.unit || '원';
  return `
<div class="slip-title"><h2 id="r-title">${esc(v.title)}</h2><p>${esc(v.subtitle)}</p></div>
<dl class="slip-fields">${fields}</dl>
<table class="ledger"><caption class="vh">${esc(v.title)} — 항목, 산출 근거, 금액(원)</caption>
<thead><tr><th scope="col">항목</th><th scope="col" class="b">산출 근거</th><th scope="col" class="n">금액(원)</th></tr></thead>
${groups}
</table>
<div class="net${v.net.warn ? ' warn' : ''}">
<p class="net-label"><strong>${esc(v.net.label)}</strong>${sealHTML}</p>
<p class="net-amt">${comma(v.net.amount)}<small>${esc(unit)}</small></p>
<p class="net-sub">${esc(v.net.sub)}</p>
${v.net.check ? `<p class="net-check">${esc(v.net.check)}</p>` : ''}
</div>`.trim();
}

/** 결과 맨 위의 한 줄 답(모바일에서 계산하기 바로 아래 보이도록) */
export function answerHTML(v) {
  const unit = v.net.unit || '원';
  return `<span class="ans-label">${esc(v.net.label)}</span> <b class="ans-amt">${comma(v.net.amount)}<small>${esc(unit)}</small></b> <span class="ans-sub">${esc(v.net.sub)}</span>`;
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
