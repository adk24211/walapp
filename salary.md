---
layout: calculator
calc: salary
permalink: /salary/
title: 연봉 실수령액 계산기·실수령액표
title_year: true
h1: 연봉 실수령액 계산기
description: 연봉이나 월급을 넣으면 국민연금·건강보험·장기요양·고용보험과 소득세·지방소득세를 한 줄씩 빼서 월 실수령액을 보여줘요. 소득세는 소득세법 시행령 별표 2 간이세액표(2026.2.27 개정)를 그대로 써요.
lede: 4대보험 네 가지와 세금 두 가지가 각각 얼마씩, 어떤 식으로 빠지는지 한 줄씩 보여줘요.
basis: [pension_rate, pension_band, health, employment, income_tax]
related: [insurance, minimum-wage, severance]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 4대보험 요율, 간이세액표(2026.2.27 개정) 반영" }
  - { date: "2026-11-30", text: "2027년 장기요양보험료율 0.9994% 반영(‘2027년 1월부터’로 계산할 때), 6세 이하 보육수당 비과세를 자녀 1명당으로 고침" }
  - { date: "2026-11-30", text: "자녀세액공제 설명에 2017년생 제외(소득세법 부칙 제2조)를 더함" }
  - { date: "2026-11-30", text: "장기요양 줄의 근거를 반올림한 비율 대신 두 요율로 표시" }
  - { date: "2027-01-01", text: "국민연금 10%(근로자 5%)·장기요양 0.9994%가 기본값이 돼요", planned: true }
basis_text: 소득세법 시행령 별표 2(2026.2.27 개정), 4대보험 요율 고시
notes:
- k: 비과세액
  v: 식대(월 20만 원까지), 6세 이하 자녀 보육수당(자녀 1명당 월 20만 원, 2026년 지급분부터), 자가운전보조금(월 20만 원)처럼 세금이 붙지 않는 돈이에요. 회사가 그 항목으로 따로 줄 때만 해당해요. 4대보험과 소득세 모두 이 금액을 뺀 뒤 계산해요.
- k: 공제대상 가족
  v: 본인과, 1년 소득금액이 100만 원 이하인 배우자·부모·자녀예요. 회사에 낸 ‘소득·세액 공제신고서’와 같은 숫자를 넣으면 돼요.
- k: 8~20세 자녀
  v: 간이세액표 금액에서 이 나이 자녀 수에 따라 정해진 금액을 더 빼요. 7세 이하 자녀는 가족 수에만 넣어요.
- k: 원천징수 비율
  v: 매달 떼는 소득세를 80·100·120% 중에서 고를 수 있어요(소득세법 시행령 제194조). 1년 세금 총액은 같고, 차이는 연말정산에서 맞춰져요.
limits:
- 상여금·성과급이 나오는 달의 소득세(지급 대상 기간으로 나눠 계산하는 방식)
- 중소기업 취업자 소득세 감면
- 연말정산 환급·추가 납부
- 노조비·사내 대출 상환 같은 회사별 공제
- 작년 소득을 기준으로 매긴 국민연금·건강보험료(연봉이 막 오른 경우)
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign r = ex.raise_30_40 -%}

## 무엇이 어떤 기준으로 빠지나요 {#rules}

월급에서는 [4대보험]({{ '/insurance/' | relative_url }}) 네 가지와 세금 두 가지가 빠져요. 회사가 매달 미리 떼고(원천징수) 나머지를 입금해요. 산재보험도 4대보험이지만 회사만 내서 월급에서는 빠지지 않아요.

