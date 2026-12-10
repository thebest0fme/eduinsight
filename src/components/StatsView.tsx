"use client";
import { useState } from "react";
import { STAT_TOPICS } from "@/config/stats";
import { dataGoSearchUrl, kosisSearchUrl } from "@/lib/links";
import type { SourceState } from "@/lib/types";
import { Explain, Ext, getJson, Icon, Notice, StateTag, useCopy } from "./ui";
import { usePrefs } from "./prefs";

interface Topic { name: string; reason: string; indicators: string[]; sources: { id: string; name: string; type: string; url: string; searchLinked: boolean }[] }
interface Table { orgId: string; orgName?: string; tblId: string; tblName: string; statName?: string; period?: string; updatedAt?: string; url: string }
interface Res { q: string; keyword: string; topics: Topic[]; kosis: { state: SourceState; tables: Table[]; message: string } }

export default function StatsView() {
  const { addRecent } = usePrefs();
  const copy = useCopy();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (qq = q) => {
    if (!qq.trim()) return;
    setBusy(true); addRecent(qq);
    try { setRes(await getJson<Res>(`/api/stats?q=${encodeURIComponent(qq)}`)); setErr(""); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  return (
    <>
      <Explain summary="추천 방식 보기">생성형 AI가 질문을 이해해 답하는 방식이 아니라 주제 사전과 키워드로 연구주제를 찾습니다. 통계표 이름과 수치는 KOSIS Open API로 실제 존재가 확인된 것만 표시합니다.</Explain>
      {err && <Notice tone="err" title="오류">{err}</Notice>}
      <form className="bar" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <input className="in grow" placeholder="문장이나 키워드 (예: 학령인구 감소에 따른 대학 입학자원 변화)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="통계 검색" />
        <button className="ib pri" disabled={busy}><Icon n="search" />{busy ? "검색 중…" : "추천 받기"}</button>
      </form>
      <div className="bar"><div className="chips">{STAT_TOPICS.map((t) => <button key={t.name} className={`chip${res?.topics.some((x) => x.name === t.name) ? " on" : ""}`} onClick={() => { setQ(t.name); run(t.name); }}>{t.name}</button>)}</div></div>
      {!res && <div className="panel empty">검색어를 입력하거나 연구주제를 선택하세요</div>}
      {res && (
        <>
          <section className="panel" style={{ marginBottom: 12 }}>
            <div className="ph"><h2>관련 공식 통계표 (KOSIS)</h2><StateTag s={res.kosis.state} /></div>
            {res.kosis.tables.length ? (
              <div className="scroll"><table className="stack"><thead><tr><th>통계표명</th><th>작성기관</th><th>통계표 ID</th><th>수록기간</th><th>원문</th></tr></thead>
                <tbody>{res.kosis.tables.map((t) => <tr key={t.orgId + t.tblId}><td data-l="통계표명">{t.tblName}{t.statName && <div className="note">{t.statName}</div>}</td><td data-l="작성기관">{t.orgName ?? t.orgId}</td><td data-l="ID">{t.tblId}</td><td data-l="수록기간">{t.period ?? "원문 확인"}</td><td data-l="원문"><Ext href={t.url}>열기 ↗</Ext></td></tr>)}</tbody></table></div>
            ) : (
              <div className="pb"><p className="note" style={{ marginTop: 0 }}>{res.kosis.message}</p>
                <div className="bar" style={{ margin: 0 }}><Ext className="ib" href={kosisSearchUrl(res.keyword)}><Icon n="ext" />KOSIS에서 “{res.keyword}” 검색</Ext><Ext className="ib" href={dataGoSearchUrl(res.keyword)}><Icon n="ext" />공공데이터포털 검색</Ext><button className="ib" onClick={() => copy(res.keyword)}><Icon n="copy" />검색어 복사</button></div></div>
            )}
          </section>
          {!res.topics.length && <div className="panel pb"><b>추천할 연구주제를 찾지 못했습니다.</b><p className="note">관련성이 낮은 자료는 추천하지 않습니다. “학령인구”, “성인학습”, “중도탈락”, “AI” 같은 핵심어를 넣거나 위 공식 포털에서 직접 검색하세요.</p></div>}
          {res.topics.map((t) => (
            <section className="panel" key={t.name} style={{ marginBottom: 12 }}>
              <div className="ph"><h2>{t.name}</h2><span className="note">추천 이유: {t.reason}</span></div>
              <div className="pb">
                <div className="grid2">
                  <div><h3 style={{ fontSize: 14, margin: "0 0 6px" }}>추천 통계지표 <span className="note">(탐색 주제 · 통계표명 아님)</span></h3>
                    <div className="chips">{t.indicators.map((i) => <button key={i} className="chip" title="검색어 복사" onClick={() => copy(i)}>{i}</button>)}</div>
                    <p className="note">지표를 누르면 검색어로 복사됩니다.</p></div>
                  <div><h3 style={{ fontSize: 14, margin: "0 0 6px" }}>우선 탐색 기관</h3>
                    <div className="scroll"><table className="stack"><thead><tr><th>기관</th><th>자료 유형</th><th>바로가기</th></tr></thead>
                      <tbody>{t.sources.map((s) => <tr key={s.id}><td data-l="기관">{s.name}</td><td data-l="유형">{s.type}</td><td data-l="링크"><Ext href={s.url}>{s.searchLinked ? `“${res.keyword}” 검색 ↗` : "공식 사이트 ↗"}</Ext></td></tr>)}</tbody></table></div></div>
                </div>
                {t.sources.some((s) => s.id === "EDM") && <p className="note">교육데이터플랫폼의 연구용 마이크로데이터는 이용 신청·심의가 필요할 수 있으며, 존재와 신청 방법만 안내합니다. 통계표와 개인 단위 원자료는 다릅니다.</p>}
                {t.sources.some((s) => s.id === "EPTS") && <p className="note">경제e정표는 수치 DB가 아니라 정책 추진 경과를 보여주는 정책 시계열 자료입니다.</p>}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
