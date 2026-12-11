"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CLASS_LABEL, REVIEW_STATES, type ClassNo } from "@/config/classification";
import type { Analysis } from "@/lib/engine/classify";
import type { Announcement, SourceState } from "@/lib/types";
import { LINKS } from "@/lib/links";
import AnalysisView from "./AnalysisView";
import { IS_STATIC } from "@/lib/staticApi";
import { Explain, toneOf, dday, Drawer, Ext, getJson, Highlight, Icon, Notice, StateTag, toCsv, useCopy, useToast } from "./ui";
import { usePrefs } from "./prefs";

interface Review { state: string; confirmedOrg?: string; confirmedAt?: string; basis?: string; document?: string; updatedAt: string }
type Item = Announcement & { analysis: Analysis; review: Review | null };
interface Listing { state: SourceState; mode: "demo" | "live"; items: Item[]; message: string; collectedAt?: string }

const SRC = {
  moe: { name: "교육부 사업공고", url: LINKS.moeBiz },
  iris: { name: "IRIS 범부처통합연구지원시스템", url: LINKS.iris },
  nrf: { name: "한국연구재단", url: LINKS.nrf },
};

export default function AnnView({ src }: { src: "iris" | "nrf" | "moe" }) {
  const off = SRC[src];
  const { p, isBm } = usePrefs();
  const copy = useCopy();
  const [data, setData] = useState<Listing | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<0 | ClassNo>(0);
  const [status, setStatus] = useState("공고중");
  const [q, setQ] = useState(""); const [min, setMin] = useState(""); const [sort, setSort] = useState("pri");
  const [open, setOpen] = useState<Item | null>(null);
  const [paste, setPaste] = useState(false);

  const toast = useToast();
  const load = useCallback(() => getJson<Listing>(`/api/announcements?src=${src}`).then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message)), [src]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (data?.state !== "collecting") return;
    const t = setTimeout(load, 5000);
    return () => clearTimeout(t);
  }, [data, load]);
  const refresh = async () => {
    try {
      const r = await getJson<{ started: boolean; message: string }>(`/api/collect?kind=${src === "moe" ? "moebiz" : "iris"}`, { method: "POST" });
      toast(r.message);
      if (r.started) setTimeout(load, 15000);
    } catch (e) { toast((e as Error).message); }
  };

  const base = useMemo(() => (data?.items ?? []).filter((a) => (!q || (a.title + a.purpose).includes(q)) && (status === "전체" || (status === "관심" ? isBm(a.id) : a.status === status)) && (!min || a.ministry === min)), [data, q, status, min, isBm]);
  const rows = useMemo(() => {
    const r = tab ? base.filter((a) => a.analysis.classes.includes(tab)) : [...base];
    return r.sort((a, b) => sort === "fit" ? b.analysis.fit.score - a.analysis.fit.score : sort === "end" ? a.endAt.localeCompare(b.endAt) : sort === "post" ? b.postedAt.localeCompare(a.postedAt)
      : a.analysis.primary - b.analysis.primary || b.analysis.fit.score - a.analysis.fit.score || a.endAt.localeCompare(b.endAt));
  }, [base, tab, sort]);
  const noTop = data && !data.items.some((a) => a.analysis.classes.includes(1));
  const mins = [...new Set((data?.items ?? []).map((a) => a.ministry))];

  return (
    <>
      {data?.mode === "demo" && <Notice tone="warn" title="DEMO 테스트용 가상 사례">DATA_MODE=demo 로 실행 중입니다. 아래 목록은 분류 엔진 검증용 가상 사례이며 실제 공고가 아닙니다.</Notice>}
      {data?.mode === "live" && data.state !== "ok" && <Notice tone={toneOf(data.state)} title={data.state === "collecting" ? "데이터 수집 중" : data.state === "stale" ? "최근 수집 데이터 표시 중" : "외부 서비스 오류"}>{data.message}</Notice>}
      {data?.mode === "live" && src === "moe" && <Explain summary="수집 범위 보기">교육부 누리집의 <Ext href={off.url}>사업공고 게시판</Ext>에서 공모·모집·신청 공고를 수집합니다(제재 처분·결과 발표 같은 공지는 제외). 교육부는 공고문을 첨부파일(HWP)로만 올리고 첨부 다운로드는 자동 수집이 허용되지 않아, 신청 자격·접수 기간은 모두 “원문 확인 필요”로 표시합니다. 게시 후 45일이 지난 공고는 “마감”으로 추정해 분류합니다.</Explain>}
      {data?.mode === "live" && src !== "moe" && <Explain summary="수집 범위 보기">IRIS의 접수중·접수예정 공고를 수집합니다{src === "nrf" ? " (이 메뉴는 전문기관이 한국연구재단인 공고만)" : ""}. 신청 자격은 공고 본문에서 찾은 문구로 분류하며, 첨부 공고문에만 있는 경우 “원문 확인 필요”로 표시합니다.{src === "nrf" && <> 학술연구·대학재정지원 등 IRIS에 올라오지 않는 공고는 <Ext href={off.url}>한국연구재단 홈페이지</Ext>에서 확인하세요(홈페이지는 자동 수집을 허용하지 않습니다).</>}</Explain>}
      {err && <Notice tone="err" title="외부 서비스 오류">{err}</Notice>}
      <div className="counts">
        <button className={`cnt${tab === 0 ? " on" : ""}`} onClick={() => setTab(0)}><b>{base.length}</b><span>전체</span></button>
        {([1, 2, 3, 4, 5] as ClassNo[]).map((c) => <button key={c} className={`cnt${tab === c ? " on" : ""}`} onClick={() => setTab(c)}><b className={`t${c}`}>{base.filter((a) => a.analysis.classes.includes(c)).length}</b><span>{CLASS_LABEL[c]}</span></button>)}
      </div>
      <p className="note" style={{ margin: "-4px 0 10px" }}>한 공고가 여러 분류(예: 협의 검토 + 간접 참여)에 해당하면 각 분류에 중복 집계됩니다.</p>
      <div className="bar">
        <input className="in grow" placeholder="사업명·연구주제 키워드" value={q} onChange={(e) => setQ(e.target.value)} aria-label="공고 검색" />
        <select className="in" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="공고 상태">{["공고중", "공고예정", "마감", "전체", "관심"].map((s) => <option key={s} value={s}>{s === "관심" ? "관심 사업(북마크)" : s}</option>)}</select>
        <select className="in" value={min} onChange={(e) => setMin(e.target.value)} aria-label="소관부처"><option value="">전체 부처</option>{mins.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="in" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="정렬"><option value="pri">참여 가능성 우선</option><option value="fit">사업 적합도</option><option value="end">접수 마감일</option><option value="post">공고일</option></select>
        <button className="ib" onClick={() => copy(toCsv([["ID", "사업명", "소관부처", "전문기관", "공고일", "마감일", "분류", "검토상태", "적합도", "원문"], ...rows.map((a) => [a.id, a.title, a.ministry, a.agency, a.postedAt, a.endAt, a.analysis.classes.map((c) => CLASS_LABEL[c]).join("/"), a.review?.state ?? a.analysis.review, a.analysis.fit.score, a.sourceUrl])]))}><Icon n="copy" />CSV 복사</button>
        <button className="ib" onClick={() => setPaste(true)}>공고문 직접 분석</button>
        {data?.mode === "live" && <button className="ib" onClick={refresh}><Icon n="refresh" />새로고침</button>}
        <Ext className="ib" href={off.url}><Icon n="ext" />공식 공고</Ext>
        {data?.collectedAt && <span className="note">최근 수집 {new Date(data.collectedAt).toLocaleString("ko-KR")}</span>}
      </div>
      <section className="panel">
        <ul className="list">
          {!data && !err && <li className="empty">불러오는 중…</li>}
          {noTop && <li className="hint">원격대학 직접 참여 가능 사업이 없어 참여 자격 확인·협의 검토 사업을 먼저 표시합니다.</li>}
          {data && !rows.length && <li className="empty">검색 결과 없음 · 상태를 “전체”로 바꾸거나 다른 분류를 선택하세요</li>}
          {rows.map((a) => (
            <li key={a.id} className="row" tabIndex={0} onClick={() => setOpen(a)} onKeyDown={(e) => e.key === "Enter" && setOpen(a)}>
              <div className="chips">
                {a.analysis.classes.map((c) => <span key={c} className={`tag t${c}`}>{CLASS_LABEL[c]}</span>)}
                <span className={`tag ${a.review ? "s-ok" : a.analysis.review === "자동 분류" ? "t5" : "s-err"}`}>{a.review?.state ?? a.analysis.review}</span>
                {a.amended && <span className="tag t2">변경공고</span>}
              </div>
              <div className="rt">{isBm(a.id) && "★ "}<Highlight text={a.title} words={p.keywords} /></div>
              <div className="ex">{a.purpose}</div>
              <div className="meta">
                <span>{a.ministry} · {a.agency}</span><span>공고 {a.postedAt}</span><span>접수 {a.startAt} ~ {a.endAt} {a.endTime}</span>
                <span className={`dd ${a.status === "마감" ? "t5" : ""}`}>{a.status === "공고예정" ? "접수 전" : a.endAt ? dday(a.endAt) : "마감일 원문 확인"}</span>
                <span>적합도 <i className="fit"><i style={{ width: `${a.analysis.fit.score}%` }} /></i> {a.analysis.fit.score}</span>
                {a.origin === "demo" && <span className="tag t5">{a.id}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {open && <AnnDrawer a={open} off={off} onClose={() => setOpen(null)} onSaved={load} />}
      {paste && <PasteDrawer onClose={() => setPaste(false)} />}
    </>
  );
}

function AnnDrawer({ a, off, onClose, onSaved }: { a: Item; off: { name: string; url: string }; onClose: () => void; onSaved: () => void }) {
  const { p, isBm, toggleBm, setNote } = usePrefs();
  const copy = useCopy();
  const A = a.analysis;
  return (
    <Drawer title={a.title} onClose={onClose}>
      <AnalysisView a={A} t={{ ...a, demo: a.origin === "demo" }} extra={<>
        <dt>소관/전문기관</dt><dd>{a.ministry} / {a.agency}</dd>
        <dt>접수</dt><dd>{a.startAt} ~ {a.endAt} {a.endTime || "(마감 시각 원문 확인)"} ({a.status === "공고예정" ? "접수 전" : a.endAt ? dday(a.endAt) : "원문 확인"})</dd>
        <dt>지원규모</dt><dd>{a.scale || "원문 확인 필요"}</dd><dt>사업기간</dt><dd>{a.period || "원문 확인 필요"}</dd>
        <dt>담당부서·문의처</dt><dd>{a.contact || "원문 확인 필요"}</dd>
        {a.attachments && a.attachments.length > 0 && <><dt>첨부 공고문</dt><dd><ul style={{ margin: 0, paddingLeft: 16 }}>{a.attachments.map((f) => <li key={f.name}>{f.name}</li>)}</ul><span className="note">첨부파일은 원문 페이지에서 받으세요.</span></dd></>}
      </>} />
      {a.review && (
        <div className="sec"><h3>관리자 검토 기록</h3><div className="fact"><small>{a.review.updatedAt.slice(0, 10)} 기록</small>
          <dl className="kv"><dt>검토 상태</dt><dd>{a.review.state}</dd>{a.review.confirmedOrg && <><dt>확인기관</dt><dd>{a.review.confirmedOrg}</dd><dt>확인일</dt><dd>{a.review.confirmedAt}</dd></>}{a.review.basis && <><dt>확인 근거</dt><dd>{a.review.basis}</dd></>}{a.review.document && <><dt>관련 문서</dt><dd>{a.review.document}</dd></>}</dl></div></div>
      )}
      <div className="sec"><h3>개인 검토 메모 <span className="note">(이 브라우저에만 저장)</span></h3>
        <textarea className="in" value={p.notes[a.id] ?? ""} onChange={(e) => setNote(a.id, e.target.value)} placeholder="협의 필요 사항, 확인 결과 등" aria-label="개인 검토 메모" /></div>
      <div className="bar" style={{ marginTop: 10 }}>
        <Ext className="ib pri" href={a.sourceUrl}><Icon n="ext" />공식 공고 원문</Ext>
        <button className="ib" onClick={() => toggleBm(a.id)}><Icon n="star" />{isBm(a.id) ? "북마크 해제" : "관심 사업 저장"}</button>
        <button className="ib" onClick={() => copy(`${a.title}, ${a.ministry}·${a.agency}, 공고일 ${a.postedAt}, ${a.sourceUrl}`)}><Icon n="copy" />출처 복사</button>
        <button className="ib" onClick={() => copy([`[${a.id}] ${a.title}`, `분류: ${A.classes.map((c) => CLASS_LABEL[c]).join(", ")} (${a.review?.state ?? A.review})`, `신청 자격: ${a.eligibility || "원문 확인 필요"}`, `제외 대상: ${a.exclusion || "없음"}`, ...A.factors.map((f) => `제한 요인 ${f.name}: ${f.items.join("; ")}`), `조정 수준: ${A.adjustment.join("; ")}`, `메모: ${p.notes[a.id] ?? ""}`, `출처: ${a.sourceUrl}`].join("\n"))}><Icon n="copy" />협의 검토 내용 복사</button>
      </div>
      <AdminReview itemId={a.id} onSaved={() => { onSaved(); onClose(); }} />
    </Drawer>
  );
}

/** 관리자 토큰이 이 탭(sessionStorage)에 있을 때만 표시 */
function AdminReview({ itemId, onSaved }: { itemId: string; onSaved: () => void }) {
  const toast = useToast();
  const [token, setToken] = useState<string | null>(null);
  const [f, setF] = useState({ state: "담당자 검토 완료", confirmedOrg: "", confirmedAt: "", basis: "", document: "" });
  useEffect(() => { try { setToken(sessionStorage.getItem("eduinsight.admin")); } catch { /* 무시 */ } }, []);
  if (!token || IS_STATIC) return null;
  const save = async () => {
    try {
      await getJson("/api/admin/review", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ itemId, ...f }) });
      toast("검토 상태를 저장했습니다"); onSaved();
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <div className="sec panel pb"><h3>공통 분류 검토 확정 (관리자)</h3>
      <label htmlFor="rs">검토 상태</label><select id="rs" className="in full" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })}>{REVIEW_STATES.map((s) => <option key={s}>{s}</option>)}</select>
      {f.state === "주관부처·전문기관 공식 확인 완료" && <>
        <label htmlFor="ro">확인기관</label><input id="ro" className="in full" value={f.confirmedOrg} onChange={(e) => setF({ ...f, confirmedOrg: e.target.value })} />
        <label htmlFor="rd">확인일</label><input id="rd" type="date" className="in full" value={f.confirmedAt} onChange={(e) => setF({ ...f, confirmedAt: e.target.value })} />
      </>}
      <label htmlFor="rb">확인 근거</label><textarea id="rb" className="in" value={f.basis} onChange={(e) => setF({ ...f, basis: e.target.value })} />
      <label htmlFor="rdoc">관련 문서</label><input id="rdoc" className="in full" value={f.document} onChange={(e) => setF({ ...f, document: e.target.value })} />
      <button className="ib pri" style={{ marginTop: 8 }} onClick={save}>저장</button>
    </div>
  );
}

