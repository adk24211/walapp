---
layout: calculator
calc: minimum
permalink: /minimum-wage/
title: 최저임금 월급 계산기
title_year: true
# 10~12월에 다음 해 최저임금이 정해져 있으면 제목을 '(2026·2027년 기준)' 처럼 두 해로 쓴다(_layouts/default.html).
title_next_year: true
h1: 최저임금 월급 계산기
description: 주 근로시간을 넣으면 올해와 내년 최저임금으로 받아야 할 최소 월급을 계산하고, 내 월급이 최저임금보다 적은지 확인해요. 월 환산 기준시간(209시간)이 어떻게 나오는지도 보여줘요.
lede: 주 몇 시간 일하는지만 알면 받아야 할 최소 월급이 나와요. 내 월급을 넣으면 모자라는 금액도 보여줘요.
basis: [minimum_wage]
related: [weekly-holiday-pay, salary, insurance]
# 결과 아래 처음부터 펼친 핵심 해설(h2 id) — 나머지는 접힌 \'자세한 설명\' 안. _layouts/calculator.html
open: [years, why-209, check]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 시급 10,320원, 2027년 시급 10,700원(최저임금위원회 2026.7.14 의결)" }
  - { date: "2026-11-30", text: "최소 월급이 세전 금액이라는 안내와 주휴수당, 실수령액 계산기로 가는 길을 본문에 더함" }
  - { date: "2026-12-01", text: "주 40시간이 아닌 경우 월 환산 시간을 정수로 반올림하지 않고 법 계산식 그대로 써서 최소 월급과 최저임금 이상·미만 판정을 고침(2026년 주 20시간 1,073,280원 → 1,076,229원, 주 35시간 1,888,560원 → 1,883,400원). 주 40시간은 고시의 209시간 그대로" }
  - { date: "2026-12-01", text: "최저임금이 아직 정해지지 않은 해로 계산한 결과를 복사하면 직전 해 금액으로 계산한 예상이라고 함께 적음" }
  - { date: "2026-12-01", text: "주 40시간을 넘게 넣었을 때 ‘상시 5명 미만 사업장’ 최소 월급은 주휴 8시간 기준이라고 밝히고, 하루 8시간을 넘는 주 5일 근무면 주휴도 그 하루치라 더 많다는 금액을 함께 보임(2026년 주 45시간: 주휴 8시간 기준 2,376,672원, 주 5일 × 9시간이면 2,421,515원). 주 40시간의 209시간은 주 5일 기준이고, 월~토 하루 6시간 40분이면 고용노동부 상담 사례는 주휴 6시간 40분(월 약 202.78시간, 2026년 최소 월급 2,092,667원)으로 본다고 본문과 결과에 적음" }
  - { date: "2027-01-01", text: "2027년 최저임금 시급 10,700원이 기본값이 돼요", planned: true }
  - { date: "2026-12-25", text: "결과 아래에 연도별 최저임금, 209시간, 내 월급이 최저임금보다 적은지 보는 법을 펼쳐 두고 해설 글로 이음. 다음 해 최저임금이 고시 기한이 지나도록 자료에 없을 때의 문장을 고침" }
basis_text: 최저임금법, 연도별 최저임금 고시
notes:
- k: 적용 연도
  v: 최저임금은 매년 1월 1일에 바뀌어요. 내년 금액이 결정됐다면 내년으로도 계산해 볼 수 있어요.
- k: 1주 소정근로시간
  v: 계약서에 정한 1주 근무시간이에요. 주 15시간 이상이면 주휴시간이 함께 붙어요.
- k: 내 월급
  v: 최저임금에 들어가는 임금만 넣어요. 기본급, 매달 고정으로 주는 수당, 매달 주는 상여금과 현금 복리후생비를 더하고 연장·야간·휴일수당은 빼요.
limits:
- 수습 기간 감액(최대 3개월, 90%)
- 감시·단속적 근로자(최저임금은 100% 적용되지만, 승인받은 경우 주휴·근로시간 규정이 달라 월 환산 시간이 달라요), 동거 친족만 쓰는 사업·가사사용인처럼 최저임금 적용이 제외되는 경우
- 도급제·성과급제 임금
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign m = ex.minimum -%}

