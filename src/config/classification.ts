/**
 * 공고 참여 가능성 분류 규칙 (기획서 5-3, 5-6)
 * ─ 교직원이 수정하는 설정 파일입니다. 패턴은 공백을 모두 지운 문장에 적용됩니다.
 *   예) "고등교육법 제2조 제5호" → "고등교육법제2조제5호"
 */
export const CLASS_LABEL = {
  1: "원격대학 직접 참여 가능",
  2: "참여 자격 확인 필요",
  3: "참여 확대 협의 검토",
  4: "간접 참여 검토",
  5: "일반 국립대학 대상 참고",
} as const;
export type ClassNo = keyof typeof CLASS_LABEL;

export interface Rule {
  id: string;
  name: string;
  pattern: RegExp;
  /** 검사 대상 필드 */
  on: ("eligibility" | "exclusion" | "conditions")[];
}

export const RULES: Rule[] = [
  { id: "R5", name: "제2조 제5호(원격대학) 포함", pattern: /고등교육법제2조제5호|제1호부터제5호|원격대학(을|를)?포함/, on: ["eligibility"] },
  { id: "RKNOU", name: "한국방송통신대학교 명시", pattern: /한국방송통신대학교(포함)?/, on: ["eligibility"] },
  { id: "RALL", name: "제2조 학교 전체", pattern: /고등교육법제2조(각호|에따른(학교|대학|고등교육기관))/, on: ["eligibility"] },
  { id: "R1", name: "제2조 제1호 한정", pattern: /고등교육법제2조제1호[^.]{0,12}?(에한함|한정|대학|국립대학)/, on: ["eligibility"] },
  { id: "REXC", name: "원격대학 제외 조건", pattern: /(원격대학|사이버대학|방송통신대학|제2조제5호)[^.]{0,20}?제외/, on: ["exclusion", "eligibility"] },
  { id: "REXCEPT", name: "제외 조항의 예외", pattern: /(다만|단,)[^.]{0,30}?(국립원격대학|방송통신대학|원격대학)[^.]{0,20}?(가능|포함|허용)/, on: ["exclusion", "eligibility"] },
  { id: "RNAT", name: "국립대학 대상", pattern: /국공립대학|국립대학|국립대/, on: ["eligibility"] },
  { id: "RGEN", name: "유형 미명시 대학", pattern: /4년제대학|대학|고등교육기관/, on: ["eligibility"] },
  { id: "RCO", name: "공동·컨소시엄 참여 경로", pattern: /공동연구개발기관|공동수행기관|컨소시엄|참여기관|협력기관|위탁/, on: ["eligibility", "exclusion", "conditions"] },
  { id: "RIND", name: "개인 연구자 자격", pattern: /개인연구자|연구자개인|전임교원/, on: ["eligibility"] },
];

/** 사업 목적 적합도가 이 값 이상이면 일반대학 한정 사업을 '협의 검토'로, 미만이면 '참고'로 분류 */
export const CONSULT_FIT_THRESHOLD = 30;

