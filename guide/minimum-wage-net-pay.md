---
permalink: /guide/minimum-wage-net-pay/
title: 최저임금 월급 실수령액, 4대보험·세금 떼고 받는 돈
title_year: true
# 10~12월에 다음 해 최저임금이 정해져 있으면 제목을 '(2026·2027년 기준)' 처럼 두 해로 쓴다(_layouts/default.html).
title_next_year: true
h1: 최저임금 받으면 통장에 얼마 들어오나요?
description: 주 40시간 최저임금 월급(시급 × 209시간)에서 국민연금·건강보험·장기요양·고용보험과 소득세·지방소득세를 빼면 얼마가 남는지 계산했어요. 식대를 비과세로 받을 때와 받지 않을 때, 주 15·20·30시간 최소 월급의 실수령액도 함께 보여요.
lede: 최저임금 월급에서 4대보험과 세금을 빼면 얼마가 남는지, 식대를 따로 받을 때와 나눠 계산했어요. 식대가 최저임금에는 들어가면서 세금은 붙지 않는 까닭도 정리했어요.
summary: 최저임금 월급의 실수령액, 식대 비과세 유무와 주 15~30시간
calcs: [minimum, salary]
order: 40
updated: 2026-12-24
sources:
  - { name: "최저임금법 제6조 제4항(최저임금에 넣는 임금의 범위)" }
  - { name: "최저임금법 제8조(최저임금의 결정), 시행령 제5조(월 환산 시간)" }
  - { name: "연도별 최저임금 고시(고용노동부)", url: "https://www.minimumwage.go.kr" }
  - { name: "소득세법 제12조 제3호(비과세 근로소득 — 식사대)" }
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표" }
  - { name: "국민연금법 부칙 제4조(법률 제20903호, 보험료율 단계 인상)", url: "https://www.law.go.kr/법령/국민연금법" }
  - { name: "국민건강보험법 시행령 제44조, 노인장기요양보험법 시행령 제4조" }
  - { name: "고용보험료징수법 시행령 제12조" }
---
{%- assign ex = site.data.examples -%}
{%- assign g = ex.guides["minimum-wage-net-pay"] -%}
{%- assign c = g.cur -%}
{%- assign n = g.next -%}
{%- assign d = g.diff -%}
{% comment %}
  숫자는 모두 scripts/calc/guides/minimum-wage-net-pay.mjs — 엔진(minimumWageMonthly → netPay)으로 계산한 값.
  c = 올해(이 달 요율), n = 다음 해(최저임금이 정해졌을 때만, 그 해 1월 요율). n 이 없으면 다음 해 열·문단을 뺀다.
  *.estimate = 아직 정해지지 않은 요율(provisional)·확인하지 못한 달(stale)·고시 전 최저임금(assumed) 가운데 하나 —
  그 해의 금액 뒤에 '(예상)' 을 붙이고, 무엇이 정해지지 않았는지는 표 아래에 rates.json 의 provisional_what 으로 적는다.
{% endcomment %}
{%- capture est_c %}{% if c.estimate %}(예상){% endif %}{% endcapture -%}
{%- capture est_n %}{% if n and n.estimate %}(예상){% endif %}{% endcapture -%}
{%- assign blocks = "" | split: "" | push: c -%}
{%- if n %}{% assign blocks = blocks | push: n %}{% endif -%}
{% if c.assumed %}{{ c.year }}년 최저임금은 아직 자료에 없어 직전에 정해진 시급 {{ c.hourly | won }}으로 계산했어요{% else %}{{ c.year }}년 최저임금은 시급 {{ c.hourly | won }}이에요{% endif %}. {% if c.assumed %}이 시급으로 {% endif %}주 40시간 일하면 한 달 최소 월급은 {{ c.hourly | won }} × {{ c.hours }}시간 = {{ c.monthly | won }}이고, 여기서 4대보험 {{ c.c0.ins | won }}과 소득세·지방소득세 {{ c.c0.tax | won }}이 빠져 통장에는 **{{ c.c0.net | won }}**{{ est_c }}이 들어와요. 같은 월급 가운데 {{ g.meal | won }}을 식대로 받으면 그 돈에는 세금과 보험료가 붙지 않아 **{{ c.cm.net | won }}**{{ est_c }}이에요.{% if n %} {{ n.year }}년 1월부터는 시급 {{ n.hourly | won }}, 월 {{ n.monthly | won }}이 되고, 실수령액은 식대가 없으면 {{ n.c0.net | won }}, 식대가 {{ g.meal | won }}이면 {{ n.cm.net | won }}이에요{{ est_n }}.{% endif %} 모두 공제대상 가족 1명(본인), 원천징수 100%로 계산했어요.

