# Walapp — 근로·급여 계산기 운영 문서

> 2026-11-29 전환. 그 전(정부 지원 제도 도감, 903쪽)의 설계는 `docs/archive/` 에 있다.

## 한 줄로

**요율 파일 하나(`_data/rates.json`) → 계산 엔진 하나(`assets/js/calc/engine.mjs`) → 화면.**
해설 문장의 숫자, 미리 그린 명세서, 브라우저의 계산기가 모두 같은 파일과 같은 함수를 쓴다.
그래서 요율을 고칠 곳은 한 곳뿐이고, 글과 계산이 어긋날 수 없다.

## 왜 이 주제인가 (요약)

여섯 갈래 조사(광고 단가, 검색 수요·경쟁, AdSense 승인 정책, 데이터 확보, 기존 코드 재사용, 다른 후보)와
세 관점의 심사(수익·위험·운영)가 모두 '근로·급여 계산기' 를 1순위로 꼽았다.

- 옛 사이트가 '가치가 별로 없는 콘텐츠' 로 반려된 원인은 구조였다 — 공공데이터 원문 한 건을 LLM 으로
  고쳐 쓰고, 원문에 없는 숫자는 지웠으니 더해지는 것이 없었다(쪽당 우리 글 중앙값 369자).
- 계산기는 방문자마다 새 답을 만든다. 숫자는 법령 계산식에서 나오므로 지어낼 여지가 없고,
  LLM 토큰도, 새 API 신청도 필요 없다. 이 컨테이너(정부 사이트에 접속 못 함)에서도 끝까지 만들고 검사할 수 있다.
- 돈·세금 키워드는 광고 단가가 높은 편이다(구체적 수치는 공개 자료가 없어 약속하지 않는다).

## 파일 지도

| 무엇 | 어디 |
|---|---|
| 요율·기준 금액(근거·확인 자료 포함) | `_data/rates.json` |
| 근로소득 간이세액표(646구간) | `_data/withholding_2026_03.json` ← `scripts/calc/parse_withholding.py` ← `docs/sources/*.pdf` |
| 계산 엔진(법령의 계산 방법만, 숫자 없음) | `assets/js/calc/engine.mjs` |
| 결과를 화면 모양으로(명세서 줄·계산 과정) | `assets/js/calc/views.mjs`, `render.mjs` |
| 브라우저 연결(입력 읽기·다시 그리기) | `assets/js/calc/app.mjs` |
| 예시 숫자·미리 그린 결과(빌드 때 생성) | `scripts/calc/build_examples.mjs` → `_data/examples.json`, `_data/views.json` |
| 검산 기록(/verification/)의 표 | `scripts/calc/build_verification.mjs`(만드는 법은 `verification.mjs`) → `_data/verification.json` ← `tests/fixtures/4insure-2026-10.json`·`law-cases.json`, 간이세액표 원문 PDF, 엔진 |
| 법 계산식 예시(손으로 푼 답) | `tests/fixtures/law-cases.json` — 검사와 /verification/ 이 같이 읽는다. 발표 전 값에 기대는 답은 생성기가 '발표 전' 을 붙인다 |
| 대조 건수·구간 수·받은 날이 나오는 문장 | 홈·/about/·/rates/·/insurance/ 는 `site.data.verification` 을 읽고, 계산기 아래 '검산 방법' 은 `_data/calculators.yml` 의 자리표시(`{모의계산 건수}` 등)를 `_layouts/calculator.html` 이 채운다 — 손으로 적지 않는다 |
| 계산기 목록(메뉴·홈 색인) | `_data/calculators.yml` |
| 계산기 페이지(해설 본문·입력값 안내·변경 이력) | `salary.md` 등 7개. 변경 이력 모양은 `_includes/changelog.html`(안내 페이지와 같이 쓴다) |
| 새해에 바뀌는 것(상태별 목록·연봉별 차이·월급이 달라지는 달) | `changes.md`(/changes/) ← `_data/changes.json` ← `scripts/calc/changes.mjs`(build_examples 가 부른다). 한 줄 모양은 `_includes/change-item.html`, 해마다 바뀌는 제목은 `_plugins/from_data.rb` |
| 입력칸 | `_includes/calc/form-*.html` |
| 화면 | `_layouts/calculator.html`, `assets/css/site.css` |
| 표 칸의 늘거나 준 금액(+48,810원 / −48,810원)과 문장('48,810원 적어요') | `_includes/won-diff.html` |
| 금액 표기(3,333,333원) | 자바스크립트는 `views.mjs` 의 `won`·`signedWon`·`wonRange`, Liquid 는 `won`·`signed_won` 필터(`_plugins/`) — 아래 '금액 표기' |

## 실수령액 계산기의 세 방식 (2026-11-30)

'넣을 금액' 이 연봉·월급·실수령액 셋이다. 공유 주소는 `#basis=year|month|net&amount=…&severanceIncluded=1`.

