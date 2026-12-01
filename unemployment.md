---
layout: calculator
calc: unemployment
permalink: /unemployment/
title: 실업급여 계산기
title_year: true
h1: 실업급여 계산기
description: 실업급여(구직급여)를 계산해요. 이직일, 나이, 고용보험 가입 기간, 이직 전 3개월 임금을 넣으면 하루 받는 금액과 받는 날수, 총액이 나와요. 하한액·상한액 중 어느 쪽이 적용됐는지도 알려줘요.
lede: 하루에 얼마를, 며칠 동안 받는지 계산해요. 대부분은 상한이나 하한에 걸리는데, 어느 쪽인지 알려줘요.
basis: [unemployment, minimum_wage]
related: [severance, annual-leave, insurance]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 상한 68,100원·하한 66,048원(8시간), 고용보험법 별표 1 소정급여일수" }
  - { date: "2026-12-01", text: "1일 통상임금이 1일 평균임금보다 많으면 통상임금으로 계산(고용보험법 제45조 제2항). 월 3,000,000원을 모두 고정급으로 받던 사람은 하루 66,048원(하한) → 68,100원(상한), 180일 11,888,640원 → 12,258,000원" }
  - { date: "2026-12-01", text: "이직일이 말일이 아니면 3개월의 첫 달·마지막 달 임금을 날수로 일할, 3개월 임금 총액 직접 입력 추가, 이직일을 ‘고용관계가 끝나는 날’로 고쳐 적음, 65세 이후 새로 입사한 경우 안내" }
  - { date: "2026-12-01", text: "2027년 상한을 하한의 103%로 정하는 개편안과 구직급여 주 6일 지급 개편안(추진 중)을 안내함. 이직한 해의 최저임금이 아직 없으면 직전 해 금액으로 계산했다고 알리고, 아직 정해지지 않은 값으로 계산한 결과를 복사하면 그 값도 함께 적음" }
  - { date: "2026-12-01", text: "하한에 쓰는 하루 소정근로시간이 소수면 올려 정수 시간으로 계산(급여기초임금일액 산정규정). 하루 7.5시간이면 하한 61,920원 → 66,048원, 6.4시간이면 52,838원 → 57,792원" }
  - { date: "2027-01-01", text: "2027년 상한액은 발표되면 반영해요. 그 전까지는 2026년 상한과 2027년 하한(최저임금 10,700원 기준)으로 계산해요", planned: true }
basis_text: 고용보험법 제45~50조, 별표 1
notes:
- k: 이직일
  v: 회사와의 고용관계가 끝나는 날이에요. 연차를 다 쓰고 그만두면 마지막 출근일이 아니라 연차 마지막 날이에요. 상한액과 하한액은 이직일이 속한 해의 기준을 따라요.
- k: 나이·장애
  v: 이직일에 만 50세 이상이거나 장애인이면 받는 날수가 늘어요.
- k: 고용보험 가입 기간
  v: 이전 회사의 고용보험이 끊긴 날부터 3년 안에 다시 가입했다면 그 기간도 더해요. 전에 실업급여를 받았다면 그때까지의 기간은 빼요.
- k: 월 임금
  v: 기본급과 매달 받는 수당이에요(세전). 상여금이나 이직 전에 이미 받은 연차수당이 있으면 1년 치의 1/12을 더해요. 이직일이 말일이 아니면 첫 달과 마지막 달은 그 달에 든 날수만큼 나눠 계산해요. 실제로 받은 3개월 합계를 알면 ‘3개월 임금 총액 직접 넣기’에 넣으세요.
- k: 월 통상임금
  v: 기본급과 매달 고정으로 받는 수당이에요. 월 임금이 모두 그런 돈이면 체크한 그대로 두세요. 1일 통상임금(하루 8시간이면 월 통상임금 × 8 ÷ 209)이 1일 평균임금보다 많으면 통상임금으로 계산해요.
limits:
- 받을 자격(비자발적 이직, 정당한 이직 사유 등)의 판단
- 일용근로자로 일하다 그만둔 경우(통상임금과 비교하지 않고 계산 방식도 달라요)
- 이직 전 3개월 안에 육아휴직·출산전후휴가·휴업·수습·업무상 요양 기간이 있는 경우(그 기간과 그동안 받은 임금을 빼고 계산해요, 근로기준법 시행령 제2조)
- 주 5일이 아닌 근무의 1일 통상임금(주 5일로 보고 계산해요)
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
<li><b>65세 전에 고용된 것</b>: 65세 이후에 새로 입사했다면 실업급여 대상이 아니에요(고용보험법 제10조 제2항). 65세 전부터 같은 회사에서 고용보험을 유지하며 계속 일했다면 받을 수 있어요.</li>
</ol>

