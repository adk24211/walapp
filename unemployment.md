---
layout: calculator
calc: unemployment
permalink: /unemployment/
title: 실업급여 계산기
title_year: true
h1: 실업급여 계산기
description: 실업급여(구직급여)를 계산해요. 마지막 근무일(이직일), 나이, 고용보험 가입 기간, 이직 전 3개월 임금을 넣으면 하루 받는 금액과 받는 날수, 총액이 나와요. 하한액·상한액 중 어느 쪽이 적용됐는지도 알려줘요.
lede: 하루에 얼마를, 며칠 동안 받는지 계산해요. 대부분은 상한이나 하한에 걸리는데, 어느 쪽인지 알려줘요.
basis: [unemployment, minimum_wage]
related: [severance, annual-leave, insurance]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 상한 68,100원·하한 66,048원(8시간), 고용보험법 별표 1 소정급여일수" }
  - { date: "2027-01-01", text: "2027년 상한액은 발표되면 반영해요. 그 전까지는 2026년 상한과 2027년 하한(최저임금 10,700원 기준)으로 계산해요", planned: true }
basis_text: 고용보험법 제45~50조, 별표 1
notes:
- k: 마지막 근무일
  v: 이직일이에요. 상한액과 하한액은 이직일이 속한 해의 기준을 따라요.
- k: 나이·장애
  v: 이직일에 만 50세 이상이거나 장애인이면 받는 날수가 늘어요.
- k: 고용보험 가입 기간
  v: 이전 회사의 고용보험이 끊긴 날부터 3년 안에 다시 가입했다면 그 기간도 더해요. 전에 실업급여를 받았다면 그때까지의 기간은 빼요.
- k: 월 임금
  v: 기본급과 매달 받는 수당의 3개월 평균에, 1년 동안 받은 상여금의 1/12을 더한 금액이에요(세전).
limits:
- 받을 자격(비자발적 이직, 정당한 이직 사유 등)의 판단
- 실업인정 기간 중 일하거나 소득이 생긴 날의 감액(고용보험법 제47조)
- 조기재취업수당
- 자영업자·예술인·노무제공자 실업급여
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign u = ex.unemployment -%}

## 실업급여 받는 조건 {#conditions}

<ol class="conds">
<li><b>이직 전 18개월 동안 고용보험 피보험 단위기간이 180일 이상</b>: 근무일처럼 보수 지급의 기초가 된 날을 세어요. 유급 주휴일은 들어가고 무급 휴무일은 빠져서, 주 5일 근무라면 7개월 남짓이 걸려요.</li>
<li><b>본인 뜻이 아닌 이직</b>: 권고사직, 계약 만료, 폐업, 정리해고 등이에요. 스스로 그만뒀더라도 고용보험법 시행규칙 별표 2의 정당한 사유가 있으면 받을 수 있어요. 예를 들어 이직 전 1년 안에 2개월 이상 임금을 제때 못 받았거나, 회사가 이전했거나 다른 지역으로 전근을 가게 됐거나, 배우자·부양가족과 함께 살려고 이사해서 출퇴근이 왕복 3시간 이상 걸리게 된 경우예요.</li>
<li><b>일할 의사와 능력이 있고, 재취업 활동을 하는 것</b>: 받는 동안 1~4주마다 구직 활동을 인정받아야 해요.</li>
</ol>

받을 수 있는 기간은 이직일 다음 날부터 12개월이에요. 늦게 신청하면 남은 날수를 다 못 받을 수 있으니 그만두면 바로 신청하는 게 좋아요.

## 실업급여 하루 금액(상한액·하한액) {#daily}

<p class="formula">구직급여일액 = 1일 평균임금 × 60%</p>

1일 평균임금은 이직일 이전 3개월 동안 받은 세전 임금 총액을 그 기간의 날수(89~92일)로 나눈 금액이에요. 여기에 위아래 한계가 있어요.

- **상한**: 하루 {{ n.unemployment_cap | comma }}원{% if n.unemployment_cap_provisional %}(올해 상한은 아직 발표 전이라 작년 금액){% endif %}.{% if n.unemployment_floor_8h < n.unemployment_cap %} 1일 평균임금이 약 {{ n.unemployment_cap | times: 10 | divided_by: 6 | comma }}원을 넘으면 모두 상한을 받아요.{% endif %}
- **하한**: 이직일 당시 [최저임금]({{ '/minimum-wage/' | relative_url }}) × 80% × 하루 소정근로시간. {{ ex.year }}년 하루 8시간이면 {{ n.min_wage | comma }}원 × 80% × 8 = {{ n.unemployment_floor_8h | comma }}원이에요. 하루 4시간 일했다면 그 절반이에요.

{% if n.unemployment_floor_8h < n.unemployment_cap -%}
상한과 하한의 차이가 하루 {{ n.unemployment_cap | minus: n.unemployment_floor_8h | comma }}원밖에 안 돼서, 하루 8시간 일한 사람은 월급과 상관없이 대부분 이 두 금액 사이에서 받아요.
{%- else -%}
{{ ex.year }}년에는 하루 8시간 기준 하한 {{ n.unemployment_floor_8h | comma }}원이 상한 {{ n.unemployment_cap | comma }}원보다 높아요. 이럴 때는 법에 따라 하한액을 받아서, 하루 8시간 일한 사람은 월급과 상관없이 하루 {{ n.unemployment_floor_8h | comma }}원이에요.{% if n.unemployment_cap_provisional %} 상한액이 새로 정해지면 달라질 수 있어요.{% endif %}
{%- endif %}

