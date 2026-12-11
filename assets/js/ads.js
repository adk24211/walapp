// 광고 단위 채우기. 곁단 광고(data-wide-only)는 그 폭 이상일 때만 요청한다 —
// 좁은 화면에서 숨겨진 칸에 광고를 요청하면 노출 없이 요청만 쌓인다.
(function () {
  var units = document.querySelectorAll('ins.adsbygoogle');
  for (var i = 0; i < units.length; i++) {
    var u = units[i];
    var min = u.getAttribute('data-wide-only');
    if (min && !window.matchMedia('(min-width: ' + (+min + 1) + 'px)').matches) continue;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* 광고 차단기 등 */ }
  }

  // 광고 스크립트(adsbygoogle.js)를 못 받으면(광고 차단·DNS 차단·사내망) 칸이 영영 채워지지 않아 빈 '광고' 상자(250px)와
  // 위아래 여백만 남는다. 그때 칸을 'unfilled' 로 표시해, 비어 숨는 칸과 같은 CSS(.ad:has(ins[data-ad-status="unfilled"]))가 숨기게 한다.
  // 신호는 스크립트 태그의 onerror(_layouts/default.html) 하나뿐이다 — 시간 초과로 짐작하지 않는다(늦게 온 광고를 잘못 숨기지 않게).
  // onerror 가 이 파일보다 먼저 불렸으면 <html data-ads="off"> 만 남아 있고, 나중이면 아래 함수를 부른다.
  window.walappAdsOff = function () {
    var empty = document.querySelectorAll('ins.adsbygoogle:not([data-ad-status])');
    for (var j = 0; j < empty.length; j++) empty[j].setAttribute('data-ad-status', 'unfilled');
  };
  if (document.documentElement.getAttribute('data-ads') === 'off') window.walappAdsOff();
})();
