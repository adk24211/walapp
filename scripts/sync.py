"""① 동기화 — 원천 API에서 제도 목록을 받아 원장과 대조한다.

레코드를 4개 통으로 나눈다:
  new       — 원장에 없음                    → 발행 후보
  changed   — 있는데 content_hash 다름        → 갱신 후보
  relinked  — 해시가 다른 이유가 해설과 무관한 필드뿐(상세 링크·대상)
                                              → 저장된 해설로 다시 찍기 (토큰 0)
  unchanged — 있고 해시도 같음                → last_checked 만 갱신
  blocked   — 필수 필드 누락 / 유사 제도 의심 → 격리, 발행하지 않음

'blocked' 를 따로 두는 이유: 지자체 데이터는 품질 편차가 커서 지원대상이
비어 있는 레코드가 섞여 들어온다. 이런 걸 그대로 발행하면 빈 페이지가 양산된다.
(REDESIGN.md §9)
"""
from __future__ import annotations

import copy
import logging
from collections import Counter
from dataclasses import dataclass, field
from datetime import date

import registry
import schema
from collect import adapters
from schema import STATUS_SUPERSEDED, ProgramRecord

log = logging.getLogger(__name__)


# 초기 운영 범위. 중앙부처(전국) 제도부터 시작한다 — 데이터 품질이 균일하고,
# 지자체는 건수가 많아 초기에 품질 관리가 어렵다. (REDESIGN.md §11 확정)
# 지자체까지 넓힐 때는 REGION_SCOPE 환경변수에 "national,sido,sigungu" 를 준다.
DEFAULT_SCOPES = ("national",)


def _keep_verified_https(record: ProgramRecord, stored: ProgramRecord | None) -> None:
    """확인해 둔 https 주소를 http 로 되돌리지 않는다.

    ⚠️ 두 번째 인자는 **저장된 레코드**(_records/)여야 한다. 원장 항목(Entry)이
       아니다. 한동안 Entry 를 넘기고 있었는데, Entry 에는 apply_url 이 없어서
       getattr 이 늘 빈 문자열을 돌려줬다 — 즉 이 함수가 통째로 무력했다.
       조건이 한 번도 참이 된 적이 없으니 로그에도 아무것도 안 남았다.

    수집 단계는 http 주소를 https 가 열릴 때만 올린다(collect/url_https.py).
    그런데 그 확인은 매 실행마다 네트워크를 탄다. 어느 날 그 서버가 잠깐
    느리거나 러너가 막히면 확인이 실패하고, 원천의 http 가 그대로 올라온다.

    그걸 그대로 받으면 두 가지가 한꺼번에 나빠진다.
      · 신청 링크가 평문으로 되돌아간다.
      · 해시가 달라져 '내용이 바뀐 제도' 로 잡힌다 → revision 이 오르고
        last_updated 가 오늘이 된다. 제도는 그대로인데 페이지가 '오늘
        갱신됨' 이라고 말하게 된다.

    확인 실패는 새 정보가 아니라 오늘 확인을 못 했다는 뜻이다. 그러니 가리키는
    곳이 같을 때만(스킴만 다를 때만) 이미 확인해 둔 https 를 그대로 쓴다.
    원천이 주소 자체를 바꿨다면 그건 진짜 변경이므로 건드리지 않는다.
    """
    if stored is None:
        return
    restored = False
    for field_name in ("apply_url", "official_url"):
        new = str(getattr(record, field_name, "") or "")
        old = str(getattr(stored, field_name, "") or "")
        if (new.startswith("http://") and old.startswith("https://")
                and new[len("http://"):] == old[len("https://"):]):
            setattr(record, field_name, old)
            restored = True
    if restored:
        record.content_hash = schema.compute_hash(record)