{% comment %} 시안(docs/design/wallaby-sketchbook/salary.html)의 '큰 요율 메모' 여섯 개. 요율은 모두 자료에서 읽는다. {% endcomment %}
<dl class="rates">
<div><dt><span class="rate">{{ n.pension_employee_ppm | ppm_pct }}</span>국민연금</dt><dd>기준소득월액에 곱해요. 과세 대상에서 천 원 미만을 버리고 <span class="nw">{{ n.pension_floor | manwon }}~{{ n.pension_ceiling | manwon }}</span> 사이로 맞춘 값이에요.<cite>국민연금법 제88조</cite></dd></div>
<div><dt><span class="rate">{{ n.health_employee_ppm | ppm_pct }}</span>건강보험</dt><dd>과세 대상에 곱해요. 전체 <span class="nw">{{ n.health_ppm | ppm_pct }}를</span> 회사와 반씩 내요.<cite>국민건강보험법 시행령 제44조</cite></dd></div>
<div><dt><span class="rate">{{ n.ltc_of_health_pct }}%</span>장기요양보험</dt><dd>월급이 아니라 방금 구한 건강보험료에 곱해요. 이 값은 <span class="nw">{{ n.ltc_ppm | ppm_pct }} ÷ {{ n.health_ppm | ppm_pct }}를</span> 반올림한 것이라, 그대로 곱하면 끝자리가 다를 수 있어요.<cite>노인장기요양보험법</cite></dd></div>
<div><dt><span class="rate">{{ n.employment_employee_ppm | ppm_pct }}</span>고용보험</dt><dd>과세 대상에 곱해요.<cite>고용보험료징수법 시행령 제12조</cite></dd></div>
<div><dt><span class="rate rate-word">표</span>소득세</dt><dd>식으로 계산하지 않고, 간이세액표에서 과세 대상과 가족 수가 만나는 칸을 그대로 읽어요.<cite>소득세법 시행령 별표 2</cite></dd></div>
<div><dt><span class="rate">{{ site.data.rates.income_tax.local_tax_ratio_pct }}%</span>지방소득세</dt><dd>소득세에 곱해요.<cite>지방세법</cite></dd></div>
</dl>

모든 보험료와 세금은 10원 미만을 버려요. 4대보험은 4대사회보험 정보연계센터 모의계산과 같은 순서로 끝수를 버려서, 위의 계산 과정을 손으로 다시 해 보면 같은 금액이 나와요.

과세 대상은 월 급여에서 비과세액을 뺀 금액이에요. 식대는 월 {{ ex.meal_nontaxable | manwon }}까지, 6세 이하 자녀 보육수당은 2026년부터 자녀 1명당 월 20만 원까지 비과세예요. 자가운전보조금(월 20만 원)은 본인 명의 차량을 직접 운전해 회사 일에 쓰고 출장비를 따로 받지 않을 때만 비과세예요. 어느 것이든 회사가 그 항목으로 지급해야 해요.

## 연봉 실수령액표 <small>{{ ex.label }} 기준</small> {#table}

비과세 식대 {{ ex.meal_nontaxable | manwon }}, 공제대상 가족 1명(본인), 8~20세 자녀 없음으로 계산했어요.

{% comment %}
  '내 줄' 형광펜: 위 계산기에서 계산한 연봉(월급)과 같은 줄. 빌드 때는 기본값(연봉 4,000만 원) 줄에 칠해 두고,
  계산할 때마다 app.mjs 가 data-annual·data-monthly 와 실수령액(data-net)이 모두 같은 줄을 찾아 옮긴다(가족 수·비과세 등이 표의 가정과 다르면 칠하지 않는다). 표에 없는 금액이면 지우고 안내도 숨긴다.
  넓은 화면은 표 오른쪽 여백의 손글씨 메모, 좁은 화면은 표 위 한 줄로 알린다(둘 다 눈으로 보는 표시라 aria-hidden,
  낭독기에는 그 칸에 숨은 글로 알린다).
{% endcomment %}
<p class="mine-cue" aria-hidden="true">형광펜 칠한 줄이 위에서 계산한 연봉이에요.</p>

