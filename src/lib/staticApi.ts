/**
 * 정적 사이트(GitHub Pages) 모드의 API 대체
 * 서버가 없으므로 /api/... 요청을 매일 만들어 둔 JSON 파일이나 브라우저 안의 계산으로 바꾼다.
 * 생성형 AI·외부 API는 호출하지 않는다.
 */
import { classify } from "./engine/classify";
import { mapTopic } from "@/config/laws";
import { matchTopics, STAT_SOURCES } from "@/config/stats";
import { FIELDS } from "@/config/classification";
import { extract } from "./text/keywords";
import { newsLinks } from "./newsLinks";

export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC === "1";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

async function file(name: string) {
  const r = await fetch(`${BASE}/data/${name}?v=${new Date().toISOString().slice(0, 13)}`);
  if (!r.ok) throw new Error(`자료 파일을 불러오지 못했습니다(${r.status})`);
  return r.json();
}

export async function staticApi(url: string, init?: RequestInit): Promise<unknown> {
  const u = new URL(url, "http://x");
  const q = (u.searchParams.get("q") ?? "").trim();
  switch (u.pathname) {
    case "/api/press": return file("press.json");
    case "/api/announcements": {
      const src = u.searchParams.get("src");
      return file(src === "nrf" ? "announcements-nrf.json" : src === "moe" ? "announcements-moe.json" : "announcements-iris.json");
    }
    case "/api/status": return file("status.json");
    case "/api/events": return file("univ-events.json");
    case "/api/news": {
      const from = u.searchParams.get("from") ?? undefined, until = u.searchParams.get("until") ?? undefined;
      return { provider: "link_only", state: "link_only", articles: [], links: newsLinks(q, from, until),
        message: "공개 사이트 버전은 뉴스 API를 쓰지 않습니다. 아래 버튼으로 공식 검색 화면에서 확인하세요." };
    }
    case "/api/law":
      return { q, target: u.searchParams.get("target") ?? "law", recommended: mapTopic(q),
        official: { state: "link_only", hits: [], message: "공개 사이트 버전은 법령 API를 쓰지 않습니다. 국가법령정보센터에서 본문을 확인하세요." } };
    case "/api/stats": {
      const keyword = extract(q).keywords.slice(0, 3).join(" ") || q;
      return { q, keyword,
        topics: matchTopics(q).map(({ topic, reason }) => ({ name: topic.name, reason, indicators: topic.indicators,
          sources: topic.sources.map((id) => { const s = STAT_SOURCES[id]; return { id, name: s.name, type: s.type, url: s.search ? s.search(keyword) : s.home, searchLinked: !!s.search }; }) })),
        kosis: { state: "link_only", tables: [], message: "공개 사이트 버전은 KOSIS API를 쓰지 않습니다. 아래 링크로 KOSIS에서 검색하세요." } };
    }
    case "/api/classify": {
      const b = JSON.parse(String(init?.body ?? "{}"));
      return classify({ title: b.title || "직접 입력 공고", purpose: b.purpose ?? "", eligibility: b.eligibility ?? "", exclusion: b.exclusion ?? "", conditions: b.conditions ?? "" });
    }
    case "/api/settings": return { fitWeights: Object.fromEntries(FIELDS.map((f) => [f.name, f.weight])) };
    case "/api/collect": return { started: false, message: "이 사이트는 매일 오전 7시에 자동으로 갱신됩니다." };
    default: throw new Error("공개 사이트 버전에서는 지원하지 않는 기능입니다");
  }
}
