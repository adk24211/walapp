---
layout: calculator
calc: salary
permalink: /salary/
title: 연봉 실수령액 계산기·실수령액표
title_year: true
h1: 연봉 실수령액 계산기
description: 연봉이나 월급을 넣으면 4대보험과 소득세를 한 줄씩 빼서 월 실수령액을 보여줘요. 받고 싶은 실수령액으로 필요한 연봉을 찾고, 퇴직금 포함 연봉도 계산해요. 소득세는 간이세액표(2026.2.27 개정)를 그대로 써요.
lede: 4대보험 네 가지와 세금 두 가지가 각각 얼마씩, 어떤 식으로 빠지는지 한 줄씩 보여줘요. 받고 싶은 실수령액에서 연봉을 거꾸로 찾을 수도 있어요.
basis: [pension_rate, pension_band, health, employment, income_tax]
related: [insurance, minimum-wage, severance]
# 결과 아래 처음부터 펼친 핵심 해설(h2 id) — 나머지는 접힌 \'자세한 설명\' 안. _layouts/calculator.html
open: [rules, table]
changelog:
  - { date: "2026-11-29", text: "계산기 공개: 2026년 4대보험 요율, 간이세액표(2026.2.27 개정) 반영" }
  - { date: "2026-11-30", text: "2027년 장기요양보험료율 0.9994% 반영(‘2027년 1월부터’로 계산할 때), 6세 이하 보육수당 비과세를 자녀 1명당으로 고침" }
  - { date: "2026-11-30", text: "자녀세액공제 설명에 2017년생 제외(소득세법 부칙 제2조)를 더함" }
  - { date: "2026-11-30", text: "장기요양 줄의 근거를 반올림한 비율 대신 두 요율로 표시" }
  - { date: "2026-11-30", text: "퇴직금 포함 연봉(연봉 ÷ 13)과 ‘실수령액으로 연봉 찾기’를 계산기에 더하고, 계산기마다 실수령액이 다른 이유를 가정별 금액으로 정리함" }
  - { date: "2026-12-01", text: "건강보험 상한 구간을 고시의 보험료 상한 9,183,480원의 절반으로 고침(과세 대상 월 127,725,731원 이상: 4,591,730원 → 4,591,740원). 원천징수 소득세가 1,000원 미만이면 걷지 않도록 고침(소득세법 제86조, 예: 월급 1,260,000원·비과세 200,000원·80%면 소득세 830원·지방소득세 80원 → 0원). 월급여 10,000,000원 초과는 계산 과정에 별표 2 계산식을 펼쳐 보이고, 나이 예외(만 60세 이상, 65세 이후 새로 고용)를 계산하지 않는 것에 적음" }
  - { date: "2026-12-01", text: "공제대상 가족 도움말에 나이 조건(부모 만 60세 이상, 자녀 만 20세 이하, 장애인은 나이와 관계없음)과 ‘2026년분 기준’을 더하고, 퇴직금 분할 약정에 부당이득 반환과 상계 한도(퇴직금의 절반을 넘는 부분만, 대법원 2012다77006)를 더하고, 중소기업 취업자 감면 문장을 확인한 날 기준으로 고침. 아직 정해지지 않은 값으로 계산한 결과를 복사하면 그 값도 함께 적음" }
  - { date: "2026-12-01", text: "‘이 계산에 들어 있지 않은 것’의 나이 예외 항목이 깨진 글자로 보이던 것을 고침, 기준표의 고용보험 줄이 2027년 개편안 대신 지금 근거를 보이게 함, 2027년 1월 결과에서 장기요양보험료율 0.9994%는 정해진 값(시행령 공포 전)으로 계산했다고 따로 적음" }
  - { date: "2027-01-01", text: "국민연금 10%(근로자·회사 각 5%), 장기요양 0.9994%, 고용보험 근로자·회사 각 1.0%, 건강보험 보수월액보험료 하한 20,160원·상한 9,431,580원(노사 합계)을 2027년 1월부터 반영" }
  - { date: "2026-12-25", text: "결과 아래에 공제 항목과 요율, 연봉별 실수령액 표를 펼쳐 두고, ‘계산기마다 실수령액이 다른 이유’와 ‘실수령액으로 연봉 찾기’를 해설 글로 옮김(이 쪽에는 요약과 링크). 아직 정해지지 않은 요율로 계산한 달에는 표에 ‘예상’ 표시" }
