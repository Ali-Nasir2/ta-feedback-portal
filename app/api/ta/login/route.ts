import { authenticateAccessCode, createSessionCookie } from "@/lib/ta-session";

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { accessCode?: unknown };
    if (typeof payload.accessCode !== "string" || payload.accessCode.length < 16 || payload.accessCode.length > 128) {
      return Response.json({ error: "The access code was not accepted." }, { status: 401, headers: { "cache-control": "no-store" } });
    }
    const section = await authenticateAccessCode(payload.accessCode);
    if (!section) return Response.json({ error: "The access code was not accepted." }, { status: 401, headers: { "cache-control": "no-store" } });
    return Response.json({ ok: true }, { headers: { "set-cookie": await createSessionCookie(section), "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "TA access is temporarily unavailable." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
