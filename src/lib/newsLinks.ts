import { LINKS, naverNewsUrl } from "./links";

/** 관련 기사 공식 검색 화면 링크 (서버·정적 사이트 공용) */
export function newsLinks(q: string, from?: string, until?: string) {
  const dot = (s?: string) => s?.replace(/-/g, ".");
  const links = [{ label: "네이버 뉴스에서 직접 보기", url: naverNewsUrl(q, "0") }];
  if (from && until) links.push({ label: "발표일 전후 기간으로 네이버 뉴스 보기", url: naverNewsUrl(q, "0", dot(from), dot(until)) });
  links.push({ label: "빅카인즈에서 직접 보기(검색어 복사 후 검색)", url: LINKS.bigkinds });
  return links;
}