- **퇴직금 포함 연봉** — `netPay({ annual, severanceIncluded: true })` 는 월급을 연봉 ÷ 13 으로 잡는다(기본은 ÷ 12).
  월급으로 넣을 때는 칸이 숨고 계산에도 쓰지 않는다. 퇴직금을 월급에 나눠 주는 약정이 원칙적으로 무효라는
  판례(대법원 2007다90760)는 `salary.md`·`severance.md` 본문에 있다.
- **실수령액으로 연봉 찾기** — `annualForNet()`. 월 실수령액이 목표 이상인 가장 적은 연봉(만 원 단위)을 찾는다.
  ⚠️ 실수령액으로 이분 탐색하지 말 것. 간이세액표 칸이 바뀌는 곳에서는 연봉이 만 원 늘어도 실수령액이 준다
  (연봉 3,000만~5,000만 원 사이에만 수십 곳, `tests/engine.test.mjs` 가 센다). 대신 공제액 D(연봉)가 단조라는 점을 써서
  `a ← 12 × (목표 + D(a))` 를 만 원 단위로 올림하며 되풀이한다. 지나온 연봉보다 적은 연봉은 모두 목표 미만이라는 것이
  단계마다 유지되므로 처음 목표에 닿은 연봉이 답이다(보통 4~13번). 화면은 찾은 연봉의 명세서에 '찾는 방법'(거쳐 간 연봉)과
  '검산'(찾은 연봉 → 목표 이상, 만 원 적은 연봉 → 목표 미만) 줄을 붙이고, 찾은 연봉보다 100만 원 안쪽에서 다시 목표 아래로
  내려가는 연봉이 있으면 결과 아래에 알린다(`dip`). 이 알림과 `salary.md` 의 같은 문단은 '매달 떼는 소득세만 그렇고
  1년 세금은 연말정산에서 총급여로 다시 계산한다' 는 말을 꼭 함께 한다 — 빼면 '연봉이 조금 오르면 손해' 라는 오해를 키운다.
- 칸을 바꾸면 방금 결과로 금액을 옮긴다(연봉 → 실수령액 칸에는 그 실수령액, 실수령액 → 연봉 칸에는 찾은 연봉). 금액을 고친 뒤면 옮기지 않는다.

`salary.md` 의 두 절이 `_data/examples.json` 의 `salary.*` 를 읽는다.

| 키 | 무엇 |
|---|---|
| `salary.why_differ` | '계산기마다 실수령액이 다른 이유' — 기본값(`params.base`)에서 가정 하나만 바꾼 차이(`params.nontax0` 등). 표의 줄 이름과 문장('원천징수 80%로', '가족 4명(…)')도 `params` 를 읽으니, 가정을 바꿀 때는 생성기의 `params` 한 곳만 고친다. 요율 달은 10~12월에는 내년 1월, 그 밖에는 지난해 12월이고, 그 사이에 실제로 바뀐 요율과 달은 `other_changes`(이름은 받침으로 끝나게 — 페이지가 '이' 를 붙인다). 국민연금 상·하한은 지금 항목을 뺀 자료(그 전 7월 값)로 계산하고, 지금 상·하한이 12개월을 넘게 묵었거나 `supported_until` 을 지나면 `old_band` 줄과 문단을 뺀다(다음 7월 값이 자료에 들어오면 저절로 돌아온다) |
| `salary.reverse` | 실수령액 200만~500만 원에 필요한 연봉과 검산 값(가정은 `why_differ.params.base`) |
| `salary.dip` | 연봉 4,000만 원 위에서 연봉이 만 원 늘었는데 실수령액이 준 첫 곳(간이세액표 칸 이름 포함) |
| `salary.next_ym`, `by_annual[].next_net` | 10~12월에만: 실수령액표의 '내년 1월부터' 열. 발표 전 값은 `next_provisional` 에 적고 지금 값으로 계산하며, 그런 값이 있으면 열 제목에 '(예상)' 을 붙인다 |

최저임금 계산기 본문의 '이 월급을 넣은 연봉 실수령액 계산기' 링크는 `#basis=month&amount=` 뒤에 `minimum.by_hours[0].monthly`(주 40시간 최소 월급)를 붙인다. 홈의 '받고 싶은 실수령액으로 연봉 찾기' 는 `salary.reverse[2].target`.

## 글꼴 (2026-12-01)

Google Fonts 에서 세 가지만 받는다(`_layouts/default.html`, 쓰는 굵기만): **Jua**(제목·라벨·버튼) · **Gowun Dodum**(본문) ·
**Nunito**(큰 숫자 800·900). 디자인 메모는 `docs/design/wallaby-sketchbook/DESIGN.md`, 색과 쓰임은 `assets/css/site.css` 머리 주석.

- 손글씨 글꼴 **Gaegu 는 뺐다**(사장님: 'Gaegu 폰트 말고 깔끔한 폰트로'). 연필 메모 — 홈 '예시는 모두 … 계산했어요'(`.hand-note`),
  결과지의 검산 줄(`.net-check`), 실수령액표 '위에서 계산한 연봉' 여백 메모(`.margin-note`), /changes/ 의 '연봉 … 덜 받아요'(`.chg-hand`) —
  는 본문 글꼴 보통 굵기(400)·보통 크기(15~18px)에 흙빛(`--clay`)과 손그림 화살표만 남겼다. 스케치 느낌은 색과 선이 맡는다.
  메모에 `font-weight:700` 을 주지 말 것 — Gowun Dodum 은 굵은 글꼴이 없어 브라우저가 가짜 굵기를 만든다.
