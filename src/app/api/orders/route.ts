import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
import { loginMay } from "@/lib/login-disk";
import { readCatalog } from "@/lib/catalog-disk";
import { notifyDeskOrder, notifyOrderDecision } from "@/lib/fcm";
import { readFieldOrders, saveFieldOrder, updateFieldOrderStatus } from "@/lib/order-disk";
import { stockLines } from "@/lib/order-stock";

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
    const withStock = await Promise.all(
      orders.map(async (order) => ({
        ...order,
        lines: (await stockLines(order.lines ?? [], order.id)).map((line) => ({
          ...line,
          photo: line.photo || photos.get(line.id) || "",
        })),
      })),
    );
    return NextResponse.json({ orders: withStock }, { headers });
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
    const checked = await stockLines(lines);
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
      lines: checked,
      total: Number(body.total) || lines.reduce((sum, line) => sum + line.price * line.qty, 0),
      lat: Number(body.lat) || 0,
      lng: Number(body.lng) || 0,
      status: "review",
    });
    void notifyDeskOrder(order, checked).catch(() => {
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
  const body = (await request.json()) as { id?: string; status?: string; by?: string };
  const id = body.id?.trim() ?? "";
  const status = body.status?.trim() ?? "";
  if (!id || !["placed", "packed", "out", "delivered", "rejected"].includes(status)) {
    return NextResponse.json({ error: "Order id and status are required." }, { status: 400, headers });
  }
  try {
    const current = (await readFieldOrders()).find((order) => order.id === id);
    if (!current) {
      return NextResponse.json({ error: "No such order." }, { status: 404, headers });
    }
    const waiting = (current.status ?? "placed") === "review";
    if (status === "placed" || status === "rejected") {
      if (!waiting && status === "placed" && current.status !== "review") {
        return NextResponse.json({ error: "This order is already past approval." }, { status: 400, headers });
      }
      if (!waiting) {
        return NextResponse.json({ error: "Only a waiting order can be approved or refused." }, { status: 400, headers });
      }
      const actor = body.by ? await loginMay(body.by, "approve") : null;
      if (!actor) {
        return NextResponse.json({ error: "This login does not have the approve permission." }, { status: 403, headers });
      }
      const checked = await stockLines(current.lines ?? [], current.id);
      await updateFieldOrderStatus(id, status, actor.name);
      void notifyOrderDecision({ ...current, status }, status, checked).catch(() => undefined);
      return NextResponse.json({ ok: true, lines: checked }, { headers });
    }
    if (waiting || current.status === "rejected") {
      return NextResponse.json({ error: "Approve this order before it is packed or sent." }, { status: 400, headers });
    }
    const actor = body.by ? await loginMay(body.by, "dispatch") : null;
    if (!actor) {
      return NextResponse.json({ error: "This login does not have the dispatch permission." }, { status: 403, headers });
    }
    const found = await updateFieldOrderStatus(id, status, actor.name);
    if (!found) {
      return NextResponse.json({ error: "No such order." }, { status: 404, headers });
    }
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the order.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
