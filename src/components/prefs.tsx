"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_KEYWORDS, SITE } from "@/config/site";

/**
 * 개인 설정 — 이 브라우저(localStorage)에만 저장되며 서버나 다른 이용자에게 공유되지 않는다.
 * 향후 공동 검토 기능은 서버 DB(review/notes 테이블)로 옮길 수 있도록 같은 형태를 유지한다.
 */
export interface Prefs {
  keywords: string[];
  /** 대학 교육혁신 행사의 "내 주제어" (기본 주제 밖의 행사를 찾을 때) */
  eventKeywords: string[];
  bookmarks: string[];
  notes: Record<string, string>;
  recent: string[];
  theme: "" | "light" | "dark";
  siteName: string;
  siteSub: string;
}
const DEFAULT: Prefs = { keywords: DEFAULT_KEYWORDS, eventKeywords: [], bookmarks: [], notes: {}, recent: [], theme: "", siteName: SITE.name, siteSub: SITE.subtitle };
const KEY = "eduinsight.prefs.v1";

const Ctx = createContext<{ p: Prefs; set: (f: (p: Prefs) => Prefs) => void }>({ p: DEFAULT, set: () => {} });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Prefs>(DEFAULT);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setP({ ...DEFAULT, ...JSON.parse(raw) });
    } catch { /* 저장소 사용 불가: 기본값 사용 */ }
  }, []);
  const set = (f: (p: Prefs) => Prefs) => setP((old) => {
    const next = f(old);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 무시 */ }
    return next;
  });
  return <Ctx.Provider value={{ p, set }}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const { p, set } = useContext(Ctx);
  return {
    p, set,
    isBm: (id: string) => p.bookmarks.includes(id),
    toggleBm: (id: string) => set((x) => ({ ...x, bookmarks: x.bookmarks.includes(id) ? x.bookmarks.filter((b) => b !== id) : [...x.bookmarks, id] })),
    addRecent: (q: string) => { q = q.trim(); if (q) set((x) => ({ ...x, recent: [q, ...x.recent.filter((r) => r !== q)].slice(0, 10) })); },
    setNote: (id: string, v: string) => set((x) => ({ ...x, notes: { ...x.notes, [id]: v } })),
  };
}