# 바뀌어도 해설을 다시 만들 필요가 없는 필드 — 프롬프트에 들어가지 않는 것.
#
#   official_url — 템플릿이 찍는 링크. 해설 문장에 안 나온다(아래 _prose_neutral_only).
#   audiences    — 우리가 키워드로 매긴 대상. generate_program 이 **일부러** 프롬프트에서
#                  뺐다(그 자리 주석: 추정한 대상이 원문인 척 해설에 박혔던 사고).
#                  그런데도 해시 대상이라, 대상 분류를 고칠 때마다 그 제도를 LLM 으로
#                  새로 썼다 — 2026-08-21 ~ 09-05 재분류 7번에 153건(토큰 약 70만).
#                  문장은 한 글자도 달라질 이유가 없었고, 새로 쓴 것이 더 얇아도
#                  되돌리는 장치가 없는 경로였다(되돌리기는 regenerate.py 에만 있다).
#                  국민내일배움카드(조회 516만) 같은 첫 페이지를 분류 하나 고치려고
#                  다시 쓰게 되는 구조였다. (2026-11-29)
#
# ⚠️ apply_url 은 넣지 않는다. 넣고 싶어지겠지만 안 된다 —
#    보조금24 는 신청 URL 을 목록이 아니라 상세 조회(enrich)에서 채우므로,
#    저장된 레코드의 apply_url 은 '지난번 목록 값' 이 아니라 '상세 값' 이다.
#    그걸로 아래의 반사실 해시를 만들면 원장 해시(목록 값으로 만든 것)와 절대
#    맞지 않아, 판정이 조용히 늘 거짓이 된다. official_url 은 목록에 있고
#    enrich 가 건드리지 않으므로 저장값이 곧 지난번 목록 값이다.
PROSE_NEUTRAL_FIELDS = ("official_url", "audiences")

# ⚠️ 단, 대상이 프롬프트에서 빠진 것은 2026-08-29(4ac2fb00e)부터다. 그 전에는
#    "주요 대상: 청년, 양육가정…" 줄이 프롬프트에 있었고, 모델이 그 이름을 해설에
#    옮겨 적었다 — 국가근로장학금 요약이 지금도 "…청년·양육가정·장애인·다문화가족
#    에게…" 다(원문에 '양육가정' 은 없다). 그 전에 쓴 해설은 대상이 바뀌면 문장도
#    다시 써야 맞다. 원장 last_updated 가 해설이 마지막으로 쓰인 날을 따른다
#    (재생성·변경이 올리고, 상태·링크·대상만 바뀐 경로와 restore_thinner 는 그대로
#    둔다). 그날보다 이전이면 대상 변경을 '변경' 으로 남긴다(하루 갱신 상한 안에서
#    새로 쓴다). 2026-11-29 기준 63건. (리뷰에서 찾았다)
AUDIENCE_FREE_PROMPT_SINCE = "2026-08-29"


def _same(a, b) -> bool:
    if isinstance(a, list) or isinstance(b, list):
        return list(a or []) == list(b or [])
    return (a or "") == (b or "")


def _prose_neutral_only(record: ProgramRecord, existing_hash: str,
                        stored: ProgramRecord | None, prose_written: str = "") -> bool:
    """해시가 달라진 이유가 **해설과 무관한 필드(상세 링크·대상)뿐인가.**

    왜 필요했나
    ───────────
    2026-10-28 에 보조금24 가 모든 제도의 상세조회URL 을 바꿨다.

        www.gov.kr/portal/rcvfvrSvc/dtlEx/<id>
      → plus.gov.kr/portal/benefitV2/benefitTotalSrvcList/benefitSrvcDtl?svcSeq=…&svcId=<id>

    official_url 은 해시 대상이라 그날부터 발행된 제도 788건 중 650건이 '변경' 으로
    잡혔다. 변경은 해설을 다시 만드는 경로라 하루 10건(REFRESH_LIMIT)씩 LLM 을
    태웠고, 남은 것을 다 치우려면 64일·토큰 약 290만이 들 판이었다. 그동안:

      · 대기 중인 제도는 확인일이 10-28 에 멈췄다(변경을 알았지만 반영 못 했으니
        '오늘 대조했다' 고 적을 수 없다). 11-27 에 449건이 한꺼번에 30일을 넘겼다.
      · 화면에는 옛 gov.kr 링크가 그대로 나갔다.
      · 하루 10건의 갱신 몫을 링크 교체가 다 먹어, **진짜 내용이 바뀐 제도**가
        같은 줄 뒤에서 기다렸다.

    링크는 템플릿이 찍는 값이고 해설(LLM 이 쓴 문장)에는 들어가지 않는다.
    (저장된 해설 893건 중 gov.kr 이 나오는 것 0건 — 2026-11-28 확인)
    그러니 해설을 다시 만들 이유가 없다. 상태만 바뀐 제도처럼 저장분으로 다시 찍는다.

    어떻게 가리나
    ─────────────
    필드를 하나씩 비교하지 않는다. 저장된 레코드에는 상세 조회로 채운 값
    (구비서류·신청URL)이 들어 있어 목록만 받은 오늘 레코드와 늘 다르다.
    대신 **오늘 레코드의 링크만 저장된 링크로 되돌려 해시를 다시 만든다.**
    그 해시가 원장 해시와 같으면, 지난번 수집과 오늘 수집의 차이는 링크뿐이다.
    다른 필드가 하나라도 바뀌었으면 해시가 안 맞아 원래대로 '변경' 이 된다.

    저장된 해설이 없으면 다시 찍을 수 없으므로 거짓을 돌려준다 — 그 제도는
    '변경' 으로 남아 REFRESH_LIMIT 안에서 처리된다. 여기서 LLM 경로로 넘기면
    하루 상한을 우회하게 된다.
    """
    if stored is None or not existing_hash:
        return False
    if all(_same(getattr(record, f), getattr(stored, f)) for f in PROSE_NEUTRAL_FIELDS):
        return False  # 링크·대상은 그대로인데 해시가 다르다 — 다른 무언가가 바뀌었다
    if (not _same(record.audiences, stored.audiences)
            and (prose_written or "") < AUDIENCE_FREE_PROMPT_SINCE):
        return False  # 대상 이름이 해설에 박혀 있을 수 있는 옛 해설 — 새로 써야 맞다
    counterfactual = copy.copy(record)
    for f in PROSE_NEUTRAL_FIELDS:
        setattr(counterfactual, f, copy.copy(getattr(stored, f)))
    if schema.compute_hash(counterfactual) != existing_hash:
        return False
    return registry.load_prose(record.id) is not None