{% assign cu = site.data.changes.unemployment -%}
{%- if cu.min_wage_decided %}
그만두는 날이 {{ cu.before_day | kdate }}인지 {{ cu.after_day | kdate }}인지에 따라 하한이 얼마나 달라지는지는 [{{ site.data.changes.title }}]({{ '/changes/#unemployment' | relative_url }})에 계산해 두었어요.
{% endif %}

{% include ad.html slot="in_article" %}

## 실업급여 받는 기간(소정급여일수) {#days}

이직일 당시 나이와 고용보험 가입 기간으로 정해져요(고용보험법 별표 1). 장애인은 50세 이상과 같은 날수를 받아요.

<div class="table-wrap" role="region" aria-label="소정급여일수 표" tabindex="0">
<table class="num-table">
<thead><tr><th scope="col">고용보험 가입 기간</th><th scope="col">50세 미만</th><th scope="col">50세 이상·장애인</th></tr></thead>
<tbody>
{%- for label in u.days.insured_years %}
<tr><th scope="row">{{ label }}</th><td>{{ u.days.under50[forloop.index0] }}일</td><td>{{ u.days.over50_or_disabled[forloop.index0] }}일</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

## 예시 <small>{{ u.leave_day | kdate }}에 이직한 경우</small> {#example}

<div class="table-wrap" role="region" aria-label="구직급여 예시" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col"></th><th scope="col">월 임금</th><th scope="col">1일 평균임금</th><th scope="col">60%</th><th scope="col">하루 구직급여</th><th scope="col">날수</th><th scope="col">총액</th></tr></thead>
<tbody>
<tr><th scope="row">35세 · 가입 4년</th><td>{{ u.low.wages3m | divided_by: 3 | comma }}</td><td>{{ u.low.avgDaily | comma }}</td><td>{{ u.low.raw | comma }}</td><td>{{ u.low.daily | comma }} <small>{{ u.rule_labels[u.low.rule] }}</small></td><td>{{ u.low.days }}일</td><td><b>{{ u.low.total | comma }}</b></td></tr>
<tr><th scope="row">52세 · 가입 12년</th><td>{{ u.high.wages3m | divided_by: 3 | comma }}</td><td>{{ u.high.avgDaily | comma }}</td><td>{{ u.high.raw | comma }}</td><td>{{ u.high.daily | comma }} <small>{{ u.rule_labels[u.high.rule] }}</small></td><td>{{ u.high.days }}일</td><td><b>{{ u.high.total | comma }}</b></td></tr>
<tr><th scope="row">28세 · 가입 2년 · 하루 4시간</th><td>{{ u.part.wages3m | divided_by: 3 | comma }}</td><td>{{ u.part.avgDaily | comma }}</td><td>{{ u.part.raw | comma }}</td><td>{{ u.part.daily | comma }} <small>{{ u.rule_labels[u.part.rule] }}</small></td><td>{{ u.part.days }}일</td><td><b>{{ u.part.total | comma }}</b></td></tr>
</tbody>
</table>
</div>

{% if u.high.daily > u.low.daily -%}
월 {{ u.low.wages3m | divided_by: 3 | manwon }}을 받던 사람은 60%가 {{ u.low.raw | comma }}원이라 {{ u.rule_labels[u.low.rule] }} {{ u.low.daily | comma }}원을 받고, 월 {{ u.high.wages3m | divided_by: 3 | manwon }}을 받던 사람은 {{ u.rule_labels[u.high.rule] }} {{ u.high.daily | comma }}원을 받아요. 월급이 두 배 차이 나도 하루 구직급여 차이는 {{ u.high.daily | minus: u.low.daily | comma }}원이에요.
{%- else -%}
월 {{ u.low.wages3m | divided_by: 3 | manwon }}을 받던 사람과 월 {{ u.high.wages3m | divided_by: 3 | manwon }}을 받던 사람이 하루 {{ u.low.daily | comma }}원으로 같아요. 하한이 상한보다 높아서 하루 8시간 일한 사람은 모두 하한을 받기 때문이에요. 받는 날수만 나이와 가입 기간에 따라 달라요.
{%- endif %}

## 신청 순서

1. 회사가 고용보험 상실 신고와 이직확인서를 내요. 그만둔 뒤 회사에 확인해 두세요.
2. 고용24에서 구직 등록을 하고, 수급자격 신청자 온라인 교육을 들어요.
3. 거주지 관할 고용센터에 수급자격을 신청해요. 처음 7일은 대기 기간이라 지급되지 않아요.
4. 정해진 날마다 실업 인정을 받으면 그 기간의 구직급여가 들어와요.

## 자주 묻는 것

### 받는 동안 아르바이트를 해도 되나요?
일한 사실을 실업 인정 때 신고하면 일한 날과 소득에 따라 그만큼 빼고 받아요. 신고하지 않으면 부정수급이 되어 받은 돈을 돌려주고 추가로 징수당할 수 있어요.

### 계약 기간이 끝나서 나왔는데 회사가 재계약을 제안했어요
회사가 같거나 더 나은 조건으로 재계약을 제안했는데 거절하고 나오면 자발적 이직으로 보아 받지 못할 수 있어요.

### 퇴직금을 받아도 실업급여를 받을 수 있나요?
네. 퇴직금과 구직급여는 서로 관계없어요. 퇴직금은 [퇴직금 계산기]({{ '/severance/' | relative_url }})로 따로 계산해 볼 수 있어요.
