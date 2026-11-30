---
layout: page
permalink: /changes/
# 제목과 h1 은 날짜에 따라 바뀐다(_plugins/from_data.rb ← _data/changes.json ← scripts/calc/changes.mjs).
#   7~12월: '2027년 1월부터 바뀌는 월급·4대보험'   1~6월: '2027년 1월에 바뀐 월급·4대보험'
# 아래 title 은 자료가 없을 때를 위한 자리다.
title: 새해에 바뀌는 월급·4대보험
from_data: { title: changes.title, h1: changes.h1 }
kicker: 월급이 바뀌는 때
description: 국민연금, 건강보험, 장기요양, 고용보험 요율과 최저임금, 실업급여 하한이 새해에 어떻게 바뀌는지 확정, 추진 중, 발표 전으로 나눠 근거와 함께 적고, 연봉별 실수령액 차이를 계산해 보여줘요.
lede: 무엇이 확정됐고 무엇이 아직 추진 중이거나 발표 전인지 근거와 함께 나눠 적고, 연봉별로 매달 달라지는 돈은 Walapp 계산기와 같은 엔진으로 계산했어요.
changelog:
  - { date: "2026-11-30", text: "페이지 공개: 새해에 바뀌는 값을 확정, 추진 중, 발표 전으로 나누고 연봉별 실수령액 차이, 최저임금 월급, 실업급여 하한, 월급이 달라지는 달을 계산해 넣음" }
  - { date: "2027-01-01", text: "새해 첫날 적용된 값을 '이미 적용된 것'으로 옮기고, 제목을 바뀐 것을 말하는 쪽으로 바꿈", planned: true }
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

<p class="meta-line">{{ C.as_of | kdate }}에 다시 만든 내용이에요. 요율 자료는 {{ R.checked_on | kdate }}에 마지막으로 확인했고, 이 페이지는 매일 아침 같은 자료로 다시 만들어요.</p>

{% if applied -%}
{{ U.after_day | kdate }}에 월급과 4대보험의 여러 값이 바뀌었어요. 그해 안에 더 바뀌는 것과 아직 정해지지 않은 것까지 상태별로 나눴어요.
{%- else -%}
{{ U.after_day | kdate }}부터 바뀌는 값과, 그해 안에 바뀌는 것을 상태별로 나눴어요.
{%- endif %} 지금은 {% for g in C.groups %}{% case g.status %}{% when st.applied %}이미 적용된 것{% when st.decided %}확정된 것{% when st.pending %}추진 중인 것{% when st.unknown %}아직 발표 전인 것{% endcase %} {{ g.items.size }}가지{% if forloop.last %}예요.{% else %}, {% endif %}{% endfor %} 정해지는 것이 생기면 이 표도 저절로 자리를 옮겨요.

## 무엇이 정해졌나요 <small>{{ C.as_of | kdate }} 기준</small> {#board}

{% for g in C.groups -%}
<h3 id="g-{{ forloop.index }}">{% case g.status %}{% when st.applied %}이미 적용된 것{% when st.decided %}확정된 것{% when st.pending %}추진 중인 것{% when st.unknown %}아직 발표 전인 것{% endcase %} <small>{{ g.items.size }}가지</small></h3>
<p class="grp-lead">{% case g.status %}{% when st.applied %}날짜가 지나 지금 적용되고 있는 것이에요.{% when st.decided %}법이나 고시, 위원회 의결로 값과 날짜가 정해진 것이에요. 계산기는 적용일부터 이 값으로 계산해요.{% when st.pending %}정부안이나 개정안이 나왔지만 법령이 아직 바뀌지 않은 것이에요.{% when st.unknown %}해마다 새로 정하는 값인데 아직 발표되지 않은 것이에요.{% endcase %}</p>
<ul class="change-list">
{%- for i in g.items %}
{% include change-item.html i=i %}
{%- endfor %}
</ul>
{% endfor %}

{%- if C.next %}
<h3 id="g-next">{{ C.next.year }}년에 이미 정해진 것 <small>{{ C.next.items.size }}가지</small></h3>
<p class="grp-lead">다음 해 값 가운데 벌써 정해진 것이에요. 나머지는 정해지는 대로 이 페이지가 다음 해 표로 넘어가요.</p>
<ul class="change-list">
{%- for i in C.next.items %}
{% include change-item.html i=i %}
{%- endfor %}
</ul>
{%- endif %}

