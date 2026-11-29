---
layout: calculator
calc: insurance
permalink: /insurance/
title: 4대보험 계산기
title_year: true
h1: 4대보험 계산기
description: 월 보수를 넣으면 국민연금·건강보험·장기요양보험·고용보험을 근로자와 회사가 각각 얼마씩 내는지 보여줘요. 4대사회보험 정보연계센터 모의계산과 같은 방식으로 끝수를 버려요.
lede: 근로자가 내는 돈과 회사가 내는 돈을 나란히 보여줘요. 회사 인건비를 잡을 때도 쓸 수 있어요.
basis: [pension_rate, pension_band, health, employment]
related: [salary, minimum-wage, unemployment]
changelog:
  - { date: "2026-11-29", text: "계산기 공개 — 2026년 요율, 국민연금 기준소득월액 41만~659만 원(2026.7~)" }
  - { date: "2027-01-01", text: "국민연금 10%(근로자·회사 각 5%) 반영 예정. 2027년 장기요양보험료율·건강보험 상·하한은 발표되면 반영해요", planned: true }
basis_text: 국민연금법·국민건강보험법·고용보험료징수법, 요율 고시
notes:
- k: 월 보수
  v: 식대 같은 비과세를 뺀 월급이에요. 건강보험의 보수월액과 국민연금의 기준소득월액이 모두 여기서 나와요.
- k: 회사 규모
  v: 회사만 내는 고용안정·직업능력개발 보험료율이 규모에 따라 0.25~0.85%예요. 근로자 몫에는 영향이 없어요.
- k: 기준 달
  v: 10~12월에는 내년 1월 요율로도 계산해 볼 수 있어요.
limits:
- 산재보험(업종별 요율, 회사가 전액 내요)
- 두루누리 사회보험료 지원
- 만 60세 이상 국민연금, 만 65세 이후 고용보험 예외
- 건강보험 4월 정산분
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign i = ex.insurance.basic -%}

## 누가 얼마씩 내나요 <small>{{ ex.label }}</small>

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">보험</th><th scope="col">전체 요율</th><th scope="col">근로자</th><th scope="col">회사</th><th scope="col">기준이 되는 돈</th></tr></thead>
<tbody>
<tr><th scope="row">국민연금</th><td>{{ n.pension_total_ppm | ppm_pct }}</td><td>{{ n.pension_employee_ppm | ppm_pct }}</td><td>{{ n.pension_employee_ppm | ppm_pct }}</td><td class="txt">기준소득월액({{ n.pension_floor | manwon }}~{{ n.pension_ceiling | manwon }})</td></tr>
<tr><th scope="row">건강보험</th><td>{{ n.health_ppm | ppm_pct }}</td><td>{{ n.health_employee_ppm | ppm_pct }}</td><td>{{ n.health_employee_ppm | ppm_pct }}</td><td class="txt">보수월액</td></tr>
<tr><th scope="row">장기요양보험</th><td>{{ n.ltc_ppm | ppm_pct }}</td><td colspan="2" class="txt">건강보험료의 {{ n.ltc_of_health_pct }}%를 반씩</td><td class="txt">건강보험료</td></tr>
<tr><th scope="row">고용보험(실업급여)</th><td>{{ n.employment_employee_ppm | times: 2 | ppm_pct }}</td><td>{{ n.employment_employee_ppm | ppm_pct }}</td><td>{{ n.employment_employee_ppm | ppm_pct }}</td><td class="txt">보수총액</td></tr>
<tr><th scope="row">고용안정·직업능력개발</th><td class="txt">0.25~0.85%</td><td>없음</td><td class="txt">회사 규모별</td><td class="txt">보수총액</td></tr>
<tr><th scope="row">산재보험</th><td class="txt">업종별</td><td>없음</td><td class="txt">전액</td><td class="txt">보수총액</td></tr>
</tbody>
</table>
</div>

월급에서 빠지는 것은 위의 네 줄, 국민연금·건강보험·장기요양보험·고용보험이에요. 고용안정·직업능력개발 보험료와 산재보험료는 회사만 내요. 산재보험료는 업종마다 요율이 달라서 이 계산기에는 넣지 않았어요.

## 계산 순서와 끝수 처리

