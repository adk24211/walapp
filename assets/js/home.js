// 홈의 빠른 계산 — 입력하는 동안 세 자리마다 쉼표를 넣는다. 제출하면 /salary/?annual=… 로 간다.
(function () {
  var el = document.getElementById('q-annual');
  if (!el) return;
  el.addEventListener('input', function () {
    var d = el.value.replace(/[^\d]/g, '');
    el.value = d ? Number(d).toLocaleString('en-US') : '';
  });
  // 금액은 # 뒤로 넘긴다 — # 뒤는 Referer·분석 도구로 가지 않는다(자바스크립트가 꺼져 있으면 ?annual= 로 간다)
  el.form.addEventListener('submit', function (ev) {
    var d = el.value.replace(/[^\d]/g, '');
    ev.preventDefault();
    location.href = el.form.getAttribute('action') + (d ? '#annual=' + d : '');
  });
})();
