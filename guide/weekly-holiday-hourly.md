---
permalink: /guide/weekly-holiday-hourly/
title: 주휴수당 포함 시급과 주 근무시간별 최소 월급
title_year: true
title_next_year: true
h1: 주휴수당을 포함하면 시급이 얼마인가요?
description: 주 15~40시간 일하면 주휴수당을 넣은 시급이 시급의 1.2배가 되는 이유와 최저임금 기준 연도별 금액, 주 12시간부터 40시간까지 한 달 최소 금액을 계산했어요. 주 15시간에서 생기는 계단과 근무일수보다 1주 시간이 중요한 이유도 정리했어요.
lede: 1주 소정근로시간이 15~40시간이면 그 5분의 1만큼 주휴시간이 붙어서, 주휴수당을 넣은 시급은 시급의 1.2배가 돼요. 주 근무시간별 한 달 최소 금액도 표로 정리했어요.
summary: 주휴 포함 시급이 1.2배인 이유, 주 12~40시간 한 달 최소 금액
calcs: [weekly, minimum]
order: 50
updated: 2026-12-25
sources:
  - { name: "근로기준법 제55조, 시행령 제30조(주휴일)" }
  - { name: "근로기준법 제18조 제3항(1주 15시간 미만 근로자)" }
  - { name: "근로기준법 시행령 별표 2(단시간근로자의 1일 소정근로시간)" }
  - { name: "최저임금법 시행령 제5조(월 환산 시간)" }
  - { name: "연도별 최저임금 고시", url: "https://www.minimumwage.go.kr" }
---
{%- assign g = site.data.examples.guides["weekly-holiday-hourly"] -%}
{%- assign c = g.cur -%}
{%- assign nx = g.next -%}
{%- assign cy = c.used_year -%}
{%- assign e = g.ex20 -%}
{%- assign r15 = g.rows | where: "hours", 15 | first -%}
{%- assign r16 = g.rows | where: "hours", 16 | first -%}
{%- assign r20 = g.rows | where: "hours", 20 | first -%}
{% comment %}
  숫자는 모두 scripts/calc/guides/weekly-holiday-hourly.mjs — 주휴수당·최저임금 계산기와 같은 엔진(weeklyHolidayPay,
  minimumWageMonthly, monthlyStandardHours)이 기준 달의 최저임금으로 계산한 값. nx 는 다음 해 최저임금이 자료에 있을 때만 있다.
  c.assumed 는 올해 최저임금이 자료에 없어 직전 해 값으로 계산했다는 뜻이다.
{% endcomment %}
{%- capture abt %}{% unless c.with_holiday_exact %}약 {% endunless %}{% endcapture -%}

1주 소정근로시간이 15시간 이상 40시간 이하이고 그 주를 개근했다면, 주휴수당까지 넣은 시급은 시급의 1.2배예요. {{ cy }}년 최저임금 {{ c.hourly | won }}으로는 {{ abt }}{{ c.with_holiday | won }}이에요.{% if nx %} {{ nx.year }}년 1월부터는 최저임금이 {{ nx.hourly | won }}이라 {% unless nx.with_holiday_exact %}약 {% endunless %}{{ nx.with_holiday | won }}이 돼요.{% endif %} 1주 15시간 미만이면 주휴수당이 없어서 시급 그대로예요. 그래서 주 14시간과 15시간 사이에서 일한 시간 임금과 주휴수당을 합친 한 달 최소 금액이 {{ g.jump.monthly | won }} 뛰어요.{% if c.assumed %} {{ c.year }}년 최저임금은 이 사이트 자료에 아직 없어서 이 글의 금액은 모두 {{ cy }}년 시급으로 계산했어요.{% endif %}

## 왜 1.2배가 되나요 {#why}

<p class="formula">주휴 포함 시급 = 시급 × (1 + 8 ÷ 40) = 시급 × 1.2</p>

