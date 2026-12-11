/**
 * 공식 원문·검색 페이지 링크 (클라이언트/서버 공용)
 * 검색어 전달 형식이 확인된 곳만 검색어를 붙이고, 그 외는 공식 첫 화면으로 연결한다.
 */
const enc = encodeURIComponent;

export const LINKS = {
  moeHome: "https://www.moe.go.kr/",
  moePress: "https://www.moe.go.kr/boardCnts/listRenew.do?boardID=294&m=020402&page=1&s=moe",
  moeBiz: "https://www.moe.go.kr/boardCnts/listRenew.do?boardID=72761&m=020502&s=moe",
  bigkinds: "https://www.bigkinds.or.kr/",
  iris: "https://www.iris.go.kr/contents/retrieveBsnsAncmListView.do",
  nrf: "https://www.nrf.re.kr/",
  lawHome: "https://www.law.go.kr/",
};

/** 네이버 뉴스 검색 결과 페이지. sort 0=관련도, 1=최신. ds/de는 YYYY.MM.DD */
export function naverNewsUrl(q: string, sort: "0" | "1" = "0", ds?: string, de?: string): string {
  let u = `https://search.naver.com/search.naver?where=news&query=${enc(q)}&sort=${sort}`;
  if (ds && de) u += `&pd=3&ds=${ds}&de=${de}`;
  return u;
}

export function lawUrl(name: string, kind: "법률" | "대통령령" | "행정규칙" | string = "법률"): string {
  const seg = kind === "행정규칙" ? "행정규칙" : "법령";
  return `https://www.law.go.kr/${enc(seg)}/${enc(name.replace(/\s+/g, ""))}`;
}

export const kosisSearchUrl = (q: string) => `https://kosis.kr/search/search.do?query=${enc(q)}`;
export const dataGoSearchUrl = (q: string) => `https://www.data.go.kr/tcs/dss/selectDataSetList.do?keyword=${enc(q)}`;
