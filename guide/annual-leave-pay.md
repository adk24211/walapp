---
permalink: /guide/annual-leave-pay/
title: 못 쓴 연차 15일 연차수당표와 주 3·4일 알바 연차 시간
title_year: true
h1: 못 쓴 연차 15일의 연차수당은 얼마인가요?
description: 월 통상임금이 최저임금 월급, 2,500,000원, 3,000,000원, 4,000,000원, 5,000,000원일 때 1일 통상임금과 못 쓴 연차 15일·11일의 연차수당을 계산했어요. 주 2~6일 알바가 근속 1년에 받는 연차 시간과 주 15시간 미만이면 연차가 없는 이유도 정리했어요.
lede: 주 5일·하루 8시간이면 연차수당은 월 통상임금 ÷ 209 × 8에 못 쓴 일수를 곱해요. 주 3·4일 알바도 1주 15시간 이상이면 연차가 생기는데, 일수가 아니라 시간으로 받아요.
summary: 월 통상임금별 연차 15일 수당, 주 3·4일 알바의 연차 시간
calcs: [leave]
order: 80
updated: 2026-12-24
sources:
  - { name: "근로기준법 제60조(연차 유급휴가)" }
  - { name: "근로기준법 제61조(연차 유급휴가의 사용 촉진)" }
  - { name: "근로기준법 제18조 제3항(1주 15시간 미만 근로자)" }
  - { name: "근로기준법 시행령 제6조(통상임금), 별표 2(단시간근로자의 근로조건)" }
  - { name: "대법원 2024.12.19 선고 2020다247190, 2023다302838 전원합의체(정기상여금과 통상임금)" }
  - { name: "대법원 2021.10.14 선고 2021다227100(1년 계약직의 연차)" }
  - { name: "연도별 최저임금 고시", url: "https://www.minimumwage.go.kr" }
---
{%- comment -%}
  숫자는 모두 scripts/calc/guides/annual-leave-pay.mjs — 연차 계산기와 같은 엔진(annualLeave)으로 계산한 값.
  · 주 5일 × 8시간: annualLeave({ monthlyOrdinary }) — 1일 통상임금 = 월 × 8 ÷ 209(원 미만 버림), 연차수당 = 1일 통상임금 × 일수.
    최저임금 월급 줄(m)은 기준 해의 최저임금 × 209. 다음 해 값(mn)은 자료에 있을 때만. m.assumed 면 기준 해 값이 자료에 없어 직전 해 값.
  · 단시간근로자: annualLeave({ daysPerWeek, dailyHours, hourly: 최저임금 }) — 별표 2(일수 × 주 시간 ÷ 40 × 8, 1시간 미만 올림).
  · 입사 첫해 단시간근로자를 시간으로 세는 방식은 고용노동부 자료로 확인하지 못해(docs/CALCULATORS.md) 숫자를 내지 않고 '불확실' 이라고만 적는다.
  · 사용 촉진·회계연도·5명 미만은 계산기 본문(/annual-leave/)으로 잇는다. 그쪽 소제목에 영문 id 가 없어 자동 id(한글)로 건다.
{%- endcomment -%}
{%- assign g = site.data.examples.guides["annual-leave-pay"] -%}
{%- assign m = g.mw -%}
{%- assign mn = g.mw_next -%}
{%- assign cy = m.used_year -%}
{%- assign x = g.ex -%}
{%- assign b = g.bonus -%}
{%- assign p = g.p38 -%}
{%- assign q = g.p46 -%}
{%- assign z = g.p34 -%}
{%- capture leave_url %}{{ '/annual-leave/' | relative_url }}{% endcapture -%}

