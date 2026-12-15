import "server-only";
import { createHash } from "node:crypto";
import { BOARDS, type Board, type Region } from "@/config/univEvents";
import { classifyEvent, coreBody, dedupeEvents, excerpt, keepEvent, RULES_VERSION, type Openness } from "@/lib/engine/events";
import { collectNewsEvents } from "./univNews";

const shiftDays = (ymd: string, n: number) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
import { htmlToText, politeFetch } from "../scrape";
import { getItem } from "../db";
import { findEventDate, parseBoard, titleEventDate } from "./univBoard";

/**
 * 서울 소재 4년제·거점국립대 게시판에서 교육혁신 관련 행사(포럼·컨퍼런스·워크숍 등) 수집
 * - 같은 대학 사이트는 초당 1회 이하(politeFetch), 서로 다른 사이트는 동시에 읽는다
 * - 제목으로 1차 선별 → 상세 본문으로 주제·외부 공개 여부·행사 일시 확인
 * - 상세 주소가 없는 게시판(자바스크립트 링크)은 제목만으로 분류하고 공개 여부는 "확인 필요"
 */
export interface UnivEvent {
  id: string;
  univ: string;
  region: Region;
  group?: "대학" | "협의체";
  /** board: 대학·협의체 게시판, news: 교육 전문 언론 보도(board 칸에 매체 이름) */
  source?: "board" | "news";
  /** 교육혁신 담당 부서(교수학습센터 등) 게시판에서 나온 글인지 */
  fromInnov?: boolean;
  board: string;
  boardUrl: string;
  title: string;
  url: string;
  postedAt: string;
  eventDate?: string;
  types: string[];
  topics: string[];
  openness: Openness;
  openEvidence: string[];
  closedEvidence: string[];
  excerpt?: string;
  detailFetched: boolean;
  /** 이 행사를 분류한 규칙 버전 */
  rulesVersion?: number;
  collectedAt: string;
}

export interface BoardResult { univ: string; region: Region; group: "대학" | "협의체" | "언론"; kind?: string; label: string; url: string; ok: boolean; rows: number; matched: number; error?: string }

const DAYS = 120; // 최근 게시물만
const MAX_DETAILS_PER_BOARD = 8;
/** 기본 주제에 안 맞는 행사(내 주제어 후보)의 상세 조회는 게시판당 이만큼까지. 남은 것은 제목만으로 저장 */
const MAX_CANDIDATE_DETAILS = 4;
const idOf = (s: string) => "EV-" + createHash("sha1").update(s).digest("hex").slice(0, 16);

function cutoff(): string {
  const d = new Date(Date.now() - DAYS * 864e5);
  return d.toISOString().slice(0, 10);
}