## {{ m.year }}년{% unless m.next_assumed %}과 {{ m.next_year }}년{% endunless %} 최저임금 {#years}

<div class="table-wrap" role="region" aria-label="최저임금 표" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col"></th><th scope="col">시급</th><th scope="col">일급(8시간)</th><th scope="col">월급(209시간)</th><th scope="col">연봉 환산</th></tr></thead>
<tbody>
<tr><th scope="row">{{ m.year }}년{% if n.min_wage_assumed %}<small class="nw">(예상)</small>{% endif %}</th><td>{{ m.hourly | won }}</td><td>{{ m.hourly | times: 8 | won }}</td><td><b>{{ m.hourly | times: 209 | won }}</b></td><td>{{ m.hourly | times: 209 | times: 12 | won }}</td></tr>
{%- unless m.next_assumed %}
<tr><th scope="row">{{ m.next_year }}년</th><td>{{ m.next_hourly | won }}</td><td>{{ m.next_hourly | times: 8 | won }}</td><td><b>{{ m.next_hourly | times: 209 | won }}</b></td><td>{{ m.next_hourly | times: 209 | times: 12 | won }}</td></tr>
{%- endunless %}
</tbody>
</table>
</div>

{% if n.min_wage_assumed %}{{ m.year }}년 최저임금은 아직 이 사이트 자료에 없어서 {{ m.hourly | won }}(직전 해 값)으로 적었어요. {% endif %}{% if m.next_assumed %}{% if m.next_deadline_passed %}{{ m.next_year }}년 최저임금은 고시 기한({{ m.year }}년 8월 5일)이 지났지만 아직 이 사이트 자료에 들어오지 않았어요. 해마다 7월쯤 최저임금위원회가 의결하고, 고용노동부가 8월 5일까지 결정해 고시해요(최저임금법 제8조·제10조).{% else %}{{ m.next_year }}년 최저임금은 아직 정해지지 않았어요. 해마다 7월쯤 최저임금위원회가 의결하고, 고용노동부가 8월 5일까지 결정해 고시해요(최저임금법 제8조·제10조).{% endif %}{% else %}{{ m.next_year }}년 최저임금은 올해보다 {{ m.next_hourly | minus: m.hourly | won }} 올라요. 주 40시간 월급으로는 {{ m.next_hourly | minus: m.hourly | times: 209 | won }} 차이예요.{% endif %} 최저임금은 매년 1월 1일부터 적용되고, 업종이나 지역에 관계없이 같아요. 최저임금과 함께 새해에 바뀌는 4대보험 요율, 실업급여 하한은 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 모아 두었어요.

## 209시간은 어디서 나왔나요 {#why-209}

