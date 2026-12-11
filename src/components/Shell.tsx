"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, ToastProvider } from "./ui";
import { PrefsProvider, usePrefs } from "./prefs";
import { SITE } from "@/config/site";

// color: 메뉴별 포인트 색(선택 표시·탭 밑줄에만 쓰임). desc: 페이지 머리말 설명
export const MENU = [
  { href: "/press", label: "교육부 보도자료", icon: "news", color: "#5b8def", group: "메인", desc: "교육부 공식 보도자료와 관련 언론 보도를 함께 살펴봅니다." },
  { href: "/moebiz", label: "교육부 사업 공고 조회", icon: "clipboard", color: "#f07c6a", group: "공고 관리", desc: "교육부 사업공고 게시판의 공모·모집 공고를 방송대 참여 가능성에 따라 분류합니다." },
  { href: "/nrf", label: "한국연구재단 사업 조회", icon: "award", color: "#8b7cf0", group: "공고 관리", desc: "한국연구재단이 전문기관인 R&D 공고를 참여 가능성에 따라 분류합니다." },
  { href: "/iris", label: "IRIS 공고 조회", icon: "flask", color: "#2bb3a3", group: "공고 관리", desc: "범부처통합연구지원시스템 공고를 방송대 참여 가능성에 따라 분류합니다." },
  { href: "/events", label: "대학 교육혁신 행사", icon: "calendar", color: "#d982c8", group: "대학 행사", desc: "전국 대학과 고등교육 협의체의 교육혁신·대학혁신 행사를 모아 봅니다." },
  { href: "/law", label: "법령·규정 통합 검색", icon: "scale", color: "#e0a34a", group: "법령·규정", desc: "대학 업무 주제와 관련된 법령·규정을 찾고 공식 원문으로 연결합니다." },
  { href: "/stats", label: "통계자료 검색 및 추천", icon: "chart", color: "#4cc38a", group: "통계·데이터", desc: "연구 주제에 맞는 공식 통계지표와 탐색 경로를 추천합니다." },
];
const EXTRA = [
  { href: "/status", label: "데이터 연계 상태", group: "", desc: "자료 출처별 연결 방식과 최근 수집 상태입니다.", color: "#5b8def" },
  { href: "/settings", label: "환경설정", group: "", desc: "이 브라우저에만 저장되는 개인 설정입니다.", color: "#5b8def" },
];

/** 로고 글자: 영문 이름은 대문자 두 글자(EduInsight → EI), 한글 이름은 첫 글자 */
function logoText(name: string) {
  const caps = name.match(/[A-Z]/g);
  if (caps && caps.length >= 2) return caps.slice(0, 2).join("");
  return (name[0] ?? "E").toUpperCase();
}

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { p, set } = usePrefs();
  const [col, setCol] = useState(false);
  const [mopen, setMopen] = useState(false);
  const cur = [...MENU, ...EXTRA].find((m) => path.startsWith(m.href)) ?? MENU[0];
  const color = cur.color;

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
    <div className={`app${col ? " col" : ""}${mopen ? " mopen" : ""}`}>
      <aside className="side" aria-label="주 메뉴">
        <div className="brand"><span className="logo" aria-hidden="true">{logoText(p.siteName)}</span><div><b>{p.siteName}</b><small>{p.siteSub}</small></div></div>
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
          <nav className="crumb" aria-label="현재 위치">
            <span>{p.siteName}</span><span className="sep">/</span>
            {cur.group && <><span>{cur.group}</span><span className="sep">/</span></>}
            <b>{cur.label}</b>
          </nav>
        </header>
        <main className="content" id="main" style={{ ["--pt" as string]: color }}>
          <div className="page-head"><div className="grow"><h1>{cur.label}</h1><p>{cur.desc}</p></div></div>
          {children}
          <footer className="site-foot">
            <span><b>{p.siteName}</b> {p.siteSub}</span>
            <span>제작 {SITE.maker}</span>
            <span>공식 기관의 공개 자료를 수집·분류해 보여주며, 판단의 근거는 각 원문에서 확인하세요.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  return <PrefsProvider><ToastProvider><Frame>{children}</Frame></ToastProvider></PrefsProvider>;
}
