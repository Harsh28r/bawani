import { NextResponse } from "next/server";
import { readCategories, saveCategory } from "@/lib/category-disk";
import type { Collection, Kind, Pattern } from "@/lib/types";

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
    return NextResponse.json({ categories: await readCategories() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the categories.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as Partial<Collection> & { kind?: Kind; pattern?: Pattern };
  try {
    const category = await saveCategory(body);
    return NextResponse.json({ category }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this category.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
