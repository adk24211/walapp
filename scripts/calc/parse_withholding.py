"""소득세법 시행령 [별표 2] 근로소득 간이세액표 PDF → _data/withholding_YYYY_MM.json

왜 표를 그대로 옮기는가:
  간이세액표는 계산식으로 '흉내' 낼 수 있지만, 구간 중간값·특별소득공제 근사식·
  근로소득세액공제 한도가 얽혀 있어 식으로 재현하면 구간마다 10원씩 어긋난다.
  회사 급여 담당자가 쓰는 것은 표 자체이므로 표를 그대로 쓴다.

어떻게 확인했는가 (2026-11-29):
  docs/sources/income-tax-annex2-2026-02-27.pdf (법제처 별표 PDF, 한글 2020 으로 만든 원본)를
  이 스크립트로 읽은 646개 구간이, 같은 PDF 에서 만들었다는 공개 라이브러리(korea-payroll,
  MIT)의 표와 646행 전부 일치했다. 두 갈래로 읽어 같은 값이 나온 것이다.

표가 개정되면:
  1) law.go.kr 에서 새 별표 2 PDF 를 받아 docs/sources/ 에 둔다
  2) python3 scripts/calc/parse_withholding.py <pdf> _data/withholding_YYYY_MM.json
  3) _data/rates.json 의 income_tax.tables 에 {from, data} 를 추가한다
  4) node --test tests/ 로 표의 모양(단조성·가족 수) 검사가 통과하는지 본다

필요: pdftotext (poppler-utils)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

NUM = re.compile(r"[\d,]+|-")


def parse(text: str) -> dict:
    rows = []
    at_10000 = None
    for line in text.splitlines():
        toks = line.split()
        if len(toks) >= 13 and all(NUM.fullmatch(t) for t in toks[:13]):
            rows.append([0 if t == "-" else int(t.replace(",", "")) for t in toks[:13]])
            continue
        # "10,000천원  1,507,400 1,431,570 ..." — 월급여 1천만원 정확히인 경우의 세액
        if toks and toks[0] == "10,000천원" and len(toks) >= 12 and at_10000 is None:
            at_10000 = [int(t.replace(",", "")) for t in toks[1:12]]
    if not rows or at_10000 is None:
        raise SystemExit("표를 찾지 못했습니다 — PDF 형식이 바뀌었는지 확인하세요")
    # 구간이 빈틈없이 이어지는지
    for a, b in zip(rows, rows[1:]):
        if a[1] != b[0]:
            raise SystemExit(f"구간이 끊겼습니다: {a[:2]} → {b[:2]}")
    if rows[-1][1] != 10000:
        raise SystemExit(f"마지막 구간이 1천만원에서 끝나지 않습니다: {rows[-1][:2]}")
    return {"rows": rows, "at_10000": at_10000}


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    pdf, out = Path(sys.argv[1]), Path(sys.argv[2])
    text = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], check=True,
                          capture_output=True, text=True).stdout
    head = text[:400]
    m = re.search(r"<개정\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.>", head)
    if not m:
        raise SystemExit("개정일을 찾지 못했습니다")
    data = parse(text)
    doc = {
        "_about": "소득세법 시행령 [별표 2] 근로소득 간이세액표. 각 행: [월급여 이상(천원), 미만(천원), 공제대상가족 1명 ~ 11명 세액(원)]. "
                  "scripts/calc/parse_withholding.py 가 원문 PDF 에서 만든 파일이니 손으로 고치지 말 것.",
        "revised": f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}",
        "source_pdf": f"docs/sources/{pdf.name}",
        "unit_rows": "천원",
        # 월급여 1천만원 초과분 계산식 (별표 2 의 표 아래 계산식). rate_ppm 은 백만분율.
        # 98%×35% = 34.3% 처럼 '98%를 곱한 금액의 n%' 는 미리 곱해 둔다.
        "above_10m": [
            {"upto": 14000000, "over": 10000000, "base": 25000, "rate_ppm": 343000},
            {"upto": 28000000, "over": 14000000, "base": 1397000, "rate_ppm": 372400},
            {"upto": 30000000, "over": 28000000, "base": 6610600, "rate_ppm": 392000},
            {"upto": 45000000, "over": 30000000, "base": 7394600, "rate_ppm": 400000},
            {"upto": 87000000, "over": 45000000, "base": 13394600, "rate_ppm": 420000},
            {"upto": None, "over": 87000000, "base": 31034600, "rate_ppm": 450000},
        ],
        **data,
    }
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{out}: {len(data['rows'])}개 구간, 개정 {doc['revised']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
