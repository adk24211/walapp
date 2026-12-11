---
layout: page
permalink: /changes/
# 제목과 h1 은 날짜에 따라 바뀐다(_plugins/from_data.rb ← _data/changes.json ← scripts/calc/changes.mjs).
#   7~12월: '2027년 1월부터 바뀌는 월급·4대보험'   1~6월: '2027년 1월에 바뀐 월급·4대보험'
# 아래 title 은 자료가 없을 때를 위한 자리다.
title: 새해에 바뀌는 월급·4대보험
# 변경 이력: 아래 changelog 뒤에 자료가 만든 줄(1월 1일·7월 1일에 넘어간 날, 공개 뒤에 값이 정해진 날)이 붙는다.
# 다음에 넘어가는 날은 '예정' 으로 나온다. 그래서 넘어가는 날마다 손으로 줄을 적지 않는다.
from_data: { title: changes.title, h1: changes.h1, changelog: "+changes.log" }
# 변경 이력은 본문 끝에 직접 그린다(출처 안내 문단을 붙이려고). 그래서 page 레이아웃의 공통 변경 이력은 끈다.
inline_changelog: true
# 상태표(#board)와 연봉별 차이(#by-salary)가 이 페이지의 주 내용이라 펼쳐 두고, 나머지는 항목마다 접는 칸(_layouts/page.html)
fold: true
fold_keep: [board, by-salary]
description: 국민연금, 건강보험, 장기요양, 고용보험 요율과 최저임금, 실업급여 하한이 새해에 어떻게 바뀌는지 확정, 추진 중, 발표 전으로 나눠 근거와 함께 적고, 연봉별 실수령액 차이를 계산해 보여줘요.
lede: 무엇이 확정됐고 무엇이 아직 추진 중이거나 발표 전인지 근거와 함께 나눠 적고, 연봉별로 매달 달라지는 돈은 Walapp 계산기와 같은 엔진으로 계산했어요.
changelog:
  - { date: "2026-11-30", text: "페이지 공개: 새해에 바뀌는 값을 확정, 추진 중, 발표 전으로 나누고 연봉별 실수령액 차이, 최저임금 월급, 실업급여 하한, 월급이 달라지는 달을 계산해 넣음" }
  - { date: "2026-12-01", text: "건강보험료 상한 답을 고시의 보험료 상·하한(20,160원~9,183,480원) 중심으로 고침(근로자 몫 상한 4,591,730원 → 4,591,740원, 보수월액은 거꾸로 계산한 참고값). 최저임금 표의 한 달 시간을 반올림하지 않은 값으로 고침(주 20시간 104시간 → 104.29시간)" }
  - { date: "2026-12-01", text: "정한 날과 근거를 바로잡음: 국민연금 2026~2028년 요율은 국민연금법 부칙 제4조, 2025년 4월 2일 공포(전에는 국회 의결일 3월 20일로 적음), 2027년 최저임금은 2026년 8월 5일 고용노동부 결정·고시(전에는 7월 14일 최저임금위원회 의결로 적음). 2027년 건강보험료 하한은 최저임금 연동 개편안이 나와 ‘추진 중’으로 옮기고, 2027년 장기요양보험료율에 ‘시행령 공포 전’을 달고, 구직급여 주 6일 지급 개편안(추진 중)을 더함" }
---
{%- assign C = site.data.changes -%}
{%- assign st = C.status -%}
{%- assign R = site.data.rates -%}
{%- assign S = C.salary -%}
{%- assign M = C.minimum -%}
{%- assign U = C.unemployment -%}
{%- assign before_label = S.before_ym | kym -%}
{%- assign after_label = S.after_ym | kym -%}
{%- assign base = S.rows | where: "is_default", true | first -%}
{%- assign applied = false -%}{%- if C.mode == "applied" -%}{%- assign applied = true -%}{%- endif -%}
{%- assign emp = C.items | where: "key", "employment_rate" | first -%}
{%- assign hband = C.items | where: "key", "health_band" | first -%}
{%- assign ucap = C.items | where: "key", "ui_cap" | first -%}
{%- assign hcap = C.items | where: "key", "health_premium_cap" | first -%}
{%- assign notice = C.calendar | where: "key", "min_wage_notice" | first -%}