- 숫자 글꼴 `--f-num` 은 `"Nunito","Gowun Dodum",…` 이다. Nunito 에는 한글이 없어, 명세서·계산 과정 금액 끝의 '원' 이 시스템 글꼴
  (리눅스에서는 WenQuanYi 등)로 떨어지지 않게 사이트 글꼴을 두 번째에 둔다. 본문이 이미 받는 조각이라 더 받는 바이트는 없다.
- 뺀 바이트(1280px, 캐시 없이 받은 woff2 + 글꼴 CSS, 압축 풀기 전): 홈 795,630 → 577,143(−218,487), /salary/ 861,978 → 696,943(−165,035),
  /changes/ 985,854 → 734,679(−251,175), /verification/ 740,922 → 687,615(−53,307, 메모가 없는 쪽이라 CSS 몫만). 메모 글자는 본문과 같은
  Gowun Dodum 조각에 들어 있어 더 받는 글꼴은 없다.

## 금액 표기 (2026-12-01)

사장님 결정: **화면의 모든 금액은 세 자리 쉼표 + 원**('금액에 세자리 콤마 형식 적용하고 끝에 원자 붙여줘. 모든 화면의 금액 데이터에 적용').
3,333,333원 · −148,810원 · +10,450원 · 0원. 결과지 칸, 답 상자, 계산 과정, 결과 복사 글, 모든 표, 해설·FAQ·변경 이력,
요율 자료(`_data/rates.json`)의 근거 글까지 같다.

| 어디서 | 쓰는 것 |
|---|---|
| 자바스크립트(계산기·빌드 스크립트) | `assets/js/calc/views.mjs` 의 `won(n)`·`signedWon(n)`·`wonRange(a, b)`. `render.mjs`·`app.mjs`·`build_examples.mjs`·`verification.mjs` 도 이것을 가져다 쓴다 |
| Liquid(페이지·include) | `won`(`_plugins/number_filters.rb`), `signed_won`(`_plugins/signed_filter.rb`). 늘거나 준 금액은 `_includes/won-diff.html` |

- 표 머리에 '(원)'·'금액(원)' 을 달지 않는다 — 칸마다 원이 붙는다. 결과지 아래 '단위를 적지 않은 금액은 원이에요' 줄도 뺐다.
- '293만 5,813원'·'4,000만 원'·'100억 원' 같은 **만·억 표기는 쓰지 않는다** — 같은 금액의 정확한 표기 곁에 읽기 도움으로 붙이는 것도.
  예전 `manwon` 함수·필터는 지웠다. 큰 결과 아래 한 줄(`net.sub`)은 '1년이면 약 35,230,000원이에요.'처럼 다른 정보만 적고,
  연봉 입력칸 아래(`.hint b[data-live]`)는 '월 3,333,333원'만 보인다(다른 금액 칸은 칸 안의 쉼표 숫자로 충분해 아래에 다시 적지 않는다).
  오류 문구도 '10,000원 단위로 넣었다면 40,000,000원이에요', '연봉 10,000,000,000원 안에서 찾을 수 있어요', '1원~1,000,000원'.
  검사(`check_amounts.mjs` ③)는 만·억 표기를 정확한 금액이 곁에 있어도 막는다.
- '천 원 미만'·'만 원 단위' 같은 말도 '1,000원 미만'·'10,000원 단위'. '몇만 원' 처럼 어림하는 말은 금액이 아니라 그대로 둔다.
- 금액이 아닌 수(요율 %, 일·시간·명·인·년, 날짜, 건수, 판례·법령 번호, 전화번호)에는 원을 붙이지 않는다.
- 입력칸은 그대로: 칸 안은 쉼표 숫자(치는 동안 1234567 → 1,234,567), 칸 뒤에 '원' 글자.
- 고정 자료 `tests/fixtures/rates-2026-11-30.json` 은 그날의 사본이라 근거 글을 고치지 않았다(화면에 나오지 않는다).

## 검사 (하나라도 실패하면 배포하지 않는다)

