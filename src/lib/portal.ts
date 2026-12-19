import type { PortalConnectionStatus, PortalGradeItem, PortalStatus } from "@/types";

/** 서버가 성적 미공개 상태를 알릴 때 쓰는 값 */
export const HIDDEN_GRADE = "비공개";

/** 성적이 아직 공개되지 않은 값인지. "비공개" 외에 "-", "미공개", 빈 값도 미공개로 본다 */
export function isHidden(value: string | null | undefined): boolean {
  if (!value) return true;
  const normalized = value.replace(/\s+/g, "");
  return normalized === "" || normalized === HIDDEN_GRADE || normalized === "미공개" || normalized === "-";
}

/** 성적 칸에 보여 줄 글자. 공개 전이면 "비공개", 공개됐으면 "A+ · 95점"처럼 등급과 점수를 붙인다 */
export function gradeLabel(item: PortalGradeItem): string {
  if (!item.published || (isHidden(item.grade) && isHidden(item.score))) return HIDDEN_GRADE;
  const grade = isHidden(item.grade) ? "" : (item.grade ?? "").trim();
  const score = isHidden(item.score) ? "" : `${(item.score ?? "").trim()}점`;
  return [grade, score].filter(Boolean).join(" · ");
}

/**
 * 평가여부 배지. 미평가는 "성적이 아직 입력되지 않았다"는 뜻이라 눈에 띄게,
 * 평가제외는 성적 미산출 과목이므로 다른 색상으로 구분.
 */
export function evaluationBadge(item: PortalGradeItem): { text: string; color: "yellow" | "elephant" } | null {
  const evaluation = (item.evaluation ?? "").trim();
  if (!evaluation || evaluation === "평가완료") return null;
  if (evaluation.includes("미평가")) return { text: "미평가", color: "yellow" };
  if (evaluation.includes("제외")) return { text: "평가제외", color: "elephant" };
  return { text: evaluation, color: "elephant" };
}

/** 이수구분·분반·학점·담당교수처럼 목록 아래에 작게 붙는 줄 */
export function gradeMeta(item: PortalGradeItem): string {
  return [item.category, item.section ? `${item.section}분반` : null,
    item.credits ? `${item.credits}학점` : null, item.professor]
    .filter((value): value is string => !!value && value.trim() !== "")
    .map((value) => value.trim())
    .join(" · ");
}

export const PORTAL_STATUS_LABEL: Record<PortalConnectionStatus, string> = {
  DISABLED: "준비 중",
  DISCONNECTED: "연동 안 함",
  ACTIVE: "연동됨",
  AUTH_FAILED: "다시 연동 필요",
};

/**
 * 신규 트리니티 연동 일시 중단 여부. 서버가 명시적으로 false를 돌려주기 전에는 중단으로 본다
 * (이용약관 제20조 제2항 확인 전까지 새 연동을 막는 쪽이 안전).
 */
export function isNewConnectionPaused(status?: Pick<PortalStatus, "newConnectionPaused"> | null): boolean {
  return status?.newConnectionPaused !== false;
}

/** 성적 공개 진행 상황. 예: "3과목 중 1과목 공개" */
export function progressSummary(items: PortalGradeItem[]): string {
  if (items.length === 0) return "확인한 성적이 없어요";
  const published = items.filter((item) => item.published).length;
  return published === items.length
    ? `${items.length}과목 성적 모두 공개됐어요`
    : `${items.length}과목 중 ${published}과목 공개`;
}
