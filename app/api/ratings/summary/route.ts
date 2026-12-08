import { env } from "cloudflare:workers";

type Section = "C" | "D" | "E";
const sections: Section[] = ["C", "D", "E"];

export const dynamic = "force-dynamic";

export async function GET() {
  if (!env.DB) return Response.json({ error: "Ratings are temporarily unavailable." }, { status: 503, headers: { "cache-control": "no-store" } });
  try {
    const result = await env.DB.prepare(
      "SELECT target_section, AVG(CASE WHEN rating >= 3 THEN rating END) AS average, COUNT(CASE WHEN rating >= 3 THEN 1 END) AS responses FROM feedback GROUP BY target_section",
    ).all<{ target_section: Section; average: number | null; responses: number }>();
    const summary = new Map(result.results.map((row) => [row.target_section, row]));
    return Response.json(
      { ratings: sections.map((section) => ({ section, average: summary.get(section)?.average ?? null, responses: summary.get(section)?.responses ?? 0 })) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Ratings are temporarily unavailable." }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
