---
permalink: /guide/hourly-from-salary/
title: 연봉을 시급으로 바꾸는 법, 최저임금 미달인지 확인하기
title_year: true
# 10~12월에 다음 해 최저임금이 정해져 있으면 제목을 '(2026·2027년 기준)' 처럼 두 해로 쓴다(_layouts/default.html).
title_next_year: true
h1: 연봉 30,000,000원은 시급으로 얼마인가요?
description: 연봉을 12달과 209시간으로 나눠 시간당 금액을 구하고, 연봉 24,000,000원~36,000,000원이 연도별 최저임금 이상인지 표로 보여 줘요. 퇴직금·명절 상여금·고정 연장수당이 든 연봉은 판정이 어떻게 달라지는지도 계산했어요.
lede: 주 40시간 일한다면 연봉 ÷ 12 ÷ 209시간이 시간당 금액이에요. 다만 퇴직금이나 고정 연장수당처럼 최저임금에 넣지 않는 돈이 연봉에 들어 있으면, 그 돈을 빼고 견줘야 해요.
summary: 연봉별 시간당 금액과 최저임금 판정, 퇴직금·연장수당이 든 연봉
calcs: [minimum, salary]
order: 60
updated: 2026-12-25
sources:
  - { name: "최저임금법 제6조(최저임금의 효력, 최저임금에 넣는 임금의 범위)", url: "https://www.law.go.kr/법령/최저임금법" }
  - { name: "최저임금법 시행령 제5조(월 환산 시간)" }
  - { name: "연도별 최저임금 고시(고용노동부)", url: "https://www.minimumwage.go.kr" }
  - { name: "근로기준법 제56조(연장·야간·휴일근로 가산)" }
  - { name: "대법원 2010.5.20 선고 2007다90760 전원합의체 판결(퇴직금 분할 약정)" }
---
{%- assign g = site.data.examples.guides["hourly-from-salary"] -%}
{%- assign c = g.cur -%}
{%- assign n = g.next -%}
{%- assign e = g.ex -%}
{%- assign s = g.sev -%}
{%- assign b = g.bonus -%}
{%- assign o = g.ot -%}
{%- assign cy = c.used_year -%}
{% comment %}
  숫자는 모두 scripts/calc/guides/hourly-from-salary.mjs — 월급(연봉 ÷ 12, 퇴직금 포함이면 ÷ 13, 원 미만 버림)은 실수령액 계산기와,
  시간당 금액과 이상·미만 판정은 최저임금 계산기와 같은 엔진(netPay · minimumWageMonthly)이 낸 값이다.
  c = 올해, n = 다음 해(최저임금이 자료에 있을 때만 — 없으면 열·문장을 뺀다).
  c.assumed 는 올해 최저임금이 자료에 없어 직전 해(c.used_year) 시급으로 계산했다는 뜻이라 문장은 cy(= c.used_year)로 쓴다.
{% endcomment %}
{%- capture mw_link %}{{ '/minimum-wage/' | relative_url }}#{% endcapture -%}
연봉 {{ e.annual | won }}을 12로 나누면 월 {{ e.monthly | won }}이고, 이것을 다시 {{ c.hours }}시간으로 나누면 시간당 **{{ e.per_hour | won }}**이에요(원 미만 버림). {{ c.hours }}시간은 주 40시간 일하는 사람이 한 달에 임금을 받는 시간으로, 주휴시간이 들어 있어요. {{ cy }}년 최저임금 {{ c.hourly | won }}{% if e.cur.ok %} 이상{% if c.assumed %}이에요{% else %}이라 최저임금 위반이 아니에요{% endif %}{% else %}에 못 미쳐요{% endif %}.{% if n %} {{ n.year }}년 최저임금 {{ n.hourly | won }}{% if e.next.ok %}과 견줘도 이상이에요{% else %}에는 못 미쳐요{% endif %}.{% endif %} 최저임금과 딱 같아지는 연봉은 {{ cy }}년 {{ c.annual12 | won }}{% if n %}, {{ n.year }}년 {{ n.annual12 | won }}{% endif %}이에요. 다만 이 계산은 연봉 전부를 매달 똑같이 나눠 받는 기본급과 고정수당일 때 얘기예요. 퇴직금, 명절 상여금, 고정 연장수당이 연봉에 들어 있으면 그 돈을 빼고 견줘야 해서 결과가 달라질 수 있어요.{% if c.assumed %} {{ c.year }}년 최저임금은 이 사이트 자료에 아직 없어서 {{ cy }}년 시급으로 계산했어요.{% endif %}

