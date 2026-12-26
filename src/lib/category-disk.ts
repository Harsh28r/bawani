import type { Collection, Kind, Pattern } from "./types";
import { houseDb } from "./mongo";
import { retiredCategoryNames, shopCategories } from "./shop-categories";

type CategoryDoc = Collection & { _id: string; at: number };

const seedCategories = shopCategories;

function asPattern(value: unknown, fallback: Pattern): Pattern {
  const allowed: Pattern[] = ["zari", "temple", "ikat", "check", "organza", "booti", "drape", "stripe"];
  return allowed.includes(value as Pattern) ? (value as Pattern) : fallback;
}

async function categories() {
  return (await houseDb()).collection<CategoryDoc>("categories");
}

async function tombstonedIds(): Promise<Set<string>> {
  const doc = await (await categories()).findOne({ _id: "__tombstones" });
  const ids = (doc as { ids?: unknown } | null)?.ids;
  return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
}

export async function deleteCategory(id: string) {
  const collection = await categories();
  await collection.updateOne({ _id: "__tombstones" }, { $addToSet: { ids: id } }, { upsert: true });
  await collection.deleteOne({ _id: id });
}

export async function readCategories(): Promise<Collection[]> {
  const collection = await categories();
  const gone = await tombstonedIds();
  const docs = await collection.find({}).toArray();
  const byId = new Map(docs.map((item) => [item._id, item]));
  const pending = seedCategories.filter((item) => {
    if (gone.has(item.id)) return false;
    const doc = byId.get(item.id);
    if (!doc) return true;
    if (retiredCategoryNames.has(doc.name)) return true;
    return doc.at === 0 && doc.name !== item.name;
  });
  if (pending.length > 0) {
    await Promise.all(
      pending.map((item) =>
        collection.updateOne({ _id: item.id }, { $set: { ...item, at: 0 } }, { upsert: true }),
      ),
    );
  }
  await collection.deleteMany({ $or: [{ kind: "dress" }, { _id: { $in: ["c7", "c8", "c9", "c10", "c18"] } }] });
  const all = await collection.find({}).toArray();
  const custom = all.filter((item) => item.at > 0 && item._id !== "__tombstones" && !gone.has(item._id)).sort((a, b) => b.at - a.at);
  const customIds = new Set(custom.map((item) => item._id));
  const seeded = seedCategories
    .filter((item) => !customIds.has(item.id))
    .map((item) => all.find((doc) => doc._id === item.id))
    .filter((item): item is CategoryDoc => Boolean(item));
  return [...custom, ...seeded]
    .filter((item) => item.kind === "saree")
    .map(({ _id: _ignored, at: _at, ...category }) => category);
}

export async function saveCategory(input: Partial<Collection> & { name?: string; kind?: Kind }): Promise<Collection> {
  const name = input.name?.trim() ?? "";
  if (!name) throw new Error("Name the category.");
  const id = input.id?.trim() || `c${Date.now().toString(36)}`;
  const seed = seedCategories.find((item) => item.id === id);
  const category: Collection = {
    id,
    name,
    kind: "saree",
    note: input.note?.trim() || seed?.note || "",
    story: input.story?.trim() || seed?.story || "",
    pattern: asPattern(input.pattern, seed?.pattern ?? "zari"),
    ground: input.ground || seed?.ground || "#6e1230",
    ink: input.ink || seed?.ink || "#f2d48a",
    accent: input.accent || seed?.accent || "#f8edd4",
    by: input.by?.trim() || seed?.by || "Desk",
  };
  const collection = await categories();
  const at = seed && name === seed.name ? 0 : Date.now();
  await collection.updateOne({ _id: id }, { $set: { ...category, at } }, { upsert: true });
  return category;
}