## 연봉별로 매달 달라지는 돈 <small>비과세 {{ S.meal_nontaxable | manwon }}, 가족 {{ S.family }}명</small> {#by-salary}

{% if base.diff.net != 0 -%}
<p class="hand-note chg-hand">연봉 {{ base.annual | manwon }}이면 {{ after_label }}부터 매달 {{ base.diff.net | abs | comma }}원 {% if base.diff.net < 0 %}덜{% else %}더{% endif %} 받아요</p>

{% endif -%}
같은 연봉을 {{ before_label }} 요율과 {{ after_label }} 요율로 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})와 같은 엔진에 넣어 비교했어요.{% if S.undecided.size > 0 %} 아직 정해지지 않은 {{ S.undecided | join: ", " }}은 지금 값으로 넣었어요.{% endif %}{% if S.lines.size > 0 %} 차이가 마이너스면 그만큼 덜 받는다는 뜻이고, 휴대폰에서는 표를 옆으로 밀면 두 달의 실수령액이 나와요.{% else %} 지금 정해진 값으로는 같은 연봉의 실수령액이 달라지지 않아요. 정해지는 값이 생기면 이 자리에 연봉별 차이를 계산해 넣어요.{% endif %}

{%- if S.lines.size > 0 %}
{%- comment %} 휴대폰에서 먼저 보여야 할 것은 '차이' 라서 연봉 바로 다음 칸에 둔다. 두 달의 실수령액은 뒤로. {% endcomment %}