주 5일·하루 8시간 일하는 사람이 못 쓴 연차 15일을 수당으로 받으면 1일 통상임금의 15배예요. 1일 통상임금은 월 통상임금 ÷ {{ g.std_hours }} × 8이라, 월 통상임금이 {{ x.monthly | won }}이면 하루 {{ x.daily | won }}, 15일이면 {{ x.pay15 | won }}이에요. {{ cy }}년 최저임금 월급 {{ m.monthly | won }}을 받는다면 {{ m.pay15 | won }}이에요.{% if mn %} {{ mn.year }}년 최저임금 월급 {{ mn.monthly | won }}으로는 {{ mn.pay15 | won }}이 돼요.{% endif %}{% if m.assumed %} {{ m.year }}년 최저임금은 이 사이트 자료에 아직 없어서 {{ cy }}년 값으로 계산했어요.{% endif %} 주 3·4일 알바도 1주 소정근로시간이 15시간 이상이면 연차가 생겨요. 다만 시간으로 받아서 근속 1년이면 1주 소정근로시간의 3배예요. 주 {{ p.days }}일 × {{ p.daily }}시간이면 {{ p.hours15 }}시간, 하루 {{ p.daily }}시간짜리로 {{ p.own_days }}일이에요.

## 1일 통상임금과 연차수당 계산법 {#formula}

<p class="formula">연차수당 = 월 통상임금 ÷ {{ g.std_hours }} × 8 × 못 쓴 연차 일수</p>

월 통상임금을 {{ g.std_hours }}로 나누면 시간당 통상임금이고, 하루 소정근로시간 8을 곱하면 1일 통상임금이에요(근로기준법 시행령 제6조). {{ g.std_hours }}는 주 40시간 일하는 사람이 주휴시간까지 넣어 한 달에 임금을 받는 시간으로, 최저임금 월급을 셀 때와 같은 숫자예요([{{ g.std_hours }}시간은 어디서 나왔나요]({{ '/minimum-wage/#why-209' | relative_url }})). 그래서 최저임금 월급을 받는 사람의 1일 통상임금은 최저임금 시급 × 8과 딱 맞아요.

