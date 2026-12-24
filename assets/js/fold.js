/* 접는 칸(details.fold) — 칸 안의 자리로 가는 링크가 늘 그 자리를 보여 주고, 다시 불러와도 읽던 자리가 그대로이게.
 *
 * 계산기 결과 아래의 줄 다섯은 어느 폭이든 처음엔 접혀 있다(_layouts/calculator.html, _plugins/fold_sections.rb).
 * 2026-12-24 부터 '자세한 설명' 안의 주제는 접지 않은 소제목이라 칸 안의 칸은 없지만, 아래는 칸이 겹쳐도 바깥 칸까지 모두 연다.
 * 브라우저는 # 로 가도 접힌 칸을 거의 열지 않는다 — 크롬은 자리가 칸 안쪽 글(.fold-body)일 때만 열고, 사이트가 실제로
 * 거는 링크의 자리(summary 안의 h2 제목 #ordinary·#faq, 칸을 감싼 상자 #how)는 크롬도 열지 않는다. 사파리는 어느 경우도 열지 않는다.
 * 그래서
 *   · # 이 붙은 주소로 들어올 때(다른 쪽의 /severance/#ordinary 같은 링크)
 *   · # 이 바뀔 때(뒤로 가기 등)
 *   · 같은 쪽 # 링크를 누를 때 — 같은 # 을 다시 누르면 hashchange 가 없어서 누를 때 미리 연다
 * 그 자리를 감싼 접힌 칸을 모두(바깥 칸까지) 열고 그 자리로 옮긴다. 자리가 칸 하나를 감싼 상자(#how·#basis)면 그 칸을 연다.
 * '=' 가 든 # 은 계산기 공유 주소라 건드리지 않는다(<head> 스크립트와 app.mjs 가 다룬다).
 *
 * 다시 불러오기·뒤로 가기(휴대폰이 탭을 비웠다 되살릴 때 포함): 사람이 열어 둔 칸을 그 기록(history.state)에 적어 두었다가
 * 다시 연다. 브라우저는 예전 스크롤 자리로 돌아가는데 칸이 접혀 있으면 엉뚱한 곳(접힌 줄·바닥)이 보이기 때문이다.
 * 이 스크립트는 defer 라 브라우저가 스크롤을 되돌리기 전에 돈다. 그때는 # 자리로 옮기지 않는다(브라우저가 되돌린 자리가 맞다).
 * history.state 는 이 사이트에서 이것만 쓴다(<head> 의 공유 주소 정리는 처음 들어올 때만 replaceState(null) 한다).
 *
 * 인쇄할 때는 접힌 칸을 잠깐 연다(검산 기록의 변경 이력 등. 계산기의 부가 내용은 인쇄 CSS 가 숨기므로 열지 않는다).
 * 인쇄가 끝나면 다시 접고 읽던 스크롤 자리로 되돌린다.
 */
(function () {
  'use strict';
  if (!window.matchMedia || !Element.prototype.closest) return;

  function folds() { return document.querySelectorAll('details.fold'); }
  function target(hash) {
    if (!hash || hash.length < 2 || hash.indexOf('=') > -1) return null;
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { return null; }
  }
  // 연 칸이 있으면 true
  function openFor(el) {
    var opened = false;
    var own = [].filter.call(el.children, function (c) { return c.matches('details.fold'); });
    if (own.length === 1 && !own[0].open) { own[0].open = true; opened = true; }
    for (var d = el.closest('details'); d; d = d.parentElement ? d.parentElement.closest('details') : null) {
      if (!d.open) { d.open = true; opened = true; }
    }
    return opened;
  }
  function motion() { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; }

  // 다시 불러오기·뒤로 가기: 그 기록에 적어 둔 칸을 그대로 연다(칸 수가 같을 때만 — 쪽이 바뀌었으면 처음처럼)
  var restored = false;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var saved = history.state && history.state.walFolds;
    if (nav && (nav.type === 'reload' || nav.type === 'back_forward') && saved && saved.n === folds().length) {
      [].forEach.call(folds(), function (d, i) { d.open = saved.open.indexOf(i) > -1; });
      restored = true;
    }
  } catch (e) {}

  // 칸을 열고 닫을 때마다 지금 열린 칸을 이 기록에 적는다(새 기록을 만들지 않는 replaceState, 한 번에 몰아서)
  var queued = false;
  document.addEventListener('toggle', function (ev) {
    if (queued || !ev.target.matches || !ev.target.matches('details.fold')) return;
    queued = true;
    setTimeout(function () {
      queued = false;
      var open = [], ds = folds();
      for (var i = 0; i < ds.length; i++) if (ds[i].open) open.push(i);
      try {
        var st = {}, old = history.state;
        if (old && typeof old === 'object') for (var k in old) st[k] = old[k];
        st.walFolds = { n: ds.length, open: open };
        history.replaceState(st, '');
      } catch (e) {}
    }, 0);
  }, true);

  // 들어올 때: 연 칸이 있으면 그 자리로. 글꼴이 늦게 와서 위쪽 높이가 바뀌면 load 때 한 번 더 맞춘다(그 전에 사람이 움직이면 그만).
  var pending = restored ? null : target(location.hash);
  if (pending && openFor(pending)) {
    pending.scrollIntoView({ block: 'start' });
    var stop = function () { pending = null; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { addEventListener(t, stop, { once: true, passive: true }); });
    addEventListener('load', function () {
      if (pending) {
        var top = pending.getBoundingClientRect().top;
        var want = parseFloat(getComputedStyle(pending).scrollMarginTop) || 0;
        if (Math.abs(top - want) > 4) pending.scrollIntoView({ block: 'start' });
      }
      pending = null;
    }, { once: true });
  } else pending = null;

  addEventListener('hashchange', function () {
    var el = target(location.hash);
    if (el && openFor(el)) el.scrollIntoView({ behavior: motion(), block: 'start' });
  });

  // 같은 쪽 # 링크: 브라우저가 옮기기 전에 칸을 열어 둔다. 그러면 옮기는 것은 브라우저가 한다.
  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest && ev.target.closest('a[href*="#"]');
    if (!a || a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search) return;
    var el = target(a.hash);
    if (el) openFor(el);
  });

  // 인쇄: 접힌 칸을 잠깐 연다. 계산기의 결과 아래(.lower)는 인쇄 CSS 가 통째로 숨기므로 열지 않는다
  // (site.css 의 @media print 와 같은 목록 — 그쪽을 바꾸면 여기도). 인쇄용 배치를 다녀오면 브라우저가 스크롤 자리를
  // 잃는다(접힌 칸 위에서 읽던 자리가 몇백 px 위로 간다) — 인쇄 전 자리를 적어 두었다가 칸을 다시 접은 뒤 되돌린다.
  var printed = [], printAt = null;
  addEventListener('beforeprint', function () {
    printAt = [scrollX, scrollY];
    printed = [].filter.call(document.querySelectorAll('details.fold:not([open])'), function (d) {
      return !d.closest('.lower');
    });
    printed.forEach(function (d) { d.open = true; });
  });
  addEventListener('afterprint', function () {
    printed.forEach(function (d) { d.open = false; });
    printed = [];
    var at = printAt;
    printAt = null;
    if (at) requestAnimationFrame(function () { scrollTo(at[0], at[1]); });
  });
})();
