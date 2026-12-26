import { NextResponse } from "next/server";
import { deleteCategory, readCategories, saveCategory } from "@/lib/category-disk";
import { deleteCatalogPiecesForCollection } from "@/lib/catalog-disk";
import { houseKeyOk } from "@/lib/house-key";
import type { Collection, Kind, Pattern } from "@/lib/types";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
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
    return NextResponse.json({ categories: await readCategories() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the categories.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as Partial<Collection> & { kind?: Kind; pattern?: Pattern };
  try {
    const category = await saveCategory(body);
    return NextResponse.json({ category }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this category.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}

export async function DELETE(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Name the category to remove." }, { status: 400, headers });
  }
  try {
    await deleteCatalogPiecesForCollection(id);
    await deleteCategory(id);
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not remove this category.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