## 연봉을 시급으로 바꾸는 식 {#formula}

<p class="formula">시간당 금액 = 연봉 ÷ 12 ÷ {{ c.hours }}시간</p>

12로 나누는 것은 연봉을 열두 달에 똑같이 나눠 받는다고 보기 때문이에요. {{ c.hours }}시간은 1주 40시간에 주휴 8시간을 더한 48시간을 한 달 평균으로 바꾼 시간으로, 최저임금 고시가 월 환산액을 알릴 때 쓰는 시간과 같아요. 법 계산식으로는 {{ c.law_hours }}시간인데 왜 {{ c.hours }}시간을 쓰는지는 [최저임금 계산기의 설명]({{ '/minimum-wage/#why-209' | relative_url }})에 있어요.

시간당 금액을 최저임금과 견주는 것과, 월급을 최저임금 × {{ c.hours }}시간과 견주는 것은 같은 판정이에요. {{ cy }}년 기준으로는 월급이 {{ c.monthly | won }} 이상이면 돼요. 견주는 금액은 세금과 4대보험을 떼기 전 월급이에요. 통장에 들어오는 금액이 이보다 적어도 그것만으로 위반은 아니에요([최저임금 월급의 실수령액]({{ '/guide/minimum-wage-net-pay/' | relative_url }})).

## 연봉 {{ g.rows.first.annual | won }}~{{ g.rows.last.annual | won }}의 시간당 금액 {#table}