/** 제한 요인 탐지 규칙과 협의 방안 템플릿 (기획서 6-2) */
export const FACTORS: Record<string, { name: string; pattern: RegExp; items: string[] }> = {
  가: { name: "참여 대학 유형 제한", pattern: /일반국립대학|일반대학/, items: ["제1호 대학으로 한정된 근거 확인", "제5호 원격대학을 지원 대상에 추가할 수 있는지 검토", "국립 원격대학을 별도 유형으로 포함할 수 있는지 검토", "제한 근거가 법령·기본계획·지침·공고문 중 어느 단계에 있는지 확인"] },
  나: { name: "대면교육 중심 운영 요건", pattern: /대면|집합교육|오프라인|현장실습/, items: ["온라인 또는 온·오프라인 혼합교육 방식 인정 여부", "온라인 수업 운영 실적의 대체 인정", "원격교육 콘텐츠·학습관리시스템의 사업 인프라 인정", "성인학습자 친화적 운영 방식 적용 가능성"] },
  다: { name: "지역 및 소재지 제한", pattern: /소재|비수도권|본부소재지/, items: ["본부 소재지 기준과 지역대학 소재지 기준의 적용 여부", "전국 지역대학을 활용한 지역사회 연계 가능성", "지역대학 단위 또는 지역 컨소시엄 단위 참여 가능성", "지역별 교육 운영 실적의 인정 여부"] },
  라: { name: "학생 구성 및 교육 대상 제한", pattern: /학령|만\d+세|재학생에한|(?<!비)학위과정에한/, items: ["성인학습자 및 재직자의 참여 인정", "학생 연령 요건 조정", "학위과정과 비학위과정 간 교육 대상 확대", "시간제등록생 등 학습자 유형 포함 여부"] },
  마: { name: "대학 평가 및 운영 지표 제한", pattern: /전임교원확보율|교육여건|대학평가|평가지표/, items: ["원격대학 특성을 고려한 별도 평가 기준 적용", "일반대학 중심 지표의 대체 지표 검토", "콘텐츠 품질·학습지원·원격교육 인프라의 평가 반영"] },
  바: { name: "교육시설 및 재정 요건", pattern: /대응투자|자체부담|매칭|시설확보|강의실/, items: ["지역대학 시설 및 원격교육 인프라 인정", "국립 원격대학의 회계·재정 특성 고려", "대응투자 및 재원 부담 요건의 적용 범위 확인", "사업비 집행 방식 조정 가능성"] },
  사: { name: "주관기관 자격 제한", pattern: /(주관기관|주관연구개발기관)[^.]{0,25}(한정|에한함|제외)/, items: ["공동연구기관 또는 참여기관 자격 확인", "컨소시엄 참여 가능성", "교육과정·콘텐츠 개발기관으로의 참여", "위탁사업 수행 가능성"] },
};

/** 사업 적합도: 관심 사업 분야와 기본 가중치 (기획서 7-1). 관리자 화면에서 덮어쓸 수 있음 */
export const FIELDS: { name: string; pattern: RegExp; weight: number }[] = [
  { name: "대학 재정지원", pattern: /재정지원|혁신지원/, weight: 10 },
  { name: "고등교육 혁신", pattern: /혁신|선도모델/, weight: 10 },
  { name: "원격·온라인교육", pattern: /원격|온라인/, weight: 10 },
  { name: "성인·평생교육", pattern: /성인|평생/, weight: 10 },
  { name: "재직자·직업교육", pattern: /재직자|직업|재교육/, weight: 10 },
  { name: "중장년 직업전환", pattern: /중장년|직업전환/, weight: 10 },
  { name: "AI·디지털 전환", pattern: /AI|인공지능|디지털/, weight: 10 },
  { name: "교육과정·학사", pattern: /교육과정|학사/, weight: 10 },
  { name: "마이크로디그리·비학위", pattern: /마이크로디그리|비학위/, weight: 10 },
  { name: "지역혁신", pattern: /지역/, weight: 10 },
  { name: "대학 간 협력", pattern: /대학 간|협력|공동/, weight: 10 },
  { name: "교육 콘텐츠", pattern: /콘텐츠/, weight: 10 },
  { name: "학습자 지원·학업지속", pattern: /학습자 지원|학업지속|중도탈락/, weight: 10 },
  { name: "교육정책 연구", pattern: /교육정책|정책연구/, weight: 10 },
  { name: "인문사회 학술연구", pattern: /인문|사회/, weight: 10 },
  { name: "학제 간 융합연구", pattern: /융합/, weight: 10 },
];

export const REVIEW_STATES = ["자동 분류", "원문 확인 필요", "담당자 검토 필요", "담당자 검토 완료", "주관부처·전문기관 공식 확인 완료"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
