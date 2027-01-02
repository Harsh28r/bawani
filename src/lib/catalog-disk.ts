import fs from "fs";
import path from "path";
import { put } from "@vercel/blob";
import { houseDb } from "./mongo";
import { s3Ready, uploadCloth } from "./s3";
import { readCategories } from "./category-disk";
import { seedPieces, type SeedPiece } from "./photo-seed";
import { isRetiredPiece } from "./catalog-rules";

type Disk = { added: SeedPiece[]; pieces: SeedPiece[]; photos: Record<string, string | string[]>; held: string[]; gone: string[] };
type CatalogDoc = Disk & { _id: string };

const storePath = path.join(process.cwd(), "data", "catalog-uploads.json");

function fileStore(): Disk {
  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Partial<Disk>;
    return {
      added: Array.isArray(parsed.added) ? parsed.added : [],
      pieces: [],
      photos: parsed.photos && typeof parsed.photos === "object" ? parsed.photos : {},
      held: [],
      gone: [],
    };
  } catch {
    return { added: [], pieces: [], photos: {}, held: [], gone: [] };
  }
}

async function catalogCollection() {
  return (await houseDb()).collection<CatalogDoc>("catalog");
}

async function readStore(): Promise<Disk> {
  const catalog = await catalogCollection();
  let doc = await catalog.findOne({ _id: "store" });
  if (!doc) {
    const seeded = fileStore();
    await catalog.updateOne(
      { _id: "store" },
      { $setOnInsert: { added: seeded.added, photos: seeded.photos } },
      { upsert: true },
    );
    doc = await catalog.findOne({ _id: "store" });
  }
  return {
    added: Array.isArray(doc?.added) ? doc.added : [],
    pieces: Array.isArray(doc?.pieces) ? doc.pieces : [],
    photos: doc?.photos && typeof doc.photos === "object" ? doc.photos : {},
    held: Array.isArray(doc?.held) ? doc.held.filter((id) => typeof id === "string" && id) : [],
    gone: Array.isArray((doc as { gone?: unknown } | null)?.gone)
      ? ((doc as { gone: unknown[] }).gone).filter((id): id is string => typeof id === "string" && Boolean(id))
      : [],
  };
}

async function writeStore(store: Disk) {
  const catalog = await catalogCollection();
  await catalog.updateOne(
    { _id: "store" },
    { $set: { added: store.added, pieces: store.pieces, photos: store.photos } },
    { upsert: true },
  );
}

function sareePiece(piece: SeedPiece): SeedPiece {
  return { ...piece, kind: "saree", brand: piece.brand || "Bawani" };
}

async function ensureGalleryCatalog(store: Disk) {
  const photosOf = (piece: SeedPiece) => {
    const photos = asList(store.photos[piece.id], piece.photos?.length ? piece.photos : [piece.photo]);
    return { ...sareePiece(piece), photos, photo: photos[0] ?? piece.photo };
  };
  const names = new Map((await readCategories()).map((item) => [item.id, item.name]));
  const seedIds = new Set(seedPieces.map((piece) => piece.id));
  const retired = store.added.filter((piece) => isRetiredPiece(piece.id));
  if (retired.length > 0) {
    // Keep a copy so the old catalogue can be brought back.
    await (await houseDb())
      .collection<{ _id: string; added: SeedPiece[]; pieces: SeedPiece[]; photos: Disk["photos"]; at: number }>("catalogArchive")
      .updateOne({ _id: "before-sbs" }, { $setOnInsert: { added: store.added, pieces: store.pieces, photos: store.photos, at: Date.now() } }, { upsert: true });
    store.added = store.added.filter((piece) => !isRetiredPiece(piece.id));
    for (const id of Object.keys(store.photos)) if (isRetiredPiece(id)) delete store.photos[id];
  }
  const uploaded = store.added.filter((piece) => piece.kind !== "dress" && !seedIds.has(piece.id)).map(photosOf);
  const edited = new Map(store.added.filter((piece) => seedIds.has(piece.id)).map((piece) => [piece.id, piece]));
  const seeded = seedPieces.map((piece) => photosOf(edited.get(piece.id) ?? piece));
  const seen = new Set<string>();
  const gone = new Set(store.gone);
  const pieces: SeedPiece[] = [];
  for (const piece of [...uploaded, ...seeded, ...store.pieces.map(photosOf)]) {
    if (!piece.id || seen.has(piece.id) || piece.kind === "dress" || gone.has(piece.id) || isRetiredPiece(piece.id)) continue;
    seen.add(piece.id);
    pieces.push({ ...piece, collectionName: names.get(piece.collectionId) ?? piece.collectionName });
  }
  const same =
    store.pieces.length === pieces.length &&
    store.pieces.every((piece, index) => piece.id === pieces[index]?.id && piece.collectionName === pieces[index]?.collectionName && piece.photo === pieces[index]?.photo);
  store.pieces = pieces;
  store.added = store.added.filter((piece) => piece.kind !== "dress");
  if (!same || retired.length > 0) await writeStore(store);
  return store;
}

