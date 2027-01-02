import fs from "fs";
import path from "path";
import { localMediaDir, MEDIA_TYPES } from "@/lib/media-disk";

export const dynamic = "force-dynamic";

/** Serves uploads kept on this computer during local development. */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^(?:phw|ph|vd)-[a-z0-9]+-[a-z0-9]+\.([a-z0-9]+)$/.exec(file);
  const full = match ? path.join(localMediaDir(), file) : "";
  if (process.env.NODE_ENV !== "development" || !match || !fs.existsSync(full)) {
    return new Response("Not found", { status: 404 });
  }
  const type = Object.keys(MEDIA_TYPES).find((key) => MEDIA_TYPES[key] === match[1]) ?? "application/octet-stream";
  const data = fs.readFileSync(full);
  const range = /bytes=(\d+)-(\d*)/.exec(request.headers.get("range") ?? "");
  const headers = { "Content-Type": type, "Accept-Ranges": "bytes" };
  if (!range) return new Response(new Uint8Array(data), { headers: { ...headers, "Content-Length": String(data.length) } });
  const start = Number(range[1]);
  const end = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
  return new Response(new Uint8Array(data.subarray(start, end + 1)), {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${data.length}`, "Content-Length": String(end - start + 1) },
  });
}
