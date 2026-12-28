/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import InlineError from "@/components/InlineError";
import Icon from "@/components/Icon";
import PortalPauseNotice from "@/components/PortalPauseNotice";
import { api } from "@/lib/api";
import { isFirebaseAuthConfigured } from "@/lib/firebase";
import { createKakaoState } from "@/lib/kakaoLogin";
import { setSession } from "@/lib/session";
import type { OrgRef } from "@/types";

const KAKAO_CLIENT_ID = process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID;

type Mode = "choose" | "student" | "portal" | "admin";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "1" ? "admin" : "choose");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function admin(formData: FormData) {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ name: string; organization: OrgRef; operator: boolean }>("/admin/auth/login", {
        method: "POST",
        auth: false,
        body: { loginId: formData.get("loginId"), password: formData.get("password") },
      });
      setSession({ role: "ADMIN", name: res.name, organization: res.organization, operator: res.operator });
      router.replace("/admin/dashboard");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function portal(formData: FormData) {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ nickname: string; onboarded: boolean; verified: boolean; consented: boolean }>("/auth/portal", {
        method: "POST",
        auth: false,
        body: { portalId: formData.get("portalId"), portalPassword: formData.get("portalPassword") },
      });
      setSession({ role: "STUDENT", name: res.nickname, onboarded: res.onboarded, verified: res.verified, consented: res.consented });
      router.replace(res.onboarded ? "/home" : "/my/interests?welcome=1");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function google() {
    setBusy(true);
    router.push("/login/google");
  }

  function kakao() {
    const redirect = `${window.location.origin}/login/kakao`;
    window.location.href =
      `https://kauth.kakao.com/oauth/authorize?client_id=${KAKAO_CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(redirect)}&response_type=code&state=${createKakaoState()}`;
  }

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-hero">
          <img className="brand-orb" src="/moa-gwa-logo.png" alt="모아과 로고" />
          <div className="brand-name">모아과</div>
          <h1>
            우리 학교 소식을
            <br />
            <em>한곳에서</em> 만나보세요
          </h1>
          <p className="muted">흩어진 공지를 모아, 더 쉽고 빠르게.</p>
        </div>

        <InlineError error={error} className="login-error" />
        {busy && <p role="status">로그인 처리 중입니다…</p>}

        {mode === "choose" && (
          <div className="role-buttons">
            <button className="role" onClick={() => setMode("student")}>
              <span className="role-icon">
                <Icon name="cap" />
              </span>
              <span>
                <strong>학생으로 시작</strong>
                <span>나에게 필요한 공지와 일정을 확인해요</span>
              </span>
              <span className="role-go" aria-hidden="true">
                <Icon name="chevron" />
              </span>
            </button>
            <button className="role admin" onClick={() => setMode("admin")}>
              <span className="role-icon">
                <Icon name="megaphone" />
              </span>
              <span>
                <strong>관리자로 시작</strong>
                <span>공지와 학내 일정을 관리해요</span>
              </span>
              <span className="role-go" aria-hidden="true">
                <Icon name="chevron" />
              </span>
            </button>
            <Link href="/home" className="link-btn">
              로그인 없이 둘러보기 →
            </Link>
          </div>
        )}

        {mode === "student" && (
          <div className="role-buttons">
            <button type="button" className="primary" disabled={busy} onClick={() => setMode("portal")}>
              트리니티로 로그인
            </button>
            {isFirebaseAuthConfigured && (
              <button
                type="button"
                className="social-login google-login"
                disabled={busy}
                onClick={google}
              >
                <img src="/auth/google-g-logo.png" alt="" aria-hidden="true" />
                <span>Google로 로그인</span>
                <span aria-hidden="true" />
              </button>
            )}
            {KAKAO_CLIENT_ID && (
              <button
                type="button"
                className="social-login kakao-login"
                aria-label="카카오 로그인"
                disabled={busy}
                onClick={kakao}
              >
                <img src="/auth/kakao-login-complete-ko.svg" alt="" aria-hidden="true" />
              </button>
            )}
            {!KAKAO_CLIENT_ID && !isFirebaseAuthConfigured && <InlineError error="로그인이 아직 설정되지 않았습니다." />}
            <button className="link-btn" onClick={() => setMode("choose")}>
              ← 돌아가기
            </button>
          </div>
        )}

        {mode === "portal" && (
          <form action={portal} className="role-buttons" style={{ textAlign: "left" }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="portalId">트리니티 아이디(학번)</label>
              <input id="portalId" name="portalId" required maxLength={20} autoComplete="username" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="portalPassword">트리니티 비밀번호</label>
              <input id="portalPassword" name="portalPassword" type="password" required minLength={3} maxLength={100} autoComplete="current-password" />
            </div>
            <PortalPauseNotice />
            <p className="hint">
              이미 트리니티 계정을 연동한 적이 있다면 그대로 로그인하실 수 있어요. 로그인하면 재학생 인증이 바로 끝나며,
              로그인 후 내 정보에서 언제든 연동을 해제하실 수 있습니다.
            </p>
            <p className="hint">
              처음 연동하는 계정은 지금 트리니티로 로그인할 수 없어요. 카카오나 구글로 로그인해 주세요.
            </p>
            <button className="primary" disabled={busy}>
              로그인
            </button>
            <button type="button" className="link-btn" onClick={() => { setError(""); setMode("student"); }}>
              ← 돌아가기
            </button>
          </form>
        )}

        {mode === "admin" && (
          <form action={admin} className="role-buttons" style={{ textAlign: "left" }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="loginId">아이디</label>
              <input id="loginId" name="loginId" required autoComplete="username" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="password">비밀번호</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" />
            </div>
            <button className="primary" disabled={busy}>
              로그인
            </button>
            <Link className="link-btn" href="/admin-apply">단체 관리자 신청</Link>
            <button type="button" className="link-btn" onClick={() => setMode("choose")}>
              ← 돌아가기
            </button>
          </form>
        )}
        <nav className="legal-links" aria-label="약관">
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보 처리방침</Link>
        </nav>
      </section>
    </main>
  );
}
