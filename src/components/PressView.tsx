"use client";
import { useEffect, useMemo, useState } from "react";
import type { NewsResult, PressRelease, SourceState } from "@/lib/types";
import { extract } from "@/lib/text/keywords";
import { LINKS, naverNewsUrl } from "@/lib/links";
import { toneOf, Ext, getJson, Highlight, Icon, Notice, StateTag, useCopy, useToast } from "./ui";
import { usePrefs } from "./prefs";

interface Listing { state: SourceState; mode: "demo" | "live"; items: PressRelease[]; message: string; collectedAt?: string }
type Sel = Pick<PressRelease, "id" | "title" | "date" | "dept" | "sentences" | "attachments" | "origin" | "sourceUrl" | "license">;

const shift = (d: string, days: number) => {
  const [y, m, dd] = d.split("-").map(Number);
  const t = new Date(y, m - 1, dd + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

export default function PressView() {
  const { p, set, isBm, toggleBm, addRecent } = usePrefs();
  const toast = useToast();
  const [data, setData] = useState<Listing | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState(""); const [dept, setDept] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [kwFirst, setKwFirst] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const [newKw, setNewKw] = useState("");

  const load = () => getJson<Listing>("/api/press").then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  // 첫 수집 중이면 5초마다 다시 확인
  useEffect(() => {
    if (data?.state !== "collecting") return;
    const t = setTimeout(load, 5000);
    return () => clearTimeout(t);
  }, [data]);
  const refresh = async () => {
    try {
      const r = await getJson<{ started: boolean; message: string }>("/api/collect?kind=moe", { method: "POST" });
      toast(r.message);
      if (r.started) setTimeout(load, 8000);
    } catch (e) { toast((e as Error).message); }
    load();
  };

  const items = useMemo(() => {
    const hit = (x: PressRelease) => p.keywords.some((k) => (x.title + x.sentences.join(" ")).includes(k));
    const r = (data?.items ?? []).filter((x) => (!q || (x.title + x.sentences.join(" ")).includes(q)) && (!dept || x.dept === dept) && (!from || x.date >= from) && (!to || x.date <= to));
    return kwFirst ? [...r].sort((a, b) => Number(hit(b)) - Number(hit(a))) : r;
  }, [data, q, dept, from, to, kwFirst, p.keywords]);
  useEffect(() => { if (!sel && items[0]) setSel(items[0]); }, [items, sel]);
  const depts = [...new Set((data?.items ?? []).map((x) => x.dept))];

  return (
    <>
      {data?.mode === "demo" && <Notice tone="warn" title="DEMO 예시 자료">DATA_MODE=demo 로 실행 중이라 예시 목록을 보여줍니다(실제 자료 아님).</Notice>}
      {data?.mode === "live" && data.state !== "ok" && <Notice tone={toneOf(data.state)} title={data.state === "collecting" ? "데이터 수집 중" : data.state === "stale" ? "최근 수집 데이터 표시 중" : "외부 서비스 오류"}>{data.message} 원문은 <Ext href={LINKS.moePress}>교육부 보도자료 게시판</Ext>에서도 볼 수 있습니다.</Notice>}
      {err && <Notice tone="err" title="외부 서비스 오류">{err}</Notice>}
      <div className="bar">
        <input className="in grow" placeholder="제목·본문 키워드 검색" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => addRecent(q)} aria-label="보도자료 검색" />
        <input className="in" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작일" />
        <input className="in" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="종료일" />
        <select className="in" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="담당부서"><option value="">전체 부서</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
        <button className={`ib${kwFirst ? " on" : ""}`} onClick={() => setKwFirst((v) => !v)}><Icon n="star" />관심 키워드 우선</button>
        <button className="ib" onClick={() => { setQ(""); setDept(""); setFrom(""); setTo(""); }}>조건 초기화</button>
        <button className="ib" onClick={refresh}><Icon n="refresh" />새로고침</button>
        {data?.collectedAt && <span className="note">최근 수집 {new Date(data.collectedAt).toLocaleString("ko-KR")}</span>}
      </div>
      <div className="bar">
        <span className="note">관심 키워드</span>
        <div className="chips">
          {p.keywords.map((k) => <button className="chip" key={k} title="삭제" onClick={() => set((x) => ({ ...x, keywords: x.keywords.filter((y) => y !== k) }))}>{k} ×</button>)}
          <input className="in" style={{ minHeight: 28, width: 110, fontSize: 13 }} placeholder="+ 추가" value={newKw} aria-label="관심 키워드 추가"
            onChange={(e) => setNewKw(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newKw.trim()) { const v = newKw.trim(); set((x) => ({ ...x, keywords: x.keywords.includes(v) ? x.keywords : [...x.keywords, v] })); setNewKw(""); } }} />
        </div>
      </div>
      <div className="split">
        <section className="panel">
          <div className="ph"><h2>교육부 공식 보도자료</h2><span className="tag t5">교육부 공식 입장</span>{data && <StateTag s={data.state} />}<Ext className="ib" href={LINKS.moePress}><Icon n="ext" />게시판</Ext></div>
          <ul className="list">
            {!data && !err && <li className="empty">불러오는 중…</li>}
            {data && !items.length && <li className="empty">{data.items.length ? "검색 결과 없음 · 검색어나 기간을 바꿔 보세요" : "표시할 보도자료가 없습니다"}</li>}
            {items.map((x) => (
              <li key={x.id} className={`row${sel?.id === x.id ? " sel" : ""}`} tabIndex={0} onClick={() => setSel(x)} onKeyDown={(e) => e.key === "Enter" && setSel(x)}>
                <div className="rt">{isBm(x.id) && "★ "}<Highlight text={x.title} words={p.keywords} /></div>
                <div className="meta"><span>{x.date}</span><span>{x.dept}</span>{x.attachments.length > 0 && <span>첨부 {[...new Set(x.attachments.map((a) => a.type))].join(" · ")}</span>}{x.origin === "demo" && <span className="tag t5">{x.id}</span>}</div>
                {x.sentences[0] && <div className="ex"><Highlight text={x.sentences[0]} words={p.keywords} /></div>}
              </li>
            ))}
          </ul>
        </section>
        <NewsPanel sel={sel} onCustom={setSel} isBm={isBm} toggleBm={toggleBm} />
      </div>
    </>
  );
}