<div class="table-wrap has-mine" role="region" aria-label="연봉별 실수령액 표" tabindex="0">
<table class="num-table sticky-first" id="pay-table">
<thead><tr><th scope="col">연봉</th><th scope="col">월 급여</th><th scope="col">4대보험</th><th scope="col">소득세·지방세</th><th scope="col">월 실수령액</th></tr></thead>
<tbody>
{%- for row in ex.salary.by_annual %}
{%- assign mine = false %}{% if row.annual == ex.salary.basic.annual %}{% assign mine = true %}{% endif %}
<tr data-annual="{{ row.annual }}" data-monthly="{{ row.monthly }}" data-net="{{ row.net }}"{% if mine %} class="is-mine"{% endif %}><th scope="row">{{ row.annual | manwon }}</th><td>{{ row.monthly | comma }}</td><td>{{ row.pension | plus: row.health | plus: row.ltc | plus: row.employment | comma }}</td><td>{{ row.incomeTax | plus: row.localTax | comma }}</td><td><b>{{ row.net | comma }}</b>{% if mine %}<span class="mine-note"><span class="vh">, 위에서 계산한 연봉</span><span class="margin-note hand-note" aria-hidden="true"><svg class="hand-arrow-l" viewBox="0 0 60 30" focusable="false"><path d="M58 20 C 44 26, 22 24, 6 14 M 14 8 L 5 14 L 13 21"/></svg>위에서 계산한 연봉</span></span>{% endif %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

연봉이 3,000만 원에서 4,000만 원으로 오르면 월 급여는 {{ r.gross | manwon }} 늘지만 실수령액은 {{ r.net | manwon }} 늘어요. 차이 {{ r.gap | manwon }} 가운데 4대보험이 {{ r.ins | manwon }}, 소득세·지방소득세가 {{ r.tax | manwon }}이에요. 4대보험은 월급에 거의 비례해서 늘고, 소득세는 월급이 많을수록 더 가파르게 늘어요. 그래서 연봉이 높을수록 오른 금액 가운데 손에 남는 몫이 줄어요.

같은 연봉이라도 요율이 바뀌는 새해에는 이 표의 실수령액이 달라져요. {% if site.data.changes.salary.lines.size > 0 %}연봉별로 매달 얼마나 달라지는지와 {% endif %}값마다 확정됐는지 아직 정해지지 않았는지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 정리해 두었어요.

## 가족 수에 따라 달라지는 건 소득세뿐이에요 {#family}

같은 월급 300만 원(비과세 20만 원)이라도 공제대상 가족이 많으면 소득세가 줄어요. 4대보험은 가족 수와 상관없어요.

<div class="table-wrap" role="region" aria-label="가족 수별 소득세 표" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">가족 구성</th><th scope="col">간이세액표 금액</th><th scope="col">자녀 공제</th><th scope="col">소득세</th><th scope="col">월 실수령액</th></tr></thead>
<tbody>
{%- for f in ex.salary.family_300 %}
<tr><th scope="row">{{ f.label }}</th><td>{{ f.tableAmount | comma }}</td><td>{% if f.childCredit > 0 %}−{{ f.childCredit | comma }}{% else %}0{% endif %}</td><td>{{ f.incomeTax | comma }}</td><td><b>{{ f.net | comma }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>

공제대상 가족은 연말정산 때 기본공제를 받을 사람이에요. 배우자와 부양가족은 1년 소득금액이 100만 원 이하(근로소득만 있다면 총급여 500만 원 이하)일 때 넣을 수 있고, 부모님은 만 60세 이상, 자녀는 만 20세 이하라는 나이 조건도 있어요. 장애인은 나이 조건이 없어요.

8~20세 자녀가 있으면 간이세액표 금액에서 1명 {{ n.child_one | comma }}원, 2명 {{ n.child_two | comma }}원을 빼고, 3명 이상이면 {{ n.child_two | comma }}원에 2명을 넘는 1명마다 {{ n.child_extra | comma }}원을 더해서 빼요(3명이면 {{ n.child_two | plus: n.child_extra | comma }}원). 다만 연말정산의 자녀세액공제는 나이 기준이 2026년 귀속 9세 이상, 2027년 귀속 10세 이상으로 올라갔고, 2017년에 태어난 자녀는 2029년 귀속분까지 빠져요(소득세법 2026.4.21 개정, 부칙 제2조). 그래서 2026~2029년 귀속분은 2016년 이전에 태어난 자녀만 받아요. 매달 떼는 세금은 8세부터 줄어드니, 8세 이상 자녀 가운데 2017년 이후에 태어난 자녀가 있다면 그만큼 연말정산 때 조금 더 낼 수 있어요.

{% include ad.html slot="in_article" %}

## 원천징수 비율 80%, 100%, 120% {#ratio}

회사에 신청하면 매달 떼는 소득세를 간이세액표 금액의 80%나 120%로 바꿀 수 있어요(소득세법 시행령 제194조). 1년 동안 내야 할 세금이 바뀌는 건 아니에요. 매달 덜 떼면 연말정산 때 덜 돌려받거나 더 내고, 더 떼면 그만큼 더 돌려받아요.

## 실제 월급이 계산기와 다를 때 {#differ}

<div class="table-wrap" role="region" aria-label="계산기와 실제 월급이 다른 경우" tabindex="0">
<table class="num-table case-table">
<thead><tr><th scope="col">이런 경우</th><th scope="col" class="txt">이렇게 달라요</th></tr></thead>
<tbody>
<tr><th scope="row">연봉에 퇴직금이 들어 있는 계약</th><td class="txt">연봉 ÷ 13을 월급으로 넣어 보세요. 다만 퇴직금을 월급에 나눠 주는 약정은 원칙적으로 퇴직금으로 인정되지 않아서, 그만둘 때 퇴직금을 따로 청구할 수 있어요(대법원 2010.5.20 선고 2007다90760 전원합의체).</td></tr>
<tr><th scope="row">연봉이 막 올랐을 때</th><td class="txt">국민연금은 매년 7월에 전년도 소득으로 기준소득월액이 바뀌고, 건강보험은 매년 4월에 전년도 보수로 정산해요. 그 사이에는 보험료가 예전 기준으로 빠질 수 있어요.</td></tr>
<tr><th scope="row">상여금이 나오는 달</th><td class="txt">상여금 달의 소득세는 지급 대상 기간으로 나눠 계산하는 별도 방식이 있어요. 이 계산기는 매달 같은 금액을 받는 경우를 계산해요.</td></tr>
<tr><th scope="row">중소기업 취업자 소득세 감면</th><td class="txt">청년(만 15~34세)은 5년간 90%, 60세 이상·장애인·경력단절 근로자는 3년간 70%(모두 연 200만 원 한도)를 감면받아요. 2026년 12월 31일까지 중소기업에 취업한 경우이고, 기한을 늘리는 개정안은 국회에서 심의 중이에요. 감면을 신청했다면 소득세가 이 계산보다 훨씬 적게 빠져요.</td></tr>
<tr><th scope="row">입사·퇴사한 달, 회사별 공제</th><td class="txt">일할 계산, 노조비, 사내 대출 상환 같은 금액은 계산에 들어 있지 않아요.</td></tr>
</tbody>
</table>
</div>

## 자주 묻는 것 {#faq}

### 연봉 4,000만 원이면 한 달에 얼마 받아요?
{{ ex.label }} 요율로 비과세 식대 20만 원, 가족 1명이면 월 {{ ex.salary.basic.net | manwon }}이에요. 4대보험으로 {{ ex.salary.basic.pension | plus: ex.salary.basic.health | plus: ex.salary.basic.ltc | plus: ex.salary.basic.employment | manwon }}, 세금으로 {{ ex.salary.basic.incomeTax | plus: ex.salary.basic.localTax | manwon }}이 빠져요.

### 급여명세서와 몇십 원이 달라요
회사가 신고한 보수월액이 실제 월급과 다르거나(수당 변동, 전년도 기준), 비과세 항목이 다를 때 생겨요. 계산 과정에서 어느 줄이 다른지 명세서와 한 줄씩 맞춰 보면 찾을 수 있어요.

### 비과세 식대를 0으로 두면 어떻게 돼요?
과세 대상이 20만 원 늘어서 4대보험과 소득세가 함께 늘어요. 회사가 식대를 따로 주지 않는다면 0으로 넣는 게 맞아요.
