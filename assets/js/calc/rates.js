---
# 요율 파일(_data/rates.json)을 브라우저 모듈로 내보낸다. 계산기 JS 와 화면의 표가
# 같은 파일을 읽게 하려는 것 — 값을 여기서 고치지 말고 _data/rates.json 을 고칠 것.
---
export const RATES = {{ site.data.rates | jsonify }};
