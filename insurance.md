---
layout: calculator
calc: insurance
permalink: /insurance/
title: 4대보험 계산기·요율표
title_year: true
h1: 4대보험 계산기
description: 월급을 넣으면 4대보험(국민연금·건강보험·장기요양보험·고용보험)을 근로자와 회사가 각각 얼마씩 내는지 계산해요. 4대사회보험 정보연계센터 모의계산과 같은 방식으로 끝수를 버려 1원 단위까지 맞춰요.
lede: 근로자가 내는 돈과 회사가 내는 돈을 나란히 보여줘요. 회사가 내는 4대보험을 어림할 때도 쓸 수 있어요.
basis: [pension_rate, pension_band, health, employment]
related: [salary, minimum-wage, unemployment]
# 결과 아래 처음부터 펼친 핵심 해설(h2 id) — 나머지는 접힌 \'자세한 설명\' 안. _layouts/calculator.html
open: [rates, base]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 요율, 국민연금 기준소득월액 410,000원~6,590,000원(2026.7~)" }
  - { date: "2026-11-30", text: "2027년 장기요양보험료율 0.9994% 반영(‘2027년 1월부터’로 계산할 때). 고용보험료율 인상 추진 중이라고 표시" }
  - { date: "2026-11-30", text: "끝수 설명 고침(건강보험은 절반 요율을 바로 곱해도 같은 결과), 장기요양 줄의 근거를 반올림한 비율 대신 두 요율로 표시, 검산 기록 링크 추가" }
  - { date: "2026-11-30", text: "국민연금 상·하한이 바뀌는 7월 전후로 결과가 달라지는 이유를 더하고, 본문에서 실수령액, 최저임금, 실업급여 계산기로 이음" }
  - { date: "2026-12-01", text: "건강보험료를 고시의 보험료 하한·상한(2026년 20,160원~9,183,480원) 사이로 맞춘 뒤 반씩 나누도록 고침(월 보수 127,725,731원 이상: 근로자·회사 각 4,591,730원 → 4,591,740원). 회사 부담 문장을 ‘4대보험만 본 금액’으로 고치고, 나이 예외(만 60세 이상, 65세 이후 새로 고용)를 계산하지 않는 것에 적음" }
  - { date: "2026-12-01", text: "고용보험료 설명을 고침: 2026년까지는 회사가 신고한 월평균보수로 내고 다음 해 3월에 정산하며, 2027년 1월부터 그달 보수로 계산해요(고용보험료징수법 2026.3.17 개정). 아직 정해지지 않은 값으로 계산한 결과를 복사하면 그 값도 함께 적음" }
  - { date: "2026-12-01", text: "‘이 계산에 들어 있지 않은 것’의 나이 예외 항목이 깨진 글자로 보이던 것을 고침, 기준표의 고용보험 줄이 2027년 개편안 대신 지금 근거를 보이게 함, 2027년 1월 결과에서 장기요양보험료율 0.9994%는 정해진 값(시행령 공포 전)으로 계산했다고 따로 적음, 모의계산 대조를 ‘금액 864개 중 856개 같음, 8개는 고시대로 일부러 다름’으로 고쳐 적음" }
  - { date: "2027-01-01", text: "국민연금 10%(근로자·회사 각 5%), 장기요양 0.9994%, 고용보험 근로자·회사 각 1.0%, 건강보험 보수월액보험료 하한 20,160원·상한 9,431,580원(노사 합계)을 2027년 1월부터 반영" }
  - { date: "2026-12-25", text: "결과 아래에 요율과 부담, 기준 보수를 펼쳐 두고 해설 글로 이음. 발표 전 요율에는 ‘예상’, 정했지만 공포 전인 요율에는 ‘공포 전’ 표시" }
basis_text: 국민연금법·국민건강보험법·고용보험료징수법과 각 시행령, 보험료 상·하한 고시
notes:
- k: 월 보수
  v: 식대 같은 비과세를 뺀 월급이에요. 건강보험의 보수월액과 국민연금의 기준소득월액이 모두 여기서 나와요.
