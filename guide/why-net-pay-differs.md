---
permalink: /guide/why-net-pay-differs/
title: 같은 연봉인데 계산기마다 실수령액이 다른 이유
title_year: true
h1: 같은 연봉인데 계산기마다 실수령액이 왜 달라요?
description: 같은 연봉을 넣어도 계산기마다 월 실수령액이 몇만 원씩 다른 이유를 가정별로 계산했어요. 비과세 식대, 퇴직금 포함 연봉, 요율 기준 달, 국민연금 상한, 원천징수 비율, 가족 수를 하나씩 바꾼 금액이에요.
lede: 대개 계산이 틀려서가 아니라 깔고 있는 가정이 달라서예요. 가정을 하나씩만 바꿔 다시 계산한 금액을 연봉별로 보여 드려요.
summary: 비과세 식대·퇴직금 포함·기준 달·원천징수 비율·가족 수를 하나씩 바꾼 금액
calcs: [salary]
order: 10
updated: 2026-12-24
sources:
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표" }
  - { name: "소득세법 시행령 제194조(원천징수 비율 80·100·120%)" }
---
{%- assign ex = site.data.examples -%}
{%- assign s = ex.salary -%}
{%- assign w = s.why_differ -%}
{% comment %}
  숫자는 모두 build_examples.mjs 의 salary.why_differ — 가정 하나만 바꿔 엔진으로 다시 계산한 값과 기본값의 차이.
  w.mid 는 가운데 연봉(표의 둘째 열)의 자리. 문장의 '많아요·적어요' 는 부호로 정한다(_includes/won-diff.html).
{% endcomment %}
{%- assign m = w.mid -%}
{%- assign a_mid = w.annuals[m] | won -%}
{%- assign dm_nontax0 = w.d.nontax0[m] -%}
{%- assign dm_severance = w.d.severance[m] -%}
{%- assign dm_other_ym = w.d.other_ym[m] -%}
{%- assign dm_ratio80 = w.d.ratio80[m] -%}
{%- assign dm_ratio120 = w.d.ratio120[m] -%}
{%- assign dm_family4 = w.d.family4[m] -%}
{%- assign dhi_old_band = w.d.old_band[2] -%}
{%- assign wp = w.params -%}
{%- capture base_text %}비과세 식대 {{ wp.base.nonTaxable | won }}, 가족 {{ wp.base.family }}명, 원천징수 {{ wp.base.ratio }}%{% endcapture -%}
{%- capture fam4_text %}{{ wp.family4.family }}명(8~20세 자녀 {{ wp.family4.children }}명){% endcapture -%}
같은 연봉을 넣어도 계산기나 표마다 실수령액이 몇만 원씩 달라요. 대개 계산이 틀려서가 아니라 깔고 있는 가정이 달라서예요. 아래 표는 이 계산기의 기본값({{ base_text }}, {{ ex.label }} 요율)에서 가정을 하나씩만 바꿔 다시 계산한 결과예요.

<div class="table-wrap" role="region" aria-label="가정에 따라 달라지는 월 실수령액" tabindex="0">
<table class="num-table case-table stack" id="why-table">
<thead><tr><th scope="col">바꾼 가정</th>{% for a in w.annuals %}<th scope="col">연봉 {{ a | won }}</th>{% endfor %}</tr></thead>
<tbody>
<tr><th scope="row">기본값의 월 실수령액</th>{% for x in w.base %}<td data-k="연봉 {{ w.annuals[forloop.index0] | won }}"><b>{{ x | won }}</b></td>{% endfor %}</tr>
{%- assign keys = "nontax0,severance,other_ym,old_band,ratio80,ratio120,family4" | split: "," %}
{%- for k in keys %}{% assign row = w.d[k] %}{% if row %}
<tr><th scope="row">{% case k %}{% when "nontax0" %}비과세 식대를 {{ wp.nontax0.nonTaxable | won }}으로{% when "severance" %}퇴직금 포함 연봉으로(÷ 13){% when "other_ym" %}{{ w.other_ym | kym }} 요율로{% when "old_band" %}국민연금 상·하한을 {{ w.band.from | kym }} 전 값으로{% when "ratio80" %}원천징수 {{ wp.ratio80.ratio }}%로{% when "ratio120" %}원천징수 {{ wp.ratio120.ratio }}%로{% when "family4" %}가족 {{ fam4_text }}으로{% endcase %}</th>{% for x in row %}<td data-k="연봉 {{ w.annuals[forloop.index0] | won }}">{% include won-diff.html n=x %}</td>{% endfor %}</tr>
{%- endif %}{% endfor %}
</tbody>
</table>
</div>
<p class="table-cap">첫 줄은 월 실수령액, 나머지 줄은 기본값보다 늘거나 준 금액이에요.</p>

