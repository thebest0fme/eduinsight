import "server-only";
import type { Announcement, AnnStatus } from "@/lib/types";
import { politeFetch } from "../scrape";
import { getItem } from "../db";
import { MOE_BOARDS, moeListUrl, moeViewUrl, parseMoeDetail, parseMoeList, type MoeRow } from "./moe";

/**
 * 교육부 사업공고 게시판 수집기 (교육부 > 교육부 소식 > 공지사항 > 사업공고)
 * - 보도자료와 같은 게시판 시스템: 목록(제목·담당부서·등록일)과 상세(첨부파일 이름)를 읽는다
 * - 상세 페이지에는 본문이 없고 공고문·추진계획이 HWP 첨부로만 올라온다.
 *   첨부 다운로드는 robots.txt가 금지하므로 내려받지 않는다 → 신청 자격은 "원문 확인 필요"
 * - 제재 처분·결과 발표 같은 공지는 사업 공모가 아니므로 제외한다
 */

/** 사업 공모 글: 공고·공모·모집·신청·접수 */
export const CALL = /공고|공모|모집|신청|접수|선정\s*계획|참여\s*(기관|대학)/;
/** 공모가 아닌 공지 */
export const NOT_CALL = /결과|선정\s*(대학|기관|과제)|공시\s*송달|처분|사전\s*통지|취소|변경\s*안내|설명회\s*자료|질의\s*응답|FAQ|합격|최종\s*선정|협약\s*체결/;

/** 공고번호: "교육부 공고 제2026-452호" */
const NOTICE_NO = /(교육부\s*공고\s*제?\s*\d{4}\s*-\s*\d+\s*호)/;

export function isCall(title: string): boolean {
  return CALL.test(title) && !NOT_CALL.test(title);
}

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

/** 마감일이 첨부에만 있으므로, 게시 후 45일이 지나면 마감으로 본다(화면에 "추정"으로 안내). 저장된 공고도 볼 때마다 다시 계산 */
export function moeBizStatus(postedAt: string): AnnStatus {
  return postedAt >= daysAgo(45) ? "공고중" : "마감";
}

export function toMoeAnnouncement(r: MoeRow, attachments: { type: string; name: string }[] = []): Announcement {
  const noticeNo = attachments.map((a) => a.name.match(NOTICE_NO)?.[1]).find(Boolean);
  const status = moeBizStatus(r.date);
  return {
    id: `MOE-BIZ-${r.seq}`,
    src: "moe",
    title: r.title,
    purpose: "",
    ministry: "교육부",
    agency: r.dept || "교육부",
    postedAt: r.date,
    startAt: "",
    endAt: "",
    endTime: "",
    status,
    eligibility: "",
    exclusion: "",
    conditions: "",
    scale: "원문 확인 필요",
    period: "원문 확인 필요",
    contact: r.dept ? `교육부 ${r.dept}` : undefined,
    amended: /변경|정정|수정\s*공고|재공고/.test(r.title),
    attachments,
    origin: "official",
    publisher: noticeNo ? `교육부 · ${noticeNo.replace(/\s+/g, " ")}` : "교육부",
    sourceUrl: moeViewUrl(r.seq, MOE_BOARDS.biz),
    collectedAt: new Date().toISOString(),
  };
}

type Stored = Announcement & { detailFetched?: boolean };

/** 사업공고 목록 pages쪽 + 새 공고의 상세(첨부 이름) maxDetails건까지 */
export async function collectMoeBiz(pages = 3, maxDetails = 15): Promise<Stored[]> {
  const rows: MoeRow[] = [];
  for (let p = 1; p <= pages; p++) rows.push(...parseMoeList(await politeFetch(moeListUrl(p, MOE_BOARDS.biz)), MOE_BOARDS.biz.id));
  if (!rows.length) throw new Error("교육부 사업공고 게시판에서 목록을 읽지 못했습니다(화면 구조 변경 가능성)");
  const out: Stored[] = [];
  let details = 0;
  for (const r of rows.filter((x) => isCall(x.title))) {
    const prev = getItem<Stored>("moebiz", `MOE-BIZ-${r.seq}`);
    if (prev?.detailFetched) {
      out.push({ ...toMoeAnnouncement(r, prev.attachments ?? []), detailFetched: true });
      continue;
    }
    let attachments: { type: string; name: string }[] = [];
    let fetched = false;
    if (details < maxDetails) {
      details++;
      try { attachments = parseMoeDetail(await politeFetch(moeViewUrl(r.seq, MOE_BOARDS.biz)), r.title).attachments; fetched = true; } catch { /* 다음 수집 때 재시도 */ }
    }
    out.push({ ...toMoeAnnouncement(r, attachments), detailFetched: fetched });
  }
  return out;
}
