import { expiredSessionCookie } from "@/lib/ta-session";

export async function POST() {
  return Response.json({ ok: true }, { headers: { "set-cookie": expiredSessionCookie, "cache-control": "no-store" } });
}
