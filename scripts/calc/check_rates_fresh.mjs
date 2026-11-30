// 요율 자료(_data/rates.json)가 덮는 마지막 달이 다가오면 GitHub Actions 경고를 남긴다.
// 실패시키지는 않는다 — 계산기는 직전 값으로 계속 동작하고 화면에 '확인 전' 이라고 표시한다.
// 1월·7월에 바뀌는 값을 넣는 법은 docs/CALCULATORS.md 에 있다.
import fs from 'node:fs';
import { todayKST, ymOf } from '../../assets/js/calc/engine.mjs';

const R = JSON.parse(fs.readFileSync(new URL('../../_data/rates.json', import.meta.url)));
const today = todayKST();
const ym = ymOf(today);
const [y, m] = R.supported_until.split('-').map(Number);
const until = Date.UTC(y, m, 0);                       // supported_until 달의 말일
const daysLeft = Math.round((until - Date.parse(today)) / 86_400_000);
const pending = [];
for (const [k, list] of Object.entries(R)) if (Array.isArray(list)) for (const p of list) if (p.provisional && p.from <= ym) pending.push(`${k} ${p.from}`);
const years = R.minimum_wage.map((x) => x.year);
const nextYear = +today.slice(0, 4) + 1;
if (+today.slice(5, 7) >= 8 && !years.includes(nextYear)) pending.push(`minimum_wage ${nextYear}(8월 5일까지 고시)`);

if (daysLeft < 0) console.log(`::warning::요율 자료가 ${R.supported_until}까지만 있어요(${-daysLeft}일 지남). _data/rates.json 에 새 기간을 넣어 주세요.`);
else if (daysLeft <= 30) console.log(`::warning::요율 자료가 ${daysLeft}일 뒤(${R.supported_until})에 끝나요. 다음 기간 값을 준비해 주세요.`);
if (pending.length) console.log(`::notice::발표 전이라 직전 값으로 계산 중인 항목: ${pending.join(', ')}`);
console.log(`요율 자료 확인 — 오늘 ${today}, 자료 끝 ${R.supported_until}(${daysLeft}일 남음), 확인일 ${R.checked_on}`);

// /changes/ 페이지가 '추진 중'·'미발표' 로 말하고 있는 항목 — 매일 공식 발표를 확인할 목록이다.
// 정해지면 rates.json 에 decided(언제·누가)를 적고 pending 을 지운다(docs/CALCULATORS.md '새해에 바뀌는 것').
{
  const { buildChanges, STATUS } = await import('./changes.mjs');
  const tables = {};
  for (const t of R.income_tax.tables) tables[t.data] = JSON.parse(fs.readFileSync(new URL(`../../_data/${t.data}.json`, import.meta.url)));
  const C = buildChanges({ R, tables, today });
  const names = (s) => C.items.filter((i) => i.status === s).map((i) => i.name);
  const open = [[STATUS.pending, names(STATUS.pending)], [STATUS.unknown, names(STATUS.unknown)]].filter(([, n]) => n.length);
  if (open.length) console.log(`::notice::${C.title}: ${open.map(([s, n]) => `${s} ${n.join(', ')}`).join(' / ')}`);
}
