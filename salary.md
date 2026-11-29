---
layout: calculator
calc: salary
permalink: /salary/
title: 연봉 실수령액 계산기
title_year: true
h1: 연봉 실수령액 계산기
description: 연봉이나 월급을 넣으면 국민연금·건강보험·장기요양·고용보험과 소득세·지방소득세를 한 줄씩 빼서 월 실수령액을 보여줘요. 소득세는 소득세법 시행령 별표2 간이세액표(2026.2.27 개정)를 그대로 써요.
lede: 4대보험 네 가지와 세금 두 가지가 각각 얼마씩 빠지는지, 급여명세서처럼 한 줄씩 보여줘요.
basis: [pension_rate, pension_band, health, employment, income_tax]
related: [insurance, minimum-wage, severance]
changelog:
  - { date: "2026-11-29", text: "계산기 공개 — 2026년 4대보험 요율, 간이세액표(2026.2.27 개정) 반영" }
  - { date: "2027-01-01", text: "국민연금 10%(근로자 5%) 반영 예정. 2027년 장기요양보험료율은 발표되면 반영해요", planned: true }
basis_text: 소득세법 시행령 별표2(2026.2.27 개정), 4대보험 요율 고시
notes:
- k: 비과세액
  v: 식대(월 20만 원까지), 자가운전보조금(월 20만 원), 6세 이하 자녀 보육수당(월 20만 원)처럼 세금이 붙지 않는 돈이에요. 4대보험과 소득세 모두 이 금액을 뺀 뒤 계산해요.
- k: 공제대상 가족
  v: 본인과, 1년 소득금액이 100만 원 이하인 배우자·부모·자녀예요. 회사에 낸 ‘소득·세액 공제신고서’와 같은 숫자를 넣으면 돼요.
- k: 8~20세 자녀
  v: 간이세액표는 이 나이의 자녀 수만큼 세액을 한 번 더 빼요. 7세 이하 자녀는 가족 수에만 넣어요.
- k: 원천징수 비율
  v: 매달 떼는 소득세를 80·100·120% 중에서 고를 수 있어요(소득세법 시행령 제194조). 1년 세금 총액은 같고, 차이는 연말정산에서 맞춰져요.
limits:
- 상여금·성과급이 나오는 달의 소득세(지급 대상 기간으로 나눠 계산하는 방식)
- 중소기업 취업자 소득세 감면
- 연말정산 환급·추가 납부
- 노조비·사내 대출 상환 같은 회사별 공제
- 작년 소득 기준으로 매긴 국민연금·건강보험료(연봉이 막 오른 경우)
---
{%- assign ex = site.data.examples -%}
{%- assign b = ex.salary.basic -%}
{%- assign n = ex.now -%}

## 이렇게 계산해요

월급에서 빠지는 돈은 여섯 가지예요. 4대보험 넷(국민연금·건강보험·장기요양보험·고용보험)과 세금 둘(소득세·지방소득세)이에요. 회사는 이 금액을 매달 미리 떼고(원천징수) 나머지를 입금해요. 산재보험도 4대보험이지만 회사만 내서 월급에서는 빠지지 않아요.

<ol class="steps">
<li><b>월 급여</b> = 연봉 ÷ 12. 연봉에 퇴직금이 들어 있는 계약이라면 연봉 ÷ 13이 실제 월급에 가까워요.</li>
<li><b>과세 대상 급여</b> = 월 급여 − 비과세액. 식대는 월 {{ ex.meal_nontaxable | manwon }}까지 비과세예요. 자가운전보조금(월 20만 원), 6세 이하 자녀 보육수당(월 20만 원)도 회사가 그 이름으로 지급할 때만 비과세가 돼요. 4대보험과 소득세는 모두 이 금액을 기준으로 해요.</li>
<li><b>국민연금</b> = 기준소득월액 × {{ n.pension_employee_ppm | ppm_pct }}. 기준소득월액은 과세 대상 급여에서 천 원 미만을 버린 금액이고, 상한과 하한이 있어요. 지금 상한은 {{ n.pension_ceiling | manwon }}이라 월급이 그보다 많아도 국민연금은 더 늘지 않아요.</li>
<li><b>건강보험</b> = 과세 대상 급여 × {{ n.health_employee_ppm | ppm_pct }}(전체 {{ n.health_ppm | ppm_pct }}의 절반). 나머지 절반은 회사가 내요.</li>
<li><b>장기요양보험</b> = 건강보험료 × (장기요양보험료율 {{ n.ltc_ppm | ppm_pct }} ÷ 건강보험료율). 건강보험료의 {{ n.ltc_of_health_pct }}%예요.</li>
<li><b>고용보험</b> = 과세 대상 급여 × {{ n.employment_employee_ppm | ppm_pct }}.</li>
<li><b>소득세</b> = 근로소득 간이세액표에서 과세 대상 급여와 공제대상 가족 수가 만나는 칸의 금액. 8~20세 자녀가 있으면 1명 {{ n.child_one | comma }}원, 2명 {{ n.child_two | comma }}원을 빼고, 3명부터는 1명당 {{ n.child_extra | comma }}원씩 더 빼요.</li>
<li><b>지방소득세</b> = 소득세 × {{ site.data.rates.income_tax.local_tax_ratio_pct }}%.</li>
</ol>