월 통상임금 {{ x.monthly | won }}이면 {{ x.monthly | won }} × 8 ÷ {{ g.std_hours }} = {{ x.daily_exact | won }}에서 원 미만을 버린 {{ x.daily | won }}이 1일 통상임금이고, 15일분은 {{ x.pay15 | won }}이에요. 이 사이트는 1일 통상임금의 원 미만을 먼저 버리고 일수를 곱해요. 끝수를 버리는 곳이 다르면 아래 표와 조금 달라요. 일수를 곱한 뒤 한 번만 버리면 이 표에서 많아야 {{ g.rounding_gap | won }} 많고, 시간당 통상임금(월 통상임금 ÷ {{ g.std_hours }})의 원 미만을 먼저 버리면 많아야 {{ g.rounding_gap_hourly | won }} 적어요. [이 값을 넣은 연차 계산기]({{ leave_url }}#{{ x.share }})에서도 같은 금액이 나와요.

연차수당은 연차를 쓸 수 있는 1년이 지나 쓰지 못한 날이나, 퇴사해서 더는 쓸 수 없게 된 날만큼 받는 돈이에요. 일수만 정해지면 계산은 같아요.

## 월 통상임금별 연차수당 표 {#table}

<div class="table-wrap" role="region" aria-label="월 통상임금별 연차수당" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">월 통상임금</th><th scope="col">1일 통상임금</th><th scope="col">연차 15일<br><small>근속 1년</small></th><th scope="col">연차 11일<br><small>입사 첫해 최대</small></th></tr></thead>
<tbody>
<tr><th scope="row">{{ m.monthly | won }}<br><small>{{ cy }}년 최저임금 월급</small></th><td>{{ m.daily | won }}</td><td><b>{{ m.pay15 | won }}</b></td><td>{{ m.pay11 | won }}</td></tr>
{%- if mn %}
<tr><th scope="row">{{ mn.monthly | won }}<br><small>{{ mn.year }}년 최저임금 월급</small></th><td>{{ mn.daily | won }}</td><td><b>{{ mn.pay15 | won }}</b></td><td>{{ mn.pay11 | won }}</td></tr>
{%- endif %}
{%- for r in g.rows %}
<tr><th scope="row">{{ r.monthly | won }}</th><td>{{ r.daily | won }}</td><td><b>{{ r.pay15 | won }}</b></td><td>{{ r.pay11 | won }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">주 5일 × 8시간, 상시 5명 이상 사업장이에요. 15일은 근속 1년을 채우고 그 1년에 80% 이상 출근해 생긴 연차, 11일은 입사 첫해에 한 달 개근마다 1일씩 생긴 연차를 하나도 못 쓴 경우예요. 근속 3년이 되면 16일로 늘어 1일 통상임금 × 16이에요.{% unless mn %} {{ g.next_year }}년 최저임금은 {% if g.next_maybe_decided %}이미 정해졌을 수 있지만 이 사이트 자료에는 아직 없어요. 자료에 들어오면{% else %}아직 정해지지 않았어요. 정해지면{% endif %} 이 표에 그 줄을 더해요.{% endunless %}</p>

## 통상임금에 무엇을 넣나요 {#ordinary}

월 통상임금은 기본급에 매달 고정으로 받는 수당을 더한 금액이에요. 분기나 1년 단위로 주는 정기상여금도 들어가요. ‘지급일에 재직 중일 것’ 같은 재직 조건이 붙은 정기상여금도 통상임금이라고 대법원 전원합의체가 2024년 12월에 판단했어요(2020다247190, 같은 날 근무일수 조건을 다룬 2023다302838). 연장·야간수당처럼 일한 만큼 달라지는 돈은 넣지 않아요.

정기상여금을 빠뜨리면 연차수당이 적게 나와요. 기본급과 고정수당이 월 {{ b.base | won }}이고 정기상여금이 1년에 {{ b.annual | won }}이면, 상여금을 12로 나눈 {{ b.per_month | won }}을 더해 월 통상임금은 {{ b.total | won }}이에요. 연차 15일분은 상여금을 뺀 {{ b.pay15_base | won }}이 아니라 {{ b.pay15_total | won }}으로, {{ b.diff | won }} 많아요.

근로기준법 제60조는 연차휴가 기간의 임금을 취업규칙 등에서 정하는 통상임금 또는 평균임금으로 주라고 해요. 이 글과 계산기는 통상임금으로 계산해요. 취업규칙이 평균임금으로 정했다면 금액이 달라요.

## 주 3·4일 알바도 연차가 생겨요 {#part-time}

4주를 평균한 1주 소정근로시간이 15시간 이상이면 알바도 연차가 생겨요. 실제로 일한 시간이 아니라 계약으로 정한 시간이 기준이에요. 15시간 미만이면 연차 규정이 적용되지 않아서(근로기준법 제18조 제3항) 주 {{ z.days }}일 × {{ z.daily }}시간(주 {{ z.weekly }}시간)은 몇 년을 일해도 연차가 없어요. 주 40시간보다 짧게 일하기로 한 단시간근로자는 연차가 일수가 아니라 시간 단위로 생겨요(근로기준법 시행령 별표 2). 같은 사업장 통상 근로자가 주 40시간 일한다면 식은 이래요.

<p class="formula">연차 시간 = 통상 근로자의 연차 일수 × 1주 소정근로시간 ÷ 40 × 8 (1시간 미만은 1시간)</p>

근속 1년의 15일을 넣으면 15 × 8 ÷ 40 = 3이라, 연차 시간은 1주 소정근로시간의 3배예요(1주 시간이 정수가 아니어서 1시간 미만이 남으면 1시간으로 올려요). 하루 몇 시간을 일하든 평소 3주 동안 일하는 시간만큼 쉴 수 있는 셈이에요. 주 {{ p.days }}일 × {{ p.daily }}시간과 주 {{ q.days }}일 × {{ q.daily }}시간은 둘 다 주 {{ p.weekly }}시간이라 연차가 {{ p.hours15 }}시간으로 같아요. 자기 하루로 치면 앞의 사람은 {{ p.own_days }}일, 뒤의 사람은 {{ q.own_days }}일이에요.

<div class="table-wrap" role="region" aria-label="근무 형태별 연차 시간" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">근무 형태</th><th scope="col">근속 1년 연차</th><th scope="col">내 하루로 치면</th><th scope="col">근속 3년 연차</th><th scope="col">{{ cy }}년 최저임금 시급이면<br><small>근속 1년분 연차수당</small></th></tr></thead>
<tbody>
{%- for r in g.pt %}
<tr><th scope="row"><a href="{{ leave_url }}#{{ r.share | replace: '&', '&amp;' }}">주 {{ r.days }}일 × {{ r.daily }}시간</a><br><small>1주 {{ r.weekly }}시간{% unless r.part %}, 통상 근로자{% endunless %}</small></th>{% if r.eligible %}<td><b>{{ r.hours15 }}시간</b></td><td>{{ r.own_days }}일</td><td>{{ r.hours16 }}시간</td><td>{{ r.pay15 | won }}</td>{% else %}<td colspan="4">연차 없음</td>{% endif %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">같은 사업장 통상 근로자가 주 5일 × 8시간 일하고, 1년에 80% 이상 출근한 경우예요. 근속 3년의 16일은 1주 시간의 3.2배라 소수가 나오면 올려요(주 {{ p.days }}일 × {{ p.daily }}시간: {{ p.exact16 }}시간 → {{ p.hours16 }}시간). 마지막 열은 {{ cy }}년 최저임금 시급 {{ g.pt_hourly | won }} × 근속 1년 연차 시간이에요. 근무 형태를 누르면 그 값을 넣은 연차 계산기가 열려요.</p>

## 알바 연차수당은 남은 시간 × 시급 {#part-time-pay}

시간으로 받은 연차는 수당도 시간으로 계산해요. 못 쓴 시간에 시간당 통상임금을 곱해요. 시급제이고 다른 고정수당이 없다면 시급이 곧 시간당 통상임금이에요. {{ cy }}년 최저임금 {{ g.pt_hourly | won }}을 받고 주 {{ p.days }}일 × {{ p.daily }}시간 일한 사람이 근속 1년 연차 {{ p.hours15 }}시간을 하나도 못 쓰면 {{ g.pt_hourly | won }} × {{ p.hours15 }}시간 = {{ p.pay15 | won }}이에요([계산기로 보기]({{ leave_url }}#{{ p.share }})).

월급제 알바는 월 통상임금을 그 사람의 월 환산 시간, 곧 (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12로 나눠 시간당 통상임금을 구해요. 주 40시간의 {{ g.std_hours }}시간도 이 식에서 나온 값이에요. 연차 계산기에서 ‘월급’을 고르고 근무 시간을 넣으면 이 식으로 계산해요.

## 이 글이 계산하지 않은 경우 {#limits}

- **입사 첫해 알바**: 첫해에는 한 달 개근마다 1일씩 최대 11일이 생겨요(근로기준법 제60조). 그런데 단시간근로자의 첫해 연차를 시간으로 어떻게 세는지, 특히 1시간 미만을 달마다 올리는지 모인 시간에서 한 번 올리는지는 고용노동부 자료로 확인하지 못해 **불확실**해요. 그래서 첫해 알바의 연차 시간은 표에 넣지 않았어요. 계산기는 모인 시간에서 한 번 올리고, 달마다 올리면 달라지는 경우 그 시간도 함께 보여 줘요.
- **1년 계약**: 계약 기간 1년을 딱 채우고 그만두면 15일은 생기지 않아서, 수당을 받을 수 있는 연차는 첫해에 생긴 최대 11일까지예요([1년만 일하고 그만두면]({{ leave_url }}#one-year)).
- **연차 사용 촉진**: 회사가 근로기준법 제61조의 절차를 제대로 밟았다면 못 쓴 연차의 수당을 주지 않아도 돼요([연차수당을 받지 못하는 경우]({{ leave_url }}#연차수당을-받지-못하는-경우)). 이 글의 금액은 사용 촉진이 없었던 경우예요.
- **회계연도 기준**: 1월 1일에 연차를 한꺼번에 주는 회사는 일수가 입사일 기준과 다를 수 있어요. 퇴사할 때 어떻게 정산하는지는 [회계연도 기준으로 주는 회사]({{ leave_url }}#회계연도-기준으로-주는-회사)에 있어요. 이 글과 계산기는 입사일 기준이에요.
- **상시 5명 미만 사업장**: 근로기준법의 연차 조항이 적용되지 않아 법으로 정한 연차수당도 없어요. 회사 규정에 연차가 있다면 그 규정대로예요([연차가 생기는 규칙]({{ leave_url }}#rules)).
