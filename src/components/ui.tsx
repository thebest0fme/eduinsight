"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { STATE_LABEL, type SourceState } from "@/lib/types";
import { IS_STATIC, staticApi } from "@/lib/staticApi";

/** Lucide 아이콘 경로(선형, 일관 스타일)를 인라인으로 사용 — 외부 의존성 없음 */
const PATHS: Record<string, string> = {
  news: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9c0-1.1.9-2 2-2h2M18 14h-8M15 18h-5M10 6h8v4h-8z",
  flask: "M10 2v7.5L4.5 19A2 2 0 0 0 6.3 22h11.4a2 2 0 0 0 1.8-3L14 9.5V2M8.5 2h7M7 16h10",
  award: "M15.5 12.9 17 22l-5-3-5 3 1.5-9.1M12 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  scale: "m16 16 3-8 3 8c-.9.6-1.9 1-3 1s-2.1-.4-3-1zM2 16l3-8 3 8c-.9.6-1.9 1-3 1s-2.1-.4-3-1zM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2",
  chart: "M3 3v18h18M18 17V9M13 17V5M8 17v-3",
  clipboard: "M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1zM8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M9 12h6M9 16h4",
  calendar:"M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18",
  act: "M22 12h-4l-3 9L9 3l-3 9H2",
  set: "M20 7h-9M14 17H5M17 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
  menu: "M4 6h16M4 12h16M4 18h16",
  side: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18",
  x: "M18 6 6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  ext: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  copy: "M11 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
  star: "m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM21 21l-4.3-4.3",
  refresh: "M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5",
  alert: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 8v4M12 16h.01",
  print: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
};
export function Icon({ n }: { n: keyof typeof PATHS | string }) {
  return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n] ?? ""} /></svg>;
}

const STATE_CLASS: Record<SourceState, string> = {
  ok: "s-ok", collecting: "t4", empty: "s-mut", key_required: "s-err", approval_required: "s-warn",
  error: "s-err", quota_exceeded: "s-err", link_only: "s-info", stale: "s-warn",
};
export function StateTag({ s }: { s: SourceState }) {
  return <span className={`tag ${STATE_CLASS[s]}`}>{STATE_LABEL[s]}</span>;
}

/** 상태 안내. tone: info(기본·중립) / warn(최근 자료·DEMO 등 주의) / err(오류) */
export function Notice({ title, children, tone = "info" }: { title: string; children: ReactNode; tone?: "info" | "warn" | "err" }) {
  return <div className={`notice${tone === "info" ? "" : " " + tone}`} role={tone === "err" ? "alert" : "note"}><Icon n="alert" /><div><b>{title}</b>&nbsp;&nbsp;{children}</div></div>;
}

/** 수집·판단 기준처럼 긴 설명: 접어 두고 필요할 때 펼친다 */
export function Explain({ summary = "수집·판단 기준 보기", children }: { summary?: string; children: ReactNode }) {
  return <details className="explain"><summary>{summary}</summary><div>{children}</div></details>;
}

/** 자료 상태에 맞는 안내 톤 */
export const toneOf = (state?: string): "info" | "warn" | "err" =>
  state === "error" || state === "quota_exceeded" ? "err" : state === "stale" || state === "key_required" || state === "approval_required" ? "warn" : "info";

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ph"><h2>{title}</h2><button className="ib" onClick={() => print()}><Icon n="print" />인쇄</button><button className="ib" onClick={onClose} aria-label="닫기" autoFocus><Icon n="x" /></button></div>
        <div className="pb">{children}</div>
      </aside>
    </>
  );
}

const ToastCtx = createContext<(m: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const show = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg((x) => (x === m ? "" : x)), 1800);
  }, []);
  return <ToastCtx.Provider value={show}>{children}{msg && <div className="toast" role="status">{msg}</div>}</ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);

export function useCopy() {
  const toast = useToast();
  return async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast("복사했습니다"); }
    catch { toast("복사가 차단되었습니다. 직접 선택해 복사하세요"); }
  };
}

/** 외부 공식 사이트 링크: 항상 새 탭 */
export function Ext({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}

/** 관심 키워드 강조 (React 텍스트 노드로만 렌더링해 XSS 방지) */
export function Highlight({ text, words }: { text: string; words: string[] }) {
  const ws = words.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return <>{text.split(re).map((p, i) => (ws.includes(p) ? <mark key={i}>{p}</mark> : p))}</>;
}

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  if (IS_STATIC) return (await staticApi(url, init)) as T;
  const r = await fetch(url, init);
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error ?? `요청 실패(${r.status})`);
  return j as T;
}

/** 오늘(로컬) 기준 D-Day */
export function dday(endAt: string): string {
  const [y, m, d] = endAt.split("-").map(Number);
  const t = new Date(); const t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const n = Math.round((new Date(y, m - 1, d).getTime() - t0.getTime()) / 864e5);
  return n === 0 ? "D-Day" : n > 0 ? `D-${n}` : `마감 ${-n}일 경과`;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
}