| 검사 | 무엇을 막나 |
|---|---|
| `node --test tests/*.test.mjs` | 4대보험이 정보연계센터 모의계산 96건과 1원이라도 다르면 / 간이세액표가 원문 PDF 와 다르면 / 퇴직금·연차·실업급여·최저임금 계산식이 틀리면 |
| `tests/verification.test.mjs`(위와 함께 돈다) | `_data/verification.json` 이 지금 자료·엔진으로 다시 만든 것과 다르면(낡은 검산 기록) / 대조한 것이 하나라도 다르면 / `income_tax.tables` 의 어느 표든 원문의 구간·1,000만 원 초과 계산식·자녀 세액공제가 데이터와 다르면 / `law-cases.json` 의 손계산 답을 엔진이 못 내면 / 발표 전 값(provisional)에 기대는 답에 '발표 전' 표시가 없으면 / `calculators.yml` 의 '검산 방법' 에 건수를 손으로 적었거나 레이아웃이 채우지 않는 자리표시가 있으면 |
| `scripts/check_calculators.mjs` | 화면 금액 ≠ 엔진 금액, 미리 그린 명세서 ≠ 다시 그린 명세서, 오류 문구 누락, 광고가 입력칸·버튼에서 150px 안, 모바일에서 답이 버튼에서 먼 경우. 실수령액 계산기는 퇴직금 포함 연봉과 '실수령액으로 연봉 찾기'(큰 숫자·검산 줄·칸을 바꿀 때 금액 옮기기·공유 주소)도 |
| `scripts/check_layout.mjs` | 4폭(1440·768·390·320)에서 가로 넘침, 화면 밖 요소, 어절 중간 줄바꿈 |
| `scripts/check_contrast.mjs` | 라이트·다크에서 WCAG AA 미달 글자 |
| `scripts/check_seo.mjs` | title 중복·연도 누락, description 누락·길이, canonical, h1 개수, 사이트 안 링크가 빌드에 없는 쪽이나 그 쪽에 없는 `#자리` 를 가리킬 때(다른 브랜치에만 있는 쪽으로 가는 링크) |
| `scripts/check_inline_js.mjs` | 인라인 스크립트 문법 오류 |
| `scripts/check_amounts.mjs` | 빌드한 모든 쪽(390·1280px, 접힌 칸 펼침), 계산기 결과(기본값과 공유 주소로 넣은 15가지), 결과 복사 글, title·description, 잘못 넣은 값(8가지)에 계산하기를 눌렀을 때의 오류 문구에서: 쉼표 없는 네 자리 이상 숫자, 원 없는 쉼표 숫자, 만·억 표기(정확한 금액이 곁에 있어도), 숫자 없는 '천 원'·'만 원', '(원)' 머리, 숫자만 있는 표 칸·결과 칸, 쉼표로 바뀌지 않거나 '원' 이 없는 금액 입력칸. 연도·날짜·판례·법령 번호·전화번호와 명·일·시간·% 등이 붙은 수는 금액으로 보지 않는다 |

로컬에서:

```bash
node scripts/calc/build_examples.mjs
node scripts/calc/build_verification.mjs   # 자료·엔진·fixture 를 고쳤을 때만 바뀐다(날짜와 무관). 바뀌면 커밋
bundle exec jekyll build -d _site_check --future
node --test tests/*.test.mjs
node scripts/check_calculators.mjs _site_check
node scripts/check_layout.mjs _site_check
node scripts/check_contrast.mjs _site_check
node scripts/check_seo.mjs _site_check
node scripts/check_hosts.mjs _site_check
node scripts/check_amounts.mjs _site_check
```

## 해마다 할 일 — 요율 바꾸기

요율이 바뀌는 날: **1월 1일**(국민연금 보험료율, 건강·장기요양보험료율, 최저임금, 구직급여 상한),
**7월 1일**(국민연금 기준소득월액 상·하한), **간이세액표 개정 시**(보통 2~3월, 해마다는 아님).

1. 발표된 값을 `_data/rates.json` 의 해당 목록에 **새 항목으로 추가**한다(기존 항목은 고치지 말 것 — 지난 달 계산이 바뀐다).
   `from`, 값, `basis`(근거 법령·고시), `checked`(확인한 자료 주소)를 함께 적는다.
   아직 발표 전이라 직전 값을 쓰는 항목은 `"provisional": true` 와 `"provisional_what"`(무엇이 미정인지 한 줄) —
   화면에 '아직 정해지지 않은 값 — …' 으로 나온다. 문구는 자료에서 만들므로 페이지를 따로 고치지 않아도 된다.
2. `checked_on` 을 확인한 날로, 7월 상·하한까지 넣었으면 `supported_until` 을 그다음 달로 바꾼다.
3. 간이세액표가 개정되면: 법제처에서 새 별표 2 PDF 를 받아 `docs/sources/` 에 두고
   `python3 scripts/calc/parse_withholding.py <pdf> _data/withholding_YYYY_MM.json` →
   `income_tax.tables` 에 `{from, data, basis, url}` 추가. 자녀 세액공제 금액이 바뀌었으면 `child_credit` 에도 추가.
