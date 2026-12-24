---
permalink: /guide/salary-for-net-pay/
title: 월 실수령액으로 필요한 연봉 찾기
title_year: true
h1: 월 실수령액 얼마를 받으려면 연봉이 얼마여야 하나요?
description: 매달 200만 원, 300만 원, 500만 원을 받으려면 연봉이 얼마여야 하는지 10,000원 단위로 찾은 표예요. 연봉이 10,000원 올랐는데 실수령액이 줄어드는 구간이 왜 생기는지도 간이세액표로 설명해요.
lede: 받고 싶은 실수령액에서 거꾸로 필요한 연봉을 찾았어요. 연봉이 올랐는데 매달 받는 돈이 줄어드는 구간도 함께 보여 드려요.
summary: 목표 실수령액별 필요한 연봉, 연봉이 올라도 실수령액이 주는 구간
calcs: [salary]
order: 20
updated: 2026-12-24
sources:
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표" }
---
{%- assign ex = site.data.examples -%}
{%- assign s = ex.salary -%}
{%- assign w = s.why_differ -%}
{%- assign wp = w.params -%}
{%- capture base_text %}비과세 식대 {{ wp.base.nonTaxable | won }}, 가족 {{ wp.base.family }}명, 원천징수 {{ wp.base.ratio }}%{% endcapture -%}
{%- assign rv = s.reverse %}
{%- assign dp = s.dip %}

한 달에 얼마를 받으려면 연봉이 얼마여야 하는지 궁금할 때가 있어요. [실수령액 계산기]({{ '/salary/' | relative_url }})에서 ‘넣을 금액’을 **실수령액**으로 바꾸고 받고 싶은 금액을 넣으면, 그 이상을 받는 가장 적은 연봉을 10,000원 단위로 찾아요. {{ base_text }}로 찾으면 이래요.

<div class="table-wrap" role="region" aria-label="받고 싶은 실수령액별 필요한 연봉" tabindex="0">
<table class="num-table sticky-first" id="reverse-table">
<thead><tr><th scope="col">받고 싶은 실수령액</th><th scope="col">필요한 연봉</th><th scope="col">월 급여</th><th scope="col">그 연봉의 실수령액</th><th scope="col">10,000원 적으면</th></tr></thead>
<tbody>
{%- for x in rv %}
<tr><th scope="row">월 {{ x.target | won }}</th><td><b>{{ x.annual | won }}</b></td><td>{{ x.monthly | won }}</td><td>{{ x.net | won }}</td><td>{{ x.below_net | won }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">‘10,000원 적으면’은 필요한 연봉에서 10,000원 적은 연봉의 실수령액이에요. 모두 목표보다 적어요.</p>

실수령액은 목표에 딱 맞게 떨어지지 않아요. 연봉이 10,000원 오르면 월 급여는 그 12분의 1만큼 늘고, 보험료와 세금은 10원 단위로 끊기니까요. 그래서 목표 이상이 나오는 연봉 가운데 가장 적은 것을 찾고, 10,000원 적은 연봉은 목표에 못 미친다는 것을 함께 보여 줘요.
{%- if dp %}

연봉이 늘었는데 매달 받는 실수령액이 줄어드는 곳도 있어요. 연봉 {{ dp.annual | won }}은 월 {{ dp.net | won }}인데, 10,000원 많은 {{ dp.next_annual | won }}은 {{ dp.next_net | won }}이에요. 과세 대상이 {{ dp.next_taxable | won }}이 되면서 간이세액표 칸이 <span class="nw">{{ dp.bracket }}</span>에서 <span class="nw">{{ dp.next_bracket }}</span>으로 넘어갔기 때문이에요. 월 급여는 {{ dp.gross_up | won }} 늘었는데 소득세와 지방소득세는 {{ dp.tax_up | won }} 늘었어요. 이건 매달 떼는 소득세에서만 생기는 일이에요. 1년 세금은 연말정산에서 실제 총급여로 다시 계산하므로, 1년을 놓고 보면 연봉이 많은 쪽이 손해는 아니에요([원천징수 비율]({{ '/salary/#ratio' | relative_url }})). 다만 매달 받는 금액으로 연봉을 찾을 때 ‘실수령액이 목표 이상인가’만 보며 범위를 반씩 좁혀 찾으면 가장 적은 연봉을 놓칠 수 있어요.
{%- endif %}

이 계산기는 실수령액이 아니라 공제액으로 찾아요. 공제액은 연봉이 늘면 줄지 않아요. 목표에 지금 연봉의 공제액을 더한 만큼을 월 급여로 받는 연봉으로 넘어가기를 되풀이하면, 지나온 연봉보다 적은 연봉은 모두 목표에 못 미쳐요. 실수령액이 처음 목표에 닿은 연봉이 답이에요. 거쳐 간 연봉은 계산 과정의 ‘찾는 방법’ 줄에 모두 적히고, 찾은 연봉보다 조금 많은 연봉에서 실수령액이 다시 목표 아래로 내려가면 결과 아래에 그 연봉을 알려 드려요.

