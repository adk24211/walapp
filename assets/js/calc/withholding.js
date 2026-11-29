---
# 근로소득 간이세액표. 실수령액 계산기에서만 불러온다(약 45KB).
---
export const TABLES = { {% for t in site.data.rates.income_tax.tables %}{{ t.data | jsonify }}: {{ site.data[t.data] | jsonify }}{% unless forloop.last %}, {% endunless %}{% endfor %} };
