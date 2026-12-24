import { createHmac, timingSafeEqual } from "crypto";
import { HOUSE_KEY } from "./house-key";

export const SESSION_COOKIE = "sutra-session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_MAX_AGE = Math.floor(SESSION_TTL_MS / 1000);

export function signSession(id: string) {
  const at = Date.now();
  const payload = `${id}.${at}`;
  const sig = createHmac("sha256", HOUSE_KEY).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function readSessionValue(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, atRaw, sig] = parts;
  const at = Number(atRaw);
  if (!id || !Number.isFinite(at) || Date.now() - at > SESSION_TTL_MS) return null;
  const expected = createHmac("sha256", HOUSE_KEY).update(`${id}.${at}`).digest("hex");
  try {
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  } catch {
    return null;
  }
  return id;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  };
}
