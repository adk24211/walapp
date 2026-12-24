---
layout: page
permalink: /guide/
updated: 2026-12-24
title: 계산 해설 — 월급·퇴직금·실업급여를 숫자로 풀어 쓴 글
h1: 계산 해설
description: 계산기만으로는 알기 어려운 것을 숫자로 풀어 쓴 글이에요. 계산기마다 실수령액이 다른 이유, 최저임금 월급의 실수령액, 퇴직금을 통상임금으로 계산하는 경우처럼 자주 묻는 질문을 법령 근거와 함께 정리했어요.
lede: 계산기만으로는 알기 어려운 질문을 하나씩 골라, 계산기와 같은 엔진으로 낸 숫자와 법령 근거로 풀어 썼어요.
---
{%- comment -%}
  해설 글 목록 — guide/*.md(layout: article)를 order 순서로. 글마다 제목(질문)·한 줄·관련 계산기.
{%- endcomment -%}
{%- assign guides = site.pages | where: "layout", "article" | sort: "order" %}
<ul class="read-list guide-index">
  {%- for g in guides %}
  <li><a href="{{ g.url | relative_url }}">{{ g.h1 }}</a><span>{{ g.summary }}</span>
    <small class="read-calcs">{% for k in g.calcs %}{% for c in site.data.calculators %}{% if c.key == k %}{{ c.long }}{% endif %}{% endfor %}{% unless forloop.last %} · {% endunless %}{% endfor %}</small></li>
  {%- endfor %}
</ul>

글의 숫자는 모두 이 사이트의 계산기와 같은 엔진이 {{ site.data.examples.label }} 요율로 계산한 값이에요. 요율이나 최저임금이 바뀌는 달(대개 1월, 국민연금 상·하한은 7월)에는 글의 숫자도 새 값으로 바뀌어요. 계산 방법과 근거는 [계산 기준과 출처]({{ '/rates/' | relative_url }})에, 공식 계산기와 대조한 결과는 [검산 기록]({{ '/verification/' | relative_url }})에 있어요.
