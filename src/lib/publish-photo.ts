import { houseKeyHeaders } from "./house-key";
import { coverFor, uploadMedia } from "./media-upload";

export async function publishCategory(input: {
  id?: string;
  name: string;
  kind: "saree" | "dress";
  note?: string;
  story?: string;
  pattern?: string;
  ground?: string;
  ink?: string;
  accent?: string;
  by?: string;
}) {
  const response = await fetch("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
    body: JSON.stringify(input),
  });
  const body = (await response.json()) as {
    category?: { id: string; name: string; kind: "saree" | "dress" };
    error?: string;
  };
  if (!response.ok || !body.category) throw new Error(body.error || "Could not save this category.");
  return body.category;
}

export async function publishCatalogPhotos(input: {
  id?: string;
  collectionId: string;
  collectionName: string;
  kind: "saree" | "dress";
  name: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photos: string[];
  videos?: string[];
  append?: boolean;
}) {
  const photos = await uploadMedia(input.append ? input.photos : await coverFor(input.photos, input.videos ?? []));
  const videos = input.videos ? await uploadMedia(input.videos) : undefined;
  const response = await fetch("/api/catalog", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
    body: JSON.stringify({ ...input, photos, videos }),
  });
  const body = (await response.json()) as {
    piece?: { id: string; photo: string; photos: string[]; videos?: string[] };
    error?: string;
  };
  if (!response.ok || !body.piece) throw new Error(body.error || "Could not save the photo.");
  return body.piece;
}

export async function deleteCategoryRequest(id: string) {
  const response = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: houseKeyHeaders(),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not remove this category.");
}

export async function deleteCatalogPiece(id: string) {
  const response = await fetch(`/api/catalog?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: houseKeyHeaders(),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not remove this piece.");
}
