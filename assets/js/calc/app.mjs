// 계산기 화면 — 입력칸을 읽어 엔진을 돌리고, 빌드 때와 같은 함수로 결과를 다시 그린다.
// 입력값은 이 페이지 밖으로 보내지 않는다(분석 이벤트에도 금액은 넣지 않는다).
import { RATES } from './rates.js';
import { buildView, comma, won, ymChoices } from './views.mjs';
import { slipHTML, stepsHTML } from './render.mjs';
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
  // 비워도 되는 숫자 칸(실업급여 '하한액 계산용 1일 소정근로시간'): 비우면 null, 숫자가 아니면 NaN(아래 일반 검사가 그 칸에서 알린다)
  const optNum = (name) => {
    const el = form.elements[name];
    if (!el) return null;
    const v = String(el.value).replace(',', '.').trim();
    return v === '' ? null : Number(v);
  };
  const numVal = (name) => {
    const el = form.elements[name];
    if (!el) return undefined;
    const v = String(el.value).replace(',', '.').trim();
    return v === '' ? NaN : Number(v);
  };
  const radio = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value;
  // 퇴직금 포함 연봉 — 월급으로 넣을 때는 칸이 숨고 계산에도 쓰지 않는다
  function sevOn() { return radio('basis') !== 'month' && Boolean(form.elements.severanceIncluded?.checked); }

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
      // 연봉 칸 아래에 월 급여를 보인다('월 3,333,333원'). 넣은 금액을 '4,000만 원' 처럼 다시 읽어 주던 것은 뺐다 —
      // 화면의 금액은 모두 세 자리 쉼표 + 원이고, 입력칸이 이미 쉼표로 바뀐다(40,000,000 원).
      // 금액 덩어리는 한 줄에 — 320px 에서 '월' 과 금액이 갈라지지 않게
      live.textContent = '';
      if (key === 'salary' && el.name === 'amount' && d && radio('basis') === 'year') {
        const s = document.createElement('span'); s.className = 'nw'; s.textContent = `월 ${won(Math.floor(Number(d) / (sevOn() ? 13 : 12)))}`; live.append(s);
      }
    }
  }
  form.querySelectorAll('[data-money]').forEach((el) => {
    el.addEventListener('input', () => formatMoneyInput(el));
  });
  form.querySelectorAll('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = form.querySelector('#' + btn.dataset.for);
      const min = Number(input.dataset.min ?? 0), max = Number(input.dataset.max ?? 99);
      // 소수를 받는 칸(inputmode="decimal", 쓴 연차의 반차)은 0.5 단위를 지키고, 나머지(가족·자녀·주 근무일)는 정수.
      // 전에는 숫자만 남겨 읽어서 '1.5' 가 15 가 되고 + 를 누르면 16 이 됐다.
      const isDec = input.getAttribute('inputmode') === 'decimal';   // IDL inputMode 가 없는 브라우저도 있어 속성으로 읽는다
      let cur = parseFloat(String(input.value).replace(',', '.')) || 0;
      if (!isDec) cur = Math.round(cur);
      const next = Math.min(max, Math.max(min, cur + Number(btn.dataset.step)));
      input.value = String(isDec ? Math.round(next * 2) / 2 : next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  // 연봉/월급/실수령액을 바꾸면 라벨·안내·입력칸 아래 월 급여 표시를 바꾸고, 퇴직금 포함 칸은 연봉일 때만 보인다.
  // 방금 계산한 값에서 칸을 바꾸면 금액도 그 결과로 옮긴다: 연봉 4,000만 원 → 실수령액 칸에 그 실수령액,
  // 실수령액 → 연봉(월급) 칸에 찾은 연봉(월 급여). 그래서 바꾼 뒤 계산하기를 누르면 같은 짝이 돌아온다.
  // 금액을 고친 뒤라면 옮기지 않는다(넣은 숫자를 지우지 않게). 연봉 ↔ 월급은 전처럼 숫자를 그대로 둔다.
  const BASIS_TEXT = {
    year: { label: '연봉', small: '세전', hint: '' },
    month: { label: '월급', small: '세전', hint: '' },
    net: { label: '원하는 실수령액', small: '세후, 한 달', hint: '이만큼 받으려면 연봉이 얼마여야 하는지 10,000원 단위로 찾아요' },
  };
  function applyBasis() {
    const b = radio('basis'), t = BASIS_TEXT[b] || BASIS_TEXT.year;
    const set = (sel, text) => { const el = form.querySelector(sel); if (el) el.textContent = text; };
    set('[data-label-for="basis"]', t.label);
    set('[data-small-for="basis"]', t.small);
    set('[data-hint-for="basis"]', t.hint);
    const box = form.querySelector('[data-sev]');
    if (box) box.hidden = b === 'month';
    formatMoneyInput(form.elements.amount);
  }
  function carryAmount() {
    const b = radio('basis'), el = form.elements.amount;
    if (!lastView || !lastInp || lastInp.basis === b || moneyVal('amount') !== lastInp.amount) return;
    let carry = null;
    if (b === 'net') carry = lastView.net.amount;                        // 연봉·월급 → 그 실수령액
    else if (lastInp.basis === 'net') carry = b === 'year' ? lastView.found.annual : lastView.found.gross;
    if (carry != null) el.value = comma(carry);
  }
  if (key === 'salary') {
    form.querySelectorAll('input[name="basis"]').forEach((r) => r.addEventListener('change', () => { carryAmount(); applyBasis(); }));
    form.elements.severanceIncluded?.addEventListener('change', () => formatMoneyInput(form.elements.amount));
  }

  // 체크 상자가 가리는 칸: data-hides="이름" 인 체크 상자를 풀면 data-hidden-by="이름" 인 칸이 열린다
  // (실업급여 '월 임금이 모두 매달 고정으로 받는 돈이에요' → 월 통상임금)
  // 낭독기에도 칸이 열리고 닫힌 것을 알린다(체크 상자의 aria-controls → 그 칸, aria-expanded = 열렸는지)
  function syncHidden() {
    form.querySelectorAll('input[type="checkbox"][data-hides]').forEach((cb) => {
      form.querySelectorAll(`[data-hidden-by="${cb.dataset.hides}"]`).forEach((el) => { el.hidden = cb.checked; });
      if (cb.hasAttribute('aria-controls')) cb.setAttribute('aria-expanded', String(!cb.checked));
    });
  }
  form.querySelectorAll('input[type="checkbox"][data-hides]').forEach((cb) => cb.addEventListener('change', syncHidden));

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
        return `<label><input type="radio" name="year" value="${y}"${i === 0 ? ' checked' : ''}><span>${y}년 <small class="tnum">${won(m.hourly)}${m.assumed ? '(미정)' : ''}</small></span></label>`;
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
      case 'salary': return { basis: radio('basis'), amount: moneyVal('amount'), severanceIncluded: sevOn(), nonTaxable: moneyVal('nonTaxable') ?? 0,
        family: numVal('family'), children: numVal('children'), ratio: Number(radio('ratio')), ym: radio('ym') || form.elements.ym?.value };
      case 'insurance': return { pay: moneyVal('pay'), companySize: form.elements.companySize.value, ym: radio('ym') || form.elements.ym?.value };
      case 'weekly': return { hourly: moneyVal('hourly'), weeklyHours: numVal('weeklyHours') };
      case 'minimum': return { year: Number(radio('year')), weeklyHours: numVal('weeklyHours'), monthlyPay: moneyVal('monthlyPay') };
      case 'severance': {
        // 실업급여와 같은 체크 상자 — 체크(기본)면 월 통상임금 = 월 임금. 비운 월 임금·통상임금 칸은 null 로 넘겨 views 가 까닭을 말한다
        const allFixed = form.elements.allFixed ? form.elements.allFixed.checked : true;
        return { startDate: form.elements.startDate.value, lastWorkDate: form.elements.lastWorkDate.value,
          monthlyWage: moneyVal('monthlyWage'), allFixed, ordinaryMonthly: allFixed ? null : moneyVal('ordinaryMonthly'),
          wages3m: moneyVal('wages3m') ?? null, bonusAnnual: moneyVal('bonusAnnual') ?? 0, leavePayAnnual: moneyVal('leavePayAnnual') ?? 0,
          dailyHours: form.elements.dailyHours ? numVal('dailyHours') : 8, daysPerWeek: form.elements.daysPerWeek ? numVal('daysPerWeek') : 5,
          under5: form.elements.under5 ? form.elements.under5.checked : false };
      }
      case 'leave': {
        const wage = moneyVal('wage');
        return { startDate: form.elements.startDate.value, asOfDate: form.elements.asOfDate.value, used: numVal('used'),
          wageType: wage == null ? 'none' : radio('wageType'), wage: wage ?? 0, dailyHours: numVal('dailyHours'),
          daysPerWeek: form.elements.daysPerWeek ? numVal('daysPerWeek') : 5 };
      }
      case 'unemployment': {
        // 체크(기본)면 월 통상임금 = 월 임금이라 통상임금 칸은 읽지 않는다. 풀면 그 칸은 꼭 넣어야 한다 — 비우면 null 이고
        // views 가 그 칸에서 까닭을 말한다(월 임금·통상임금 칸은 data-optional 이라 아래 일반 검사에 걸리지 않는다)
        const allFixed = form.elements.allFixed ? form.elements.allFixed.checked : true;
        return { leaveDate: form.elements.leaveDate.value, age: numVal('age'), disabled: form.elements.disabled.checked,
          insuredYears: Number(form.elements.insuredYears.value), monthlyWage: moneyVal('monthlyWage'),
          allFixed, ordinaryMonthly: allFixed ? null : moneyVal('ordinaryMonthly'), wages3m: moneyVal('wages3m') ?? null, dailyHours: numVal('dailyHours'),
          daysPerWeek: form.elements.daysPerWeek ? numVal('daysPerWeek') : 5,
          floorHours: optNum('floorHours'), under5: form.elements.under5 ? form.elements.under5.checked : false };
      }
    }
  }

  // 받을 수 있는 입력 이름 — 이 기입란에 실제로 있는 칸만(그 밖의 이름은 버린다)
  const allowed = new Set([...form.elements].map((el) => el.name).filter(Boolean));
  if (key === 'salary') { allowed.add('annual'); allowed.add('monthly'); }
  // 같은 계산기 페이지에서 공유 주소를 주소창에 붙여 넣으면 # 뒤만 바뀌어 페이지가 다시 열리지 않는다 — 입력값이 든 주소면
  // 다시 연다(<head> 의 스크립트가 값을 꺼내 채우고 주소창에서 지운다). 목차 같은 다른 # 이동은 그대로 둔다.
  // 입력값이 든 주소인지는 <head> 스크립트와 같은 규칙으로 본다: # 뒤에 '=' 가 있고 칸 이름이 하나라도 있을 때.
  // '=' 를 보지 않으면 /salary/ 의 본문 링크 '#ratio'·'#family'(제목 id 가 칸 이름과 같다)도 다시 열어 넣은 값이 사라졌다
  window.addEventListener('hashchange', () => {
    if (!location.hash.includes('=')) return;
    const h = new URLSearchParams(location.hash.slice(1));
    if ([...h.keys()].some((k) => allowed.has(k))) location.reload();
  });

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
        // 라디오는 고르기만 하고 value 는 절대 바꾸지 않는다. 그룹에 라디오가 하나뿐이면 form.elements[k] 가
        // RadioNodeList 가 아니라 input 하나라서, 전에는 1월에 연 ym=지난해 12월 링크가 그 라디오의 value 를 덮어써
        // '2027년 1월' 이라고 적힌 채 12월 요율로 계산했다. 화면의 선택지에 없는 값은 무시하고 오늘 기준 달로 계산한다.
        if (el instanceof RadioNodeList || el.type === 'radio') {
          const r = (el instanceof RadioNodeList ? [...el] : [el]).find((x) => x.value === val);
          if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); touched = true; }
          continue;
        }
        if (el.type === 'hidden') continue;   // 숨은 기준 달(1~9월 빌드)은 오늘에 맞춘 값을 그대로 둔다 — 사용자가 고칠 수 없는 칸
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
  }
  // focus:false — 브라우저가 되살린 값으로 다시 계산할 때(syncRestored). 읽던 자리에서 오류 칸으로 튀지 않게 포커스는 옮기지 않는다
  function showError(e, { focus = true } = {}) {
    const name = fieldMap[e.field] || e.field;
    const el = name && form.elements[name];
    const input = el instanceof RadioNodeList ? el[0] : el;
    let msg = e.message;
    if (e.empty && input) { const l = labelOf(input); if (l) msg = `‘${l}’ 칸이 비어 있거나 숫자가 아니에요.`; }
    slot('error').textContent = msg;
    // 지난 결과는 남겨 두되, 지금 입력과 다르다는 것을 보여 준다
    root.querySelector('.slip-area')?.classList.add('is-stale');
    if (input && input.setAttribute) {
      input.closest('details')?.setAttribute('open', '');   // 접어 둔 부가 조건 칸이면 펼쳐서 보여 준다
      input.setAttribute('aria-invalid', 'true');
      const cell = input.closest('.fcell');
      if (cell) {
        const p = document.createElement('p');
        // 긴 안내(3개월 총액 불일치 등)는 칸 아래에 짧은 문장(e.short)만, 전체 문장은 계산하기 버튼 위 오류 자리에 둔다
        p.className = 'field-err'; p.id = `err-${name}`; p.textContent = e.short || msg;
        const box = input.closest('.money, .field, .stepper, .seg') || input;
        box.after(p);
        input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
      }
      if (focus) input.focus();
    }
  }

  // 같은 값으로 다시 열 수 있는 주소(# 뒤에 입력값). 마지막으로 계산에 성공한 입력값으로 만든다.
  function snapshot() {
    const q = new URLSearchParams();
    for (const el of form.elements) {
      if (!el.name || el.type === 'submit' || el.type === 'button' || el.type === 'hidden') continue;
      if (el.type === 'radio' && !el.checked) continue;
      // 기본으로 체크된 상자를 풀었으면 '0' 을 남긴다 — 빠지면 받은 사람에게 기본(체크)이 돌아와 결과가 달라진다
      if (el.type === 'checkbox') { if (el.checked) q.set(el.name, '1'); else if (el.defaultChecked) q.set(el.name, '0'); continue; }
      // 비운 선택 칸(비과세·통상임금)은 빈 값으로 남긴다 — 빠지면 받은 사람에게 빌드 기본값이 돌아와 결과가 달라진다
      if (el.value === '') { if (el.hasAttribute('data-optional')) q.set(el.name, ''); continue; }
      q.set(el.name, el.hasAttribute('data-money') ? digits(el.value) : el.value);
    }
    return q.toString();
  }

  // 연봉 실수령액표의 '내 줄' 형광펜 — 방금 계산한 연봉(월급으로 넣었으면 월급)과 같은 줄로 옮긴다.
  // 표에 없는 금액이면 칠한 줄도, '형광펜 칠한 줄이…' 안내도 지운다(안내가 다른 줄을 가리키지 않게).
  const payTable = key === 'salary' ? document.getElementById('pay-table') : null;
  // 표의 가정(식대 비과세·가족 1명·자녀 0명·100%·이 달 요율)과 같은 계산일 때만 칠한다 — 연봉만 같고 가족 수가 다르면 실수령액이 달라서 '위에서 계산한 연봉' 이 거짓말이 된다.
  function markMine(inp, v) {
    if (!payTable) return;
    // 실수령액으로 찾았으면 찾은 연봉과 그 실수령액으로 줄을 찾는다
    const attr = inp.basis === 'month' ? 'monthly' : 'annual';
    const amount = inp.basis === 'net' ? v.found.annual : inp.amount;
    const net = inp.basis === 'net' ? v.found.net : v.net.amount;
    const row = [...payTable.tBodies[0].rows].find((tr) => Number(tr.dataset[attr]) === amount && Number(tr.dataset.net) === net);
    payTable.querySelectorAll('tr.is-mine').forEach((tr) => tr.classList.remove('is-mine'));
    const note = payTable.querySelector('.mine-note');
    if (row) { row.classList.add('is-mine'); if (note) row.cells[row.cells.length - 1].append(note); }
    if (note) note.hidden = !row;
    const cue = document.querySelector('.mine-cue');
    if (cue) cue.hidden = !row;
  }

  let lastView = null, lastInputs = '', lastInp = null;
  function run({ announce = true, scroll = false, focus = true } = {}) {
    clearErrors();
    let v, inp;
    try {
      inp = readInput();
      for (const [k, val] of Object.entries(inp)) {
        if (typeof val === 'number' && Number.isNaN(val)) { const err = new InputError('비어 있거나 숫자가 아닌 칸이 있어요.', k); err.empty = true; throw err; }
      }
      v = buildView(key, inp, RATES, tables);
    } catch (e) {
      if (e instanceof InputError) { showError(e, { focus }); return; }
      throw e;
    }
    lastView = v; lastInputs = snapshot(); lastInp = inp;
    slot('slip').innerHTML = slipHTML(v);   // 알림(data-slot="notes")도 결과지 안, 답 바로 아래에 같이 그린다
    slot('steps').innerHTML = stepsHTML(v);
    slot('caption').textContent = v.caption;
    slot('after').textContent = v.after;
    markMine(inp, v);
    if (announce) slot('summary').textContent = v.summary;
    if (scroll) revealResult(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
    return v;
  }

  // 답이 보이게 옮긴다 — 좁은 화면(입력칸 아래에 결과 카드)은 카드 머리(빼꼼 왈라비 포함)를 화면 맨 위로,
  // 넓은 화면(입력칸 옆에 카드)은 카드의 답이 화면 밖일 때만. 계산하기를 누를 때와 공유 주소·홈 빠른 계산으로 들어올 때 같은 규칙.
  // 예전에는 좁은 화면에 답만 따로 그린 상자(답 상자)가 있었다 — 카드와 같은 답이 두 번 보여 카드 한 장으로 합쳤다(2026-12-11).
  function revealResult(behavior) {
    const net = root.querySelector('.slip .net');
    if (!net) return;
    if (matchMedia('(max-width: 920px)').matches) { root.querySelector('.slip-area').scrollIntoView({ behavior, block: 'start' }); return; }
    const r = net.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) net.scrollIntoView({ behavior, block: 'nearest' });
  }

  // 값을 바꾸고 계산하기를 아직 누르지 않았으면, 결과 카드가 지난 결과라고 표시한다(카드 맨 위 .stale-msg, 나머지는 흐리게).
  // 휴대폰에서는 입력칸과 결과가 한 화면에 없어서, 전 결과를 내 답으로 읽기 쉽다. 처음 값으로 되돌리면 표시를 지운다.
  function markDirty() {
    if (!lastView) return;
    if (snapshot() !== lastInputs) root.querySelector('.slip-area')?.classList.add('is-stale');
    else clearErrors();   // 지난 오류 문구가 되살아난 답과 엇갈리지 않게
  }
  form.addEventListener('input', markDirty);   // 스테퍼도 'input' 을 보낸다
  form.addEventListener('change', markDirty);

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

  // 부가 조건(비과세·가족 수, 근무 시간, 상여금 등)은 어느 폭이든 접어 둔다 — 대부분 기본값 그대로라, 계산하기와 답이
  // 가까이 오게(2026-12-11 '단순한 구성으로'. 예전에는 넓은 화면에서 펼쳤다). 접힌 줄에 기본값을 적어 두고,
  // 공유 주소로 그 칸의 값이 들어오거나 그 칸에 오류가 나면 펼친다(아래와 showError).

  // 처음: 오늘에 맞추고, 주소로 들어온 값이 있으면 채운 뒤, 같은 함수로 다시 그린다.
  syncToToday();
  const fromURL = prefill();
  if (key === 'salary') applyBasis();   // 공유 주소·브라우저가 되살린 선택(실수령액 등)에 라벨을 맞춘다
  syncHidden();   // 공유 주소로 들어온 체크 상자(allFixed=0)·브라우저가 되살린 체크에 맞춰 칸을 연다
  // 공유 주소로 들어온 칸은 접어 둔 곳에 있어도 펼친다. 3개월 임금 총액(.opt)은 비어 들어오면 그대로 접어 둔다(비운 게 기본값)
  for (const d of form.querySelectorAll('details')) {
    if ([...incoming].some(([k, v]) => (v !== '' || !d.classList.contains('opt')) && d.querySelector(`[name="${CSS.escape(k)}"]`))) d.open = true;
  }
  // 다시 불러오기·뒤로 가기로 돌아오면 브라우저가 지난 입력값을 되살린다 — 위의 첫 계산보다 늦게 되살리기도 한다.
  // 접어 둔 부가 조건(details.more)에 기본값과 다른 값이 있으면 펼쳐 보이고, 카드가 그 값으로 계산한 것이 아니면 다시 계산한다
  // (2026-12-11: 부가 조건을 넓은 화면에서도 접으면서, 되살린 '가족 3명' 이 접힌 칸에 숨은 채 카드는 '가족 1명' 이었다).
  // 기준 달·연도처럼 syncToToday 가 오늘에 맞추는 칸은 details.more 밖이라 여기서 펼칠 일이 없다.
  const isDefault = (el) => {
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked === el.defaultChecked;
    if (el.tagName === 'SELECT') { const d = [...el.options].findIndex((o) => o.defaultSelected); return el.selectedIndex === (d < 0 ? 0 : d); }
    if (el.hasAttribute('data-money')) return digits(el.value) === digits(el.defaultValue);
    return el.value === el.defaultValue;
  };
  // 사용자가 이미 값을 고치기 시작했으면 손대지 않는다(늦게 오는 pageshow 사이에 입력할 수 있다 — 그 값은 계산하기를 눌러야 계산)
  let userTouched = false;
  const touch = () => { userTouched = true; };
  form.addEventListener('input', touch);
  form.addEventListener('change', touch);
  function syncRestored() {
    if (userTouched) return;
    for (const d of form.querySelectorAll('details.more')) {
      if ([...d.querySelectorAll('input:not([type="hidden"]), select')].some((el) => !isDefault(el))) d.open = true;
    }
    if (!lastView || snapshot() === lastInputs) return;
    if (key === 'salary') applyBasis();
    syncHidden();
    run({ announce: false, scroll: false, focus: false });
  }
  ready.then(() => {
    // 공유 주소로 들어온 값이 없으면, 첫 계산 전에 브라우저가 되살린 선택(지급 기준·체크 상자)에 라벨과 칸을 다시 맞춘다 —
    // 실수령액 계산기는 간이세액표를 기다리느라 첫 계산이 브라우저의 되살리기보다 늦다(위의 applyBasis·syncHidden 은 그 전이다).
    // 빌드 기본값은 늘 올바르니, 공유 주소 없이 첫 계산이 오류면 되살린 값 때문이다 — 그때는 포커스를 옮기지 않는다(읽던 자리 그대로)
    if (!fromURL) { if (key === 'salary') applyBasis(); syncHidden(); }
    const v = run({ announce: false, scroll: false, focus: fromURL });
    // 들어온 값에 오류가 있으면 showError 가 그 칸으로 옮겼다 — 결과 카드로 다시 옮기지 않는다
    if (fromURL && v) revealResult('auto');
    if (!fromURL) syncRestored();
  }).catch(() => {});
  // bfcache 로 돌아온 쪽(persisted)은 화면과 스크립트 상태가 그대로라 건드리지 않는다(지난 결과 표시도 그대로)
  window.addEventListener('pageshow', (e) => { if (!e.persisted && !fromURL) ready.then(syncRestored).catch(() => {}); });
}
