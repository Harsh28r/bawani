import fs from "fs";
import path from "path";
import sharp from "sharp";

const LOGO = path.join(process.cwd(), "public", "logo.jpg");

/** Puts the house logo on the bottom-right of a photo. Videos stay as they are. */
export async function markPhoto(buffer: Buffer, type: string) {
  if (!type.startsWith("image/") || !fs.existsSync(LOGO)) return { buffer, type };
  try {
    const image = sharp(buffer, { failOn: "none" }).rotate();
    const meta = await image.metadata();
    const width = meta.width ?? 1200;
    const height = meta.height ?? 1600;
    const mark = Math.max(72, Math.round(Math.min(width, height) * 0.18));
    const pad = Math.max(12, Math.round(mark * 0.18));
    const logo = await sharp(LOGO)
      .resize(mark, mark, { fit: "cover" })
      .ensureAlpha()
      .composite([
        {
          input: Buffer.from(
            `<svg width="${mark}" height="${mark}"><circle cx="${mark / 2}" cy="${mark / 2}" r="${mark / 2}" fill="white"/></svg>`,
          ),
          blend: "dest-in",
        },
      ])
      .png()
      .toBuffer();
    const faded = await sharp(logo).ensureAlpha().linear([1, 1, 1, 0.88], [0, 0, 0, 0]).png().toBuffer();
    const out = await image
      .composite([{ input: faded, left: Math.max(0, width - mark - pad), top: Math.max(0, height - mark - pad) }])
      .jpeg({ quality: 95, mozjpeg: true })
      .toBuffer();
    return { buffer: out, type: "image/jpeg" };
  } catch {
    return { buffer, type };
  }
}
