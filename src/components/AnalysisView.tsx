"use client";
import { CLASS_LABEL } from "@/config/classification";
import type { Analysis } from "@/lib/engine/classify";

export interface AnnText { purpose: string; eligibility: string; exclusion?: string; conditions?: string; demo?: boolean }

/** 분류 결과 표시: 공식 원문(실선 .fact)과 시스템 추천(점선 .rec)을 시각적으로 구분 */
export default function AnalysisView({ a, t, extra }: { a: Analysis; t: AnnText; extra?: React.ReactNode }) {
  return (
    <>
      <div className="chips">
        {a.classes.map((c) => <span key={c} className={`tag t${c}`}>{a.primary === c ? "주 분류 · " : ""}{CLASS_LABEL[c]}</span>)}
        <span className={`tag ${a.review === "자동 분류" ? "t5" : "s-err"}`}>검토 상태: {a.review}</span>
      </div>
      {a.qualifier && <p className="t1" style={{ margin: "8px 0 0", fontWeight: 600 }}>{a.qualifier}</p>}
      {a.flags.map((f) => <p key={f} className="t2" style={{ margin: "6px 0 0", fontSize: 14 }}>⚠ {f}</p>)}
      <div className="sec">
        <h3>공고문 원문 문구</h3>
        <div className="fact">
          <small>공식 자료에서 확인된 사실{t.demo ? " (DEMO 가상 사례 문구)" : ""}</small>
          <dl className="kv">
            <dt>사업 목적</dt><dd>{t.purpose || "원문 확인 필요"}</dd>
            <dt>신청 자격</dt><dd>{t.eligibility || "원문 확인 필요"}</dd>
            <dt>제외 대상</dt><dd>{t.exclusion || "명시 없음"}</dd>
            <dt>운영 요건</dt><dd>{t.conditions || "명시 없음"}</dd>
            {extra}
          </dl>
        </div>
      </div>
      <div className="sec">
        <h3>분류 근거 (적용된 규칙)</h3>
        {a.evidence.length ? (
          <div className="scroll"><table><thead><tr><th>규칙</th><th>탐지 문구</th></tr></thead>
            <tbody>{a.evidence.map((e) => <tr key={e.ruleId}><td>{e.rule}</td><td><mark>{e.match}</mark></td></tr>)}</tbody></table></div>
        ) : <p className="note">탐지된 규칙 없음</p>}
      </div>
      <div className="sec"><h3>검토 가능한 참여 방식</h3><p style={{ margin: 0 }}>{a.modes.length ? a.modes.join(" · ") : "원문 확인 필요"}</p></div>
      {a.factors.length > 0 && (
        <div className="sec">
          <h3>참여 제한 요인과 협의 검토 사항</h3>
          {a.factors.map((f) => (
            <div className="rec" key={f.key}><small>시스템 협의 검토 의견 · 제한 요인 {f.key}</small><b>{f.name}</b>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{f.items.map((i) => <li key={i}>{i}</li>)}</ul></div>
          ))}
        </div>
      )}
      {a.adjustment.length > 0 && <div className="sec"><h3>필요한 조정 수준</h3><div className="rec"><small>시스템 추천</small>{a.adjustment.map((x) => <div key={x}>{x}</div>)}</div></div>}
      <div className="sec"><h3>사업 적합도 <span className="note">(신청 자격과 별도)</span></h3><p style={{ margin: 0 }}><b>{a.fit.score}</b>/100 · 부합 분야: {a.fit.fields.join(", ") || "없음"}</p></div>
      <p className="note" style={{ marginTop: 14 }}>협의 검토 의견은 업무 검토용 참고자료이며 공식 법적 판단이나 기관 승인 결과가 아닙니다. 협의만으로 법령·지침상 제한이 해소된다고 단정하지 않습니다.</p>
    </>
  );
}