보험료와 세금은 모두 10원 미만을 버려요. 그래서 손으로 계산하면 몇 원씩 차이가 날 수 있는데, 위 계산기는 회사 급여 프로그램과 같은 방식으로 버려요.

## 연봉별 실수령액 <small>{{ ex.label }} 기준</small>

비과세 식대 {{ ex.meal_nontaxable | manwon }}, 공제대상 가족 1명(본인), 8~20세 자녀 없음으로 계산했어요.

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">연봉</th><th scope="col">월 급여</th><th scope="col">4대보험</th><th scope="col">소득세·지방세</th><th scope="col">월 실수령액</th></tr></thead>
<tbody>
{%- for r in ex.salary.by_annual %}
<tr><th scope="row">{{ r.annual | divided_by: 10000 | comma }}만 원</th><td>{{ r.monthly | comma }}</td><td>{{ r.pension | plus: r.health | plus: r.ltc | plus: r.employment | comma }}</td><td>{{ r.incomeTax | plus: r.localTax | comma }}</td><td><b>{{ r.net | comma }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>

연봉이 오를수록 실수령액이 덜 오르는 이유는 소득세 때문이에요. 연봉 3,000만 원에서 4,000만 원으로 1,000만 원 오르면 한 달 실수령액은 {{ ex.salary.by_annual[3].net | minus: ex.salary.by_annual[1].net | manwon }} 늘어요. 월 급여가 약 83만 원 오르는 것에 비해 적은데, 그 차이의 대부분이 소득세예요.

{% include ad.html slot="in_article" %}

## 가족 수가 바꾸는 것은 소득세뿐이에요

같은 월급 300만 원(비과세 20만 원)이라도 공제대상 가족이 많으면 소득세가 줄어요. 4대보험은 가족 수와 상관없어요.

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">가족 구성</th><th scope="col">간이세액표 금액</th><th scope="col">자녀 공제</th><th scope="col">소득세</th><th scope="col">월 실수령액</th></tr></thead>
<tbody>
{%- for f in ex.salary.family_300 %}
<tr><th scope="row">{{ f.label }}</th><td>{{ f.tableAmount | comma }}</td><td>{% if f.childCredit > 0 %}−{{ f.childCredit | comma }}{% else %}0{% endif %}</td><td>{{ f.incomeTax | comma }}</td><td><b>{{ f.net | comma }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>

공제대상 가족은 연말정산 때 기본공제를 받을 사람이에요. 본인도 1명으로 세요. 배우자와 부양가족은 1년 소득금액이 100만 원 이하(근로소득만 있다면 총급여 500만 원 이하)일 때 넣을 수 있고, 부모님은 만 60세 이상, 자녀는 만 20세 이하라는 나이 조건도 있어요. 장애인은 나이 조건이 없어요.

## 원천징수 비율 80% · 100% · 120%

회사에 신청하면 매달 떼는 소득세를 간이세액표 금액의 80%나 120%로 바꿀 수 있어요(소득세법 시행령 제194조). 1년 동안 내야 할 세금이 바뀌는 건 아니에요. 매달 덜 떼면 연말정산 때 덜 돌려받거나 더 내고, 더 떼면 그만큼 더 돌려받아요.

## 실제 월급이 계산기와 다를 때

- **연봉에 퇴직금이 포함된 계약** — 연봉 ÷ 13을 월급으로 넣어 보세요.
- **보험료 기준이 작년 소득인 경우** — 국민연금은 매년 7월에 전년도 소득으로 기준소득월액이 바뀌고, 건강보험은 매년 4월에 전년도 보수로 정산해요. 연봉이 오른 직후에는 보험료가 예전 기준으로 빠질 수 있어요.
- **상여금이 나오는 달** — 상여금 달의 소득세는 지급 대상 기간으로 나눠 계산하는 별도 방식이 있어요. 이 계산기는 매달 같은 금액을 받는 경우를 계산해요.
- **중소기업 취업자 소득세 감면** — 청년(만 15~34세) 등이 중소기업에 취업하면 5년간 소득세의 90%(연 200만 원 한도)를 감면받을 수 있어요. 감면 신청을 했다면 소득세가 이 계산기보다 훨씬 적게 빠져요.
- **입사·퇴사한 달, 노조비·사내대출 상환 같은 회사별 공제**도 계산에 들어 있지 않아요.
