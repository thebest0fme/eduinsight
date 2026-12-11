"use client";
import { useEffect, useMemo, useState } from "react";
import { FLAGSHIP, REGIONS, TOPICS } from "@/config/univEvents";
import { matchesKeyword } from "@/lib/engine/events";
import type { SourceState } from "@/lib/types";
import { Explain, toneOf, dday, Drawer, Ext, getJson, Highlight, Icon, Notice, StateTag, toCsv, useCopy, useToast } from "./ui";
import { usePrefs } from "./prefs";

type Openness = "외부 공개" | "확인 필요" | "학내 대상";
interface Ev {
  id: string; univ: string; region: string; group?: "대학" | "협의체"; source?: "board" | "news"; fromInnov?: boolean; board: string; boardUrl: string; title: string; url: string;
  postedAt: string; eventDate?: string; types: string[]; topics: string[]; openness: Openness;
  openEvidence: string[]; closedEvidence: string[]; excerpt?: string; detailFetched: boolean;
}
interface BoardResult { univ: string; region: string; group?: string; kind?: string; label: string; url: string; ok: boolean; rows: number; matched: number; error?: string }

/** 지역 필터: "" 전체, "@대학", "@협의체", "@거점", "@언론", "@게시판", 또는 시도 이름 */
function inRegion(e: Ev, f: string) {
  if (!f) return true;
  if (f === "@언론") return e.source === "news";
  if (f === "@게시판") return e.source !== "news";
  if (f === "@대학") return e.group !== "협의체";
  if (f === "@협의체") return e.group === "협의체";
  if (f === "@거점") return FLAGSHIP.includes(e.univ);
  return e.region === f;
}
interface Res {
  state: SourceState; mode: string; items: Ev[]; message: string; collectedAt?: string;
  boards: BoardResult[] | null; uncovered: { univ: string; region: string; reason: string }[];
}

