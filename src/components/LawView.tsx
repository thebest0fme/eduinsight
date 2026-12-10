"use client";
import { useState } from "react";
import { OTHER_SOURCES, QUICK_LAWS, WORK_TOPICS, type LawEntry } from "@/config/laws";
import { LINKS, lawUrl } from "@/lib/links";
import type { SourceState } from "@/lib/types";
import { Explain, Ext, getJson, Icon, Notice, StateTag, useCopy } from "./ui";
import { usePrefs } from "./prefs";

interface Hit { target: string; title: string; kind?: string; agency?: string; promulgatedAt?: string; effectiveAt?: string; status?: string; caseNo?: string; url: string }
interface Res { q: string; recommended: { law: LawEntry; why: string }[]; official: { state: SourceState; hits: Hit[]; message: string } }
const TARGETS = [["law", "법령"], ["admrul", "행정규칙"], ["prec", "판례"], ["expc", "법령해석례"]] as const;

export default function LawView() {
  const { addRecent } = usePrefs();
  const copy = useCopy();
  const [q, setQ] = useState("");
  const [target, setTarget] = useState("law");
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (qq = q, t = target) => {
    if (!qq.trim()) return;
    setBusy(true); addRecent(qq);
    try { setRes(await getJson<Res>(`/api/law?${new URLSearchParams({ q: qq, target: t })}`)); setErr(""); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const keyMissing = res?.official.state === "key_required";

  return (
    <>
      {(keyMissing || !res) && <Explain summary="법령 검색 방식 보기">국가법령정보 Open API 인증키(LAW_API_OC)가 없으면 조문 본문·시행일·현행 여부를 이 화면에서 보여주지 않고, 업무 주제와 관련 법령을 규칙으로 연결한 뒤 공식 원문으로 안내합니다.</Explain>}
      {err && <Notice tone="err" title="오류">{err}</Notice>}
      <form className="bar" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <input className="in grow" placeholder="법령명·사건번호·업무 주제 (예: 마이크로디그리, 국외출장)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="법령 검색" />
        <select className="in" value={target} onChange={(e) => { setTarget(e.target.value); if (q) run(q, e.target.value); }} aria-label="자료 유형">{TARGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <button className="ib pri" disabled={busy}><Icon n="search" />{busy ? "검색 중…" : "검색"}</button>
      </form>
      <div className="bar"><span className="note">업무 주제</span><div className="chips">{WORK_TOPICS.map((t) => <button key={t} className={`chip${q === t ? " on" : ""}`} onClick={() => { setQ(t); run(t); }}>{t}</button>)}</div></div>
      <div className="split">
        <div>
          {res && (
            <section className="panel" style={{ marginBottom: 14 }}>
              <div className="ph"><h2>공식 검색 결과</h2><span className="tag s-ok">국가법령정보센터</span><StateTag s={res.official.state} /></div>
              {res.official.hits.length ? (
                <ul className="list">{res.official.hits.map((h, i) => (
                  <li key={h.url + i} className="row static">
                    <div className="rt">{h.title} {h.kind && <span className="tag t5">{h.kind}</span>} {h.status && <span className="tag t4">{h.status}</span>}</div>
                    <div className="meta">{h.agency && <span>{h.agency}</span>}{h.caseNo && <span>{h.caseNo}</span>}{h.promulgatedAt && <span>공포·선고 {h.promulgatedAt}</span>}{h.effectiveAt && <span>시행 {h.effectiveAt}</span>}</div>
                    <Ext href={h.url}>공식 원문 ↗</Ext>
                  </li>))}</ul>
              ) : <div className="pb"><p className="note" style={{ marginTop: 0 }}>{res.official.message}</p><div className="bar" style={{ margin: 0 }}><button className="ib" onClick={() => copy(res.q)}><Icon n="copy" />검색어 복사</button><Ext className="ib" href={LINKS.lawHome}><Icon n="ext" />국가법령정보센터에서 검색</Ext></div></div>}
            </section>
          )}
          <section className="panel">
            <div className="ph"><h2>관련 법령 후보</h2><span className="tag t3">규칙 기반 추천 (공식 원문 아님)</span></div>
            {!res ? <div className="empty">검색어를 입력하거나 업무 주제를 선택하세요</div>
              : res.recommended.length ? (
                <ul className="list">{res.recommended.map((x) => (
                  <li key={x.law.name} className="row static">
                    <div className="rt">{x.law.name} <span className="tag t5">{x.law.kind}</span></div>
                    <div className="meta"><span>{x.why}</span><span>현행 여부·시행일: 원문 확인</span></div>
                    <Ext href={lawUrl(x.law.name, x.law.kind)}>국가법령정보센터 원문 ↗</Ext>
                  </li>))}</ul>
              ) : <div className="empty">매핑된 법령이 없습니다</div>}
          </section>
        </div>
        <section className="panel">
          <div className="ph"><h2>대학 업무 주요 법령 바로가기</h2></div>
          <div className="pb">
            <p className="note" style={{ marginTop: 0 }}>기획서의 초기 목록이며 법령명은 Open API 검증 전입니다. 링크는 국가법령정보센터 현행 법령 화면으로 연결됩니다.</p>
            <div className="scroll"><table className="stack"><thead><tr><th>법령명</th><th>유형</th><th>원문</th></tr></thead>
              <tbody>{QUICK_LAWS.map((l) => <tr key={l.name}><td data-l="법령명">{l.name}</td><td data-l="유형">{l.kind}</td><td data-l="원문"><Ext href={lawUrl(l.name, l.kind)}>열기 ↗</Ext></td></tr>)}</tbody></table></div>
          </div>
        </section>
      </div>
      <section className="panel" style={{ marginTop: 14 }}>
        <div className="ph"><h2>판례·결정례·해석례·기관 규정</h2><StateTag s="link_only" /></div>
        <div className="pb">
          <div className="grid2">{OTHER_SOURCES.map((o) => <div key={o.type}><b style={{ fontSize: 14 }}>{o.type}</b><div className="note">{o.org}</div><Ext href={o.url}>공식 사이트 ↗</Ext></div>)}</div>
          <p className="note">법률·대통령령·행정규칙·기관 내부규정은 법적 효력과 적용 범위가 다릅니다. 블로그·언론 기사·위키는 법적 근거로 사용하지 않습니다. 생성형 AI 법률 질의응답은 제공하지 않습니다.</p>
        </div>
      </section>
    </>
  );
}