## 주 40시간 최저임금 월급에서 빠지는 돈 {#table}

<div class="table-wrap" role="region" aria-label="주 40시간 최저임금 월급의 공제와 실수령액" tabindex="0">
<table class="num-table sticky-first wrap-head" id="mw-net-table">
<thead>
<tr><th scope="col">항목</th>{% for b in blocks %}<th scope="col">{{ b.year }}년{% if b.estimate %}(예상){% endif %}<br><small>식대 없음</small></th><th scope="col">{{ b.year }}년{% if b.estimate %}(예상){% endif %}<br><small>식대 {{ g.meal | won }}</small></th>{% endfor %}</tr>
</thead>
<tbody>
{%- assign rows = "gross,nonTaxable,pension,health,ltc,employment,incomeTax,localTax,deductions,net" | split: "," -%}
{%- for r in rows %}
<tr><th scope="row">{% case r %}{% when "gross" %}월급(세전){% when "nonTaxable" %}그중 비과세 식대{% when "pension" %}국민연금{% when "health" %}건강보험{% when "ltc" %}장기요양보험{% when "employment" %}고용보험{% when "incomeTax" %}소득세{% when "localTax" %}지방소득세{% when "deductions" %}빠지는 돈 합계{% when "net" %}통장에 들어오는 돈{% endcase %}</th>
{%- for b in blocks %}{% assign pair = "" | split: "" | push: b.c0 | push: b.cm %}{% for x in pair %}<td data-k="{{ b.year }}년 · {% if forloop.first %}식대 없음{% else %}식대 {{ g.meal | won }}{% endif %}">{% if r == "net" %}<b>{{ x[r] | won }}</b>{% else %}{{ x[r] | won }}{% endif %}</td>{% endfor %}{% endfor %}</tr>
{%- endfor %}
<tr><th scope="row">계산기로 보기</th>
{%- for b in blocks %}{% assign pair = "" | split: "" | push: b.c0 | push: b.cm %}{% for x in pair %}<td data-k="{{ b.year }}년 · {% if forloop.first %}식대 없음{% else %}식대 {{ g.meal | won }}{% endif %}">{% if x.hash %}<a href="{{ '/salary/' | relative_url }}#{{ x.hash | replace: '&', '&amp;' }}">계산 과정</a>{% else %}–{% endif %}</td>{% endfor %}{% endfor %}</tr>
</tbody>
</table>
</div>
<p class="table-cap">{% for b in blocks %}{{ b.year }}년 열은 {{ b.ym | kym }} 요율{% if forloop.last %}로 계산했어요{% else %}, {% endif %}{% endfor %}. 식대 {{ g.meal | won }}은 월급 안에 든 돈이에요. 월급에 더 얹어 받는 돈이 아니라, 같은 월급을 기본급과 식대로 나눠 받은 경우예요.</p>
{%- for b in blocks %}{% if b.estimate or b.stage.size > 0 %}
{% capture note %}{% if b.assumed %}{{ b.year }}년 최저임금은 아직 자료에 없어 직전에 정해진 시급 {{ b.hourly | won }}으로 계산했어요. {% endif %}{% if b.stale %}{{ b.ym | kym }} 요율은 아직 확인하지 못해 마지막으로 확인한 값({{ b.supported_label }}까지)으로 계산했어요.{% elsif b.provisional_what.size > 0 %}{{ b.year }}년 금액에는 아직 정해지지 않은 값이 있어 지금 값으로 계산했어요: {{ b.provisional_what | join: ', ' }}.{% endif %}{% for s in b.stage %} {{ s }}{% endfor %}{% if b.proposed %} 근로자 고용보험료율이 정부안대로 {{ b.proposed.employee_ppm | ppm_pct }}가 되면 고용보험이 {{ b.proposed.c0.employment | won }}(식대 {{ g.meal | won }}이면 {{ b.proposed.cm.employment | won }})으로 늘어, 실수령액은 식대가 없으면 {{ b.proposed.c0.net | won }}, 식대가 {{ g.meal | won }}이면 {{ b.proposed.cm.net | won }}이 돼요.{% endif %}{% endcapture %}
<p class="table-cap">{{ note | strip }}</p>
{%- endif %}{% endfor %}