<div class="table-wrap" role="region" aria-label="연봉별 시간당 금액과 최저임금 판정" tabindex="0">
<table class="num-table sticky-first wrap-head" id="hfs-table">
<thead>
<tr><th scope="col">연봉<br><small>월급(연봉 ÷ 12)</small></th><th scope="col">시간당 금액<br><small>월급 ÷ {{ c.hours }}시간</small></th><th scope="col">{{ c.year }}년<br><small>{% if c.assumed %}{{ cy }}년 값 {% endif %}{{ c.hourly | won }}</small></th>{% if n %}<th scope="col">{{ n.year }}년<br><small>{{ n.hourly | won }}</small></th>{% endif %}</tr>
</thead>
<tbody>
{%- for r in g.rows %}
{%- assign js = "" | split: "" | push: r.cur -%}
{%- if n %}{% assign js = js | push: r.next %}{% endif %}
<tr><th scope="row">{{ r.annual | won }}<br><small>월 {{ r.monthly | won }}</small></th><td><b>{{ r.per_hour | won }}</b></td>
{%- for j in js %}<td><a href="{{ mw_link }}{{ j.hash | replace: '&', '&amp;' }}">{% if j.ok %}이상{% else %}<b>미만</b>{% endif %}</a>{% unless j.ok %}<br><small>{{ j.shortfall | won }} 부족</small>{% endunless %}</td>{% endfor %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">주 40시간(주 5일 × 8시간) 일하고, 연봉을 모두 매달 똑같이 나눠 받는 경우예요. 월급과 시간당 금액은 원 미만을 버렸고, 부족한 금액은 한 달 기준이에요. 이상·미만을 누르면 그 월급을 넣은 최저임금 계산기가 열려요.</p>

{% if g.flip.size > 0 -%}
연봉 {% for a in g.flip %}{{ a | won }}{% unless forloop.last %}·{% endunless %}{% endfor %}은 {{ c.year }}년에는 최저임금 이상이지만 {{ n.year }}년 1월부터는 미만이에요. 최저임금이 오르면 연봉 계약이 해를 넘겨 이어져도 1월부터는 새 최저임금보다 적게 받을 수 없으니, 연봉이 최저임금 언저리라면 1월 월급을 꼭 확인하세요.
{%- elsif n -%}
표의 연봉은 {{ c.year }}년과 {{ n.year }}년의 판정이 같아요. 최저임금은 1월 1일에 바뀌니, 연봉이 최저임금 언저리라면 1월 월급을 새 최저임금과 다시 견줘 보세요.
{%- else -%}
{% if g.next_maybe_decided %}{{ g.next_year }}년 최저임금은 이미 고시됐을 수 있지만 이 사이트 자료에는 아직 없어요. 자료에 들어오면{% else %}{{ g.next_year }}년 최저임금은 아직 정해지지 않았어요. 해마다 8월 5일까지 결정되고(최저임금법 제8조), 정해지면{% endif %} 이 표에 {{ g.next_year }}년 판정도 함께 적어요.
{%- endif %}

## 최저임금과 같아지는 연봉 {#break-even}

거꾸로 연봉이 얼마 이상이어야 하는지는 주 40시간 최저임금 월급에 12를 곱하면 나와요. 연봉에 퇴직금이 들어 있다면 13을 곱해요.

- **{{ cy }}년**: {{ c.monthly | won }} × 12 = **{{ c.annual12 | won }}**, 퇴직금 포함 연봉이면 × 13 = **{{ c.annual13 | won }}**
{%- if n %}
- **{{ n.year }}년**: {{ n.monthly | won }} × 12 = **{{ n.annual12 | won }}**, 퇴직금 포함 연봉이면 × 13 = **{{ n.annual13 | won }}**
{%- endif %}

이 연봉부터는 월급이 최저임금 월급과 같거나 많고, 1원이라도 적으면 미만이에요.

‘퇴직금 포함’ 연봉이 13개월치 가운데 1개월치를 퇴직할 때 주기로 한 계약이라면, 매달 받는 월급은 연봉 ÷ 13이에요. 퇴직할 때 받는 그 몫은 매달 받는 임금이 아니어서 최저임금과 견주는 금액에 넣지 않아요. 그래서 같은 연봉 {{ s.annual | won }}이라도 퇴직금 포함이면 월 {{ s.monthly | won }}, 시간당 {{ s.per_hour | won }}으로 내려가고, 최저임금을 지키는 연봉도 최저임금 월급 한 달치인 {{ c.annual13 | minus: c.annual12 | won }}만큼 높아요. 이 월급의 실수령액은 [퇴직금 포함 연봉을 넣은 실수령액 계산기]({{ '/salary/' | relative_url }}#{{ s.salary_hash }})에서 볼 수 있어요.

퇴직금 명목의 돈을 매달 월급과 함께 나눠 받는 계약은 다르게 봐야 해요. 이런 약정은 원칙적으로 퇴직금을 준 것으로 인정되지 않아요(대법원 2007다90760 전원합의체). 그 돈을 최저임금에 넣을 수 있는지는 사정에 따라 판단이 갈릴 수 있어 이 글은 계산하지 않았어요. 그만둘 때의 퇴직금 문제는 [퇴직금 계산기]({{ '/severance/' | relative_url }})의 ‘연봉에 퇴직금 포함’ 질문에 정리해 두었어요.

## 연봉이 모두 최저임금에 들어가지는 않아요 {#what-counts}

최저임금을 지켰는지 볼 때는 정해진 근로시간에 대해 매달 받는 돈만 더해요(최저임금법 제6조). 무엇을 넣고 무엇을 빼는지는 [최저임금 계산기의 표]({{ '/minimum-wage/#check' | relative_url }})에 있고, 연봉 계약에 맞춰 보면 이렇게 나뉘어요.

- **최저임금에 넣는 돈**: 기본급, 직책수당처럼 매달 같은 금액으로 받는 수당, 열두 달로 나눠 매달 받는 정기상여금, 매달 현금으로 받는 식대·교통비. 상여금과 현금 복리후생비도 매달 받으면 2024년부터는 금액 전부가 들어가요.
- **연봉에서 빼고 볼 돈**: 연장·야간·휴일근로 수당, 못 쓴 연차를 돈으로 받은 연차수당, 설·추석이나 분기마다처럼 한 달보다 긴 간격으로 받는 상여금, 그만둘 때 받기로 한 퇴직금 몫.

같은 연봉 {{ e.annual | won }}이라도 안에 무엇이 들어 있느냐에 따라 견주는 금액이 이만큼 달라져요.

<div class="table-wrap" role="region" aria-label="연봉 구성에 따른 최저임금 판정" tabindex="0">
<table class="num-table sticky-first wrap-head" id="hfs-cases">
<thead>
<tr><th scope="col">연봉 안에 든 것</th><th scope="col">견주는 월 금액</th><th scope="col">시간당 금액</th><th scope="col">{{ c.year }}년<br><small>{% if c.assumed %}{{ cy }}년 값 {% endif %}{{ c.hourly | won }}</small></th>{% if n %}<th scope="col">{{ n.year }}년<br><small>{{ n.hourly | won }}</small></th>{% endif %}</tr>
</thead>
<tbody>
{%- for k in g.cases %}
{%- assign js = "" | split: "" | push: k.cur -%}
{%- if n %}{% assign js = js | push: k.next %}{% endif %}
<tr><th scope="row">{% case k.key %}{% when "plain" %}기본급·고정수당만<br><small>연봉 ÷ 12</small>{% when "sev" %}퇴직금 포함<br><small>연봉 ÷ 13</small>{% when "bonus" %}명절 상여금<br><small>{{ k.bonus | won }} 빼고 ÷ 12</small>{% when "ot" %}고정 연장수당<br><small>월급에서 {{ k.ot | won }} 빼기</small>{% endcase %}</th><td>{{ k.monthly | won }}</td><td><b>{{ k.per_hour | won }}</b></td>
{%- for j in js %}<td><a href="{{ mw_link }}{{ j.hash | replace: '&', '&amp;' }}">{% if j.ok %}이상{% else %}<b>미만</b>{% endif %}</a>{% unless j.ok %}<br><small>{{ j.shortfall | won }} 부족</small>{% endunless %}</td>{% endfor %}</tr>
{%- endfor %}
</tbody>
</table>
</div>
<p class="table-cap">연봉은 모두 {{ e.annual | won }}이고, 부족한 금액은 한 달 기준이에요. 명절 상여금은 설과 추석에 {{ b.bonus_each | won }}씩 받는 경우예요. 고정 연장수당은 아래 예처럼 월급 {{ o.gross | won }} 가운데 {{ o.ot | won }}이 연장근로 수당인 경우예요.</p>

명절 상여금은 한 해에 {{ b.bonus_times }}번 받는 돈이라 매달 받는 임금이 아니에요. 그래서 연봉에서 빼고 남은 금액을 12로 나눠 월 {{ b.monthly | won }}과 견줘요. 같은 {{ b.bonus | won }}이라도 열두 달로 나눠 매달 받는다면 최저임금에 들어가요.

## 고정 연장수당이 든 연봉(포괄임금) {#fixed-overtime}

연장근로를 몇 시간 할지 미리 정해 두고, 그 수당을 월급에 고정 금액으로 넣어 주는 계약이 있어요. 흔히 포괄임금이라고 불러요. 이런 연봉을 12와 {{ c.hours }}시간으로 그냥 나누면 연장근로의 대가까지 정해진 근로시간의 임금으로 셈하게 돼서, 시간당 금액이 실제보다 높게 나와요.

예를 들어 연봉 {{ o.annual | won }}(월 {{ o.gross | won }})이 기본급 {{ o.base | won }}과 월 {% unless o.ot_hours_exact %}약 {% endunless %}{{ o.ot_hours }}시간분 고정 연장수당 {{ o.ot | won }}으로 짜여 있다고 해 볼게요. 이 예의 연장수당은 통상시급(기본급 ÷ {{ o.std_hours }}시간)에 50%를 더해 연장근로 시간을 곱한 금액이에요(근로기준법 제56조, 상시 5명 이상 사업장). 최저임금과 견주는 것은 기본급 {{ o.base | won }}뿐이라 시간당 {{ o.per_hour | won }}이고, 연봉을 그냥 나눈 {{ e.per_hour | won }}보다 {{ e.per_hour | minus: o.per_hour | won }} 적어요.
{%- if n %}
{%- if o.cur.ok and o.next.ok %} {{ cy }}년 최저임금 {{ c.hourly | won }}과 {{ n.year }}년 최저임금 {{ n.hourly | won }} 모두 이상이지만, 수당이 더 많았다면 미만이 될 수 있어요.
{%- elsif o.cur.ok %} {{ cy }}년 최저임금 {{ c.hourly | won }} 이상이지만, {{ n.year }}년 최저임금 {{ n.hourly | won }}에는 못 미쳐 [한 달에 {{ o.next.shortfall | won }}이 모자라요]({{ mw_link }}{{ o.next.hash }}). 연봉을 그냥 나누면 넉넉해 보이는 연봉 {{ e.annual | won }}도 최저임금 위반이 될 수 있다는 뜻이에요.
{%- else %} {{ cy }}년 최저임금 {{ c.hourly | won }}에도 못 미쳐 [한 달에 {{ o.cur.shortfall | won }}이 모자라요]({{ mw_link }}{{ o.cur.hash }}){% unless o.next.ok %}. {{ n.year }}년에는 {{ o.next.shortfall | won }}이 모자라요{% endunless %}. 연봉을 그냥 나누면 넉넉해 보이는 연봉 {{ e.annual | won }}도 최저임금 위반이 될 수 있다는 뜻이에요.
{%- endif %}
{%- else %}
{%- if o.cur.ok %} {{ cy }}년 최저임금 {{ c.hourly | won }} 이상이지만, 수당이 더 많았다면 미만이 될 수 있어요.
{%- else %} {{ cy }}년 최저임금 {{ c.hourly | won }}에 못 미쳐 [한 달에 {{ o.cur.shortfall | won }}이 모자라요]({{ mw_link }}{{ o.cur.hash }}). 연봉을 그냥 나누면 넉넉해 보이는 연봉 {{ e.annual | won }}도 최저임금 위반이 될 수 있다는 뜻이에요.
{%- endif %}
{%- endif %}

계약서나 급여명세서에 연장수당의 금액이나 시간이 따로 적혀 있지 않으면 얼마를 빼야 할지 이 계산만으로는 알 수 없어요. 그럴 때는 근로계약서와 급여명세서를 가지고 고용노동부 고객상담센터(국번 없이 1350)에 물어보세요.

## 내 연봉을 직접 확인하는 순서 {#how-to}

1. 급여명세서에서 매달 받는 항목 가운데 위의 ‘최저임금에 넣는 돈’만 더해요. 연봉계약서만 있다면 연봉에서 퇴직금 몫, 명절·분기 상여금, 고정 연장수당을 빼고 12로 나눠요.
2. 1주 소정근로시간을 확인해요. 주 5일 × 8시간이면 월 환산 시간이 {{ c.hours }}시간이에요. 일하기로 한 시간이 더 짧으면 월 환산 시간이 달라지고, 같은 40시간을 주 6일에 나눠 일해도 달라질 수 있어요([월 환산 시간]({{ '/minimum-wage/#why-209' | relative_url }})).
3. [최저임금 계산기]({{ mw_link }}{{ e.cur.hash }})에 1주 시간과 1에서 더한 월 금액을 넣으면 이상·미만과 모자라는 금액이 나와요. 링크는 연봉 {{ e.annual | won }}의 월급을 넣어 둔 것이에요.

최저임금보다 적게 정한 계약이어도 최저임금만큼은 받아야 해요(최저임금법 제6조). 다만 1년 이상 근로계약을 맺고 수습을 시작한 지 3개월이 안 됐다면 최저임금의 90%까지 줄여 줄 수 있고(단순 노무 업무는 제외), 최저임금이 적용되지 않는 경우도 있어요([최저임금의 예외]({{ '/minimum-wage/#exceptions' | relative_url }})). 이 글의 판정은 그런 예외가 없는 경우예요. 계산해 보니 모자란다면 급여명세서와 근로계약서를 챙겨 회사에 먼저 묻고, 그래도 풀리지 않으면 고용노동부에 상담하세요.
