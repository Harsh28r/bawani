import fs from "fs";
import path from "path";
import { houseDb } from "./mongo";
import { seedPieces, type SeedPiece } from "./photo-seed";

type Disk = { added: SeedPiece[]; photos: Record<string, string | string[]>; held: string[] };
type CatalogDoc = Disk & { _id: string };

const storePath = path.join(process.cwd(), "data", "catalog-uploads.json");

function fileStore(): Disk {
  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Partial<Disk>;
    return {
      added: Array.isArray(parsed.added) ? parsed.added : [],
      photos: parsed.photos && typeof parsed.photos === "object" ? parsed.photos : {},
      held: [],
    };
  } catch {
    return { added: [], photos: {}, held: [] };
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
    photos: doc?.photos && typeof doc.photos === "object" ? doc.photos : {},
    held: Array.isArray(doc?.held) ? doc.held.filter((id) => typeof id === "string" && id) : [],
  };
}

async function writeStore(store: Disk) {
  const catalog = await catalogCollection();
  await catalog.updateOne({ _id: "store" }, { $set: { added: store.added, photos: store.photos } }, { upsert: true });
}

function asList(value: string | string[] | undefined, fallback: string[]) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string" && value) return [value];
  return fallback;
}

type PhotoDoc = { _id: string; data: string };

async function photoStore() {
  return (await houseDb()).collection<PhotoDoc>("catalogPhotos");
}

async function savePhotoBlob(dataUrl: string) {
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Add a photo of the cloth.");
  const buffer = Buffer.from(match[1], "base64");
  if (buffer.length < 32) throw new Error("That photo could not be read.");
  const id = `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await (await photoStore()).insertOne({ _id: id, data: dataUrl });
  return `/api/photo/${id}`;
}

export async function readCatalog() {
  const store = await readStore();
  const apply = (piece: SeedPiece) => {
    const photos = asList(store.photos[piece.id], piece.photos?.length ? piece.photos : [piece.photo]);
    return { ...piece, photos, photo: photos[0] ?? piece.photo };
  };
  const held = new Set(store.held);
  return [...store.added.map(apply), ...seedPieces.map(apply)].map((piece) => ({ ...piece, held: held.has(piece.id) }));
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
  append?: boolean;
}) {
  const store = await readStore();
  const known =
    seedPieces.some((piece) => piece.id === input.id) || store.added.some((piece) => piece.id === input.id);
  const id = known && input.id ? input.id : `u${Date.now().toString(36)}`;
  const written: string[] = [];
  for (const item of input.photos) {
    written.push(item.startsWith("data:image") ? await savePhotoBlob(item) : item);
  }
  const current = asList(store.photos[id], seedPieces.find((piece) => piece.id === id)?.photos ?? []);
  const photos = input.append ? [...current, ...written] : written;
  store.photos[id] = photos;
  const piece: SeedPiece = {
    id,
    collectionId: input.collectionId,
    collectionName: input.collectionName,
    kind: input.kind === "dress" ? "dress" : "saree",
    name: input.name.trim(),
    brand: input.kind === "dress" ? "" : "Bawani",
    fabric: input.fabric.trim() || "Silk",
    price: input.price,
    mrp: input.mrp,
    stock: input.stock,
    photo: photos[0],
    photos,
  };
  if (!seedPieces.some((item) => item.id === id)) {
    const index = store.added.findIndex((item) => item.id === id);
    if (index >= 0) store.added[index] = piece;
    else store.added.unshift(piece);
  }
  await writeStore(store);
  return piece;
}