4. 공식 모의계산으로 몇 가지를 대조하고, 4대보험이면 `tests/fixtures/` 에 새 결과를 넣어 검사가 새 요율을 보게 한다.
   새 fixture 파일 이름은 `scripts/calc/verification.mjs` 의 `FIXTURE_4INSURE` **한 곳**에서만 바꾼다
   (`tests/engine.test.mjs`·`tests/verification.test.mjs`·생성기가 모두 이 상수를 읽는다. 법 계산식 예시는 `FIXTURE_LAW`).
   그다음 `node scripts/calc/build_verification.mjs` 로 `_data/verification.json` 을 다시 만들어 함께 커밋한다.
   받은 날·방법·출처는 `tests/fixtures/README.md` 에 적고, 직접 받았으면 `verification.md` 의 '출처를 밝혀요' 문단도 고친다.
   새 fixture 가 들어가기 전까지 /verification/ 은 '지금 요율로 받은 공식 모의계산 자료는 아직 없어요' 라고 스스로 적는다
   (fixture 달의 요율과 지금 달의 요율을 비교해서 — 손댈 것 없음).
   간이세액표가 개정되면 표 파일만 추가하면 된다. 생성기가 `income_tax.tables` 의 모든 표를 원문 PDF 와 대조한다.
5. 각 계산기 페이지의 `changelog` 에 한 줄 남긴다. `planned` 줄은 날짜가 지나면 화면에서 저절로 '반영' 으로 바뀌지만,
   실제로 반영한 내용과 다르면 문구를 고친다.

`scripts/calc/check_rates_fresh.mjs` 가 매일 빌드에서 '자료가 30일 안에 끝남'·'발표 전 값 사용 중' 을 경고로 남긴다.

### 2027년 1월에 넣어야 할 것 (2026-11-30 현재)

- [x] 국민연금 10% — 법으로 정해져 있어 이미 넣었다(2028년 10.5% 도 넣어 두었다)
- [x] 최저임금 10,700원 — 최저임금위원회 의결(2026.7.14), 이미 넣었다
- [x] 건강보험료율 7.19% 동결 — 넣었다
- [x] 2027년 장기요양보험료율 0.9994%(건강보험료의 13.90%) — 2026.10.30 장기요양위원회 의결, 넣었다
정해지면 값과 함께 /changes/ 용 자료도 고친다: `pending` 을 지우고 `decided`(언제·누가)를 적는다(아래 '새해에 바뀌는 것').

- [ ] **2027년 건강보험 보수월액 상·하한** — 발표되면(지금은 2026년 값, provisional)
      · `rates.md` 건강보험 절의 보험료 상한 문장(9,183,480원/4,591,730원)도 새 고시 값으로 고친다
- [ ] **2027년 고용보험료율** — 근로자 0.9%→1.0% 인상 추진 중. 시행령이 바뀌면 `employment` 2027-01 항목을 고친다(provisional)
- [ ] **2027년 구직급여 상한액** — 하한(68,480원)이 지금 상한(68,100원)보다 높아 법대로 하한을 쓰는 중.
      상한을 하한의 103% 로 바꾸는 개편안이 추진 중(provisional)
- [ ] 2027년 7월 국민연금 기준소득월액 상·하한 — 2027년 상반기 발표
- [ ] **시간 단위 연차 시행령**(2027.6.10 시행) — 시간 단위·연간 한도가 정해지면 연차 계산기 입력(쓴 시간)과 안내를 고친다
- [ ] **시간 단위 연차 법 원문 확인** — `milestones` 의 `hourly_leave`(시행일 2027.6.10, 법률 제21784호)는 law.go.kr 검색 색인과만
      맞춰 봤다(작업 환경에서 law.go.kr 이 열리지 않았다). law.go.kr 이 열리는 곳에서 원문을 확인하고, 그 항목의 `needs_check` 를
      지운 뒤 확인한 원문 주소를 `checked` 에 넣는다(근거 `url` 과 같은 주소면 넣지 않는다). 그때까지 `check_rates_fresh.mjs` 가 매일 알린다
- [ ] **2027년 요율로 4대보험 모의계산 결과 받기** — 1월 1일부터 /verification/ 은 '2027년 1월 요율로 받은 공식 모의계산 자료는 아직 없어요' 라고 적는다.
      4insure.or.kr 은 이 컨테이너에서 접속할 수 없으니 사람이 받아 fixture 로 넣는다(위 '해마다 할 일' 4번).
      `law-cases.json` 의 2027년 실업급여 예시(하한이 상한보다 큼)도 2027년 상한액이 정해지면 다시 푼다.
      그때까지 /verification/ 의 그 줄에는 rates.json 의 `provisional_what` 으로 만든 '발표 전' 한 줄이 저절로 붙는다.
      상한액을 넣으면(provisional 해제) 엔진 답이 바뀌어 검사가 실패하니, 그때 손으로 다시 풀어 `expect` 를 고친다
- [ ] **고용보험 가입 기준 '월 보수 80만 원'** — 법(2026.3.17 개정)은 보수 기준으로 바꾸는 것까지 정했고(`milestones` 의
      `employment_coverage`, 확정), 80만 원은 시행령 개정안 입법예고(2026.7.10~8.19) 단계다(`employment_coverage_amount`, 추진 중).
      시행령이 공포되면 `employment_coverage_amount` 를 확정으로 바꾸고, `insurance.md` 의 '가입 대상이 바뀌는 2027년'
      문장을 확정 표현으로 되돌리고 근거(시행령 조문)를 적는다

