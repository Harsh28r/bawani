import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { houseHeaders, houseOrigin } from "./house";

const PART = 3_000_000;

function typeOf(uri: string, mime?: string | null) {
  if (mime && (mime.startsWith("image/") || mime.startsWith("video/"))) return mime === "image/jpg" ? "image/jpeg" : mime;
  const ext = uri.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "mp4" || ext === "m4v") return "video/mp4";
  if (ext === "mov") return "video/quicktime";
  if (ext === "webm") return "video/webm";
  return "image/jpeg";
}

function bytesFromBase64(raw: string) {
  const bin = globalThis.atob(raw);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function sendFile(uri: string, type: string) {
  const info = await FileSystem.getInfoAsync(uri);
  const size = info.exists && "size" in info ? info.size ?? 0 : 0;
  if (!size) throw new Error("That file is empty.");
  const count = Math.max(1, Math.ceil(size / PART));
  const upload = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.slice(0, 32);
  for (let index = 0; index < count; index += 1) {
    const start = index * PART;
    const length = Math.min(PART, size - start);
    const raw = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      position: start,
      length,
    });
    const address = `${houseOrigin()}/api/media?type=${encodeURIComponent(type)}&upload=${upload}&index=${index}&count=${count}`;
    const response = await fetch(address, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", ...houseHeaders() },
      body: bytesFromBase64(raw),
    });
    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!response.ok) throw new Error(body.error || "The upload failed. Try again.");
    if (index === count - 1) {
      if (!body.url) throw new Error("The upload failed. Try again.");
      return body.url.startsWith("http") ? body.url : `${houseOrigin()}${body.url}`;
    }
  }
  throw new Error("The upload failed. Try again.");
}

export async function pickPhoneMedia() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error("Allow photos so this phone can upload cloth.");
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    quality: 1,
    videoMaxDuration: 120,
  });
  if (picked.canceled) return { photos: [] as string[], videos: [] as string[] };
  const photos: string[] = [];
  const videos: string[] = [];
  for (const asset of picked.assets) {
    const type = typeOf(asset.uri, asset.mimeType);
    const url = await sendFile(asset.uri, type);
    if (type.startsWith("video/")) videos.push(url);
    else photos.push(url);
  }
  return { photos, videos };
}

export async function saveHousePiece(input: {
  id?: string;
  collectionId: string;
  collectionName: string;
  name: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photos: string[];
  videos?: string[];
}) {
  const response = await fetch(`${houseOrigin()}/api/catalog`, {
    method: "POST",
    headers: houseHeaders(true),
    body: JSON.stringify({ ...input, kind: "saree" }),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not save this piece.");
}

export async function dropHousePiece(id: string) {
  const response = await fetch(`${houseOrigin()}/api/catalog?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: houseHeaders(),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not remove this piece.");
}

export async function saveHouseCategory(input: { id?: string; name: string; note?: string }) {
  const response = await fetch(`${houseOrigin()}/api/categories`, {
    method: "POST",
    headers: houseHeaders(true),
    body: JSON.stringify({ ...input, kind: "saree" }),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string; category?: { id: string } };
  if (!response.ok) throw new Error(body.error || "Could not save this category.");
  return body.category;
}

export async function dropHouseCategory(id: string) {
  const response = await fetch(`${houseOrigin()}/api/categories?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: houseHeaders(),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not remove this category.");
}
