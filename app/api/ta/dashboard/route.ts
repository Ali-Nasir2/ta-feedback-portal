import { env } from "cloudflare:workers";
import { getSignedInTa, type Section } from "@/lib/ta-session";

export async function GET(request: Request) {
  const section = await getSignedInTa(request);
  if (!section) return Response.json({ error: "Sign in to view this dashboard." }, { status: 401, headers: { "cache-control": "no-store" } });
  if (!env.DB) return Response.json({ error: "Results are temporarily unavailable." }, { status: 503, headers: { "cache-control": "no-store" } });

  try {
    const summary = await env.DB.prepare(
      "SELECT source_section, AVG(rating) AS average, COUNT(rating) AS responses, SUM(CASE WHEN rating = 0 THEN 1 ELSE 0 END) AS zero_responses, AVG(CASE WHEN rating > 0 THEN rating END) AS non_zero_average, COUNT(CASE WHEN rating > 0 THEN 1 END) AS non_zero_responses FROM feedback WHERE target_section = ? GROUP BY source_section",
    ).bind(section).all<{ source_section: Section; average: number | null; responses: number; zero_responses: number; non_zero_average: number | null; non_zero_responses: number }>();
    const comments = await env.DB.prepare(
      "SELECT source_section, comment FROM feedback WHERE target_section = ? AND comment IS NOT NULL ORDER BY id ASC",
    ).bind(section).all<{ source_section: Section; comment: string }>();
    const responseRows = await env.DB.prepare(
      "SELECT id, source_section, rating, assessment_checking, evaluation_quality, time_management, reply_speed, fairness, communication_quality FROM feedback WHERE target_section = ? AND rating IS NOT NULL ORDER BY source_section ASC, id ASC",
    ).bind(section).all<{
      id: number;
      source_section: Section;
      rating: number;
      assessment_checking: number | null;
      evaluation_quality: number | null;
      time_management: number | null;
      reply_speed: number | null;
      fairness: number | null;
      communication_quality: number | null;
    }>();
    const detailResult = await env.DB.prepare(
      "SELECT AVG(assessment_checking) AS assessment_checking, COUNT(assessment_checking) AS assessment_checking_count, AVG(evaluation_quality) AS evaluation_quality, COUNT(evaluation_quality) AS evaluation_quality_count, AVG(time_management) AS time_management, COUNT(time_management) AS time_management_count, AVG(reply_speed) AS reply_speed, COUNT(reply_speed) AS reply_speed_count, AVG(fairness) AS fairness, COUNT(fairness) AS fairness_count, AVG(communication_quality) AS communication_quality, COUNT(communication_quality) AS communication_quality_count FROM feedback WHERE target_section = ? AND source_section = ?",
    ).bind(section, section).first<Record<string, number | null>>();
    const sections: Section[] = ["C", "D", "E"];
    const rows = new Map(summary.results.map((row) => [row.source_section, row]));
    const bySection = sections.map((sourceSection) => {
      const row = rows.get(sourceSection);
      return {
        sourceSection,
        average: row?.average ?? null,
        responses: row?.responses ?? 0,
        zeroResponses: row?.zero_responses ?? 0,
        nonZeroAverage: row?.non_zero_average ?? null,
        nonZeroResponses: row?.non_zero_responses ?? 0,
      };
    });
    const total = bySection.reduce((sum, row) => sum + row.responses, 0);
    const weightedSum = summary.results.reduce((sum, row) => sum + (row.average ?? 0) * row.responses, 0);
    const responseSequence: Record<Section, number> = { C: 0, D: 0, E: 0 };
    const responseDetails = responseRows.results.map((row) => {
      const responseNumber = ++responseSequence[row.source_section];
      const detailRatings = [
        row.assessment_checking,
        row.evaluation_quality,
        row.time_management,
        row.reply_speed,
        row.fairness,
        row.communication_quality,
      ];
      const hasAllDetails = detailRatings.every((rating) => rating !== null);
      const ratingTotal = hasAllDetails
        ? row.rating + detailRatings.reduce<number>((sum, rating) => sum + (rating ?? 0), 0)
        : null;
      return {
        sourceSection: row.source_section,
        responseNumber,
        overallRating: row.rating,
        assessmentChecking: row.assessment_checking,
        evaluationQuality: row.evaluation_quality,
        timeManagement: row.time_management,
        replySpeed: row.reply_speed,
        fairness: row.fairness,
        communicationQuality: row.communication_quality,
        total: ratingTotal,
        average: ratingTotal === null ? null : ratingTotal / 7,
      };
    });
    const result = {
      taSection: section,
      overallAverage: total ? weightedSum / total : null,
      overallResponses: total,
      overallZeroResponses: bySection.reduce((sum, row) => sum + row.zeroResponses, 0),
      overallNonZeroAverage: bySection.reduce((sum, row) => sum + (row.nonZeroAverage ?? 0) * row.nonZeroResponses, 0) /
        (bySection.reduce((sum, row) => sum + row.nonZeroResponses, 0) || 1),
      overallNonZeroResponses: bySection.reduce((sum, row) => sum + row.nonZeroResponses, 0),
      bySection,
      detailRatings: [
        { label: "Quiz, assignment & assessment checking", average: detailResult?.assessment_checking ?? null, responses: detailResult?.assessment_checking_count ?? 0 },
        { label: "Evaluation quality", average: detailResult?.evaluation_quality ?? null, responses: detailResult?.evaluation_quality_count ?? 0 },
        { label: "Time management", average: detailResult?.time_management ?? null, responses: detailResult?.time_management_count ?? 0 },
        { label: "Reply time", average: detailResult?.reply_speed ?? null, responses: detailResult?.reply_speed_count ?? 0 },
        { label: "Fairness", average: detailResult?.fairness ?? null, responses: detailResult?.fairness_count ?? 0 },
        { label: "Communication quality", average: detailResult?.communication_quality ?? null, responses: detailResult?.communication_quality_count ?? 0 },
      ],
      comments: comments.results.map((row) => ({ sourceSection: row.source_section, comment: row.comment })),
      responseDetails,
    };
    return Response.json(result, { headers: { "cache-control": "no-store, private" } });
  } catch {
    return Response.json({ error: "Results could not be loaded." }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
