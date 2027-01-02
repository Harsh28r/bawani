import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
import { readLooks, saveLook } from "@/lib/look-disk";
import type { ClothChoice } from "@/lib/types";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

function locked(request: Request) {
  return !houseKeyOk(request)
    ? NextResponse.json({ error: "Locked." }, { status: 401, headers })
    : null;
}

export async function GET(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  try {
    return NextResponse.json({ looks: await readLooks() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the cloth looks.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as Partial<ClothChoice>;
  try {
    const look = await saveLook(body);
    return NextResponse.json({ look }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this cloth look.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
