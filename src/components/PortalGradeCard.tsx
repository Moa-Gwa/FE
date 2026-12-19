"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Badge from "@/components/Badge";
import InlineError from "@/components/InlineError";
import PortalConnectDialog from "@/components/PortalConnectDialog";
import PortalPauseNotice from "@/components/PortalPauseNotice";
import { useToast } from "@/components/Providers";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { evaluationBadge, gradeLabel, gradeMeta, isNewConnectionPaused, PORTAL_STATUS_LABEL, progressSummary } from "@/lib/portal";
import type { PortalGrades, PortalStatus } from "@/types";

/**
 * 내 정보 화면 "성적 알림" 구역. 포털 계정 연동과 상태·마지막 확인 성적 표시.
 * 성적 미공개 과목은 "비공개" 배지로 표시(공개 시점 서버 푸시 안내 목적).
 */
export default function PortalGradeCard() {
  const client = useQueryClient();
  const toast = useToast();
  const [connectOpen, setConnectOpen] = useState(false);
  // 해제는 되돌릴 수 없음(재연동 필요) → 두 번 눌러야 진행
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const status = useQuery({
    queryKey: ["portal", "status"],
    queryFn: () => api<PortalStatus>("/portal/status"),
  });
  // 서버가 재개를 알리기 전까지는 신규 연동·재연동을 막는다(이용약관 제20조 제2항 확인 전)
  const connectPaused = isNewConnectionPaused(status.data);
  const connected = status.data?.status === "ACTIVE" || status.data?.status === "AUTH_FAILED";
  const grades = useQuery({
    queryKey: ["portal", "grades"],
    queryFn: () => api<PortalGrades>("/portal/grades"),
    enabled: connected,
    retry: false,
  });

  const disconnect = useMutation({
    mutationFn: () => api<void>("/portal/disconnect", { method: "DELETE" }),
    onSuccess: async () => {
      setConfirmDisconnect(false);
      await client.invalidateQueries({ queryKey: ["portal"] });
      toast(
        connectPaused
          ? "포털 연동을 해제했어요. 저장한 아이디와 비밀번호, 성적을 지웠어요. 학교 측 확인 전까지 신규 연동은 일시 중단돼 있어요."
          : "포털 연동을 해제했어요. 저장한 아이디와 비밀번호, 성적을 지웠어요. 트리니티로 다시 로그인하면 다시 연동돼요.",
      );
    },
  });

  const data = status.data;
  const items = grades.data?.items ?? [];

  return (
    <section className="section">
      <div className="section-heading">
        <h2>성적 알림</h2>
        {data && <Badge color={data.status === "AUTH_FAILED" ? "yellow" : "elephant"}>{PORTAL_STATUS_LABEL[data.status]}</Badge>}
      </div>

      <div className="form-card">
        {!data && <p className="hint">포털 연동 상태를 확인하고 있어요.</p>}

        {data?.status === "DISABLED" && <p className="hint">{data.message ?? "포털 연동을 준비하고 있어요."}</p>}

        {data && data.status !== "DISABLED" && connectPaused && <PortalPauseNotice />}

        {(data?.status === "DISCONNECTED" || data?.status === "DISABLED") && (
          <>
            {!connectPaused && (
              <p className="hint">
                포털 계정을 연동하면 성적이 공개될 때 알림을 보내 드려요. 성적을 확인하는 데만 쓰고, 언제든 해제할 수
                있어요.
              </p>
            )}
            {data?.status === "DISCONNECTED" && (
              <div className="form-actions">
                <button type="button" className="primary" disabled={connectPaused} onClick={() => setConnectOpen(true)}>
                  포털 계정 연동하기
                </button>
              </div>
            )}
          </>
        )}

        {connected && data && (
          <>
            <div className="setting-row">
              <span>연동한 포털 계정</span>
              <strong>{data.portalId ?? "-"}</strong>
            </div>
            <div className="setting-row">
              <span>마지막 확인</span>
              <span>{data.lastCheckedAt ? fmtDateTime(data.lastCheckedAt) : "아직 확인 전"}</span>
            </div>
            {data.message && !(connectPaused && data.status === "AUTH_FAILED") && (
              <p className="hint">{data.message}</p>
            )}
            {connectPaused && data.status === "AUTH_FAILED" && (
              <p className="hint">
                비밀번호가 바뀌어 자동 확인이 멈췄어요. 학교 측 확인 전까지는 다시 연동할 수 없으며, 아래에서 연동을
                해제하실 수 있어요.
              </p>
            )}

            {items.length > 0 && (
              <>
                <div className="setting-row">
                  <span>{progressSummary(items)}</span>
                  {grades.data?.checkedAt && <span className="hint">{fmtDateTime(grades.data.checkedAt)} 확인</span>}
                </div>
                <ul className="portal-grade-list">
                  {items.map((item) => {
                    const badge = evaluationBadge(item);
                    return (
                      <li className="portal-grade-row" key={`${item.term ?? ""}-${item.courseCode ?? item.courseName}`}>
                        <span className="portal-grade-title">{item.courseName}</span>
                        <span className="portal-grade-score">
                          {item.published ? (
                            <strong>{gradeLabel(item)}</strong>
                          ) : (
                            <Badge color="yellow" label="성적 아직 공개되지 않음">
                              비공개
                            </Badge>
                          )}
                          {badge && <Badge color={badge.color}>{badge.text}</Badge>}
                        </span>
                        {gradeMeta(item) && <span className="portal-grade-meta">{gradeMeta(item)}</span>}
                      </li>
                    );
                  })}
                </ul>
                <p className="hint">
                  성적이 공개되거나 바뀌면 알림을 보내 드려요. 담당교수처럼 성적과 상관없는 정보가 바뀐 경우에는 알리지
                  않아요.
                </p>
              </>
            )}

            <InlineError error={grades.error ?? disconnect.error} />

            <div className="form-actions">
              {data.status === "AUTH_FAILED" && !connectPaused && (
                <button type="button" className="primary" onClick={() => setConnectOpen(true)}>
                  다시 연동하기
                </button>
              )}
              <button
                type="button"
                className="secondary"
                disabled={disconnect.isPending}
                onClick={() => (confirmDisconnect ? disconnect.mutate() : setConfirmDisconnect(true))}
              >
                {confirmDisconnect ? "한 번 더 누르면 연동을 해제해요" : "연동 해제"}
              </button>
            </div>
          </>
        )}

        <InlineError error={status.error} />
      </div>

      {connectOpen && !connectPaused && <PortalConnectDialog onClose={() => setConnectOpen(false)} />}
    </section>
  );
}