function PasteDrawer({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ title: "", purpose: "", eligibility: "", exclusion: "", conditions: "" });
  const [r, setR] = useState<Analysis | null>(null);
  const [err, setErr] = useState("");
  const run = async () => {
    try { setR(await getJson<Analysis>("/api/classify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) })); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  };
  const fld = (k: keyof typeof f, label: string, ph = "") => (
    <><label htmlFor={`p-${k}`}>{label}</label>
      {k === "title" ? <input id={`p-${k}`} className="in full" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        : <textarea id={`p-${k}`} className="in" placeholder={ph} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</>
  );
  return (
    <Drawer title="공고문 직접 분석" onClose={onClose}>
      <p className="note" style={{ marginTop: 0 }}>실제 공고문의 문구를 붙여 넣으면 같은 규칙 엔진으로 분류합니다. 입력 내용은 저장하지 않습니다.</p>
      {fld("title", "사업명")}{fld("purpose", "사업 목적")}{fld("eligibility", "신청 자격·지원 대상", "예) 고등교육법 제2조 제1호에 따른 대학에 한함")}{fld("exclusion", "제외 대상")}{fld("conditions", "운영·재정 요건")}
      <button className="ib pri" style={{ marginTop: 8 }} onClick={run}>분류 실행</button>
      {err && <p className="s-err">{err}</p>}
      {r && <div className="sec"><AnalysisView a={r} t={f} /></div>}
    </Drawer>
  );
}
