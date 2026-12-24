---
permalink: /guide/payslip-deductions/
title: 급여명세서 공제 계산법, 4대보험·소득세 6줄 직접 검산하기
title_year: true
h1: 급여명세서 공제 6줄은 어떻게 계산된 건가요?
description: 연봉 40,000,000원, 식대 비과세, 공제대상 가족 1명인 급여명세서의 국민연금·건강보험·장기요양보험·고용보험·소득세·지방소득세를 한 줄씩 다시 계산했어요. 어느 금액에 몇 %를 곱하고 어디서 끝수를 버리는지, 간이세액표 어느 칸을 읽는지 보여 줘요.
lede: 공제 여섯 줄은 모두 비과세를 뺀 월급 하나에서 출발해요. 줄마다 어느 금액에 몇 %를 곱하고 어디서 끝수를 버리는지, 명세서 모양 그대로 다시 계산했어요.
summary: 연봉 40,000,000원 명세서의 공제 6줄을 요율·끝수·간이세액표로 검산
calcs: [salary, insurance]
order: 25
updated: 2026-12-25
sources:
  - { name: "국민연금법 제88조·부칙 제4조(보험료율)", url: "https://www.law.go.kr/법령/국민연금법" }
  - { name: "보건복지부 고시(국민연금 기준소득월액 상·하한)", url: "https://www.nps.or.kr" }
  - { name: "국민건강보험법 시행령 제44조(건강보험료율), 보건복지부 고시(월별 건강보험료액의 상한과 하한)", url: "https://www.nhis.or.kr" }
  - { name: "노인장기요양보험법 시행령 제4조(장기요양보험료율)" }
  - { name: "고용보험료징수법 시행령 제12조(실업급여 보험료율)", url: "https://www.law.go.kr/법령/고용보험및산업재해보상보험의보험료징수등에관한법률시행령" }
  - { name: "소득세법 제12조 제3호(비과세 식사대)" }
  - { name: "소득세법 시행령 별표 2 근로소득 간이세액표", url: "https://www.law.go.kr/법령/소득세법시행령" }
  - { name: "지방세법(지방소득세 특별징수)" }
  - { name: "국민건강보험공단 직장가입자 보수총액 신고와 보험료 정산", url: "https://www.nhis.or.kr" }
---
{%- assign ex = site.data.examples -%}
{%- assign g = ex.guides["payslip-deductions"] -%}
{%- assign pn = g.pension -%}
{%- assign hl = g.health -%}
{%- assign lt = g.ltc -%}
{%- assign em = g.employment -%}
{%- assign tx = g.tax -%}
{%- assign lc = g.local -%}
{%- assign nx = g.next -%}
{% comment %}
  숫자는 모두 scripts/calc/guides/payslip-deductions.mjs — 엔진(E.netPay)으로 연봉 40,000,000원·비과세 식대·가족 1명을
  기준 달(ex.ym) 요율로 계산하고, 줄마다 곱한 금액·요율·끝수를 버리기 전 값(*.exact, 쉼표 없는 문자열 → won 필터)을 꺼낸 것.
  g.estimate = 기준 달 값 가운데 발표 전(provisional)이거나 확인하지 못한 달(stale) — 금액 뒤에 '(예상)'.
  nx = 다음 해 1월 요율로 같은 명세서. 그 달 자료가 없거나(stale 이면서 바뀌는 값도 없음) 계산할 수 없으면 null — 문단을 뺀다.
{% endcomment %}
{%- capture est %}{% if g.estimate %}(예상){% endif %}{% endcapture -%}
{%- capture est_note %}{% if g.stale %} {{ ex.label }} 요율은 아직 확인하지 못해 마지막으로 확인한 값({{ g.supported_label }}까지)으로 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})).{% elsif g.provisional_what.size > 0 %} {{ ex.label }} 값 가운데 아직 정해지지 않은 것은 지금 값으로 넣어 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})): {{ g.provisional_what | join: ', ' }}.{% endif %}{% for s in g.stage %} {{ s }}{% endfor %}{% endcapture -%}
연봉 {{ g.annual | won }}에 비과세 식대 {{ g.meal | won }}, 공제대상 가족 {{ g.family }}명(본인)이면 {{ ex.label }} 요율로 급여명세서의 공제 여섯 줄은 국민연금 {{ pn.amount | won }}, 건강보험 {{ hl.amount | won }}, 장기요양보험 {{ lt.amount | won }}, 고용보험 {{ em.amount | won }}, 소득세 {{ tx.amount | won }}, 지방소득세 {{ lc.amount | won }}이에요. 합계 {{ g.deductions | won }}을 월 급여 {{ g.gross | won }}에서 빼면 통장에는 **{{ g.net | won }}**{{ est }}이 들어와요. 여섯 줄은 모두 월 급여에서 식대를 뺀 과세 대상 {{ g.taxable | won }}에서 출발해요. 4대보험 네 줄은 이 금액(국민연금은 1,000원 미만을 버리고 상·하한 안으로 맞춘 기준소득월액, 장기요양보험은 건강보험료)에 요율을 곱해 10원 미만을 버린 금액이고, 소득세는 간이세액표에서 읽은 금액, 지방소득세는 소득세의 {{ lc.pct }}%예요.{{ est_note }}

