import { NextResponse } from "next/server";
import { houseKeyOk } from "@/lib/house-key";
import { joinParts, MEDIA_TYPES, PART_LIMIT, PHOTO_LIMIT, savePart, storeMedia, VIDEO_LIMIT } from "@/lib/media-disk";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const headers = { "Cache-Control": "no-store" };

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers });
}

/** Takes one file as raw bytes, in parts small enough for the host, watermarks photos, then stores it. */
export async function POST(request: Request) {
  if (!houseKeyOk(request)) return fail("Locked.", 401);
  const query = new URL(request.url).searchParams;
  const type = query.get("type") ?? "";
  const upload = query.get("upload") ?? "";
  const index = Number(query.get("index") ?? 0);
  const count = Number(query.get("count") ?? 1);
  if (!MEDIA_TYPES[type]) return fail("Use a JPG, PNG or WebP photo, or an MP4, MOV or WebM video.");
  const limit = type.startsWith("video/") ? VIDEO_LIMIT : PHOTO_LIMIT;
  if (!Number.isInteger(count) || !Number.isInteger(index) || count < 1 || index < 0 || index >= count) return fail("Bad upload.");
  if (count > Math.ceil(limit / 3_000_000)) return fail(`Keep each file under ${Math.round(limit / 1_000_000)} MB.`, 413);
  if (count > 1 && !/^[a-z0-9]{12,40}$/.test(upload)) return fail("Bad upload.");
  try {
    const data = Buffer.from(await request.arrayBuffer());
    if (data.length === 0) return fail("That file is empty.");
    if (data.length > PART_LIMIT) return fail("That part is too large.", 413);
    if (count === 1) return NextResponse.json({ url: await storeMedia(data, type) }, { headers });
    await savePart(upload, index, data);
    if (index < count - 1) return NextResponse.json({ ok: true }, { headers });
    return NextResponse.json({ url: await joinParts(upload, count, type) }, { headers });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save this file.", 500);
  }
}
