"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import InlineError from "@/components/InlineError";
import PortalPauseNotice from "@/components/PortalPauseNotice";
import { useToast } from "@/components/Providers";
import { api } from "@/lib/api";
import type { PortalStatus } from "@/types";

/**
 * 포털 계정 연동 창. 아이디·비밀번호 입력 → 서버 전송 → 실제 포털 로그인 확인 후 암호화 저장.
 * 비밀번호는 저장 후 조회 불가 → 이 창에서만 입력.
 * 신규 연동이 중단된 동안(newConnectionPaused)에는 입력과 제출을 막고 안내만 보여 준다.
 */
export default function PortalConnectDialog({ onClose, newConnectionPaused = false }: { onClose: () => void; newConnectionPaused?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const toast = useToast();
  const [portalId, setPortalId] = useState("");
  const [portalPassword, setPortalPassword] = useState("");

  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    element?.showModal();
    element?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  const connect = useMutation({
    mutationFn: () =>
      api<PortalStatus>("/portal/connect", { method: "POST", body: { portalId, portalPassword } }),
    onSuccess: async () => {
      // 비밀번호는 메모리에도 남기지 않는다
      setPortalPassword("");
      await client.invalidateQueries({ queryKey: ["portal"] });
      toast("포털 계정을 연동했어요. 성적이 공개되면 알려 드릴게요.");
      onClose();
    },
  });

  const ready = !newConnectionPaused && portalId.trim().length > 0 && portalPassword.length >= 3;

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="modal schedule-color-dialog portal-connect-dialog"
      aria-labelledby="portal-connect-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!connect.isPending) onClose();
      }}
    >
      <button
        type="button"
        className="link-btn schedule-color-close"
        aria-label="포털 연동 창 닫기"
        disabled={connect.isPending}
        onClick={onClose}
      >
        ×
      </button>
      <h2 id="portal-connect-title">포털 계정 연동</h2>
      <p className="hint">트리니티(통합인증) 아이디로 로그인해 성적을 확인해요. 학교 계정과 같은 아이디·비밀번호예요.</p>

      {newConnectionPaused && <PortalPauseNotice />}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !connect.isPending) connect.mutate();
        }}
      >
        <div className="form-group">
          <label htmlFor="portal-id">포털 아이디</label>
          <input
            id="portal-id"
            value={portalId}
            autoComplete="username"
            spellCheck={false}
            placeholder="학번 또는 포털 아이디"
            disabled={connect.isPending || newConnectionPaused}
            onChange={(event) => setPortalId(event.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="portal-password">포털 비밀번호</label>
          <input
            id="portal-password"
            type="password"
            value={portalPassword}
            autoComplete="current-password"
            placeholder="포털 비밀번호"
            disabled={connect.isPending || newConnectionPaused}
            onChange={(event) => setPortalPassword(event.target.value)}
          />
        </div>

        <InlineError error={connect.error} />

        <p className="hint">
          비밀번호는 암호화해 저장하고 성적을 확인할 때만 써요. 연동을 해제하면 즉시 지워지고, 언제든 성적 확인을 멈출 수
          있어요.
        </p>
        <p className="hint">
          포털 비밀번호를 바꾸면 성적 확인이 멈춰요. 그때는 다시 연동해 주세요. 여러 번 틀리면 학교 계정이 잠길 수 있어
          천천히 입력해 주세요.
        </p>

        <div className="form-actions">
          <button type="button" className="secondary" disabled={connect.isPending} onClick={onClose}>
            취소
          </button>
          <button type="submit" className="primary" disabled={!ready || connect.isPending}>
            {connect.isPending ? "확인 중…" : newConnectionPaused ? "일시 중단" : "연동하기"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