- k: 회사 규모
  v: 회사만 내는 고용안정·직업능력개발 보험료율이 규모에 따라 0.25~0.85%예요. 근로자 몫에는 영향이 없어요.
- k: 기준 달
  v: 10~12월에는 내년 1월 요율로도 계산해 볼 수 있어요.
limits:
- 산재보험(업종별 요율이고 회사가 전액 내요)
- 두루누리 사회보험료 지원(근로자 10명 미만 사업장의 저임금 근로자는 국민연금·고용보험료 일부를 지원받아요)
- 나이에 따른 예외인 만 60세 이상(국민연금 사업장가입 대상이 아니라 국민연금을 내지 않아요, 임의계속가입은 따로)과 65세 이후 새로 고용된 경우(고용보험 실업급여 보험료를 내지 않아요). 이 계산기는 나이와 관계없이 둘 다 계산해요
- 건강보험 4월 정산분, 일용직·단시간 근로자의 가입 요건
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign i = ex.insurance.basic -%}
{%- assign vins = site.data.verification.insurance -%}

## 4대보험 요율과 부담 <small>{{ ex.label }}</small> {#rates}

<div class="table-wrap" role="region" aria-label="4대보험 요율과 부담" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">보험</th><th scope="col">전체 요율</th><th scope="col">근로자</th><th scope="col">회사</th><th scope="col" class="txt">기준이 되는 돈</th></tr></thead>
<tbody>
<tr><th scope="row">국민연금</th><td>{{ n.pension_total_ppm | ppm_pct }}{% if n.pension_provisional %}<small class="nw">(예상)</small>{% endif %}</td><td>{{ n.pension_employee_ppm | ppm_pct }}</td><td>{{ n.pension_employee_ppm | ppm_pct }}</td><td class="txt">기준소득월액(<span class="nw">{{ n.pension_floor | won }}~{{ n.pension_ceiling | won }}</span>{% if n.pension_band_provisional %}(예상){% endif %})</td></tr>
<tr><th scope="row">건강보험</th><td>{{ n.health_ppm | ppm_pct }}{% if n.health_provisional %}<small class="nw">(예상)</small>{% endif %}</td><td>{{ n.health_employee_ppm | ppm_pct }}</td><td>{{ n.health_employee_ppm | ppm_pct }}</td><td class="txt">보수월액</td></tr>
<tr><th scope="row">장기요양보험</th><td>{{ n.ltc_ppm | ppm_pct }}{% if n.ltc_provisional %}<small class="nw">(예상)</small>{% elsif n.ltc_stage %}<small class="nw">(공포 전)</small>{% endif %}</td><td colspan="2" class="txt">건강보험료 × {{ n.ltc_ppm | ppm_pct }} ÷ {{ n.health_ppm | ppm_pct }}(약 {{ n.ltc_of_health_pct }}%)를 반씩</td><td class="txt">건강보험료</td></tr>
<tr><th scope="row">고용보험(실업급여)</th><td>{{ n.employment_employee_ppm | times: 2 | ppm_pct }}{% if n.employment_provisional %}<small class="nw">(예상)</small>{% endif %}</td><td>{{ n.employment_employee_ppm | ppm_pct }}</td><td>{{ n.employment_employee_ppm | ppm_pct }}</td><td class="txt">보수총액</td></tr>
<tr><th scope="row">고용안정·직업능력개발</th><td class="txt">0.25~0.85%</td><td>없음</td><td class="txt">회사 규모별</td><td class="txt">보수총액</td></tr>
<tr><th scope="row">산재보험</th><td class="txt">업종별</td><td>없음</td><td class="txt">전액</td><td class="txt">보수총액</td></tr>
</tbody>
</table>
</div>
{%- if n.pension_provisional or n.pension_band_provisional or n.health_provisional or n.ltc_provisional or n.ltc_stage or n.employment_provisional or ex.stale %}
<p class="table-cap">{% if ex.stale %}{{ ex.label }} 요율은 아직 확인하지 못해 마지막으로 확인한 값으로 적었어요. {% endif %}{% if n.pension_provisional or n.pension_band_provisional or n.health_provisional or n.ltc_provisional or n.employment_provisional %}(예상)은 아직 정해지지 않아 지금 값으로 계산하는 값이에요. {% endif %}{% if n.ltc_stage %}(공포 전)은 정해졌지만 {{ n.ltc_stage }}인 값이에요. {% endif %}자세한 것은 <a href="{{ '/rates/' | relative_url }}">계산 기준과 출처</a>에 있어요.</p>
{%- endif %}

