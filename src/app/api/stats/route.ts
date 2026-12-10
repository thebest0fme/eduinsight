import { json, limited, param } from "@/server/api";
import { matchTopics, STAT_SOURCES } from "@/config/stats";
import { extract } from "@/lib/text/keywords";
import { searchKosis } from "@/server/sources/kosis";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const tooMany = limited(req, "stats", 30);
  if (tooMany) return tooMany;
  const q = param(new URL(req.url), "q", 200);
  const topics = matchTopics(q);
  const keyword = extract(q).keywords.slice(0, 3).join(" ") || q;
  const topicsOut = topics.map(({ topic, reason }) => ({
    name: topic.name, reason, indicators: topic.indicators,
    sources: topic.sources.map((id) => {
      const s = STAT_SOURCES[id];
      return { id, name: s.name, type: s.type, url: s.search ? s.search(keyword) : s.home, searchLinked: !!s.search };
    }),
  }));
  // 실제 존재가 확인된 통계표는 KOSIS API 결과만 사용
  const kosis = q ? await searchKosis(keyword) : { state: "empty", tables: [], message: "" };
  return json({ q, keyword, topics: topicsOut, kosis });
}
