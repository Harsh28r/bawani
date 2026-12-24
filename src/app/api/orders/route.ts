import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
import { readCatalog } from "@/lib/catalog-disk";
import { notifyDeskOrder } from "@/lib/fcm";
import { readFieldOrders, saveFieldOrder, updateFieldOrderStatus } from "@/lib/order-disk";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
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
    const [orders, pieces] = await Promise.all([readFieldOrders(), readCatalog()]);
    const photos = new Map(pieces.map((piece) => [piece.id, piece.photo]));
    return NextResponse.json(
      {
        orders: orders.map((order) => ({
          ...order,
          lines: (order.lines ?? []).map((line) => ({
            ...line,
            photo: line.photo || photos.get(line.id) || "",
          })),
        })),
      },
      { headers },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the orders.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as {
    id?: string;
    salesId?: string;
    salesName?: string;
    shop?: string;
    buyer?: string;
    address?: string;
    pin?: string;
    place?: string;
    note?: string;
    lines?: { id?: string; name?: string; qty?: number; price?: number; photo?: string }[];
    total?: number;
    lat?: number;
    lng?: number;
    code?: string;
    status?: string;
  };
  const buyer = body.buyer?.trim() ?? "";
  const address = body.address?.trim() ?? "";
  const lines = (body.lines ?? [])
    .filter((line) => line.name && line.qty && line.qty > 0)
    .map((line) => ({
      id: line.id || "",
      name: line.name as string,
      qty: Number(line.qty),
      price: Number(line.price) || 0,
      ...(line.photo?.trim() ? { photo: line.photo.trim() } : {}),
    }));
  if (!buyer || !address) {
    return NextResponse.json({ error: "Client name and address are required." }, { status: 400, headers });
  }
  if (!body.salesId?.trim() || lines.length === 0) {
    return NextResponse.json({ error: "This order has no cloth." }, { status: 400, headers });
  }
  try {
    const order = await saveFieldOrder({
      id: body.id?.trim() || `ord-${Date.now()}`,
      code: body.code,
      salesId: body.salesId.trim(),
      salesName: body.salesName?.trim() || body.salesId.trim(),
      shop: body.shop?.trim() || buyer,
      buyer,
      address,
      pin: (body.pin ?? "").replace(/\D/g, "").slice(0, 6),
      place: body.place?.trim() || "",
      note: body.note?.trim() || "",
      lines,
      total: Number(body.total) || lines.reduce((sum, line) => sum + line.price * line.qty, 0),
      lat: Number(body.lat) || 0,
      lng: Number(body.lng) || 0,
      status: body.status?.trim() || "placed",
    });
    void notifyDeskOrder(order).catch(() => {
      /* the order is already saved */
    });
    return NextResponse.json({ order }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the order.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function PATCH(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as { id?: string; status?: string };
  const id = body.id?.trim() ?? "";
  const status = body.status?.trim() ?? "";
  if (!id || !status) {
    return NextResponse.json({ error: "Order id and status are required." }, { status: 400, headers });
  }
  try {
    const found = await updateFieldOrderStatus(id, status);
    if (!found) {
      return NextResponse.json({ error: "No such order." }, { status: 404, headers });
    }
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the order.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