월급에서 빠지는 것은 위의 네 줄, 국민연금·건강보험·장기요양보험·고용보험이에요. 고용안정·직업능력개발 보험료와 산재보험료는 회사만 내요. 4대보험에 소득세와 지방소득세까지 뺀 한 달 실수령액은 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})에서 볼 수 있어요.

## 끝수는 이렇게 버려요 {#rounding}

국민연금은 월 보수에서 1,000원 미만을 먼저 버려 기준소득월액을 만들고, {{ n.pension_floor | won }}보다 적으면 {{ n.pension_floor | won }}, {{ n.pension_ceiling | won }}보다 많으면 {{ n.pension_ceiling | won }}으로 맞춘 뒤 요율을 곱해요. 건강보험은 전체 요율 {{ n.health_ppm | ppm_pct }}로 전체 보험료를 먼저 구해 10원 미만을 버리고, 그것을 회사와 반씩 나눠요. 처음부터 절반 요율 {{ n.health_employee_ppm | ppm_pct }}를 곱해도 결과는 같아요. 장기요양보험은 월급이 아니라 근로자 건강보험료에 장기요양보험료율 ÷ 건강보험료율({{ n.ltc_ppm | ppm_pct }} ÷ {{ n.health_ppm | ppm_pct }})을 곱해요. 이 값은 약 {{ n.ltc_of_health_pct }}%지만, 반올림한 {{ n.ltc_of_health_pct }}%를 곱하면 끝자리가 달라질 수 있어요. 회사의 고용보험은 실업급여 몫과 고용안정·직업능력개발 몫을 따로 버려서 더해요.

