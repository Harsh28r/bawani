import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { findLoginById } from "@/lib/login-disk";
import { SESSION_COOKIE, readSessionValue, sessionCookieOptions } from "@/lib/session";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store",
};

export async function GET() {
  try {
    const jar = await cookies();
    const id = readSessionValue(jar.get(SESSION_COOKIE)?.value);
    if (!id) return NextResponse.json({ person: null }, { headers });
    const found = await findLoginById(id);
    if (!found) {
      const response = NextResponse.json({ person: null }, { headers });
      response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
      return response;
    }
    return NextResponse.json(found, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read this session.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
