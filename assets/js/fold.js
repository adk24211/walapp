/* 접는 칸(details.fold) — 칸 안의 자리로 가는 링크가 늘 그 자리를 보여 주게.
 *
 * 좁은 화면(920px 이하)은 결과 아래의 부가 내용을 접어 둔다(_plugins/fold_sections.rb, _layouts/calculator.html).
 * 크롬은 # 로 가면 접힌 칸을 스스로 열지만 사파리는 열지 않아, 링크를 눌러도 화면이 그대로다. 그래서
 *   · # 이 붙은 주소로 들어올 때(다른 쪽의 /severance/#ordinary 같은 링크)
 *   · # 이 바뀔 때(뒤로 가기 등)
 *   · 같은 쪽 # 링크를 누를 때 — 같은 # 을 다시 누르면 hashchange 가 없어서 누를 때 미리 연다
 * 그 자리를 감싼 접힌 칸을 모두 열고 그 자리로 옮긴다. 자리가 칸 하나를 감싼 상자(#how·#basis·#log)면 그 칸을 연다.
 * '=' 가 든 # 은 계산기 공유 주소라 건드리지 않는다(<head> 스크립트와 app.mjs 가 다룬다).
 * 인쇄할 때는 접힌 칸을 잠깐 모두 연다(검산 기록의 변경 이력 등. 계산기의 부가 내용은 인쇄 CSS 가 어차피 숨긴다).
 */
(function () {
  'use strict';
  if (!window.matchMedia || !Element.prototype.closest) return;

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

  // 들어올 때: 연 칸이 있으면 그 자리로. 글꼴이 늦게 와서 위쪽 높이가 바뀌면 load 때 한 번 더 맞춘다(그 전에 사람이 움직이면 그만).
  var pending = target(location.hash);
  if (pending && openFor(pending)) {
    pending.scrollIntoView({ block: 'start' });
    var stop = function () { pending = null; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { addEventListener(t, stop, { once: true, passive: true }); });
    addEventListener('load', function () {
      if (pending && Math.abs(pending.getBoundingClientRect().top) > 4) pending.scrollIntoView({ block: 'start' });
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

  var printed = [];
  addEventListener('beforeprint', function () {
    printed = [].slice.call(document.querySelectorAll('details.fold:not([open])'));
    printed.forEach(function (d) { d.open = true; });
  });
  addEventListener('afterprint', function () {
    printed.forEach(function (d) { d.open = false; });
    printed = [];
  });
})();
