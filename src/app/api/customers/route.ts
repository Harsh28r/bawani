import { NextResponse } from "next/server";
import { readCustomers, saveCustomer } from "@/lib/customer-disk";
import { houseKeyOk } from "@/lib/house-key";
import type { Customer } from "@/lib/types";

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
    return NextResponse.json({ customers: await readCustomers() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the customers.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as Partial<Customer>;
  try {
    const customer = await saveCustomer({
      id: body.id?.trim() || `k${Date.now().toString(36)}`,
      shop: body.shop ?? "",
      name: body.name ?? "",
      phone: body.phone ?? "",
      area: body.area ?? "",
      lat: Number(body.lat) || 0,
      lng: Number(body.lng) || 0,
    });
    return NextResponse.json({ customer }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this customer.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