식대가 있으면 과세 대상이 {{ g.meal | won }} 줄어요. 그래서 {{ c.year }}년 월급이라면 4대보험이 {{ c.meal_gain_ins | won }}, 소득세와 지방소득세가 {{ c.meal_gain_tax | won }} 덜 빠져 실수령액이 {{ c.meal_gain | won }} 많아요{{ est_c }}. 1년이면 {{ c.meal_gain_year | won }}이에요.{% if c.c0.pension > c.c0.health and c.c0.pension > c.c0.tax %} 가장 많이 빠지는 것은 국민연금이에요.{% endif %} 국민연금은 월급에서 1,000원 미만을 버린 {{ c.c0.pension_base | won }}에 근로자 몫 {{ c.rates.pension_employee_ppm | ppm_pct }}를 곱해{% if c.c0.pension_trim %} 10원 미만을 버린{% endif %} {{ c.c0.pension | won }}이에요. 소득세는 간이세액표(소득세법 시행령 별표 2)에서 과세 대상 월급과 가족 수로 찾은 금액이고, 지방소득세는 그 {{ g.local_tax_pct }}%예요. 둘 다 매달 미리 떼는 금액이라 1년 세금은 다음 해 초 연말정산에서 다시 계산해요. 항목마다 어떤 요율을 곱하는지는 [실수령액 계산기의 공제 기준]({{ '/salary/#rules' | relative_url }})에 있어요.

## 식대는 최저임금에 들어가고, 세금은 붙지 않아요 {#meal}

식대를 두고 헷갈리는 까닭은 규칙이 둘이기 때문이에요. 최저임금을 지켰는지 볼 때 식대를 월급에 넣는지, 그리고 세금과 보험료를 매길 때 식대를 빼 주는지예요. 이 둘은 서로 다른 법이 정해요.

- **최저임금에는 넣어요.** 식대·교통비처럼 생활을 돕는 돈도 매달 정기적으로 현금으로 주면 최저임금에 들어가고, 2024년부터는 전액 들어가요(최저임금법 제6조 제4항). 그래서 기본급 {{ c.monthly | minus: g.meal | won }}에 식대 {{ g.meal | won }}을 더한 월급 {{ c.monthly | won }}도 {% if c.assumed %}시급 {{ c.hourly | won }} 기준{% else %}{{ c.year }}년{% endif %} 주 40시간 최저임금을 지킨 월급이에요. 회사가 식대를 최저임금 위에 따로 얹어 줘야 하는 것은 아니에요. 구내식당 밥처럼 현물로 주는 식사는 최저임금에 들어가지 않아요.
- **세금은 붙지 않아요.** 식사를 따로 제공받지 않는 근로자가 받는 식대는 월 {{ g.meal | won }}까지 소득세가 붙지 않는 비과세 소득이에요(소득세법 제12조 제3호). 회사가 식사를 주면서 식대도 현금으로 준다면 조문이 말하는 ‘식사를 제공받지 않는 근로자’가 아니어서, 그 식대는 이 비과세에 들지 않아요. 4대보험료도 비과세 금액을 뺀 월급에 매겨요.

내 월급에 식대가 들어 있는지는 급여명세서에 식대 줄이 따로 있는지 보면 알 수 있어요. 식대 줄이 없으면 위 표의 ‘식대 없음’ 열이 내 경우예요.

반대로 실수령액은 최저임금과 견주는 금액이 아니에요. 최저임금은 세금과 보험료를 빼기 전 월급으로 판단하므로, 주 40시간 일하고 통장에 {{ c.c0.net | won }}이 들어와도 세전 월급이 {{ c.monthly | won }} 이상이면 {% if c.assumed %}시급 {{ c.hourly | won }} 기준으로 {% endif %}최저임금을 지킨 거예요. 다만 연장·야간·휴일수당과 연차수당은 최저임금을 따질 때 빼니, 이런 수당이 섞인 월급이면 [최저임금 계산기]({{ '/minimum-wage/' | relative_url }})에 그 수당을 뺀 금액을 넣어 확인해 보세요.

{% if n -%}
{%- capture net_move %}{% if d.c0.net > 0 %}{{ d.c0.net | won }}{% if d.c0.net < d.c0.gross %}만{% endif %} 늘어요{% elsif d.c0.net < 0 %}{{ d.c0.net | abs | won }} 줄어요{% else %}그대로예요{% endif %}{% endcapture -%}
{%- capture net_move_m %}{% if d.cm.net > 0 %}{{ d.cm.net | won }} 늘어요{% elsif d.cm.net < 0 %}{{ d.cm.net | abs | won }} 줄어요{% else %}그대로예요{% endif %}{% endcapture -%}
## {{ n.year }}년에는 얼마나 달라지나요 {#next}