{%- comment %} 날짜는 '마지막으로 확인한 날' 만 쓴다. 빌드한 날을 적으면 내용이 그대로여도 매일 새로 고친 것처럼 보인다. {% endcomment %}
<p class="meta-line">요율 자료는 {{ R.checked_on | kdate }}에 마지막으로 확인했어요. 이 페이지는 매일 아침 같은 자료로 다시 만들어요.</p>

{% if applied -%}
{{ U.after_day | kdate }}에 월급과 4대보험의 여러 값이 바뀌었어요. 그해 안에 더 바뀌는 것과 아직 정해지지 않은 것까지 상태별로 나눴어요.
{%- else -%}
{{ U.after_day | kdate }}부터 바뀌는 값과, 그해 안에 바뀌는 것을 상태별로 나눴어요.
{%- endif %} 지금은 {% for g in C.groups %}{% case g.status %}{% when st.applied %}이미 적용된 것{% when st.decided %}확정된 것{% when st.pending %}추진 중인 것{% when st.unknown %}아직 발표 전인 것{% endcase %} {{ g.items.size }}가지{% if forloop.last %}예요.{% else %}, {% endif %}{% endfor %} 정해지는 것이 생기면 이 표도 저절로 자리를 옮겨요.

## 무엇이 정해졌나요 <small>{{ R.checked_on | kdate }} 확인</small> {#board}

{% for g in C.groups -%}
{%- assign rate_rows = g.items | where_exp: "x", "x.kind != 'milestone'" -%}
<h3 id="g-{{ forloop.index }}">{% case g.status %}{% when st.applied %}이미 적용된 것{% when st.decided %}확정된 것{% when st.pending %}추진 중인 것{% when st.unknown %}아직 발표 전인 것{% endcase %} <small>{{ g.items.size }}가지</small></h3>
<p class="grp-lead">{% case g.status %}{% when st.applied %}날짜가 지나 지금 적용되고 있는 것이에요.{% when st.decided %}법이나 고시, 위원회 의결로 값이나 날짜가 정해진 것이에요.{% if rate_rows.size > 0 %} 요율과 금액은 계산기도 적용일부터 이 값으로 계산해요.{% endif %}{% when st.pending %}정부안이나 개정안이 나왔지만 아직 다 정해지지 않은 것이에요.{% when st.unknown %}새 값이 아직 발표되지 않은 것이에요.{% endcase %}</p>
<ul class="change-list">
{%- for i in g.items %}
{% include change-item.html i=i %}
{%- endfor %}
</ul>
{% endfor %}

{%- if C.next %}
{%- assign flip = C.log | where: "planned", true | first %}
<h3 id="g-next">{{ C.next.year }}년에 이미 정해진 것 <small>{{ C.next.items.size }}가지</small></h3>
<p class="grp-lead">다음 해 값 가운데 벌써 정해진 것이에요.{% if flip %} {{ flip.date | kdate }}에 이 페이지가 {{ C.next.year }}년 표로 넘어가면, 나머지 값도 상태별로 나눠 보여 줘요.{% endif %}</p>
<ul class="change-list">
{%- for i in C.next.items %}
{% include change-item.html i=i idp="next-" %}
{%- endfor %}
</ul>
{%- endif %}

## 연봉별로 매달 달라지는 돈 <small>비과세 {{ S.meal_nontaxable | won }}, 가족 {{ S.family }}명</small> {#by-salary}

{% if base.diff.net != 0 -%}
<p class="hand-note chg-hand">연봉 {{ base.annual | won }}이면 {{ after_label }}부터 매달 {{ base.diff.net | abs | won }} {% if base.diff.net < 0 %}덜{% else %}더{% endif %} 받아요</p>

