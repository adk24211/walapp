---
permalink: /guide/severance-ordinary-wage/
title: 퇴직금 평균임금보다 통상임금이 많을 때 계산법
h1: 평균임금보다 통상임금이 많으면 퇴직금은 어떻게 계산하나요?
description: 월 3,000,000원을 모두 고정급으로 받고 3년 일한 퇴직금을 주 5일과 주 6일로 계산해 1일 평균임금과 1일 통상임금을 견줬어요. 근로기준법 제2조 제2항, 고용노동부 행정해석과 법제처 해석, 반대 판결도 정리했어요.
lede: 고정급만 받는다면 퇴직금이 평균임금이 아니라 통상임금으로 계산될 수 있어요. 얼마나 차이 나는지와 해석이 엇갈리는 지점을 정리했어요.
summary: 1일 통상임금이 더 많을 때 퇴직금 계산, 행정해석과 반대 판결
calcs: [severance, unemployment]
order: 30
updated: 2026-12-24
sources:
  - { name: "근로기준법 제2조 제2항(평균임금이 통상임금보다 적으면), 제50조(근로시간)" }
  - { name: "근로기준법 시행령 제6조(통상임금)·별표 2(단시간근로자)" }
  - { name: "고용노동부 행정해석 근로기준정책과-579(2023.2.22)" }
  - { name: "법제처 법령해석 26-0209(2026.5.26 회신)" }
  - { name: "대구지방법원 2024나318050(2025.8.21)" }
  - { name: "대법원 2024.12.19 선고 2020다247190(재직 조건)·2023다302838(근무일수 조건) 전원합의체 — 조건이 붙은 정기상여금도 통상임금" }
  - { name: "고용보험법 제45조 제2항(실업급여 기초일액)", url: "https://www.law.go.kr/법령/고용보험법" }
---
{%- comment -%}
  숫자는 모두 scripts/calc/guides/severance-ordinary-wage.mjs — 퇴직금 엔진(E.severance)에 월 3,000,000원(모두 고정급),
  기준 해 3년 전 1월 1일 ~ 지난해 12월 31일(3년 0일)을 주 5일·8시간과 주 6일·6시간 40분으로 넣은 값,
  그리고 3개월 날수(89~92일)마다 견준 1일 평균임금과 1일 통상임금. '약 14~17%' 는 8 × 날수 ÷ 627 − 1(13.6~17.4%).
{%- endcomment -%}
{%- assign g = site.data.examples.guides["severance-ordinary-wage"] -%}
{%- assign f = g.five -%}
{%- assign x = g.six -%}
{%- capture calc5 %}{{ '/severance/' | relative_url }}#{{ f.share }}{% endcapture -%}
{%- capture calc6 %}{{ '/severance/' | relative_url }}#{{ x.share }}{% endcapture -%}
1일 통상임금이 1일 평균임금보다 많으면 퇴직금은 통상임금으로 계산해요. 근로기준법 제2조 제2항이 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 한다고 정하고, 고용노동부와 법제처도 이 조항이 퇴직금에 적용된다고 봤어요. 월급이 모두 기본급·고정수당이고 주 5일·하루 8시간 일하면 1일 통상임금이 약 14~17% 많아서 드문 경우가 아니에요. 월 {{ g.monthly | won }}을 받으며 {{ g.years }}년 일했다면 퇴직금은 {{ f.amount | won }}으로, 평균임금으로만 계산한 {{ f.amount_average | won }}보다 {{ f.diff | won }} 많아요. 다만 평균임금이 평소 임금을 제대로 반영한다면 통상임금이 더 많다는 이유만으로 통상임금을 쓸 수는 없다는 판결도 있어서, 회사가 계산한 금액과 다를 수 있어요.

## 고정급만 받으면 왜 통상임금이 더 많아지나요 {#why}

두 1일 임금은 같은 월급을 서로 다른 날수로 나눠요. 1일 평균임금은 퇴직 전 3개월 동안 받은 임금을 쉬는 날까지 모든 날(89~92일)로 나눠요. 1일 통상임금은 월급을 일하는 시간과 유급 주휴시간(주 40시간이면 월 {{ f.month_hours }}시간)으로 나눈 시간급에 하루 소정근로시간(주 5일·주 {{ f.weekly_hours }}시간이면 {{ f.day_hm }})을 곱해요. 그래서 주 5일이면 통상임금은 한 달을 {{ f.month_days }}일({{ f.month_hours }}시간 ÷ {{ f.day_hm }})로, 평균임금은 한 달을 {{ g.by_days.first.month_days }}~{{ g.by_days.last.month_days }}일로 나누는 셈이라 1일 통상임금이 늘 많아요. 월 {{ g.monthly | won }}을 모두 고정급으로 받는 사람을 3개월 날수별로 견주면 이래요.