받을 수 있는 기간은 이직일 다음 날부터 12개월이에요. 늦게 신청하면 남은 날수를 다 못 받을 수 있으니 그만두면 바로 신청하는 게 좋아요.

## 실업급여 하루 금액(상한액·하한액) {#daily}

<p class="formula">구직급여일액 = 기초일액 × 60%</p>

기초일액은 1일 평균임금과 1일 통상임금 중 큰 금액이에요(고용보험법 제45조). 일용근로자는 이 비교를 하지 않아서, 이 계산기는 일용근로자용이 아니에요.

- **1일 평균임금**: 이직일 이전 3개월 동안 받은 세전 임금 총액을 그 기간의 날수(89~92일)로 나눈 금액이에요. 이직일이 말일이 아니면 3개월의 첫 달과 마지막 달은 일부만 들어가서, 그 달 임금은 날수로 나눠 넣어요(월 임금 × 그 달에 든 날 ÷ 그 달 날수). 그 3개월 안에 육아휴직·출산전후휴가·휴업 같은 기간이 있으면 그 기간과 임금을 빼고 계산해요.
- **1일 통상임금**: 월 통상임금(기본급과 매달 고정으로 받는 수당)을 시간급으로 바꿔 하루 소정근로시간을 곱한 금액이에요. 주 5일, 하루 8시간이면 월 통상임금 × 8 ÷ 209예요. 평균임금은 3개월 임금을 달력의 모든 날로 나누지만 통상임금은 일하는 시간과 유급 주휴시간으로 나눠서, 월급이 대부분 고정급이면 1일 통상임금이 더 커요. 그러면 통상임금으로 계산해요.

원 미만은 버려요. 버리는 순서에 따라 고용센터 산정과 1원 정도 다를 수 있어요. 여기에 위아래 한계가 있어요.

- **상한**: 하루 {{ n.unemployment_cap | won }}{% if n.unemployment_cap_provisional %}(올해 상한은 아직 발표 전이라 작년 금액){% endif %}.{% if n.unemployment_floor_8h < n.unemployment_cap %} 기초일액이 {{ n.unemployment_cap | times: 10 | divided_by: 6 | won }}을 넘으면 모두 상한을 받아요.{% endif %}
- **하한**: 이직일 당시 [최저임금]({{ '/minimum-wage/' | relative_url }}) × 80% × 하루 소정근로시간(최대 8시간). {{ ex.year }}년 하루 8시간이면 {{ n.min_wage | won }} × 80% × 8 = {{ n.unemployment_floor_8h | won }}이에요. 하루 4시간 일했다면 그 절반이에요. 하루 소정근로시간은 근로계약에서 하루 시간을 정했으면 그 시간, 주 단위로 정했으면 (주 소정근로시간 + 유급 주휴시간) ÷ 48 × 8, 월 단위로 정했으면 (월 소정근로시간 + 유급휴일 시간) ÷ 209 × 8로 구해요(고용보험법 시행규칙 제91조의2). 이 값의 소수점 이하는 올려 정수 시간으로 쳐요(급여기초임금일액 산정규정). 주 32시간 계약이면 (32 + 주휴 6.4)시간 ÷ 48 × 8 = 6.4시간이라 하한은 7시간으로 계산해요.

{% if n.unemployment_floor_8h < n.unemployment_cap -%}
상한과 하한의 차이가 하루 {{ n.unemployment_cap | minus: n.unemployment_floor_8h | won }}밖에 안 돼서, 하루 8시간 일한 사람은 월급과 상관없이 대부분 이 두 금액 사이에서 받아요.
{%- else -%}
{{ ex.year }}년에는 하루 8시간 기준 하한 {{ n.unemployment_floor_8h | won }}이 상한 {{ n.unemployment_cap | won }}보다 높아요. 이럴 때는 법에 따라 하한액을 받아서(고용보험법 제46조 제2항), 하루 8시간 일한 사람은 월급과 상관없이 하루 {{ n.unemployment_floor_8h | won }}이에요.{% if n.unemployment_cap_provisional %} 상한을 그해 하한의 103%로 정하는 개편안이 추진 중이라, 상한액이 새로 정해지면 달라질 수 있어요.{% endif %}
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

이직일이 말일이라 3개월이 모두 다 든 달이에요. 월 임금은 모두 매달 고정으로 받는 돈(월 통상임금 = 월 임금)이고, 둘째 줄만 월 {{ u.mixed.monthlyWage | won }} 가운데 {{ u.mixed.ordinaryMonthly | won }}이 고정급이고 나머지는 연장수당인 경우예요.