연습: `node scripts/calc/build_examples.mjs 2027-01` 로 2027년 1월 빌드를 미리 만들어 보고,
`bundle exec jekyll build -d _site_check --future` 뒤 계산기 페이지의 문장이 자연스러운지 본다. 끝나면 인자 없이 다시 돌려 되돌린다.
/changes/ 는 `2027-08` 로도 본다(다음 해로 넘어간 상태).

## 새해에 바뀌는 것 (/changes/)

새해에 바뀌는 값을 **확정 · 추진 중 · 미발표 · 적용** 으로 나눠 보여 주고, 연봉별 실수령액 차이(전해 12월 요율 대 1월 요율),
최저임금 월급, 12월 31일과 1월 1일 이직의 실업급여 하한, 해마다 월급이 달라지는 달을 계산해 싣는 페이지다.
글에 숫자·날짜·상태를 박지 않는다. 모두 `_data/rates.json` 과 엔진에서 `scripts/calc/changes.mjs` 가 만든다.

**어느 해를 보여 주나** — 빌드한 날이 1~6월이면 올해('2027년 1월에 바뀐 월급·4대보험'), 7~12월이면 내년
('2028년 1월부터 바뀌는 월급·4대보험'). 매일 빌드하므로 1월 1일·7월 1일 아침에 저절로 넘어간다. 1~6월에는 다음 해에
이미 정해진 것(예: 국민연금 다음 단계)을 따로 보여 준다. 제목·og:title·h1 은 `from_data` 로 자료에서 채운다.

**상태는 이렇게 정해진다**

| 자료 | 상태 |
|---|---|
| 그해 항목이 없다 | 미발표. 단, 직전 항목의 정부안이 아직 `추진 중` 이면 그것을 이어 말한다 |
| 항목이 있고 그 값이 `pending` 에 있다(`provisional: true`) | `pending[].status` — `추진 중`(정부안·개정안이 나옴) 또는 `미발표` |
| 항목이 있고 `pending` 이 아니다 | 확정, 시행일이 지나면 적용. `decided[]`(fields·on·by)가 있어야 한다(테스트가 막는다) |
| 최저임금 | 그해 값이 있으면 확정(`decided` 의 의결일). 구직급여 하한은 최저임금을 따른다 |
| `milestones[]`(요율이 아닌 일정: 법 시행·개편안) | 자료의 `status` 그대로, 확정이고 `date` 가 지나면 적용. 아직인데 `date` 가 지나면 `overdue`(화면: '목표였지만 아직 정해지지 않았어요', `check_rates_fresh` 경고) |

- 한 항목 안에서 값마다 상태가 다를 수 있다. 예: 건강보험 2027-01 은 요율(2026.9.8)·장기요양(2026.10.30)은 `decided`,
  보수월액 상·하한은 `pending`(미발표).
- 정부안에 값이 있으면 `pending[].proposed` 에 적는다(예: 고용보험 근로자 `employee_ppm: 10000`). 그러면 연봉별 표에
  '정부안이면 추가로' 칸이 생기고, 엔진이 그 값으로 한 번 더 계산한다. 계산기는 이 값을 쓰지 않는다.
- `pending[].by`·`what` 은 글에서 '…에 나온 {by}은 {what}이에요' 로 쓰이므로 받침 있는 말('…개편안', '…안')로 끝낸다.
  `proposed` 가 있으면 `what` 에 그 요율을 다시 적지 않는다(값 칸이 from → proposed 를 이미 보여 주고, 둘이 어긋나면 안 되니까. 테스트가 본다).
- 한 일정 안에 정해진 것과 아직인 것이 섞이면 milestone 을 둘로 나눈다(예: 고용보험 가입 기준 — 법은 확정, 기준 금액은 추진 중).
- 확정된 milestone 은 화면에 `basis` 글자를 함께 적는다. 짧게(법 이름과 조, 개정일·법률 번호) 쓴다.
- 화면에 나오는 줄은 모두 `basis` 와 `checked`(확인한 자료 주소)가 있어야 한다(미발표 줄만 예외). `tests/changes.test.mjs` 가 본다.
- `pay_calendar[]` 는 해마다 돌아오는 날(1월 1일, 2월 연말정산, 간이세액표 개정, 4월 건강보험 정산, 7월 1일, 8월 5일 최저임금 고시 기한)이다.
  간이세액표 달은 `income_tax.tables` 의 마지막 항목에서 읽는다.

**글이 상태를 말하지 않게** — 다른 페이지(홈, 계산기)에서 /changes/ 로 거는 문장은 '무엇이 추진 중' 처럼 지금 상태를 적지 않는다.
상태는 이 페이지가 자료로 말한다. 금액을 '계산해 두었다' 고 말하는 문장은 그 계산이 있을 때만 나오게 조건을 건다
(`site.data.changes.salary.lines`, `site.data.changes.unemployment.min_wage_decided`). 홈의 '…년 1월에 바뀌는 것' 상자는
1~6월에는 /changes/ 와 다른 해를 다루므로 그때는 '올해 1월에 바뀐 것' 으로 건다.

