import { NextResponse } from "next/server";
import { findLogin, saveLogin } from "@/lib/login-disk";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { id?: string; pin?: string };
  try {
    const person = await findLogin(body.id ?? "", body.pin ?? "");
    if (!person) {
      return NextResponse.json({ error: "That ID and PIN do not match." }, { status: 401, headers });
    }
    return NextResponse.json({ person }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not check this login.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function PUT(request: Request) {
  const body = (await request.json()) as {
    id?: string;
    name?: string;
    role?: "super" | "admin" | "sales";
    area?: string;
    pin?: string;
  };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name the person." }, { status: 400, headers });
  }
  try {
    const person = await saveLogin({
      id: body.id ?? "",
      name: body.name.trim(),
      role: body.role === "admin" ? "admin" : "sales",
      area: body.area?.trim() || "Surat",
      pin: body.pin ?? "",
    });
    return NextResponse.json({ person: { id: person.id, name: person.name, role: person.role, area: person.area } }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this login.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