basis_text: 소득세법 시행령 별표 2(2026.2.27 개정), 4대보험 법령과 상·하한 고시
notes:
- k: 넣을 금액
  v: 연봉이나 월급을 넣으면 월 실수령액을, 실수령액을 넣으면 그만큼 받는 데 필요한 가장 적은 연봉을 10,000원 단위로 찾아요. 비과세액, 가족 수, 원천징수 비율은 어느 쪽이든 그대로 반영해요.
- k: 퇴직금 포함 연봉
  v: 근로계약서에 ‘퇴직금 포함’이라고 적힌 연봉이면 표시하세요. 연봉의 13분의 1은 그만둘 때 받는 퇴직금 몫이라 월급은 연봉 ÷ 13이에요.
- k: 비과세액
  v: 식대(월 200,000원까지), 6세 이하 자녀 보육수당(자녀 1명당 월 200,000원, 2026년 지급분부터), 자가운전보조금(월 200,000원)처럼 세금이 붙지 않는 돈이에요. 회사가 그 항목으로 따로 줄 때만 해당해요. 4대보험과 소득세 모두 이 금액을 뺀 뒤 계산해요.
- k: 공제대상 가족
  v: 본인과, 1년 소득금액이 1,000,000원 이하(근로소득만 있으면 총급여 5,000,000원 이하, 2026년분 기준)인 배우자, 만 60세 이상 부모, 만 20세 이하 자녀예요. 장애인은 나이와 관계없이 넣어요. 회사에 낸 ‘소득·세액 공제신고서’와 같은 숫자를 넣으면 돼요.
- k: 8~20세 자녀
  v: 간이세액표 금액에서 이 나이 자녀 수에 따라 정해진 금액을 더 빼요. 7세 이하 자녀는 가족 수에만 넣어요.
- k: 원천징수 비율
  v: 매달 떼는 소득세를 80·100·120% 중에서 고를 수 있어요(소득세법 시행령 제194조). 1년 세금 총액은 같고, 차이는 연말정산에서 맞춰져요.
limits:
- 상여금·성과급이 나오는 달의 소득세(지급 대상 기간으로 나눠 계산하는 방식)
- 중소기업 취업자 소득세 감면
- 연말정산 환급·추가 납부
- 노조비·사내 대출 상환 같은 회사별 공제
- 작년 소득을 기준으로 매긴 국민연금·건강보험료(연봉이 막 오른 경우)
- 나이에 따른 예외인 만 60세 이상(국민연금 사업장가입 대상이 아니라 국민연금을 내지 않아요, 임의계속가입은 따로)과 65세 이후 새로 고용된 경우(고용보험 실업급여 보험료를 내지 않아요). 이 계산기는 나이와 관계없이 둘 다 빼요
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign r = ex.raise_30_40 -%}
{%- assign s = ex.salary -%}
{%- assign w = s.why_differ -%}

## 무엇이 어떤 기준으로 빠지나요 {#rules}

월급에서는 [4대보험]({{ '/insurance/' | relative_url }}) 네 가지와 세금 두 가지가 빠져요. 회사가 매달 미리 떼고(원천징수) 나머지를 입금해요. 산재보험도 4대보험이지만 회사만 내서 월급에서는 빠지지 않아요.

