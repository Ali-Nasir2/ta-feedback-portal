import { env } from "cloudflare:workers";

type Section = "C" | "D" | "E";
const sections: Section[] = ["C", "D", "E"];

export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return Response.json({ error: "Invalid request." }, { status: 415 });
    }
    const payload = await request.json() as {
      sourceSection?: unknown;
      feedback?: Record<string, {
        overallRating?: unknown;
        assessmentChecking?: unknown;
        evaluationQuality?: unknown;
        timeManagement?: unknown;
        replySpeed?: unknown;
        fairness?: unknown;
        communicationQuality?: unknown;
        comment?: unknown;
      }>;
    };
    if (!(sections as unknown[]).includes(payload.sourceSection) || !payload.feedback || typeof payload.feedback !== "object") {
      return Response.json({ error: "Choose your section and complete the required rating." }, { status: 400 });
    }
    const sourceSection = payload.sourceSection as Section;
    const rows: Array<{
      sourceSection: Section;
      targetSection: Section;
      rating: number | null;
      assessmentChecking: number | null;
      evaluationQuality: number | null;
      timeManagement: number | null;
      replySpeed: number | null;
      fairness: number | null;
      communicationQuality: number | null;
      comment: string | null;
    }> = [];

    const metricFields = ["assessmentChecking", "evaluationQuality", "timeManagement", "replySpeed", "fairness", "communicationQuality"] as const;

    for (const targetSection of sections) {
      const value = payload.feedback[targetSection];
      if (!value || typeof value !== "object") return Response.json({ error: "Invalid feedback." }, { status: 400 });
      const overallRating = value.overallRating === null || value.overallRating === undefined ? null : value.overallRating;
      if (overallRating !== null && (!Number.isInteger(overallRating) || (overallRating as number) < 0 || (overallRating as number) > 10)) {
        return Response.json({ error: "Ratings must be whole numbers from 0 to 10." }, { status: 400 });
      }
      if (targetSection === sourceSection && overallRating === null) {
        return Response.json({ error: "An overall rating for your section’s TA is required." }, { status: 400 });
      }
      const metrics: Record<(typeof metricFields)[number], number | null> = {
        assessmentChecking: null,
        evaluationQuality: null,
        timeManagement: null,
        replySpeed: null,
        fairness: null,
        communicationQuality: null,
      };
      for (const field of metricFields) {
        const candidate = value[field] === null || value[field] === undefined ? null : value[field];
        if (candidate !== null && (!Number.isInteger(candidate) || (candidate as number) < 0 || (candidate as number) > 10)) {
          return Response.json({ error: "Ratings must be whole numbers from 0 to 10." }, { status: 400 });
        }
        if (targetSection === sourceSection && candidate === null) {
          return Response.json({ error: "All detailed ratings for your section’s TA are required." }, { status: 400 });
        }
        if (targetSection !== sourceSection && candidate !== null) {
          return Response.json({ error: "Detailed ratings are only available for your own section’s TA." }, { status: 400 });
        }
        metrics[field] = candidate as number | null;
      }
      if (value.comment !== undefined && typeof value.comment !== "string") return Response.json({ error: "Invalid comment." }, { status: 400 });
      const comment = typeof value.comment === "string" ? value.comment.trim() : "";
      if (comment.length > 2000) return Response.json({ error: "Comments must be 2,000 characters or fewer." }, { status: 400 });
      if (overallRating !== null || comment || Object.values(metrics).some((rating) => rating !== null)) {
        rows.push({ sourceSection, targetSection, rating: overallRating as number | null, ...metrics, comment: comment || null });
      }
    }

    if (!env.DB) return Response.json({ error: "Feedback is temporarily unavailable. Please try again later." }, { status: 503 });
    await env.DB.batch(rows.map((row) => env.DB!.prepare(
      "INSERT INTO feedback (source_section, target_section, rating, assessment_checking, evaluation_quality, time_management, reply_speed, fairness, communication_quality, comment, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
    ).bind(row.sourceSection, row.targetSection, row.rating, row.assessmentChecking, row.evaluationQuality, row.timeManagement, row.replySpeed, row.fairness, row.communicationQuality, row.comment)));

    return Response.json({ ok: true }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "Feedback could not be submitted. Please try again later." }, { status: 500 });
  }
}
