"use client";
import { useEffect, useState } from "react";
import { DEFAULT_KEYWORDS, SITE } from "@/config/site";
import { getJson, useToast } from "./ui";
import { IS_STATIC } from "@/lib/staticApi";
import { usePrefs } from "./prefs";

export default function SettingsView() {
  const { p, set } = usePrefs();
  const toast = useToast();
  const [name, setName] = useState(p.siteName);
  const [sub, setSub] = useState(p.siteSub);
  const [kw, setKw] = useState(p.keywords.join(", "));
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [token, setToken] = useState("");
  const [hasToken, setHasToken] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => { setName(p.siteName); setSub(p.siteSub); setKw(p.keywords.join(", ")); }, [p.siteName, p.siteSub, p.keywords]);
  useEffect(() => {
    getJson<{ fitWeights: Record<string, number> }>("/api/settings").then((r) => setWeights(r.fitWeights)).catch(() => {});
    try { setHasToken(!!sessionStorage.getItem("eduinsight.admin")); } catch { /* 무시 */ }
  }, []);

  const saveGeneral = () => {
    set((x) => ({ ...x, siteName: name.trim() || SITE.name, siteSub: sub.trim(), keywords: kw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean) }));
    toast("저장했습니다");
  };
  const saveWeights = async () => {
    const t = sessionStorage.getItem("eduinsight.admin");
    try {
      const r = await getJson<{ fitWeights: Record<string, number> }>("/api/settings", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` }, body: JSON.stringify({ fitWeights: weights }) });
      setWeights(r.fitWeights); toast("가중치를 저장했습니다");
    } catch (e) { toast((e as Error).message); }
  };

  return (
    <div className="grid2">
      <section className="panel"><div className="ph"><h2>일반 (이 브라우저에만 저장)</h2></div><div className="pb">
        <label htmlFor="sn">사이트 명칭</label><input id="sn" className="in full" value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="ss">부제</label><input id="ss" className="in full" value={sub} onChange={(e) => setSub(e.target.value)} />
        <label htmlFor="st">기본 테마</label>
        <select id="st" className="in full" value={p.theme} onChange={(e) => set((x) => ({ ...x, theme: e.target.value as "" | "light" | "dark" }))}><option value="">시스템 설정 따르기</option><option value="light">라이트</option><option value="dark">다크</option></select>
        <label htmlFor="sk">관심 키워드 (쉼표로 구분)</label><textarea id="sk" className="in" value={kw} onChange={(e) => setKw(e.target.value)} />
        <div className="bar" style={{ marginTop: 8 }}><button className="ib pri" onClick={saveGeneral}>저장</button><button className="ib" onClick={() => setKw(DEFAULT_KEYWORDS.join(", "))}>키워드 기본값</button></div>
        <p className="note">기관 전체의 기본 명칭은 서버의 src/config/site.ts에서 바꿉니다.</p>
      </div></section>

      {IS_STATIC ? (
        <section className="panel"><div className="ph"><h2>공개 사이트 안내</h2></div><div className="pb">
          <p style={{ marginTop: 0 }}>이 사이트는 매일 오전 7시에 교육부 보도자료와 IRIS 공고를 자동으로 수집해 갱신됩니다.</p>
          <p className="note">관리자 검토 확정, 가중치 변경, 뉴스·법령·통계 API 연동은 공개 사이트에서 제공하지 않습니다. 북마크·메모·관심 키워드는 이 브라우저에만 저장되며 다른 사람과 공유되지 않습니다.</p>
        </div></section>
      ) : (<>
      <section className="panel"><div className="ph"><h2>관리자 인증</h2></div><div className="pb">
        {hasToken ? <><p style={{ marginTop: 0 }}>이 탭에서 관리자 토큰이 설정되어 있습니다. 공고 상세에서 검토 상태를 확정할 수 있습니다.</p><button className="ib" onClick={() => { sessionStorage.removeItem("eduinsight.admin"); setHasToken(false); }}>관리자 해제</button></>
          : <><label htmlFor="tk">관리자 토큰</label><input id="tk" type="password" className="in full" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
            <button className="ib pri" style={{ marginTop: 8 }} onClick={() => { sessionStorage.setItem("eduinsight.admin", token); setToken(""); setHasToken(true); toast("이 탭에서만 유지됩니다"); }}>설정</button>
            <p className="note">서버의 ADMIN_TOKEN과 같아야 하며, 탭을 닫으면 지워집니다. 토큰이 맞는지는 저장 시 서버가 확인합니다.</p></>}
      </div></section>

      <section className="panel"><div className="ph"><h2>사업 적합도 가중치</h2><span className="note">저장은 관리자만</span></div><div className="pb">
        <div className="scroll"><table><thead><tr><th>관심 사업 분야</th><th style={{ width: 90 }}>가중치</th></tr></thead>
          <tbody>{Object.entries(weights).map(([k, v]) => <tr key={k}><td>{k}</td><td><input className="in" type="number" min={0} max={50} value={v} style={{ width: 76 }} aria-label={`${k} 가중치`} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} /></td></tr>)}</tbody></table></div>
        <button className="ib pri" style={{ marginTop: 8 }} onClick={saveWeights} disabled={!hasToken}>가중치 저장</button>
        <p className="note">분류 규칙·협의 방안 템플릿·통계 추천 규칙은 src/config/ 파일에서 수정합니다(README 참고).</p>
      </div></section>
      </>)}

      <section className="panel"><div className="ph"><h2>내 저장 자료</h2></div><div className="pb">
        <p style={{ marginTop: 0 }}>북마크 {p.bookmarks.length}건 · 메모 {Object.values(p.notes).filter(Boolean).length}건</p>
        <div className="chips">{p.bookmarks.map((b) => <span key={b} className="chip">{b}</span>)}{!p.bookmarks.length && <span className="note">북마크 없음</span>}</div>
        <h3 style={{ fontSize: 14, margin: "12px 0 6px" }}>최근 검색어</h3>
        <div className="chips">{p.recent.map((r) => <span key={r} className="chip">{r}</span>)}{!p.recent.length && <span className="note">없음</span>}</div>
        <button className="ib" style={{ marginTop: 10 }} onClick={() => { if (!confirmClear) return setConfirmClear(true); set((x) => ({ ...x, bookmarks: [], notes: {}, recent: [] })); setConfirmClear(false); toast("지웠습니다"); }}>{confirmClear ? "한 번 더 누르면 삭제됩니다" : "저장 자료 모두 지우기"}</button>
      </div></section>
    </div>
  );
}