function NewsPanel({ sel, onCustom, isBm, toggleBm }: { sel: Sel | null; onCustom: (s: Sel) => void; isBm: (id: string) => boolean; toggleBm: (id: string) => void }) {
  const copy = useCopy();
  const x = useMemo(() => (sel ? extract(sel.title, sel.sentences.join(" ")) : null), [sel]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"sim" | "date">("sim");
  const [around, setAround] = useState(false);
  const [res, setRes] = useState<NewsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [ct, setCt] = useState(""); const [cd, setCd] = useState("");
  useEffect(() => { if (x) setQuery(x.queries[Math.min(2, x.queries.length - 1)].query); setRes(null); }, [x]);

  if (!sel || !x) return <section className="panel"><div className="empty">왼쪽에서 보도자료를 선택하세요</div></section>;
  const from = sel.date && around ? shift(sel.date, -7) : undefined;
  const until = sel.date && around ? shift(sel.date, 7) : undefined;
  const search = async (start = 1) => {
    setBusy(true);
    try {
      const qs = new URLSearchParams({ q: query, sort, start: String(start) });
      if (from && until) { qs.set("from", from); qs.set("until", until); }
      const r = await getJson<NewsResult>(`/api/news?${qs}`);
      setRes((old) => (start > 1 && old ? { ...r, articles: [...old.articles, ...r.articles] } : r));
    } catch (e) { setRes({ provider: "link_only", state: "error", message: (e as Error).message, articles: [], links: [] }); }
    setBusy(false);
  };
  const dot = (s?: string) => s?.replace(/-/g, ".");

  return (
    <section className="panel">
      <div className="ph"><h2>관련 언론 기사</h2><span className="tag t3">언론 보도·해석</span></div>
      <div className="pb">
        {sel.dept !== "직접 입력" && (
          <div className="fact">
            <small>선택한 교육부 보도자료 · {sel.date} · 게시 {sel.dept}{sel.origin === "demo" && " · DEMO"}</small>
            <b>{sel.title}</b>
            {sel.sentences.length > 0
              ? <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{sel.sentences.map((s) => <li key={s}>{s}</li>)}</ul>
              : <p className="note" style={{ margin: "6px 0 0" }}>게시판 본문에 요약 문장이 없습니다. 내용과 담당부서는 첨부 원문에서 확인하세요.</p>}
            {sel.attachments.some((a) => a.name) && <ul className="note" style={{ margin: "6px 0 0", paddingLeft: 18 }}>{sel.attachments.map((a) => <li key={a.name}>{a.name}</li>)}</ul>}
            <div className="bar" style={{ margin: "8px 0 0" }}>
              <Ext className="ib" href={sel.sourceUrl}><Icon n="ext" />원문</Ext>
              <button className="ib" onClick={() => toggleBm(sel.id)}><Icon n="star" />{isBm(sel.id) ? "북마크 해제" : "북마크"}</button>
              <button className="ib" onClick={() => copy(`교육부 보도자료, 「${sel.title}」, ${sel.date}, ${sel.sourceUrl}`)}><Icon n="copy" />출처 복사</button>
            </div>
            <small style={{ marginTop: 6 }}>주요 내용은 공식 게시판의 문구를 그대로 옮긴 것이며 생성형 AI 요약이 아닙니다. 첨부파일은 원문 페이지에서 받습니다.{sel.license && ` 출처: 교육부 · ${sel.license}`}</small>
          </div>
        )}
        <div className="sec">
          <h3><Icon n="search" />추출된 검색어 <span className="note">(조사·불용어 제거, 규칙 기반)</span></h3>
          <div className="chips" style={{ marginBottom: 8 }}>{x.queries.map((o) => <button key={o.kind} className={`chip${o.query === query ? " on" : ""}`} onClick={() => setQuery(o.query)}>{o.kind}: {o.query}</button>)}</div>
          <div className="bar" style={{ margin: 0 }}>
            <input className="in grow" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="검색어 수정" />
            <select className="in" value={sort} onChange={(e) => setSort(e.target.value as "sim" | "date")} aria-label="정렬"><option value="sim">관련도순</option><option value="date">최신순</option></select>
            {sel.date && <label style={{ display: "flex", gap: 6, alignItems: "center", margin: 0 }}><input type="checkbox" checked={around} onChange={(e) => setAround(e.target.checked)} />발표일 ±7일</label>}
          </div>
          <div className="bar" style={{ marginTop: 8 }}>
            <button className="ib pri" onClick={() => search()} disabled={busy || !query}><Icon n="search" />{busy ? "검색 중…" : "관련 기사 검색"}</button>
            <Ext className="ib" href={naverNewsUrl(query, sort === "date" ? "1" : "0", dot(from), dot(until))}><Icon n="ext" />네이버 뉴스에서 직접 보기</Ext>
            <button className="ib" onClick={() => copy(query)}><Icon n="copy" />검색어 복사</button>
            <Ext className="ib" href={LINKS.bigkinds}><Icon n="ext" />빅카인즈에서 직접 보기</Ext>
          </div>
          {around && <p className="note">기간 조건은 네이버 뉴스 검색페이지와 빅카인즈 API에만 적용됩니다. 네이버 뉴스 검색 API는 기간 조건을 지원하지 않습니다.</p>}
        </div>
        {res && (
          <div className="sec">
            <h3>검색 결과 <StateTag s={res.state} /></h3>
            <p className="note" style={{ marginTop: 0 }}>{res.message}</p>
            {res.articles.length > 0 && (
              <div className="panel">
                {res.articles.map((a, i) => (
                  <div className="art" key={a.url + i}>
                    <Ext href={a.url}><b>{a.title}</b></Ext>
                    <div className="meta"><span>{a.press ?? "언론사 미표시"}</span><span>{a.date ?? ""}</span><span>출처: {a.provider === "naver" ? "네이버 뉴스 검색 API" : "빅카인즈"}</span></div>
                    <div className="ex">{a.description}</div>
                  </div>
                ))}
                <div className="pb"><button className="ib" onClick={() => search(res.articles.length + 1)} disabled={busy}>결과 더 보기</button></div>
              </div>
            )}
            {!res.articles.length && <div className="bar">{res.links.map((l) => <Ext key={l.url} className="ib" href={l.url}><Icon n="ext" />{l.label}</Ext>)}</div>}
            <p className="note">같은 키워드가 들어간 기사라도 동일 정책의 후속 기사로 단정하지 않습니다. 기사 전문은 저장하지 않습니다.</p>
          </div>
        )}
        <div className="sec">
          <h3>보도자료 제목 직접 입력</h3>
          <div className="bar" style={{ margin: 0 }}>
            <input className="in grow" placeholder="실제 교육부 보도자료 제목을 붙여 넣기" value={ct} onChange={(e) => setCt(e.target.value)} aria-label="보도자료 제목 직접 입력" />
            <input className="in" type="date" value={cd} onChange={(e) => setCd(e.target.value)} aria-label="발표일" />
            <button className="ib" disabled={!ct.trim()} onClick={() => onCustom({ id: "custom", title: ct.trim(), date: cd, dept: "직접 입력", sentences: [], attachments: [], origin: "official", sourceUrl: LINKS.moePress })}>검색어 만들기</button>
          </div>
        </div>
      </div>
    </section>
  );
}