**날짜** — 화면에 쓰는 날짜는 요율 자료를 마지막으로 확인한 날(`checked_on`)뿐이다. 빌드한 날(`as_of`)을 글에 쓰면 내용이 그대로여도
매일 바뀐 것처럼 보인다.

**변경 이력은 자료가 만든다** — `changes.mjs` 의 `log` 가 1월 1일(바뀐 쪽으로)·7월 1일(다음 해 표로)에 넘어간 날과, 공개(`PAGE_SINCE`)
뒤에 `decided[].on` 이 생긴 날을 줄로 낸다. 다음에 넘어가는 날 하나는 '예정' 으로 나온다. `from_data` 의 `changelog: "+changes.log"`
가 front matter 의 changelog 뒤에 붙이므로, sitemap lastmod·dateModified(`_plugins/lastmod.rb`)도 그 날짜를 센다.
넘어가는 날마다 손으로 줄을 적지 않는다. 값이 정해진 줄의 날짜는 정한 기관의 날이라, 루틴이 넣은 날과 며칠 다를 수 있다.

**정해졌을 때 할 일**(매일 확인할 목록은 `check_rates_fresh.mjs` 의 notice 에 나온다)

1. 값을 고치거나 새 항목을 넣고, 그 값의 `pending` 을 지운 뒤 `decided` 에 `{fields, on, by}` 를 적는다. 모든 값이 정해졌으면
   `provisional`·`provisional_what` 도 지운다. `basis`·`checked` 를 새 자료로 바꾼다.
2. 시행일이 1월이 아니면(예: 7월 시행) 그 달 항목을 새로 넣고, 1월 항목의 `pending` 은 '1월에는 그대로' 라는 뜻으로 `decided` 로 바꾼다.
3. milestone 은 `status` 를 바꾸고 `on`·`what`·`checked` 를 고친다. 세부 기준(시행령 숫자)은 법제처 원문으로 확인한 뒤에만 `what` 에 적는다.
4. 변경 이력은 `decided[].on` 으로 저절로 생기므로 `changes.md` 에 손으로 적지 않는다. 글이나 표 모양을 고쳤을 때만 front matter 의 `changelog` 에 한 줄 남긴다.
5. `tests/changes.test.mjs` 는 고치지 않아도 된다(상태 검사는 얼린 자료로 돈다). 새 규칙(새 milestone 종류, 새 상태)을 만들었을 때만 테스트를 더한다.

## 매달 할 일

- GitHub 은 저장소에 60일 동안 활동이 없으면 예약 실행(매일 빌드)을 멈춘다. 한 달에 한 번은 요율 확인일(`checked_on`)을
  고치는 커밋이든 무엇이든 main 에 커밋이 있어야 한다.
- `check_rates_fresh.mjs` 경고(Actions 요약)를 훑어보고, 발표된 값이 있으면 넣는다.

## 광고

- 지금은 자동 광고 스크립트만 실려 있다(`_config.yml` 의 `ads_enabled`). **AdSense 콘솔에서 앵커·전면(vignette) 형식은 꺼 둘 것** — 2026-08 크롬 '위험한 사이트' 경고의 원인이었다.
- 수동 광고 단위(반응형 `in_article`)를 만들어 `_config.yml` 의 `adsense_slots` 에 ID 를 넣으면,
  계산기 결과 아래·본문 중간·홈 아래에 실린다. 2026-11-30 '왈라비 스케치북' 디자인부터 곁단이 없어서 세로형 `sidebar` 자리는
  쓰지 않는다(설정 키와 `ad.html` 의 처리는 남겨 두었다). 그 전까지 약관 제5조는 '광고라고 표시한 칸' 을 말하지 않는다.
  ID 를 채우면 약관 제5조 문장이 바뀌니 `terms.md` 의 `updated` 를 그날로 바꿀 것.
- **자동 광고(페이지 안 광고)는 수동 광고를 넣은 뒤에도 켜 둔다.** `/rates/`, `/about/` 에는
  수동 광고 자리가 없어서, 끄면 그 화면들에는 광고가 하나도 없다. 대신 자동 광고가 입력칸·버튼 사이에 들어오지 않게
  콘솔의 **제외된 영역**을 쓴다 — 광고 › 사이트별 › adk24211.github.io › 수정 › 광고 설정 에서 미리보기를 열고,
  `#calc-work`(계산기 입력칸·좁은 화면의 답 상자·복사/인쇄 버튼)와 `#quick-form`(홈 빠른 계산) 안의 광고 자리를 '제외됨' 으로
  표시한 뒤 '사이트에 적용'. 계산기 한 쪽에서 표시하고 비슷한 페이지에 적용하면 된다.
  두 id 는 `_layouts/calculator.html`·`index.html` 에 고정해 두었다 — 이름을 바꾸면 제외 설정이 조용히 풀린다.
  한계: `.work` 바로 뒤(복사·인쇄 버튼 아래)에 붙는 자동 광고는 이것으로 막지 못하고, CI 는 자동 광고를 잴 수 없다
  (`check_calculators.mjs` 는 수동 광고 자리만 잰다).
