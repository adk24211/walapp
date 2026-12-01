// 검산 기록 → _data/verification.json (/verification/ 페이지가 읽는다)
//
// 검사(tests/)와 같은 고정 자료·같은 엔진·같은 원문 PDF 로 만든다. 만드는 방법은 scripts/calc/verification.mjs.
// 날짜에 따라 달라지지 않으니, 자료(rates.json·간이세액표·tests/fixtures)나 엔진을 고쳤을 때 다시 돌려 커밋한다.
// 다시 돌리지 않으면 tests/verification.test.mjs 가 '낡았다' 며 실패한다. CI 도 Jekyll 빌드 전에 돌린다.
//
//   node scripts/calc/build_verification.mjs        (pdftotext 필요: poppler-utils)
import fs from 'node:fs';
import { buildVerification, hasPdftotext } from './verification.mjs';

if (!hasPdftotext()) {
  console.error('pdftotext 가 없어요. 간이세액표 원문 PDF 를 다시 읽어야 해서 poppler-utils 를 설치해야 해요.');
  process.exit(1);
}
const out = buildVerification({ withPdf: true });
fs.writeFileSync(new URL('../../_data/verification.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');

const i = out.insurance;
console.log(`_data/verification.json — 4대보험 모의계산 ${i.cases}건 중 ${i.cases_matched}건 일치(금액 ${i.matched}/${i.compared}, 고시를 따라 일부러 다른 칸 ${i.intentional_fields}개)`);
for (const w of out.withholding) {
  console.log(`  간이세액표 ${w.data}: 원문 ${w.cells_matched}/${w.cells_compared}칸, 엔진 조회 ${w.lookups_matched}/${w.lookups}, 계산식 ${w.formulas_matched}/${w.formulas}, 자녀 공제 ${w.child_credit_ok ? '같음' : '다름'}`);
}
console.log(`  법 계산식 예시 ${out.law.matched}/${out.law.total}`);
for (const r of i.rules) console.log(`  끝수 규칙 ${r.key}: 바꾸면 ${r.wrong}건 틀림`);
if (!out.all_ok) {
  console.error('대조 결과가 다른 것이 있어요. node --test tests/*.test.mjs 로 어디가 다른지 보세요.');
  process.exit(1);
}
