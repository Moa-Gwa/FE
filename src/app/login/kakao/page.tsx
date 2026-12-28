"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import InlineError from "@/components/InlineError";
import { api } from "@/lib/api";
import { consumeKakaoState } from "@/lib/kakaoLogin";
import { setSession } from "@/lib/session";

function KakaoCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    const code = params.get("code");
    if (started.current) return;
    started.current = true;
    // 다른 곳에서 만든 링크로 남의 계정에 로그인되는 것 방지
    if (!consumeKakaoState(params.get("state"))) {
      queueMicrotask(() => setError("로그인 요청을 확인하지 못했어요. 로그인 화면에서 다시 시도해 주세요."));
      return;
    }
    if (!code) {
      queueMicrotask(() => setError("카카오 인증 코드가 없습니다."));
      return;
    }
    api<{ nickname: string; onboarded: boolean; verified: boolean; consented: boolean }>("/auth/kakao", {
      method: "POST",
      auth: false,
      body: { code, redirectUri: `${window.location.origin}/login/kakao` },
    })
      .then((res) => {
        setSession({ role: "STUDENT", name: res.nickname, onboarded: res.onboarded, verified: res.verified, consented: res.consented });
        router.replace(res.onboarded ? "/home" : "/my/interests?welcome=1");
      })
      .catch((e: Error) => setError(e.message));
  }, [params, router]);

  return (
    <main className="login-shell">
      <section className="login-card">{error ? <InlineError error={error} /> : <p>로그인 중입니다…</p>}</section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <KakaoCallback />
    </Suspense>
  );
}
