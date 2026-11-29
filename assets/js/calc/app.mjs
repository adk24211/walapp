// 계산기 화면 — 입력칸을 읽어 엔진을 돌리고, 빌드 때와 같은 함수로 결과를 다시 그린다.
// 입력값은 이 페이지 밖으로 보내지 않는다(분석 이벤트에도 금액은 넣지 않는다).
import { RATES } from './rates.js';
import { buildView, manwon, comma } from './views.mjs';
import { slipHTML, answerHTML, notesHTML, stepsHTML } from './render.mjs';
import { InputError } from './engine.mjs';

// 공유 주소의 # 뒤 입력값은 읽자마자 주소창에서 지운다 — 광고·분석 스크립트가 주소를 읽어 가도
// 금액이 남아 있지 않게. (계산은 이 값으로 그대로 한다)
const incoming = new URLSearchParams(location.hash.slice(1) || location.search);
if (location.hash.length > 1 && /[=]/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);

const root = document.querySelector('[data-calc]');
if (root) init(root).catch((e) => console.error(e));

async function init(root) {
  const key = root.dataset.calc;
  const form = root.querySelector('#calc-form');
  const slot = (name) => document.querySelector(`[data-slot="${name}"]`);
  const sealEl = root.querySelector('.seal i');
  const seal = sealEl ? sealEl.textContent : '';
  let tables = {};
  if (key === 'salary') tables = (await import('./withholding.js')).TABLES;

  // ── 입력칸 다루기 ──
  const digits = (s) => String(s || '').replace(/[^\d]/g, '');
  const moneyVal = (name) => {
    const el = form.elements[name];
    if (!el) return undefined;
    const d = digits(el.value);
    if (d === '') return el.hasAttribute('data-optional') ? null : NaN;
    return Number(d);
  };
  const numVal = (name) => {
    const el = form.elements[name];
    if (!el) return undefined;
    const v = String(el.value).replace(',', '.').trim();
    return v === '' ? NaN : Number(v);
  };
  const radio = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value;

  function formatMoneyInput(el) {
    const d = digits(el.value);
    const caretFromEnd = el.value.length - (el.selectionEnd ?? el.value.length);
    el.value = d ? comma(Number(d)) : '';
    if (document.activeElement === el) {
      const pos = Math.max(0, el.value.length - caretFromEnd);
      el.setSelectionRange(pos, pos);
    }
    const live = form.querySelector(`[data-live="${el.name}"]`);
    if (live) {
      let t = d ? manwon(Number(d)) : '';
      if (key === 'salary' && el.name === 'amount' && d && radio('basis') === 'year') t += ` · 월 ${manwon(Math.floor(Number(d) / 12))}`;
      live.textContent = t;
    }
  }
  form.querySelectorAll('[data-money]').forEach((el) => {
    el.addEventListener('input', () => formatMoneyInput(el));
  });
  form.querySelectorAll('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = form.querySelector('#' + btn.dataset.for);
      const min = Number(input.dataset.min ?? 0), max = Number(input.dataset.max ?? 99);
      const next = Math.min(max, Math.max(min, (parseInt(digits(input.value), 10) || 0) + Number(btn.dataset.step)));
      input.value = String(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  // 연봉/월급을 바꾸면 라벨과 만원 표시도 바꾼다
  if (key === 'salary') {
    form.querySelectorAll('input[name="basis"]').forEach((r) => r.addEventListener('change', () => {
      const lab = form.querySelector('[data-label-for="basis"]');
      if (lab) lab.textContent = radio('basis') === 'year' ? '연봉' : '월급';
      formatMoneyInput(form.elements.amount);
    }));
  }

  // ── 입력값 → 엔진 입력 ──
  function readInput() {
    switch (key) {
      case 'salary': return { basis: radio('basis'), amount: moneyVal('amount'), nonTaxable: moneyVal('nonTaxable') ?? 0,
        family: numVal('family'), children: numVal('children'), ratio: Number(radio('ratio')), ym: radio('ym') || form.elements.ym?.value };
      case 'insurance': return { pay: moneyVal('pay'), companySize: form.elements.companySize.value, ym: radio('ym') || form.elements.ym?.value };
      case 'weekly': return { hourly: moneyVal('hourly'), weeklyHours: numVal('weeklyHours') };
      case 'minimum': return { year: Number(radio('year')), weeklyHours: numVal('weeklyHours'), monthlyPay: moneyVal('monthlyPay') };
      case 'severance': return { startDate: form.elements.startDate.value, lastWorkDate: form.elements.lastWorkDate.value,
        monthlyWage: moneyVal('monthlyWage'), bonusAnnual: moneyVal('bonusAnnual') || 0, leavePayAnnual: moneyVal('leavePayAnnual') || 0 };
      case 'leave': {
        const wage = moneyVal('wage');
        return { startDate: form.elements.startDate.value, asOfDate: form.elements.asOfDate.value, used: numVal('used'),
          wageType: wage == null ? 'none' : radio('wageType'), wage: wage ?? 0, dailyHours: numVal('dailyHours') };
      }
      case 'unemployment': return { leaveDate: form.elements.leaveDate.value, age: numVal('age'), disabled: form.elements.disabled.checked,
        insuredYears: Number(form.elements.insuredYears.value), monthlyWage: moneyVal('monthlyWage'), dailyHours: numVal('dailyHours') };
    }
  }

  // 공유 링크: ?annual=40000000 처럼 들어오면 채우고 바로 계산한다(홈의 빠른 계산도 이 길로 온다)
  function prefillFromURL() {
    // 금액은 주소의 # 뒤로만 받는다 — # 뒤는 서버·분석 도구·다른 사이트의 Referer 로 가지 않는다.
    // (?annual= 은 자바스크립트가 꺼진 홈 빠른 계산에서만 온다. 분석 도구에는 경로만 보낸다 — default.html)
    const q = incoming;
    if (![...q.keys()].length) return false;
    let touched = false;
    for (const [k, val] of q) {
      if (key === 'salary' && (k === 'annual' || k === 'monthly')) {
        const r = form.querySelector(`input[name="basis"][value="${k === 'annual' ? 'year' : 'month'}"]`);
        if (r) { r.checked = true; r.dispatchEvent(new Event('change')); }
        form.elements.amount.value = val; formatMoneyInput(form.elements.amount); touched = true; continue;
      }
      const el = form.elements[k];
      if (!el || el instanceof RadioNodeList && !el.length) continue;
      if (el instanceof RadioNodeList) { const r = [...el].find((x) => x.value === val); if (r) { r.checked = true; touched = true; } continue; }
      if (el.type === 'checkbox') { el.checked = val === '1'; touched = true; continue; }
      el.value = val; if (el.hasAttribute('data-money')) formatMoneyInput(el); touched = true;
    }
    return touched;
  }

  function clearErrors() {
    slot('error').textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  }
  function showError(e) {
    slot('error').textContent = e.message;
    const fieldMap = { amount: 'amount', pay: 'pay', nonTaxable: 'nonTaxable', family: 'family', children: 'children', hourly: 'hourly',
      weeklyHours: 'weeklyHours', monthlyPay: 'monthlyPay', startDate: 'startDate', lastWorkDate: 'lastWorkDate', asOfDate: 'asOfDate',
      monthlyWage: 'monthlyWage', used: 'used', leaveDate: 'leaveDate', age: 'age', dailyHours: 'dailyHours', wage: 'wage' };
    const el = e.field && form.elements[fieldMap[e.field] || e.field];
    if (el && el.setAttribute) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }

  let lastView = null;
  function run({ announce = true, scroll = false } = {}) {
    clearErrors();
    let v;
    try {
      const inp = readInput();
      for (const [k, val] of Object.entries(inp)) if (typeof val === 'number' && Number.isNaN(val)) throw new InputError('비어 있거나 숫자가 아닌 칸이 있어요.', k);
      v = buildView(key, inp, RATES, tables);
    } catch (e) {
      if (e instanceof InputError) { showError(e); return; }
      throw e;
    }
    lastView = v;
    slot('slip').innerHTML = slipHTML(v, { seal });
    slot('answer').innerHTML = answerHTML(v);
    slot('notes').innerHTML = notesHTML(v);
    slot('steps').innerHTML = stepsHTML(v);
    slot('caption').textContent = v.caption;
    slot('after').textContent = v.after;
    if (announce) slot('summary').textContent = v.summary;
    if (scroll) {
      const target = getComputedStyle(slot('answer')).display !== 'none' ? slot('answer') : root.querySelector('.slip-area');
      target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
    return v;
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = run({ scroll: true });
    if (v && typeof window.gtag === 'function') window.gtag('event', 'calculate', { calculator: key }); // 금액은 보내지 않는다
  });

  // 같은 값으로 다시 열 수 있는 주소(# 뒤에 입력값). 복사할 때만 만든다 — 주소창은 건드리지 않는다.
  function shareURL() {
    const q = new URLSearchParams();
    for (const el of form.elements) {
      if (!el.name || el.type === 'submit' || el.type === 'button' || el.type === 'hidden') continue;
      if (el.type === 'radio' && !el.checked) continue;
      if (el.type === 'checkbox') { if (el.checked) q.set(el.name, '1'); continue; }
      if (el.value === '') continue;
      q.set(el.name, el.hasAttribute('data-money') ? digits(el.value) : el.value);
    }
    return location.origin + location.pathname + '#' + q.toString();
  }

  root.querySelector('[data-act="copy"]')?.addEventListener('click', async (ev) => {
    const v = lastView || run({ announce: false });
    if (!v) return;
    const text = v.copy + `\n${shareURL()}`;
    try { await navigator.clipboard.writeText(text); ev.target.textContent = '복사했어요'; }
    catch { ev.target.textContent = '복사하지 못했어요'; }
    setTimeout(() => { ev.target.textContent = '결과 복사'; }, 2000);
  });
  root.querySelector('[data-act="print"]')?.addEventListener('click', () => window.print());

  // 처음: 주소에 값이 있으면 그 값으로, 없으면 미리 그린 결과를 같은 함수로 다시 그린다(오늘 날짜 반영).
  const fromURL = prefillFromURL();
  run({ announce: false, scroll: false });
  if (fromURL) root.querySelector('.slip-area').scrollIntoView({ block: 'start' });
}
