---
layout: page
permalink: /verification/
title: 검산 기록, 공식 모의계산과 간이세액표 원문으로 대조한 결과
h1: 검산 기록
description: Walapp 계산기가 4대사회보험 정보연계센터 모의계산, 소득세법 시행령 별표 2 간이세액표 원문, 법조문 계산식과 같은 답을 내는지 사이트를 새로 만들 때마다 대조한 기록이에요. 대조한 경우와 결과, 끝수 처리 규칙을 그대로 실었어요.
lede: 계산기가 공식 결과와 같은 답을 내는지 사이트를 만들 때마다 기계로 맞대 봐요. 무엇과 어떻게 대조했는지, 결과가 어땠는지 그대로 옮겨 두었어요.
wide_tables: true
# 맨 위 세 숫자만 펼쳐 두고 대조표·규칙은 항목마다 접는 칸(_layouts/page.html, 2026-12-11 '단순한 구성으로')
fold: true
changelog:
  - { date: "2026-11-30", text: "검산 기록 공개: 4대보험 모의계산, 간이세액표 원문, 법 계산식 예시와 대조한 결과" }
  - { date: "2026-12-01", text: "건강보험 상한 구간(월 130,000,000원) 8칸을 고시의 보험료 상한을 따라 일부러 다르게 계산한 칸으로 따로 적음(모의계산 4,591,730원, Walapp 4,591,740원). 간이세액표 설명에 소액부징수(1,000원 미만은 걷지 않음)와 월급여 10,000,000원 초과 계산식을 더함. 퇴직금 법 계산식 예시에 통상임금으로 계산하는 경우, 주 6일(주휴를 8시간으로 보는 다른 해석의 금액도 함께), 단시간, 달 중간 퇴직(평균임금 기준과 통상임금 기준 두 금액), 상시 5명 미만 사업장의 2012년 이전 근무분, 주 15시간 미만 경우를 더함" }
---
{%- comment -%}
  이 페이지의 숫자는 모두 _data/verification.json 에서 온다. 그 파일은 scripts/calc/build_verification.mjs 가
  검사(tests/)와 같은 고정 자료·엔진·원문 PDF 로 만들고, tests/verification.test.mjs 가 낡지 않았는지 본다.
  여기에 숫자를 손으로 적지 말 것. 새 대조를 더하면 생성기에 넣고 여기서는 읽기만 한다.
{%- endcomment -%}
{%- assign V = site.data.verification -%}
{%- assign I = V.insurance -%}
{%- assign ex = site.data.examples -%}
{%- assign R = site.data.rates -%}
{%- assign repo = "https://github.com/adk24211/walapp/blob/main/" -%}
{%- assign W = V.withholding.first -%}
{%- for w in V.withholding %}{% if w.from <= ex.ym %}{% assign W = w %}{% endif %}{% endfor -%}
{%- comment -%} 모의계산을 받은 달과 지금 계산기가 쓰는 달의 요율이 같은가(1월 1일에 요율이 바뀌면 false) {%- endcomment -%}
{%- assign same_rates = false -%}
{%- if ex.ym >= I.rates_from -%}{%- if I.rates_until == nil or ex.ym <= I.rates_until -%}{%- assign same_rates = true -%}{%- endif -%}{%- endif -%}

<p class="meta-line">이 화면은 <time datetime="{{ ex.as_of }}">{{ ex.as_of | kdate }}</time>에 사이트를 새로 만들면서 아래 대조를 모두 통과한 뒤 나왔어요. 하나라도 틀리면 사이트가 바뀌지 않아요.</p>