## 예시 명세서를 한 줄씩 다시 계산하면 {#slip}

회사가 이 월급을 그대로 공단에 신고했고, 8~20세 자녀는 없고, 소득세는 간이세액표 금액 그대로(원천징수 {{ tx.ratio }}%) 뗀다고 보고 명세서를 다시 만들었어요. ‘어떻게 나왔나’ 칸이 그 금액이 나온 식이에요.

<div class="table-wrap" role="region" aria-label="예시 급여명세서의 지급·공제와 계산식" tabindex="0">
<table class="num-table case-table stack" id="slip-table">
<thead><tr><th scope="col">항목</th><th scope="col">금액</th><th scope="col" class="txt">어떻게 나왔나</th></tr></thead>
<tbody>
<tr><th scope="row">지급 합계(월 급여)</th><td data-k="금액">{{ g.gross | won }}</td><td class="txt" data-k="어떻게 나왔나">연봉 {{ g.annual | won }} ÷ {{ g.divisor }} = {{ g.gross_exact | won }}{% if g.gross_cut %}, 원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">그중 식대(비과세)</th><td data-k="금액">{{ g.meal | won }}</td><td class="txt" data-k="어떻게 나왔나">세금과 보험료를 매기지 않는 돈</td></tr>
<tr><th scope="row">과세 대상</th><td data-k="금액">{{ g.taxable | won }}</td><td class="txt" data-k="어떻게 나왔나">{{ g.gross | won }} − {{ g.meal | won }}, 아래 여섯 줄의 출발점</td></tr>
<tr><th scope="row">국민연금</th><td data-k="금액">{{ pn.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">기준소득월액 {{ pn.base | won }} × {{ pn.employee_ppm | ppm_pct }} = {{ pn.exact | won }}{% if pn.trim %}, 10원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">건강보험</th><td data-k="금액">{{ hl.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">{{ g.taxable | won }} × {{ hl.rate_ppm | ppm_pct }} = {{ hl.exact | won }}{% if hl.trim %}, 10원 미만 버림 {{ hl.raw | won }}{% endif %}{% if hl.clamped %}, 고시의 보험료 {% if hl.clamped == "ceiling" %}상한{% else %}하한{% endif %} {{ hl.total | won }}{% endif %}의 절반{% if hl.half != hl.amount %} {{ hl.half | won }}, 10원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">장기요양보험</th><td data-k="금액">{{ lt.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">건강보험료 {{ hl.amount | won }} × {{ lt.ltc_ppm | ppm_pct }} ÷ {{ lt.rate_ppm | ppm_pct }} = {{ lt.exact | won }}{% if lt.trim %}, 10원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">고용보험</th><td data-k="금액">{{ em.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">{{ g.taxable | won }} × {{ em.employee_ppm | ppm_pct }} = {{ em.exact | won }}{% if em.trim %}, 10원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">소득세</th><td data-k="금액">{{ tx.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">간이세액표 {{ tx.bracket_lo | won }} 이상 {{ tx.bracket_hi | won }} 미만 줄, 가족 {{ g.family }}명 칸</td></tr>
<tr><th scope="row">지방소득세</th><td data-k="금액">{{ lc.amount | won }}</td><td class="txt" data-k="어떻게 나왔나">소득세 {{ tx.amount | won }} × {{ lc.pct }}% = {{ lc.exact | won }}{% if lc.cut %}, 10원 미만 버림{% endif %}</td></tr>
<tr><th scope="row">공제 합계</th><td data-k="금액"><b>{{ g.deductions | won }}</b></td><td class="txt" data-k="어떻게 나왔나">4대보험 {{ g.ins_total | won }} + 세금 {{ g.tax_total | won }}, 월 급여의 {{ g.share_pct }}%</td></tr>
<tr><th scope="row">실지급액</th><td data-k="금액"><b>{{ g.net | won }}</b></td><td class="txt" data-k="어떻게 나왔나">{{ g.gross | won }} − {{ g.deductions | won }}</td></tr>
</tbody>
</table>
</div>
<p class="table-cap">{{ ex.label }} 요율{{ est }}과 {{ tx.table_from | kym }}부터 쓰는 간이세액표로 계산했어요. 식대 {{ g.meal | won }}은 연봉 안에 든 돈이에요. 같은 값을 <a href="{{ '/salary/' | relative_url }}#{{ g.salary_hash | replace: '&', '&amp;' }}">연봉 실수령액 계산기</a>에 넣으면 계산 과정을 한 줄씩 볼 수 있어요.</p>

## 먼저 과세 대상을 구해요 {#taxable}

연봉 {{ g.annual | won }}을 {{ g.divisor }}로 나누면 {{ g.gross_exact | won }}{% if g.gross_cut %}이라, 이 예에서는 원 미만을 버린 {{ g.gross | won }}을 한 달 월급으로 봤어요{% else %}이 한 달 월급이에요{% endif %}. 여기서 식대 {{ g.meal | won }}을 빼면 과세 대상 {{ g.taxable | won }}이 남아요. 식사를 따로 제공받지 않고 받는 식대는 월 {{ g.meal | won }}까지 소득세가 붙지 않고(소득세법 제12조 제3호), 4대보험료도 비과세를 뺀 보수에 매겨요. 그래서 명세서에 식대 줄이 없으면 월급 전체가 과세 대상이 되어 아래 여섯 줄이 모두 조금씩 커져요. 명세서의 기본급이 이 예와 다르면 그 금액으로 같은 순서를 따라가면 돼요.

## 4대보험 네 줄 {#insurance}

### 국민연금은 1,000원 미만을 먼저 버려요 {#pension}

국민연금은 과세 대상이 아니라 기준소득월액에 곱해요. 과세 대상 {{ g.taxable | won }}에서 1,000원 미만 {{ pn.dropped | won }}을 버리면 {{ pn.cut | won }}이고, {% if pn.clamped == "floor" %}하한 {{ pn.floor | won }}보다 적어서 하한 {{ pn.base | won }}을 기준소득월액으로 써요{% elsif pn.clamped == "ceiling" %}상한 {{ pn.ceiling | won }}보다 많아서 상한 {{ pn.base | won }}을 기준소득월액으로 써요{% else %}상·하한(<span class="nw">{{ pn.floor | won }}~{{ pn.ceiling | won }}</span>) 사이라 이 금액이 그대로 기준소득월액이에요{% endif %}. 여기에 근로자 몫 {{ pn.employee_ppm | ppm_pct }}(전체 {{ pn.total_ppm | ppm_pct }}의 절반)를 곱하면 {% if pn.trim %}{{ pn.exact | won }}, 10원 미만을 버려 {% endif %}{{ pn.amount | won }}이에요. 회사도 같은 금액을 내요.{% if g.pension_band_month %} 상·하한은 해마다 {{ g.pension_band_month }}월에 바뀌어요.{% endif %}

### 건강보험은 전체 보험료를 먼저 구해 반으로 나눠요 {#health}

건강보험은 과세 대상 {{ g.taxable | won }}을 그대로 보수월액으로 써요. 전체 요율 {{ hl.rate_ppm | ppm_pct }}를 곱한 {% if hl.trim %}{{ hl.exact | won }}에서 10원 미만을 버린 {% endif %}{{ hl.raw | won }}이 회사와 함께 내는 보험료예요.{% if hl.clamped %} 이 금액은 고시가 정한 보험료 {% if hl.clamped == "ceiling" %}상한{% else %}하한{% endif %}에 걸려 {{ hl.total | won }}으로 맞춰요.{% endif %} 그 절반{% if hl.half != hl.amount %} {{ hl.half | won }}에서 다시 10원 미만을 버린 금액{% endif %}인 {{ hl.amount | won }}이 명세서의 건강보험이에요. 근로자 몫만 구할 때 절반 요율 {{ hl.employee_ppm | ppm_pct }}를 바로 곱해도 같은 금액이 나온다는 것은 [4대보험 계산기의 끝수 설명]({{ '/insurance/#rounding' | relative_url }})에 있어요.

### 장기요양보험은 월급이 아니라 건강보험료에 곱해요 {#ltc}

장기요양보험은 방금 구한 건강보험료 {{ hl.amount | won }}에서 출발해서, 건강보험 줄이 다르면 장기요양 줄도 따라 달라져요. 장기요양보험료율 {{ lt.ltc_ppm | ppm_pct }}를 건강보험료율 {{ lt.rate_ppm | ppm_pct }}로 나눈 비율을 곱하면 {% if lt.trim %}{{ lt.exact | won }}, 10원 미만을 버려 {% endif %}{{ lt.amount | won }}이에요. 두 요율을 나눈 값은 약 {{ lt.ratio_pct }}%예요. {% if lt.rounded_ratio_amount == lt.amount %}이 예에서는 반올림한 {{ lt.ratio_pct }}%를 곱해도 {{ lt.amount | won }}으로 같지만, 월급에 따라 10원씩 달라지는 경우가 있어서 두 요율을 그대로 나눠 곱해요.{% else %}반올림한 {{ lt.ratio_pct }}%를 곱하면 {{ lt.rounded_ratio_amount | won }}이 나와 명세서와 10원 단위로 달라져요.{% endif %}

### 고용보험은 원 단위까지 그대로 곱해요 {#employment}

고용보험은 과세 대상 {{ g.taxable | won }}에 근로자 몫 {{ em.employee_ppm | ppm_pct }}를 곱해요. 국민연금처럼 1,000원 미만을 먼저 버리지 않아요. {% if em.trim %}곱한 값 {{ em.exact | won }}에서 10원 미만을 버리면 {{ em.amount | won }}이에요.{% else %}곱한 값이 그대로 {{ em.amount | won }}이에요.{% endif %}{% if em.round10 != em.amount %} 반올림했다면 {{ em.round10 | won }}이 됐을 금액이에요.{% endif %} 회사는 같은 {{ em.employee_ppm | ppm_pct }}에 더해 고용안정·직업능력개발 보험료도 내지만, 그 몫은 회사만 내서 근로자 명세서에는 나오지 않아요.

## 세금 두 줄 {#tax}

### 소득세는 간이세액표에서 읽어요 {#income-tax}

소득세는 곱셈이 아니라 표에서 읽어요. 소득세법 시행령 별표 2의 근로소득 간이세액표({{ tx.table_from | kym }}부터 쓰는 표)는 비과세를 뺀 월급여를 줄로, 공제대상 가족 수를 칸으로 나눈 표예요. 과세 대상 {{ g.taxable | won }}은 ‘{{ tx.bracket_lo | won }} 이상 {{ tx.bracket_hi | won }} 미만’ 줄에 들고, 그 줄의 가족 {{ g.family }}명 칸이 {{ tx.table_amount | won }}이에요. 8~20세 자녀가 없어 자녀 공제를 빼지 않고, 원천징수 비율이 {{ tx.ratio }}%라 이 금액을 그대로 떼요.{% if tx.next_row_amount %} 이 근처는 줄 하나가 {{ tx.width | won }} 폭이라, 과세 대상이 {{ tx.to_next_row | won }}만 늘어 {{ tx.bracket_hi | won }}이 되면 다음 줄의 {{ tx.next_row_amount | won }}으로 한 번에 {{ tx.next_row_diff | won }} 뛰어요. 수당이 조금만 달라도 소득세가 계단처럼 바뀌는 까닭이에요.{% endif %} 매달 떼는 소득세는 어림한 금액이라 1년 세금은 다음 해 연말정산에서 다시 계산해요.

### 지방소득세는 소득세의 {{ lc.pct }}%예요 {#local-tax}

지방소득세는 소득세 {{ tx.amount | won }}에 {{ lc.pct }}%를 곱한 {{ lc.exact | won }}{% if lc.cut %}에서 10원 미만을 버린 {{ lc.amount | won }}{% endif %}이에요. 소득세 줄이 다르면 이 줄도 따라 달라져요.

## 끝수는 어디서 버리나요 {#rounding}

{%- comment %} 끝수를 버린 줄만 모은다 — 요율이 바뀌어 곱한 값이 10원 단위로 떨어지면 그 줄은 빠진다 {% endcomment -%}
{%- assign cuts = "" | split: "" -%}
{%- if g.gross_cut %}{% assign cuts = cuts | push: "월 급여(원 미만)" %}{% endif -%}
{%- if pn.dropped > 0 %}{% assign cuts = cuts | push: "국민연금 기준소득월액(1,000원 미만)" %}{% endif -%}
{%- if pn.trim %}{% assign cuts = cuts | push: "국민연금(10원 미만)" %}{% endif -%}
{%- if hl.trim %}{% assign cuts = cuts | push: "건강보험 전체 보험료(10원 미만)" %}{% endif -%}
{%- if hl.half != hl.amount %}{% assign cuts = cuts | push: "건강보험 절반(10원 미만)" %}{% endif -%}
{%- if lt.trim %}{% assign cuts = cuts | push: "장기요양보험(10원 미만)" %}{% endif -%}
{%- if em.trim %}{% assign cuts = cuts | push: "고용보험(10원 미만)" %}{% endif -%}
{%- if lc.cut %}{% assign cuts = cuts | push: "지방소득세(10원 미만)" %}{% endif %}
이 명세서에서 끝수를 버린 곳은 {{ cuts | join: ", " }}이에요. 건강보험은 전체 보험료에서 10원 미만을 버린 뒤 반으로 나눠요{% if hl.half != hl.amount %}. 반으로 나눈 {{ hl.half | won }}이 5원으로 끝나서 10원 미만을 한 번 더 버렸어요{% endif %}. 줄마다 버리는 끝수는 10원이 안 되지만, 버리지 않고 반올림하는 계산이라면 끝자리가 달라져요.
{%- assign alt_p = false %}{% if pn.round10 != pn.amount %}{% assign alt_p = true %}{% endif %}
{%- assign alt_e = false %}{% if em.round10 != em.amount %}{% assign alt_e = true %}{% endif %}
{%- if alt_p or alt_e %} 같은 곱셈에서 10원 미만을 반올림하면 {% if alt_p %}국민연금은 {{ pn.round10 | won }}{% endif %}{% if alt_p and alt_e %}, {% endif %}{% if alt_e %}고용보험은 {{ em.round10 | won }}{% endif %}이 되어 명세서와 10원{% if alt_p and alt_e %}씩{% endif %} 달라요.{% endif %} 4대보험의 끝수를 어떤 순서로 버리는지는 [4대보험 계산기]({{ '/insurance/#rounding' | relative_url }})에, 그 규칙을 하나씩 다른 방식으로 바꿔 공식 모의계산 결과와 몇 건이 어긋나는지 대조한 결과는 [검산 기록]({{ '/verification/#rounding' | relative_url }})에 있어요.

## 명세서와 몇십 원 다를 때 {#differ}

식을 따라가도 내 명세서와 다르면 어느 줄이 다른지부터 보세요. 줄끼리 이어져 있어서 다른 줄을 보면 까닭이 좁혀져요.

- **국민연금만 달라요.** 국민연금은 이번 달 월급이 아니라{% if g.pension_band_month %} {{ g.pension_band_month }}월마다{% endif %} 그 전해 소득으로 다시 정한 기준소득월액에 매겨요. 그 뒤에 연봉이 올랐다면 다음에 다시 정할 때까지 예전 금액으로 빠질 수 있어요.
- **건강보험과 장기요양보험이 함께 달라요.** 보수월액도 회사가 신고한 금액이에요.{% if g.health_settle_month %} 지난해 실제 보수와 신고한 보수가 달랐다면 {{ g.health_settle_month }}월에 정산해 그 차이를 더 걷거나 돌려주고, 나눠 내면 몇 달에 걸쳐 빠져요.{% endif %} 장기요양만 10원 다르면 반올림한 비율을 곱했을 수 있어요.
- **고용보험만 달라요.** {% if ex.year <= 2026 %}{{ ex.year }}년분까지는 이번 달 월급이 아니라 회사가 미리 신고한 월평균보수에 요율을 곱해서, 신고한 금액이 이 예와 다르면 고용보험도 달라요. 2027년 1월부터는 그달 보수로 계산하는 방식으로 바뀌어요.{% else %}2027년 1월부터는 회사가 국세청에 매달 신고하는 그달 보수에 요율을 곱해서, 그달 보수가 이 예와 다르면 고용보험도 달라요.{% endif %}
- **소득세와 지방소득세가 함께 달라요.** 공제대상 가족 수, 8~20세 자녀 수, 원천징수 비율, 비과세 항목이 회사에 낸 신고와 같은지 보세요. 상여금이 나온 달은 소득세를 다른 방식으로 계산해서 이 글과 바로 견줄 수 없어요.

이런 경우를 표로 정리한 것은 [실제 월급이 계산기와 다를 때]({{ '/salary/#differ' | relative_url }})에, 보험료 기준이 실제 월급과 다른 까닭은 [4대보험 계산기]({{ '/insurance/#base' | relative_url }})에 있어요.
{%- if nx %}
{%- capture nx_rate %}{% if nx.hash %}[{{ nx.ym | kym }} 요율]({{ '/salary/' | relative_url }}#{{ nx.hash }}){% else %}{{ nx.ym | kym }} 요율{% endif %}{% endcapture %}

## {{ nx.year }}년 1월 요율로 다시 계산하면 {#next}

{% if nx.lines.size > 0 %}같은 명세서를 {{ nx_rate }}로 다시 계산하면 {% for l in nx.lines %}{{ l.subj }} {{ l.from | won }}에서 {{ l.to | won }}으로{% unless forloop.last %}, {% endunless %}{% endfor %} 바뀌어 공제 합계는 {{ nx.deductions | won }}, 실수령액은 **{{ nx.net | won }}**{% if nx.estimate %}(예상){% endif %}이 돼요{% if nx.rates.size > 0 %}({% for r in nx.rates %}{{ r.name }} {{ r.from_ppm | ppm_pct }} → {{ r.to_ppm | ppm_pct }}{% unless forloop.last %}, {% endunless %}{% endfor %}){% endif %}.{% else %}같은 명세서를 {{ nx_rate }}로 다시 계산해도 공제 여섯 줄이 모두 같아요{% if nx.estimate %}(예상){% endif %}.{% endif %}{% if nx.stale %} {{ nx.ym | kym }} 값은 자료에 있는 것 말고는 마지막으로 확인한 값({{ g.supported_label }}까지)으로 계산한 예상이에요.{% elsif nx.provisional_what.size > 0 %} 아직 정해지지 않은 값은 지금 값으로 계산했어요: {{ nx.provisional_what | join: ', ' }}.{% endif %}{% for s in nx.stage %} {{ s }}{% endfor %}{% if nx.proposed %} 근로자 고용보험료율이 정부안대로 {{ nx.proposed.employee_ppm | ppm_pct }}가 되면 고용보험은 {{ nx.proposed.employment | won }}, 실수령액은 {{ nx.proposed.net | won }}이에요.{% endif %}{% if site.data.changes.after_ym == nx.ym %} 새해에 바뀌는 값이 지금 어떤 단계인지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 있어요.{% endif %}
{%- endif %}
