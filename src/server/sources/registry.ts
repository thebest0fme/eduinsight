import "server-only";
import { env } from "../env";
import { health, quota } from "../cache";
import { collectorInfo } from "./collections";
import { newsProviderState } from "./news";
import type { SourceInfo, SourceState } from "@/lib/types";

/** 데이터 출처별 연결 상태 (사이드바·연계 상태 화면). 인증키 값은 절대 포함하지 않는다. */
export function listSources(): SourceInfo[] {
  const n = newsProviderState();
  const h = (id: string) => ({ lastSuccessAt: health.get(id)?.ok, lastError: health.get(id)?.err });
  const keyed = (has: boolean): SourceState => (has ? "ok" : "key_required");
  const demo = env.dataMode === "demo";

  const scraped = (id: "moe" | "moebiz" | "iris" | "univ", name: string, note: string, group: SourceInfo["group"]): SourceInfo => {
    if (demo) return { id, group, name, state: "link_only", live: false, envKeys: ["DATA_MODE"], note: "DATA_MODE=demo · DEMO 자료 표시 중" };
    const c = collectorInfo(id);
    const failed = !!c.lastError && (!c.lastOk || (c.lastTry ?? "") > c.lastOk);
    const state: SourceState = c.collecting && !c.count ? "collecting" : failed ? (c.count ? "stale" : "error") : c.count ? "ok" : "collecting";
    return { id, group, name, state, live: c.count > 0, envKeys: [], note: `${note} · 저장 ${c.count}건`, lastSuccessAt: c.lastOk, lastError: failed ? c.lastError : undefined };
  };

  return [
    scraped("moe", "교육부 보도자료 (게시판 공개 페이지 수집)", "robots.txt 허용 경로만, 첨부 다운로드 안 함, 공공누리 출처표시", "press"),
    scraped("moebiz", "교육부 사업공고 (게시판 공개 페이지 수집)", "공고문은 첨부(HWP)라 신청 자격은 원문 확인, 첨부 다운로드 안 함", "announcement"),
    scraped("univ","대학 교육혁신 행사 (전국 4년제 대학·협의체 게시판 + 교육 전문 언론 보도)", "robots.txt 허용 게시판·언론 RSS만, 기사 본문은 읽지 않음, 6시간 갱신", "press"),
    { id: "news:bigkinds", group: "news", name: "빅카인즈 Open API", state: n.bigkinds, live: n.bigkinds === "ok", envKeys: ["BIGKINDS_API_KEY", "BIGKINDS_API_ENDPOINT"], note: `기관 이용 승인 후 사용 · 오늘 호출 ${quota.used("news:bigkinds")}/${env.newsDailyLimit || "한도 미설정"}`, ...h("news:bigkinds") },
    { id: "news:naver", group: "news", name: "네이버 뉴스 검색 API", state: n.naver, live: n.naver === "ok", envKeys: ["NAVER_API_HUB_CLIENT_ID", "NAVER_API_HUB_CLIENT_SECRET"], note: `인증키 없이도 아래 검색페이지 연결은 작동 · 오늘 호출 ${quota.used("news:naver")}/${env.newsDailyLimit || "한도 미설정"}`, ...h("news:naver") },
    { id: "news:link", group: "news", name: "네이버 뉴스·빅카인즈 검색페이지 연결", state: "ok", live: false, envKeys: [], note: `뉴스 검색 모드: ${env.newsProvider}` },
    scraped("iris", "IRIS 사업공고 (공개 화면 경로 수집, 한국연구재단 R&D 공고 포함)", "공식 Open API 아님 · IRIS 개편 시 중단될 수 있음 · 첨부 미수집", "announcement"),
    { id: "nrf", group: "announcement", name: "한국연구재단 홈페이지", state: "link_only", live: false, envKeys: [], note: "robots.txt가 수집을 금지 → 직접 수집하지 않고 링크 제공. R&D 공고는 IRIS 수집분 사용" },
    { id: "law", group: "law", name: "국가법령정보 공동활용 Open API", state: keyed(!!env.lawOc), live: !!env.lawOc, envKeys: ["LAW_API_OC"], note: "키 없이도 법령명 원문 링크·주제 매핑은 작동", ...h("law") },
    { id: "kosis", group: "stats", name: "KOSIS Open API", state: keyed(!!env.kosisKey), live: !!env.kosisKey, envKeys: ["KOSIS_API_KEY"], note: "키 없이도 검색어를 담은 KOSIS 검색 링크는 작동", ...h("kosis") },
    { id: "datago", group: "stats", name: "공공데이터포털", state: "link_only", live: false, envKeys: [], note: "검색어를 담은 검색 링크 제공" },
    { id: "edu-etc", group: "stats", name: "교육통계서비스·대학알리미·교육데이터플랫폼·경제e정표·ECOS", state: "link_only", live: false, envKeys: [], note: "공식 사이트 링크" },
  ];
}
