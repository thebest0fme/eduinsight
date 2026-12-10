import "server-only";
import type { Announcement, PressRelease } from "@/lib/types";
import { LINKS } from "@/lib/links";

/**
 * DEMO 데이터 — 실제 자료가 아님.
 * DATA_MODE=demo 일 때만 화면에 나가며, 모든 항목은 origin:"demo"로 표시된다.
 * 공고 12건은 기획서 20-2 테스트 시나리오를 재현한 "테스트용 가상 사례"다.
 */
const d = { origin: "demo" as const, publisher: "DEMO" };

export const DEMO_PRESS: PressRelease[] = [
  { id: "DEMO-MOE-008", title: "「2027년 대학혁신지원사업 기본계획」 시안 발표", date: "2026-12-04", dept: "대학재정지원과", sentences: ["대학 자율혁신과 지역 연계를 강화하는 방향으로 사업 구조를 개편한다.", "성인학습자 친화형 학사제도 운영 실적을 성과지표에 반영한다."], attachments: [{ type: "PDF" }, { type: "HWPX" }] },
  { id: "DEMO-MOE-007", title: "성인학습자 친화형 대학 체제 전환을 위한 평생교육 개편 방안", date: "2026-12-02", dept: "평생학습정책과", sentences: ["재직자 재교육과 비학위과정을 대학 평생교육의 핵심 기능으로 확대한다.", "원격교육 기반 학점 인정 범위를 넓힌다."], attachments: [{ type: "PDF" }, { type: "HWP" }] },
  { id: "DEMO-MOE-006", title: "원격대학 학사제도 개선을 위한 「고등교육법 시행령」 일부개정령안 입법예고", date: "2026-11-28", dept: "고등교육정책과", sentences: ["원격대학의 수업 운영 및 학점 인정 기준을 정비한다."], attachments: [{ type: "PDF" }] },
  { id: "DEMO-MOE-005", title: "대학 인공지능 교육 확산을 위한 ‘AI 인재양성 협의체’ 출범", date: "2026-11-26", dept: "인재양성정책과", sentences: ["대학 간 AI 교육과정 공동 개발과 콘텐츠 공유를 추진한다."], attachments: [{ type: "PDF" }] },
  { id: "DEMO-MOE-004", title: "2027학년도 대학 신입생 충원 전망과 지역대학 지원 방향", date: "2026-11-24", dept: "지역인재정책과", sentences: ["학령인구 감소에 대응해 지역혁신 연계 지원을 확대한다."], attachments: [{ type: "PDF" }, { type: "HWPX" }] },
  { id: "DEMO-MOE-003", title: "마이크로디그리 학점 인정 확대를 위한 학점인정 기준 개정", date: "2026-11-20", dept: "평생학습정책과", sentences: ["단기 비학위과정 이수 결과의 학점 인정 절차를 마련한다."], attachments: [{ type: "HWP" }] },
  { id: "DEMO-MOE-002", title: "초등 늘봄학교 2학기 운영 현황 점검 결과", date: "2026-11-18", dept: "늘봄학교지원과", sentences: ["학교별 운영 현황을 점검하고 개선 과제를 도출했다."], attachments: [{ type: "PDF" }] },
  { id: "DEMO-MOE-001", title: "재직자 재교육 활성화를 위한 대학-기업 협력 모델 공모", date: "2026-11-14", dept: "직업교육정책과", sentences: ["디지털 전환 분야 재직자 대상 단기 교육과정을 대학과 기업이 공동 운영한다."], attachments: [{ type: "PDF" }] },
].map((p) => ({ ...p, ...d, sourceUrl: LINKS.moePress }));

