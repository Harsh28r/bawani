import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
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
  const body = (await request.json()) as { token?: string; phone?: string; role?: string };
  const token = body.token?.trim() ?? "";
  const phone = body.phone?.trim() ?? "";
  const role = body.role?.trim() ?? "";
  if (!token || !phone) {
    return NextResponse.json({ error: "A phone and push token are required." }, { status: 400, headers });
  }
  if (role !== "super" && role !== "admin") {
    return NextResponse.json({ error: "Only the desk keeps order alerts." }, { status: 403, headers });
  }
  try {
    await savePushToken({ token, phone, role });
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the push token.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
