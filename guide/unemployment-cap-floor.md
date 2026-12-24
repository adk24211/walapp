---
permalink: /guide/unemployment-cap-floor/
title: 월급별 실업급여 하한액·상한액 경계와 받을 수 있는 총액
title_year: true
h1: 월급이 얼마면 실업급여 하한·상한에 걸리나요?
description: 하루 8시간 일하고 월급을 모두 고정급으로 받았다면 월급 얼마부터 실업급여 하한을 벗어나고 상한에 닿는지 10,000원 단위로 찾았어요. 평균임금으로 계산될 때와 이직일에 따른 차이, 하루 4·6·8시간 하한, 받을 수 있는 최대·최소 총액도 계산했어요.
lede: 하루 8시간 일한 사람은 월급이 달라도 하루 받는 금액이 거의 같아요. 하한과 상한 사이에 드는 월급이 얼마나 좁은지, 총액은 얼마까지인지 숫자로 보여 드려요.
summary: 하한·상한에 걸리는 월급 경계와 받을 수 있는 최대·최소 총액
calcs: [unemployment]
order: 70
updated: 2026-12-25
sources:
  - { name: "고용보험법 제45조·제46조, [별표 1] 구직급여의 소정급여일수", url: "https://www.law.go.kr/법령/고용보험법" }
  - { name: "고용보험법 시행령 제68조 — 구직급여 하루 상한액", url: "https://www.law.go.kr/법령/고용보험법시행령" }
  - { name: "고용보험법 시행규칙 제91조의2 — 하한액의 1일 소정근로시간" }
  - { name: "급여기초임금일액 산정규정(고용노동부 예규) 제3조 — 하루 시간의 소수점 올림", note: "원문을 직접 열지 못하고 국가법령정보센터 검색 결과로 읽었어요" }
  - { name: "근로기준법 시행령 제6조(통상임금)" }
  - { name: "고용노동부 최저임금 고시", url: "https://www.minimumwage.go.kr" }
---
{%- assign g = site.data.examples.guides["unemployment-cap-floor"] -%}
{%- assign c = g.cur -%}
{%- assign t = c.totals -%}
{%- assign nx = g.next -%}
{%- assign tb = nil -%}
{%- if g.table == "cur" %}{% assign tb = g.cur %}{% elsif g.table == "prev" %}{% assign tb = g.prev %}{% endif -%}
{%- capture calc %}{{ '/unemployment/' | relative_url }}{% endcapture -%}
{%- capture c_est %}{% if c.est %}(예상){% endif %}{% endcapture -%}
{%- capture mw_est %}{% if c.mw_assumed %}(예상){% endif %}{% endcapture -%}
{%- assign h4 = c.hours[0] -%}{%- assign h6 = c.hours[1] -%}{%- assign h8 = c.hours[2] -%}

{% if c.over -%}
{{ c.year }}년에 그만둔 하루 8시간 근로자는 월급이 얼마든 하루 구직급여가 하한 **{{ c.floor8 | won }}**{{ c_est }}이에요. {{ c.year }}년 하한(최저임금 {{ c.mw | won }}{{ mw_est }} × {{ g.floor_ratio_pct }}% × 8시간)이 {% if c.cap_est %}지금 자료의 {% endif %}상한 {{ c.cap | won }}보다 커서, {% if c.cap_est %}지금 규정대로라면{% else %}법에 따라{% endif %} 하한을 주기 때문이에요(고용보험법 제46조 제2항). 월급을 모두 고정급으로 받았든 아니든 하루 8시간이면 하한과 상한 사이의 경계가 없어요.
{%- else -%}
{{ c.leave_day | kdate }}에 그만둔 사람이 하루 8시간·주 5일 일하고 월급을 모두 고정급으로 받았다면, 하루 구직급여는 월급이 **{{ c.fixed.floor_to | won }} 이하면 하한 {{ c.floor8 | won }}**, **{{ c.fixed.raw_from | won }}~{{ c.fixed.raw_to | won }}이면 기초일액의 {{ g.benefit_ratio_pct }}%**, **{{ c.fixed.cap_from | won }} 이상이면 상한 {{ c.cap | won }}**이에요{{ c_est }}. 월급을 10,000원씩 바꿔 가며 계산기와 같은 엔진으로 찾은 경계예요. {{ g.benefit_ratio_pct }}%가 그대로 나오는 월급은 10,000원 단위로 {{ c.fixed.raw_steps }}개뿐이고, 하루 8시간 최저임금 월급({{ c.min_monthly_8h | won }})부터 {{ c.fixed.floor_to | won }}까지는 모두 같은 하한을 받아요.
{%- endif %}