<div class="table-wrap" role="region" aria-label="3개월 날수별 1일 평균임금과 1일 통상임금" tabindex="0">
<table class="num-table sticky-first" id="days-table">
<thead><tr><th scope="col">퇴직 전 3개월(예)</th><th scope="col">1일 평균임금</th><th scope="col">주 5일·하루 {{ f.day_hm }}<br><small>1일 통상임금 {{ f.ord_daily | comma2 }}원</small></th><th scope="col">주 6일·하루 {{ x.day_hm }}<br><small>1일 통상임금 {{ x.ord_daily | comma2 }}원</small></th></tr></thead>
<tbody>
{%- for r in g.by_days %}
<tr><th scope="row">{{ r.span }}({{ r.days }}일)</th><td>{{ r.avg_daily | comma2 }}원</td><td>{% if r.five_pct > 0 %}+{{ r.five_pct }}%{% elsif r.five_pct < 0 %}−{{ r.five_pct | abs }}%{% else %}0%{% endif %}</td><td>{% if r.six_pct > 0 %}+{{ r.six_pct }}%{% elsif r.six_pct < 0 %}−{{ r.six_pct | abs }}%{% else %}0%{% endif %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">1일 평균임금은 3개월 임금 {{ g.total3 | won }}을 날수로 나눈 금액이에요. 오른쪽 두 열은 1일 통상임금이 1일 평균임금보다 많은(+) 비율이나 적은(−) 비율이고, 퇴직금은 둘 중 큰 금액으로 계산해요.</p>

주 5일·하루 {{ f.day_hm }}이면 3개월이 가장 짧은 {{ g.by_days.first.days }}일이어도 1일 통상임금이 {{ g.five_pct_min }}%, 가장 긴 {{ g.by_days.last.days }}일이면 {{ g.five_pct_max }}% 많아요. 2월이 낀 3개월이 짧고(89~91일), 2월 없이 31일인 달이 두 번 든 3개월이 가장 길어요(92일). 주 5일·하루 {{ f.day_hm }}인데 평균임금이 더 많다면, 대개 3개월 임금에 연장·야간수당이나 실적에 따라 달라지는 성과급처럼 통상임금이 아닌 돈이 들어 있을 때예요.

## 월 {{ g.monthly | won }}, {{ g.years }}년 근무로 계산하면 {#example}

{{ g.start | kdate }}부터 {{ g.last_work | kdate }}까지 일한 사람을 주 5일·하루 {{ f.day_hm }}과 주 6일·하루 {{ x.day_hm }}(둘 다 주 {{ f.weekly_hours }}시간)으로 나눠 계산했어요. 날짜와 월급이 같으니 1일 평균임금은 같고, 1일 통상임금만 달라요.

<div class="table-wrap" role="region" aria-label="주 5일과 주 6일의 퇴직금" tabindex="0">
<table class="num-table sticky-first" id="example-table">
<thead><tr><th scope="col">계산</th><th scope="col">주 5일·하루 {{ f.day_hm }}</th><th scope="col">주 6일·하루 {{ x.day_hm }}</th></tr></thead>
<tbody>
<tr><th scope="row">1일 평균임금<br><small>{{ g.total3 | won }} ÷ {{ g.period_days }}일</small></th><td>{{ f.avg_daily | comma2 }}원</td><td>{{ x.avg_daily | comma2 }}원</td></tr>
<tr><th scope="row">1일 통상임금</th><td>{{ g.monthly | won }} × {{ f.ratio_n }} ÷ {{ f.ratio_d }}<br><b>{{ f.ord_daily | comma2 }}원</b></td><td>{{ g.monthly | won }} × {{ x.ratio_n }} ÷ {{ x.ratio_d }}<br><b>{{ x.ord_daily | comma2 }}원</b></td></tr>
<tr><th scope="row">퇴직금<br><small>둘 중 큰 1일 임금으로</small></th><td><b>{{ f.amount | won }}</b><br><small>{% if f.base_from == "ordinary" %}통상임금 기준{% else %}평균임금 기준{% endif %}</small></td><td><b>{{ x.amount | won }}</b><br><small>{% if x.base_from == "ordinary" %}통상임금 기준{% else %}평균임금 기준{% endif %}</small></td></tr>
<tr><th scope="row">평균임금으로만 계산하면</th><td>{{ f.amount_average | won }}</td><td>{{ x.amount_average | won }}</td></tr>
<tr><th scope="row">차이</th><td>{{ f.diff | won }}</td><td>{{ x.diff | won }}</td></tr>
</tbody>
</table>
</div>
<p class="table-cap">{{ g.start | dotdate }} 입사, {{ g.last_work | dotdate }} 마지막 근무(퇴직일 {{ g.retire | dotdate }}, 재직 {{ g.service_days | comma }}일), 평균임금 기간 {{ g.period_start | dotdate }}~{{ g.period_end | dotdate }}({{ g.period_days }}일)이에요. 퇴직금 = 1일 임금 × 30일 × {{ g.service_days | comma }}일 ÷ 365예요. 1일 임금은 소수 둘째 자리까지 보여 주기만 하고, 퇴직금은 버리지 않은 1일 임금으로 계산해 끝에서 원 미만을 한 번 버려요. 그래서 표의 1일 임금으로 따라 계산하면 1원 적게 나올 수 있어요.</p>

{% if f.base_from == "ordinary" %}주 5일이면 1일 통상임금이 평균임금보다 {{ f.ord_over_avg_pct }}% 많아서 퇴직금도 평균임금으로만 계산한 것보다 {{ f.diff | won }} 많아요.{% endif %} {% if x.base_from == "ordinary" %}주 6일은 같은 날짜인데 차이가 {{ x.diff | won }}뿐이에요.{% if g.period_days == g.by_days.last.days and g.six_average_days.size > 0 %} 이 예는 퇴직 전 3개월이 {{ g.period_days }}일로 가장 길어 1일 평균임금이 가장 적은 경우라서 통상임금이 {{ x.ord_over_avg_pct }}% 많을 뿐이고, 같은 임금이라도 3개월이 {{ g.six_average_days | join: "·" }}일이었다면 평균임금으로 계산해요.{% endif %}{% else %}주 6일은 같은 날짜인데 평균임금이 더 많아서 평균임금으로 계산해요.{% endif %} 두 경우 모두 [퇴직금 계산기]({{ '/severance/' | relative_url }})에 같은 값을 넣으면 계산 과정을 한 줄씩 볼 수 있어요: [주 5일·하루 8시간으로 계산]({{ calc5 | strip }}), [주 6일·하루 6.67시간으로 계산]({{ calc6 | strip }}).

## 주 6일이면 왜 평균임금과 거의 같아지나요 {#six-days}

같은 주 40시간이라도 주 6일이면 하루 소정근로시간이 {{ x.day_hm }}이고, 주휴도 하루치라 {{ x.holiday_hm }}이에요. 그래서 1일 통상임금이 월 통상임금 × {{ x.ratio_n }} ÷ {{ x.ratio_d }}로, 주 5일(× {{ f.ratio_n }} ÷ {{ f.ratio_d }})보다 {{ g.six_below_five_pct }}% 적어요. 한 달을 {{ x.month_days }}일({{ x.ratio_d }} ÷ {{ x.ratio_n }})로 나누는 셈이라 3개월 임금을 89~92일로 나누는 평균임금과 거의 같아요.
{%- if g.six_average_days.size > 0 and g.six_ordinary_days.size > 0 %} 위 표처럼 고정급만 받아도 3개월이 {{ g.six_average_days | join: "·" }}일이면 평균임금이, {{ g.six_ordinary_days | join: "·" }}일이면 통상임금이 조금 많아요.{% endif %} 여기에 연장수당처럼 통상임금이 아닌 돈이 조금만 있어도 평균임금이 앞서니, 주 6일이면 평균임금이 더 많은 경우가 흔해요. 주휴시간을 하루치가 아니라 8시간으로 보는 곳도 있는데, 그러면 월 기준시간이 {{ x.h8_month_hours }}시간이 되어 1일 통상임금이 {{ x.h8_ord_daily | comma2 }}원으로 줄고 위 예의 퇴직금은 {% if x.h8_base_from == "average" %}평균임금으로 계산한 {% endif %}{{ x.h8_amount | won }}이에요. 위 예를 퇴직금 계산기에 넣으면 결과 화면에 이 금액도 함께 나와요.

1주 40시간보다 짧게 일하는 단시간근로자는 하루 시간을 4주 소정근로시간 ÷ 같은 기간 통상 근로자의 소정근로일수로 봐요(근로기준법 시행령 별표 2). 통상 근로자가 주 5일이면 1주 시간 ÷ 5라 주 4일 × 8시간은 하루 6.4시간이에요. 주 6일 일하는 단시간근로자라면 퇴직금 계산기는 같은 사업장의 통상 근로자도 주 6일 일한다고 보고 넣은 하루 시간을 그대로 써요. 통상 근로자가 주 5일일 때의 금액은 결과 화면에 따로 나와요.

## 고용노동부·법제처 해석과 반대 판결 {#interpretations}

고용노동부 행정해석(근로기준정책과-579, 2023.2.22)과 법제처 법령해석(26-0209, 2026.5.26 회신)은 1일 통상임금이 더 많으면 통상임금으로 퇴직금을 계산해야 한다고 봤어요. 법제처는 퇴직급여법이 근로기준법 제2조 제2항을 빼는 규정을 따로 두지 않았으니 퇴직금에도 이 조항이 적용된다고 했어요. 고용노동부 퇴직금 계산기도 1일 통상임금이 더 많으면 그것으로 계산해요. 그래서 이 사이트의 퇴직금 계산기는 1일 평균임금과 1일 통상임금 중 큰 금액으로 계산해요.

반대로, 평균임금이 평소 임금을 제대로 반영하면 단순히 통상임금이 더 많다는 이유만으로는 통상임금을 쓸 수 없다는 판결(대구지방법원 2024나318050, 2025.8.21)도 있어요. 그래서 퇴직금 계산기는 통상임금으로 계산했을 때 평균임금으로만 계산한 금액도 결과 화면에 함께 보여 줘요. 회사가 평균임금으로 계산했다면 그 차이를 두고 다툼이 생길 수 있어요. 위 예라면 주 5일은 {{ f.diff | won }}, 주 6일은 {{ x.diff | won }}이 그 차이예요.

[실업급여]({{ '/unemployment/' | relative_url }})는 고용보험법 제45조 제2항이 따로 정하고 있어서 같은 방식으로 통상임금과 비교해요.

## 계산기에 넣을 때 확인할 것 {#inputs}

- **월 통상임금**: 월 임금이 모두 매달 고정으로 받는 돈이면 퇴직금 계산기의 ‘월 임금이 모두 매달 고정으로 받는 돈이에요’를 체크한 그대로 두세요(월 통상임금 = 월 임금). 연장·야간수당처럼 고정급이 아닌 돈이 섞였거나 정기상여금이 있으면 체크를 풀고, 기본급과 고정수당에 정기상여금의 1/12을 더한 금액을 넣어요. 정기상여금은 재직 조건이 붙어도 통상임금이에요(대법원 2024.12.19 선고 2020다247190 전원합의체, 같은 날 근무일수 조건을 다룬 2023다302838).
- **근로시간**: 1일 통상임금은 시간급에 하루 소정근로시간을 곱한 금액이에요(근로기준법 시행령 제6조). 주 5일·하루 8시간이면 월 통상임금 × {{ f.ratio_n }} ÷ {{ f.ratio_d }}예요. 주 6일·주 40시간이면 하루 시간 칸에 6.67을 넣어요(6시간 40분).
- **사업장 규모**: 상시 5명 이상 사업장의 소정근로시간은 법정근로시간인 하루 8시간·1주 40시간(근로기준법 제50조)을 넘을 수 없어서, 계산기에 그보다 긴 시간을 넣으면 계산하지 않고 알려 줘요. 넘는 시간은 연장근로라 월급에 연장수당이 들어 있으니, 연장근로를 뺀 시간과 연장수당을 뺀 월 통상임금을 넣어 주세요. 상시 5명 미만 사업장은 이 한도가 없어서 ‘상시 5명 미만 사업장이에요’를 체크하면 정한 시간을 모두 소정근로시간으로 계산해요. 주 6일 × 8시간이면 월 통상임금 × 8 ÷ ((48 + 8) × 365 ÷ 7 ÷ 12)예요. 이런 사업장에서 통상 근로자의 1주 시간을 어떻게 보는지는 [퇴직금 계산기]({{ '/severance/#l-title' | relative_url }})의 ‘이 계산에 들어 있지 않은 것’에 적었어요.