이 순서는 4대사회보험 정보연계센터 모의계산과 같아요. 월 {{ vins.min_pay | won }}부터 {{ vins.max_pay | won }}까지, 회사 규모 {{ vins.sizes.size }}가지를 섞은 {{ vins.cases }}가지 경우의 모의계산 결과({{ vins.month | kym }} 요율)와 대조해 금액 {{ vins.compared | comma }}개 가운데 {{ vins.matched | comma }}개가 1원 단위까지 같은 것을 확인했어요.{% if vins.intentional_fields > 0 %} 나머지 {{ vins.intentional_fields }}개는 건강보험 상한 구간이라 고시 금액을 따라 일부러 10원 다르게 계산한 칸이에요.{% endif %} 이 결과는 공개 라이브러리 korea-payroll(MIT 라이선스)이 {{ vins.fetched_on | kdate }} 모의계산에서 받아 공개한 기록이에요. 금액 하나하나와, 끝수 규칙을 다른 방식으로 바꾸면 몇 건이 틀리는지는 [검산 기록]({{ '/verification/' | relative_url }}#rounding)에 있어요.

## 월급별 4대보험 <small>{{ ex.label }}, 150인 미만 회사</small> {#by-pay}

<div class="table-wrap" role="region" aria-label="월급별 4대보험 표" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">월 보수</th><th scope="col">국민연금</th><th scope="col">건강</th><th scope="col">장기요양</th><th scope="col">고용</th><th scope="col">근로자 합계</th><th scope="col">회사 합계</th></tr></thead>
<tbody>
{%- for row in ex.insurance.by_pay %}
<tr><th scope="row">{{ row.pay | won }}</th><td>{{ row.pension | won }}</td><td>{{ row.health | won }}</td><td>{{ row.ltc | won }}</td><td>{{ row.employment | won }}</td><td><b>{{ row.employee | won }}</b></td><td>{{ row.employer | won }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

첫 줄 {{ ex.insurance.by_pay[0].pay | won }}은 {{ ex.year }}년 [최저임금]({{ '/minimum-wage/' | relative_url }})으로 주 40시간 일한 월급이에요. 월 보수 {{ i.pay | won }}이면 근로자가 {{ i.employee | won }}, 회사가 {{ i.employer | won }}(산재보험 제외)을 내요.

## 보험료 기준이 실제 월급과 다를 수 있어요 {#base}

국민연금은 매년 7월에 전년도 소득을 기준으로 기준소득월액이 바뀌어요. 그 사이에 월급이 올라도 다음 7월까지는 예전 기준으로 낼 수 있어요. 기준소득월액의 상·하한도 같은 7월에 바뀌어서, 상한을 넘는 월급이면 어느 해 상한으로 계산했는지에 따라 국민연금이 달라져요. 이런 가정마다 실수령액이 얼마나 달라지는지는 [계산기마다 실수령액이 다른 이유]({{ '/guide/why-net-pay-differs/' | relative_url }})에 계산해 두었어요. 건강보험은 회사가 신고한 보수월액으로 매달 내고, 다음 해 4월에 실제 받은 보수로 정산해요. 그해 연봉이 올랐다면 4월 급여에서 차액이 더 빠져요. {% if ex.year <= 2026 %}고용보험도 지금은 회사가 신고한 월평균보수(전년도 보수로 정한 금액)에 요율을 곱해 매달 내고, 다음 해 3월 보수총액 신고 때 실제 보수와의 차액을 정산해요. 2027년 1월부터는 국세청에 매달 신고하는 그달 보수로 계산해요(고용보험료징수법 2026.3.17 개정).{% else %}고용보험은 2027년 1월부터 국세청에 매달 신고하는 그달 보수로 계산해요(고용보험료징수법 2026.3.17 개정). 2026년분까지는 전년도 보수로 정한 월평균보수로 내고 다음 해 3월에 정산했어요.{% endif %} 이 계산기는 넣은 월 보수에 요율을 곱해 보여 줘요. 고용보험에 가입한 기간은 그만둔 뒤 [실업급여]({{ '/unemployment/' | relative_url }})를 며칠 받을 수 있는지를 정해요.

입사한 달에는 건강보험을 1일에 입사했으면 그 달부터, 아니면 다음 달부터 내요. 국민연금도 원칙은 다음 달부터지만 1일에 입사했거나 본인이 원하면 그 달부터 내요.

## 가입 대상이 바뀌는 2027년 {#coverage}

국민연금과 건강보험은 한 달 소정근로시간이 60시간 미만인 단시간 근로자를 대체로 가입 대상에서 빼요. 고용보험은 2027년 1월부터 근로시간 대신 보수를 기준으로 가입 대상을 정해요(고용보험법 2026.3.17 개정). 기준 금액은 시행령 개정안에서 월 보수 800,000원으로 입법예고됐고(2026.7.10), 확정되면 반영해요. 일용직이나 여러 곳에서 일하는 경우는 각 공단에 확인하는 게 정확해요.

새해에 바뀌는 보험료율과 상·하한이 지금 어떤 상태인지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 모아 두었어요.{% if site.data.changes.salary.lines.size > 0 %} 연봉별로 매달 얼마나 달라지는지도 계산해 두었어요.{% endif %}

## 자주 묻는 것 {#faq}

### 월급이 같은데 매달 건강보험료가 조금씩 달라요
보수월액이 바뀌었거나(수당 변동), 4월 정산분이 나눠서 빠지고 있을 수 있어요. 국민건강보험공단 사이트에서 월별 고지 내역을 볼 수 있어요.

### 장기요양보험료는 왜 따로 있나요?
노인장기요양보험법에 따른 별도 보험이에요. 건강보험료와 함께 걷어서 급여명세서에는 보통 따로 한 줄로 적혀요.

### 회사가 4대보험을 안 들어 줬어요
근로자를 고용하면 회사가 신고할 의무가 있어요. 근로복지공단·국민연금공단·건강보험공단 어디서든 ‘피보험자격 확인 청구’를 할 수 있어요.
