---
permalink: /guide/why-net-pay-differs/
title: 같은 연봉인데 계산기마다 실수령액이 다른 이유
title_year: true
h1: 같은 연봉인데 계산기마다 실수령액이 왜 달라요?
description: 같은 연봉을 넣어도 계산기마다 월 실수령액이 다른 이유를 가정별로 계산했어요. 비과세 식대, 퇴직금 포함 연봉, 요율 기준 달, 원천징수 비율, 가족 수를 하나씩 바꾼 금액과 급여명세서와 맞춰 보는 순서예요.
lede: 대개 계산이 틀려서가 아니라 깔고 있는 가정이 달라서예요. 가정을 하나씩만 바꿔 다시 계산한 금액을 연봉별로 보여 드려요.
summary: 비과세 식대·퇴직금 포함·기준 달·원천징수 비율·가족 수를 하나씩 바꾼 금액
calcs: [salary]
order: 10
updated: 2026-12-25
sources:
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표", url: "https://www.law.go.kr/법령/소득세법시행령" }
  - { name: "소득세법 시행령 제194조(원천징수 비율 80·100·120%)", url: "https://www.law.go.kr/법령/소득세법시행령" }
---
{%- assign ex = site.data.examples -%}
{%- assign s = ex.salary -%}
{%- assign w = s.why_differ -%}
{% comment %}
  숫자는 모두 build_examples.mjs 의 salary.why_differ — 가정 하나만 바꿔 엔진으로 다시 계산한 값과 기본값의 차이.
  scripts/calc/guides/why-net-pay-differs.mjs 가 같은 가정으로 따로 계산해 같은지 확인하고(다르면 빌드를 멈춘다),
  tests/guide-why-net-pay-differs.test.mjs 가 그 값을 법의 식으로 손계산해 견준다.
  w.mid 는 가운데 연봉(표의 둘째 열)의 자리. 문장의 '많아요·적어요' 는 부호로 정한다(_includes/won-diff.html).
  줄(w.d[k])은 그 달 자료로 계산할 수 있을 때만 있다 — 문장도 줄이 있을 때만 쓴다.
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
{%- assign payslip = site.pages | where: "url", "/guide/payslip-deductions/" | first -%}
연봉 {{ a_mid }}을 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})의 기본값({{ base_text }}, {{ ex.label }} 요율)으로 계산하면 월 {{ w.base[m] | won }}이에요.{% if dm_severance %} 같은 연봉이라도 퇴직금이 들어 있다고 보면 매달 {% include won-diff.html n=dm_severance say=true %}.{% endif %}{% if dm_family4 %} 공제대상 가족이 {{ fam4_text }}이면 {% include won-diff.html n=dm_family4 say=true %}.{% endif %}{% if dm_severance or dm_family4 %} 어느 쪽도 계산이 틀린 게 아니라 넣은 가정이 다른 거예요.{% endif %} 그 밖에 비과세 식대{% if w.d.other_ym %}, 요율 기준 달{% endif %}{% if w.d.old_band %}, 국민연금 상한{% endif %}, 원천징수 비율도 실수령액을 바꿔요. 두 계산기의 결과가 다르면 이 가정들이 같은지부터 보세요.{% if ex.home_provisional.cards.salary %} {{ ex.label }} 값 가운데 아직 정해지지 않았거나 확인하지 못한 것은 지금 값으로 넣어 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})).{% endif %}

## 가정을 하나씩 바꾼 월 실수령액 {#table}

연봉 실수령액 계산기의 기본값에서 가정을 하나씩만 바꿔 다시 계산했어요. 첫 줄은 기본값의 월 실수령액이고, 나머지 줄은 기본값보다 늘거나 준 금액이에요.

<div class="table-wrap" role="region" aria-label="가정에 따라 달라지는 월 실수령액" tabindex="0">
<table class="num-table case-table stack" id="why-table">
<thead><tr><th scope="col">바꾼 가정</th>{% for a in w.annuals %}<th scope="col">연봉 {{ a | won }}</th>{% endfor %}</tr></thead>
<tbody>
<tr><th scope="row">기본값의 월 실수령액{% if ex.home_provisional.cards.salary %} <small class="nw">(예상)</small>{% endif %}</th>{% for x in w.base %}<td data-k="연봉 {{ w.annuals[forloop.index0] | won }}"><b>{{ x | won }}</b></td>{% endfor %}</tr>
{%- assign keys = "nontax0,severance,other_ym,old_band,ratio80,ratio120,family4" | split: "," %}
{%- for k in keys %}{% assign row = w.d[k] %}{% if row %}
<tr><th scope="row">{% case k %}{% when "nontax0" %}비과세 식대를 {{ wp.nontax0.nonTaxable | won }}으로{% when "severance" %}퇴직금 포함 연봉으로(÷ 13){% when "other_ym" %}{{ w.other_ym | kym }} 요율로{% if w.other_provisional.size > 0 %} <small class="nw">(예상)</small>{% endif %}{% when "old_band" %}국민연금 상·하한을 {{ w.band.from | kym }} 전 값으로{% when "ratio80" %}원천징수 {{ wp.ratio80.ratio }}%로{% when "ratio120" %}원천징수 {{ wp.ratio120.ratio }}%로{% when "family4" %}가족 {{ fam4_text }}으로{% endcase %}</th>{% for x in row %}<td data-k="연봉 {{ w.annuals[forloop.index0] | won }}">{% include won-diff.html n=x %}</td>{% endfor %}</tr>
{%- endif %}{% endfor %}
</tbody>
</table>
</div>
<p class="table-cap">기본값은 {{ base_text }}, {{ ex.label }} 요율이에요. 바꾼 가정 말고는 모두 기본값 그대로예요.{% if ex.home_provisional.cards.salary or w.other_provisional.size > 0 %} (예상)은 아직 정해지지 않았거나 확인하지 못한 값을 지금 값으로 넣어 계산한 줄이에요.{% endif %}</p>

