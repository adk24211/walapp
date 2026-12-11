---
layout: page
permalink: /rates/
title: 연도별 4대보험 요율·최저임금, 계산 기준과 출처
h1: 계산 기준과 출처
description: Walapp 계산기가 쓰는 2025~2028년 4대보험 요율, 국민연금 기준소득월액, 최저임금, 구직급여 상한액, 근로소득 간이세액표의 근거 법령과 확인한 자료, 그리고 계산이 맞는지 어떻게 확인하는지 적어 둔 페이지예요.
lede: 모든 계산기는 이 페이지에 적힌 값으로만 계산해요. 값마다 근거 법령과, 운영자가 그 값을 확인한 자료를 함께 적었어요.
# 맨 위 '지금 쓰는 값' 표만 펼쳐 두고, 기간별 표·근거는 항목마다 접는 칸(_layouts/page.html, 2026-12-11 '단순한 구성으로')
fold: true
---
{%- assign R = site.data.rates -%}
{%- assign ex = site.data.examples -%}
{%- assign vins = site.data.verification.insurance -%}
{%- assign min_cases = site.data.verification.law.cases | where: "calc", "minimum" -%}

{%- assign N = ex.now -%}
{%- capture est %} <small class="est">(예상)</small>{% endcapture -%}
<p class="meta-line">마지막으로 값을 확인한 날은 <time datetime="{{ R.checked_on }}">{{ R.checked_on | kdate }}</time>이고, 지금 계산기는 {{ ex.label }} 값을 써요.</p>

{%- comment -%}
  지금 쓰는 값 — 이 달(빌드한 달)에 계산기가 쓰는 값만 한 표에. 숫자는 모두 _data/examples.json 의 now(build_examples.mjs 가
  rates.json 에서 이 달 값을 고른 것). 기간별 값·근거·확인한 자료는 아래 항목마다의 접는 칸에 있다.
  발표 전 값으로 계산하는 값은 '(예상)', 정했지만 공포 전인 값은 '(공포 전)' — 칸(필드) 단위(build_examples.mjs 의 fieldEst·fieldStage).
  /changes/ 의 상태와 같은 말이어야 한다(건강보험 2027-01: 요율은 정해짐, 장기요양은 공포 전, 보험료 상·하한만 발표 전).
{%- endcomment %}
<div class="table-wrap">
<table class="num-table now-table">
<caption class="vh">{{ ex.label }}에 계산기가 쓰는 값</caption>
<thead><tr><th scope="col">항목</th><th scope="col" class="txt">{{ ex.label }}에 쓰는 값</th></tr></thead>
<tbody>
<tr><th scope="row"><a href="#pension">국민연금</a></th><td class="txt">{{ N.pension_total_ppm | ppm_pct }}, 근로자 {{ N.pension_employee_ppm | ppm_pct }}{% if N.pension_provisional %}{{ est }}{% endif %} <small>기준소득월액 <span class="nw">{{ N.pension_floor | won }}~{{ N.pension_ceiling | won }}</span>{% if N.pension_band_provisional %}(예상){% endif %}</small></td></tr>
<tr><th scope="row"><a href="#health">건강보험</a></th><td class="txt">{{ N.health_ppm | ppm_pct }}, 근로자 {{ N.health_employee_ppm | ppm_pct }}{% if N.health_provisional %}{{ est }}{% endif %} <small>장기요양 {{ N.ltc_ppm | ppm_pct }}{% if N.ltc_provisional %}(예상){% elsif N.ltc_stage %}(공포 전){% endif %}, 보험료 하한·상한 <span class="nw">{{ N.health_premium_floor | won }}~{{ N.health_premium_ceiling | won }}</span>{% if N.health_band_provisional %}(예상){% endif %}</small></td></tr>
<tr><th scope="row"><a href="#employment">고용보험</a></th><td class="txt">근로자 {{ N.employment_employee_ppm | ppm_pct }}{% if N.employment_provisional %}{{ est }}{% endif %}</td></tr>
<tr><th scope="row"><a href="#minimum">최저임금</a></th><td class="txt">시급 {{ N.min_wage | won }}{% if N.min_wage_assumed %}{{ est }}{% endif %} <small>월 {{ N.min_monthly_40h | won }}({{ R.monthly_standard_hours }}시간)</small></td></tr>
<tr><th scope="row"><a href="#withholding">간이세액표</a></th><td class="txt">{{ N.tax_table_from | kym }} 원천징수분부터 쓰는 표</td></tr>
<tr><th scope="row"><a href="#unemployment">구직급여</a></th><td class="txt">하루 상한 {{ N.unemployment_cap | won }}{% if N.unemployment_cap_provisional %}{{ est }}{% endif %} <small>하한 {{ N.unemployment_floor_8h | won }}(하루 8시간)</small></td></tr>
</tbody>
</table>
</div>
{%- assign any_est = false -%}
{%- if N.pension_provisional or N.pension_band_provisional or N.health_provisional or N.ltc_provisional or N.health_band_provisional or N.employment_provisional or N.min_wage_assumed or N.unemployment_cap_provisional %}{% assign any_est = true %}{% endif -%}
{%- if any_est or N.ltc_stage %}
<p class="table-cap">{% if any_est %}(예상)은 아직 발표되지 않아 지금 값으로 계산하는 값이에요. {% endif %}{% if N.ltc_stage %}(공포 전)은 정해졌지만 {{ N.ltc_stage }}인 값이에요. 계산기는 정해진 값으로 계산해요. {% endif %}자세한 것은 그 항목의 표에 있어요.</p>
{%- endif %}