<p class="formula">(1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12</p>

주 40시간 일하면 [주휴시간]({{ '/weekly-holiday-pay/' | relative_url }}) 8시간이 붙어 1주 48시간분을 받아요. 1년은 365 ÷ 7 = 약 52.14주이고 12로 나누면 한 달 약 4.345주예요. 48시간 × 365 ÷ 7 ÷ 12는 208.57시간인데, 최저임금 고시와 고용노동부가 주 40시간의 월 환산 시간을 209시간으로 정해 알려서 Walapp도 주 40시간은 209시간으로 계산해요. 주 근로시간이 다르면 이 계산식(최저임금법 시행령 제5조)을 끝수를 자르지 않고 그대로 써요.

주휴 8시간(209시간)은 주 5일 × 8시간 기준이에요. 같은 주 40시간이라도 월~토 하루 6시간 40분씩 주 6일 일하면, 고용노동부 상담 사례는 주휴시간을 하루치인 6시간 40분으로 봐서 월 환산 시간이 (40 + 40 ÷ 6) × 365 ÷ 7 ÷ 12 ≈ 202.78시간이에요. 이 계산기는 주 근무일수를 묻지 않아 주 40시간을 209시간으로 계산하고, 주 40시간이면 202.78시간 기준의 최소 월급과 판정도 결과 아래에 함께 적어요.

## 주 근로시간별 최소 월급

<div class="table-wrap" role="region" aria-label="최저임금 표" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">1주 소정근로시간</th><th scope="col">주휴시간</th><th scope="col">월 환산 시간</th><th scope="col">{{ m.year }}년 최소 월급</th>{% unless m.next_assumed %}<th scope="col">{{ m.next_year }}년</th>{% endunless %}</tr></thead>
<tbody>
{%- for r in m.by_hours %}
<tr><th scope="row">{{ r.weeklyHours }}시간</th><td>{{ r.holiday }}시간</td><td>{{ r.hours }}시간</td><td><b>{{ r.monthly | won }}</b></td>{% unless m.next_assumed %}<td>{{ r.next_monthly | won }}</td>{% endunless %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">주 40시간은 고시의 209시간이고, 다른 시간은 법 계산식 그대로 계산해 월 환산 시간을 소수 둘째 자리까지 적었어요. 최소 월급은 1원이라도 모자라지 않게 원 미만을 올렸어요.</p>

## 내 월급이 최저임금보다 적은지 볼 때 {#check}

월급 전체를 비교하지 않고, 최저임금에 들어가는 임금만 더해서 비교해요(최저임금법 제6조).

<div class="table-wrap" role="region" aria-label="최저임금 산입 범위" tabindex="0">
<table class="num-table case-table">
<thead><tr><th scope="col">구분</th><th scope="col" class="txt">무엇이 해당하나</th></tr></thead>
<tbody>
<tr><th scope="row">넣는 것</th><td class="txt">기본급, 매달 고정으로 주는 직무·직책수당 같은 수당, 매달 주는 정기상여금, 식대·교통비 같은 현금 복리후생비. 정기상여금과 현금 복리후생비는 2024년부터 전액 들어가요.</td></tr>
<tr><th scope="row">빼는 것</th><td class="txt">연장·야간·휴일근로 수당, 연차수당, 한 달을 넘는 기간마다 주는 상여금, 현물로 주는 식사.</td></tr>
</tbody>
</table>
</div>

이렇게 더한 금액을 위 표의 월 환산 시간으로 나눈 시급이 최저임금보다 적으면 위반이에요. 위반하면 3년 이하의 징역이나 20,000,000원 이하의 벌금에 처해질 수 있어요(최저임금법 제28조). 연봉·월급을 시급으로 바꿔 견주는 예는 [월급에서 시급 구하기]({{ '/guide/hourly-from-salary/' | relative_url }})에 있어요.

{% comment %} 실수령액 계산기를 '월급' 칸에 이 해 주 40시간 최소 월급을 넣은 채로 연다(공유 주소와 같은 # 뒤 값) {% endcomment -%}
{%- assign m40 = m.by_hours[0] -%}
위의 최소 월급은 세금과 보험료를 빼기 전 금액이에요. 주 {{ m40.weeklyHours }}시간 최소 월급 {{ m40.monthly | won }}을 받을 때 통장에 들어오는 금액은 [이 월급을 넣은 연봉 실수령액 계산기]({{ '/salary/' | relative_url }}#basis=month&amount={{ m40.monthly }})에서 바로 볼 수 있어요. 주 근로시간별로 4대보험과 세금이 얼마 빠지는지는 [최저임금 월급의 실수령액 해설]({{ '/guide/minimum-wage-net-pay/' | relative_url }})에 표로 있어요. 시급제로 일하면서 주휴수당을 따로 받는다면 [주휴수당 계산기]({{ '/weekly-holiday-pay/' | relative_url }})로 한 주에 얼마가 붙는지 볼 수 있어요.

## 예외 {#exceptions}

수습 기간에는 1년 이상 근로계약을 맺은 경우에 한해 수습 시작일부터 3개월까지 최저임금의 90%를 줄 수 있어요. 단순 노무 업무는 수습이어도 감액할 수 없어요. 정신·신체 장애로 근로 능력이 현저히 낮은 사람은 고용노동부 인가를 받으면 적용이 제외될 수 있어요(최저임금법 제7조).

## 자주 묻는 것

### 5명 미만 가게도 최저임금을 지켜야 하나요?
네. 최저임금법은 근로자를 한 명이라도 쓰는 모든 사업장에 적용돼요.

### 최저임금이 오르면 월급도 저절로 오르나요?
최저임금보다 적게 받던 사람은 1월부터 최소한 새 최저임금만큼은 받아야 해요. 그보다 많이 받던 사람의 월급이 오르는지는 회사 규정에 달려 있어요.
