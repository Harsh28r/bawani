import { NextResponse } from "next/server";
import { findLogin, listLogins, saveLogin } from "@/lib/login-disk";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

export async function GET() {
  try {
    return NextResponse.json({ people: await listLogins() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load logins.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as { phone?: string; id?: string; pin?: string };
  try {
    const person = await findLogin(body.phone ?? body.id ?? "", body.pin ?? "");
    if (!person) {
      return NextResponse.json({ error: "That phone number and PIN do not match." }, { status: 401, headers });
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
    role?: "super" | "admin" | "sales" | "user";
    phone?: string;
    area?: string;
    pin?: string;
    perms?: string[];
  };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name the person." }, { status: 400, headers });
  }
  if (!body.phone?.trim()) {
    return NextResponse.json({ error: "A phone number is required." }, { status: 400, headers });
  }
  try {
    const person = await saveLogin({
      id: body.id,
      name: body.name,
      role: body.role ?? "sales",
      phone: body.phone,
      area: body.area,
      pin: body.pin,
      perms: body.perms,
    });
    return NextResponse.json(
      {
        person: {
          id: person.id,
          name: person.name,
          role: person.role,
          area: person.area,
          phone: person.phone,
          perms: person.perms,
        },
      },
      { headers },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this login.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
}
