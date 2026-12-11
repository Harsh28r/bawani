import { NextResponse } from "next/server";
import { readSections, saveSections } from "@/lib/section-disk";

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

export async function GET() {
  try {
    return NextResponse.json({ sections: await readSections() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the home sections.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as { sections?: unknown };
  try {
    const sections = await saveSections(body.sections);
    return NextResponse.json({ sections }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the home sections.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
