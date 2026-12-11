import { houseDb } from "./mongo";

export type HomeSection = {
  id: string;
  title: string;
  collectionId: string;
};

export const defaultSections: HomeSection[] = [
  { id: "s1", title: "New Launch", collectionId: "c2" },
  { id: "s2", title: "Trending Now", collectionId: "c6" },
  { id: "s3", title: "New Arrival", collectionId: "c1" },
  { id: "s4", title: "Daily Wear", collectionId: "c3" },
];

type SectionDoc = { _id: string; items?: HomeSection[] };

function clean(input: unknown): HomeSection[] {
  if (!Array.isArray(input)) return defaultSections;
  const rows = input
    .map((item, index) => {
      const row = item as Partial<HomeSection>;
      const title = row.title?.trim() ?? "";
      const collectionId = row.collectionId?.trim() ?? "";
      if (!title || !collectionId) return null;
      return { id: row.id?.trim() || `s${index + 1}`, title, collectionId };
    })
    .filter((item): item is HomeSection => Boolean(item))
    .slice(0, 4);
  return rows.length > 0 ? rows : defaultSections;
}

export async function readSections(): Promise<HomeSection[]> {
  const home = (await houseDb()).collection<SectionDoc>("home");
  const doc = await home.findOne({ _id: "sections" });
  if (!doc?.items?.length) {
    await home.updateOne({ _id: "sections" }, { $setOnInsert: { items: defaultSections } }, { upsert: true });
    return defaultSections;
  }
  return clean(doc.items);
}

export async function saveSections(input: unknown): Promise<HomeSection[]> {
  const items = clean(input);
  const home = (await houseDb()).collection<SectionDoc>("home");
  await home.updateOne({ _id: "sections" }, { $set: { items } }, { upsert: true });
  return items;
}
