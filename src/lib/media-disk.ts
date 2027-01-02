import fs from "fs";
import os from "os";
import path from "path";
import { put } from "@vercel/blob";
import { Binary } from "mongodb";
import { houseDb } from "./mongo";
import { s3Ready, uploadCloth } from "./s3";
import { markPhoto } from "./watermark";

export const MEDIA_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/3gpp": "3gp",
};

export const PART_LIMIT = 4_000_000;
export const PHOTO_LIMIT = 40_000_000;
export const VIDEO_LIMIT = 150_000_000;

type PartDoc = { _id: string; upload: string; index: number; data: Binary; at: Date };

let indexed = false;

async function parts() {
  const collection = (await houseDb()).collection<PartDoc>("uploadParts");
  if (!indexed) {
    await collection.createIndex({ at: 1 }, { expireAfterSeconds: 3600 }).catch(() => undefined);
    indexed = true;
  }
  return collection;
}

export function localMediaDir() {
  return path.join(os.tmpdir(), "bhavani-media");
}

export async function storeMedia(buffer: Buffer, type: string) {
  const marked = type.startsWith("image/") ? await markPhoto(buffer, type) : { buffer, type };
  buffer = marked.buffer;
  type = marked.type;
  const ext = MEDIA_TYPES[type] ?? "jpg";
  const prefix = type.startsWith("video/") ? "vd" : "phw";
  const id = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const key = `cloth/${id}.${ext}`;
  if (s3Ready() && !(process.env.NODE_ENV === "development" && process.env.AWS_S3_BUCKET_NAME === "off")) return uploadCloth(key, buffer, type);
  if (process.env.NODE_ENV === "development" && !process.env.BLOB_READ_WRITE_TOKEN?.startsWith("vercel_blob")) {
    fs.mkdirSync(localMediaDir(), { recursive: true });
    fs.writeFileSync(path.join(localMediaDir(), `${id}.${ext}`), buffer);
    return `/api/media/${id}.${ext}`;
  }
  const blob = await put(key, buffer, {
    access: "public",
    contentType: type,
    addRandomSuffix: false,
    multipart: buffer.length > 8_000_000,
  });
  return blob.url;
}

export async function savePart(upload: string, index: number, data: Buffer) {
  await (await parts()).updateOne(
    { _id: `${upload}-${index}` },
    { $set: { upload, index, data: new Binary(data), at: new Date() } },
    { upsert: true },
  );
}

export async function joinParts(upload: string, count: number, type: string) {
  const collection = await parts();
  const docs = await collection.find({ upload }).sort({ index: 1 }).toArray();
  if (docs.length !== count || docs.some((doc, index) => doc.index !== index)) {
    throw new Error("The upload was cut off. Try again.");
  }
  const buffer = Buffer.concat(docs.map((doc) => Buffer.from(doc.data.buffer)));
  const url = await storeMedia(buffer, type);
  await collection.deleteMany({ upload });
  return url;
}
