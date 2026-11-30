// 계산기 화면 — 입력칸을 읽어 엔진을 돌리고, 빌드 때와 같은 함수로 결과를 다시 그린다.
// 입력값은 이 페이지 밖으로 보내지 않는다(분석 이벤트에도 금액은 넣지 않는다).
import { RATES } from './rates.js';
import { buildView, manwon, comma, ymChoices } from './views.mjs';
import { slipHTML, answerHTML, notesHTML, stepsHTML } from './render.mjs';
import * as E from './engine.mjs';

const { InputError } = E;

// 공유 주소(# 뒤)·홈 빠른 계산(?annual=)의 입력값은 <head> 의 짧은 스크립트가 다른 스크립트보다 먼저
// 꺼내 두고 주소창에서 지웠다(default.html). 여기서는 그 값을 읽기만 한다.
const incoming = new URLSearchParams(typeof window.__walIn === 'string' ? window.__walIn : '');

const root = document.querySelector('[data-calc]');
if (root) init(root);

function init(root) {
  const key = root.dataset.calc;
  const form = root.querySelector('#calc-form');
  const slot = (name) => document.querySelector(`[data-slot="${name}"]`);
  const sealEl = root.querySelector('.seal i');
  const seal = sealEl ? sealEl.textContent : '';
  const builtOn = root.dataset.asof || '';
  const today = E.todayKST();

  // 소득세 간이세액표는 실수령액 계산기에서만 받는다. 받기 전에 누르면 잠깐 기다렸다가 계산한다.
  let tables = {};
  const ready = key === 'salary'
    ? import('./withholding.js').then((m) => { tables = m.TABLES; }).catch((e) => { console.error(e); throw e; })
    : Promise.resolve();

  // 계산하기는 가장 먼저 붙인다 — 세액표를 받는 동안 눌러도 페이지가 다시 열리지 않게.
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await ready; } catch { slot('error').textContent = '계산에 필요한 자료를 받지 못했어요. 잠시 후 다시 눌러 주세요.'; return; }
    const v = run({ scroll: true });
    if (v && typeof window.gtag === 'function') window.gtag('event', 'calculate', { calculator: key }); // 금액은 보내지 않는다
  });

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
      live.textContent = t;   // 뒤의 ' · ' 는 CSS 가 붙인다(비어 있으면 안 붙는다)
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

  // ── 빌드한 날과 오늘이 다르면: 날짜 기본값·기준 달·적용 연도를 오늘에 맞춘다 ──
  function syncToToday() {
    if (!builtOn || builtOn === today) return;
    form.querySelectorAll('input[type="date"]').forEach((el) => { if (el.value === builtOn) el.value = today; });
    const builtYear = +builtOn.slice(0, 4), year = +today.slice(0, 4);
    // 기준 달(실수령액·4대보험)
    const ymSeg = form.querySelector('[aria-labelledby="l-ym"]');
    const ymHidden = form.querySelector('input[type="hidden"][name="ym"]');
    const choices = ymChoices(today);
    if (ymSeg) {
      ymSeg.innerHTML = choices.map((c, i) => `<label><input type="radio" name="ym" value="${c.value}"${i === 0 ? ' checked' : ''}><span>${c.label}</span></label>`).join('');
    } else if (ymHidden) ymHidden.value = choices[0].value;
    if (year === builtYear) return;
    // 최저임금 적용 연도
    if (key === 'minimum') {
      const seg = form.querySelector('[aria-labelledby="l-year"]');
      if (seg) seg.innerHTML = [year, year + 1].map((y, i) => {
        const m = E.minimumWage(RATES, y);
        return `<label><input type="radio" name="year" value="${y}"${i === 0 ? ' checked' : ''}><span>${y}년 <small class="tnum">${comma(m.hourly)}원${m.assumed ? '(미정)' : ''}</small></span></label>`;
      }).join('');
    }
    // 주휴수당 기본 시급은 그해 최저임금
    if (key === 'weekly' && form.elements.hourly && digits(form.elements.hourly.value) === String(E.minimumWage(RATES, builtYear).hourly)) {
      form.elements.hourly.value = String(E.minimumWage(RATES, year).hourly);
      formatMoneyInput(form.elements.hourly);
    }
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
        monthlyWage: moneyVal('monthlyWage'), bonusAnnual: moneyVal('bonusAnnual') ?? 0, leavePayAnnual: moneyVal('leavePayAnnual') ?? 0 };
      case 'leave': {
        const wage = moneyVal('wage');
        return { startDate: form.elements.startDate.value, asOfDate: form.elements.asOfDate.value, used: numVal('used'),
          wageType: wage == null ? 'none' : radio('wageType'), wage: wage ?? 0, dailyHours: numVal('dailyHours'),
          daysPerWeek: form.elements.daysPerWeek ? numVal('daysPerWeek') : 5 };
      }
      case 'unemployment': return { leaveDate: form.elements.leaveDate.value, age: numVal('age'), disabled: form.elements.disabled.checked,
        insuredYears: Number(form.elements.insuredYears.value), monthlyWage: moneyVal('monthlyWage'), dailyHours: numVal('dailyHours') };
    }
  }

  // 받을 수 있는 입력 이름 — 이 기입란에 실제로 있는 칸만(그 밖의 이름은 버린다)
  const allowed = new Set([...form.elements].map((el) => el.name).filter(Boolean));
  if (key === 'salary') { allowed.add('annual'); allowed.add('monthly'); }

  // 공유 링크·홈 빠른 계산으로 들어온 값을 채운다
  function prefill() {
    let touched = false;
    for (const [k, raw] of incoming) {
      if (!allowed.has(k)) continue;
      const val = String(raw).slice(0, 40);
      try {
        if (key === 'salary' && (k === 'annual' || k === 'monthly')) {
          const r = form.querySelector(`input[name="basis"][value="${k === 'annual' ? 'year' : 'month'}"]`);
          if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
          form.elements.amount.value = val; formatMoneyInput(form.elements.amount); touched = true; continue;
        }
        const el = form.elements[k];
        if (!el) continue;
        if (el instanceof RadioNodeList) {
          const r = [...el].find((x) => x.value === val);
          if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); touched = true; }
          continue;
        }
        if (el.type === 'checkbox') { el.checked = val === '1'; touched = true; continue; }
        if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === val)) continue;
        el.value = val; if (el.hasAttribute('data-money')) formatMoneyInput(el); touched = true;
      } catch (e) { console.warn('입력값을 채우지 못했어요', k, e); }
    }
    return touched;
  }

  // ── 오류 표시 ──
  const fieldMap = key === 'leave' ? { hourly: 'wage', monthlyOrdinary: 'wage' } : {};
  const labelOf = (el) => {
    const id = el.id || el[0]?.id;
    const lab = (id && form.querySelector(`label[for="${id}"]`)) || el.closest?.('.frow')?.querySelector('.flabel');
    if (!lab) return '';
    const c = lab.cloneNode(true); c.querySelectorAll('small').forEach((s) => s.remove());
    return c.textContent.trim();
  };
  function clearErrors() {
    slot('error').textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    form.querySelectorAll('.field-err').forEach((p) => {
      const input = form.querySelector(`[aria-describedby~="${p.id}"]`);
      if (input) input.setAttribute('aria-describedby', input.getAttribute('aria-describedby').split(' ').filter((x) => x !== p.id).join(' '));
      p.remove();
    });
    root.querySelector('.slip-area')?.classList.remove('is-stale');
    slot('answer')?.classList.remove('warn');
  }
  function showError(e) {
    const name = fieldMap[e.field] || e.field;
    const el = name && form.elements[name];
    const input = el instanceof RadioNodeList ? el[0] : el;
    let msg = e.message;
    if (e.empty && input) { const l = labelOf(input); if (l) msg = `‘${l}’ 칸이 비어 있거나 숫자가 아니에요.`; }
    slot('error').textContent = msg;
    // 지난 결과는 남겨 두되, 지금 입력과 다르다는 것을 보여 준다
    root.querySelector('.slip-area')?.classList.add('is-stale');
    const ans = slot('answer');
    if (ans) { ans.classList.add('warn'); ans.textContent = '입력값을 확인해 주세요. 아래는 지난 계산 결과예요.'; }
    if (input && input.setAttribute) {
      input.setAttribute('aria-invalid', 'true');
      const cell = input.closest('.fcell');
      if (cell) {
        const p = document.createElement('p');
        p.className = 'field-err'; p.id = `err-${name}`; p.textContent = msg;
        const box = input.closest('.money, .field, .stepper, .seg') || input;
        box.after(p);
        input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
      }
      input.focus();
    }
  }

  // 같은 값으로 다시 열 수 있는 주소(# 뒤에 입력값). 마지막으로 계산에 성공한 입력값으로 만든다.
  function snapshot() {
    const q = new URLSearchParams();
    for (const el of form.elements) {
      if (!el.name || el.type === 'submit' || el.type === 'button' || el.type === 'hidden') continue;
      if (el.type === 'radio' && !el.checked) continue;
      if (el.type === 'checkbox') { if (el.checked) q.set(el.name, '1'); continue; }
      if (el.value === '') continue;
      q.set(el.name, el.hasAttribute('data-money') ? digits(el.value) : el.value);
    }
    return q.toString();
  }

  let lastView = null, lastInputs = '';
  function run({ announce = true, scroll = false } = {}) {
    clearErrors();
    let v;
    try {
      const inp = readInput();
      for (const [k, val] of Object.entries(inp)) {
        if (typeof val === 'number' && Number.isNaN(val)) { const err = new InputError('비어 있거나 숫자가 아닌 칸이 있어요.', k); err.empty = true; throw err; }
      }
      v = buildView(key, inp, RATES, tables);
    } catch (e) {
      if (e instanceof InputError) { showError(e); return; }
      throw e;
    }
    lastView = v; lastInputs = snapshot();
    slot('slip').innerHTML = slipHTML(v, { seal });
    slot('answer').innerHTML = answerHTML(v);
    slot('notes').innerHTML = notesHTML(v);
    slot('steps').innerHTML = stepsHTML(v);
    slot('caption').textContent = v.caption;
    slot('after').textContent = v.after;
    if (announce) slot('summary').textContent = v.summary;
    if (scroll) {
      const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      const ans = slot('answer');
      if (getComputedStyle(ans).display !== 'none') ans.scrollIntoView({ behavior: smooth, block: 'start' });
      else {
        // 넓은 화면: 결과 합계가 이미 보이면 움직이지 않는다
        const net = root.querySelector('.slip .net');
        const r = net?.getBoundingClientRect();
        if (r && (r.top < 0 || r.bottom > innerHeight)) net.scrollIntoView({ behavior: smooth, block: 'nearest' });
      }
    }
    return v;
  }

  root.querySelector('[data-act="copy"]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const v = lastView;
    if (!v) return;
    const text = v.copy + `\n${location.origin + location.pathname}#${lastInputs}`;
    try { await navigator.clipboard.writeText(text); btn.textContent = '복사했어요'; }
    catch { btn.textContent = '복사하지 못했어요'; }
    setTimeout(() => { btn.textContent = '결과 복사'; }, 2000);
  });
  root.querySelector('[data-act="print"]')?.addEventListener('click', () => window.print());

  // 처음: 오늘에 맞추고, 주소로 들어온 값이 있으면 채운 뒤, 같은 함수로 다시 그린다.
  syncToToday();
  const fromURL = prefill();
  ready.then(() => {
    run({ announce: false, scroll: false });
    if (fromURL) root.querySelector('.slip-area').scrollIntoView({ block: 'start' });
  }).catch(() => {});
}