**비과세 식대.** 식대를 따로 받지 않거나 계산기가 비과세를 {{ wp.nontax0.nonTaxable | won }}으로 두면 과세 대상이 {{ wp.base.nonTaxable | minus: wp.nontax0.nonTaxable | won }} 늘어 4대보험과 소득세가 함께 늘어요. 연봉 {{ a_mid }}이면 매달 {% include won-diff.html n=dm_nontax0 say=true %}. 회사가 식대를 따로 주는지는 급여명세서에 식대 줄이 있는지 보면 알 수 있어요.

**퇴직금 포함 연봉.** {% if w.biggest == "severance" %}표에서 차이가 가장 커요. {% endif %}연봉에 퇴직금이 들어 있으면 13분의 1은 그만둘 때 받는 몫이라 월급은 연봉 ÷ 13이에요. 연봉 {{ a_mid }}이면 매달 {% include won-diff.html n=dm_severance say=true %}. [실수령액 계산기]({{ '/salary/' | relative_url }})에서 ‘퇴직금 포함 연봉’에 표시하면 이렇게 계산하고, 그만둘 때 받을 금액은 [퇴직금 계산기]({{ '/severance/' | relative_url }})로 볼 수 있어요.

{% if w.d.other_ym %}**요율 기준 달.** 4대보험 요율은 바뀌는 달부터 새 값으로 계산해요.{% for g in w.other_changes %} {{ g.from | kym }}부터 {{ g.what | join: ', ' }}이 {% if g.past %}바뀌었어요{% else %}바뀌어요{% endif %}.{% endfor %} {{ w.other_ym | kym }} 요율로 계산하면 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_other_ym say=true %}. 표나 글을 볼 때는 몇 년 몇 월 요율인지 먼저 보세요. 이 페이지의 숫자는 모두 {{ ex.label }} 요율이에요.{% if w.other_provisional.size > 0 %} {{ w.other_ym | kym }} 값 가운데 아직 정해지지 않은 것은 지금 값으로 계산했어요: {{ w.other_provisional | join: ', ' }}.{% endif %}{% endif %}

{% if w.d.old_band %}**국민연금 상한.** 국민연금은 기준소득월액 상한까지만 보험료를 매기고, 상·하한은 해마다 7월에 바뀌어요. {{ w.band.from | kym }}부터 상한이 {{ w.band.prev_ceiling | won }}에서 {{ w.band.ceiling | won }}으로 {% if w.band.ceiling > w.band.prev_ceiling %}올랐어요{% else %}바뀌었어요{% endif %}. 그 전 값으로 계산하면 연봉 {{ w.annuals[2] | won }}에서 매달 {% include won-diff.html n=dhi_old_band say=true %}.{% if w.d.old_band[0] == 0 and w.d.old_band[1] == 0 %} 과세 대상이 상한보다 적은 연봉 {{ w.annuals[0] | won }}과 {{ a_mid }}에서는 차이가 없어요.{% endif %}{% endif %}

**원천징수 비율.** 회사에 신청해 매달 떼는 소득세를 {{ wp.ratio80.ratio }}%로 줄였다면 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_ratio80 say=true %}. {{ wp.ratio120.ratio }}%로 늘렸다면 {% include won-diff.html n=dm_ratio120 say=true %}. 1년 세금은 연말정산에서 맞춰져요([원천징수 비율]({{ '/salary/#ratio' | relative_url }})).

**가족 수.** 공제대상 가족이 {{ fam4_text }}이면 소득세가 줄어 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_family4 say=true %}. 4대보험은 가족 수와 상관없어요([가족 수별 소득세]({{ '/salary/#family' | relative_url }})).

내 급여명세서와 비교할 때는 [실수령액 계산기]({{ '/salary/' | relative_url }})의 조건을 명세서와 같게 맞추고, [내 숫자로 본 계산 과정]({{ '/salary/#how' | relative_url }})의 줄을 명세서의 줄과 하나씩 맞춰 보세요. 그래도 다르면 아래 [실제 월급이 계산기와 다를 때]({{ '/salary/#differ' | relative_url }})를 보세요.

