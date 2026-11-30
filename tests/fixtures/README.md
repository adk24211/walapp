# 검사용 고정 자료

## 4insure-2026-10.json

4대사회보험 정보연계센터 모의계산(https://www.4insure.or.kr) 결과 96건. 2026-10-28 에 받은 응답이다.

출처: 공개 라이브러리 **korea-payroll** 의 `test/fixtures-4insure-2026.json` (MIT 라이선스).
필요한 필드만 남겨 **데이터로만** 가져왔고, 그 라이브러리의 코드는 쓰지 않는다.
사이트의 /rates/, /about/, /insurance/ 와 계산기 '검산' 문구에 같은 출처를 밝힌다.

새 요율로 바꿀 때는 모의계산에서 직접 받은 결과로 새 파일을 만들고, 받은 날과 방법을 이 문서에 적는다.

/verification/(검산 기록)이 이 96건을 표로 그대로 싣는다(`scripts/calc/build_verification.mjs`).

## law-cases.json

공식 모의계산 자료가 없는 계산(퇴직금·연차·주휴수당·최저임금 월급·실업급여)을 법조문·판례대로 손으로 푼 답.
`tests/verification.test.mjs` 가 엔진 결과와 맞대 보고, /verification/ 의 '법 계산식 예시' 표가 같은 파일을 읽는다.
`what` 문장은 화면에 그대로 나가니 숫자·날짜를 적지 않는다(넣은 값과 답은 `input`·`expect` 에서 만든다).
