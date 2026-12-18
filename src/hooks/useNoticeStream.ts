"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { API_BASE } from "@/lib/api";

// 접속자 전원의 동시 재조회를 막는 최대 지연(docs/notes.md)
const REFETCH_SPREAD_MS = 30_000;

/** Subscribes to server-sent notice changes and refreshes any cached notice data (no page reload needed). */
export function useNoticeStream(): boolean {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const source = new EventSource(`${API_BASE}/api/stream`);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false); // EventSource reconnects by itself
    let timer: ReturnType<typeof setTimeout> | undefined;
    source.addEventListener("notice", () => {
      if (timer) return; // 대기 중인 재조회 1회에 병합
      timer = setTimeout(() => {
        timer = undefined;
        for (const key of ["feed", "notice", "schedule", "bookmarks", "notifications", "admin"]) {
          qc.invalidateQueries({ queryKey: [key] });
        }
      }, Math.random() * REFETCH_SPREAD_MS);
    });
    return () => {
      clearTimeout(timer);
      source.close();
    };
  }, [qc]);

  return connected;
}