## 가정마다 실수령액이 달라지는 이유 {#why}

### 비과세 식대 {#nontax}

식대를 따로 받지 않거나 계산기가 비과세를 {{ wp.nontax0.nonTaxable | won }}으로 두면 과세 대상이 {{ wp.base.nonTaxable | minus: wp.nontax0.nonTaxable | won }} 늘어 4대보험과 소득세가 함께 늘어요. 연봉 {{ a_mid }}이면 매달 {% include won-diff.html n=dm_nontax0 say=true %}. 회사가 식대를 따로 주는지는 급여명세서에 식대 줄이 있는지 보면 알 수 있어요. 다른 계산기와 견줄 때는 비과세를 얼마로 넣었는지부터 맞춰 보세요.

### 퇴직금 포함 연봉 {#severance}

{% if w.biggest == "severance" %}표에서 차이가 가장 커요. {% endif %}연봉에 퇴직금이 들어 있으면 13분의 1은 그만둘 때 받는 몫이라 월급은 연봉 ÷ 13이에요. 연봉 {{ a_mid }}이면 매달 {% include won-diff.html n=dm_severance say=true %}. [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})에서 ‘퇴직금 포함 연봉’에 표시하면 이렇게 계산하고, 그만둘 때 받을 금액은 [퇴직금 계산기]({{ '/severance/' | relative_url }})로 볼 수 있어요. 근로계약서에 ‘퇴직금 포함’이라는 말이 있는지 먼저 확인하세요.
{%- if w.d.other_ym %}

### 요율 기준 달 {#month}

4대보험 요율은 바뀌는 달부터 새 값으로 계산해요.{% for gr in w.other_changes %} {{ gr.from | kym }}부터 {{ gr.what | join: ', ' }}이 {% if gr.past %}바뀌었어요{% else %}바뀌어요{% endif %}.{% endfor %} {{ w.other_ym | kym }} 요율로 계산하면 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_other_ym say=true %}. 표나 글을 볼 때는 몇 년 몇 월 요율인지 먼저 보세요. 이 페이지의 숫자는 모두 {{ ex.label }} 요율이에요.{% if w.other_provisional.size > 0 %} {{ w.other_ym | kym }} 값 가운데 아직 정해지지 않은 것은 지금 값으로 계산했어요: {{ w.other_provisional | join: ', ' }}.{% endif %}
{%- endif %}
{%- if w.d.old_band %}

### 국민연금 상한 {#pension-band}

국민연금은 기준소득월액 상한까지만 보험료를 매기고, 상·하한은 해마다 7월에 바뀌어요. {{ w.band.from | kym }}부터 상한이 {{ w.band.prev_ceiling | won }}에서 {{ w.band.ceiling | won }}으로 {% if w.band.ceiling > w.band.prev_ceiling %}올랐어요{% else %}바뀌었어요{% endif %}. 그 전 값으로 계산하면 연봉 {{ w.annuals[2] | won }}에서 매달 {% include won-diff.html n=dhi_old_band say=true %}.{% if w.d.old_band[0] == 0 and w.d.old_band[1] == 0 %} 과세 대상이 상한보다 적은 연봉 {{ w.annuals[0] | won }}과 {{ a_mid }}에서는 차이가 없어요. 그래서 {{ w.band.from | kym }} 전 값으로 계산한 표나 계산기와는 과세 대상이 그 전 상한 {{ w.band.prev_ceiling | won }}을 넘을 때{% if w.band.floor != w.band.prev_floor %}와, 하한이 {{ w.band.prev_floor | won }}에서 {{ w.band.floor | won }}으로 바뀌어 과세 대상이 {{ w.band.floor | won }}보다 적은 아주 낮은 월급일 때{% endif %}만 결과가 달라요.{% endif %}
{%- endif %}