<ol class="steps">
<li><b>국민연금</b> — 월 보수에서 천 원 미만을 버려 기준소득월액을 만들고, {{ n.pension_floor | manwon }}보다 적으면 {{ n.pension_floor | manwon }}, {{ n.pension_ceiling | manwon }}보다 많으면 {{ n.pension_ceiling | manwon }}으로 맞춰요. 여기에 {{ n.pension_employee_ppm | ppm_pct }}를 곱하고 10원 미만을 버려요. 회사도 같은 금액을 내요.</li>
<li><b>건강보험</b> — 보수월액에 전체 요율 {{ n.health_ppm | ppm_pct }}를 곱해 전체 보험료를 구하고 10원 미만을 버린 뒤, 반으로 나눠 다시 10원 미만을 버려요. 처음부터 {{ n.health_employee_ppm | ppm_pct }}를 곱하면 상한 근처에서 10원이 달라져요.</li>
<li><b>장기요양보험</b> — 근로자 건강보험료 × ({{ n.ltc_ppm | ppm_pct }} ÷ {{ n.health_ppm | ppm_pct }}), 10원 미만을 버려요.</li>
<li><b>고용보험</b> — 보수 × {{ n.employment_employee_ppm | ppm_pct }}, 10원 미만을 버려요. 회사 몫은 {{ n.employment_employee_ppm | ppm_pct }}와 고용안정·직업능력개발 요율을 따로 계산해서 더해요.</li>
</ol>

이 순서는 4대사회보험 정보연계센터 모의계산과 같아요. 월 10만 원부터 1억 3천만 원까지, 회사 규모 네 가지를 섞은 96가지 경우를 그 모의계산 결과와 대조해 모두 1원 단위까지 같은 것을 확인했어요.

{% include ad.html slot="in_article" %}

## 월급별 4대보험 <small>{{ ex.label }} · 150인 미만 회사</small>

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">월 보수</th><th scope="col">국민연금</th><th scope="col">건강</th><th scope="col">장기요양</th><th scope="col">고용</th><th scope="col">근로자 합계</th><th scope="col">회사 합계</th></tr></thead>
<tbody>
{%- for r in ex.insurance.by_pay %}
<tr><th scope="row">{{ r.pay | comma }}</th><td>{{ r.pension | comma }}</td><td>{{ r.health | comma }}</td><td>{{ r.ltc | comma }}</td><td>{{ r.employment | comma }}</td><td><b>{{ r.employee | comma }}</b></td><td>{{ r.employer | comma }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

첫 줄 {{ ex.insurance.by_pay[0].pay | comma }}원은 {{ ex.year }}년 최저임금으로 주 40시간 일한 월급이에요. 월 보수 300만 원이면 근로자가 {{ i.employee | comma }}원, 회사가 {{ i.employer | comma }}원(산재보험 제외)을 내요. 회사 입장에서 이 사람의 한 달 인건비는 월급에 {{ i.employer | comma }}원과 산재보험료를 더한 금액이에요.

## 보험료 기준이 실제 월급과 다를 수 있어요

- **국민연금**은 매년 7월에 전년도 소득을 기준으로 기준소득월액이 바뀌어요. 그 사이에 월급이 올라도 다음 7월까지는 예전 기준으로 낼 수 있어요.
- **건강보험**은 회사가 신고한 보수월액으로 매달 내고, 다음 해 4월에 실제 받은 보수로 정산해요. 그해 연봉이 올랐다면 4월 급여에서 차액이 더 빠져요.
- **고용보험**은 매달 실제 지급한 보수로 계산해요.
- **입사한 달** — 건강보험은 1일에 입사하면 그 달부터, 아니면 다음 달부터 내요. 국민연금도 원칙은 다음 달부터지만 1일에 입사했거나 본인이 원하면 그 달부터 내요.

## 이 계산기가 다루지 않는 것

- **산재보험** — 업종별 요율이고 회사만 내요.
- **두루누리 사회보험료 지원** — 근로자 10명 미만 사업장의 저임금 근로자는 국민연금·고용보험료 일부를 지원받을 수 있어요. 지원 대상이면 실제 부담이 이 계산보다 적어요.
- **나이에 따른 예외** — 만 60세가 되면 국민연금 의무 가입 대상에서 빠지고, 만 65세 이후에 새로 고용되면 고용보험 중 실업급여 보험료는 내지 않아요.
- **일용직·단시간 근로자**의 가입 요건(월 60시간 미만 등)은 따로 확인해야 해요.

## 자주 묻는 것

### 월급이 같은데 매달 건강보험료가 조금씩 달라요
보수월액이 바뀌었거나(수당 변동), 4월 정산분이 나눠서 빠지고 있을 수 있어요. 국민건강보험공단 사이트에서 월별 고지 내역을 볼 수 있어요.

### 장기요양보험료는 왜 따로 있나요?
노인장기요양보험법에 따른 별도 보험이에요. 건강보험료와 함께 걷어서 급여명세서에는 보통 따로 한 줄로 적혀요.

### 회사가 4대보험을 안 들어 줬어요
근로자를 고용하면 회사가 신고할 의무가 있어요. 근로복지공단·국민연금공단·건강보험공단 어디서든 '피보험자격 확인 청구'를 할 수 있어요.