const OPEN_CLASS: Record<Openness, string> = { "외부 공개": "s-ok", "확인 필요": "s-warn", "학내 대상": "t5" };
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const daysAgo = (n: number) => { const t = new Date(Date.now() - n * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };

/** 행사에 맞는 내 주제어 (제목 + 본문 발췌에서 찾음) */
const kwHits = (e: Ev, kws: string[]) => kws.filter((k) => matchesKeyword(`${e.title} ${e.excerpt ?? ""}`, k));
/** 주제 필터 값: 기본 주제 이름 또는 "kw:" + 내 주제어 */
const KW = "kw:";

export default function EventsView() {
  const { p, set, isBm } = usePrefs();
  const copy = useCopy();
  const toast = useToast();
  const [r, setR] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<Set<Openness>>(new Set(["외부 공개", "확인 필요"]));
  const [region, setRegion] = useState("");
  const [topic, setTopic] = useState("");
  const [when, setWhen] = useState<"upcoming" | "all">("upcoming");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"event" | "posted">("event");
  const [sel, setSel] = useState<Ev | null>(null);
  const [kwIn, setKwIn] = useState("");
  const myKw = p.eventKeywords ?? [];

  const addKw = () => {
    const parts = kwIn.split(",").map((s) => s.trim()).filter((s) => s.length >= 2 && !myKw.includes(s));
    if (!parts.length) { toast("두 글자 이상 입력하세요(쉼표로 여러 개)"); return; }
    set((x) => ({ ...x, eventKeywords: [...(x.eventKeywords ?? []), ...parts] }));
    setKwIn("");
  };
  const removeKw = (k: string) => {
    set((x) => ({ ...x, eventKeywords: (x.eventKeywords ?? []).filter((y) => y !== k) }));
    if (topic === KW + k) setTopic("");
  };

  const load = () => getJson<Res>("/api/events").then((d) => { setR(d); setErr(""); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (r?.state !== "collecting") return;
    const t = setTimeout(load, 6000);
    return () => clearTimeout(t);
  }, [r]);

  // 기본 주제에 맞는 행사 + 내 주제어에 맞는 행사(기본 주제 밖의 후보 포함)
  const withKw = useMemo(() => (r?.items ?? []).map((e) => ({ ...e, kw: kwHits(e, myKw) }))
    .filter((e) => e.topics.length > 0 || e.kw.length > 0), [r, myKw]);
  const base = useMemo(() => withKw.filter((e) =>
    inRegion(e, region) &&
    (!topic || (topic.startsWith(KW) ? e.kw.includes(topic.slice(KW.length)) : e.topics.includes(topic))) &&
    (!q || (e.title + e.univ + (e.excerpt ?? "")).includes(q)) &&
    (when === "all" || (e.eventDate ? e.eventDate >= today() : e.postedAt >= daysAgo(30)))), [withKw, region, topic, q, when]);
  const rows = useMemo(() => base.filter((e) => open.has(e.openness)).sort((a, b) => sort === "posted"
    ? b.postedAt.localeCompare(a.postedAt)
    : (a.eventDate ?? "9999").localeCompare(b.eventDate ?? "9999") || b.postedAt.localeCompare(a.postedAt)), [base, open, sort]);
  const count = (o: Openness) => base.filter((e) => e.openness === o).length;
  const uncovered = useMemo(() => new Set((r?.uncovered ?? []).map((u) => u.univ)), [r]);
  const toggle = (o: Openness) => setOpen((s) => { const n = new Set(s); if (n.has(o)) n.delete(o); else n.add(o); return n; });

  const refresh = async () => {
    try { const x = await getJson<{ started: boolean; message: string }>("/api/collect?kind=univ", { method: "POST" }); toast(x.message); if (x.started) setTimeout(load, 30000); }
    catch (e) { toast((e as Error).message); }
  };

  return (
    <>
      <Explain>전국 4년제 대학(대교협 회원대학)의 공지·행사 게시판과 교수학습센터·교육혁신원 등 교육혁신 담당 부서 게시판, 그리고 한국대학교육협의회·한국사학진흥재단·한국교양기초교육원 등 협의체 게시판에서 <b>교육혁신·대학혁신(행정혁신 포함)</b>을 다루는 외부 공개 행사를 찾습니다. 게시판에 직접 접속하지 못하는 대학·부서는 <b>교육 전문 언론 보도</b>(RSS의 제목·요약)로 보완하고 “언론 보도”로 표시합니다. 같은 행사가 게시판과 보도에 모두 있으면 게시판 원문을 남깁니다. 제목에 행사 형태(포럼·컨퍼런스·워크숍·세미나·성과공유회·페어 등)와 주제(수업·교수법 혁신, 교육과정 혁신, 전공설계·학사 유연화, 교육혁신·대학혁신, 대학행정 혁신)가 모두 있어야 하며, 조직명은 기준으로 쓰지 않습니다. <b>내 주제어:</b> 기본 주제 밖의 행사도 주제어를 추가하면 함께 보입니다(제목·본문 발췌에서 찾음, 이 브라우저에만 저장). 주제어가 여러 단어면 모두 들어 있는 행사를 찾고, “유연한 교육과정”은 “교육과정 유연화”도 찾습니다. 단, 제목에 행사 형태가 있는 글만 대상입니다. <b>제외:</b> 대상이 그 학교 구성원으로 한정된 행사, 학내 시상·기념 행사, AI 등 역량 함양 교육(자격·활용 교육·실습), 학생 대상 프로그램. 본문에 “누구나”, “타 대학”, “관심 있는 교수” 같은 문구가 있으면 “외부 공개”, 근거가 없으면 “확인 필요”로 표시합니다.</Explain>
      {r && r.state !== "ok" && <Notice tone={toneOf(r.state)} title={r.state === "collecting" ? "데이터 수집 중" : r.state === "stale" ? "최근 수집 데이터 표시 중" : "안내"}>{r.message}</Notice>}
      {err && <Notice tone="err" title="오류">{err}</Notice>}

      <div className="counts">
        {(["외부 공개", "확인 필요"] as Openness[]).map((o) => (
          <button key={o} className={`cnt${open.has(o) ? " on" : ""}`} onClick={() => toggle(o)} aria-pressed={open.has(o)}>
            <b className={OPEN_CLASS[o]}>{count(o)}</b><span>{o === "외부 공개" ? "외부 공개 (본문 근거 있음)" : "공개 여부 확인 필요"}</span>
          </button>
        ))}
      </div>

      <div className="bar">
        <input className="in grow" placeholder="행사명·대학·내용 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="행사 검색" />
        <select className="in" value={region} onChange={(e) => setRegion(e.target.value)} aria-label="지역·구분">
          <option value="">전국 대학 + 협의체 + 언론 보도</option><option value="@게시판">게시판 원문만</option><option value="@언론">언론 보도만</option><option value="@대학">대학만</option><option value="@협의체">협의체만</option><option value="@거점">거점국립대</option>
          <optgroup label="지역">{REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}</optgroup>
        </select>
        <select className="in" value={when} onChange={(e) => setWhen(e.target.value as "upcoming" | "all")} aria-label="기간"><option value="upcoming">다가오는 행사</option><option value="all">최근 120일 전체</option></select>
        <select className="in" value={sort} onChange={(e) => setSort(e.target.value as "event" | "posted")} aria-label="정렬"><option value="event">행사일 순</option><option value="posted">게시일 최신순</option></select>
        <button className="ib" onClick={() => copy(toCsv([["대학", "게시판", "행사명", "게시일", "행사일", "공개 여부", "주제", "내 주제어", "원문"], ...rows.map((e) => [e.univ, e.board, e.title, e.postedAt, e.eventDate ?? "", e.openness, e.topics.join("/"), e.kw.join("/"), e.url])]))}><Icon n="copy" />CSV 복사</button>
        <button className="ib" onClick={refresh}><Icon n="refresh" />새로고침</button>
        {r?.collectedAt && <span className="note">최근 수집 {new Date(r.collectedAt).toLocaleString("ko-KR")}</span>}
      </div>
      <div className="bar"><span className="note">주제</span><div className="chips">
        <button className={`chip${!topic ? " on" : ""}`} onClick={() => setTopic("")}>전체</button>
        {TOPICS.map((t) => <button key={t.name} className={`chip${topic === t.name ? " on" : ""}`} onClick={() => setTopic(topic === t.name ? "" : t.name)}>{t.name}</button>)}
      </div></div>
      <div className="bar"><span className="note">내 주제어</span><div className="chips">
        {myKw.map((k) => (
          <span key={k} className={`chip${topic === KW + k ? " on" : ""}`}>
            <button type="button" onClick={() => setTopic(topic === KW + k ? "" : KW + k)} style={{ all: "unset", cursor: "pointer" }}>{k}</button>
            <button type="button" onClick={() => removeKw(k)} aria-label={`주제어 ${k} 삭제`} title="삭제" style={{ all: "unset", cursor: "pointer", opacity: .7 }}>×</button>
          </span>
        ))}
        {!myKw.length && <span className="note">기본 주제 밖의 행사를 찾으려면 주제어를 추가하세요. 예) 학생 성공, 교양교육, 원격교육, 평생교육</span>}
      </div>
        <input className="in" style={{ width: 200 }} placeholder="주제어 추가 (쉼표로 여러 개)" value={kwIn} onChange={(e) => setKwIn(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addKw()} aria-label="주제어 추가" />
        <button className="ib" onClick={addKw}><Icon n="plus" />추가</button>
      </div>

      <section className="panel">
        <div className="ph"><h2>교육혁신 관련 행사</h2>{r && <StateTag s={r.state} />}<span className="note">{rows.length}건</span></div>
        <ul className="list">
          {!r && !err && <li className="empty">불러오는 중…</li>}
          {r && !rows.length && <li className="empty">조건에 맞는 행사가 없습니다 · 기간을 “최근 120일 전체”로 바꾸거나 주제 필터를 풀어 보세요. 교육혁신 행사는 학기 말·학기 초에 몰리는 편입니다.</li>}
          {rows.map((e) => (
            <li key={e.id} className="row" tabIndex={0} onClick={() => setSel(e)} onKeyDown={(k) => k.key === "Enter" && setSel(e)}>
              <div className="chips">
                <span className={`tag ${OPEN_CLASS[e.openness]}`}>{e.openness}</span>
                {e.types.map((t) => <span key={t} className="tag t4">{t}</span>)}
                {e.topics.map((t) => <span key={t} className="tag t3">{t}</span>)}
                {e.kw.map((k) => <span key={"kw" + k} className="tag t5">주제어: {k}</span>)}
                {e.source === "news" && <span className="tag t5">언론 보도</span>}
                {e.source === "news" && uncovered.has(e.univ) && <span className="tag t5">게시판 미연결 대학</span>}
              </div>
              <div className="rt">{isBm(e.id) && "★ "}<Highlight text={e.title} words={p.keywords} /></div>
              <div className="meta">
                <span><b>{e.univ}</b> · {e.board}{e.source === "news" ? " 보도" : ""}</span><span>{e.source === "news" ? "보도" : "게시"} {e.postedAt}</span>
                {e.eventDate ? <span className="dd">행사 {e.eventDate} ({dday(e.eventDate)})</span> : <span>행사일 원문 확인</span>}
                <span>{e.group === "협의체" ? "협의체" : e.region}</span>
                {e.fromInnov && e.group !== "협의체" && <span className="tag t3">교육혁신 부서</span>}
              </div>
              {e.excerpt && <div className="ex">{e.excerpt}</div>}
            </li>
          ))}
        </ul>
      </section>

      <Coverage r={r} />
      {sel && <EventDrawer e={sel} onClose={() => setSel(null)} />}
    </>
  );
}

function EventDrawer({ e, onClose }: { e: Ev; onClose: () => void }) {
  const { p, isBm, toggleBm, setNote } = usePrefs();
  const copy = useCopy();
  const news = e.source === "news";
  return (
    <Drawer title={e.title} onClose={onClose}>
      <div className="chips">
        <span className={`tag ${OPEN_CLASS[e.openness]}`}>{e.openness}</span>
        {e.types.map((t) => <span key={t} className="tag t4">{t}</span>)}
        {e.topics.map((t) => <span key={t} className="tag t3">{t}</span>)}
      </div>
      <div className="sec"><h3>{news ? "보도 정보" : "게시 정보"}</h3>
        <div className="fact"><small>{news ? "교육 전문 언론 보도에서 확인된 사실 (대학 원문 아님)" : "대학 게시판에서 확인된 사실"}</small>
          <dl className="kv">
            <dt>{news ? "보도된 기관" : e.group === "협의체" ? "게시 기관" : "게시 대학"}</dt><dd>{e.univ} ({e.group === "협의체" ? "협의체" : e.region}{FLAGSHIP.includes(e.univ) ? " · 거점국립대" : ""})</dd>
            <dt>{news ? "보도 매체" : "게시판"}</dt><dd><Ext href={e.boardUrl}>{e.board} ↗</Ext></dd>
            <dt>{news ? "보도일" : "게시일"}</dt><dd>{e.postedAt}</dd>
            <dt>행사일</dt><dd>{e.eventDate ? `${e.eventDate} (${dday(e.eventDate)}) · ${news ? "기사 요약" : "본문"}에서 찾은 날짜` : "원문 확인 필요"}</dd>
            {e.excerpt && <><dt>{news ? "기사 요약" : "본문 발췌"}</dt><dd>{e.excerpt}</dd></>}
          </dl>
        </div>
        {news && <p className="note">기사 제목과 RSS 요약만으로 분류했습니다(기사 본문은 읽지 않음). 보도 시점에 이미 끝난 행사일 수 있고, 기관 이름은 제목에서 찾은 것이라 틀릴 수 있습니다. 일시·참가 대상은 기사와 대학 원문에서 확인하세요.</p>}
      </div>
      <div className="sec"><h3>공개 여부 판단 근거</h3>
        <div className="rec"><small>시스템 판단 (본문 문구 기준)</small>
          {e.openEvidence.length > 0 && <div>외부 공개 문구: {e.openEvidence.map((x) => <mark key={x} style={{ marginRight: 4 }}>{x}</mark>)}</div>}
          {e.closedEvidence.length > 0 && <div>학내 한정 문구: {e.closedEvidence.map((x) => <mark key={x} style={{ marginRight: 4 }}>{x}</mark>)}</div>}
          {!e.openEvidence.length && !e.closedEvidence.length && <div>{news ? "언론 보도는 참가 대상을 판단할 근거가 아니어서 공개 여부를 정하지 않았습니다." : e.detailFetched ? "본문에서 대상 관련 문구를 찾지 못했습니다." : "이 게시판은 상세 페이지 주소를 알 수 없어 제목으로만 분류했습니다."} 참가 대상은 원문에서 확인하세요.</div>}
        </div>
        <p className="note">게시 대학이 다른 기관의 행사를 안내하는 글일 수 있습니다. 주최·주관 기관과 참가 자격은 원문에서 확인하세요.</p>
      </div>
      <div className="sec"><h3>개인 메모 <span className="note">(이 브라우저에만 저장)</span></h3>
        <textarea className="in" value={p.notes[e.id] ?? ""} onChange={(x) => setNote(e.id, x.target.value)} aria-label="개인 메모" /></div>
      <div className="bar" style={{ marginTop: 10 }}>
        <Ext className="ib pri" href={e.url}><Icon n="ext" />원문 보기</Ext>
        <button className="ib" onClick={() => toggleBm(e.id)}><Icon n="star" />{isBm(e.id) ? "북마크 해제" : "관심 행사 저장"}</button>
        <button className="ib" onClick={() => copy(`${e.univ}, 「${e.title}」, 게시 ${e.postedAt}${e.eventDate ? `, 행사 ${e.eventDate}` : ""}, ${e.url}`)}><Icon n="copy" />출처 복사</button>
      </div>
    </Drawer>
  );
}

function Coverage({ r }: { r: Res | null }) {
  if (!r) return null;
  const ok = (r.boards ?? []).filter((b) => b.ok);
  const univs = new Set(ok.filter((b) => b.group === "대학" || !b.group).map((b) => b.univ));
  const innov = new Set(ok.filter((b) => (b.group === "대학" || !b.group) && b.kind === "innov").map((b) => b.univ));
  const assoc = new Set(ok.filter((b) => b.group === "협의체").map((b) => b.univ));
  const press = ok.filter((b) => b.group === "언론").length;
  return (
    <details className="panel" style={{ marginTop: 14 }}>
      <summary className="ph" style={{ cursor: "pointer" }}><h2>수집 범위</h2><span className="note">대학 {univs.size}곳(교육혁신 부서 게시판 {innov.size}곳) · 협의체 {assoc.size}곳 · 게시판 {ok.length - press}개 · 언론 {press}곳 · 미연결 {r.uncovered.length}곳 (눌러서 보기)</span></summary>
      <div className="pb">
        {r.boards && (
          <div className="scroll"><table className="stack">
            <thead><tr><th>대학</th><th>게시판</th><th>상태</th><th>최근 글</th><th>선별</th></tr></thead>
            <tbody>{r.boards.map((b) => (
              <tr key={b.url}><td data-l="대학">{b.univ} <span className="note">{b.group === "협의체" || b.group === "언론" ? b.group : b.region}</span></td><td data-l="게시판"><Ext href={b.url}>{b.label} ↗</Ext>{b.kind === "innov" && b.group !== "협의체" && <span className="tag t3" style={{ marginLeft: 4 }}>교육혁신 부서</span>}</td>
                <td data-l="상태">{b.ok ? <span className="tag s-ok">접속</span> : <span className="tag s-err" title={b.error}>실패</span>}</td><td data-l="최근 글">{b.rows}</td><td data-l="선별">{b.matched}</td></tr>
            ))}</tbody>
          </table></div>
        )}
        <h3 style={{ fontSize: 14, margin: "14px 0 6px" }}>수집하지 못하는 대학</h3>
        <div className="scroll"><table className="stack">
          <thead><tr><th>대학</th><th>구분</th><th>사유</th></tr></thead>
          <tbody>{r.uncovered.map((u) => <tr key={u.univ}><td data-l="대학">{u.univ}</td><td data-l="구분">{u.region}</td><td data-l="사유">{u.reason}</td></tr>)}</tbody>
        </table></div>
        <p className="note">robots.txt가 막은 게시판은 수집하지 않습니다. 여기 있는 대학·부서의 행사는 교육 전문 언론(한국대학신문·교수신문·유니프레스·베리타스알파·에듀프레스·교육플러스) 보도로 보완하며, 화면에 “언론 보도”로 표시합니다. 게시판 추가는 src/config/univEvents.ts의 MANUAL_BOARDS, 언론사 추가는 NEWS_FEEDS에 한 줄을 넣으면 됩니다.</p>
      </div>
    </details>
  );
}
