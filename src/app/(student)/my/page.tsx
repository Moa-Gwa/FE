"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import InlineError from "@/components/InlineError";
import Icon from "@/components/Icon";
import NoticeCard from "@/components/NoticeCard";
import PortalGradeCard from "@/components/PortalGradeCard";
import PushToggleRow from "@/components/PushToggleRow";
import { useToast } from "@/components/Providers";
import TopBar from "@/components/TopBar";
import { useCategories, useOrganizations } from "@/hooks/useMeta";
import { api, logout } from "@/lib/api";
import { STATUS_LABEL } from "@/lib/format";
import { unregisterPushToken } from "@/lib/push";
import { setSession, useSession } from "@/lib/session";
import type { FeedItem, NotificationSettings, Profile } from "@/types";

const SETTINGS: [keyof NotificationSettings, string][] = [
  ["newNotice", "관심 학과·단체·카테고리 새 공지"],
  ["urgent", "중요 공지"],
  ["eventStart", "행사 시작 1시간 전 알림"],
  ["deadlineSoon", "공지·내 일정 리마인더"],
];

export default function MyPage() {
  const session = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { categories } = useCategories();
  const departments = useOrganizations("DEPARTMENT");
  const [logoutError, setLogoutError] = useState<unknown>(null);
  // 탈퇴는 되돌릴 수 없어 버튼을 두 번 눌러야 진행
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const withdraw = useMutation({
    mutationFn: async () => {
      await unregisterPushToken().catch(() => {});
      await api("/me", { method: "DELETE" });
    },
    onSuccess: () => {
      setSession(null);
      router.replace("/login");
    },
  });
  const [filter, setFilter] = useState("");

  const profile = useQuery({ queryKey: ["me", "profile"], queryFn: () => api<Profile>("/me/profile") });
  const settings = useQuery({ queryKey: ["me", "settings"], queryFn: () => api<NotificationSettings>("/me/notification-settings") });
  const saved = useQuery({
    queryKey: ["bookmarks", filter],
    queryFn: () => api<FeedItem[]>(`/me/bookmarks${filter ? `?status=${filter}` : ""}`),
  });
  const update = useMutation({
    mutationFn: (s: NotificationSettings) => api<NotificationSettings>("/me/notification-settings", { method: "PUT", body: s }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["me", "settings"] });
      toast("알림 설정을 저장했어요.");
    },
  });

  const p = profile.data;
  const dept = (id: number) => departments.data?.find((o) => o.id === id)?.name ?? "";

  return (
    <>
      <TopBar title="MY" sub="관심 공지와 알림 설정을 관리하세요." />

      <div className="profile-card">
        <div className="avatar">{(p?.nickname ?? session?.name ?? "").slice(0, 1)}</div>
        <div>
          <h2>{p?.nickname ?? session?.name}</h2>
          <p>{p?.primaryDepartmentId ? `${dept(p.primaryDepartmentId)} · 주전공` : "주전공을 설정해 주세요"}</p>
        </div>
        <Link href="/my/interests" className="secondary" style={{ marginLeft: "auto" }}>
          관심정보 수정
        </Link>
      </div>

      {p && (
        <section className="section">
          <div className="section-heading">
            <h2>내 관심정보</h2>
          </div>
          <div className="chips">
            {p.departmentIds.map((id) => (
              <span key={`d${id}`} className="chip on">
                {dept(id)}
              </span>
            ))}
            {p.categoryIds.map((id) => (
              <span key={`c${id}`} className="chip on">
                {categories.find((c) => c.id === id)?.name}
              </span>
            ))}
            {p.departmentIds.length + p.organizationIds.length + p.categoryIds.length === 0 && (
              <span className="hint">설정된 관심 학과·단체·카테고리가 없어요.</span>
            )}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-heading">
          <h2>생활</h2>
        </div>
        <Link href="/life/my" className="menu-row">
          <span className="menu-row-body">
            <strong>내 거래</strong>
            <span>물품 · 관심 · 요청 · 같이 사기</span>
          </span>
          <Icon name="chevron" size={18} />
        </Link>
        <Link href="/life/chats" className="menu-row">
          <span className="menu-row-body">
            <strong>채팅</strong>
            <span>거래·같이 사기 대화</span>
          </span>
          <Icon name="chevron" size={18} />
        </Link>
        {!session?.verified && (
          <Link href="/life/verify" className="menu-row">
            <span className="menu-row-body">
              <strong>재학생 인증하기</strong>
              <span>학교 메일로 인증하면 생활 탭을 쓸 수 있어요</span>
            </span>
            <Icon name="chevron" size={18} />
          </Link>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>저장한 공지 {saved.data?.length ?? 0}</h2>
        </div>
        <div className="chips" style={{ marginBottom: 12 }}>
          {[["", "전체"], ...(["UPCOMING", "ONGOING", "DEADLINE_SOON", "CLOSED"] as const).map((s) => [s, STATUS_LABEL[s]])].map(
            ([v, l]) => (
              <button key={v} className={`chip ${filter === v ? "on" : ""}`} onClick={() => setFilter(v)}>
                {l}
              </button>
            ),
          )}
        </div>
        {saved.data && saved.data.length > 0 ? (
          <div className="notice-list">
            {saved.data.map((n) => (
              <NoticeCard key={`${n.source}-${n.id}`} item={n} />
            ))}
          </div>
        ) : (
          <div className="empty">
            아직 저장한 공지가 없어요.
            <br />
            관심 있는 공지의 북마크를 눌러 모아보세요.
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>알림 설정</h2>
        </div>
        <div className="form-card">
          <PushToggleRow />
          {SETTINGS.map(([key, label]) => (
            <div className="setting-row" key={key}>
              <span>{label}</span>
              <button
                className={`switch ${settings.data?.[key] ? "on" : ""}`}
                role="switch"
                aria-checked={!!settings.data?.[key]}
                aria-label={label}
                disabled={!settings.data || update.isPending}
                onClick={() => settings.data && update.mutate({ ...settings.data, [key]: !settings.data[key] })}
              >
                <i />
              </button>
            </div>
          ))}
          <InlineError error={settings.error ?? update.error} />
          <p className="hint">푸시를 꺼도 앱 안 알림센터에는 항상 쌓여요. 운영자 공지 알림은 끌 수 없어요.</p>
        </div>
      </section>

      <PortalGradeCard />

      <button
          className="logout-text"
          onClick={async () => {
            setLogoutError(null);
            await unregisterPushToken().catch(() => {}); // 로그아웃한 계정의 알림이 이 기기로 오지 않게 한다
            try {
              await logout();
              router.replace("/login");
            } catch (e) {
              setLogoutError(e);
            }
          }}
        >
          로그아웃
        </button>
        <InlineError error={logoutError} />
        <button
          className="logout-text"
          disabled={withdraw.isPending}
          onClick={() => (confirmWithdraw ? withdraw.mutate() : setConfirmWithdraw(true))}
        >
          {confirmWithdraw ? "탈퇴하면 저장한 공지, 일정, 거래 글, 채팅이 삭제돼요. 한 번 더 누르면 탈퇴해요" : "회원 탈퇴"}
        </button>
        <InlineError error={withdraw.error} />
        <nav className="legal-links" aria-label="약관">
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보 처리방침</Link>
        </nav>
    </>
  );
}