{{ n.year }}년 주 40시간 최소 월급은 {{ c.monthly | won }}에서 {{ n.monthly | won }}으로 {% if d.c0.gross > 0 %}{{ d.c0.gross | won }} 올라요{% elsif d.c0.gross < 0 %}{{ d.c0.gross | abs | won }} 내려요{% else %}같아요{% endif %}. 식대가 없을 때 실수령액은 {{ net_move }}{{ est_n }}. 공제의 차이는 국민연금 {{ d.c0.pension | signed_won }}, 건강보험 {{ d.c0.health | signed_won }}, 장기요양보험 {{ d.c0.ltc | signed_won }}, 고용보험 {{ d.c0.employment | signed_won }}, 소득세·지방소득세 {{ d.c0.tax | signed_won }}, 합계 {{ d.c0.deductions | signed_won }}이에요.{% if d.c0.net < d.c0.gross %} 실수령액이 월급만큼 늘지 않는 것은 늘어난 월급에도 보험료와 세금이 붙고{% if d.changed contains "pension_ppm" %}, 국민연금 보험료율이 {{ c.rates.pension_ppm | ppm_pct }}에서 {{ n.rates.pension_ppm | ppm_pct }}로 바뀌어 근로자 몫이 {{ c.rates.pension_employee_ppm | ppm_pct }}에서 {{ n.rates.pension_employee_ppm | ppm_pct }}가 되기 때문이에요(국민연금법 부칙 제4조){% else %} 있기 때문이에요{% endif %}.{% elsif d.changed contains "pension_ppm" %} 국민연금 보험료율은 {{ c.rates.pension_ppm | ppm_pct }}에서 {{ n.rates.pension_ppm | ppm_pct }}로 바뀌어요(국민연금법 부칙 제4조).{% endif %}{% if d.changed contains "ltc_ppm" %} 장기요양보험료율도 {{ c.rates.ltc_ppm | ppm_pct }}에서 {{ n.rates.ltc_ppm | ppm_pct }}로 바뀌어요{% if n.stage_of.ltc_ppm %}(정했지만 {{ n.stage_of.ltc_ppm }}){% endif %}.{% endif %}{% if d.changed contains "health_ppm" %} 건강보험료율은 {{ c.rates.health_ppm | ppm_pct }}에서 {{ n.rates.health_ppm | ppm_pct }}로 바뀌어요{% if n.stage_of.health_ppm %}(정했지만 {{ n.stage_of.health_ppm }}){% endif %}.{% endif %}{% if d.changed contains "employment_ppm" %} 고용보험료율은 근로자 몫 {{ c.rates.employment_ppm | ppm_pct }}에서 {{ n.rates.employment_ppm | ppm_pct }}로 바뀌어요{% if n.stage_of.employment_ppm %}(정했지만 {{ n.stage_of.employment_ppm }}){% endif %}.{% endif %} 식대 {{ g.meal | won }}을 받는 경우에는 실수령액이 {{ net_move_m }}{{ est_n }}.

새해에 바뀌는 요율이 지금 어떤 단계인지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 모아 두었어요.
{%- elsif g.next_deadline_passed -%}
{%- comment %} 고시 기한(8월 5일)이 지났는데 자료에 없다 — 아직 정해지지 않았다고 말하지 않는다(/changes/ 와 같은 규칙) {% endcomment -%}
## {{ g.next_year }}년 최저임금은 아직 이 글에 없어요 {#next}

{{ g.next_year }}년 최저임금은 고시 기한({{ g.next_deadline | kdate }})이 지났지만 아직 이 사이트 자료에 들어오지 않았어요. 최저임금위원회가 심의·의결한 안을 받아 고용노동부 장관이 해마다 8월 5일까지 다음 해 최저임금을 정해요(최저임금법 제8조). 자료에 넣는 대로 이 글에도 {{ g.next_year }}년 1월 요율로 계산한 실수령액이 함께 실려요.
{%- else -%}
## {{ g.next_year }}년 최저임금은 아직 정해지지 않았어요 {#next}

{{ g.next_year }}년 최저임금은 아직 고시되지 않았어요. 최저임금위원회가 심의·의결한 안을 받아 고용노동부 장관이 해마다 8월 5일까지 다음 해 최저임금을 정해요(최저임금법 제8조). 고시되면 이 글에도 {{ g.next_year }}년 1월 요율로 계산한 실수령액이 함께 실려요.
{%- endif %}

## 주 15·20·30시간이면 {#part-time}