{% comment %} 시안(docs/design/wallaby-sketchbook/salary.html)의 '큰 요율 메모' 여섯 개. 요율은 모두 자료에서 읽는다. {% endcomment %}
<dl class="rates">
<div><dt><span class="rate">{{ n.pension_employee_ppm | ppm_pct }}</span>국민연금</dt><dd>기준소득월액에 곱해요. 과세 대상에서 1,000원 미만을 버리고 <span class="nw">{{ n.pension_floor | won }}~{{ n.pension_ceiling | won }}</span> 사이로 맞춘 값이에요.<cite>국민연금법 제88조</cite></dd></div>
<div><dt><span class="rate">{{ n.health_employee_ppm | ppm_pct }}</span>건강보험</dt><dd>과세 대상에 곱해요. 전체 <span class="nw">{{ n.health_ppm | ppm_pct }}를</span> 회사와 반씩 내요.<cite>국민건강보험법 시행령 제44조</cite></dd></div>
<div><dt><span class="rate">{{ n.ltc_of_health_pct }}%</span>장기요양보험</dt><dd>월급이 아니라 방금 구한 건강보험료에 곱해요. 이 값은 <span class="nw">{{ n.ltc_ppm | ppm_pct }} ÷ {{ n.health_ppm | ppm_pct }}를</span> 반올림한 것이라, 그대로 곱하면 끝자리가 다를 수 있어요.<cite>노인장기요양보험법</cite></dd></div>
<div><dt><span class="rate">{{ n.employment_employee_ppm | ppm_pct }}</span>고용보험</dt><dd>과세 대상에 곱해요.<cite>고용보험료징수법 시행령 제12조</cite></dd></div>
<div><dt><span class="rate rate-word">표</span>소득세</dt><dd>식으로 계산하지 않고, 간이세액표에서 과세 대상과 가족 수가 만나는 칸을 그대로 읽어요.<cite>소득세법 시행령 별표 2</cite></dd></div>
<div><dt><span class="rate">{{ site.data.rates.income_tax.local_tax_ratio_pct }}%</span>지방소득세</dt><dd>소득세에 곱해요.<cite>지방세법</cite></dd></div>
</dl>

모든 보험료와 세금은 10원 미만을 버려요. 4대보험은 4대사회보험 정보연계센터 모의계산과 같은 순서로 끝수를 버려서, 위의 계산 과정을 손으로 다시 해 보면 같은 금액이 나와요.

과세 대상은 월 급여에서 비과세액을 뺀 금액이에요. 식대는 월 {{ ex.meal_nontaxable | won }}까지, 6세 이하 자녀 보육수당은 2026년부터 자녀 1명당 월 200,000원까지 비과세예요. 자가운전보조금(월 200,000원)은 본인 명의 차량을 직접 운전해 회사 일에 쓰고 출장비를 따로 받지 않을 때만 비과세예요. 어느 것이든 회사가 그 항목으로 지급해야 해요.

## 연봉 실수령액표 <small>{{ ex.label }} 기준</small> {#table}

비과세 식대 {{ ex.meal_nontaxable | won }}, 공제대상 가족 1명(본인), 8~20세 자녀 없음으로 계산했어요.

{% comment %}
  '내 줄' 형광펜: 위 계산기에서 계산한 연봉(월급)과 같은 줄. 빌드 때는 기본값(연봉 40,000,000원) 줄에 칠해 두고,
  계산할 때마다 app.mjs 가 data-annual·data-monthly 와 실수령액(data-net)이 모두 같은 줄을 찾아 옮긴다(가족 수·비과세 등이 표의 가정과 다르면 칠하지 않는다). 표에 없는 금액이면 지우고 안내도 숨긴다.
  넓은 화면은 표 오른쪽 여백의 손글씨 메모, 좁은 화면은 표 위 한 줄로 알린다(둘 다 눈으로 보는 표시라 aria-hidden,
  낭독기에는 그 칸에 숨은 글로 알린다).
  10~12월에는 내년 1월 요율로 미리 계산한 열을 붙인다(s.next_ym). 손글씨 메모는 늘 마지막 칸에 둔다(app.mjs 도 마지막 칸으로 옮긴다).
{% endcomment %}
{%- capture mine_note %}<span class="mine-note"><span class="vh">, 위에서 계산한 연봉</span><span class="margin-note hand-note" aria-hidden="true"><svg class="hand-arrow-l" viewBox="0 0 60 30" focusable="false"><path d="M58 20 C 44 26, 22 24, 6 14 M 14 8 L 5 14 L 13 21"/></svg>위에서 계산한 연봉</span></span>{% endcapture %}
<p class="mine-cue" aria-hidden="true">형광펜 칠한 줄이 위에서 계산한 연봉이에요.</p>

