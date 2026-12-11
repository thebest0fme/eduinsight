import "server-only";
import { env } from "../env";
import { DEMO_ANNOUNCEMENTS, DEMO_PRESS } from "../demo";
import { getItems, getRun, setRun, upsertItems } from "../db";
import { markErr, markOk } from "../cache";
import { collectMoe } from "../collectors/moe";
import { collectIris } from "../collectors/iris";
import { collectMoeBiz, moeBizStatus } from "../collectors/moeBiz";
import { collectUnivEvents, type BoardResult, type UnivEvent } from "../collectors/univEvents";
import { UNCOVERED } from "@/config/univEvents";
import { classifyEvent, dedupeEvents, keepEvent } from "@/lib/engine/events";
import { withoutBizNotices } from "@/lib/engine/sameNotice";
import { REFRESH_MINUTES } from "@/config/site";
import type { Announcement, PressRelease, SourceState } from "@/lib/types";

/**
 * 수집 관리자
 * - 화면 요청 시 DB에 저장된 최근 수집 자료를 바로 돌려주고, 갱신 주기가 지났으면 백그라운드로 다시 수집한다
 * - 수집이 실패하면 마지막 정상 수집 자료를 "최근 수집 데이터 표시 중"으로 보여준다
 * - DATA_MODE=demo 이면 수집하지 않고 DEMO 자료만 보여준다(실제 자료와 섞지 않음)
 */
export type Kind = "moe" | "moebiz" | "iris" | "univ";
let lastBoards: BoardResult[] = [];
const RUNNERS: Record<Kind, () => Promise<{ id: string }[]>> = {
  moe: () => collectMoe(),
  moebiz: () => collectMoeBiz(),
  iris: () => collectIris(),
  univ: async () => { const r = await collectUnivEvents(); lastBoards = r.results; return r.events; },
};
const running = new Map<Kind, Promise<void>>();

export function isCollecting(kind: Kind) { return running.has(kind); }

/** 즉시 수집(관리자 수동 갱신 또는 첫 수집). 이미 진행 중이면 그 작업을 기다린다 */
export function runCollect(kind: Kind): Promise<void> {
  const cur = running.get(kind);
  if (cur) return cur;
  const p = (async () => {
    try {
      const items = await RUNNERS[kind]();
      upsertItems(kind, items);
      setRun(kind, true);
      markOk(kind);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setRun(kind, false, msg);
      markErr(kind, msg);
    } finally {
      running.delete(kind);
    }
  })();
  running.set(kind, p);
  return p;
}

function ensureFresh(kind: Kind) {
  const run = getRun(kind);
  const last = run.lastTry ? Date.parse(run.lastTry) : 0;
  if (Date.now() - last > REFRESH_MINUTES[kind] * 60_000) void runCollect(kind);
}

export interface Listing<T> { state: SourceState; mode: "demo" | "live"; items: T[]; message: string; collectedAt?: string; lastError?: string }

function listing<T>(kind: Kind, items: T[]): Listing<T> {
  const run = getRun(kind);
  const collecting = isCollecting(kind);
  const failedLast = !!run.lastError && (!run.lastOk || (run.lastTry ?? "") > run.lastOk);
  let state: SourceState, message: string;
  if (!items.length) {
    if (collecting || !run.lastTry) { state = "collecting"; message = "공식 사이트에서 자료를 수집하는 중입니다. 잠시 후 자동으로 표시됩니다."; }
    else if (failedLast) { state = "error"; message = `수집 실패: ${run.lastError}`; }
    else { state = "empty"; message = "수집된 자료가 없습니다."; }
  } else if (failedLast) {
    state = "stale"; message = `최근 수집이 실패해 ${run.lastOk ? new Date(run.lastOk).toLocaleString("ko-KR") : "이전"} 수집 자료를 표시합니다. (${run.lastError})`;
  } else {
    state = "ok"; message = collecting ? "공식 자료 표시 중 · 새 자료 확인 중" : "공식 자료 수집 결과";
  }
  return { state, mode: "live", items, message, collectedAt: run.lastOk, lastError: run.lastError };
}

export async function listPress(): Promise<Listing<PressRelease>> {
  if (env.dataMode === "demo") return { state: "link_only", mode: "demo", items: DEMO_PRESS, message: "DATA_MODE=demo · DEMO 예시 자료를 표시 중 (실제 자료 아님)" };
  ensureFresh("moe");
  ensureFresh("moebiz");
  // 교육부 사업공고 게시판에 같은 공고가 있으면 보도자료에서는 뺀다(공고 관리 > 교육부 사업 공고 조회에서 봄)
  const press = withoutBizNotices(getItems<PressRelease>("moe"), getItems<Announcement>("moebiz"));
  return listing("moe", press.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)));
}

export async function listAnnouncements(src: "iris" | "nrf" | "moe"): Promise<Listing<Announcement>> {
  if (env.dataMode === "demo") {
    return { state: "link_only", mode: "demo", items: DEMO_ANNOUNCEMENTS.filter((a) => a.src === src), message: "DATA_MODE=demo · 테스트용 가상 사례 (실제 공고 아님)" };
  }
  if (src === "moe") {
    ensureFresh("moebiz");
    return listing("moebiz", getItems<Announcement>("moebiz").map((a) => ({ ...a, status: moeBizStatus(a.postedAt) })).sort((a, b) => b.postedAt.localeCompare(a.postedAt) || b.id.localeCompare(a.id)));
  }
  ensureFresh("iris");
  const all = getItems<Announcement>("iris");
  // IRIS 메뉴는 IRIS 전체, 한국연구재단 메뉴는 전문기관이 한국연구재단인 IRIS 공고
  return listing("iris", src === "iris" ? all : all.filter((a) => a.src === "nrf"));
}

export async function listUnivEvents() {
  const base = { uncovered: UNCOVERED, boards: lastBoards.length ? lastBoards : null };
  if (env.dataMode === "demo") return { state: "link_only" as SourceState, mode: "demo", items: [], message: "DATA_MODE=demo · 대학 행사는 실제 수집 시에만 표시", ...base };
  ensureFresh("univ");
  const since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  // 기본 주제가 없는 행사(topics 빈 배열)도 함께 보낸다: 화면에서 "내 주제어"로 찾을 때만 보인다
  // 다른 날 게시판·언론에서 따로 들어온 같은 행사도 합친다
  const items = dedupeEvents(getItems<UnivEvent>("univ", 5000).filter((e) => (e.eventDate ?? e.postedAt) >= since && keepEvent(e, true))
    .map((e) => ({ ...e, topics: classifyEvent(e.title).topics })))
    .sort((a, b) => (b.eventDate ?? b.postedAt).localeCompare(a.eventDate ?? a.postedAt));
  return { ...listing("univ", items), ...base };
}

export function collectorInfo(kind: Kind) {
  return { ...getRun(kind), collecting: isCollecting(kind), count: getItems(kind, 5000).length };
}
