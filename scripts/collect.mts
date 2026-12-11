/**
 * 정적 사이트(GitHub Pages)용 매일 수집 스크립트
 *   npm run collect  →  public/data/*.json 생성
 *
 * - 서버 모드와 같은 수집기(collectors/)와 분류 엔진을 그대로 사용
 * - 수집 결과는 data/eduinsight.db에 누적(GitHub Actions 캐시로 다음 날까지 보관)
 * - 수집이 실패하면 DB에 남아 있는 마지막 자료를 "최근 수집 데이터 표시 중"으로 내보냄
 */
import fs from "node:fs";
import path from "node:path";
import { collectMoe } from "@/server/collectors/moe";
import { collectIris } from "@/server/collectors/iris";
import { collectMoeBiz, moeBizStatus } from "@/server/collectors/moeBiz";
import { withoutBizNotices } from "@/lib/engine/sameNotice";
import { collectUnivEvents, type BoardResult, type UnivEvent } from "@/server/collectors/univEvents";
import { UNCOVERED } from "@/config/univEvents";
import { classifyEvent, dedupeEvents, keepEvent } from "@/lib/engine/events";
import { getItems, getRun, setRun, upsertItems } from "@/server/db";
import { classify } from "@/lib/engine/classify";
import type { Announcement, PressRelease, SourceInfo, SourceState } from "@/lib/types";

const OUT = path.resolve("public/data");
fs.mkdirSync(OUT, { recursive: true });
const now = new Date().toISOString();
const write = (name: string, data: unknown) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data));

type Kind = "moe" | "moebiz" | "iris" | "univ";
async function run<T extends { id: string }>(kind: Kind, fn: () => Promise<T[]>): Promise<{ fresh: T[] | null; error?: string }> {
  try {
    const items = await fn();
    upsertItems(kind, items);
    setRun(kind, true);
    console.log(`[${kind}] ${items.length}건 수집`);
    return { fresh: items };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    setRun(kind, false, msg);
    console.error(`[${kind}] 수집 실패: ${msg}`);
    return { fresh: null, error: msg };
  }
}

function listing<T>(kind: Kind, items: T[], error?: string) {
  const r = getRun(kind);
  const state: SourceState = error ? (items.length ? "stale" : "error") : items.length ? "ok" : "empty";
  const message = error
    ? `오늘 수집이 실패해 ${r.lastOk ? new Date(r.lastOk).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "이전"} 수집 자료를 표시합니다. (${error})`
    : "공식 자료 수집 결과 · 매일 오전 7시 자동 갱신";
  return { state, mode: "live", items, message, collectedAt: r.lastOk, lastError: error };
}

const moe = await run("moe", () => collectMoe(3, 30));
const moebiz = await run("moebiz", () => collectMoeBiz(3, 30));
const iris = await run("iris", () => collectIris(5, 40));

// 대학 교육혁신 행사: 게시판별 성공·실패를 따로 기록(한 대학 실패가 전체 실패가 되지 않음)
let boardResults: BoardResult[] = [];
const univ = await run("univ", async () => {
  const r = await collectUnivEvents();
  boardResults = r.results;
  if (!r.results.some((b) => b.ok)) throw new Error("모든 대학 게시판 접속 실패");
  return r.events;
});
// 최근 120일 이내에 수집된 행사 (오늘 목록에서 빠진 글도 행사일이 남아 있으면 유지)
// 기본 주제가 없는 행사(topics 빈 배열)도 함께 내보낸다: 화면에서 "내 주제어"로 찾을 때만 보인다
const since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
// 날마다 누적되므로, 다른 날 게시판·언론에서 따로 들어온 같은 행사도 여기서 한 번 더 합친다
const univAll = dedupeEvents(getItems<UnivEvent>("univ", 5000)
  .filter((e) => (e.eventDate ?? e.postedAt) >= since && keepEvent(e, true))
  .map((e) => ({ ...e, topics: classifyEvent(e.title).topics })))
  .sort((a, b) => (b.eventDate ?? b.postedAt).localeCompare(a.eventDate ?? a.postedAt));
const univEvents = univAll.filter((e) => e.topics.length > 0);
console.log(`[univ] 기본 주제 행사 ${univEvents.length}건(언론 보도 ${univEvents.filter((e) => e.source === "news").length}건) · 내 주제어 후보 ${univAll.length - univEvents.length}건`);
write("univ-events.json", {
  ...listing("univ", univAll, univ.error),
  message: univ.error ? `오늘 수집 실패 · 이전 자료 표시 (${univ.error})` : "전국 4년제 대학·협의체 게시판 수집 결과 · 매일 오전 7시 갱신",
  boards: boardResults.length ? boardResults : null,
  uncovered: UNCOVERED,
});