<div class="table-wrap has-mine" role="region" aria-label="연봉별 실수령액 표" tabindex="0">
<table class="num-table sticky-first" id="pay-table">
<thead><tr><th scope="col">연봉</th><th scope="col">월 급여</th><th scope="col">4대보험</th><th scope="col">소득세·지방세</th><th scope="col">월 실수령액{% if ex.provisional or ex.stale %}<small class="nw">(예상)</small>{% endif %}</th>{% if s.next_ym %}<th scope="col">{{ s.next_ym | kym }}부터{% if s.next_provisional.size > 0 %}<small class="nw">(예상)</small>{% endif %}</th>{% endif %}</tr></thead>
<tbody>
{%- for row in s.by_annual %}
{%- assign mine = false %}{% if row.annual == s.basic.annual %}{% assign mine = true %}{% endif %}
<tr data-annual="{{ row.annual }}" data-monthly="{{ row.monthly }}" data-net="{{ row.net }}"{% if mine %} class="is-mine"{% endif %}><th scope="row">{{ row.annual | won }}</th><td>{{ row.monthly | won }}</td><td>{{ row.pension | plus: row.health | plus: row.ltc | plus: row.employment | won }}</td><td>{{ row.incomeTax | plus: row.localTax | won }}</td><td><b>{{ row.net | won }}</b>{% if mine and s.next_ym == nil %}{{ mine_note }}{% endif %}</td>{% if s.next_ym %}<td>{{ row.next_net | won }}{% if mine %}{{ mine_note }}{% endif %}</td>{% endif %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
{%- if ex.provisional or ex.stale %}

‘월 실수령액’ 열은 {{ ex.label }} 값 가운데 아직 정해지지 않았거나 확인하지 못한 것을 지금 값으로 넣어 계산한 예상 금액이에요([계산 기준과 출처]({{ '/rates/' | relative_url }})).
{%- endif %}
{%- if s.next_ym %}

마지막 열은 {{ s.next_ym | kym }}부터 바뀌는 요율로 미리 계산한 월 실수령액이에요. {{ s.next_ym | kym }}이 되면 이 금액이 표의 기본값이 돼요.{% if s.next_provisional.size > 0 %} 아직 정해지지 않은 값이 있어서 열 제목에 ‘예상’이라고 적었어요. 그 값은 지금 값을 그대로 썼어요: {{ s.next_provisional | join: ', ' }}.{% endif %}
{%- endif %}

연봉이 30,000,000원에서 40,000,000원으로 오르면 월 급여는 {{ r.gross | won }} 늘지만 실수령액은 {{ r.net | won }} 늘어요. 차이 {{ r.gap | won }} 가운데 4대보험이 {{ r.ins | won }}, 소득세·지방소득세가 {{ r.tax | won }}이에요. 4대보험은 월급에 거의 비례해서 늘고, 소득세는 월급이 많을수록 더 가파르게 늘어요. 그래서 연봉이 높을수록 오른 금액 가운데 손에 남는 몫이 줄어요.

같은 연봉이라도 요율이 바뀌는 새해에는 이 표의 실수령액이 달라져요. {% if site.data.changes.salary.lines.size > 0 %}연봉별로 매달 얼마나 달라지는지와 {% endif %}값마다 확정됐는지 아직 정해지지 않았는지는 [{{ site.data.changes.title }}]({{ '/changes/' | relative_url }})에 정리해 두었어요.

## 계산기마다 실수령액이 다른 이유 {#why-differ}

같은 연봉을 넣어도 계산기나 표마다 실수령액이 몇만 원에서 몇십만 원까지 달라요. 대개 계산이 틀려서가 아니라 비과세 식대, 퇴직금 포함 여부, 요율의 기준 달, 국민연금 상한, [원천징수 비율](#ratio), [가족 수](#family) 같은 가정이 달라서예요. 가정을 하나씩만 바꿔 다시 계산한 금액은 [계산기마다 실수령액이 다른 이유]({{ '/guide/why-net-pay-differs/' | relative_url }})에 연봉별 표로 정리했어요.

## 실수령액으로 연봉 찾기 {#reverse}

위 계산기에서 ‘넣을 금액’을 **실수령액**으로 바꾸고 받고 싶은 금액을 넣으면, 그 이상을 받는 가장 적은 연봉을 10,000원 단위로 찾아요. 목표 실수령액별로 필요한 연봉과, 연봉이 10,000원 올랐는데 실수령액이 줄어드는 구간이 왜 생기는지는 [월 실수령액 얼마를 받으려면 연봉이 얼마여야 하나요]({{ '/guide/salary-for-net-pay/' | relative_url }})에 있어요.

## 가족 수에 따라 달라지는 건 소득세뿐이에요 {#family}

같은 월급 3,000,000원(비과세 200,000원)이라도 공제대상 가족이 많으면 소득세가 줄어요. 4대보험은 가족 수와 상관없어요.

<div class="table-wrap" role="region" aria-label="가족 수별 소득세 표" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">가족 구성</th><th scope="col">간이세액표 금액</th><th scope="col">자녀 공제</th><th scope="col">소득세</th><th scope="col">월 실수령액</th></tr></thead>
<tbody>
{%- for f in ex.salary.family_300 %}
<tr><th scope="row">{{ f.label }}</th><td>{{ f.tableAmount | won }}</td><td>{{ f.childCredit | times: -1 | signed_won }}</td><td>{{ f.incomeTax | won }}</td><td><b>{{ f.net | won }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>

공제대상 가족은 연말정산 때 기본공제를 받을 사람이에요. 배우자와 부양가족은 1년 소득금액이 1,000,000원 이하(근로소득만 있다면 총급여 5,000,000원 이하, 2026년분 기준)일 때 넣을 수 있고, 부모님은 만 60세 이상, 자녀는 만 20세 이하라는 나이 조건도 있어요. 장애인은 나이 조건이 없어요.

8~20세 자녀가 있으면 간이세액표 금액에서 1명 {{ n.child_one | won }}, 2명 {{ n.child_two | won }}을 빼고, 3명 이상이면 {{ n.child_two | won }}에 2명을 넘는 1명마다 {{ n.child_extra | won }}을 더해서 빼요(3명이면 {{ n.child_two | plus: n.child_extra | won }}). 다만 연말정산의 자녀세액공제는 나이 기준이 2026년 귀속 9세 이상, 2027년 귀속 10세 이상으로 올라갔고, 2017년에 태어난 자녀는 2029년 귀속분까지 빠져요(소득세법 2026.4.21 개정, 부칙 제2조). 그래서 2026~2029년 귀속분은 2016년 이전에 태어난 자녀만 받아요. 매달 떼는 세금은 8세부터 줄어드니, 8세 이상 자녀 가운데 2017년 이후에 태어난 자녀가 있다면 그만큼 연말정산 때 조금 더 낼 수 있어요.

## 원천징수 비율 80%, 100%, 120% {#ratio}

회사에 신청하면 매달 떼는 소득세를 간이세액표 금액의 80%나 120%로 바꿀 수 있어요(소득세법 시행령 제194조). 1년 동안 내야 할 세금이 바뀌는 건 아니에요. 매달 덜 떼면 연말정산 때 덜 돌려받거나 더 내고, 더 떼면 그만큼 더 돌려받아요.

## 실제 월급이 계산기와 다를 때 {#differ}

<div class="table-wrap" role="region" aria-label="계산기와 실제 월급이 다른 경우" tabindex="0">
<table class="num-table case-table">
<thead><tr><th scope="col">이런 경우</th><th scope="col" class="txt">이렇게 달라요</th></tr></thead>
<tbody>
<tr><th scope="row">연봉에 퇴직금이 들어 있는 계약</th><td class="txt">위 계산기에서 ‘퇴직금 포함 연봉’에 표시하면 연봉 ÷ 13을 월급으로 계산해요. 다만 퇴직금을 월급에 나눠 주는 약정은 원칙적으로 퇴직금으로 인정되지 않아서, 그만둘 때 퇴직금을 따로 청구할 수 있어요(대법원 2010.5.20 선고 2007다90760 전원합의체). 다만 실제로 퇴직금을 나눠 주기로 약정하고 퇴직금 명목의 돈을 따로 받았다면 그 돈은 돌려줘야 할 수 있어요. 이때 회사가 그 돈을 퇴직금에서 빼는 것(상계)은 퇴직금의 절반을 넘는 부분에서만 할 수 있어요(같은 판결). 이름만 퇴직금이고 실제로 나눠 주기로 한 약정이 없었다면 돌려주지 않아도 돼요(대법원 2012.12.13 선고 2012다77006).</td></tr>
<tr><th scope="row">연봉이 막 올랐을 때</th><td class="txt">국민연금은 매년 7월에 전년도 소득으로 기준소득월액이 바뀌고, 건강보험은 매년 4월에 전년도 보수로 정산해요. 그 사이에는 보험료가 예전 기준으로 빠질 수 있어요.</td></tr>
<tr><th scope="row">상여금이 나오는 달</th><td class="txt">상여금 달의 소득세는 지급 대상 기간으로 나눠 계산하는 별도 방식이 있어요. 이 계산기는 매달 같은 금액을 받는 경우를 계산해요.</td></tr>
<tr><th scope="row">중소기업 취업자 소득세 감면</th><td class="txt">청년(만 15~34세)은 5년간 90%, 60세 이상·장애인·경력단절 근로자는 3년간 70%(모두 연 2,000,000원 한도)를 감면받아요. 지금 법(조세특례제한법 제30조)은 2026년 12월 31일까지 중소기업에 취업한 사람에게 적용돼요. 기한을 늘리는 개정안은 2026년 12월 1일에 확인했을 때 아직 국회를 통과하지 않았어요. 2027년 이후에 취업했다면 그때 법의 취업 기한을 확인하세요. 감면을 신청했다면 소득세가 이 계산보다 훨씬 적게 빠져요.</td></tr>
<tr><th scope="row">입사·퇴사한 달, 회사별 공제</th><td class="txt">일할 계산, 노조비, 사내 대출 상환 같은 금액은 계산에 들어 있지 않아요.</td></tr>
</tbody>
</table>
</div>

## 자주 묻는 것 {#faq}

### 연봉 40,000,000원이면 한 달에 얼마 받아요?
{{ ex.label }} 요율로 비과세 식대 {{ ex.meal_nontaxable | won }}, 가족 1명이면 월 {{ ex.salary.basic.net | won }}이에요. 4대보험으로 {{ ex.salary.basic.pension | plus: ex.salary.basic.health | plus: ex.salary.basic.ltc | plus: ex.salary.basic.employment | won }}, 세금으로 {{ ex.salary.basic.incomeTax | plus: ex.salary.basic.localTax | won }}이 빠져요.

### 급여명세서와 몇십 원이 달라요
회사가 신고한 보수월액이 실제 월급과 다르거나(수당 변동, 전년도 기준), 비과세 항목이 다를 때 생겨요. [내 숫자로 본 계산 과정](#how)에서 어느 줄이 다른지 명세서와 한 줄씩 맞춰 보면 찾을 수 있어요. 공제 줄마다 어떻게 계산하는지와 몇십 원이 어긋나는 흔한 까닭은 [급여명세서 공제 6줄 해설]({{ '/guide/payslip-deductions/#differ' | relative_url }})에 있어요.

### 비과세 식대를 0원으로 두면 어떻게 돼요?
과세 대상이 200,000원 늘어서 4대보험과 소득세가 함께 늘어요. 회사가 식대를 따로 주지 않는다면 0원으로 넣는 게 맞아요.
