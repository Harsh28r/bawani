import { houseDb } from "./mongo";
import { sectionColors, sectionFonts, type SectionFont } from "./section-style";

export { sectionColors, sectionFonts, type SectionFont };

export type HomeSection = {
  id: string;
  title: string;
  collectionId: string;
  trending?: boolean;
  font?: SectionFont;
  color?: string;
};

export const defaultSections: HomeSection[] = [
  { id: "s1", title: "New Launch", collectionId: "c2" },
  { id: "s2", title: "Trending Now", collectionId: "c6", trending: true },
  { id: "s3", title: "New Arrival", collectionId: "c1" },
  { id: "s4", title: "Daily Wear", collectionId: "c3" },
];

type SectionDoc = { _id: string; items?: HomeSection[] };

function clean(input: unknown): HomeSection[] {
  if (!Array.isArray(input)) return defaultSections;
  const cleaned = input
    .map((item, index): HomeSection | null => {
      const row = item as Partial<HomeSection>;
      const title = row.title?.trim() ?? "";
      const collectionId = row.collectionId?.trim() ?? "";
      if (!title || !collectionId) return null;
      const font = sectionFonts.includes(row.font as SectionFont) ? (row.font as SectionFont) : "serif";
      const color = sectionColors.includes(row.color as (typeof sectionColors)[number]) ? row.color : "#7a1f3f";
      return { id: row.id?.trim() || `s${index + 1}`, title, collectionId, trending: row.trending === true, font, color };
    })
    .filter((item): item is HomeSection => Boolean(item))
    .slice(0, 8);
  const rows = cleaned.length > 0 ? cleaned : defaultSections;
  if (!rows.some((item) => item.trending)) {
    const first = rows.find((item) => /trend/i.test(item.title)) ?? rows[0];
    if (first) first.trending = true;
  }
  return rows;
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
