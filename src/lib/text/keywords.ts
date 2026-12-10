/**
 * 규칙 기반 한국어 키워드 추출 (생성형 AI 미사용)
 * 형태소 분석기 대신 조사·어미 제거와 불용어 사전으로 근사한다.
 * 향후 형태소 분석기(예: 서버 측 사전 기반 분석기)로 교체할 수 있도록 extract() 인터페이스를 유지한다.
 */
export const STOPWORDS = new Set([
  "교육부", "보도자료", "추진", "발표", "개최", "실시", "위한", "대한", "관련", "통해", "본격", "시행", "개선",
  "강화", "방안", "계획", "마련", "확정", "공개", "공모", "점검", "현황", "방향", "및", "등", "위해", "따른",
  "중심", "기반", "대상", "올해", "내년", "본", "시안", "출범", "운영", "결과", "일부개정령안",
]);

const JOSA = /(으로서|으로|에서|에게|까지|부터|이며|이다|하는|하고|한다|된다|되는|에는|과의|와의|의|을|를|은|는|이|가|에|와|과|로|도|만)$/;

export const ORGS = ["교육부", "한국연구재단", "국가평생교육진흥원", "한국교육개발원", "한국직업능력연구원", "한국고용정보원", "과학기술정보통신부", "고용노동부", "한국대학교육협의회"];

export interface Extracted {
  policies: string[];
  orgs: string[];
  keywords: string[];
  queries: { kind: string; query: string }[];
}

export function tokens(text: string): string[] {
  return text
    .replace(/[「」『』‘’“”'",.·:;()[\]\-~!?…<>]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function stripJosa(t: string): string {
  return t.length > 2 ? t.replace(JOSA, "") : t;
}

export function extract(title: string, body = ""): Extracted {
  const raw = `${title} ${body}`;
  const policies: string[] = [];
  for (const m of raw.matchAll(/[「『‘'"“]([^」』’'"”]{2,40})[」』’'"”]/g)) policies.push(m[1].trim());
  const orgs = ORGS.filter((o) => raw.includes(o) && o !== "교육부");

  const count = new Map<string, number>();
  for (const t of tokens(raw)) {
    if (/^\d{4}년?$/.test(t) || /^\d+(학년도|월|일|년)?$/.test(t)) continue;
    const w = stripJosa(t);
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    count.set(w, (count.get(w) ?? 0) + (title.includes(w) ? 2 : 1));
  }
  const keywords = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, 6);

  const queries = [{ kind: "제목 전체", query: title.replace(/[「」『』]/g, "").trim() }];
  if (policies[0]) queries.push({ kind: "핵심 정책명", query: policies[0] });
  if (keywords.length) queries.push({ kind: "핵심 키워드", query: keywords.slice(0, 3).join(" ") });
  const orgQ = ["교육부", orgs[0], keywords[0]].filter(Boolean).join(" ");
  if (orgs[0] || keywords[0]) queries.push({ kind: "기관+키워드", query: orgQ });
  return { policies, orgs, keywords, queries };
}