{% endif -%}
같은 연봉을 {{ before_label }} 요율과 {{ after_label }} 요율로 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})와 같은 엔진에 넣어 비교했어요.{% if S.undecided.size > 0 %} 아직 정해지지 않은 {{ S.undecided | join: ", " }}은 지금 값으로 넣었어요.{% endif %}{% if S.lines.size > 0 %} 차이가 마이너스면 그만큼 덜 받는다는 뜻이고, 휴대폰에서는 표를 옆으로 밀면 두 달의 실수령액이 나와요.{% else %} 지금 정해진 값으로는 같은 연봉의 실수령액이 달라지지 않아요. 정해지는 값이 생기면 이 자리에 연봉별 차이를 계산해 넣어요.{% endif %}

{%- if S.lines.size > 0 %}
{%- comment %} 휴대폰에서 먼저 보여야 할 것은 '차이' 라서 연봉 바로 다음 칸에 둔다. 두 달의 실수령액은 뒤로. {% endcomment %}

<div class="table-wrap" role="region" aria-label="연봉별 월 실수령액 차이" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">연봉</th><th scope="col">매달 차이</th>{% for l in S.lines %}<th scope="col">그중 {% case l %}{% when "pension" %}국민연금{% when "health" %}건강보험{% when "ltc" %}장기요양{% when "employment" %}고용보험{% when "tax" %}소득세{% endcase %}</th>{% endfor %}{% if S.scenario %}<th scope="col">정부안이면 추가로</th>{% endif %}<th scope="col">{{ before_label }} 실수령액</th><th scope="col">{{ after_label }}부터</th></tr></thead>
<tbody>
{%- for r in S.rows %}
<tr><th scope="row">{{ r.annual | won }}</th><td><b>{{ r.diff.net | signed_won }}</b></td>{% for l in S.lines %}<td>{{ r.diff[l] | signed_won }}</td>{% endfor %}{% if S.scenario %}<td>{{ r.scenario_extra | signed_won }}</td>{% endif %}<td>{{ r.before.net | won }}</td><td>{{ r.after.net | won }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">공제대상 가족 {{ S.family }}명, 8~20세 자녀 없음, {{ R.employer_stability_ppm.under150.label }} 회사로 계산했어요.</p>

연봉 {{ base.annual | won }}이면 월 급여 {{ base.monthly | won }}에서 비과세 {{ S.meal_nontaxable | won }}을 뺀 {{ base.taxable | won }}에 보험료율을 곱해요. {% for l in S.lines %}{% assign d = base.diff[l] | abs %}{% case l %}{% when "pension" %}국민연금이{% when "health" %}건강보험료가{% when "ltc" %}장기요양보험료가{% when "employment" %}고용보험료가{% when "tax" %}소득세가{% endcase %} {{ d | won }}{% unless forloop.last %}, {% endunless %}{% endfor %} {% if base.diff.net < 0 %}더 빠져요{% else %}달라져요{% endif %}.{% unless S.lines contains "tax" %} 소득세는 그대로예요. 매달 떼는 소득세는 간이세액표에서 월급과 가족 수로 정해서, 표가 바뀌지 않으면 같은 월급의 소득세도 같아요.{% endunless %}

{%- assign capped = S.rows | where: "pension_capped", true | first %}
{%- if capped and S.lines contains "pension" %} 연봉 {{ capped.annual | won }} 이상은 국민연금이 기준소득월액 상한({{ capped.pension_ceiling | won }})에 걸려서, 연봉이 더 많아도 국민연금 차이가 같은 비율로 커지지 않아요.{% endif %}
{%- endif %}

{%- if S.scenario %}
{%- assign sc = S.scenario.items | first %}

'정부안이면 추가로' 칸은 추진 중인 정부안대로 고용보험료율(근로자 몫)이 {{ sc.from | ppm_pct }}에서 {{ sc.proposed | ppm_pct }}가 되면 위 차이에 더해 매달 더 줄어드는 돈이에요. 아직 확정이 아니라서 Walapp 계산기는 이 값을 쓰지 않아요.
{%- endif %}

{% include ad.html slot="in_article" %}

## 최저임금으로 일하면 <small>{{ M.before_year }}년과 {{ M.after_year }}년</small> {#minimum}

{% if M.after_decided -%}
최저임금 시급이 {{ M.before_hourly | won }}에서 {{ M.after_hourly | won }}으로 {{ M.after_hourly | minus: M.before_hourly | won }} {% if applied %}올랐어요{% else %}올라요{% endif %}. 주휴시간을 넣은 한 달 시간에 오른 금액을 곱한 만큼 최소 월급이 늘어요. 업종이나 지역에 관계없이 같아요.

<div class="table-wrap" role="region" aria-label="주 근로시간별로 늘어나는 최소 월급" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">1주 근로시간</th><th scope="col">한 달 시간</th><th scope="col">매달 늘어나는 돈</th></tr></thead>
<tbody>
{%- for r in M.rows %}
<tr><th scope="row">{{ r.weeklyHours }}시간</th><td>{{ r.hours }}시간</td><td><b>{{ r.diff | signed_won }}</b></td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">최소 월급이 한 달에 늘어나는 돈이에요. 1주 근로시간은 계약서에 정한 소정근로시간이고, 한 달 시간은 (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12예요. 주 40시간은 최저임금 고시의 209시간을 쓰고(계산식으로는 208.57시간), 다른 시간은 끝수를 자르지 않고 계산해 소수 둘째 자리까지 적었어요. 해마다의 최소 월급은 <a href="{{ '/minimum-wage/' | relative_url }}">최저임금 월급 계산기</a>의 표에, 내 시간으로 계산한 주휴수당은 <a href="{{ '/weekly-holiday-pay/' | relative_url }}">주휴수당 계산기</a>에 있어요.</p>
{%- else -%}
{{ M.after_year }}년 최저임금은 아직 이 사이트 자료에 없어요. {% if M.deadline_passed %}고시 기한({{ M.deadline | kdate }})이 지났으니, 고시된 값을 확인하는 대로 넣을게요.{% else %}고용노동부가 {{ M.deadline | kdate }}까지 정해 고시해요.{% endif %} 정해지면 이 자리에 주 근로시간별 최소 월급을 {{ M.before_year }}년과 나란히 계산해 넣어요. 지금 값으로는 [최저임금 월급 계산기]({{ '/minimum-wage/' | relative_url }})에서 볼 수 있어요.
{%- endif %}

## 그만두는 날이 해를 넘기면 <small>실업급여 하루 금액</small> {#unemployment}

{%- assign low = U.cases | where: "key", "low" | first %}
{%- assign high = U.cases | where: "key", "high" | first %}

실업급여(구직급여)의 하한은 이직일(회사와의 고용관계가 끝나는 날)의 최저임금으로 정해요. 그래서 {{ U.before_day | kdate }}에 그만둔 사람과 {{ U.after_day | kdate }}에 그만둔 사람은 받는 돈이 다를 수 있어요. 연차를 다 쓰고 그만두면 마지막 출근일이 아니라 연차 마지막 날이 이직일이에요.
{%- if U.min_wage_decided %} 나이 {{ low.age }}세, 고용보험 가입 {{ low.insuredYears }}년, 하루 {{ low.after.hours }}시간 일한 사람으로 계산했어요.

{% comment %} 휴대폰에서 먼저 보여야 할 것은 사람별 금액이라 그만둔 날 바로 다음에 둔다. 하한·상한은 뒤로. {% endcomment %}
<div class="table-wrap" role="region" aria-label="그만둔 날에 따른 구직급여" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">그만둔 날</th><th scope="col">월 {{ low.monthlyWage | won }}</th><th scope="col">{{ low.after.days }}일 합계</th><th scope="col">월 {{ high.monthlyWage | won }}</th><th scope="col">하루 하한</th><th scope="col">하루 상한</th></tr></thead>
<tbody>
<tr><th scope="row">{{ U.before_day | dotdate }}</th><td>{{ low.before.daily | won }}</td><td>{{ low.before.total | won }}</td><td>{{ high.before.daily | won }}</td><td>{{ low.before.floor | won }}</td><td>{{ low.before.cap | won }}</td></tr>
<tr><th scope="row">{{ U.after_day | dotdate }}</th><td><b>{{ low.after.daily | won }}</b></td><td><b>{{ low.after.total | won }}</b></td><td><b>{{ high.after.daily | won }}</b></td><td>{{ low.after.floor | won }}</td><td>{{ low.after.cap | won }}</td></tr>
<tr><th scope="row">차이</th><td>{{ low.diff_daily | signed_won }}</td><td>{{ low.diff_total | signed_won }}</td><td>{{ high.diff_daily | signed_won }}</td><td>{{ low.after.floor | minus: low.before.floor | signed_won }}</td><td>{{ low.after.cap | minus: low.before.cap | signed_won }}</td></tr>
</tbody>
</table>
</div>
<p class="table-cap">'월 {{ low.monthlyWage | won }}'과 '월 {{ high.monthlyWage | won }}'은 그만두기 전 3개월 동안 그 월급을 모두 매달 고정으로 받던(월 통상임금 = 월급) 사람의 하루 금액이고, '{{ low.after.days }}일 합계'는 월 {{ low.monthlyWage | won }}이던 사람이 {{ low.after.days }}일 동안 받는 돈이에요.{% if low.after.provisional %} 아직 정해지지 않은 상한은 지금 값으로 넣었어요.{% endif %}</p>

{% comment %} 이유는 그날의 규칙(rule)대로 말한다 — 월 3,000,000원 고정급은 1일 통상임금이 평균임금보다 커서(고용보험법 제45조 제2항) 기초일액이 되고, 그 60%가 상한을 넘는다 {% endcomment -%}
{% if low.before.base_from == "ordinary" %}월 {{ low.monthlyWage | won }}을 고정급으로 받던 사람은 1일 통상임금({{ low.before.base | won }})이 1일 평균임금보다 커서 통상임금으로 계산해요. {% endif -%}
{% if low.before.rule == "cap" %}{{ U.before_day | kdate }}에 그만두면 그 {{ R.unemployment_benefit_ratio_pct }}%({{ low.before.raw | won }})가 상한을 넘어 상한 {{ low.before.daily | won }}을 받아요. {% elsif low.before.rule == "floor" %}{{ U.before_day | kdate }}에 그만두면 기초일액의 {{ R.unemployment_benefit_ratio_pct }}%가 하한보다 적어 하한을 받아요. {% endif -%}
{% if low.diff_total > 0 %}하루만 늦게 그만둬도 {{ low.after.days }}일 동안 {{ low.diff_total | won }}을 더 받아요.{% endif %}
{%- if high.after.rule == "floor-over-cap" %} {{ U.after_day | kdate }}부터는 하한이 상한보다 높아져서, 법에 따라 하한을 줘요. 그래서 월 {{ high.monthlyWage | won }}이던 사람도 {{ high.after.daily | won }}을 받아요.{% if ucap.status == st.pending %} 상한을 바꾸는 개편안이 추진 중이라, 정해지면 이 금액은 달라질 수 있어요.{% elsif ucap.status == st.unknown %} 새 상한이 발표되면 이 금액은 달라질 수 있어요.{% endif %}{% endif %}
{%- else %} {{ M.after_year }}년 최저임금이 정해지면 두 날짜의 하한을 여기에 나란히 계산해 넣어요. 지금 하한은 하루 {{ low.before.hours }}시간 일한 사람 기준으로 {{ low.before.floor | won }}이에요.
{%- endif %} 내 경우는 [실업급여 계산기]({{ '/unemployment/' | relative_url }})에 그만둘 날을 넣어 보면 돼요.{% assign lj = site.pages | where: "url", "/leaving-a-job/" | first %}{% if lj %} 그만둘 때 받는 돈 전체는 [{{ lj.h1 | default: lj.title }}]({{ lj.url | relative_url }})에 모았어요.{% endif %}

## 월급이 달라지는 달 {#calendar}

같은 회사에서 같은 월급을 받아도 실수령액이 바뀌는 달이 있어요. 해마다 돌아오는 때를 달 순서로 적었어요.

<dl class="rates cal">
{%- for e in C.calendar %}
<div id="m-{{ e.key }}"><dt><span class="rate rate-word">{% if e.key == "tax_table" %}개정 때{% else %}{{ e.month }}월{% if e.day %} {{ e.day }}일{% endif %}{% endif %}</span>
{%- case e.key -%}
{%- when "new_year" %}{% assign ny = e.next | slice: 0, 4 | plus: 0 %}보험료율과 최저임금</dt><dd>국민연금, 건강보험, 장기요양보험, 고용보험 요율과 최저임금, 구직급여 상한이 바뀌는 날이에요(해마다 모두 바뀌지는 않아요). 다음은 {{ e.next | kdate }}{% if ny == C.year %}이고, 위의 표가 그 내용이에요{% else %}이에요{% endif %}.
{%- when "year_end_tax" %}연말정산</dt><dd>매달 뗀 소득세는 간이세액표로 어림한 값이라, 한 해 동안의 세금을 다시 계산해 {{ e.month }}월분 급여에서 더 떼거나 돌려줘요. 공제받을 것이 많았던 해는 이달 실수령액이 늘고, 적었던 해는 줄어요. 사람마다 달라서 금액은 계산하지 않아요.
{%- when "tax_table" %}간이세액표</dt><dd>매달 떼는 소득세의 표가 바뀌면 그달 원천징수분부터 같은 월급의 소득세가 달라져요. 해마다 있는 일은 아니고, 지금 쓰는 표는 {{ e.last.from | kym }}분부터 적용된 것이에요.
{%- when "health_settle" %}건강보험료 정산</dt><dd>회사가 지난해 실제로 준 보수 총액을 신고하면, 그동안 낸 건강보험료와의 차이를 {{ e.month }}월분 보험료에서 더 걷거나 돌려줘요. 지난해 월급이 올랐다면 이달 건강보험료가 평소보다 많이 빠질 수 있어요. 사람마다 달라서 금액은 계산하지 않아요.
{%- when "pension_band" %}국민연금 상한과 하한</dt><dd>국민연금을 매기는 월 소득의 하한과 상한이 이날 바뀌고, 각자의 기준소득월액도 지난해 소득으로 다시 정해져요. 지금은 하한 {{ e.current.floor | won }}, 상한 {{ e.current.ceiling | won }}이에요({{ e.current.from | kym }}부터).{% if e.previous and e.high_delta %} 그때 상한이 {{ e.previous.ceiling | won }}에서 올라서, 월 소득이 상한을 넘는 사람은 국민연금이 매달 {{ e.high_delta | won }} 늘었어요.{% endif %}{% if e.upcoming %} {{ e.upcoming.from | kym }}부터는 하한 {{ e.upcoming.floor | won }}, 상한 {{ e.upcoming.ceiling | won }}이에요.{% else %} {{ e.next | kdate }}부터 쓸 값은 아직 고시되지 않았어요.{% endif %}
{%- when "min_wage_notice" %}다음 해 최저임금</dt><dd>고용노동부가 다음 해 최저임금을 이날까지 정해 고시하고, 다음 해 첫날부터 적용해요.{% if e.last %} {{ e.last.year }}년 시급 {{ e.last.hourly | won }}은 {{ e.last.on | kdate }}에 정해졌어요({{ e.last.by }}).{% endif %}{% if e.target_deadline_passed %} {{ e.target_year }}년 최저임금은 고시 기한({{ e.target_deadline | kdate }})이 지났지만 아직 이 사이트 자료에 없어요. 확인하는 대로 넣을게요.{% else %} {{ e.target_year }}년 최저임금은 {{ e.target_deadline | kdate }}까지 정해져요.{% endif %}
{%- endcase %}<cite>{% if e.key == "tax_table" %}{{ e.last.basis }}{% else %}{{ e.basis }}{% endif %}</cite></dd></div>
{%- endfor %}
</dl>

## 자주 묻는 것 {#faq}

{%- assign pb_ev = C.calendar | where: "key", "pension_band" | first %}
{%- assign hs_ev = C.calendar | where: "key", "health_settle" | first %}

### {{ after_label }} 월급명세서가 이 페이지의 계산과 다르면 왜 그런가요?

{% if S.lines.size > 0 %}위 [연봉별 표](#by-salary)는 같은 월급에 요율만 바꿔 넣은 값이에요. {% endif %}새해에 연봉이 함께 오르면 소득세는 그달 월급으로 바로 다시 떼지만, 국민연금은 해마다 {{ pb_ev.month }}월에 지난해 소득으로 기준소득월액을 다시 정해서 오른 월급이 그때 반영되기도 해요. 건강보험료도 회사가 보수 변경을 따로 신고하지 않으면, 오른 월급만큼의 차이를 이듬해 {{ hs_ev.month }}월 정산에서 한꺼번에 걷어요. 상여금을 받는 달에는 그 돈에도 소득세를 떼요. 이런 달은 위 [월급이 달라지는 달](#calendar)에 모았고, 내 명세서는 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})의 계산 과정과 한 줄씩 비교해 보면 어느 항목에서 달라졌는지 보여요.

### 고용보험료 인상은 확정됐나요?

{% case emp.status -%}
{%- when st.pending -%}
아직이에요. {% if emp.proposed_on %}{{ emp.proposed_on | kdate }}에 나온 {{ emp.proposed_by }}은 {{ emp.proposed_what }}이에요. {% endif %}시행령이 바뀌어야 적용되고, 그 전까지 Walapp 계산기는 근로자 몫 {{ emp.from | ppm_pct }}로 계산해요.{% if S.scenario %} 정부안대로 근로자 몫이 {{ emp.proposed | ppm_pct }}가 되면 연봉별로 매달 더 빠지는 돈은 위 [연봉별 표](#by-salary)의 '정부안이면 추가로' 칸에 있어요.{% endif %}
{%- when st.unknown -%}
{{ C.year }}년 고용보험료율은 아직 발표된 것이 없어요. Walapp 계산기는 지금 요율(근로자 몫 {{ emp.from | ppm_pct }})로 계산해요.
{%- else -%}
네. {% if emp.decided_on %}{{ emp.decided_on | kdate }}에 정해졌고({{ emp.decided_by }}), {% endif %}근로자 몫이 {% if emp.same %}{{ emp.to | ppm_pct }} 그대로예요{% else %}{{ emp.from | ppm_pct }}에서 {{ emp.to | ppm_pct }}가 돼요{% endif %}. 계산기도 {{ emp.effective | kdate }}부터 이 값으로 계산해요.
{%- endcase %}

### 건강보험료 상한은 얼마인가요?

{%- assign hc = C.health_cap.now %}
{%- assign hc_year = hc.from | slice: 0, 4 %}
{%- assign hc_mock = site.data.verification.insurance.intentional | first %}

{% if hc.provisional -%}
{{ hc_year }}년 상한과 하한은 아직 고시 전이에요. 그래서 Walapp은 마지막으로 고시된 {{ hc.announced_from | kym }}부터의 값으로 계산해요. 직장가입자 건강보험료(근로자·회사 합계)는 한 달에 하한 {{ hc.premium_floor | won }}, 상한 {{ hc.premium_ceiling | won }}이고, 회사와 반씩 내서 지금 계산으로는 근로자 몫이 월 {{ hc.employee_floor | won }}~{{ hc.employee | won }}이에요(장기요양보험료는 따로). 새 값이 고시되면 바로 바꿔요.
{%- else -%}
{{ hc.from | kym }}부터 직장가입자 건강보험료(근로자·회사 합계)는 고시로 하한 {{ hc.premium_floor | won }}, 상한 {{ hc.premium_ceiling | won }}이 정해져 있어요. 회사와 반씩 내서 근로자 몫은 월 {{ hc.employee_floor | won }}~{{ hc.employee | won }}이에요(장기요양보험료는 따로).{% if hband.status == st.unknown or hband.status == st.pending %} {{ C.year }}년 상한과 하한은 아직 고시 전이라, 고시될 때까지는 {{ C.year }}년에도 이 값으로 계산해요.{% elsif hband.status == st.decided %} {{ hband.effective | kdate }}부터는 보험료 상한이 {{ hband.to.ceiling | won }}, 하한이 {{ hband.to.floor | won }}이 돼요.{% endif %}
{%- endif %} 월 보수로 따지면 {{ hc.pay_floor | won }} 이하이거나 {{ hc.pay_ceiling | won }} 이상일 때 여기에 걸려요. 이 보수월액은 고시에 적힌 금액이 아니라, 보험료 상·하한을 요율로 나눠 거꾸로 계산한 값이에요.{% if hband and hband.status == st.pending and hband.proposed_what %} {{ hband.proposed_what }}도 [추진 중](#c-health_band)이에요.{% endif %}{% if hcap and hcap.status == st.pending %} 상한 자체를 올리는 안도 [추진 중](#c-health_premium_cap)이에요.{% endif %}{% if hc_mock and hc_mock.walapp == hc.employee %} 4대사회보험 정보연계센터 모의계산은 상한 구간의 근로자 몫을 {{ hc_mock.official | won }}으로 내는데, Walapp은 고시 금액을 따라요. 까닭은 [검산 기록]({{ '/verification/#insurance' | relative_url }})에 적었어요.{% endif %}

<section class="sec quiet" id="log" aria-labelledby="h-log">
<details class="fold">
<summary><h2 class="sec-h" id="h-log">변경 이력</h2></summary>
<div class="fold-body">
<ol class="log" reversed>
{%- assign logs = page.changelog | sort: "date" | reverse %}
{%- for l in logs %}
{%- assign later = false %}{% if l.planned and l.date > C.as_of %}{% assign later = true %}{% endif %}
<li{% if later %} class="plan"{% endif %}><time datetime="{{ l.date }}">{{ l.date | dotdate }}</time><span>{% if later %}<b class="plan-tag">예정</b> {% endif %}{{ l.text }}</span></li>
{%- endfor %}
</ol>
</div>
</details>
<p class="byline-inline">상태와 날짜는 <a href="{{ '/rates/' | relative_url }}">계산 기준과 출처</a>의 요율 자료에서 나오고, 금액은 모두 계산기와 같은 엔진으로 계산해요. 틀린 곳이나 새로 발표된 것을 보셨다면 <a href="{{ '/about/#contact' | relative_url }}">알려 주세요</a>.</p>
</section>

<section class="sec rel-inline" aria-labelledby="h-rel">
<h2 class="sec-h" id="h-rel">같이 보는 계산기</h2>
<ul class="related">
{%- for c in site.data.calculators %}{% if c.key == "salary" or c.key == "insurance" or c.key == "minimum" or c.key == "unemployment" %}
<li><a href="{{ c.url | relative_url }}">{{ c.long }}</a></li>
{%- endif %}{% endfor %}
</ul>
</section>
