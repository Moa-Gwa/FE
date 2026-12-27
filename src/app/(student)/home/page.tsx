/* eslint-disable @next/next/no-img-element */
"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import InlineError from "@/components/InlineError";
import FeedList from "@/components/FeedList";
import Icon, { type IconName } from "@/components/Icon";
import NoticeCard from "@/components/NoticeCard";
import TopBar from "@/components/TopBar";
import { useCategories } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { FeedItem, FeedPage } from "@/types";

const CATEGORY_ICON: Record<string, IconName> = {
  ACADEMIC: "book",
  SCHOLARSHIP: "award",
  WELFARE: "gift",
  EVENT: "sparkle",
  SNACK: "coffee",
  PARTNERSHIP: "tag",
  STUDENT_FEE: "wallet",
  RECRUIT: "megaphone",
  CAREER: "briefcase",
  ETC: "dots",
  DORM_STEPHEN: "home",
  DORM_FRANCIS: "home",
};
// 홈 카테고리 줄에서 빼는 항목(탐색에서는 그대로 보임). 자리에 기숙사 카테고리가 들어감
const HOME_HIDDEN = new Set(["SNACK", "PARTNERSHIP", "STUDENT_FEE"]);

export default function StudentHome() {
  const session = useSession();
  const router = useRouter();
  const { categories } = useCategories();
  const isStudent = session?.role === "STUDENT";
  // 학내 NOW는 긴급 공지와 관심 공지 중 지금 챙길 것. 비로그인은 로그인 안내로 대체
  const now = useQuery({ queryKey: ["feed", "now"], queryFn: () => api<FeedItem[]>("/feed/now"), enabled: isStudent });
  // 맞춤 공지는 로그인한 학생만 조회 가능(비로그인은 401)
  const forMe = useQuery({ queryKey: ["feed", "for-me-preview"], queryFn: () => api<FeedPage>("/feed/for-me?size=4"), enabled: isStudent });

  return (
    <>
      <div className="home-top">
        <TopBar title={session ? `안녕하세요, ${session.name}님` : "안녕하세요"} sub="오늘도 필요한 학교 소식을 모아봤어요." home />

        <section className="hero">
          <img className="hero-art" src="/mascot-guide.webp" alt="" />
          <h2>
            놓치기 쉬운
            <br />
            학교 소식,
            <br />
            <em>모아과</em>에서 한눈에
          </h2>
          <p>
            중요한 학내 공지를 빠르고
            <br />
            간편하게 확인해 보세요.
          </p>
        </section>

        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            router.push(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
          }}
        >
          <Icon name="search" /> <input name="q" placeholder="어떤 공지를 찾고 있나요?" aria-label="공지 검색" />
        </form>
      </div>

      <section className="section">
        <div className="section-heading">
          <h2>학내 NOW</h2>
          <Link href="/explore?status=ONGOING" className="pill-link">
            전체 보기 <Icon name="chevron" />
          </Link>
        </div>
        {!isStudent ? (
          <div className="empty">
            로그인하면 긴급 공지와 관심 학과, 단체의 마감 임박, 진행 중 공지를 모아 알려드려요.
            <br />
            <Link href="/login" className="link-btn">
              로그인하고 알림 받기 →
            </Link>
          </div>
        ) : now.isPending ? (
          <div className="empty">불러오는 중…</div>
        ) : now.isError ? (
          <InlineError error={now.error} />
        ) : now.data && now.data.length > 0 ? (
          <div className="grid two">
            {now.data.slice(0, 4).map((n) => (
              <NoticeCard key={`${n.source}-${n.id}`} item={n} compact />
            ))}
          </div>
        ) : (
          <div className="empty"><img className="empty-mascot" src="/mascot-sleep.webp" alt="" />지금 챙길 긴급 공지나 관심 공지가 없어요.</div>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>카테고리</h2>
          <Link href="/explore" className="link-btn">
            전체 보기
          </Link>
        </div>
        <div className="category-row">
          {categories.filter((c) => !HOME_HIDDEN.has(c.code)).map((c) => (
            <Link key={c.code} href={`/explore?category=${c.code}`} className="category">
              <span>
                <Icon name={CATEGORY_ICON[c.code] ?? "dots"} />
              </span>
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>나를 위한 공지</h2>
          <Link href="/my/interests" className="link-btn">
            관심 설정
          </Link>
        </div>
        {!isStudent ? (
          <div className="empty">
            로그인하면 주전공, 관심 학과와 단체의 공지를 모아 보여드려요.
            <br />
            <Link href="/login" className="link-btn">
              로그인하러 가기 →
            </Link>
          </div>
        ) : forMe.isError ? (
          <InlineError error={forMe.error} />
        ) : forMe.data && forMe.data.items.length > 0 ? (
          <div className="grid two">
            {forMe.data.items.map((n) => (
              <NoticeCard key={`${n.source}-${n.id}`} item={n} />
            ))}
          </div>
        ) : (
          <div className="empty">
            주전공·관심 학과를 설정하면 맞춤 공지가 여기에 나타나요.
            <br />
            <Link href="/my/interests" className="link-btn">
              관심정보 설정하러 가기 →
            </Link>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>최신 공지</h2>
        </div>
        <FeedList limit={5} moreHref="/explore" />
      </section>
    </>
  );
}
