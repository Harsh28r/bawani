import { NextResponse } from "next/server";
import { setPieceHold } from "@/lib/catalog-disk";
import { houseKeyOk } from "@/lib/house-key";
import { loginMay } from "@/lib/login-disk";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

export async function POST(request: Request) {
  if (!houseKeyOk(request)) {
    return NextResponse.json({ error: "Locked." }, { status: 401, headers });
  }
  const body = (await request.json()) as { id?: string; held?: boolean; by?: string };
  const id = body.id?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Name the cloth." }, { status: 400, headers });
  }
  try {
    if (body.by && !(await loginMay(body.by, "hold"))) {
      return NextResponse.json({ error: "This login does not have the Sell / Hold permission." }, { status: 403, headers });
    }
    await setPieceHold(id, Boolean(body.held));
    return NextResponse.json({ id, held: Boolean(body.held) }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the signal.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