## 국민연금 {#pension}

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">적용</th><th scope="col">보험료율</th><th scope="col">근로자</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for p in R.pension_rate %}
<tr{% if p.provisional %} class="provisional"{% endif %}><th scope="row">{{ p.from | dotdate }}부터</th><td data-k="보험료율">{{ p.total_ppm | ppm_pct }}</td><td data-k="근로자">{{ p.total_ppm | divided_by: 2 | ppm_pct }}</td><td data-k="근거" class="txt">{{ p.basis }}{% include source-links.html p=p %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">적용</th><th scope="col">기준소득월액 하한</th><th scope="col">상한</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for p in R.pension_band %}
<tr><th scope="row">{{ p.from | dotdate }}부터</th><td data-k="기준소득월액 하한">{{ p.floor | won }}</td><td data-k="상한">{{ p.ceiling | won }}</td><td data-k="근거" class="txt">{{ p.basis }}{% include source-links.html p=p %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

국민연금 보험료율은 2025년 국민연금법 개정으로 2026년 9.5%부터 해마다 0.5%포인트씩 올라 2033년에 13%가 돼요. 표에는 2028년분까지 넣어 두었어요. 기준소득월액 상·하한은 매년 7월에 바뀌어서, 2027년 7월부터의 값은 발표되면 넣을게요.

이 값으로 계산하기: [연봉 실수령액]({{ '/salary/' | relative_url }}) · [4대보험]({{ '/insurance/' | relative_url }})

## 건강보험과 장기요양보험 {#health}

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">적용</th><th scope="col">건강보험료율</th><th scope="col">장기요양보험료율</th><th scope="col">건강보험료 하한</th><th scope="col">상한</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for p in R.health %}
<tr{% if p.provisional %} class="provisional"{% endif %}><th scope="row">{{ p.from | dotdate }}부터</th><td data-k="건강보험료율">{{ p.rate_ppm | ppm_pct }}</td><td data-k="장기요양보험료율">{{ p.ltc_ppm | ppm_pct }}</td><td data-k="건강보험료 하한">{{ p.premium_floor | won }}</td><td data-k="상한">{{ p.premium_ceiling | won }}</td><td data-k="근거" class="txt">{% if p.provisional %}<b>아직 정해지지 않은 값({{ p.provisional_what }})</b>. 근거: {% endif %}{{ p.basis }}{% include source-links.html p=p %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

{%- assign hmock = site.data.verification.insurance.intentional | first %}
건강보험료 하한·상한은 고시가 정한 직장가입자 보수월액보험료(근로자·회사 합계)예요. 월 보수 × 요율로 구한 보험료를 이 사이로 맞춘 뒤 회사와 반씩 나눠서, {{ ex.label }} 근로자 몫은 {{ ex.now.health_employee_floor | won }}~{{ ex.now.health_employee_ceiling | won }}이에요. 월 보수로 따지면 {{ ex.now.health_pay_floor | won }} 이하이거나 {{ ex.now.health_pay_ceiling | won }} 이상일 때 여기에 걸리는데, 이 보수월액은 고시에 적힌 금액이 아니라 보험료 상·하한을 요율로 나눠 거꾸로 계산한 값이에요.{% if hmock %} 4대사회보험 정보연계센터 모의계산은 상한 구간의 근로자 몫을 {{ hmock.official | won }}으로 내지만, Walapp은 고시대로 {{ hmock.walapp | won }}으로 계산해요([검산 기록]({{ '/verification/#insurance' | relative_url }})).{% endif %}

이 값으로 계산하기: [연봉 실수령액]({{ '/salary/' | relative_url }}) · [4대보험]({{ '/insurance/' | relative_url }})

## 고용보험 {#employment}

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">적용</th><th scope="col">실업급여 근로자</th><th scope="col">회사</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for p in R.employment %}
<tr{% if p.provisional %} class="provisional"{% endif %}><th scope="row">{{ p.from | dotdate }}부터</th><td data-k="실업급여 근로자">{{ p.employee_ppm | ppm_pct }}</td><td data-k="회사">{{ p.employee_ppm | ppm_pct }}</td><td data-k="근거" class="txt">{% if p.provisional %}<b>아직 정해지지 않은 값({{ p.provisional_what }})</b>. 근거: {% endif %}{{ p.basis }}{% include source-links.html p=p %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

회사만 내는 고용안정·직업능력개발 보험료율은 회사 규모에 따라 달라요.

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">회사 규모</th><th scope="col">근로자</th><th scope="col">회사</th></tr></thead>
<tbody>
{%- for s in R.employer_stability_ppm %}
<tr><th scope="row">{{ s[1].label }}</th><td>없음</td><td>{{ s[1].ppm | ppm_pct }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

이 값으로 계산하기: [연봉 실수령액]({{ '/salary/' | relative_url }}) · [4대보험]({{ '/insurance/' | relative_url }})

## 최저임금 {#minimum}

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">연도</th><th scope="col">시급</th><th scope="col">월급(209시간)</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for m in R.minimum_wage %}
<tr><th scope="row">{{ m.year }}년</th><td data-k="시급">{{ m.hourly | won }}</td><td data-k="월급(209시간)">{{ m.hourly | times: R.monthly_standard_hours | won }}</td><td data-k="근거" class="txt">{{ m.basis }}{% include source-links.html p=m %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

이 값으로 계산하기: [최저임금 월급]({{ '/minimum-wage/' | relative_url }}) · [주휴수당]({{ '/weekly-holiday-pay/' | relative_url }})

## 근로소득 간이세액표 {#withholding}

{%- for t in R.income_tax.tables %}
{%- assign T = site.data[t.data] %}
<p>{{ t.from | kym }}부터: {{ t.basis }}{% include source-links.html p=t %} 월급여 {{ T.rows.first[0] | times: 1000 | won }}부터 10,000,000원까지 {{ T.rows.size }}개 구간을 원문 그대로 옮겼고, 10,000,000원 초과분은 원문 표 끝에 적힌 계산식을 따라요.</p>
{%- endfor %}

8~20세 자녀 세액공제: 1명 {{ R.income_tax.child_credit.last.one | won }}, 2명 {{ R.income_tax.child_credit.last.two | won }}, 3명 이상은 2명 초과 1명당 {{ R.income_tax.child_credit.last.per_extra | won }}을 더해요({{ R.income_tax.child_credit.last.basis }}). 지방소득세는 소득세의 {{ R.income_tax.local_tax_ratio_pct }}%예요.

이 값으로 계산하기: [연봉 실수령액]({{ '/salary/' | relative_url }})

## 구직급여(실업급여) {#unemployment}

<div class="table-wrap">
<table class="num-table stack">
<thead><tr><th scope="col">이직일</th><th scope="col">하루 상한</th><th scope="col" class="txt">근거</th></tr></thead>
<tbody>
{%- for p in R.unemployment %}
<tr{% if p.provisional %} class="provisional"{% endif %}><th scope="row">{{ p.from | dotdate }}부터</th><td data-k="하루 상한">{{ p.daily_cap | won }}</td><td data-k="근거" class="txt">{% if p.provisional %}<b>아직 정해지지 않은 값({{ p.provisional_what }})</b>. 근거: {% endif %}{{ p.basis }}{% include source-links.html p=p %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

하한은 이직일 당시 최저임금 × {{ R.unemployment_floor_ratio_pct }}% × 하루 소정근로시간(소수점 이하는 올려 정수 시간, 최대 8시간, 급여기초임금일액 산정규정)이고, 구직급여는 기초일액(1일 평균임금과 1일 통상임금 중 큰 금액, 고용보험법 제45조)의 {{ R.unemployment_benefit_ratio_pct }}%예요. 받을 수 있는 날수는 {{ R.unemployment_days.basis }}를 따라요.

이 값으로 계산하기: [실업급여]({{ '/unemployment/' | relative_url }})

## 계산이 맞는지 어떻게 확인하나요 {#verify}

사이트를 고칠 때마다 아래 검사가 자동으로 돌고, 하나라도 틀리면 배포하지 않아요. 대조한 경우와 결과는 [검산 기록]({{ '/verification/' | relative_url }})에 표로 모두 실었어요.

- **4대보험**: 4대사회보험 정보연계센터 모의계산 결과 {{ vins.cases }}건(월 <span class="nw">{{ vins.min_pay | won }}~{{ vins.max_pay | won }}</span>, 회사 규모 {{ vins.sizes.size }}가지)과 1원 단위까지 같은지 대조해요. 이 {{ vins.cases }}건은 공개 라이브러리 korea-payroll(MIT 라이선스)이 {{ vins.fetched_on | kdate }} 모의계산에서 받아 공개한 기록을 그대로 가져왔어요.
- **간이세액표**: 법제처에 올라온 소득세법 시행령 별표 2 원문 PDF를 다시 읽어, 사이트가 쓰는 표와 {{ site.data.verification.withholding.last.rows }}개 구간이 모두 같은지 대조해요. 원문 PDF는 공개 저장소에 함께 보관해요.
- **최저임금 월급**: 고용노동부가 발표한 월 환산액({% for c in min_cases %}{{ c.input.year }}년 {{ c.expect.minimumMonthly | won }}{% unless forloop.last %}, {% endunless %}{% endfor %})과 같은지 확인해요.
- **나머지**: 법조문의 계산식을 손으로 푼 예시(퇴직금 기간 계산, 윤년, 연차 가산, 구직급여 상·하한)와 같은지 확인해요.

계산은 모두 이 페이지를 연 브라우저 안에서 해요. 입력한 금액과 날짜는 어디로도 보내지 않아요.

## 요율이 바뀌는 때 {#when}

- **1월 1일**: 국민연금 보험료율, 건강보험·장기요양보험료율, 최저임금, 구직급여 상한
- **3월 전후**: 근로소득 간이세액표 개정(해마다 있는 것은 아니에요)
- **7월 1일**: 국민연금 기준소득월액 상·하한

이번에 바뀌는 값 가운데 무엇이 확정됐고 무엇이 아직 추진 중이거나 발표 전인지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 상태별로 정리해요. 계산기는 오늘 날짜에 맞는 값을 골라요. 아직 정해지지 않은 값은 지금 값으로 계산하고, 결과 위에 어떤 값이 그런지 적어 둬요. 정했지만 시행령 공포 전인 값은 정한 값으로 계산하고 그렇다고 적어요. 틀린 값을 찾으셨다면 [알려 주세요]({{ '/about/#contact' | relative_url }}). 확인하고 바로 고칠게요.