type A = Omit<Announcement, "origin" | "publisher" | "sourceUrl">;
const ann: A[] = [
  { id: "DEMO-A01", src: "nrf", title: "성인학습자 디지털 역량강화 대학 지원사업", purpose: "원격·온라인 기반으로 성인학습자의 AI·디지털 역량 교육과정을 개발하고 운영한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-20", startAt: "2026-12-01", endAt: "2026-12-22", endTime: "18:00", status: "공고중", eligibility: "고등교육법 제2조 제1호부터 제5호까지의 학교로서 원격대학을 포함한 고등교육기관", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "2027.3~2028.2" },
  { id: "DEMO-A02", src: "nrf", title: "국립대학 평생교육 거점 운영 사업", purpose: "국립대학의 평생교육 기능을 강화하고 재직자 재교육 과정을 운영한다.", ministry: "교육부", agency: "국가평생교육진흥원", postedAt: "2026-11-25", startAt: "2026-12-05", endAt: "2027-01-08", endTime: "17:00", status: "공고중", eligibility: "국립대학(한국방송통신대학교 포함)", exclusion: "", conditions: "", scale: "과제당 5억원 내외", period: "1년" },
  { id: "DEMO-A03", src: "iris", title: "디지털 교육혁신 선도모델 개발", purpose: "대학 교육과정에 AI 기반 학습분석을 적용하는 선도모델을 개발한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-18", startAt: "2026-11-28", endAt: "2026-12-19", endTime: "18:00", status: "공고중", eligibility: "고등교육법 제2조에 따른 학교", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "2년" },
  { id: "DEMO-A04", src: "iris", title: "국립대학 교육 인프라 고도화 지원", purpose: "국립대학의 교육 인프라와 학습지원 체계를 고도화한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-30", startAt: "2026-12-10", endAt: "2027-01-15", endTime: "18:00", status: "공고중", eligibility: "국립대학", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "원문 확인 필요" },
  { id: "DEMO-A05", src: "nrf", title: "지역혁신 중심 대학 지원체계 연계 사업", purpose: "지역 산업과 연계한 재직자 재교육 및 지역혁신 교육과정을 운영한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-15", startAt: "2026-11-25", endAt: "2026-12-26", endTime: "18:00", status: "공고중", eligibility: "고등교육법 제2조 제1호에 따른 대학에 한함", exclusion: "", conditions: "신청 대학은 비수도권 지역 소재 대학이어야 하며 대면 집합교육 운영 실적을 제출한다. 대응투자 10% 이상 자체부담.", scale: "원문 확인 필요", period: "3년" },
  { id: "DEMO-A06", src: "iris", title: "대학 AI 융합교육 콘텐츠 공동개발", purpose: "AI 교육 콘텐츠를 대학 간 협력으로 공동 개발하고 온라인으로 공유한다.", ministry: "과학기술정보통신부", agency: "정보통신기획평가원", postedAt: "2026-11-22", startAt: "2026-12-02", endAt: "2027-01-05", endTime: "16:00", status: "공고중", eligibility: "4년제 대학. 컨소시엄 구성 시 참여기관 제한 없음", exclusion: "원격대학 및 사이버대학은 주관기관 신청 대상에서 제외", conditions: "", scale: "원문 확인 필요", period: "2년" },
  { id: "DEMO-A07", src: "iris", title: "고등교육 온라인 공동교육과정 운영 지원", purpose: "대학 간 온라인 공동교육과정을 운영하여 학습자 선택권을 넓힌다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-27", startAt: "2026-12-08", endAt: "2027-01-12", endTime: "18:00", status: "공고중", eligibility: "고등교육법 제2조 제1호 대학", exclusion: "원격대학 제외. 다만, 국립 원격대학은 공동수행기관으로 참여 가능", conditions: "", scale: "원문 확인 필요", period: "1년" },
  { id: "DEMO-A08", src: "iris", title: "중장년 직업전환 교육 R&D", purpose: "중장년층의 직업전환과 재교육을 위한 교육 모델을 연구개발한다.", ministry: "고용노동부", agency: "한국산업기술평가관리원", postedAt: "2026-12-01", startAt: "2026-12-15", endAt: "2027-01-20", endTime: "18:00", status: "공고예정", eligibility: "주관연구개발기관은 고등교육법 제2조 제1호 대학에 한함. 공동연구개발기관은 기관 유형 제한 없음", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "2년" },
  { id: "DEMO-A09", src: "nrf", title: "인문사회 학술연구 교수 지원", purpose: "인문사회 분야 교원의 학술연구와 학제 간 융합연구를 지원한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-10", startAt: "2026-11-20", endAt: "2026-12-12", endTime: "18:00", status: "공고중", eligibility: "대학 소속 전임교원 개인 연구자", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "1~3년" },
  { id: "DEMO-A10", src: "nrf", title: "대학 학습자 학업지속 지원 모델 개발", purpose: "학습자 지원과 중도탈락 예방을 위한 학업지속 지원 모델을 개발한다.", ministry: "교육부", agency: "한국연구재단", postedAt: "2026-11-28", startAt: "2026-12-04", endAt: "2026-12-30", endTime: "18:00", status: "공고중", eligibility: "", exclusion: "", conditions: "신청 자격은 첨부 신청요강 참조", scale: "원문 확인 필요", period: "원문 확인 필요" },
  { id: "DEMO-A11", src: "iris", title: "[변경공고] 원격교육 품질관리 체계 연구", purpose: "원격교육 품질관리와 평가 체계를 연구한다.", ministry: "교육부", agency: "한국교육학술정보원", postedAt: "2026-12-03", startAt: "2026-12-03", endAt: "2026-12-24", endTime: "18:00", status: "공고중", eligibility: "(변경) 고등교육법 제2조제5호에 따른 원격대학 포함", exclusion: "", conditions: "", scale: "원문 확인 필요", period: "1년", amended: true },
  { id: "DEMO-A12", src: "iris", title: "국립대학 반도체 공정 실습장비 구축", purpose: "국립대학의 반도체 공정 실습장비를 구축한다.", ministry: "과학기술정보통신부", agency: "한국연구재단", postedAt: "2026-10-20", startAt: "2026-10-27", endAt: "2026-11-28", endTime: "18:00", status: "마감", eligibility: "고등교육법 제2조 제1호 국립대학에 한함", exclusion: "", conditions: "대면 실습 강의실 확보 필수", scale: "원문 확인 필요", period: "3년" },
];

export const DEMO_ANNOUNCEMENTS: Announcement[] = ann.map((a) => ({
  ...a, ...d, sourceUrl: a.src === "iris" ? LINKS.iris : LINKS.nrf,
}));
