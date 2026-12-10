import {
  CLASS_LABEL, CONSULT_FIT_THRESHOLD, FACTORS, FIELDS, RULES,
  type ClassNo, type ReviewState,
} from "@/config/classification";

export interface ClassifyInput {
  title: string;
  purpose: string;
  eligibility: string;
  exclusion?: string;
  conditions?: string;
  amended?: boolean;
}

export interface Evidence { ruleId: string; rule: string; match: string }

export interface Fit { score: number; fields: string[] }

export interface Analysis {
  classes: ClassNo[];
  primary: ClassNo;
  primaryLabel: string;
  /** 1순위일 때 '기관 유형상 참여 가능·세부 요건 확인 필요' */
  qualifier: string;
  evidence: Evidence[];
  factors: { key: string; name: string; items: string[] }[];
  modes: string[];
  flags: string[];
  review: ReviewState;
  adjustment: string[];
  fit: Fit;
}

const norm = (s: string | undefined) => (s ?? "").replace(/\s+/g, "");

/** 사업 적합도: 신청 자격과 별도로 평가 (0~100) */
export function scoreFit(title: string, purpose: string, weights?: Record<string, number>): Fit {
  const text = `${title} ${purpose}`;
  const hit = FIELDS.filter((f) => f.pattern.test(text));
  const sum = hit.reduce((s, f) => s + (weights?.[f.name] ?? f.weight), 0);
  return { score: Math.min(100, sum * 2), fields: hit.map((f) => f.name) };
}

export function classify(a: ClassifyInput, weights?: Record<string, number>): Analysis {
  const fields = { eligibility: norm(a.eligibility), exclusion: norm(a.exclusion), conditions: norm(a.conditions) };
  const all = fields.eligibility + fields.exclusion + fields.conditions;
  const evidence: Evidence[] = [];
  const hit: Record<string, boolean> = {};

  for (const r of RULES) {
    // RGEN은 다른 대학 유형 규칙이 없을 때만 적용
    if (r.id === "RGEN" && (hit.R5 || hit.RALL || hit.R1)) continue;
    const text = r.on.map((k) => fields[k]).join("|");
    const m = text.match(r.pattern);
    hit[r.id] = !!m;
    if (m) evidence.push({ ruleId: r.id, rule: r.name, match: m[0] });
  }

  const fit = scoreFit(a.title, a.purpose, weights);
  const classes = new Set<ClassNo>();
  const flags: string[] = [];
  let review: ReviewState = "자동 분류";
  let qualifier = "";
  const positive = hit.R5 || hit.RKNOU || hit.RALL;

  if (a.amended) flags.push("변경공고: 신청 자격 변경 여부를 이전 공고와 대조 필요");

  if (!fields.eligibility) {
    classes.add(2);
    review = "원문 확인 필요";
    flags.push("원문 추가 확인 필요: 공고 본문에서 신청 자격을 찾지 못함(첨부파일 확인 필요)");
  } else if (hit.REXC && hit.REXCEPT) {
    classes.add(2); classes.add(4);
    review = "담당자 검토 필요";
    flags.push("제외 조건과 예외 조항이 함께 있어 자동 확정하지 않음");
  } else if (hit.REXC && positive) {
    classes.add(2);
    review = "담당자 검토 필요";
    flags.push("긍정 표현과 제외 조건이 충돌");
  } else if (positive) {
    classes.add(1);
    qualifier = "기관 유형상 참여 가능·세부 요건 확인 필요";
  } else if (hit.R1 || hit.REXC) {
    if (fit.score >= CONSULT_FIT_THRESHOLD) classes.add(3);
    else {
      classes.add(5);
      flags.push("사업 목적과 방송대 기능의 부합도가 낮아 참고 사업으로 분류");
    }
  } else if (hit.RNAT || hit.RGEN) {
    classes.add(2);
  } else {
    classes.add(2);
    review = "담당자 검토 필요";
  }
  if (hit.RCO && !classes.has(1)) classes.add(4);

  // 제한 요인: 공고에서 확인된 문구가 있을 때만 (근거 없는 요인 추가 금지)
  const factorKeys: string[] = [];
  if (hit.R1 || hit.REXC || FACTORS.가.pattern.test(fields.eligibility)) factorKeys.push("가");
  for (const k of ["나", "다", "라", "마", "바", "사"]) if (FACTORS[k].pattern.test(all)) factorKeys.push(k);
  const showFactors = classes.has(3) || classes.has(4) || classes.has(5);
  const factors = (showFactors ? factorKeys : factorKeys.filter((k) => k !== "가"))
    .map((k) => ({ key: k, name: FACTORS[k].name, items: FACTORS[k].items }));

  const modes: string[] = [];
  if (classes.has(1)) modes.push("주관기관");
  if (/공동연구개발기관은[^.]{0,10}제한없음|참여기관제한없음/.test(all)) modes.push("공동연구개발기관·참여기관");
  else if (hit.RCO) modes.push("공동수행·컨소시엄 (허용 범위 원문 확인)");
  if (hit.RIND) modes.push("소속 교원 개인 연구자 자격");

  const adjustment: string[] = [];
  if (classes.has(2)) adjustment.push("신청 자격에 대한 공식 해석 확인");
  if (classes.has(3)) {
    if (factorKeys.includes("가")) adjustment.push("사업 공고 변경 또는 차년도 사업 설계 반영 검토");
    adjustment.push("제한 근거 단계(법령·기본계획·지침·공고문) 불명확: 추가 검토 필요");
  }
  if (classes.has(4)) adjustment.push("기존 지침 범위 내 참여 방식 확인");

  const sorted = [...classes].sort() as ClassNo[];
  const primary = sorted[0];
  return {
    classes: sorted, primary, primaryLabel: CLASS_LABEL[primary], qualifier,
    evidence, factors, modes, flags, review, adjustment, fit,
  };
}