async function collectBoard(b: Board): Promise<{ events: UnivEvent[]; result: BoardResult }> {
  const result: BoardResult = { univ: b.univ, region: b.region, group: b.group, kind: b.kind, label: b.label, url: b.url, ok: false, rows: 0, matched: 0 };
  const events: UnivEvent[] = [];
  try {
    const rows = parseBoard(await politeFetch(b.url), b.url).filter((r) => r.date >= cutoff());
    result.ok = true;
    result.rows = rows.length;
    let details = 0, candDetails = 0;
    // 제목에 행사 형태가 있고 제외 대상이 아닌 글만 본다. 기본 주제에 맞는 글을 먼저(상세 조회 몫을 먼저 씀),
    // 주제가 없는 글은 "내 주제어" 후보로 저장한다
    const picked = rows.map((r) => ({ r, first: classifyEvent(r.title) }))
      .filter(({ first }) => !first.excluded && first.types.length > 0)
      .sort((a, b) => Number(b.first.topics.length > 0) - Number(a.first.topics.length > 0));
    for (const { r, first } of picked) {
      const isCandidate = !first.topics.length;
      const id = idOf(`${r.url}|${r.title}|${r.date}`);
      const prev = getItem<UnivEvent>("univ", id);
      let body = "";
      let fetched = false;
      if (prev && prev.rulesVersion === RULES_VERSION && (prev.detailFetched || !r.hasDetail)) {
        // 저장된 글도 현재 규칙으로 주제를 다시 매김
        if (keepEvent(prev, true)) events.push({ ...prev, eventDate: prev.eventDate ?? titleEventDate(prev.title, prev.postedAt) ?? undefined, topics: classifyEvent(prev.title).topics, collectedAt: new Date().toISOString() });
        continue;
      }
      if (r.hasDetail && details < MAX_DETAILS_PER_BOARD && (!isCandidate || candDetails < MAX_CANDIDATE_DETAILS)) {
        details++;
        if (isCandidate) candDetails++;
        try { body = htmlToText(await politeFetch(r.url)).slice(0, 30000); fetched = true; } catch { /* 다음 수집 때 재시도 */ }
      }
      // 메뉴·바닥글을 걸러 낸 게시물 본문만으로 판단
      const main = fetched ? coreBody(body, r.title) : "";
      const c = classifyEvent(r.title, main);
      if (c.excluded || !c.types.length) continue;
      // 행사 일시: 게시일보다 한참 이전 날짜는 다른 글의 날짜로 보고 버림
      // 본문에 없으면(포스터 이미지·PDF만 있는 글) 제목의 "12/15(화)" 같은 날짜를 쓴다
      let eventDate = (fetched ? findEventDate(main) : null) ?? titleEventDate(r.title, r.date) ?? undefined;
      if (eventDate && eventDate < shiftDays(r.date, -30)) eventDate = undefined;
      events.push({
        id, univ: b.univ, region: b.region, group: b.group, source: "board", fromInnov: b.kind === "innov", board: b.label, boardUrl: b.url,
        title: r.title, url: r.url, postedAt: r.date, eventDate,
        types: c.types, topics: c.topics, openness: c.openness,
        openEvidence: c.openEvidence, closedEvidence: c.closedEvidence,
        excerpt: fetched && main ? excerpt(main) : undefined,
        detailFetched: fetched, rulesVersion: RULES_VERSION, collectedAt: new Date().toISOString(),
      });
    }
    result.matched = events.filter((e) => e.topics.length > 0).length;
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    console.warn(`[univ] ${b.univ} ${b.label} 수집 실패: ${result.error}`);
  }
  return { events, result };
}

/** 모든 게시판 수집. 같은 호스트는 순서대로, 다른 호스트는 동시에 */
export async function collectUnivEvents(boards: Board[] = BOARDS, withNews = true): Promise<{ events: UnivEvent[]; results: BoardResult[] }> {
  const byHost = new Map<string, Board[]>();
  for (const b of boards) {
    const h = new URL(b.url).host;
    byHost.set(h, [...(byHost.get(h) ?? []), b]);
  }
  // 사이트 수가 많으므로 동시에 여는 사이트는 16곳으로 제한(같은 사이트 안에서는 순서대로)
  const groups = [...byHost.values()];
  const flat: { events: UnivEvent[]; result: BoardResult }[] = [];
  await Promise.all(Array.from({ length: Math.min(16, groups.length) }, async () => {
    for (let list = groups.shift(); list; list = groups.shift()) {
      for (const b of list) flat.push(await collectBoard(b));
    }
  }));
  // 게시판에 직접 접속하지 못하는 대학·부서는 교육 전문 언론 보도로 보완
  const news = withNews ? await collectNewsEvents() : [];
  // 같은 행사는 한 번만: 대학 게시판 > 협의체 게시판 > 언론 보도 순으로 남기고, 없는 행사일은 다른 글에서 보완
  const events = dedupeEvents([...flat, ...news].flatMap((x) => x.events))
    .sort((a, b) => (b.eventDate ?? b.postedAt).localeCompare(a.eventDate ?? a.postedAt));
  const order = (r: BoardResult) => (r.group === "언론" ? 1 : 0);
  return { events, results: [...flat, ...news].map((x) => x.result).sort((a, b) => order(a) - order(b) || a.univ.localeCompare(b.univ, "ko")) };
}
