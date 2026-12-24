---
permalink: /guide/salary-for-net-pay/
title: 월 실수령액별 필요한 연봉표, 실수령액에서 거꾸로 찾기
title_year: true
h1: 월 실수령액 얼마를 받으려면 연봉이 얼마여야 하나요?
description: 매달 2,000,000원부터 5,000,000원까지 받으려면 연봉이 얼마여야 하는지 10,000원 단위로 찾은 표예요. 비과세 식대·가족 수·퇴직금 포함에 따라 필요한 연봉이 얼마나 달라지는지, 연봉이 10,000원 올랐는데 실수령액이 줄어드는 구간이 왜 생기는지도 간이세액표로 설명해요.
lede: 받고 싶은 실수령액에서 거꾸로 필요한 연봉을 찾았어요. 조건에 따라 달라지는 연봉과, 연봉이 올랐는데 매달 받는 돈이 줄어드는 구간도 함께 보여 드려요.
summary: 목표 실수령액별 필요한 연봉, 연봉이 올라도 실수령액이 주는 구간
calcs: [salary]
order: 20
updated: 2026-12-25
sources:
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표", url: "https://www.law.go.kr/법령/소득세법시행령" }
---
{%- comment -%}
  표(rv)는 build_examples.mjs 의 salary.reverse, 가정(base_text)은 salary.why_differ.params.base, 연봉이 올라도 실수령액이 주는
  곳(dp)은 salary.dip(없으면 null — 그 절을 뺀다). 나머지 숫자는 scripts/calc/guides/salary-for-net-pay.mjs(g) — 같은 엔진
  (E.annualForNet)으로 찾고, 표와 같은 연봉인지 모듈이 확인한다.
{%- endcomment -%}
{%- assign ex = site.data.examples -%}
{%- assign s = ex.salary -%}
{%- assign w = s.why_differ -%}
{%- assign wp = w.params -%}
{%- capture base_text %}비과세 식대 {{ wp.base.nonTaxable | won }}, 가족 {{ wp.base.family }}명, 원천징수 {{ wp.base.ratio }}%{% endcapture -%}
{%- assign rv = s.reverse %}
{%- assign dp = s.dip %}
{%- assign g = ex.guides["salary-for-net-pay"] -%}
{%- assign m = g.mid -%}
{%- assign a = g.step_a -%}
{%- assign b = g.step_b -%}
{{ ex.label }} 요율로 {{ base_text }}이면, 매달 {{ m.target | won }}을 받으려면 연봉 {{ m.annual | won }}이 필요해요(월 급여 {{ m.monthly | won }}). 매달 {{ g.first.target | won }}은 연봉 {{ g.first.annual | won }}, {{ g.last.target | won }}은 {{ g.last.annual | won }}이에요. 월 급여에서 4대보험과 소득세·지방소득세가 빠지니까 월 급여는 받고 싶은 금액보다 {{ g.first.over_pct_t }}%({{ g.first.target | won }}일 때)에서 {{ g.last.over_pct_t }}%({{ g.last.target | won }}일 때)까지 많아야 해요.{% if g.base_stale %} {{ ex.label }}의 요율은 아직 확인하지 못해서 마지막으로 확인한 값({{ g.supported_until | kym }}까지)으로 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})).{% elsif g.base_provisional.size > 0 %} {{ ex.label }} 값 가운데 아직 정해지지 않은 것({{ g.base_provisional | join: ', ' }})은 지금 값으로 넣어 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})).{% endif %}

## 받고 싶은 실수령액별 필요한 연봉 {#table}

아래 표는 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})가 실수령액으로 연봉을 찾을 때와 같은 방법으로 만들었어요. 받고 싶은 금액마다 실수령액이 그 금액 이상인 연봉 가운데 가장 적은 것을 10,000원 단위로 골랐고, 가정은 계산기 기본값인 {{ base_text }}예요.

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

