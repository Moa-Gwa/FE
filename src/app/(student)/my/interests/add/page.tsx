"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import InlineError from "@/components/InlineError";
import TopBar from "@/components/TopBar";
import { api } from "@/lib/api";
import type { Category, Profile } from "@/types";

/**
 * 공지 본문 링크(/my/interests/add?category=코드)로 들어오면 그 카테고리를 관심정보에 바로 추가함.
 * 관리자가 "기숙사 공지 받기" 같은 버튼을 공지에 넣을 때 사용
 */
function AddInterest() {
  const code = useSearchParams().get("category");
  const qc = useQueryClient();
  const add = useMutation({
    mutationFn: async () => {
      const categories = await api<Category[]>("/categories", { auth: false });
      const category = categories.find((c) => c.code === code);
      if (!category) throw new Error("없는 카테고리예요. 공지의 링크를 다시 확인해 주세요.");
      const p = await api<Profile>("/me/profile");
      if (p.categoryIds.includes(category.id)) return { name: category.name, already: true };
      await api<Profile>("/me/profile", {
        method: "PUT",
        body: {
          nickname: p.nickname,
          primaryDepartmentId: p.primaryDepartmentId,
          admissionYear: p.admissionYear,
          departmentIds: p.departmentIds,
          organizationIds: p.organizationIds,
          categoryIds: [...p.categoryIds, category.id],
        },
      });
      return { name: category.name, already: false };
    },
    onSuccess: () => qc.invalidateQueries(),
  });
  const started = useRef(false);
  useEffect(() => {
    // 개발 모드에서 effect가 두 번 실행돼도 한 번만 저장
    if (started.current) return;
    started.current = true;
    add.mutate();
  }, [add]);

  return (
    <>
      <TopBar back title="관심 카테고리 추가" />
      <div className="empty">
        {add.isPending && <p>추가하는 중…</p>}
        {add.data && (
          <p>
            {add.data.already
              ? `이미 '${add.data.name}' 공지를 받고 있어요.`
              : `'${add.data.name}'을 관심 카테고리에 추가했어요. 이제 '나를 위한 공지'에서 볼 수 있어요.`}
          </p>
        )}
        <InlineError error={add.error} />
        {!add.isPending && (
          <p>
            <Link href="/home">홈으로</Link> / <Link href="/my/interests">관심정보 보기</Link>
          </p>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <AddInterest />
    </Suspense>
  );
}
