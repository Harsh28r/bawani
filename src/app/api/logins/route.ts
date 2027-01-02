import { NextResponse } from "next/server";
import { deleteLogin, findLogin, listLogins, saveLogin, saveRolePerms, type RolePerms } from "@/lib/login-disk";
import { houseKeyOk } from "@/lib/house-key";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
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
    const { people, rolePerms, permV } = await listLogins();
    return NextResponse.json({ people, rolePerms, permV }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load logins.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as { phone?: string; id?: string; pin?: string };
  try {
    const found = await findLogin(body.phone ?? body.id ?? "", body.pin ?? "");
    if (!found) {
      return NextResponse.json({ error: "That phone number and PIN do not match." }, { status: 401, headers });
    }
    const response = NextResponse.json(found, { headers });
    response.cookies.set(SESSION_COOKIE, signSession(found.person.id), sessionCookieOptions());
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not check this login.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}

export async function PUT(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as {
    id?: string;
    name?: string;
    role?: "super" | "admin" | "sales" | "user";
    phone?: string;
    area?: string;
    pin?: string;
    perms?: string[] | null;
    rolePerms?: RolePerms;
  };
  if (body.rolePerms && typeof body.rolePerms === "object") {
    try {
      const rolePerms = await saveRolePerms(body.rolePerms);
      return NextResponse.json({ rolePerms }, { headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save role permissions.";
      return NextResponse.json({ error: message }, { status: 400, headers });
    }
  }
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
      perms: body.perms === null ? null : body.perms,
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

export async function DELETE(request: Request) {
  const denied = locked(request);
  if (denied) return denied;
  const body = (await request.json()) as { id?: string; phone?: string };
  const key = body.id?.trim() || body.phone?.trim() || "";
  if (!key) {
    return NextResponse.json({ error: "Give the login id or phone to remove." }, { status: 400, headers });
  }
  try {
    const removed = await deleteLogin(key);
    if (!removed) {
      return NextResponse.json({ error: "That login is not on the server list." }, { status: 404, headers });
    }
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not remove this login.";
    return NextResponse.json({ error: message }, { status: 503, headers });
  }
}
