"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, ToastProvider } from "./ui";
import { PrefsProvider, usePrefs } from "./prefs";

export const MENU = [
  { href: "/press", label: "교육부 보도자료", icon: "news", color: "#2c5ea8", group: "메인" },
  { href: "/iris", label: "IRIS 공고 조회", icon: "flask", color: "#0f7b8a", group: "공고 관리" },
  { href: "/nrf", label: "한국연구재단 사업 조회", icon: "award", color: "#5a52b0", group: "공고 관리" },
  { href: "/events", label: "대학 교육혁신 행사", icon: "calendar", color: "#7a4a78", group: "대학 행사" },
  { href: "/law", label: "법령·규정 통합 검색", icon: "scale", color: "#8a5a14", group: "법령·규정" },
  { href: "/stats", label: "통계자료 검색 및 추천", icon: "chart", color: "#2f7d4f", group: "통계·데이터" },
];
const EXTRA = [
  { href: "/status", label: "데이터 연계 상태", group: "" },
  { href: "/settings", label: "환경설정", group: "" },
];

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { p, set } = usePrefs();
  const [col, setCol] = useState(false);
  const [mopen, setMopen] = useState(false);
  const cur = [...MENU, ...EXTRA].find((m) => path.startsWith(m.href)) ?? MENU[0];
  const color = MENU.find((m) => m.href === cur.href)?.color ?? "#2c5ea8";

  useEffect(() => {
    const r = document.documentElement;
    if (p.theme) r.dataset.theme = p.theme; else delete r.dataset.theme;
    document.title = `${cur.label} · ${p.siteName}`;
  }, [p.theme, p.siteName, cur.label]);
  useEffect(() => setMopen(false), [path]);

  const [sysDark, setSysDark] = useState(false);
  useEffect(() => setSysDark(matchMedia("(prefers-color-scheme: dark)").matches), []);
  const dark = p.theme === "dark" || (!p.theme && sysDark);
  let g = "";
  return (
    <div className={`app${col ? " col" : ""}${mopen ? " mopen" : ""}`} style={{ ["--pt" as string]: color }}>
      <aside className="side" aria-label="주 메뉴">
        <div className="brand"><span className="logo">{(p.siteName[0] ?? "E").toUpperCase()}</span><div><b>{p.siteName}</b><small>{p.siteSub}</small></div></div>
        <nav className="nav">
          {MENU.map((m) => {
            const head = m.group !== g ? ((g = m.group), <div className="grp" key={`g-${m.group}`}>{m.group}</div>) : null;
            return [head, <Link key={m.href} href={m.href} aria-current={path.startsWith(m.href) ? "page" : undefined} style={{ ["--c" as string]: m.color }}><Icon n={m.icon} /><span>{m.label}</span></Link>];
          })}
        </nav>
        <div className="sfoot">
          <Link href="/status" aria-current={path.startsWith("/status") ? "page" : undefined}><Icon n="act" /><span>데이터 연계 상태</span></Link>
          <Link href="/settings" aria-current={path.startsWith("/settings") ? "page" : undefined}><Icon n="set" /><span>환경설정</span></Link>
          <button type="button" onClick={() => set((x) => ({ ...x, theme: dark ? "light" : "dark" }))}><Icon n="moon" /><span>{dark ? "라이트 모드" : "다크 모드"}</span></button>
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <button className="ib menu-btn" onClick={() => setMopen((v) => !v)} aria-label="메뉴 열기"><Icon n="menu" /></button>
          <button className="ib colbtn" onClick={() => setCol((v) => !v)} aria-label="사이드바 접기/펼치기"><Icon n="side" /></button>
          <h1>{cur.label}{cur.group && <small>{cur.group}</small>}</h1>
        </header>
        <main className="content" id="main">{children}</main>
      </div>
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  return <PrefsProvider><ToastProvider><Frame>{children}</Frame></ToastProvider></PrefsProvider>;
}
