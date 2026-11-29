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
})();
