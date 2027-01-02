import { NextResponse } from "next/server";
import { readCategories } from "@/lib/category-disk";
import { deleteCatalogPhoto, readCatalog, saveCatalogPhoto } from "@/lib/catalog-disk";
import { houseKeyOk } from "@/lib/house-key";
import { readFieldOrders } from "@/lib/order-disk";
import { readSections } from "@/lib/section-disk";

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
    const [pieces, categories, sections, orders] = await Promise.all([
      readCatalog(),
      readCategories(),
      readSections(),
      readFieldOrders(),
    ]);
    const used = new Map<string, number>();
    for (const order of orders) {
      if (order.status === "rejected") continue;
      for (const line of order.lines ?? []) {
        used.set(line.id, (used.get(line.id) ?? 0) + (Number(line.qty) || 0));
      }
    }
    const stock = pieces.map((piece) => ({
      ...piece,
      stock: Math.max(0, piece.stock - (used.get(piece.id) ?? 0)),
      sold: used.get(piece.id) ?? 0,
    }));
    return NextResponse.json({ pieces: stock, categories, sections, edition: 2 }, { headers });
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
    videos?: string[];
    append?: boolean;
  };
  const photos = Array.isArray(body.photos) && body.photos.length > 0 ? body.photos : body.photo ? [body.photo] : [];
  const videos = Array.isArray(body.videos)
    ? body.videos.filter((item) => typeof item === "string" && /^(https:\/\/|\/api\/media\/)/.test(item)).slice(0, 10)
    : undefined;
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name the piece." }, { status: 400, headers });
  }
  if (photos.length === 0 && !(body.append && body.id && videos?.length)) {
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
      kind: "saree",
      name: body.name,
      fabric: body.fabric || "Silk",
      price: Number(body.price),
      mrp: Number(body.mrp || body.price),
      stock: Number(body.stock || 1),
      photos,
      videos,
      append: body.append,
    });
    return NextResponse.json({ piece }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the photo.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}

export async function DELETE(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Name the piece to remove." }, { status: 400, headers });
  }
  try {
    await deleteCatalogPhoto(id);
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not remove this piece.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
