import "server-only";
import { createHash } from "node:crypto";
import { BOARDS, type Board, type Region } from "@/config/univEvents";
import { classifyEvent, coreBody, excerpt, keepEvent, RULES_VERSION, titleKey, type Openness } from "@/lib/engine/events";

const shiftDays = (ymd: string, n: number) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
import { htmlToText, politeFetch } from "../scrape";
import { getItem } from "../db";
import { findEventDate, parseBoard } from "./univBoard";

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

export interface BoardResult { univ: string; region: Region; group: "대학" | "협의체"; kind?: string; label: string; url: string; ok: boolean; rows: number; matched: number; error?: string }

const DAYS = 120; // 최근 게시물만
const MAX_DETAILS_PER_BOARD = 8;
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
    let details = 0;
    for (const r of rows) {
      const first = classifyEvent(r.title);
      // 제목에 행사 형태와 주제가 모두 있어야 상세를 본다(상세는 공개 여부·행사일 확인용)
      if (first.excluded || !first.types.length || !first.topics.length) continue;
      const id = idOf(`${r.url}|${r.title}|${r.date}`);
      const prev = getItem<UnivEvent>("univ", id);
      let body = "";
      let fetched = false;
      if (prev?.detailFetched && prev.rulesVersion === RULES_VERSION) {
        // 저장된 글도 현재 규칙으로 주제를 다시 매김
        if (keepEvent(prev)) events.push({ ...prev, topics: classifyEvent(prev.title).topics, collectedAt: new Date().toISOString() });
        continue;
      }
      if (r.hasDetail && details < MAX_DETAILS_PER_BOARD) {
        details++;
        try { body = htmlToText(await politeFetch(r.url)).slice(0, 30000); fetched = true; } catch { /* 다음 수집 때 재시도 */ }
      }
      // 메뉴·바닥글을 걸러 낸 게시물 본문만으로 판단
      const main = fetched ? coreBody(body, r.title) : "";
      const c = classifyEvent(r.title, main);
      if (!c.relevant) continue;
      // 행사 일시: 게시일보다 한참 이전 날짜는 다른 글의 날짜로 보고 버림
      let eventDate = fetched ? findEventDate(main) ?? undefined : undefined;
      if (eventDate && eventDate < shiftDays(r.date, -30)) eventDate = undefined;
      events.push({
        id, univ: b.univ, region: b.region, group: b.group, fromInnov: b.kind === "innov", board: b.label, boardUrl: b.url,
        title: r.title, url: r.url, postedAt: r.date, eventDate,
        types: c.types, topics: c.topics, openness: c.openness,
        openEvidence: c.openEvidence, closedEvidence: c.closedEvidence,
        excerpt: fetched && main ? excerpt(main) : undefined,
        detailFetched: fetched, rulesVersion: RULES_VERSION, collectedAt: new Date().toISOString(),
      });
    }
    result.matched = events.length;
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    console.warn(`[univ] ${b.univ} ${b.label} 수집 실패: ${result.error}`);
  }
  return { events, result };
}

/** 모든 게시판 수집. 같은 호스트는 순서대로, 다른 호스트는 동시에 */
export async function collectUnivEvents(boards: Board[] = BOARDS): Promise<{ events: UnivEvent[]; results: BoardResult[] }> {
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
  const seen = new Set<string>();
  // 같은 글(번호·말머리만 다름)은 한 번만. 협의체가 대학 행사를 옮겨 실은 경우 대학 원문을 남긴다
  const events = flat.flatMap((x) => x.events)
    .sort((a, b) => (a.group === "협의체" ? 1 : 0) - (b.group === "협의체" ? 1 : 0))
    .filter((e) => { const k = titleKey(e.title); return seen.has(k) ? false : (seen.add(k), true); })
    .sort((a, b) => (b.eventDate ?? b.postedAt).localeCompare(a.eventDate ?? a.postedAt));
  return { events, results: flat.map((x) => x.result).sort((a, b) => a.univ.localeCompare(b.univ, "ko")) };
}
