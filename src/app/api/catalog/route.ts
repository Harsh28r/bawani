import { NextResponse } from "next/server";
import { readCategories } from "@/lib/category-disk";
import { readCatalog, saveCatalogPhoto } from "@/lib/catalog-disk";
import { houseKeyOk } from "@/lib/house-key";
import { readSections } from "@/lib/section-disk";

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
    return NextResponse.json(
      { pieces: await readCatalog(), categories: await readCategories(), sections: await readSections() },
      { headers },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the catalog.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as {
    id?: string;
    collectionId?: string;
    collectionName?: string;
    kind?: "saree" | "dress";
    name?: string;
    fabric?: string;
    price?: number;
    mrp?: number;
    stock?: number;
    photo?: string;
    photos?: string[];
    append?: boolean;
  };
  const photos = Array.isArray(body.photos) && body.photos.length > 0 ? body.photos : body.photo ? [body.photo] : [];
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name the piece." }, { status: 400, headers });
  }
  if (photos.length === 0) {
    return NextResponse.json({ error: "Add a photo of the cloth." }, { status: 400, headers });
  }
  if (!body.price || body.price <= 0) {
    return NextResponse.json({ error: "Set a wholesale price." }, { status: 400, headers });
  }
  try {
    const piece = await saveCatalogPhoto({
      id: body.id,
      collectionId: body.collectionId || "c1",
      collectionName: body.collectionName || "House",
      kind: body.kind === "dress" ? "dress" : "saree",
      name: body.name,
      fabric: body.fabric || "Silk",
      price: Number(body.price),
      mrp: Number(body.mrp || body.price),
      stock: Number(body.stock || 1),
      photos,
      append: body.append,
    });
    return NextResponse.json({ piece }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the photo.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
