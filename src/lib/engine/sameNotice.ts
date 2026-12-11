/**
 * 교육부 보도자료 중 교육부 사업공고와 같은 공고를 알리는 글 찾기
 * 보도자료 제목과 사업공고 제목은 표현이 조금씩 다르다
 *   예) 보도자료 "2027년 첨단산업 특성화대학 재정지원 사업 공고 안내"
 *       사업공고 "2027년 첨단산업 특성화대학 재정지원 사업 및 특성화대학 지정 신청 통합 공고"
 * 그래서 꼬리말을 뗀 핵심 제목이 서로 포함되거나 글자쌍(바이그램) 유사도가 높고,
 * 게시일이 14일 이내이면 같은 공고로 본다. 정책 발표 등 일반 보도자료를 잘못 빼지 않도록
 * 보도자료 제목에 공고·공모·모집·신청이 있을 때만 비교한다.
 */
const NOTICE_WORD = /공고|공모|모집|신청|접수/;

export function coreTitle(t: string): string {
  return t
    .replace(/\[[^\]]*\]|\([^)]*\)|<[^>]*>|「|」|『|』/g, " ")
    .replace(/(통합\s*)?(공고|공모|모집|신청|접수)?\s*(안내|알림|실시|개최|계획)?\s*$/g, "")
    .replace(/(사업|공고|공모)\s*$/g, "")
    .replace(/[\s·,.'"“”‘’~!?-]/g, "")
    .toLowerCase();
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) { const b = s.slice(i, i + 2); m.set(b, (m.get(b) ?? 0) + 1); }
  return m;
}

/** 글자쌍 Dice 유사도 (0~1) */
export function similarity(a: string, b: string): number {
  const A = bigrams(a), B = bigrams(b);
  let inter = 0, total = 0;
  for (const [k, n] of A) { inter += Math.min(n, B.get(k) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return total ? (2 * inter) / total : 0;
}

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

export function isSameNotice(press: { title: string; date: string }, biz: { title: string; postedAt: string }): boolean {
  if (!NOTICE_WORD.test(press.title)) return false;
  if (press.date && biz.postedAt && dayDiff(press.date, biz.postedAt) > 14) return false;
  const p = coreTitle(press.title), q = coreTitle(biz.title);
  if (p.length < 8 || q.length < 8) return false;
  if (p.includes(q) || q.includes(p)) return true;
  return similarity(p, q) >= 0.6;
}

/** 보도자료 목록에서 사업공고와 겹치는 글을 뺀다 */
export function withoutBizNotices<T extends { title: string; date: string }>(press: T[], biz: { title: string; postedAt: string }[]): T[] {
  if (!biz.length) return press;
  return press.filter((p) => !biz.some((b) => isSameNotice(p, b)));
}
