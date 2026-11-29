---
layout: calculator
calc: unemployment
permalink: /unemployment/
title: 실업급여 계산기 · 구직급여
title_year: true
h1: 실업급여 계산기
description: 퇴사일, 나이, 고용보험 가입 기간, 퇴사 전 3개월 임금을 넣으면 하루 구직급여와 받을 수 있는 날수, 총액을 계산해요. 하한액·상한액 중 어느 쪽이 적용됐는지도 알려줘요.
lede: 하루에 얼마를, 며칠 동안 받는지 계산해요. 대부분은 상한이나 하한에 걸리는데, 어느 쪽인지 알려줘요.
basis: [unemployment, minimum_wage]
related: [severance, annual-leave, insurance]
changelog:
  - { date: "2026-11-29", text: "계산기 공개 — 2026년 상한 68,100원·하한 66,048원(8시간), 고용보험법 별표1 소정급여일수" }
  - { date: "2027-01-01", text: "2027년 상한액은 발표되면 반영해요. 그 전에는 하한액(최저임금 10,700원 기준)으로 계산해요", planned: true }
basis_text: 고용보험법 제45~50조, 별표 1
notes:
- k: 퇴사일
  v: 마지막으로 일한 날이에요. 상한액과 하한액은 퇴사한 해의 기준을 따라요.
- k: 나이·장애
  v: 퇴사일에 만 50세 이상이거나 장애인이면 받는 날수가 늘어요.
- k: 고용보험 가입 기간
  v: 고용보험에 가입한 기간을 모두 더해요. 이전 회사도 들어가지만, 전에 실업급여를 받았다면 그 이전 기간은 빼요.
- k: 월 임금
  v: 퇴사 전 3개월 동안 받은 세전 임금의 평균이에요.
limits:
- 받을 자격(비자발적 퇴사 등)의 판단
- 반복 수급 감액, 부분 실업
- 조기재취업수당
- 자영업자 실업급여
---
{%- assign ex = site.data.examples -%}
{%- assign n = ex.now -%}
{%- assign u = ex.unemployment -%}

## 받을 수 있는 조건

<ol class="steps">
<li><b>퇴사 전 18개월 동안 고용보험 피보험 단위기간이 180일 이상</b> — 근무일처럼 보수 지급의 기초가 된 날을 세요. 유급 주휴일은 들어가고 무급 휴무일은 빠져서, 주 5일 근무라면 7개월 남짓이 걸려요.</li>
<li><b>본인 뜻이 아닌 퇴사</b> — 권고사직, 계약 만료, 폐업, 정리해고 등이에요. 스스로 그만뒀더라도 임금을 2개월 이상 못 받았거나, 이사·회사 이전으로 출퇴근이 왕복 3시간 이상 걸리게 된 경우처럼 법이 정한 사유가 있으면 받을 수 있어요.</li>
<li><b>일할 의사와 능력이 있고, 재취업 활동을 하는 것</b> — 받는 동안 1~4주마다 구직 활동을 인정받아야 해요.</li>
</ol>

받을 수 있는 기간은 퇴사 다음 날부터 12개월이에요. 늦게 신청하면 남은 날수를 다 못 받을 수 있으니 퇴사하면 바로 신청하는 게 좋아요.

## 하루에 얼마를 받나요

<p class="formula">구직급여일액 = 1일 평균임금 × 60%</p>

1일 평균임금은 퇴사일 이전 3개월 동안 받은 세전 임금 총액을 그 기간의 날수(89~92일)로 나눈 금액이에요. 여기에 위아래 한계가 있어요.

- **상한** — 하루 {{ n.unemployment_cap | comma }}원{% if n.unemployment_cap_provisional %}(올해 상한은 아직 발표 전이라 작년 금액){% endif %}. 1일 평균임금이 약 {{ n.unemployment_cap | times: 10 | divided_by: 6 | comma }}원을 넘으면 모두 상한을 받아요.
- **하한** — 퇴사일 당시 최저임금 × 80% × 하루 소정근로시간. {{ ex.year }}년 하루 8시간이면 {{ n.min_wage | comma }}원 × 80% × 8 = {{ n.unemployment_floor_8h | comma }}원이에요. 하루 4시간 일했다면 그 절반이에요.