// 교육부 사업공고: 누적 자료 중 최근 공고 순 (공모가 아닌 공지는 수집 단계에서 제외)
const classifyAnn = <A extends Announcement>(a: A) => ({
  ...a,
  analysis: classify({ title: a.title, purpose: a.purpose, eligibility: a.eligibility, exclusion: a.exclusion, conditions: a.conditions, amended: a.amended }),
  review: null,
});
const bizAll = getItems<Announcement>("moebiz", 1000).map((a) => ({ ...a, status: moeBizStatus(a.postedAt) })).sort((a, b) => b.postedAt.localeCompare(a.postedAt) || b.id.localeCompare(a.id)).slice(0, 120);
write("announcements-moe.json", listing("moebiz", bizAll.map(classifyAnn), moebiz.error));

// 보도자료: 최근 수집분 포함 누적 자료 중 최신 120건. 교육부 사업공고와 같은 공고를 알리는 글은 뺀다
const pressAll = getItems<PressRelease>("moe", 1000).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
const press = withoutBizNotices(pressAll, bizAll).slice(0, 120);
console.log(`[moe] 사업공고와 겹치는 보도자료 ${pressAll.length - withoutBizNotices(pressAll, bizAll).length}건 제외`);
write("press.json", listing("moe", press, moe.error));

// 공고: 오늘 수집에 성공했으면 오늘 목록(접수중·예정)만, 실패했으면 마지막 자료
type Stored = Announcement & { bodyText?: string };
const annBase: Stored[] = (iris.fresh as Stored[] | null) ?? getItems<Stored>("iris", 1000);
const ann = annBase.map(({ bodyText: _b, ...a }) => classifyAnn(a));
write("announcements-iris.json", listing("iris", ann, iris.error));
write("announcements-nrf.json", listing("iris", ann.filter((a) => a.src === "nrf"), iris.error));

// 연계 상태
const st = (kind: Kind, count: number, error?: string): SourceState => (error ? (count ? "stale" : "error") : "ok");
const sources: SourceInfo[] = [
  { id: "moe", group: "press", name: "교육부 보도자료 (게시판 공개 페이지 수집)", state: st("moe", press.length, moe.error), live: true, envKeys: [], note: `매일 오전 7시 수집 · ${press.length}건`, lastSuccessAt: getRun("moe").lastOk, lastError: moe.error },
  { id: "moebiz", group: "announcement", name: "교육부 사업공고 (게시판 공개 페이지 수집)", state: st("moebiz", bizAll.length, moebiz.error), live: true, envKeys: [], note: `매일 오전 7시 수집 · 공모 ${bizAll.length}건 · 공고문은 첨부(HWP)라 신청 자격은 원문 확인`, lastSuccessAt: getRun("moebiz").lastOk, lastError: moebiz.error },
  { id: "news:link", group: "news", name: "네이버 뉴스·빅카인즈 검색페이지 연결", state: "ok", live: false, envKeys: [], note: "검색어와 기간을 담아 공식 검색 화면으로 연결" },
  { id: "news:api", group: "news", name: "네이버 뉴스 API · 빅카인즈 API", state: "link_only", live: false, envKeys: [], note: "공개 사이트 버전에서는 사용하지 않음(인증키를 공개 저장소에 둘 수 없음)" },
  { id: "iris", group: "announcement", name: "IRIS 사업공고 (공개 화면 경로 수집, 한국연구재단 R&D 공고 포함)", state: st("iris", ann.length, iris.error), live: true, envKeys: [], note: `매일 오전 7시 수집 · 접수중·예정 ${ann.length}건 · 공식 Open API 아님`, lastSuccessAt: getRun("iris").lastOk, lastError: iris.error },
  { id: "univ", group: "press", name: "대학 교육혁신 행사 (전국 4년제 대학·협의체 게시판 + 교육 전문 언론 보도)", state: st("univ", univEvents.length, univ.error), live: true, envKeys: [], note: `게시판 ${boardResults.filter((b) => b.ok && b.group !== "언론").length}/${boardResults.filter((b) => b.group !== "언론").length}곳 · 언론 RSS ${boardResults.filter((b) => b.ok && b.group === "언론").length}곳 접속 · 행사 ${univEvents.length}건 · 미연결 대학은 행사 화면에 사유 표시`, lastSuccessAt: getRun("univ").lastOk, lastError: univ.error },
  { id: "nrf", group: "announcement", name: "한국연구재단 홈페이지", state: "link_only", live: false, envKeys: [], note: "robots.txt가 수집 금지 → 링크만. R&D 공고는 IRIS 수집분 사용" },
  { id: "law", group: "law", name: "국가법령정보센터", state: "link_only", live: false, envKeys: [], note: "법령명 원문 링크·업무 주제 매핑" },
  { id: "kosis", group: "stats", name: "KOSIS·공공데이터포털 등 통계", state: "link_only", live: false, envKeys: [], note: "검색어를 담은 공식 검색 링크" },
];
write("status.json", { dataMode: "live", newsProvider: "link_only", sources, checkedAt: now });

console.log(`완료: 보도자료 ${press.length}건, 공고 ${ann.length}건 → ${OUT}`);
if (moe.error && iris.error && !press.length && !ann.length) process.exit(1);