<dl class="rates">
<div><dt><span class="rate">{{ I.cases }}</span>4대보험 모의계산 결과</dt><dd>금액 {{ I.compared | comma }}개를 맞대 {{ I.matched | comma }}개가 원 단위까지 같아요.{% if I.intentional_fields > 0 %} 나머지 {{ I.intentional_fields }}개는 고시를 따라 일부러 10원 다르게 계산한 칸이에요.{% endif %}<cite>4대사회보험 정보연계센터, {{ I.month | kym }} 요율</cite></dd></div>
<div><dt><span class="rate">{{ W.rows }}</span>간이세액표 구간</dt><dd>원문 PDF를 다시 읽어 {{ W.cells_compared | comma }}칸 중 {{ W.cells_matched | comma }}칸이 같아요.<cite>소득세법 시행령 별표 2</cite></dd></div>
<div><dt><span class="rate">{{ V.law.total }}</span>법 계산식 예시</dt><dd>법조문·판례·고용노동부 해석대로 손으로 푼 답과 {{ V.law.matched }}건이 같아요.{% if V.law.provisional > 0 %} 그중 {{ V.law.provisional }}건은 아직 발표 전인 값으로 푼 답이에요.{% endif %}<cite>퇴직금, 연차, 주휴수당, 최저임금, 실업급여</cite></dd></div>
</dl>

## 무엇을 무엇과 대조하나요 {#what}

Walapp 계산기는 [계산 기준과 출처]({{ '/rates/' | relative_url }})에 적은 요율과 법령의 계산 방법으로 답을 내요. 그 답이 맞는지는 Walapp 바깥에서 나온 답과 맞대 봐야 알 수 있어서, 세 가지와 대조해요.

- **4대보험**은 4대사회보험 정보연계센터 모의계산이 낸 결과 {{ I.cases }}건과 맞대요.
- **소득세**는 법제처에 올라온 소득세법 시행령 별표 2 근로소득 간이세액표 원문 PDF와 맞대요.
- **퇴직금, 연차, 주휴수당, 최저임금 월급, 실업급여**는 기계로 받아 둔 공식 결과가 없어서, 판단이 갈리기 쉬운 경우를 골라 법조문·판례·고용노동부 해석대로 손으로 푼 답 {{ V.law.total }}건과 맞대요.

대조하지 않는 것도 있어요. 산재보험은 업종마다 요율이 달라 계산하지 않고, 두루누리 사회보험료 지원과 연말정산, 퇴직소득세도 계산기에 들어 있지 않아서 대조할 답이 없어요.

## 4대보험: 정보연계센터 모의계산 {{ I.cases }}건 {#insurance}