<div class="table-wrap" role="region" aria-label="구직급여 예시" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col"></th><th scope="col">월 임금</th><th scope="col">1일 평균임금</th><th scope="col">1일 통상임금</th><th scope="col">큰 쪽의 60%</th><th scope="col">하루 구직급여</th><th scope="col">날수</th><th scope="col">총액</th></tr></thead>
<tbody>
{%- assign rows = "low,mixed,high,part" | split: "," %}
{%- for k in rows %}{% assign r = u[k] %}
<tr><th scope="row">{% case k %}{% when "low" %}35세 · 가입 4년{% when "mixed" %}35세 · 가입 4년 · 고정급 {{ r.ordinaryMonthly | won }}{% when "high" %}52세 · 가입 12년{% when "part" %}28세 · 가입 2년 · 하루 4시간{% endcase %}</th><td>{{ r.monthlyWage | won }}</td><td>{{ r.avgDaily | won }}</td><td>{{ r.ordinaryDaily | won }}</td><td>{{ r.raw | won }}</td><td>{{ r.daily | won }} <small>{{ u.rule_labels[r.rule] }}</small></td><td>{{ r.days }}일</td><td><b>{{ r.total | won }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>

{% assign lo = u.low -%}
{%- assign mx = u.mixed -%}
{%- assign hi = u.high -%}
{%- if lo.rule == "floor-over-cap" and hi.rule == "floor-over-cap" -%}
월 {{ lo.monthlyWage | won }}을 받던 사람과 월 {{ hi.monthlyWage | won }}을 받던 사람이 하루 {{ lo.daily | won }}으로 같아요. 하한이 상한보다 높아서 하루 8시간 일한 사람은 모두 하한을 받기 때문이에요. 받는 날수만 나이와 가입 기간에 따라 달라요.
{%- elsif lo.rule == "cap" and hi.rule == "cap" -%}
월 {{ lo.monthlyWage | won }}을 고정급으로 받던 사람은 1일 통상임금 {{ lo.ordinaryDaily | won }}이 1일 평균임금 {{ lo.avgDaily | won }}보다 커서 통상임금으로 계산하고, 그 60%({{ lo.raw | won }})가 상한을 넘어 상한 {{ lo.daily | won }}을 받아요. 월 {{ hi.monthlyWage | won }}을 받던 사람도 상한 {{ hi.daily | won }}이라, 월급이 두 배 차이 나도 하루 금액은 같고 받는 날수만 나이와 가입 기간에 따라 달라요.
{%- else -%}
월 {{ lo.monthlyWage | won }}을 받던 사람은 기초일액의 60%가 {{ lo.raw | won }}이라 {{ u.rule_labels[lo.rule] }} {{ lo.daily | won }}을 받고, 월 {{ hi.monthlyWage | won }}을 받던 사람은 {{ u.rule_labels[hi.rule] }} {{ hi.daily | won }}을 받아요.{% if hi.daily > lo.daily %} 월급이 두 배 차이 나도 하루 구직급여 차이는 {{ hi.daily | minus: lo.daily | won }}이에요.{% endif %}
{%- endif %}
{%- if mx.baseFrom == "average" %} 같은 월 {{ mx.monthlyWage | won }}이라도 고정급이 {{ mx.ordinaryMonthly | won }}뿐이면 1일 통상임금({{ mx.ordinaryDaily | won }})이 1일 평균임금보다 적어 평균임금으로 계산하고, 하루 {{ mx.daily | won }}{% if mx.rule == "floor" or mx.rule == "floor-over-cap" %}(하한){% endif %}을 받아요.{% endif %}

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

{% assign six = site.data.rates.milestones | where: "key", "ui_six_day" | first -%}
{%- if six and six.status != "확정" -%}
### 실업급여를 주 6일 기준으로 준다던데요?
{{ six.on | kdate }}에 고용보험위원회가 심의한 개편안이에요. 하루 금액과 받는 날수는 그대로 두고, 주 7일이 아니라 무급휴일을 뺀 주 6일분씩 주는 안이라 총액은 같지만 한 달에 받는 돈은 줄고 받는 기간은 길어져요. 고용보험법이 바뀌어야 해서 아직 정해지지 않았고, 이 계산기의 하루 금액과 총액, '30일이면' 금액은 지금 법대로예요. 진행 상황은 [{{ site.data.changes.title }}]({{ '/changes/#c-ui_six_day' | relative_url }})에 있어요.

{% endif -%}
### 퇴직금을 받아도 실업급여를 받을 수 있나요?
네. 퇴직금과 구직급여는 서로 관계없어요. 퇴직금은 [퇴직금 계산기]({{ '/severance/' | relative_url }})로 따로 계산해 볼 수 있어요.
