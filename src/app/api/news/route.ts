import { fail, isDate, json, limited, param } from "@/server/api";
import { searchNews } from "@/server/sources/news";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const tooMany = limited(req, "news", 20);
  if (tooMany) return tooMany;
  const u = new URL(req.url);
  const q = param(u, "q", 100);
  if (!q) return fail("검색어가 필요합니다");
  const from = param(u, "from", 10), until = param(u, "until", 10);
  const start = Math.min(Math.max(Number(param(u, "start", 4)) || 1, 1), 1000);
  return json(await searchNews({
    q, sort: param(u, "sort") === "date" ? "date" : "sim", start,
    from: isDate(from) ? from : undefined, until: isDate(until) ? until : undefined,
  }));
}
