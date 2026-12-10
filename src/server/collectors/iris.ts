import "server-only";
import type { Announcement, AnnStatus } from "@/lib/types";
import { decodeEntities, htmlToText, politeFetch } from "../scrape";
import { getItem } from "../db";

/**
 * IRIS(범부처통합연구지원시스템) 사업공고 수집기
 * - 공고 목록: IRIS 사업공고 화면이 쓰는 목록 조회 경로(retrieveBsnsAncmBtinSituList.do, 로그인 불필요, robots.txt 허용)
 *   ※ 공식 Open API가 아니라 화면용 경로이므로 IRIS 개편 시 바뀔 수 있다 → 실패하면 "외부 서비스 오류"로 표시
 * - 공고 상세: retrieveBsnsAncmView.do?ancmId= (공개 페이지, 고유 주소로 바로 연결 가능)
 * - 첨부파일(공고문 HWP·PDF)은 내려받지 않는다. 신청 자격이 첨부에만 있으면 '원문 확인 필요'로 남긴다
 * - 한국연구재단이 전문기관인 R&D 공고도 IRIS에 게시되므로 한국연구재단 메뉴에서 함께 쓴다
 */
const BASE = "https://www.iris.go.kr";
const LIST = `${BASE}/contents/retrieveBsnsAncmBtinSituList.do`;
export const irisViewUrl = (ancmId: string) => `${BASE}/contents/retrieveBsnsAncmView.do?ancmId=${encodeURIComponent(ancmId)}`;

export interface IrisRow {
  ancmId: string; ancmTl: string; ancmNo?: string; ancmDe?: string; sorgnNm?: string; blngGovdSeNm?: string;
  rcveStrDe?: string; rcveEndDe?: string; rcveStt?: string; pbofrTpSeNmLst?: string;
}

export function parseIrisList(json: unknown): { rows: IrisRow[]; totalPages: number } {
  const j = json as { listBsnsAncmBtinSitu?: IrisRow[]; paginationInfo?: { totalPageCount?: number } };
  const rows = (j.listBsnsAncmBtinSitu ?? []).filter((r) => r && /^[\w-]+$/.test(String(r.ancmId)) && r.ancmTl);
  return { rows, totalPages: Number(j.paginationInfo?.totalPageCount ?? 1) || 1 };
}

export interface IrisDetail { fields: Record<string, string>; text: string }

export function parseIrisDetail(html: string): IrisDetail {
  const fields: Record<string, string> = {};
  for (const m of html.matchAll(/<li class="write[^"]*">\s*<strong>([\s\S]*?)<\/strong>\s*<span[^>]*>([\s\S]*?)<\/span>/g)) {
    fields[htmlToText(m[1]).replace(/\s+/g, "")] = htmlToText(m[2]);
  }
  const body = html.match(/<div class="se-contents"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<div id="fileControl"/)?.[1]
    ?? html.match(/■ 공고문<\/strong>([\s\S]*?)<div id="fileControl"/)?.[1] ?? "";
  return { fields, text: htmlToText(decodeEntities(body)) };
}

/** 공고문 본문에서 신청 자격·제외 대상·사업 목적 문구를 찾아낸다 (찾지 못하면 빈 문자열 → '원문 확인 필요') */
export function extractSections(text: string): { eligibility: string; exclusion: string; purpose: string } {
  const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
  const take = (re: RegExp, after: number, max = 700) => {
    const out: string[] = [];
    lines.forEach((l, i) => { if (re.test(l)) out.push(...lines.slice(i, i + 1 + after)); });
    return [...new Set(out)].join(" ").slice(0, max);
  };
  return {
    // "신규지원 대상과제", "지원대상 사업" 같은 제목 문구는 자격 항목이 아니므로 제외
    eligibility: take(/(?<!신규\s?)(신청|지원|참여|응모)\s*(자격|대상)(?!\s*(연구개발)?\s*(과제|사업|분야))|자격\s*요건|주관(연구개발)?기관\s*(자격|은|:)|고등교육법/, 2),
    exclusion: take(/제외|참여\s*제한|신청\s*제한|지원\s*제외/, 0, 400),
    purpose: take(/(사업|공고)\s*(목적|개요)|추진\s*목적/, 1, 300) || lines.slice(0, 2).join(" ").slice(0, 300),
  };
}