@dataclass
class PeriodStats:
    """신청기한 표기 분포 — 파서를 어디까지 넓힐지 정하는 근거.

    레코드 파일은 내용이 바뀐 것만 다시 쓰므로, 저장된 원문(ApplyPeriod.raw)만
    봐서는 이미 발행된 몇십 건밖에 알 수 없다. 반면 동기화는 매번 원천 전량을
    훑는다. 그 자리에서 세어 두면 만 건 규모의 실제 분포가 남는다.
    """

    total: int = 0
    always: int = 0        # 상시 접수 — 날짜가 없는 게 정상
    both: int = 0          # 시작·마감 둘 다
    start_only: int = 0
    end_only: int = 0
    no_raw: int = 0        # 원문 자체가 비어 있음
    unparsed: Counter = field(default_factory=Counter)   # 원문은 있는데 날짜를 못 뽑음
    sources: Counter = field(default_factory=Counter)

    def add(self, record) -> None:
        period = record.apply_period
        self.total += 1
        self.sources[record.source] += 1
        if period.always:
            self.always += 1
        elif period.start and period.end:
            self.both += 1
        elif period.start:
            self.start_only += 1
        elif period.end:
            self.end_only += 1
        elif not period.raw:
            self.no_raw += 1
        else:
            # 이 표기들이 곧 다음 파서 작업 목록이다
            self.unparsed[period.raw[:80]] += 1

    def to_dict(self, top: int = 40) -> dict:
        return {
            "total": self.total,
            "always": self.always,
            "both": self.both,
            "start_only": self.start_only,
            "end_only": self.end_only,
            "no_raw": self.no_raw,
            "unparsed": sum(self.unparsed.values()),
            "sources": dict(self.sources),
            # 빈도 상위 표기. 파서를 넓힐 때 여기 위쪽부터 본다.
            "unparsed_top": [{"raw": raw, "count": n}
                             for raw, n in self.unparsed.most_common(top)],
        }


