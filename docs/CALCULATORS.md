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
| 입력칸 | `_includes/calc/form-*.html` |
| 화면 | `_layouts/calculator.html`, `assets/css/site.css` |

## 검사 (하나라도 실패하면 배포하지 않는다)

| 검사 | 무엇을 막나 |
|---|---|
| `node --test tests/*.test.mjs` | 4대보험이 정보연계센터 모의계산 96건과 1원이라도 다르면 / 간이세액표가 원문 PDF 와 다르면 / 퇴직금·연차·실업급여·최저임금 계산식이 틀리면 |
| `tests/verification.test.mjs`(위와 함께 돈다) | `_data/verification.json` 이 지금 자료·엔진으로 다시 만든 것과 다르면(낡은 검산 기록) / 대조한 것이 하나라도 다르면 / `income_tax.tables` 의 어느 표든 원문의 구간·1,000만 원 초과 계산식·자녀 세액공제가 데이터와 다르면 / `law-cases.json` 의 손계산 답을 엔진이 못 내면 / 발표 전 값(provisional)에 기대는 답에 '발표 전' 표시가 없으면 / `calculators.yml` 의 '검산 방법' 에 건수를 손으로 적었거나 레이아웃이 채우지 않는 자리표시가 있으면 |
| `scripts/check_calculators.mjs` | 화면 금액 ≠ 엔진 금액, 미리 그린 명세서 ≠ 다시 그린 명세서, 오류 문구 누락, 광고가 입력칸·버튼에서 150px 안, 모바일에서 답이 버튼에서 먼 경우 |
| `scripts/check_layout.mjs` | 4폭(1440·768·390·320)에서 가로 넘침, 화면 밖 요소, 어절 중간 줄바꿈 |
| `scripts/check_contrast.mjs` | 라이트·다크에서 WCAG AA 미달 글자 |
| `scripts/check_seo.mjs` | title 중복·연도 누락, description 누락·길이, canonical, h1 개수 |
| `scripts/check_inline_js.mjs` | 인라인 스크립트 문법 오류 |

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
- [ ] **2027년 건강보험 보수월액 상·하한** — 발표되면(지금은 2026년 값, provisional)
      · `rates.md` 건강보험 절의 보험료 상한 문장(9,183,480원/4,591,730원)도 새 고시 값으로 고친다
- [ ] **2027년 고용보험료율** — 근로자 0.9%→1.0% 인상 추진 중. 시행령이 바뀌면 `employment` 2027-01 항목을 고친다(provisional)
- [ ] **2027년 구직급여 상한액** — 하한(68,480원)이 지금 상한(68,100원)보다 높아 법대로 하한을 쓰는 중.
      상한을 하한의 103% 로 바꾸는 개편안이 추진 중(provisional)
- [ ] 2027년 7월 국민연금 기준소득월액 상·하한 — 2027년 상반기 발표
- [ ] **시간 단위 연차 시행령**(2027.6.10 시행) — 시간 단위·연간 한도가 정해지면 연차 계산기 입력(쓴 시간)과 안내를 고친다
- [ ] **2027년 요율로 4대보험 모의계산 결과 받기** — 1월 1일부터 /verification/ 은 '2027년 1월 요율로 받은 공식 모의계산 자료는 아직 없어요' 라고 적는다.
      4insure.or.kr 은 이 컨테이너에서 접속할 수 없으니 사람이 받아 fixture 로 넣는다(위 '해마다 할 일' 4번).
      `law-cases.json` 의 2027년 실업급여 예시(하한이 상한보다 큼)도 2027년 상한액이 정해지면 다시 푼다.
      그때까지 /verification/ 의 그 줄에는 rates.json 의 `provisional_what` 으로 만든 '발표 전' 한 줄이 저절로 붙는다.
      상한액을 넣으면(provisional 해제) 엔진 답이 바뀌어 검사가 실패하니, 그때 손으로 다시 풀어 `expect` 를 고친다
- [ ] **고용보험 가입 기준 '월 보수 80만 원'** — 법(2026.3.17 개정)은 보수 기준으로 바꾸는 것까지 정했고, 80만 원은
      시행령 개정안 입법예고(2026.7.10~8.19) 단계다. 시행령이 공포되면 `insurance.md` 의 '가입 대상이 바뀌는 2027년'
      문장을 확정 표현으로 되돌리고 근거(시행령 조문)를 적는다

연습: `node scripts/calc/build_examples.mjs 2027-01` 로 2027년 1월 빌드를 미리 만들어 보고,
`bundle exec jekyll build -d _site_check --future` 뒤 계산기 페이지의 문장이 자연스러운지 본다. 끝나면 인자 없이 다시 돌려 되돌린다.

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
