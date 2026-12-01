# 검사용 고정 자료

## 4insure-2026-10.json

4대사회보험 정보연계센터 모의계산(https://www.4insure.or.kr) 결과 96건. 2026-10-28 에 받은 응답이다.

출처: 공개 라이브러리 **korea-payroll** 의 `test/fixtures-4insure-2026.json` (MIT 라이선스).
필요한 필드만 남겨 **데이터로만** 가져왔고, 그 라이브러리의 코드는 쓰지 않는다.
사이트의 /rates/, /about/, /insurance/, /verification/ 과 계산기 '검산' 문구에 같은 출처를 밝힌다.

- 저장소: https://github.com/GreenteaPIE/korea-payroll-api
- 파일을 처음 올린 커밋: `7f8eefb9614ea69b7ed6eaceaca61ee4246e0174` (2026-10-28). npm 패키지 `korea-payroll@0.1.0`
  (gitHead `562a2d9a285f0af18ea78197f6c111f60626ff77`)과 `main`(`f081c1e2910df41fd2d3b723840e91612d7fa9f2`)에서도
  이 파일은 바뀌지 않았다. 96건 모두 아홉 필드가 이 저장소의 파일과 같은 것을 2026-11-30 에 다시 확인했다.
- 원본의 `fetchedAt`(2026-10-28T06:38:34.747Z)과 `source`(모의계산 주소)는 그대로 `fetched_at`·`source` 로 옮겼다.
  남긴 필드: `salAmt`, `size`, `npsSalAmt`, `npsWrkrAmt`, `npsBizprAmt`, `nhiWrkrAmt`, `nhiBizprAmt`,
  `nhiLngtCnvlWrkrAmt`, `nhiLngtCnvlBizprAmt`, `epiWrkrAmt`, `epiBizprAmt`.

원본의 저작권·라이선스 고지(원본 저장소의 `LICENSE` 전문, MIT):

```
MIT License

Copyright (c) 2026 GreenteaPIE

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

**일부러 다른 칸(`intentional`)** — 2026-12-01 정확성 재검증에서 월 130,000,000원 4건(회사 규모 A~D)의 건강보험 근로자·회사
(`nhiWrkrAmt`·`nhiBizprAmt`)에 `intentional: { nhiWrkrAmt: 4591740, nhiBizprAmt: 4591740 }` 을 달았다. 모의계산 값(4,591,730원)은
지우지 않고 그대로 둔다. 보건복지부고시 제2025-222호가 정한 보수월액보험료 상한 9,183,480원을 근로자·회사가 반씩 내면 4,591,740원이고
(국민건강보험법 제76조), Walapp 은 고시를 따른다. 까닭은 파일 머리의 `intentional_about` 에 적었다. 검사(`tests/engine.test.mjs`,
`tests/accuracy-salary.test.mjs`)와 검산 기록은 이 칸을 적어 둔 Walapp 값과 맞대고, 일부러 다른 칸으로 따로 센다.
그 밖의 칸이 모의계산과 다르면 여전히 실패한다. 칸을 더 적을 때는 고시·법령 근거가 있어야 하고 `intentional_about` 도 고친다.

새 요율로 바꿀 때는 모의계산에서 직접 받은 결과로 새 파일을 만들고, 받은 날과 방법을 이 문서에 적는다.

/verification/(검산 기록)이 이 96건을 표로 그대로 싣는다(`scripts/calc/build_verification.mjs`).

## rates-2026-12-01.json

2026-12-01 의 `_data/rates.json` 을 얼린 사본. 건강보험 상·하한을 보수월액(`base_floor`·`base_ceiling`)에서 고시의 보험료 금액
(`premium_floor`·`premium_ceiling`)으로 바꾸면서 2026-11-30 사본(`rates-2026-11-30.json`)을 이것으로 바꿨다. 다른 값은 그날 사본과 같다. `tests/changes.test.mjs` 가 /changes/ 의 상태(확정·추진 중·미발표·적용)와
연봉별 차이, 변경 이력을 2026.11·2027.1·2027.8 빌드로 볼 때 쓴다. 매일 루틴이 rates.json 에 새 발표(예: 2027년 건강보험
상·하한)를 넣어도 이 검사가 깨져 배포를 막지 않게 하려는 것이다. 지금 rates.json 은 같은 테스트 파일의 불변 검사(근거·확인 자료,
provisional 과 pending 의 짝)로 따로 본다. 고치지 않는다. 상태 규칙을 바꿀 때만 새 날짜로 새 사본을 만들고 이 문서에 적는다.

같은 날(2026-12-01) 정확성 재검증에서 그날 자료의 사실 오류를 바로잡으며 같은 이름으로 한 번 다시 얼렸다. 새 발표가 아니라 그날 이미 맞았어야 할
값이라서다: 국민연금 2026~2028년 근거(부칙 제4조)와 정한 날(공포일 2025-04-02), 2027년 최저임금을 정한 날(고용노동부 결정·고시 2026-08-05),
2027년 건강보험료 하한의 상태(최저임금 연동 개편안 '추진 중', 상한은 '미발표'), 2027년 장기요양보험료율의 단계(`decided[].stage`, 시행령 공포 전),
구직급여 주 6일 지급 개편안(milestone `ui_six_day`). 이때 상태 규칙도 둘 바뀌었다(한 줄의 값 중 하나라도 '추진 중' 이면 '추진 중',
`stage` 가 있으면 날짜가 지나도 '적용' 이 아님) — `tests/changes.test.mjs`·`tests/accuracy-text.test.mjs`.

## law-cases.json

공식 모의계산 자료가 없는 계산(퇴직금·연차·주휴수당·최저임금 월급·실업급여)을 법조문·판례대로 손으로 푼 답.
`tests/verification.test.mjs` 가 엔진 결과와 맞대 보고, /verification/ 의 '법 계산식 예시' 표가 같은 파일을 읽는다.
`what` 문장은 화면에 그대로 나가니 이 경우의 금액·날짜·시간을 적지 않는다(넣은 값과 답은 `input`·`expect` 에서 만든다).
윤일(2월 29일)·2월 말일 같은 달력의 사실과 법이 정한 기간·일수(1년, 15일, '1시간 미만은 1시간')는 적어도 된다.
한 줄씩 따로 읽히게 쓴다(표는 줄 순서를 바꿀 수 있다).
답이 아직 발표 전인 값(`rates.json` 의 `provisional`, 또는 그해 최저임금이 없음)에 기대면 생성기가 그 줄에
'발표 전' 표시와 `provisional_what` 으로 만든 한 줄을 붙인다. 그 값이 정해지면 엔진 답이 바뀌어 검사가 실패하니 다시 푼다.