주 15시간 이상 일하면 주휴시간이 붙어서 최소 월급에 주휴수당이 들어 있어요. 월 환산 시간은 [최저임금 계산기]({{ '/minimum-wage/#why-209' | relative_url }})의 계산식대로 셌고, 식대 없이 계산했어요.

<div class="table-wrap" role="region" aria-label="주 소정근로시간별 최소 월급과 실수령액" tabindex="0">
<table class="num-table sticky-first" id="mw-part-table">
<thead><tr><th scope="col">1주 소정근로시간</th><th scope="col">{{ c.year }}년 최소 월급{% if c.assumed %}(예상){% endif %}</th><th scope="col">실수령액{{ est_c }}</th>{% if n %}<th scope="col">{{ n.year }}년 최소 월급</th><th scope="col">실수령액{{ est_n }}</th>{% endif %}</tr></thead>
<tbody>
{%- for p in g.part %}
<tr><th scope="row">주 {{ p.weeklyHours }}시간</th><td>{{ p.cur.monthly | won }}</td><td>{% if p.cur.hash %}<a href="{{ '/salary/' | relative_url }}#{{ p.cur.hash | replace: '&', '&amp;' }}"><b>{{ p.cur.net | won }}</b></a>{% else %}<b>{{ p.cur.net | won }}</b>{% endif %}</td>{% if n %}<td>{{ p.next.monthly | won }}</td><td>{% if p.next.hash %}<a href="{{ '/salary/' | relative_url }}#{{ p.next.hash | replace: '&', '&amp;' }}"><b>{{ p.next.net | won }}</b></a>{% else %}<b>{{ p.next.net | won }}</b>{% endif %}</td>{% endif %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
{%- assign p0 = g.part[0] %}
{%- assign zero_h = nil %}{% for p in g.part %}{% if p.cur.tax == 0 %}{% assign zero_h = p.weeklyHours %}{% endif %}{% endfor %}
<p class="table-cap">4대보험을 모두 빼고, 가족 1명으로 소득세를 계산했어요. 실수령액을 누르면 그 월급을 넣은 실수령액 계산기가 열려요.</p>

주 {{ p0.weeklyHours }}시간이면 한 달 소정근로시간이 약 {{ p0.month_work_hours }}시간이에요. 국민연금과 건강보험이 가입 대상에서 빼는 ‘한 달 60시간 미만’{% if p0.month_work_hours >= 60 %}에 들지 않아서 표는 4대보험을 모두 뺐어요{% else %}에 들 수 있지만, 표는 4대보험을 모두 뺀 금액이에요{% endif %}([가입 대상]({{ '/insurance/#coverage' | relative_url }})). 소득세는 간이세액표에서 가족 1명이면 월 {{ g.tax_free_below | won }} 미만은 0원이에요{% if zero_h %}. 그래서 {{ c.year }}년 주 {{ zero_h }}시간 최소 월급에서는 4대보험만 빠져요{% endif %}.{% if g.health_floor_pending %} {{ g.health_floor_pending.year }}년 건강보험료 하한은 아직 정해지지 않았어요. 지금 {{ g.health_floor_pending.status | default: "추진 중" }}인 안은 이래요: {{ g.health_floor_pending.what }}. 보험료가 하한보다 적게 나오는 사람은 하한만큼 내기 때문에, 이 안대로 정해지면 월급이 적은 단시간 근로자의 건강보험료가 이 표보다 많아질 수 있어요.{% endif %}

## 내 통장 금액이 이 표와 다를 때 {#differ}

- **가족 수**: 공제대상 가족이 많으면 소득세가 줄어요. 4대보험은 그대로예요([가족 수별 소득세]({{ '/salary/#family' | relative_url }})).
- **나이**: 만 60세 이상은 국민연금을 내지 않고, 65세 이후 새로 고용됐으면 고용보험 실업급여 보험료를 내지 않아요. 이 표는 나이와 관계없이 둘 다 뺀 금액이에요.
- **두루누리 지원**: 근로자 10명 미만 사업장의 저임금 근로자는 국민연금·고용보험료 일부를 지원받을 수 있어요. 이 표는 지원 전 금액이에요.
- **보험료 기준**: 국민연금은 해마다 7월에 기준소득월액이 바뀌어 1월에 월급이 올라도 그때까지 예전 기준으로 낼 수 있고, 건강보험은 회사가 신고한 보수로 내고 다음 해 4월에 정산해요([보험료 기준]({{ '/insurance/#base' | relative_url }})).

내 조건으로 다시 계산하려면 [실수령액 계산기]({{ '/salary/' | relative_url }})에서 ‘월급’을 고르고 세전 월급과 비과세 식대를 넣으면 돼요.
