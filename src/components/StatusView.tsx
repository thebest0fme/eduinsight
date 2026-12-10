"use client";
import { useEffect, useState } from "react";
import { STATE_LABEL, type SourceInfo, type SourceState } from "@/lib/types";
import { getJson, Icon, Notice, StateTag } from "./ui";

interface Res { dataMode: "demo" | "live"; newsProvider: string; sources: SourceInfo[]; checkedAt: string }
const GROUP: Record<string, string> = { press: "보도자료", news: "관련 기사", announcement: "공고", law: "법령", stats: "통계" };

export default function StatusView() {
  const [r, setR] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const load = () => getJson<Res>("/api/status").then(setR).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  return (
    <>
      {err && <Notice tone="err" title="오류">{err}</Notice>}
      {r?.dataMode === "demo" && <Notice tone="warn" title="DEMO 모드">DATA_MODE=demo: 수집기가 없는 메뉴에 예시 자료가 표시됩니다. 운영 시 DATA_MODE=live로 바꾸면 예시 자료가 사라지고 실제 자료만 표시됩니다.</Notice>}
      <section className="panel">
        <div className="ph"><h2>데이터 출처별 연결 상태</h2>{r && <span className="note">확인 {new Date(r.checkedAt).toLocaleString("ko-KR")} · 뉴스 모드 {r.newsProvider}</span>}<button className="ib" onClick={load}><Icon n="refresh" />새로고침</button></div>
        <div className="scroll"><table className="stack">
          <thead><tr><th>구분</th><th>데이터 서비스</th><th>상태</th><th>필요한 설정</th><th>비고</th></tr></thead>
          <tbody>{r?.sources.map((s) => (
            <tr key={s.id}><td data-l="구분">{GROUP[s.group]}</td><td data-l="서비스">{s.name}{s.live && <div className="note">실제 공식 데이터 연계</div>}</td><td data-l="상태"><StateTag s={s.state} /></td>
              <td data-l="설정">{s.envKeys.join(", ") || "-"}</td><td data-l="비고">{s.note}{s.lastSuccessAt && <div className="note">마지막 성공 {new Date(s.lastSuccessAt).toLocaleString("ko-KR")}</div>}{s.lastError && <div className="note s-err">최근 오류 {s.lastError}</div>}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="panel" style={{ marginTop: 14 }}>
        <div className="ph"><h2>상태 표시 기준</h2></div>
        <div className="pb"><div className="chips">{(Object.keys(STATE_LABEL) as SourceState[]).map((s) => <StateTag key={s} s={s} />)}</div>
          <p className="note">생성형 AI API는 호출하지 않습니다. 인증키나 일일 호출 한도가 설정되지 않은 API는 호출하지 않으며, 그때는 공식 검색페이지 연결로 대체합니다. 인증키 값은 이 화면에 표시하지 않습니다.</p></div>
      </section>
    </>
  );
}