받는 날수까지 곱한 총액은 하루 8시간 기준으로 최소 {{ t.min.total | won }}{{ mw_est }}, 최대 {{ t.max.total | won }}{{ c_est }}이에요.
{%- if c.est %} ‘(예상)’을 붙인 금액은 아직 정해지지 않은 값으로 계산했어요.{% if c.cap_est %} {{ c.year }}년 상한은 아직 발표되지 않아 {% if c.cap_carried_decided %}{{ c.cap_year }}년 상한{% else %}지금 자료의 상한{% endif %} {{ c.cap | won }}으로 계산했어요.{% endif %}{% if c.mw_assumed %} {{ c.year }}년 최저임금이 아직 정해지지 않아 {{ c.mw_year }}년 최저임금 {{ c.mw | won }}으로 계산했어요.{% endif %}{% for p in c.pending %} {{ p.by }}({{ p.on | kdate }})에 ‘{{ p.what }}’이 들어 있고 아직 {{ p.status }}이라, 상한이 정해지면 금액과 경계가 달라질 수 있어요.{% endfor %}
{%- elsif c.stale %} {{ c.leave_day | kym }}의 요율은 아직 확인하지 못해 마지막으로 확인한 값({{ g.supported_until | kym }}까지)으로 계산했어요.
{%- endif %}
{%- if c.over == false and nx.mw_decided and nx.over %} {{ nx.year }}년에 그만두면 하루 8시간은 월급과 관계없이 하한 {{ nx.floor8 | won }}을 받게 될 것으로 보여요([아래](#next-year)).{% endif %}

## 월급별 경계: 고정급일 때와 평균임금일 때 {#boundary}

{% if tb -%}
{%- if tb.year != c.year -%}
{{ c.year }}년에는 하루 8시간 근로자에게 경계가 없지만, 하한·상한은 이직일이 속한 해의 기준을 따라서 {{ tb.year }}년에 그만두고 지금 받고 있거나 신청할 사람은 {{ tb.year }}년 경계를 봐야 해요.
{% else -%}
하루 금액은 기초일액(1일 평균임금과 1일 통상임금 중 큰 금액)의 {{ g.benefit_ratio_pct }}%예요. 계산식은 [계산기의 하루 금액 설명]({{ calc }}#daily)에 있고, 여기서는 그 식이 월급 얼마에서 하한·상한으로 바뀌는지만 봐요.
{% endif %}
<div class="table-wrap" role="region" aria-label="월급별 하루 구직급여 경계" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">하루 구직급여</th><th scope="col">월급이 모두 고정급</th><th scope="col">고정급이 적을 때<br><small>1일 평균임금, 3개월 {{ tb.period_days }}일</small></th></tr></thead>
<tbody>
<tr><th scope="row">하한 {{ tb.floor8 | won }}</th><td>{{ tb.fixed.floor_to | won }} 이하</td><td>{{ tb.avg.floor_to | won }} 이하</td></tr>
<tr><th scope="row">기초일액의 {{ g.benefit_ratio_pct }}%</th>
{%- for b in (1..2) %}{% if forloop.first %}{% assign x = tb.fixed %}{% else %}{% assign x = tb.avg %}{% endif %}<td>{% if x.raw_from %}{{ x.raw_from | won }}~{{ x.raw_to | won }}<br><small>하루 {{ x.raw_from_daily | won }}~{{ x.raw_to_daily | won }}</small>{% else %}없음{% endif %}</td>{% endfor %}</tr>
<tr><th scope="row">상한 {{ tb.cap | won }}</th><td>{{ tb.fixed.cap_from | won }} 이상</td><td>{{ tb.avg.cap_from | won }} 이상</td></tr>
</tbody>
</table>
</div>
<p class="table-cap">{{ tb.leave_day | kdate }} 이직, 하루 8시간·주 5일, 월급은 세전{% if tb.est %}, 상한·하한 가운데 아직 정해지지 않은 값이 있어 예상 금액{% endif %}. ‘고정급이 적을 때’는 월 임금의 {{ tb.fixed_share_example_pct }}%만 고정급이고 나머지는 연장수당 같은 돈인 경우예요. 10,000원 단위로 찾아서 실제 경계는 위아래 10,000원 사이에 있어요.</p>

하한을 벗어나기가 생각보다 어려워요. 하한은 최저임금 × {{ g.floor_ratio_pct }}% × 8시간이고 하루 금액은 기초일액의 {{ g.benefit_ratio_pct }}%라서, {{ g.benefit_ratio_pct }}%가 하한보다 많으려면 기초일액이 하한 ÷ {{ g.benefit_ratio_pct }}%보다 많아야 해요. 월급이 모두 고정급이면 통상임금 시급이 최저임금 × {{ g.floor_ratio_pct }} ÷ {{ g.benefit_ratio_pct }} = {% unless tb.floor_hourly_exact %}약 {% endunless %}{{ tb.floor_hourly | won }}보다 많아야 해요({{ tb.year }}년 최저임금 {{ tb.mw | won }} 기준). 그런데 상한은 하한보다 조금밖에 높지 않아서, 거기서 월급이 {{ tb.fixed_band_width | won }}만 많아져도 상한에 닿아요. 경계의 월급으로 직접 계산해 보려면 [월 {{ tb.fixed.raw_from | won }}]({{ calc }}#{{ tb.share.raw_from }})이나 [월 {{ tb.fixed.cap_from | won }}]({{ calc }}#{{ tb.share.cap_from }})을 눌러 보세요.

주 5일에 월급이 모두 고정급이면 1일 통상임금이 1일 평균임금보다 커서 통상임금으로 계산해요(왜 그런지는 [퇴직금 해설 글]({{ '/guide/severance-ordinary-wage/' | relative_url }})에 있어요). 연장수당·성과급처럼 고정급이 아닌 돈이 많아 월 통상임금이 월 임금의 약 {{ tb.share_pct_long }}%보다 적으면(3개월 {{ tb.period_days }}일일 때) 평균임금으로 계산해요. 그러면 같은 하루 금액을 받는 데 월급이 더 많아야 해서, 하한을 벗어나는 월급이 {{ tb.avg_shift_raw | won }}, 상한에 닿는 월급이 {{ tb.avg_shift_cap | won }} 올라가요.

평균임금으로 계산하면 이직일도 경계를 바꿔요. 1일 평균임금은 3개월 임금을 그 기간의 날수로 나누는데, 말일에 그만두면 그 날수가 {{ tb.short_days }}~{{ tb.long_days }}일이에요. {{ tb.leave_day | kdate }} 이직은 {{ tb.period_days }}일, {{ tb.short_leave_day | kdate }} 이직은 {{ tb.short_days }}일이에요. 같은 임금을 더 적은 날로 나누면 1일 평균임금이 커져서, {{ tb.short_leave_day | kdate }}에 그만뒀다면 하한을 벗어나는 월급이 {{ tb.avg_short.raw_from | won }}, 상한에 닿는 월급이 {{ tb.avg_short.cap_from | won }}으로 각각 {{ tb.short_shift_raw | won }}·{{ tb.short_shift_cap | won }} 내려가요. 이때는 월 통상임금이 월 임금의 약 {{ tb.share_pct_short }}%보다 적어야 평균임금으로 계산해요.{% if tb.fixed_same_any_day %} 모두 고정급이면 1일 통상임금이 날수와 관계없어서 이직일이 달라도 경계가 같아요.{% endif %}
{%- else -%}
{% if c.est or g.prev.est %}지금 자료로는 {% endif %}{{ c.year }}년에도 {{ g.prev.year }}년에도 하루 8시간 하한이 상한보다 커서, 하루 8시간 근로자에게는 월급에 따른 경계가 없어요. 하루 시간이 짧으면 하한도 낮아서 경계가 남아요(아래 표).
{%- endif %}

## 받을 수 있는 최대·최소 총액 {#total}

총액은 하루 금액 × 받는 날수예요. 날수는 이직일 나이(장애인은 50세 이상과 같아요)와 고용보험 가입 기간으로 {{ t.days_min }}~{{ t.days_max }}일 사이에서 정해지고, 내 날수는 [소정급여일수 표]({{ calc }}#days)에서 찾을 수 있어요. {{ c.year }}년에 그만둔 하루 8시간 근로자라면:

- **가장 많이**: {% if t.max.rule == "cap" %}상한{% else %}하한{% endif %} {{ t.max.daily | won }} × {{ t.max.days }}일 = **{{ t.max.total | won }}**{{ c_est }}
- **가장 적게**: 하한 {{ t.min.daily | won }} × {{ t.min.days }}일 = **{{ t.min.total | won }}**{{ mw_est }}

{% if c.over -%}
{{ c.year }}년에는 하루 8시간이면 누구나 하한이라 총액은 날수로만 갈려요.
{%- else -%}
총액을 크게 가르는 건 하루 금액보다 날수예요. 같은 {{ t.days_min }}일이면 상한을 받는 사람과 하한을 받는 사람의 총액 차이가 {{ t.gap_same_min_days | won }}이지만, 같은 상한이라도 {{ t.days_min }}일과 {{ t.days_max }}일은 {{ t.gap_days_at_cap | won }} 차이 나요. 하한으로 {{ t.days_max }}일을 받으면 {{ t.floor_max.total | won }}, 상한으로 {{ t.days_min }}일을 받으면 {{ t.cap_min.total | won }}이에요.
{%- endif %} 총액은 정해진 날을 모두 실업 인정받았을 때 금액이고, 중간에 취업하면 그 뒤 날수의 구직급여는 받지 않아요(조기재취업수당은 이 글에서 다루지 않아요).

## 하루 4·6·8시간이면 {#hours}

하한은 하루 소정근로시간에 비례해서, 하루 시간이 짧으면 하한도 그만큼 낮아요. 그래서 {{ g.benefit_ratio_pct }}%가 하한보다 많아지는 월급도 내려가요.

<div class="table-wrap" role="region" aria-label="하루 소정근로시간별 구직급여 하한" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">하루 소정근로시간</th>{% for y in g.hours_years %}<th scope="col">{{ y.year }}년 하한{% if y.est %}(예상){% endif %}</th>{% endfor %}<th scope="col">{{ c.year }}년 최저임금 월급{{ mw_est }}</th><th scope="col">{{ g.benefit_ratio_pct }}%가 하한보다 많아지는 월급</th></tr></thead>
<tbody>
{%- for r in c.hours %}{% assign i = forloop.index0 %}
<tr><th scope="row">{{ r.h }}시간</th>{% for y in g.hours_years %}<td>{{ y.floors[i] | won }}</td>{% endfor %}<td>{{ r.min_monthly | won }}</td><td>{% if r.over %}없음(늘 하한){% else %}{{ r.raw_from | won }}부터{% endif %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">하한 = 그해 최저임금({% for y in g.hours_years %}{{ y.year }}년 {{ y.mw | won }}{% unless forloop.last %}, {% endunless %}{% endfor %}) × {{ g.floor_ratio_pct }}% × 하루 시간. 월급은 {{ c.year }}년 기준, 주 5일·모두 고정급이고 10,000원 단위로 찾았어요.</p>

{% if c.over == false -%}
반대로 상한에 닿는 월급은 하루 시간과 거의 관계없어요. {{ c.year }}년에 모두 고정급이면 하루 4시간 {{ h4.cap_from | won }}, 6시간 {{ h6.cap_from | won }}, 8시간 {{ h8.cap_from | won }}부터 상한이에요. 주 5일이면 1일 통상임금이 하루 시간과 관계없이 월급을 거의 같은 수로 나눈 금액이라서예요. 하루 시간이 짧은 사람이 같은 월급을 받으려면 시급이 그만큼 높아야 하니, 상한까지는 훨씬 먼 셈이에요.
{%- else -%}
{{ c.year }}년 하루 4·6시간은 하한이 상한보다 낮아 경계가 남아요. 모두 고정급이면 4시간은 {{ h4.cap_from | won }}, 6시간은 {{ h6.cap_from | won }}부터 상한이에요{{ c_est }}.
{%- endif %}

하루 시간이 소수면 올려서 정수 시간으로 쳐요. 하루 {{ c.round_example.entered }}시간이면 {{ c.round_example.hours }}시간으로 보아 하한이 {{ c.round_example.floor | won }}이고, 8시간보다 길게 일해도 {{ c.max_floor_hours }}시간까지만 쳐요. 올림은 급여기초임금일액 산정규정(고용노동부 예규) 제3조를 따른 것인데, 이 사이트는 규정 원문을 국가법령정보센터에서 직접 열어 보지 못하고 검색 결과에 나온 본문과 고용노동부 민원 답변으로 확인했어요. 실제 금액은 고용센터가 정해요. 계약서에 주·월 시간만 적혀 있을 때 하루 시간을 구하는 식은 [계산기 설명]({{ calc }}#daily)에 있어요.

## {{ nx.year }}년에 그만두면 {#next-year}

{% if nx.mw_decided -%}
{%- capture nx_est %}{% if nx.est %}(예상){% endif %}{% endcapture -%}
{%- if nx.over -%}
{{ nx.year }}년 최저임금이 {{ nx.mw | won }}으로 정해져 하루 8시간 하한이 {{ nx.floor8 | won }}이 돼요.{% if nx.cap_est %} {{ nx.year }}년 상한은 아직 발표되지 않았고, 지금 자료의 상한은 {{ nx.cap | won }}이에요.{% endif %} 하한이 상한보다 크면 하한을 주므로, {% if nx.cap_est %}지금 규정대로라면 {% endif %}{{ nx.year }}년에 그만둔 하루 8시간 근로자는 월급과 관계없이 하루 {{ nx.floor8 | won }}을 받아요{{ nx_est }}. 하루 8시간에는 위 표의 경계가 없어지고, {{ nx.totals.days_max }}일이면 {{ nx.totals.max.total | won }}{{ nx_est }}이에요. 하루 4·6시간은 하한이 상한보다 낮아 경계가 남아요(모두 고정급이면 4시간 {{ nx.hours[0].raw_from | won }}, 6시간 {{ nx.hours[1].raw_from | won }}부터 {{ g.benefit_ratio_pct }}%).{% for p in nx.pending %} {{ p.by }}({{ p.on | kdate }})에 ‘{{ p.what }}’이 들어 있고 아직 {{ p.status }}이라, {{ nx.year }}년 상한이 정해지면 이 금액은 달라질 수 있어요.{% endfor %}
{%- else -%}
{{ nx.year }}년 하루 8시간 하한은 {{ nx.floor8 | won }}, 상한은 {{ nx.cap | won }}{{ nx_est }}이에요. 월급을 모두 고정급으로 받았다면 {{ nx.fixed.raw_from | won }}부터 {{ g.benefit_ratio_pct }}%, {{ nx.fixed.cap_from | won }}부터 상한이에요{{ nx_est }}.{% for p in nx.pending %} {{ p.by }}({{ p.on | kdate }})에 ‘{{ p.what }}’이 들어 있고 아직 {{ p.status }}이라, 상한이 정해지면 달라질 수 있어요.{% endfor %}
{%- endif %}
{%- else -%}
{{ nx.year }}년 하한은 {{ nx.year }}년 최저임금으로 정해져요. 그 금액이 이 사이트 자료에 들어오면 이 글에도 {{ nx.year }}년 숫자를 더해요.
{%- endif %}