- **ads.txt** — 실제로 읽히는 파일은 `adk24211/adk24211.github.io` 저장소의 루트 `ads.txt` 다(크롤러는 호스트 루트만 읽는다).
  이 저장소의 `ads.txt` 는 `/walapp/ads.txt` 로 서빙되어 읽히지 않으니, 게시자 ID 를 바꾸면 두 곳을 함께 바꿀 것.
- 약관·처리방침·404 에는 광고 스크립트를 넣지 않는다(`no_ads: true`).

## 검색엔진 등록

- **Google Search Console** — `_config.yml` 의 `google_site_verification` 으로 소유 확인을 마쳤다.
- **네이버 서치어드바이저** — 2026-11-30 등록 완료. 사이트는 호스트 루트 `https://adk24211.github.io` 로 등록했다.
  - 소유 확인: HTML 태그 방식. 같은 값이 `_config.yml` 의 `naver_site_verification`(모든 페이지 `<head>`)과
    루트 저장소(`adk24211/adk24211.github.io`) `index.html` 에 들어 있다. **둘 중 하나라도 지우면 소유 확인이 풀린다.**
  - 사이트맵 제출: `https://adk24211.github.io/walapp/sitemap.xml`
  - 웹 페이지 수집 요청: `/walapp/`, 계산기 7개, `/walapp/rates/` (9개)
  - 수집 현황은 일주일쯤 뒤 서치어드바이저 › 리포트에서 본다.
- **해마다 1월 1일 요율이 바뀐 뒤** — 네이버 '웹 페이지 수집' 을 바뀐 계산기 주소로 다시 요청한다.
  sitemap 의 `<lastmod>` 는 changelog 날짜로 저절로 바뀐다(`_plugins/lastmod.rb` — planned 줄도 날짜가 지나면 센다).
- (선택) Daum 웹마스터도구 — 루트 robots.txt 에 PIN 주석 줄을 넣는 방식으로 등록할 수 있다.

### 파비콘과 사이트 이름은 루트에서 정해진다

Google 은 사이트 이름과 파비콘을 호스트 단위(`https://adk24211.github.io/`)로 정하고, `/walapp/` 같은 하위 경로의 홈은 쓰지 않는다.
그래서 루트 저장소의 `index.html` 이 파비콘 링크·`og:site_name`·WebSite JSON-LD 를 갖고, `/favicon.ico` 도 루트 저장소에 둔다.
루트 페이지가 `/walapp/` 로 바로 넘기므로 이 저장소의 파비콘도 같은 그림이어야 한다.

- 파비콘: Walapp 왈라비 로고(`docs/design/wallaby-sketchbook/` 의 예전 로고 그대로). `assets/images/favicon.ico`,
  같은 로고로 만든 `favicon-192.png`(투명)·`apple-touch-icon.png`(180px, 종이색 바탕)·`og-wordmark.png`(1200×630).
- 파비콘을 바꾸면 이 저장소의 파일과 루트 저장소의 `favicon.ico` 를 함께 바꾼다.
  루트 저장소도 2026-11-30 에 Walapp 이름(제목·`og:site_name`·WebSite JSON-LD)과 왈라비 `favicon.ico` 로 맞췄다(adk24211.github.io#5).

## 입력값을 밖으로 보내지 않는다 — 지켜야 할 것

- 계산은 브라우저 안에서만 한다. 서버가 없다.
- Google Analytics 에는 경로만 보낸다(`_layouts/default.html` 의 `page_location`·`page_referrer`). '계산하기' 이벤트에는 계산기 이름만 넣는다.
- 공유 주소는 입력값을 `#` 뒤에 담는다(`#` 뒤는 Referer·서버로 가지 않는다). `<head>` 맨 앞의 짧은 스크립트가
  광고·분석 스크립트보다 먼저 값을 꺼내 `window.__walIn` 에 두고 주소창에서 지운다(`?` 뒤의 값도 utm_ 말고는 지운다).
- 이걸 바꾸면 `privacy.md` 를 함께 고쳐야 한다. 페이지가 불러오는 외부 호스트는 `scripts/check_hosts.mjs` 가
  처리방침에 적혀 있는지 검사한다.

## 옛 사이트의 흔적

- `_records/`, `_programs/`, `_data/registry.json` 등 옛 데이터는 전환(PR #92) 뒤 정리 PR 에서 지웠다.
  필요하면 git 기록(PR #92 머지 직전 커밋)에서 꺼낼 수 있다. 옛 운영 문서는 `docs/archive/` 에 있다.
- 옛 파이프라인이 쓰던 저장소 비밀값(공공데이터포털·Groq API 키)은 더 쓰지 않는다. 저장소 Settings → Secrets 에서 지워도 된다.
- 옛 제도 주소는 404 가 되고, 404 화면이 보조금24·복지로와 계산기 목록을 안내한다.
  구직급여 관련 두 쪽만 실업급여 계산기로 옮겼다(`redirects/`).
