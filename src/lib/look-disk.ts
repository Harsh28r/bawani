import type { ClothChoice, Pattern } from "./types";
import { houseDb } from "./mongo";
import { savePhotoBlob } from "./catalog-disk";

type LookDoc = ClothChoice & { _id: string; at: number };

const PATTERNS: Pattern[] = ["zari", "temple", "ikat", "check", "organza", "booti", "drape", "stripe"];

async function looks() {
  return (await houseDb()).collection<LookDoc>("clothLooks");
}

function asPattern(value: unknown): Pattern {
  return PATTERNS.includes(value as Pattern) ? (value as Pattern) : "zari";
}

export async function readLooks(): Promise<ClothChoice[]> {
  const docs = await (await looks()).find({}).sort({ at: -1 }).toArray();
  return docs.map(({ _id, at: _at, ...look }) => ({ ...look, id: look.id || _id }));
}

export async function saveLook(input: Partial<ClothChoice>) {
  const label = input.label?.trim();
  if (!label) throw new Error("Name this cloth look.");
  if (!input.photo?.trim()) throw new Error("Upload a photo of this Zari or cloth.");
  const photo = input.photo.startsWith("data:image") ? await savePhotoBlob(input.photo) : input.photo.trim();
  const id = input.id?.trim() || `look-${Date.now().toString(36)}`;
  const look: ClothChoice = {
    id,
    label,
    pattern: asPattern(input.pattern),
    ground: input.ground?.trim() || "#6e1230",
    ink: input.ink?.trim() || "#f2d48a",
    accent: input.accent?.trim() || "#f8edd4",
    photo,
  };
  await (await looks()).updateOne({ _id: id }, { $set: { ...look, at: Date.now() } }, { upsert: true });
  return look;
}