주휴수당은 주휴시간만큼 받는 임금이에요. 주휴시간은 1주 소정근로시간을 40으로 나눠 8을 곱한 시간이라, 일하기로 한 시간의 5분의 1이에요. 주 20시간이면 4시간, 주 30시간이면 6시간이 붙어요. 한 주에 임금을 받는 시간이 일한 시간의 1.2배가 되니, 받은 돈을 일한 시간으로 나누면 주 15~40시간 안에서는 몇 시간을 일하든 시급 × 1.2가 나와요.

{{ cy }}년 최저임금으로 주 {{ e.hours }}시간 일하면 일한 시간 임금 {{ e.work_pay | won }}에 주휴 {{ e.holiday }}시간분 {{ e.holiday_pay | won }}이 붙어 한 주에 {{ e.total | won }}을 받아요. {{ e.hours }}시간으로 나누면 {{ abt }}{{ c.with_holiday | won }}이고, 일한 1시간마다 주휴수당이 {{ abt }}{{ c.per_hour_holiday | won }}씩 붙은 셈이에요. [이 값을 넣은 주휴수당 계산기]({{ '/weekly-holiday-pay/' | relative_url }}#hourly={{ c.hourly }}&weeklyHours={{ e.hours }})에서 결과 아래의 ‘주휴수당까지 넣어 계산한 실제 시급’도 같은 금액이에요.

<div class="table-wrap" role="region" aria-label="연도별 주휴 포함 시급" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">적용 연도</th><th scope="col">최저임금 시급</th><th scope="col">1시간마다 붙는 주휴수당</th><th scope="col">주휴 포함 시급</th></tr></thead>
<tbody>
<tr><th scope="row">{{ c.year }}년{% if c.assumed %} <small>{{ c.used_year }}년 값</small>{% endif %}</th><td>{{ c.hourly | won }}</td><td>{{ abt }}{{ c.per_hour_holiday | won }}</td><td><b>{{ abt }}{{ c.with_holiday | won }}</b></td></tr>
{%- if nx %}
<tr><th scope="row">{{ nx.year }}년</th><td>{{ nx.hourly | won }}</td><td>{% unless nx.with_holiday_exact %}약 {% endunless %}{{ nx.per_hour_holiday | won }}</td><td><b>{% unless nx.with_holiday_exact %}약 {% endunless %}{{ nx.with_holiday | won }}</b></td></tr>
{%- endif %}
</tbody>
</table>
</div>
<p class="table-cap">1주 소정근로시간이 15~40시간이고 그 주를 개근한 경우예요. 15시간 미만이면 주휴수당이 없어 최저임금 시급 그대로예요.{% unless nx %} {{ g.next_year }}년 최저임금은 {% if g.next_maybe_decided %}이미 고시됐을 수 있지만 이 사이트 자료에는 아직 없어요. 자료에 들어오면{% else %}아직 정해지지 않았어요. 해마다 8월 5일까지 결정되고(최저임금법 제8조), 정해지면{% endif %} 이 표에 함께 적어요.{% endunless %}</p>

계약서에 ‘시급(주휴수당 포함)’이라고 적혀 있다면 그 시급을 1.2로 나눠 보세요. 주 15~40시간 일하는데 1.2로 나눈 금액이 최저임금보다 적으면, 다시 말해 그 시급이 {{ cy }}년에는 {{ c.contract_min | won }}{% if nx %}, {{ nx.year }}년 1월부터는 {{ nx.contract_min | won }}{% endif %}보다 적으면 주휴수당을 빼고 본 시급이 최저임금에 못 미쳐요.

## 1.2배가 되지 않는 경우 {#not-1-2}

- **1주 15시간 미만**: 주휴수당이 없어서 시급 그대로예요. 이 경계에서 한 달 금액이 얼마나 갈리는지는 아래 [주 15시간에서 생기는 계단](#step-15)에 있어요.
- **결근한 주**: 주휴수당은 그 주에 일하기로 한 날을 모두 나와야 생겨요(근로기준법 시행령 제30조). 결근이 있는 주는 일한 시간의 임금만 받아요. 무엇이 결근인지는 [주휴수당 받는 조건]({{ '/weekly-holiday-pay/#conditions' | relative_url }})에 있어요.
- **1주 40시간을 넘는 시간**: 상시 5명 이상 사업장은 소정근로시간을 1주 40시간보다 길게 정할 수 없어서(근로기준법 제50조) 주휴시간도 8시간에서 멈춰요. 넘는 시간은 연장근로라 주휴시간은 더 붙지 않고 시급의 50%가 가산돼요(근로기준법 제56조).
- **통상 근로자가 주 6일인 사업장, 하루 8시간 넘게 일하기로 한 상시 5명 미만 사업장**: 주휴시간을 다르게 볼 수 있어서 1.2배가 아닐 수 있어요. [주휴수당 계산법]({{ '/weekly-holiday-pay/#formula' | relative_url }})에 어떻게 달라지는지 적어 두었어요.

## 주 근무시간별 한 달 최소 금액 {#by-hours}

시급제로 일해도 한 달로 놓고 보면 최소한 얼마를 받아야 하는지 계산할 수 있어요. 최저임금 계산기와 같은 식이에요(최저임금법 시행령 제5조).

<p class="formula">한 달 최소 금액 = 시급 × (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12</p>

365 ÷ 7 ÷ 12는 1년의 주 수를 12달에 고르게 나눈 값이에요. 주 15~40시간이면 괄호 안이 1주 소정근로시간의 1.2배라서, 주휴 포함 시급 × 1주 소정근로시간 × 365 ÷ 7 ÷ 12와 같아요. 예를 들어 {{ cy }}년 주 {{ e.hours }}시간은 {% if c.with_holiday_exact %}{{ c.with_holiday | won }}{% else %}{{ c.hourly | won }} × 1.2{% endif %} × {{ e.hours }}시간 × 365 ÷ 7 ÷ 12를 계산해 원 미만을 올린 {{ e.monthly | won }}이에요. 1원이라도 모자라면 최저임금에 못 미치니까 원 미만은 올려요. 주 40시간만은 최저임금 고시와 고용노동부가 쓰는 {{ g.m40.hours }}시간으로 계산해서, 식대로 센 {{ g.m40.law_hours }}시간으로 계산한 금액보다 조금 많아요([주 40시간의 월 환산 시간]({{ '/minimum-wage/#why-209' | relative_url }})).

<div class="table-wrap" role="region" aria-label="주 근무시간별 한 달 최소 금액" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">1주 소정근로시간</th><th scope="col">{{ cy }}년 한&nbsp;달 최소</th>{% if nx %}<th scope="col">{{ nx.year }}년</th>{% endif %}<th scope="col">주휴시간</th><th scope="col">월 환산 시간</th></tr></thead>
<tbody>
{%- for r in g.rows %}
<tr><th scope="row"><a href="{{ '/minimum-wage/' | relative_url }}#year={{ g.year }}&amp;weeklyHours={{ r.hours }}">{{ r.hours }}시간</a><br><small>{{ r.shape | join: '<br>' }}</small></th><td><b>{{ r.monthly | won }}</b></td>{% if nx %}<td>{{ r.next_monthly | won }}</td>{% endif %}<td>{% if r.eligible %}{{ r.holiday }}시간{% else %}없음{% endif %}</td><td>{{ r.month_hours }}시간</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">매주 개근하고, 같은 사업장 통상 근로자가 주 5일 × 8시간 일하는 경우예요. 월급제라면 이 금액이 최소 월급이에요. 주 40시간은 고시의 209시간이고, 다른 시간의 월 환산 시간은 소수 둘째 자리까지 반올림해 적은 값이에요. 금액은 끝수를 자르지 않은 시간으로 계산해 원 미만을 올렸어요. 1주 시간을 누르면 그 시간을 넣은 최저임금 계산기가 열려요.</p>

시급제라면 일한 시간 임금과 주휴수당이 주 단위로 쌓여서, 그달에 든 주의 수에 따라 받는 금액이 이 표와 딱 맞지는 않아요. {{ cy }}년 주 {{ e.hours }}시간이면 한 주에 {{ e.total | won }}이라 4주분은 {{ e.weeks4 | won }}, 5주분은 {{ e.weeks5 | won }}이에요. 한 달은 평균 365 ÷ 7 ÷ 12주라, 1년을 놓고 고르게 나눠 원 미만을 올리면 표의 {{ e.monthly | won }}이 돼요.

## 주 15시간에서 계단이 생겨요 {#step-15}

4주를 평균한 1주 소정근로시간이 15시간 미만이면 주휴일 규정이 적용되지 않아요(근로기준법 제18조 제3항). 그래서 주 {{ g.jump.from }}시간은 한 주에 {{ g.jump.paid_from }}시간분만 받지만, 주 {{ g.jump.to }}시간은 주휴시간이 붙어 {{ g.jump.paid_to }}시간분을 받아요. 1시간 더 일하기로 했을 뿐인데 임금을 받는 시간은 {{ g.jump.paid_to | minus: g.jump.paid_from }}시간(일한 시간 {{ g.jump.to | minus: g.jump.from }}시간, 주휴 {{ r15.holiday }}시간) 늘어요. 한 달로는 {{ cy }}년 기준 {{ g.jump.monthly | won }}{% if nx %}, {{ nx.year }}년 기준 {{ g.jump.next_monthly | won }}{% endif %} 차이예요. 15시간을 넘은 뒤에는 1시간 늘 때마다 1.2시간분씩 고르게 늘어요.

주마다 일하는 시간이 다르면 한 주만 보지 않고 4주를 평균해서 15시간이 되는지 봐요. 12시간인 주와 18시간인 주를 번갈아 일하기로 했다면 4주 평균이 15시간이라 주휴수당 대상이에요. 계산기에도 4주 평균 시간을 넣으면 돼요. 연차휴가와 퇴직금도 같은 15시간이 기준이라, 4주 평균 1주 15시간 미만이면 생기지 않아요([연차]({{ '/annual-leave/' | relative_url }}), [퇴직금]({{ '/severance/' | relative_url }})). 15시간을 피하려고 계약 시간을 쪼개는 경우는 [주 근로시간별 주휴수당]({{ '/weekly-holiday-pay/#by-hours' | relative_url }})에 적어 두었어요.

## 근무일수가 아니라 주 시간으로 정해져요 {#hours-not-days}

주휴시간은 하루에 몇 시간 일하는지가 아니라 1주에 몇 시간 일하기로 했는지로 정해져요. 주 4일 × 5시간과 주 5일 × 4시간은 둘 다 1주 {{ r20.hours }}시간이라 주휴시간이 {{ r20.holiday }}시간으로 같고, 한 달 최소 금액도 {{ r20.monthly | won }}으로 같아요. 주 4일 × 5시간이라고 하루 일하는 5시간을 주휴로 받는 게 아니에요.

주휴수당은 하루치(1일 소정근로시간) 임금인데, 1주 40시간보다 짧게 일하는 단시간근로자의 하루치는 4주 동안의 소정근로시간을 그 기간 통상 근로자의 총 소정근로일수로 나눠 정해요(근로기준법 시행령 별표 2). 통상 근로자가 주 5일 일하면 4주에 20일이라 하루치는 1주 소정근로시간 ÷ 5이고, 1주 소정근로시간 ÷ 40 × 8과 같은 값이에요. 그래서 {{ r16.shape | first }}({{ r16.hours }}시간)은 하루 8시간을 일해도 주휴시간이 {{ r16.holiday }}시간이고, {{ r15.shape | first }}({{ r15.hours }}시간)은 {{ r15.holiday }}시간이에요.

이 계산은 같은 사업장 통상 근로자가 주 5일 × 8시간 일하는 경우예요. 통상 근로자가 주 6일 일하는 사업장이나, 하루 8시간 넘게 일하기로 한 상시 5명 미만 사업장은 주휴시간이 달라질 수 있어요([주휴수당 계산법]({{ '/weekly-holiday-pay/#formula' | relative_url }})).