@dataclass
class SyncResult:
    new: list[ProgramRecord] = field(default_factory=list)
    changed: list[ProgramRecord] = field(default_factory=list)
    # 내용은 그대로인데 상태만 바뀐 것 (시행중 → 종료 / 예정 → 시행중).
    # 해설을 다시 만들지 않고 저장분으로 페이지만 다시 찍는다.
    restatused: list[ProgramRecord] = field(default_factory=list)
    # 해시가 다른 이유가 상세 링크·대상뿐인 것. 역시 저장분으로 다시 찍는다(_prose_neutral_only).
    relinked: list[ProgramRecord] = field(default_factory=list)
    unchanged: list[ProgramRecord] = field(default_factory=list)
    incomplete: list[dict] = field(default_factory=list)
    review_needed: list[dict] = field(default_factory=list)
    out_of_scope: int = 0
    # 발행했는데 오늘 원천 목록에 없는 제도 {id: 비슷한 이름으로 새로 올라온 id 또는 ""}.
    # None 이면 판단하지 않았다(수집 실패·일부만 수집) — 그때 '전부 사라졌다' 고
    # 적으면 안 된다.
    missing: dict[str, str] | None = None
    # 발행 여부와 무관하게 이번 실행이 훑은 전량의 신청기한 표기 분포
    period_stats: PeriodStats = field(default_factory=PeriodStats)

    @property
    def total(self) -> int:
        return (len(self.new) + len(self.changed) + len(self.restatused)
                + len(self.relinked) + len(self.unchanged) + len(self.incomplete)
                + len(self.review_needed) + self.out_of_scope)

    def summary(self) -> str:
        text = (f"신규 {len(self.new)} · 변경 {len(self.changed)} "
                f"· 링크·대상만변경 {len(self.relinked)} "
                f"· 상태변경 {len(self.restatused)} · 동일 {len(self.unchanged)} "
                f"· 필드누락 {len(self.incomplete)} · 유사검토 {len(self.review_needed)}")
        if self.out_of_scope:
            text += f" · 범위밖 {self.out_of_scope}"
        return text


def run(
    reg: registry.Registry,
    today: date,
    mock: bool | None = None,
    limit: int | None = None,
    scopes: tuple[str, ...] = DEFAULT_SCOPES,
) -> SyncResult:
    result = SyncResult()
    today_str = today.isoformat()

    active_adapters = adapters.load_adapters(mock)
    if not active_adapters:
        log.error("활성 어댑터가 없습니다.")
        return result

    # 이번 실행에서 이미 본 id — 여러 어댑터가 같은 제도를 줄 때를 대비
    seen_ids: set[str] = set()
    # 유사도 비교 대상 = 기존 발행분 + 이번 실행에서 통과시킨 것
    known_names = reg.published_names()

    fetch_failed = False
    for adapter in active_adapters:
        try:
            records = adapter.fetch(limit)
        except Exception as e:
            log.error("수집 실패 [%s]: %s", adapter.source, e)
            fetch_failed = True
            continue
        log.info("수집 [%s]: %d건", adapter.source, len(records))
        # 예외 없이 덜 받은 경우(중간 페이지 실패·증분 동기화). 그날은 '사라짐' 을 세지 않는다.
        if getattr(adapter, "partial_list", False):
            fetch_failed = True

        for record in records:
            if record.id in seen_ids:
                continue
            seen_ids.add(record.id)

            # 발행 여부를 가리기 전에 센다 — 파서 진단은 전량이 대상이다
            result.period_stats.add(record)

            # ── 필수 필드 검사 ──
            # deferred_detail 인 소스는 목록 응답에 지원대상이 없다. 여기서 걸러 내면
            # 상세를 붙일 기회(publish 의 enrich)조차 오지 않는다. 발행 직전에 다시 본다.
            if not record.is_complete() and not record.deferred_detail:
                result.incomplete.append({
                    "id": record.id,
                    "name": record.name,
                    "source": record.source,
                    "missing": record.missing_fields(),
                })
                continue

            existing = reg.get(record.id)

            # ── 상태 판정 ──
            # 원장의 상태를 이어받지 않고 오늘 날짜로 매번 다시 계산한다.
            # 사람이 붙인 superseded 만 물려받는다 (schema.resolve_status 참고).
            if existing is not None and existing.status == STATUS_SUPERSEDED:
                record.status = STATUS_SUPERSEDED
            record.status = schema.resolve_status(record, today)

            # ── 운영 범위 검사 ──
            # 이미 발행된 제도는 범위와 무관하게 계속 추적한다. 범위를 좁혔다고
            # 살아 있는 페이지를 방치하면 정보가 낡은 채로 남는다.
            # 아직 발행 전인 제도만 범위 밖이면 건너뛴다 — 원천에서 매번 다시 읽으므로,
            # 나중에 REGION_SCOPE 를 넓히면 그날 신규로 잡혀 그대로 발행된다.
            if existing is None and record.region.scope not in scopes:
                result.out_of_scope += 1
                continue

            # ── 이미 발행된 제도 ──
            if existing is not None:
                record.first_published = existing.first_published
                record.revision = existing.revision
                # ⚠️ 원장 항목(existing)이 아니라 저장된 레코드를 넘긴다.
                #    원장에는 주소 필드가 없다 — 자세한 이유는 함수 주석.
                stored = registry.load_record(record.id)
                _keep_verified_https(record, stored)
                if existing.content_hash != record.content_hash:
                    if _prose_neutral_only(record, existing.content_hash, stored,
                                           existing.last_updated):
                        record.last_updated = existing.last_updated
                        result.relinked.append(record)
                    else:
                        result.changed.append(record)
                elif existing.status != record.status:
                    # 내용은 그대로인데 날짜가 지나 상태만 바뀐 경우
                    # (예: 어제까지 시행중 → 오늘부터 종료).
                    # 페이지를 다시 찍지 않으면 마감된 제도가 계속 '시행중' 으로 보인다.
                    # 해설은 저장해 둔 것을 재사용하므로 LLM 호출이 들어가지 않는다.
                    record.last_updated = existing.last_updated
                    result.restatused.append(record)
                else:
                    record.last_updated = existing.last_updated
                    result.unchanged.append(record)
                    reg.mark_checked(record.id, today_str, record.status)
                continue

            # ── 신규 — 유사 제도 검사 ──
            similar = registry.find_similar(record, known_names)
            if similar:
                similar_id, score = similar
                result.review_needed.append({
                    "id": record.id,
                    "name": record.name,
                    "similar_to": similar_id,
                    "similar_name": known_names_lookup(known_names, similar_id),
                    "score": score,
                    "note": "자동 병합하지 않습니다. 같은 제도면 원장에 수동 병합하고, 다른 제도면 이 항목을 지우세요.",
                })
                continue

            known_names[record.name] = record.id
            result.new.append(record)

    result.missing = _missing_from_source(reg, active_adapters, seen_ids, result,
                                          partial=fetch_failed or limit is not None)
    log.info("동기화 결과 — %s", result.summary())
    if result.missing:
        log.warning("발행했는데 오늘 원천 목록에 없는 제도 %d건 — _data/source_missing.json",
                    len(result.missing))
    return result