const STATUS: Record<string, AnnStatus> = { 진행중: "공고중", 예정: "공고예정", 완료: "마감" };
const dash = (s?: string) => (s ?? "").replace(/\./g, "-").trim();

export function toAnnouncement(r: IrisRow, d?: IrisDetail): Announcement {
  const sec = d ? extractSections(d.text) : { eligibility: "", exclusion: "", purpose: "" };
  const agency = d?.fields["전문기관"] || r.sorgnNm || "";
  const [st, en] = (d?.fields["접수기간"] ?? "").split("~").map((s) => s.trim());
  return {
    id: `IRIS-${r.ancmId}`,
    src: agency.includes("한국연구재단") ? "nrf" : "iris",
    title: decodeEntities(r.ancmTl),
    purpose: sec.purpose,
    ministry: d?.fields["소관부처"] || r.blngGovdSeNm || "",
    agency,
    postedAt: dash(d?.fields["공고일자"] || r.ancmDe),
    startAt: dash(st || r.rcveStrDe),
    endAt: dash(en || r.rcveEndDe),
    endTime: "",
    status: STATUS[r.rcveStt ?? ""] ?? "공고중",
    eligibility: sec.eligibility,
    exclusion: sec.exclusion,
    conditions: "",
    scale: "원문 확인 필요",
    period: "원문 확인 필요",
    contact: d?.fields["사업담당자연락처"]?.slice(0, 300),
    amended: d?.fields["재공고여부"] === "Y" || /변경|정정|수정\s*공고|재공고/.test(r.ancmTl),
    origin: "official",
    publisher: `IRIS · ${agency}`,
    sourceUrl: irisViewUrl(r.ancmId),
    collectedAt: new Date().toISOString(),
  };
}

/** 본문 텍스트를 함께 저장해, 추출 규칙을 고치면 다음 수집 때 기존 공고에도 다시 적용한다 */
type Stored = Announcement & { detailFetched?: boolean; ancmNo?: string; pbofrTp?: string; bodyText?: string };

/** 접수중·접수예정 공고 목록 + 새 공고의 상세(maxDetails건까지) */
export async function collectIris(maxPages = 5, maxDetails = 30): Promise<Stored[]> {
  const rows: IrisRow[] = [];
  for (const prg of ["ancmIng", "ancmPre"]) {
    for (let p = 1, total = 1; p <= Math.min(total, maxPages); p++) {
      const body = new URLSearchParams({ ancmPrg: prg, pageIndex: String(p) });
      const json = JSON.parse(await politeFetch(LIST, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" } }));
      const r = parseIrisList(json);
      total = r.totalPages;
      rows.push(...r.rows);
    }
  }
  if (!rows.length) throw new Error("IRIS 공고 목록을 읽지 못했습니다(화면 경로 변경 가능성)");
  let details = 0;
  const out: Stored[] = [];
  for (const r of rows) {
    const prev = getItem<Stored>("iris", `IRIS-${r.ancmId}`);
    if (prev?.detailFetched) {
      // 상태는 목록 값으로 갱신하고, 저장된 본문으로 자격 문구를 다시 추출(규칙 변경 반영)
      const sec = prev.bodyText != null ? extractSections(prev.bodyText) : {};
      out.push({ ...prev, ...sec, status: STATUS[r.rcveStt ?? ""] ?? prev.status, collectedAt: new Date().toISOString() });
      continue;
    }
    let d: IrisDetail | undefined;
    if (details < maxDetails) {
      details++;
      try { d = parseIrisDetail(await politeFetch(irisViewUrl(r.ancmId))); } catch { /* 다음 수집 때 재시도 */ }
    }
    out.push({ ...toAnnouncement(r, d), detailFetched: !!d, ancmNo: r.ancmNo, pbofrTp: r.pbofrTpSeNmLst, bodyText: d?.text.slice(0, 20000) });
  }
  return out;
}