<div class="table-wrap" role="region" aria-label="연봉별 월 실수령액 차이" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">연봉</th><th scope="col">매달 차이</th>{% for l in S.lines %}<th scope="col">그중 {% case l %}{% when "pension" %}국민연금{% when "health" %}건강보험{% when "ltc" %}장기요양{% when "employment" %}고용보험{% when "tax" %}소득세{% endcase %}</th>{% endfor %}{% if S.scenario %}<th scope="col">정부안이면 추가로</th>{% endif %}<th scope="col">{{ before_label }} 실수령액</th><th scope="col">{{ after_label }}부터</th></tr></thead>
<tbody>
{%- for r in S.rows %}
<tr><th scope="row">{{ r.annual | manwon }}</th><td><b>{{ r.diff.net | signed }}</b></td>{% for l in S.lines %}<td>{{ r.diff[l] | signed }}</td>{% endfor %}{% if S.scenario %}<td>{{ r.scenario_extra | signed }}</td>{% endif %}<td>{{ r.before.net | comma }}</td><td>{{ r.after.net | comma }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">금액은 원. 공제대상 가족 {{ S.family }}명, 8~20세 자녀 없음, {{ R.employer_stability_ppm.under150.label }} 회사로 계산했어요.</p>

연봉 {{ base.annual | manwon }}이면 월 급여 {{ base.monthly | comma }}원에서 비과세 {{ S.meal_nontaxable | manwon }}을 뺀 {{ base.taxable | comma }}원에 보험료율을 곱해요. {% for l in S.lines %}{% assign d = base.diff[l] | abs %}{% case l %}{% when "pension" %}국민연금이{% when "health" %}건강보험료가{% when "ltc" %}장기요양보험료가{% when "employment" %}고용보험료가{% when "tax" %}소득세가{% endcase %} {{ d | comma }}원{% unless forloop.last %}, {% endunless %}{% endfor %} {% if base.diff.net < 0 %}더 빠져요{% else %}달라져요{% endif %}.{% unless S.lines contains "tax" %} 소득세는 그대로예요. 매달 떼는 소득세는 간이세액표에서 월급과 가족 수로 정해서, 표가 바뀌지 않으면 같은 월급의 소득세도 같아요.{% endunless %}

{%- assign capped = S.rows | where: "pension_capped", true | first %}
{%- if capped and S.lines contains "pension" %} 연봉 {{ capped.annual | manwon }} 이상은 국민연금이 기준소득월액 상한({{ capped.pension_ceiling | manwon }})에 걸려서, 연봉이 더 많아도 국민연금 차이가 같은 비율로 커지지 않아요.{% endif %}
{%- endif %}

{%- if S.scenario %}
{%- assign sc = S.scenario.items | first %}

마지막 칸은 추진 중인 정부안대로 고용보험료율(근로자 몫)이 {{ sc.from | ppm_pct }}에서 {{ sc.proposed | ppm_pct }}가 되면 위 차이에 더해 매달 더 줄어드는 돈이에요. 연봉 {{ base.annual | manwon }}이면 {{ base.scenario_extra | abs | comma }}원이에요. 아직 확정이 아니라서 Walapp 계산기는 이 값을 쓰지 않아요.
{%- endif %}

{% include ad.html slot="in_article" %}

## 최저임금으로 일하면 <small>{{ M.before_year }}년과 {{ M.after_year }}년</small> {#minimum}

{% if M.after_decided -%}
최저임금 시급이 {{ M.before_hourly | comma }}원에서 {{ M.after_hourly | comma }}원으로 {{ M.after_hourly | minus: M.before_hourly | comma }}원 {% if applied %}올랐어요{% else %}올라요{% endif %}. 주휴시간을 넣은 한 달 시간에 시급을 곱한 최소 월급은 이렇게 달라져요. 업종이나 지역에 관계없이 같아요.

<div class="table-wrap" role="region" aria-label="주 근로시간별 최소 월급" tabindex="0">
<table class="num-table sticky-first">
<thead><tr><th scope="col">1주 소정근로시간</th><th scope="col">한 달 시간</th><th scope="col">{{ M.before_year }}년</th><th scope="col">{{ M.after_year }}년</th><th scope="col">차이</th></tr></thead>
<tbody>
{%- for r in M.rows %}
<tr><th scope="row">{{ r.weeklyHours }}시간</th><td>{{ r.hours }}시간</td><td>{{ r.before | comma }}</td><td><b>{{ r.after | comma }}</b></td><td>{{ r.diff | signed }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">최소 월급(원). 한 달 시간은 (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 반올림한 값이에요. 내 시간으로는 <a href="{{ '/minimum-wage/' | relative_url }}">최저임금 월급 계산기</a>와 <a href="{{ '/weekly-holiday-pay/' | relative_url }}">주휴수당 계산기</a>에서 볼 수 있어요.</p>
{%- else -%}
{{ M.after_year }}년 최저임금은 아직 이 사이트 자료에 없어요. {% if M.deadline_passed %}고시 기한({{ M.deadline | kdate }})이 지났으니, 고시된 값을 확인하는 대로 넣을게요.{% else %}고용노동부가 {{ M.deadline | kdate }}까지 정해 고시해요.{% endif %} 정해지면 이 자리에 주 근로시간별 최소 월급을 {{ M.before_year }}년과 나란히 계산해 넣어요. 지금 값으로는 [최저임금 월급 계산기]({{ '/minimum-wage/' | relative_url }})에서 볼 수 있어요.
{%- endif %}

## 그만두는 날이 해를 넘기면 <small>실업급여 하루 금액</small> {#unemployment}

{%- assign low = U.cases | where: "key", "low" | first %}
{%- assign high = U.cases | where: "key", "high" | first %}

실업급여(구직급여)의 하한은 그만둔 날의 최저임금으로 정해요. 그래서 {{ U.before_day | kdate }}에 그만둔 사람과 {{ U.after_day | kdate }}에 그만둔 사람은 받는 돈이 다를 수 있어요.
{%- if U.min_wage_decided %} 나이 {{ low.age }}세, 고용보험 가입 {{ low.insuredYears }}년, 하루 {{ low.after.hours }}시간 일한 사람으로 계산했어요.

<div class="table-wrap" role="region" aria-label="그만둔 날에 따른 구직급여" tabindex="0">
<table class="num-table sticky-first wrap-head">
<thead><tr><th scope="col">그만둔 날</th><th scope="col">하루 하한</th><th scope="col">하루 상한</th><th scope="col">월 {{ low.monthlyWage | manwon }}이던 사람</th><th scope="col">{{ low.after.days }}일 합계</th><th scope="col">월 {{ high.monthlyWage | manwon }}이던 사람</th></tr></thead>
<tbody>
<tr><th scope="row">{{ U.before_day | dotdate }}</th><td>{{ low.before.floor | comma }}</td><td>{{ low.before.cap | comma }}</td><td>{{ low.before.daily | comma }}</td><td>{{ low.before.total | comma }}</td><td>{{ high.before.daily | comma }}</td></tr>
<tr><th scope="row">{{ U.after_day | dotdate }}</th><td>{{ low.after.floor | comma }}</td><td>{{ low.after.cap | comma }}</td><td><b>{{ low.after.daily | comma }}</b></td><td><b>{{ low.after.total | comma }}</b></td><td><b>{{ high.after.daily | comma }}</b></td></tr>
<tr><th scope="row">차이</th><td>{{ low.after.floor | minus: low.before.floor | signed }}</td><td>{{ low.after.cap | minus: low.before.cap | signed }}</td><td>{{ low.diff_daily | signed }}</td><td>{{ low.diff_total | signed }}</td><td>{{ high.diff_daily | signed }}</td></tr>
</tbody>
</table>
</div>
<p class="table-cap">하루 금액(원). 월급은 그만두기 전 3개월 동안 같았다고 보고 계산했어요.{% if low.after.provisional %} 아직 발표 전인 상한은 지금 값으로 넣었어요.{% endif %}</p>

{% if low.after.rule == "floor" or low.after.rule == "floor-over-cap" %}월 {{ low.monthlyWage | manwon }}이던 사람은 평균임금의 {{ R.unemployment_benefit_ratio_pct }}%가 하한보다 적어 하한을 받아요. {% endif %}{% if low.diff_total > 0 %}하루만 늦게 그만둬도 {{ low.after.days }}일 동안 {{ low.diff_total | comma }}원을 더 받아요.{% endif %}
{%- if high.after.rule == "floor-over-cap" %} {{ U.after_day | kdate }}부터는 하한이 상한보다 높아져서, 법에 따라 하한을 줘요. 그래서 월 {{ high.monthlyWage | manwon }}이던 사람도 {{ high.after.daily | comma }}원을 받아요.{% if ucap.status == st.pending %} 상한을 바꾸는 개편안이 추진 중이라, 정해지면 이 금액은 달라질 수 있어요.{% elsif ucap.status == st.unknown %} 새 상한이 발표되면 이 금액은 달라질 수 있어요.{% endif %}{% endif %}
{%- else %} {{ M.after_year }}년 최저임금이 정해지면 두 날짜의 하한을 여기에 나란히 계산해 넣어요. 지금 하한은 하루 {{ low.before.hours }}시간 일한 사람 기준으로 {{ low.before.floor | comma }}원이에요.
{%- endif %} 내 경우는 [실업급여 계산기]({{ '/unemployment/' | relative_url }})에 그만둘 날을 넣어 보면 돼요.{% assign lj = site.pages | where: "url", "/leaving-a-job/" | first %}{% if lj %} 그만둘 때 받는 돈 전체는 [{{ lj.h1 | default: lj.title }}]({{ lj.url | relative_url }})에 모았어요.{% endif %}

## 월급이 달라지는 달 {#calendar}

같은 회사에서 같은 월급을 받아도 실수령액이 바뀌는 달이 있어요. 해마다 돌아오는 때를 달 순서로 적었어요.

<dl class="rates cal">
{%- for e in C.calendar %}
<div id="m-{{ e.key }}"><dt><span class="rate rate-word">{% if e.key == "tax_table" %}개정 때{% else %}{{ e.month }}월{% if e.day %} {{ e.day }}일{% endif %}{% endif %}</span>
{%- case e.key -%}
{%- when "new_year" %}{% assign ny = e.next | slice: 0, 4 | plus: 0 %}보험료율과 최저임금</dt><dd>국민연금, 건강보험, 장기요양보험, 고용보험 요율과 최저임금, 구직급여 상한이 이날 바뀌어요. 다음은 {{ e.next | kdate }}{% if ny == C.year %}이고, 위의 표가 그 내용이에요{% else %}이에요{% endif %}.
{%- when "year_end_tax" %}연말정산</dt><dd>매달 뗀 소득세는 간이세액표로 어림한 값이라, 한 해 동안의 세금을 다시 계산해 {{ e.month }}월분 급여에서 더 떼거나 돌려줘요. 공제받을 것이 많았던 해는 이달 실수령액이 늘고, 적었던 해는 줄어요. 사람마다 달라서 금액은 계산하지 않아요.
{%- when "tax_table" %}간이세액표</dt><dd>매달 떼는 소득세의 표가 바뀌면 그달 원천징수분부터 같은 월급의 소득세가 달라져요. 해마다 있는 일은 아니고, 지금 쓰는 표는 {{ e.last.from | kym }}분부터 적용된 것이에요.
{%- when "health_settle" %}건강보험료 정산</dt><dd>회사가 지난해 실제로 준 보수 총액을 신고하면, 그동안 낸 건강보험료와의 차이를 {{ e.month }}월분 보험료에서 더 걷거나 돌려줘요. 지난해 월급이 올랐다면 이달 건강보험료가 평소보다 많이 빠질 수 있어요. 사람마다 달라서 금액은 계산하지 않아요.
{%- when "pension_band" %}국민연금 상한과 하한</dt><dd>국민연금을 매기는 월 소득의 하한과 상한이 이날 바뀌고, 각자의 기준소득월액도 지난해 소득으로 다시 정해져요. 지금은 하한 {{ e.current.floor | manwon }}, 상한 {{ e.current.ceiling | manwon }}이에요({{ e.current.from | kym }}부터).{% if e.previous and e.high_delta %} 그때 상한이 {{ e.previous.ceiling | manwon }}에서 올라서, 월 소득이 상한을 넘는 사람은 국민연금이 매달 {{ e.high_delta | comma }}원 늘었어요.{% endif %}{% if e.upcoming %} {{ e.upcoming.from | kym }}부터는 하한 {{ e.upcoming.floor | manwon }}, 상한 {{ e.upcoming.ceiling | manwon }}이에요.{% else %} {{ e.next | kdate }}부터 쓸 값은 아직 고시되지 않았어요.{% endif %}
{%- when "min_wage_notice" %}다음 해 최저임금</dt><dd>고용노동부가 다음 해 최저임금을 이날까지 정해 고시하고, 다음 해 첫날부터 적용해요.{% if e.last %} {{ e.last.year }}년 시급 {{ e.last.hourly | comma }}원은 {{ e.last.on | kdate }}에 정해졌어요({{ e.last.by }}).{% endif %}{% if e.target_deadline_passed %} {{ e.target_year }}년 최저임금은 고시 기한({{ e.target_deadline | kdate }})이 지났지만 아직 이 사이트 자료에 없어요. 확인하는 대로 넣을게요.{% else %} {{ e.target_year }}년 최저임금은 {{ e.target_deadline | kdate }}까지 정해져요.{% endif %}
{%- endcase %}<cite>{% if e.key == "tax_table" %}{{ e.last.basis }}{% else %}{{ e.basis }}{% endif %}</cite></dd></div>
{%- endfor %}
</dl>

{% include ad.html slot="in_article" %}

## 자주 묻는 것 {#faq}

{% if base.diff.net < 0 -%}
### {{ after_label }} 월급이 왜 {% if applied %}줄었나요{% else %}줄어드나요{% endif %}?
{%- else -%}
### {{ after_label }} 월급은 달라지나요?
{%- endif %}

{% if base.diff.net < 0 %}보험료율이 올라서예요.{% else %}보험료율이 그대로거나 내려서, 같은 월급이면 실수령액이 줄지 않아요.{% endif %} 연봉 {{ base.annual | manwon }}(비과세 {{ S.meal_nontaxable | manwon }}, 가족 {{ S.family }}명)이면 매달 {{ base.diff.net | abs | comma }}원이 {% if base.diff.net < 0 %}줄고{% else %}달라지고{% endif %}, 그 차이는 위 [연봉별 표](#by-salary)처럼 {% for l in S.lines %}{% case l %}{% when "pension" %}국민연금{% when "health" %}건강보험{% when "ltc" %}장기요양보험{% when "employment" %}고용보험{% when "tax" %}소득세{% endcase %}{% unless forloop.last %}과 {% endunless %}{% endfor %}에서 나와요. 새해에는 연봉 인상이나 수당 변경이 함께 있는 경우가 많으니, 급여명세서의 항목을 한 줄씩 [연봉 실수령액 계산기]({{ '/salary/' | relative_url }})의 계산 과정과 비교해 보세요.

### 고용보험료 인상은 확정됐나요?

{% case emp.status -%}
{%- when st.pending -%}
아직이에요. {% if emp.proposed_on %}{{ emp.proposed_on | kdate }}에 나온 {{ emp.proposed_by }}은 {{ emp.proposed_what }}이에요. {% endif %}시행령이 바뀌어야 적용되고, 그 전까지 Walapp 계산기는 근로자 몫 {{ emp.from | ppm_pct }}로 계산해요.{% if S.scenario %} 정부안대로 되면 연봉 {{ base.annual | manwon }}인 사람은 매달 {{ base.scenario_extra | abs | comma }}원이 더 빠져요.{% endif %}
{%- when st.unknown -%}
{{ C.year }}년 고용보험료율은 아직 발표된 것이 없어요. Walapp 계산기는 지금 요율(근로자 몫 {{ emp.from | ppm_pct }})로 계산해요.
{%- else -%}
네. {% if emp.decided_on %}{{ emp.decided_on | kdate }}에 정해졌고({{ emp.decided_by }}), {% endif %}근로자 몫이 {% if emp.same %}{{ emp.to | ppm_pct }} 그대로예요{% else %}{{ emp.from | ppm_pct }}에서 {{ emp.to | ppm_pct }}가 돼요{% endif %}. 계산기도 {{ emp.effective | kdate }}부터 이 값으로 계산해요.
{%- endcase %}

### 건강보험료 상한은 얼마인가요?

{%- assign hc = C.health_cap.now %}

{{ hc.ym | kym }} 기준으로 건강보험료를 매기는 월 보수(보수월액)의 상한은 {{ hc.base_ceiling | comma }}원이에요. 월급이 이보다 많아도 이 금액에 요율을 곱한 만큼만 내서, 근로자 몫 건강보험료는 월 {{ hc.employee | comma }}원을 넘지 않아요(장기요양보험료는 따로). 하한은 {{ hc.base_floor | comma }}원이에요.{% if hband.status == st.unknown %} {{ C.year }}년 상한과 하한은 아직 발표 전이라 계산기는 지금 값으로 계산해요.{% endif %}{% if hcap and hcap.status == st.pending %} 상한 자체를 올리는 안도 [추진 중](#c-health_premium_cap)이에요.{% endif %} 끝수를 버리는 방식 때문에 고시 금액과 조금 다를 수 있는데, 그 까닭은 [계산 기준과 출처]({{ '/rates/' | relative_url }})에 적었어요.

<section class="sec quiet" id="log" aria-labelledby="h-log">
<h2 class="sec-h" id="h-log">변경 이력</h2>
<ol class="log" reversed>
{%- assign logs = page.changelog | sort: "date" | reverse %}
{%- for l in logs %}
{%- assign later = false %}{% if l.planned and l.date > C.as_of %}{% assign later = true %}{% endif %}
<li{% if later %} class="plan"{% endif %}><time datetime="{{ l.date }}">{{ l.date | dotdate }}</time><span>{% if later %}<b class="plan-tag">예정</b> {% endif %}{{ l.text }}</span></li>
{%- endfor %}
</ol>
<p class="byline-inline">상태와 날짜는 <a href="{{ '/rates/' | relative_url }}">계산 기준과 출처</a>의 요율 자료에서 나오고, 금액은 모두 계산기와 같은 엔진으로 계산해요. 틀린 곳이나 새로 발표된 것을 보셨다면 <a href="{{ '/about/#contact' | relative_url }}">알려 주세요</a>.</p>
</section>

<section class="sec rel-inline" aria-labelledby="h-rel">
<h2 class="sec-h" id="h-rel">같이 보는 계산기</h2>
<ul class="related">
{%- for c in site.data.calculators %}{% if c.key == "salary" or c.key == "insurance" or c.key == "minimum" or c.key == "unemployment" %}
<li><a href="{{ c.url | relative_url }}"><strong>{{ c.long }}</strong> <span>{{ c.desc }}</span></a></li>
{%- endif %}{% endfor %}
</ul>
</section>