### 원천징수 비율 {#ratio}

회사에 신청해 매달 떼는 소득세를 {{ wp.ratio80.ratio }}%로 줄였다면 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_ratio80 say=true %}. {{ wp.ratio120.ratio }}%로 늘렸다면 {% include won-diff.html n=dm_ratio120 say=true %}. 1년 세금은 연말정산에서 맞춰져서, 매달 덜 뗀 만큼 연말정산 때 덜 돌려받거나 더 내요([원천징수 비율]({{ '/salary/#ratio' | relative_url }})). 계산기의 기본값은 {{ wp.base.ratio }}%라, 회사에 비율을 바꿔 달라고 한 적이 있다면 명세서의 소득세가 계산기와 달라요.

### 가족 수 {#family}

공제대상 가족이 {{ fam4_text }}이면 소득세가 줄어 연봉 {{ a_mid }}에서 매달 {% include won-diff.html n=dm_family4 say=true %}. 4대보험은 가족 수와 상관없어요([가족 수별 소득세]({{ '/salary/#family' | relative_url }})). 계산기에서 가족 수는 본인을 포함해 세고, 그중 8~20세 자녀 수를 따로 넣어요.

{%- assign lo = 0 -%}
{%- assign hi = w.annuals.size | minus: 1 -%}
{%- assign r80 = w.d.ratio80 -%}
{%- assign f4 = w.d.family4 -%}
{%- assign nt = w.d.nontax0 -%}
{%- if r80 and f4 and nt %}
{%- assign r80_lo = r80[lo] | abs -%}{%- assign r80_hi = r80[hi] | abs -%}
{%- assign f4_lo = f4[lo] | abs -%}{%- assign f4_hi = f4[hi] | abs -%}
{%- assign nt_lo = nt[lo] | abs -%}{%- assign nt_hi = nt[hi] | abs -%}
{%- if r80_hi > r80_lo and f4_hi > f4_lo and nt_hi > nt_lo %}

## 연봉이 높을수록 커지는 차이 {#scale}

표를 가로로 읽으면 같은 가정이라도 연봉에 따라 차이가 달라요. 원천징수 비율을 {{ wp.ratio80.ratio }}%로 바꾼 차이는 연봉 {{ w.annuals[lo] | won }}에서 {{ r80_lo | won }}이지만 {{ w.annuals[hi] | won }}에서는 {{ r80_hi | won }}이에요. 매달 떼는 소득세·지방소득세의 {{ wp.base.ratio | minus: wp.ratio80.ratio }}%쯤이 달라지는 것이라 세금이 많을수록 커요. 가족 수를 {{ fam4_text }}으로 바꾼 차이도 {{ f4_lo | won }}에서 {{ f4_hi | won }}으로 커지고, 비과세 식대를 {{ wp.nontax0.nonTaxable | won }}으로 둔 차이도 {{ nt_lo | won }}에서 {{ nt_hi | won }}으로 커져요. 같은 {{ wp.base.nonTaxable | minus: wp.nontax0.nonTaxable | won }}이라도 월 급여가 많으면 거기에 붙는 소득세가 크니까요. 그래서 연봉이 높을수록 두 계산기의 가정이 하나만 달라도 결과가 더 크게 벌어져요.
{%- endif %}
{%- endif %}

## 내 급여명세서와 맞춰 보는 순서 {#payslip}

계산기와 명세서가 다를 때는 가정을 하나씩 명세서에 맞추면 어느 줄이 다른지 찾을 수 있어요.

1. **과세 대상부터 맞춰요.** 명세서의 지급 합계와 비과세 줄(식대 등)을 보고 연봉 실수령액 계산기에 월 급여와 비과세액을 같게 넣어요.
2. **4대보험 줄을 견줘요.** [내 숫자로 본 계산 과정]({{ '/salary/#how' | relative_url }})의 국민연금·건강보험·장기요양보험·고용보험 줄을 명세서와 하나씩 맞춰 보세요. 보험료를 매기는 기준 금액이 지금 월급과 다르면 여기서 차이가 나요.
3. **소득세 줄을 견줘요.** 가족 수, 8~20세 자녀 수, 원천징수 비율을 회사에 낸 것과 같게 넣어요. 지방소득세는 소득세에서 따라 정해지니 소득세가 맞으면 함께 맞아요.

그래도 다르면 [실제 월급이 계산기와 다를 때]({{ '/salary/#differ' | relative_url }})에 정리한 경우(연봉이 막 올랐을 때, 상여금이 나온 달, 중소기업 취업자 감면, 입사·퇴사한 달)인지 보세요.{% if payslip %} 공제 줄마다 어떻게 계산하는지는 [{{ payslip.h1 | default: payslip.title }}]({{ payslip.url | relative_url }})에 있어요.{% endif %}
