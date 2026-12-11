import "server-only";
import type { PressRelease } from "@/lib/types";
import { decodeEntities, htmlToText, politeFetch } from "../scrape";
import { getItem } from "../db";

/**
 * 교육부 보도자료 게시판 수집기 (공개 웹페이지)
 * - robots.txt: /boardCnts/ 경로 허용, 첨부파일 다운로드(/*fileDown)는 금지 → 첨부는 파일명만 표시하고 원문 페이지로 연결
 * - 보도자료는 공공누리 제1유형(출처표시) 표시가 있어 출처를 밝히고 이용
 * - 게시판 HTML 구조가 바뀌면 파싱이 실패하며, 그때는 "외부 서비스 오류"로 표시된다
 */
const BASE = "https://www.moe.go.kr";
/** 교육부 게시판: 보도자료(boardID 294, 메뉴 020402), 사업공고(boardID 72761, 메뉴 020502) */
export const MOE_BOARDS = { press: { id: "294", m: "020402" }, biz: { id: "72761", m: "020502" } } as const;
type MoeBoard = { id: string; m: string };
export const moeListUrl = (page: number, b: MoeBoard = MOE_BOARDS.press) => `${BASE}/boardCnts/listRenew.do?boardID=${b.id}&m=${b.m}&s=moe&page=${page}`;
export const moeViewUrl = (seq: string, b: MoeBoard = MOE_BOARDS.press) => `${BASE}/boardCnts/viewRenew.do?boardID=${b.id}&boardSeq=${seq}&lev=0&statusYN=W&page=1&s=moe&m=${b.m}&opType=N`;

export interface MoeRow { seq: string; title: string; dept: string; date: string }

export function parseMoeList(html: string, boardId: string = MOE_BOARDS.press.id): MoeRow[] {
  const tbody = html.slice(html.indexOf("<tbody"), html.indexOf("</tbody>"));
  const rows: MoeRow[] = [];
  for (const tr of tbody.split(/<tr[\s>]/).slice(1)) {
    const seq = tr.match(new RegExp(`goView\\(\\s*'${boardId}'\\s*,\\s*'(\\d+)'`))?.[1];
    const title = tr.match(/<a[^>]*title="([^"]*)"/)?.[1];
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => htmlToText(m[1]));
    const date = tds.find((t) => /^\d{4}-\d{2}-\d{2}$/.test(t));
    if (!seq || !title || !date) continue;
    const dateIdx = tds.indexOf(date);
    rows.push({ seq, title: decodeEntities(title).trim(), dept: tds[dateIdx - 1] ?? "", date });
  }
  return rows;
}

export interface MoeDetail { sentences: string[]; attachments: { type: string; name: string }[]; license?: string }

export function parseMoeDetail(html: string, title: string): MoeDetail {
  const body = html.match(/class="synapTextWrap"[^>]*>([\s\S]*?)<\/div>\s*<section/)?.[1] ?? "";
  const norm = (s: string) => s.replace(/\s+/g, "");
  const sentences = htmlToText(body).split("\n").map((s) => s.trim())
    .filter((s) => s.length >= 15 && norm(s) !== norm(title)).slice(0, 4);
  // 첨부 목록: 보도자료는 <li><span>파일명 [크기]</span>, 사업공고는 <li>파일명 [크기]<a ...> 형태
  const attachments = [...html.matchAll(/<li>\s*(?:<span>)?\s*([^<\[]*?[^<\s][^<]*?)\s*\[\s*[\d.,]+\s*[KMG]?B\s*\]/g)]
    .map((m) => decodeEntities(m[1]).trim())
    .map((name) => ({ name, type: (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? "파일").toUpperCase() }));
  const license = /공공누리/.test(html) ? (html.match(/alt='출처표시_공공누리[^']*'/) ? "공공누리 제1유형(출처표시)" : "공공누리") : undefined;
  return { sentences, attachments, license };
}

/** 목록 pages쪽 + 새 글의 상세(maxDetails건까지)를 읽어 PressRelease로 만든다 */
export async function collectMoe(pages = 3, maxDetails = 15): Promise<PressRelease[]> {
  const rows: MoeRow[] = [];
  for (let p = 1; p <= pages; p++) rows.push(...parseMoeList(await politeFetch(moeListUrl(p))));
  if (!rows.length) throw new Error("교육부 게시판에서 목록을 읽지 못했습니다(화면 구조 변경 가능성)");
  const out: PressRelease[] = [];
  let details = 0;
  for (const r of rows) {
    const id = `MOE-${r.seq}`;
    const prev = getItem<PressRelease>("moe", id);
    let fetched = !!prev?.detailFetched;
    let d: MoeDetail | undefined = fetched && prev
      ? { sentences: prev.sentences, attachments: prev.attachments.map((a) => ({ type: a.type, name: a.name ?? "" })), license: prev.license }
      : undefined;
    if (!fetched && details < maxDetails) {
      details++;
      try { d = parseMoeDetail(await politeFetch(moeViewUrl(r.seq)), r.title); fetched = true; } catch { /* 상세 실패 시 목록 정보만, 다음 수집 때 재시도 */ }
    }
    out.push({
      id, title: r.title, date: r.date, dept: r.dept,
      sentences: d?.sentences ?? [], attachments: (d?.attachments ?? []).map((a) => ({ type: a.type, name: a.name })),
      license: d?.license, detailFetched: fetched,
      origin: "official", publisher: "교육부", sourceUrl: moeViewUrl(r.seq), collectedAt: new Date().toISOString(),
    });
  }
  return out;
}
