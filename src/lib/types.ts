/** 데이터 연계 상태 (기획서 3-3) */
export type SourceState =
  | "ok" // 정상 연계
  | "collecting" // 데이터 수집 중
  | "empty" // 검색 결과 없음
  | "key_required" // API 인증키 필요
  | "approval_required" // 기관 이용 승인 필요
  | "error" // 외부 서비스 오류
  | "quota_exceeded" // API 이용 한도 초과
  | "link_only" // 공식 원문 직접 조회만 가능
  | "stale"; // 최근 수집 데이터 표시 중

export const STATE_LABEL: Record<SourceState, string> = {
  ok: "정상 연계",
  collecting: "데이터 수집 중",
  empty: "검색 결과 없음",
  key_required: "API 인증키 필요",
  approval_required: "기관 이용 승인 필요",
  error: "외부 서비스 오류",
  quota_exceeded: "API 이용 한도 초과",
  link_only: "공식 원문 직접 조회만 가능",
  stale: "최근 수집 데이터 표시 중",
};

export interface SourceInfo {
  id: string;
  group: "press" | "news" | "announcement" | "law" | "stats";
  name: string;
  state: SourceState;
  note: string;
  envKeys: string[];
  /** 실제 공식 데이터 연계 여부 (DEMO, 링크 연결은 false) */
  live: boolean;
  lastSuccessAt?: string;
  lastError?: string;
}

/** 모든 수집 자료 공통 */
export interface Provenance {
  /** "demo"이면 실제 자료가 아님. 운영 데이터와 혼합하지 않는다. */
  origin: "official" | "demo";
  sourceUrl: string;
  publisher: string;
  collectedAt?: string;
}

export interface PressRelease extends Provenance {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  dept: string;
  sentences: string[];
  attachments: { type: string; name?: string; url?: string }[];
  /** 저작권 이용조건 (예: 공공누리 제1유형) */
  license?: string;
  /** 상세 페이지까지 읽었는지 */
  detailFetched?: boolean;
}

export type AnnStatus = "공고예정" | "공고중" | "마감";

export interface Announcement extends Provenance {
  id: string;
  src: "iris" | "nrf" | "moe";
  /** 공고 원문 첨부파일 이름 (교육부 사업공고처럼 본문 없이 첨부로만 공고하는 경우) */
  attachments?: { type: string; name: string }[];
  title: string;
  purpose: string;
  ministry: string;
  agency: string;
  postedAt: string;
  startAt: string;
  endAt: string;
  endTime: string;
  status: AnnStatus;
  eligibility: string;
  exclusion: string;
  conditions: string;
  scale: string;
  period: string;
  contact?: string;
  amended?: boolean;
}

export interface NewsArticle {
  title: string;
  press?: string;
  date?: string;
  description: string;
  url: string;
  provider: "bigkinds" | "naver";
}

export interface NewsResult {
  provider: "bigkinds" | "naver" | "link_only";
  state: SourceState;
  message: string;
  articles: NewsArticle[];
  links: { label: string; url: string }[];
}