def _missing_from_source(reg: registry.Registry, active_adapters, seen_ids: set[str],
                         result: SyncResult, *, partial: bool) -> dict[str, str] | None:
    """발행했는데 오늘 원천 목록에 없는 제도. 판단할 수 없으면 None.

    왜 필요했나 (2026-11-29)
    ─────────────────────────
    동기화는 원천 목록을 돌며 발행된 제도를 '변경·동일…' 로 가른다. 목록에서
    **빠진** 제도는 아무 통에도 안 들어가고, 아무도 모른다. 그날 셈이 맞지 않았다 —
    변경 19 + 동일 867 = 886 인데 발행은 903. 17건이 원천에 없었다. 가장 오래된
    'SRT 임산부 할인' 은 09-03 이후 한 번도 안 보였다. 그 페이지들은 지금도
    '시행중' 이라고 말한다. 확인일은 정직하게 멈춰 있지만 그걸 보고 알아챌 사람은
    없다.

    여기서는 **세기만** 한다. 사라진 페이지를 어떻게 보여 줄지(종료로 둘지, 내릴지)는
    발행 정책이라 사람이 정한다(site_review 가 '확인이 필요한 것' 으로 올린다).

    ⚠️ 수집이 실패했거나 일부만 받았으면 판단하지 않는다. 그날 받은 것이 없으면
       발행한 903건이 전부 '사라진' 것처럼 보인다. 발행분의 90% 이상을 오늘 봤을
       때만 센다.
    """
    if partial:
        return None
    sources = tuple(f"{a.source}-" for a in active_adapters)
    tracked = {pid for pid in reg.entries if pid.startswith(sources)}
    if not tracked:
        return {}
    seen = tracked & seen_ids
    if len(seen) < 0.9 * len(tracked):
        log.warning("오늘 본 발행 제도가 %d/%d 뿐이라 '원천에서 사라짐' 을 판단하지 않습니다.",
                    len(seen), len(tracked))
        return None
    # 원천이 같은 제도를 새 id 로 다시 올렸으면 유사도 검사에 걸려 있을 것이다
    successor = {item.get("similar_to"): item.get("id", "") for item in result.review_needed}
    return {pid: successor.get(pid, "") for pid in sorted(tracked - seen_ids)}


def known_names_lookup(known: dict[str, str], program_id: str) -> str:
    for name, pid in known.items():
        if pid == program_id:
            return name
    return ""
