import { NextResponse } from "next/server";
import { houseDb } from "@/lib/mongo";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const safe = /^[a-zA-Z0-9-]+$/.test(id) ? id : "";
  if (!safe) {
    return NextResponse.json({ error: "No such photo." }, { status: 404 });
  }
  try {
    const doc = await (await houseDb())
      .collection<{ _id: string; data: string }>("catalogPhotos")
      .findOne({ _id: safe });
    const match = doc ? /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(doc.data) : null;
    if (!match) {
      return NextResponse.json({ error: "No such photo." }, { status: 404 });
    }
    const buffer = Buffer.from(match[2], "base64");
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": match[1],
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not read the photo." }, { status: 503 });
  }
}