상한과 하한의 차이가 하루 {{ n.unemployment_cap | minus: n.unemployment_floor_8h | comma }}원밖에 안 돼서, 하루 8시간 일한 사람은 월급과 상관없이 대부분 이 두 금액 사이에서 받아요.

{% include ad.html slot="in_article" %}

## 며칠 동안 받나요

퇴사일 당시 나이와 고용보험 가입 기간으로 정해져요(고용보험법 별표 1). 장애인은 50세 이상과 같은 날수를 받아요.

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col">고용보험 가입 기간</th><th scope="col">50세 미만</th><th scope="col">50세 이상·장애인</th></tr></thead>
<tbody>
{%- for label in u.days.insured_years %}
<tr><th scope="row">{{ label }}</th><td>{{ u.days.under50[forloop.index0] }}일</td><td>{{ u.days.over50_or_disabled[forloop.index0] }}일</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

## 예시 <small>{{ ex.label }}에 퇴사한 경우</small>

<div class="table-wrap">
<table class="num-table">
<thead><tr><th scope="col"></th><th scope="col">월 임금</th><th scope="col">1일 평균임금</th><th scope="col">60%</th><th scope="col">하루 구직급여</th><th scope="col">날수</th><th scope="col">총액</th></tr></thead>
<tbody>
<tr><th scope="row">35세 · 가입 4년</th><td>3,000,000</td><td>{{ u.low.avgDaily | comma }}</td><td>{{ u.low.raw | comma }}</td><td>{{ u.low.daily | comma }} <small>하한</small></td><td>{{ u.low.days }}일</td><td><b>{{ u.low.total | comma }}</b></td></tr>
<tr><th scope="row">52세 · 가입 12년</th><td>6,000,000</td><td>{{ u.high.avgDaily | comma }}</td><td>{{ u.high.raw | comma }}</td><td>{{ u.high.daily | comma }} <small>상한</small></td><td>{{ u.high.days }}일</td><td><b>{{ u.high.total | comma }}</b></td></tr>
<tr><th scope="row">28세 · 가입 2년 · 하루 4시간</th><td>1,100,000</td><td>{{ u.part.avgDaily | comma }}</td><td>{{ u.part.raw | comma }}</td><td>{{ u.part.daily | comma }} <small>하한</small></td><td>{{ u.part.days }}일</td><td><b>{{ u.part.total | comma }}</b></td></tr>
</tbody>
</table>
</div>

월 300만 원을 받던 사람은 60%가 {{ u.low.raw | comma }}원이라 하한 {{ u.low.daily | comma }}원을 받고, 월 600만 원을 받던 사람은 상한 {{ u.high.daily | comma }}원을 받아요. 월급이 두 배 차이 나도 하루 구직급여 차이는 {{ u.high.daily | minus: u.low.daily | comma }}원이에요.

## 신청 순서

<ol class="steps">
<li>회사가 고용보험 상실 신고와 이직확인서를 내요. 퇴사 후 회사에 확인해 두세요.</li>
<li>고용24에서 구직 등록을 하고, 수급자격 신청자 온라인 교육을 들어요.</li>
<li>거주지 관할 고용센터에 수급자격을 신청해요. 처음 7일은 대기 기간이라 지급되지 않아요.</li>
<li>정해진 날마다 실업 인정을 받으면 그 기간의 구직급여가 들어와요.</li>
</ol>

## 자주 묻는 것

### 받는 동안 아르바이트를 해도 되나요?
일한 사실을 실업 인정 때 신고하면 일한 날과 소득에 따라 그만큼 빼고 받아요. 신고하지 않으면 부정수급이 되어 받은 돈을 돌려주고 추가로 징수당할 수 있어요.

### 계약 기간이 끝나서 나왔는데 회사가 재계약을 제안했어요
회사가 같거나 더 나은 조건으로 재계약을 제안했는데 거절하고 나오면 자발적 퇴사로 보아 받지 못할 수 있어요.

### 퇴직금을 받아도 실업급여를 받을 수 있나요?
네. 퇴직금과 구직급여는 서로 관계없어요.