function asList(value: string | string[] | undefined, fallback: string[]) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string" && value) return [value];
  return fallback;
}

export async function savePhotoBlob(dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Add a photo of the cloth.");
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length < 32) throw new Error("That photo could not be read.");
  const ext = match[1] === "image/png" ? "png" : match[1] === "image/webp" ? "webp" : "jpg";
  const id = `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const key = `cloth/${id}.${ext}`;
  if (s3Ready()) return uploadCloth(key, buffer, match[1]);
  const blob = await put(key, buffer, {
    access: "public",
    contentType: match[1],
    addRandomSuffix: false,
  });
  return blob.url;
}

export async function readCatalog() {
  const store = await ensureGalleryCatalog(await readStore());
  const held = new Set(store.held);
  return store.pieces
    .filter((piece) => piece.kind === "saree")
    .map((piece) => ({ ...piece, held: held.has(piece.id) }));
}

export async function setPieceHold(id: string, held: boolean) {
  await readStore();
  const catalog = await catalogCollection();
  const doc = await catalog.findOne({ _id: "store" });
  const current = Array.isArray(doc?.held) ? doc.held.filter((item) => typeof item === "string" && item) : [];
  const next = held ? [...new Set([...current, id])] : current.filter((item) => item !== id);
  await catalog.updateOne({ _id: "store" }, { $set: { held: next } });
  return next;
}

export async function deleteCatalogPhoto(id: string) {
  const store = await ensureGalleryCatalog(await readStore());
  const catalog = await catalogCollection();
  await catalog.updateOne({ _id: "store" }, { $addToSet: { gone: id } }, { upsert: true });
  store.gone = [...new Set([...store.gone, id])];
  store.added = store.added.filter((piece) => piece.id !== id);
  store.pieces = store.pieces.filter((piece) => piece.id !== id);
  delete store.photos[id];
  await writeStore(store);
  return true;
}

export async function deleteCatalogPiecesForCollection(collectionId: string) {
  const store = await ensureGalleryCatalog(await readStore());
  const ids = new Set(
    [...store.added, ...store.pieces, ...seedPieces]
      .filter((piece) => piece.collectionId === collectionId)
      .map((piece) => piece.id),
  );
  for (const id of ids) {
    await catalogCollection().then((collection) =>
      collection.updateOne({ _id: "store" }, { $addToSet: { gone: id } }, { upsert: true }),
    );
  }
  store.gone = [...new Set([...store.gone, ...ids])];
  store.added = store.added.filter((piece) => !ids.has(piece.id));
  store.pieces = store.pieces.filter((piece) => !ids.has(piece.id));
  for (const id of ids) delete store.photos[id];
  await writeStore(store);
  return ids.size;
}

export async function saveCatalogPhoto(input: {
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
  const store = await ensureGalleryCatalog(await readStore());
  const known =
    seedPieces.some((piece) => piece.id === input.id) ||
    store.added.some((piece) => piece.id === input.id) ||
    store.pieces.some((piece) => piece.id === input.id);
  const id = known && input.id ? input.id : `u${Date.now().toString(36)}`;
  const written: string[] = [];
  for (const item of input.photos) {
    if (item.startsWith("blob:")) throw new Error("That photo did not upload. Pick it again.");
    written.push(item.startsWith("data:image") ? await savePhotoBlob(item) : item);
  }
  const before = store.pieces.find((piece) => piece.id === id);
  const oldVideos = before?.videos ?? [];
  const videos = !input.videos ? oldVideos : input.append ? [...new Set([...oldVideos, ...input.videos])] : input.videos;
  const current = asList(store.photos[id], before?.photos ?? seedPieces.find((piece) => piece.id === id)?.photos ?? []);
  const photos = input.append ? [...current, ...written] : written;
  store.photos[id] = photos;
  const piece: SeedPiece = {
    id,
    collectionId: input.collectionId,
    collectionName: input.collectionName,
    kind: "saree",
    name: input.name.trim(),
    brand: "Bawani",
    fabric: input.fabric.trim() || "Silk",
    price: input.price,
    mrp: input.mrp,
    stock: input.stock,
    photo: photos[0],
    photos,
    ...(videos.length > 0 ? { videos } : {}),
  };
  const index = store.added.findIndex((item) => item.id === id);
  if (index >= 0) store.added[index] = piece;
  else store.added.unshift(piece);
  const galleryAt = store.pieces.findIndex((item) => item.id === id);
  if (galleryAt >= 0) store.pieces[galleryAt] = piece;
  else store.pieces.unshift(piece);
  await writeStore(store);
  return piece;
}