4대사회보험 정보연계센터의 [보험료 모의계산](https://www.4insure.or.kr)에 월 보수와 회사 규모를 넣어 받은 결과예요. 월 보수 {{ I.pays }}가지(<span class="nw">{{ I.min_pay | won }}~{{ I.max_pay | won }}</span>)에 회사 규모 {{ I.sizes.size }}가지를 곱한 {{ I.cases }}건이고, 경우마다 국민연금 기준소득월액과 네 가지 보험의 근로자 몫, 회사 몫까지 {{ I.fields }}개 금액을 하나씩 맞대요.

**출처를 밝혀요.** 이 {{ I.cases }}건은 Walapp 운영자가 모의계산에서 직접 받은 것이 아니에요. 공개 라이브러리 [korea-payroll](https://github.com/GreenteaPIE/korea-payroll-api)(MIT 라이선스)이 <time datetime="{{ I.fetched_on }}">{{ I.fetched_on | kdate }}</time>에 모의계산에서 받아 검사용으로 공개한 기록을 데이터로만 가져왔어요. 그 라이브러리의 코드는 쓰지 않고, 대조에 필요한 필드만 남긴 [고정 자료 파일]({{ repo }}{{ I.file }})을 공개 저장소에 두었어요.

{% if same_rates -%}
모의계산은 {{ I.month | kym }} 요율로 받았고, 지금 계산기가 쓰는 {{ ex.label }} 요율과 같아요. 표의 월 보수를 누르면 [4대보험 계산기]({{ '/insurance/' | relative_url }})에 그 금액을 넣어 열어요. 같은 금액이 나오는지 직접 볼 수 있어요.
{%- else -%}
<p class="notice-box">모의계산은 {{ I.month | kym }} 요율로 받았어요. {{ I.next_change | kym }}부터 {{ I.next_changed | join: ", " }}이 바뀌어서, 지금 계산기가 쓰는 {{ ex.label }} 요율로 받은 공식 모의계산 자료는 아직 없어요. 끝수를 버리는 순서는 그대로라 새 요율에도 같은 방식으로 계산하지만, 새 요율의 결과와 원 단위까지 맞춰 본 것은 아니에요. 새 요율로 모의계산 결과를 받으면 이 표를 바꿀게요.</p>
{%- endif %}

<p class="verify-sum">{{ I.month | kym }} 요율 {{ I.cases }}건, 금액 {{ I.compared | comma }}개 가운데 <mark class="hl">{{ I.matched | comma }}개가 같아요</mark>.{% if I.intentional_fields > 0 %} {{ I.intentional_fields }}개는 고시를 따라 일부러 다르게 계산했어요(아래 표 끝 줄).{% endif %}</p>

<div class="table-wrap long" role="region" aria-label="4대보험 모의계산 대조표" tabindex="0">
<table class="num-table verify-table">
<caption class="vh">4대사회보험 정보연계센터 모의계산 결과({{ I.month | kym }} 요율)와 Walapp 계산 대조</caption>
<thead><tr><th scope="col">월 보수</th><th scope="col">국민연금 기준소득월액</th><th scope="col">국민연금</th><th scope="col">건강보험</th><th scope="col">장기요양</th><th scope="col">고용보험 근로자</th>
{%- for s in I.sizes %}<th scope="col">고용보험 회사 <small>{{ s.label }}</small></th>{% endfor -%}
<th scope="col">같은 금액</th></tr></thead>
<tbody>
{%- for row in I.rows %}
<tr><th scope="row">{% if same_rates %}<a href="{{ '/insurance/' | relative_url }}#pay={{ row.pay }}&amp;companySize=under150">{{ row.pay | won }}</a>{% else %}{{ row.pay | won }}{% endif %}</th><td>{{ row.pension_base | won }}{% if row.pension_mark == "floor" %}<small>하한</small>{% elsif row.pension_mark == "ceiling" %}<small>상한</small>{% endif %}</td><td>{{ row.pension | won }}</td><td>{{ row.health | won }}{% if row.health_mark == "floor" %}<small>하한</small>{% elsif row.health_mark == "ceiling" %}<small>상한</small>{% endif %}</td><td>{{ row.ltc | won }}</td><td>{{ row.employment | won }}</td>{% for e in row.employer_employment %}<td>{{ e | won }}</td>{% endfor %}<td>{{ row.matched }}/{{ row.compared }}{% if row.intentional.size > 0 %}{% assign d0 = row.intentional | first %}<small>건강보험 {{ row.intentional.size }}칸은 고시대로 {{ d0.walapp | won }}(모의계산 {{ d0.official | won }})</small>{% endif %}{% for m in row.mismatches %}<small class="miss">{{ m.size }} {{ m.field }}: 모의계산 {{ m.official | won }}, Walapp {{ m.walapp | won }}</small>{% endfor %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">칸의 금액은 모의계산이 돌려준 금액이에요. Walapp 계산기도 같은 금액을 내서 한 번만 적었어요. 고시를 따라 일부러 다르게 계산한 칸은 ‘같은 금액’ 칸에 따로 적었고, 그 밖에 다른 금액이 하나라도 있으면 사이트를 배포하지 않아요. 국민연금, 건강보험, 장기요양보험은 회사도 근로자와 같은 금액을 내요. ‘하한’, ‘상한’은 월 보수가 범위를 벗어나 그 금액으로 맞춘 칸이에요.</p>

## 이 {{ I.cases }}건이 붙잡는 끝수 규칙 {#rounding}

4대보험은 요율보다 끝수를 어디서 어떻게 버리는지에서 계산기마다 끝자리가 갈려요. 아래는 Walapp이 따르는 규칙을 하나씩 흔히 보는 다른 방식으로 바꿔 {{ I.cases }}건을 다시 계산해 본 결과예요. 바꿨을 때 틀리는 경우가 많을수록 이 대조가 그 규칙을 단단히 붙잡고 있다는 뜻이에요. 표의 요율과 상·하한은 모의계산을 받은 {{ I.month | kym }} 값이에요{% unless same_rates %}. 지금 계산기가 쓰는 {{ ex.label }} 요율과는 달라요{% endunless %}.

{%- assign r0 = I.rates %}

<div class="table-wrap" role="region" aria-label="끝수 규칙을 바꿔 본 결과" tabindex="0">
<table class="num-table case-table stack verify-rules">
<thead><tr><th scope="col">Walapp이 따르는 규칙</th><th scope="col" class="txt">이렇게 바꾸면</th><th scope="col">틀리는 경우</th><th scope="col" class="txt">첫 예</th></tr></thead>
<tbody>
{%- for r in I.rules %}
<tr><th scope="row">{% case r.key %}
{%- when "pension_thousand" %}국민연금 기준소득월액은 월 보수에서 1,000원 미만을 버린 금액이에요
{%- when "pension_band" %}기준소득월액은 <span class="nw">{{ r0.pension_floor | won }}~{{ r0.pension_ceiling | won }}</span> 사이로 맞춰요
{%- when "health_band" %}건강보험료는 고시의 보험료 하한·상한(<span class="nw">{{ r0.health_premium_floor | won }}~{{ r0.health_premium_ceiling | won }}</span>) 사이로 맞춰요
{%- when "health_half" %}건강보험은 전체 요율 {{ r0.health_ppm | ppm_pct }}로 보험료를 구해 10원 미만을 버리고 반으로 나눠요
{%- when "ltc_ratio" %}장기요양보험료는 건강보험료에 장기요양보험료율 ÷ 건강보험료율을 곱해요
{%- when "ltc_on_health" %}장기요양보험료는 월 보수가 아니라 건강보험료에 곱해요
{%- when "employment_whole" %}고용보험은 월 보수를 끝수까지 그대로 써요
{%- when "employer_split" %}회사 고용보험은 실업급여 몫과 고용안정 몫을 따로 버려 더해요
{%- when "floor_not_round" %}모든 보험료는 10원 미만을 버려요
{%- endcase %}</th><td class="txt" data-k="이렇게 바꾸면">{% case r.key %}
{%- when "pension_thousand" %}월 보수를 그대로 기준소득월액으로 쓰면
{%- when "pension_band" %}하한·상한 없이 월 보수로 계산하면
{%- when "health_band" %}하한·상한 없이 월 보수 × 요율 그대로 계산하면
{%- when "health_half" %}절반 요율 {{ r0.health_employee_ppm | ppm_pct }}를 바로 곱하면
{%- when "ltc_ratio" %}건강보험료에 반올림한 {{ r0.ltc_of_health_ppm | ppm_pct }}를 곱하면
{%- when "ltc_on_health" %}월 보수에 장기요양보험료율 {{ r0.ltc_ppm | ppm_pct }}를 곱해 반으로 나누면
{%- when "employment_whole" %}1,000원 미만을 버리고 곱하면
{%- when "employer_split" %}두 요율을 합쳐 한 번에 곱하면
{%- when "floor_not_round" %}10원 단위로 반올림하면
{%- endcase %}</td><td data-k="틀리는 경우">{% if r.wrong > 0 %}<b>{{ r.wrong }}건</b>{% else %}없음{% endif %} <small>/ {{ I.cases }}</small></td><td class="txt" data-k="첫 예">{% if r.example %}월 {{ r.example.pay | won }}의 {{ r.example.field }}: 모의계산 {{ r.example.official | won }}, 바꾸면 {{ r.example.alt | won }}{% else %}어느 쪽으로 해도 같은 금액이 나와요{% endif %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

건강보험을 절반 요율로 바로 곱해도 같은 금액이 나오는 것은 우연이 아니에요. 원 미만과 10원 미만을 버리는 한 두 방법은 어떤 월 보수에서도 같은 값을 내요. 그래서 근로자 몫만 알고 싶으면 절반 요율을 곱해도 돼요.

{% if I.intentional_fields > 0 %}{%- assign d0 = I.intentional | first -%}
한 가지는 모의계산과 일부러 다르게 계산해요. 월 보수가 {{ r0.health_pay_ceiling | won }} 이상이면 건강보험료가 고시의 상한에 걸리는데, 보건복지부고시 제2025-222호가 정한 상한은 보험료(근로자·회사 합계) {{ r0.health_premium_ceiling | won }}이고 근로자와 회사가 반씩 내서 각 {{ d0.walapp | won }}이에요. 모의계산은 이 구간에서 {{ d0.official | won }}을 냈어요. 보수월액 상한에 요율을 곱해 10원 미만을 버린 금액의 절반이라 고시 상한의 절반보다 10원 적어요. Walapp은 고시 금액을 따라서, 위 표의 월 {{ d0.pay | won }} 줄 건강보험 {{ I.intentional_fields }}칸(근로자·회사 × 회사 규모 {{ I.intentional_cases }}가지)이 10원씩 달라요. 고정 자료 파일에도 이 칸을 지우지 않고 ‘일부러 다름’으로 적어 두었어요.
{%- endif %}

{% include ad.html slot="in_article" %}

## 간이세액표: 원문 PDF와 {{ W.rows }}개 구간 {#withholding}

{% for w in V.withholding -%}
{%- assign cc = w.child_credit -%}
{{ w.from | kym }}부터 쓰는 표는 {{ w.basis }}예요. [법제처 법령 페이지]({{ w.url }})에서 받은 [원문 PDF]({{ repo }}{{ w.pdf }})를 공개 저장소에 두고, 사이트를 새로 만들 때마다 이렇게 대조해요.

<ol class="conds">
<li><b>원문을 처음부터 다시 읽어요.</b> PDF에서 글자를 뽑아 표를 새로 읽고, 사이트가 쓰는 표 파일과 {{ w.rows }}개 구간마다 {{ w.families | plus: 2 }}칸(월급여 이상, 미만, 공제대상 가족 1~{{ w.families }}명 세액)을 하나씩 맞대요. {{ w.cells_compared | comma }}칸 중 {{ w.cells_matched | comma }}칸이 같아요.</li>
<li><b>Walapp 계산기로 표를 찾아봐요.</b> 원문의 구간마다 첫 금액과 다음 구간 바로 앞 금액을 계산기에 넣어 가족 1~{{ w.families }}명 세액을 뽑고, 월급여 {{ w.top_pay | won }}인 줄까지 {{ w.lookups | comma }}번 찾아 원문과 비교해요. {{ w.lookups_matched | comma }}번 같아요. 표 파일은 맞는데 계산기가 엉뚱한 줄을 읽는 실수를 여기서 잡아요.</li>
<li><b>표 아래 계산식과 비고도 읽어요.</b> 월급여 {{ w.top_pay | won }} 초과분 계산식 {{ w.formulas }}개 중 {{ w.formulas_matched }}개가 원문과 같아요. 8~20세 자녀 세액공제(1명 {{ cc.one | won }}, 2명 {{ cc.two | won }}, 3명부터 1명당 {{ cc.per_extra | won }} 더)도 원문 비고와 {% if w.child_credit_ok %}같아요{% else %}달라요{% endif %}.</li>
{%- if w.data == "withholding_2026_03" %}
<li><b>처음 옮길 때는 두 갈래로 읽었어요.</b> 표 파일을 만든 변환 스크립트와 따로, 같은 PDF로 표를 만든 korea-payroll의 표와도 {{ w.rows }}개 구간을 맞춰 봤어요. 이것은 옮길 때 한 번 한 대조라 사이트를 새로 만들 때마다 하지는 않아요.</li>
{%- endif %}
</ol>

아래는 원문 칸 몇 개를 옮긴 거예요. 원문 PDF의 금액 옆에 Walapp이 같은 월급여와 가족 수로 낸 소득세(8~20세 자녀 없음, 원천징수 100%)를 적었어요.

<div class="table-wrap" role="region" aria-label="간이세액표 원문과 Walapp 소득세 비교" tabindex="0">
<table class="num-table sticky-first verify-pairs">
<caption class="vh">간이세액표 원문 칸과 Walapp 소득세</caption>
<thead>
<tr><th scope="col" rowspan="2">월급여</th>{% for f in w.sample_families %}<th scope="colgroup" colspan="2" class="g">가족 {{ f }}명</th>{% endfor %}</tr>
<tr>{% for f in w.sample_families %}<th scope="col" class="g">원문</th><th scope="col">Walapp</th>{% endfor %}</tr>
</thead>
<tbody>
{%- for s in w.samples %}
<tr><th scope="row">{{ s.pay | won }}<small>{% if s.hi %}{{ s.lo | won }}~{{ s.hi | won }} 구간{% else %}표 끝 줄{% endif %}</small></th>{% for c in s.cells %}<td class="g">{{ c.pdf | won }}</td><td{% unless c.same %} class="miss"{% endunless %}>{{ c.walapp | won }}</td>{% endfor %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">월급여는 비과세를 뺀 금액이에요.</p>
{% endfor %}

표에서 세액을 찾는 방법도 검사에 들어 있어요. 월급여는 1,000원 단위로 보고 ‘이상~미만’ 구간을 찾아요. {% assign other_ratios = V.withholding_ratios | where_exp: "r", "r != 100" %}원천징수 비율로 {{ other_ratios | join: "%나 " }}%를 고르면 표 금액에 그 비율을 곱해 10원 미만을 버리고, 지방소득세는 소득세의 {{ R.income_tax.local_tax_ratio_pct }}%를 구해 다시 10원 미만을 버려요. 자녀 세액공제를 빼서 음수가 되면 0원이에요. 이렇게 구한 소득세가 1,000원 미만이면 걷지 않고(소득세법 제86조 소액부징수) 지방소득세도 0원이에요. 월급여가 {{ W.top_pay | won }}을 1원이라도 넘으면 표 아래 계산식으로 구하는데, 넘는 금액은 원 단위 그대로 넣어요.

## 법 계산식 예시 {{ V.law.total }}건 {#law}

공식 모의계산 결과를 기계로 받아 둔 자료가 없는 계산은, 판단이 갈리기 쉬운 경우를 골라 법조문·판례·고용노동부 해석대로 손으로 푼 답을 [고정 자료 파일]({{ repo }}{{ V.law.file }})에 적어 두고 Walapp 계산기가 같은 답을 내는지 봐요. 최저임금 월급은 고용노동부가 발표한 금액을 답으로 썼어요.{% if V.law.provisional > 0 %} 아직 발표되지 않은 값으로 푼 답에는 ‘발표 전’을 달았어요. 그 값이 정해지면 답이 바뀔 수 있어서 다시 풀어요.{% endif %}

<div class="table-wrap" role="region" aria-label="법 계산식 예시 대조표" tabindex="0">
<table class="num-table case-table stack verify-law">
<thead><tr><th scope="col">계산기</th><th scope="col" class="txt">무엇을 보나</th><th scope="col" class="txt">넣은 값</th><th scope="col" class="txt">손으로 푼 답</th><th scope="col" class="txt">Walapp</th></tr></thead>
<tbody>
{%- for c in V.law.cases %}
<tr><th scope="row"><a href="{{ c.url | relative_url }}">{{ c.calc_label }}</a></th><td class="txt" data-k="무엇을 보나">{{ c.what }}<small>{{ c.basis }}</small></td><td class="txt" data-k="넣은 값">{{ c.input_text }}</td><td class="txt" data-k="손으로 푼 답">{% if c.provisional %}<b class="plan-tag">발표 전</b> {% endif %}{{ c.expect_text }}{% if c.provisional %}<small>{{ c.provisional_note }}</small>{% endif %}</td><td class="txt{% unless c.same %} miss{% endunless %}" data-k="Walapp">{{ c.walapp_text }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

## 언제 대조하나요 {#when}

대조는 사람이 가끔 하는 것이 아니라 사이트를 만들 때마다 기계가 해요. 순서는 공개 저장소의 [설정 파일]({{ repo }}.github/workflows/site.yml)에 그대로 있어요.

<ol class="conds">
<li><b>고칠 때마다, 그리고 매일 한 번.</b> 코드나 요율을 고쳐 올리면 바로, 아무것도 바뀌지 않아도 매일 자정 무렵(한국 시간) 사이트를 다시 만들어요. 요율이 바뀌는 날 아침부터 새 값을 쓰기 위해서예요.</li>
<li><b>계산 검사가 먼저예요.</b> 이 페이지의 세 가지 대조와 계산식 검사를 다른 무엇보다 먼저 돌려요.</li>
<li><b>이 페이지의 숫자를 다시 뽑아요.</b> 같은 자료와 같은 계산 코드로 이 페이지의 표를 새로 만들어요. 저장된 표가 새로 뽑은 것과 다르면 검사가 실패해서, 이 페이지가 실제 검사와 다른 말을 할 수 없어요.</li>
<li><b>하나라도 틀리면 배포하지 않아요.</b> 그때는 그 전까지의 사이트가 그대로 남아요. 검사 기록은 공개 저장소의 <a href="https://github.com/adk24211/walapp/actions">Actions</a>에서 누구나 볼 수 있어요.</li>
</ol>

## 결과가 다르게 나왔다면 {#differ}

급여명세서나 다른 계산기와 금액이 다르면 먼저 아래를 확인해 보세요.

- **보험료 기준이 지금 월급이 아닐 수 있어요.** 국민연금은 매년 7월에, 건강보험은 매년 4월 정산 때 예전 소득으로 맞춰서 그 사이에는 다른 금액이 빠질 수 있어요. [보험료 기준이 실제 월급과 다를 때]({{ '/insurance/' | relative_url }}#base)
- **비과세와 가족 수를 회사 신고와 맞춰 보세요.** 소득세는 비과세를 뺀 월급, 공제대상 가족 수, 8~20세 자녀 수로 표에서 찾아요. [실제 월급이 계산기와 다를 때]({{ '/salary/' | relative_url }}#differ)
- **어느 달 요율인지 보세요.** 계산기 결과 위에 몇 월 요율로 계산했는지 적혀 있어요. 보험료율은 주로 1월에, 국민연금 기준소득월액 상·하한은 7월에 바뀌고, 간이세액표는 고쳐질 때 바뀌어요.
- **반올림하는 계산과는 끝자리가 달라요.** 위의 [끝수 규칙](#rounding)을 보세요.

틀린 곳을 찾으셨다면 [알려 주세요]({{ '/about/#contact' | relative_url }}). 어느 계산기에 무엇을 넣었는지, 공식 모의계산이나 명세서에서는 얼마가 나왔는지 적어 주시면 확인해서 고치고, 필요하면 그 경우를 이 페이지의 대조 자료에 더할게요.
