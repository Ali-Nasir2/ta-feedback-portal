import { env } from "cloudflare:workers";

export type Section = "C" | "D" | "E";
const COOKIE_NAME = "ta_session";
const SESSION_SECONDS = 8 * 60 * 60;
const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function getSigningKey() {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET is not configured.");
  return crypto.subtle.importKey("raw", encoder.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function issueSession(section: Section) {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ section, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  const signature = await crypto.subtle.sign("HMAC", await getSigningKey(), encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function authenticateAccessCode(code: string): Promise<Section | null> {
  const configured: Array<[Section, string | undefined]> = [
    ["C", env.TA_ACCESS_CODE_C],
    ["D", env.TA_ACCESS_CODE_D],
    ["E", env.TA_ACCESS_CODE_E],
  ];
  const inputHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(code)));
  for (const [section, expected] of configured) {
    if (!expected) continue;
    const expectedHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(expected)));
    let difference = inputHash.length ^ expectedHash.length;
    for (let index = 0; index < inputHash.length; index++) difference |= inputHash[index] ^ expectedHash[index];
    if (difference === 0) return section;
  }
  return null;
}

export async function createSessionCookie(section: Section) {
  const token = await issueSession(section);
  return `${COOKIE_NAME}=${token}; Max-Age=${SESSION_SECONDS}; Path=/api/ta; HttpOnly; Secure; SameSite=Strict`;
}

export async function getSignedInTa(request: Request): Promise<Section | null> {
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const token = cookie?.slice(COOKIE_NAME.length + 1);
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  try {
    const valid = await crypto.subtle.verify("HMAC", await getSigningKey(), fromBase64Url(signature), encoder.encode(payload));
    if (!valid) return null;
    const value = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as { section?: unknown; exp?: unknown };
    if (!(value.section === "C" || value.section === "D" || value.section === "E")) return null;
    if (typeof value.exp !== "number" || value.exp < Math.floor(Date.now() / 1000)) return null;
    return value.section;
  } catch {
    return null;
  }
}

export const expiredSessionCookie = `${COOKIE_NAME}=; Max-Age=0; Path=/api/ta; HttpOnly; Secure; SameSite=Strict`;
