import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
import { findLoginById, loginMay } from "@/lib/login-disk";
import { savePushToken } from "@/lib/push-disk";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-house-key",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

export async function POST(request: Request) {
  if (!houseKeyOk(request)) {
    return NextResponse.json({ error: "Locked." }, { status: 401, headers });
  }
  const body = (await request.json()) as { token?: string; phone?: string; role?: string; by?: string };
  const token = body.token?.trim() ?? "";
  const phone = body.phone?.trim() ?? "";
  const role = body.role?.trim() ?? "";
  if (!token || !phone) {
    return NextResponse.json({ error: "A phone and push token are required." }, { status: 400, headers });
  }
  try {
    const login = body.by ? await findLoginById(body.by) : null;
    const approver = body.by ? await loginMay(body.by, "approve").catch(() => null) : null;
    const dispatcher = role !== "super" && role !== "admin" && body.by ? await loginMay(body.by, "dispatch").catch(() => null) : null;
    if (!login && role !== "super" && role !== "admin") {
      return NextResponse.json({ error: "Sign in before order alerts are kept." }, { status: 403, headers });
    }
    const savedRole = role === "super" || role === "admin" ? role : approver ? "approve" : dispatcher ? "dispatch" : login?.person.role || role;
    await savePushToken({ token, phone, role: savedRole });
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the push token.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
