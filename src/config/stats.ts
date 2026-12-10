/**
 * 연구주제별 통계지표 추천 규칙 (기획서 11-7)
 * "indicators"는 탐색 주제이며 실제 통계표명이 아니다. 통계표는 API로 존재가 확인된 것만 표시한다.
 */
export interface StatSource { id: string; name: string; home: string; search?: (q: string) => string; type: string }

import { dataGoSearchUrl, kosisSearchUrl } from "@/lib/links";

export const STAT_SOURCES: Record<string, StatSource> = {
  KOSIS: { id: "KOSIS", name: "KOSIS 국가통계포털", home: "https://kosis.kr/", search: kosisSearchUrl, type: "국가승인통계 포함" },
  KESS: { id: "KESS", name: "교육통계서비스(KESS)", home: "https://kess.kedi.re.kr/", type: "국가승인통계 포함" },
  ACAD: { id: "ACAD", name: "대학알리미", home: "https://www.academyinfo.go.kr/", type: "대학 공시정보" },
  EDM: { id: "EDM", name: "교육데이터플랫폼", home: "https://www.edmgr.kr/", type: "연구용 데이터(이용 신청 필요 자료 포함)" },
  NILE: { id: "NILE", name: "국가평생교육진흥원", home: "https://www.nile.or.kr/", type: "공공기관 자료" },
  DATA: { id: "DATA", name: "공공데이터포털", home: "https://www.data.go.kr/", search: dataGoSearchUrl, type: "공공데이터" },
  KRIVET: { id: "KRIVET", name: "한국직업능력연구원", home: "https://www.krivet.re.kr/", type: "공공기관 조사자료" },
  KEIS: { id: "KEIS", name: "한국고용정보원", home: "https://www.keis.or.kr/", type: "공공기관 조사자료" },
  ECOS: { id: "ECOS", name: "한국은행 ECOS", home: "https://ecos.bok.or.kr/", type: "경제통계" },
  EPTS: { id: "EPTS", name: "경제e정표", home: "https://epts.kdi.re.kr/", type: "정책 시계열" },
  MOE: { id: "MOE", name: "교육부", home: "https://www.moe.go.kr/", type: "정책자료" },
};

export interface StatTopic { name: string; pattern: RegExp; indicators: string[]; sources: string[] }

export const STAT_TOPICS: StatTopic[] = [
  { name: "학령인구 감소", pattern: /학령인구|입학자원|신입생|충원|인구감소|입학/, indicators: ["장래인구추계", "연령별 인구", "학령인구 추계", "고등학교 졸업자 현황", "대학 입학자 현황", "신입생 충원 현황"], sources: ["KOSIS", "KESS", "ACAD"] },
  { name: "성인학습자 확대", pattern: /성인학습|평생교육|평생학습|성인/, indicators: ["연령별 대학 재학생 현황", "성인 평생학습 참여율", "평생교육기관 및 프로그램 현황", "재직자 교육훈련 참여 현황", "평생학습 참여 장애 요인"], sources: ["KESS", "EDM", "NILE", "KOSIS"] },
  { name: "대학 유형별 비교", pattern: /원격대학|방송대|방송통신|일반대학|유형별|비교|학생구성/, indicators: ["대학 유형별 학생 수", "연령별 재학생 구성", "입학 및 졸업 현황", "중도탈락률", "대학 재정", "교원 및 교육여건"], sources: ["KESS", "ACAD", "EDM"] },
  { name: "AI 교육과정 개발", pattern: /AI|인공지능|디지털|정보격차/, indicators: ["디지털 정보격차", "디지털 역량", "인공지능 활용 현황", "산업별 인력 수요", "기업 및 재직자 교육훈련 수요"], sources: ["KOSIS", "DATA", "KRIVET", "KEIS"] },
  { name: "미래 노동시장 변화", pattern: /고령화|노동시장|중장년|재취업|고용|직업전환|재교육/, indicators: ["장래인구추계", "연령별 경제활동인구", "산업별·직업별 고용 현황", "중장년층 취업 및 재취업", "성인 직업교육 참여"], sources: ["KOSIS", "KEIS", "ECOS", "KESS"] },
  { name: "대학 중도탈락", pattern: /중도탈락|학업지속|학업중단|이탈/, indicators: ["대학 유형별 중도탈락 현황", "학생 연령별·학적별 현황", "교육 참여 및 학습지원 관련 조사", "이용 신청이 가능한 연구용 교육 데이터"], sources: ["EDM", "KESS", "ACAD"] },
  { name: "평생교육 수요", pattern: /수요|교육수요/, indicators: ["연령별 교육 참여 및 교육 수요", "평생학습 참여 장애 요인", "재직자 교육훈련 참여 현황"], sources: ["NILE", "KESS", "KOSIS"] },
  { name: "교육정책 변천", pattern: /정책변천|변천|추진경과|기본계획|정책/, indicators: ["정부 주요 교육정책 추진 경과", "평생교육 기본계획", "대학 재정지원 정책 변천", "정책 시행 전후 비교용 지표"], sources: ["EPTS", "MOE", "KOSIS", "KESS"] },
];

export function matchTopics(q: string): { topic: StatTopic; reason: string }[] {
  const qn = q.replace(/\s/g, "");
  return STAT_TOPICS.flatMap((t) => {
    if (t.name === q.trim()) return [{ topic: t, reason: "연구주제 직접 선택" }];
    const m = qn.match(t.pattern);
    return m ? [{ topic: t, reason: `검색어의 “${m[0]}”가 주제 사전과 일치` }] : [];
  });
}