실수령액은 목표에 딱 맞게 떨어지지 않아요. 연봉이 10,000원 오르면 월 급여는 그 12분의 1만큼 늘고, 보험료와 세금은 10원 단위로 끊기니까요. 그래서 목표 이상이 나오는 연봉 가운데 가장 적은 것을 찾고, 10,000원 적은 연봉은 목표에 못 미친다는 것을 함께 보여 줘요. 연봉이 아니라 월급으로 계약했다면 ‘월 급여’ 열을 보면 돼요. 월 급여는 연봉 ÷ 12에서 원 미만을 버린 금액이에요. 표의 월 {{ m.target | won }}을 [계산기에 넣은 화면]({{ '/salary/' | relative_url }}#basis=net&amount={{ m.target }})에서 계산 과정을 한 줄씩 볼 수 있어요.

## 많이 받으려 할수록 연봉은 더 많이 올라야 해요 {#steep}

월 급여에서 빠지는 4대보험·소득세·지방소득세는 월 {{ g.first.target | won }}을 받을 때 {{ g.first.deductions | won }}으로 월 급여의 {{ g.first.ded_pct_t }}%예요. 월 {{ g.last.target | won }}을 받을 때는 {{ g.last.deductions | won }}, {{ g.last.ded_pct_t }}%로 비율이 커져요.
{%- assign d_ins = g.last.ins_pct | minus: g.first.ins_pct %}
{%- if d_ins < 1 and g.last.tax_pct > g.first.tax_pct %} 그 가운데 4대보험은 월 급여의 {{ g.first.ins_pct_t }}%({{ g.first.ins | won }})에서 {{ g.last.ins_pct_t }}%({{ g.last.ins | won }})로 거의 그대로인데, 소득세·지방소득세는 {{ g.first.tax_pct_t }}%({{ g.first.tax | won }})에서 {{ g.last.tax_pct_t }}%({{ g.last.tax | won }})로 커져요.{% endif %} 4대보험은 비과세를 뺀 월 급여에 정해진 요율을 곱하지만(국민연금은 상한까지), 소득세는 월 급여가 많을수록 간이세액표에서 더 큰 비율이 붙기 때문이에요.
{%- if b %} 그래서 실수령액을 같은 {{ a.net_up | won }}만큼 늘리려 해도 더 받아야 하는 월 급여가 달라요. 실수령액을 {{ a.from | won }}에서 {{ a.to | won }}으로 올리려면 월 급여가 {{ a.monthly_up | won }}(연봉 {{ a.annual_up | won }}) 늘어야 하고, {{ b.from | won }}에서 {{ b.to | won }}으로 올리려면 {{ b.monthly_up | won }}(연봉 {{ b.annual_up | won }}) 늘어야 해요.{% endif %} 연봉 협상에서 ‘실수령액으로 얼마 더’를 생각한다면 위 표의 연봉 차이를 보는 편이 정확해요.

## 조건이 다르면 필요한 연봉도 달라요 {#conditions}

위 표는 {{ base_text }}로 찾은 값이에요. 같은 월 {{ m.target | won }}이라도 가정 하나만 다르면 필요한 연봉이 이만큼 달라져요.

<div class="table-wrap" role="region" aria-label="조건별 월 실수령액 {{ m.target | won }}에 필요한 연봉" tabindex="0">
<table class="num-table sticky-first" id="conditions-table">
<thead><tr><th scope="col">바꾼 조건</th><th scope="col">필요한 연봉</th><th scope="col">기본값보다</th><th scope="col">월 급여</th></tr></thead>
<tbody>
<tr><th scope="row">기본값({{ base_text }}){% if g.base_provisional.size > 0 or g.base_stale %} <small class="nw">(예상)</small>{% endif %}</th><td><b>{{ m.annual | won }}</b></td><td>–</td><td>{{ m.monthly | won }}</td></tr>
{%- for c in g.conditions %}
<tr><th scope="row">{% case c.key %}{% when "nontax0" %}비과세 식대 0원{% when "family4" %}가족 {{ g.family4.family }}명(8~20세 자녀 {{ g.family4.children }}명){% when "severance" %}퇴직금 포함 연봉(÷ 13){% when "other_ym" %}{{ g.other_ym | kym }} 요율{% endcase %}{% if c.provisional %} <small class="nw">(예상)</small>{% endif %}</th><td><b>{{ c.annual | won }}</b></td><td>{{ c.diff | signed_won }}</td><td>{{ c.monthly | won }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">조건은 하나씩만 바꿨어요. (예상)은 아직 정해지지 않았거나 확인하지 못한 값을 지금 값으로 넣어 찾은 연봉이에요{% if g.other_provisional.size > 0 %}({{ g.other_ym | kym }}: {{ g.other_provisional | join: ', ' }}){% endif %}.</p>

{%- for c in g.conditions %}{% case c.key %}
{%- when "nontax0" %}{% assign c_nt = c %}{% when "family4" %}{% assign c_f4 = c %}{% when "severance" %}{% assign c_sv = c %}{% when "other_ym" %}{% assign c_oy = c %}{% endcase %}{% endfor %}

{% if c_nt and c_nt.diff > 0 %}회사가 식대를 따로 주지 않으면 월 급여 전체가 과세 대상이라 4대보험과 소득세가 함께 늘어서, 연봉이 {{ c_nt.diff | won }} 더 필요해요.{% endif %}{% if c_f4 and c_f4.diff < 0 %} 공제대상 가족이 많으면 소득세만 줄어서 {{ c_f4.diff | abs | won }} 적은 연봉으로도 돼요.{% endif %}{% if c_sv and c_sv.diff > 0 %} 연봉에 퇴직금이 들어 있으면 연봉을 13으로 나눠 월급을 받으니, 같은 월 급여를 받으려면 연봉이 12분의 13쯤 돼야 해요({{ c_sv.diff | won }} 더).{% endif %}{% if c_oy %} {% if g.other_is_next %}{{ g.other_ym | kym }} 요율로 찾으면{% else %}요율이 바뀌기 전인 {{ g.other_ym | kym }} 요율로 찾았다면{% endif %} {% if c_oy.diff > 0 %}{{ c_oy.diff | won }} 더 필요해요{% elsif c_oy.diff < 0 %}{{ c_oy.diff | abs | won }} 적은 연봉으로도 돼요{% else %}필요한 연봉이 같아요{% endif %}.{% endif %} 같은 연봉에서 가정 하나가 매달 받는 돈을 얼마나 바꾸는지는 [계산기마다 실수령액이 다른 이유]({{ '/guide/why-net-pay-differs/' | relative_url }})에서 연봉별로 볼 수 있어요.
{%- if dp %}

## 연봉이 올랐는데 실수령액이 줄어드는 구간 {#dip}

연봉이 늘었는데 매달 받는 실수령액이 줄어드는 곳도 있어요. 연봉 {{ dp.annual | won }}은 월 {{ dp.net | won }}인데, 10,000원 많은 {{ dp.next_annual | won }}은 {{ dp.next_net | won }}이에요. 과세 대상이 {{ dp.next_taxable | won }}이 되면서 간이세액표 칸이 <span class="nw">{{ dp.bracket }}</span>에서 <span class="nw">{{ dp.next_bracket }}</span>으로 넘어갔기 때문이에요. 월 급여는 {{ dp.gross_up | won }} 늘었는데 소득세와 지방소득세는 {{ dp.tax_up | won }} 늘었어요. 이건 매달 떼는 소득세에서만 생기는 일이에요. 1년 세금은 연말정산에서 실제 총급여로 다시 계산하므로, 1년을 놓고 보면 연봉이 많은 쪽이 손해는 아니에요([원천징수 비율]({{ '/salary/#ratio' | relative_url }})). 다만 매달 받는 금액으로 연봉을 찾을 때 ‘실수령액이 목표 이상인가’만 보며 범위를 반씩 좁혀 찾으면 가장 적은 연봉을 놓칠 수 있어요.
{%- endif %}

## 계산기는 이렇게 찾아요 {#method}

연봉 실수령액 계산기는 실수령액이 아니라 공제액으로 찾아요. 공제액은 연봉이 늘면 줄지 않아요. 목표에 지금 연봉의 공제액을 더한 만큼을 월 급여로 받는 연봉으로 넘어가기를 되풀이하면, 지나온 연봉보다 적은 연봉은 모두 목표에 못 미쳐요. 실수령액이 처음 목표에 닿은 연봉이 답이에요. 월 {{ m.target | won }}이면 {% for p in m.path %}{{ p | won }}{% unless forloop.last %} → {% endunless %}{% endfor %}으로 {{ m.steps }}번 만에 찾아요. 거쳐 간 연봉은 계산기 결과의 계산 과정 가운데 ‘찾는 방법’ 줄에 모두 적히고, 찾은 연봉보다 조금 많은 연봉에서 실수령액이 다시 목표 아래로 내려가면 결과 아래에 그 연봉을 알려 드려요.
