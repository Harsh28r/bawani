import { savePhotoBlob } from "./catalog-disk";
import { houseDb } from "./mongo";
import { isRetiredPhoto } from "./catalog-rules";
import { shopCategories } from "./shop-categories";
import { sectionColors, sectionFonts, type SectionFont } from "./section-style";

export { sectionColors, sectionFonts, type SectionFont };

export type HomeSection = {
  id: string;
  title: string;
  collectionId: string;
  trending?: boolean;
  font?: SectionFont;
  color?: string;
  photo?: string;
};

export const defaultSections: HomeSection[] = [
  { id: "s1", title: "New Launch", collectionId: "c2" },
  { id: "s2", title: "Trending Now", collectionId: "c6", trending: true },
  { id: "s3", title: "New Arrival", collectionId: "c1" },
  { id: "s4", title: "Daily Wear", collectionId: "c3" },
];

type SectionDoc = { _id: string; items?: HomeSection[]; edition?: number };

const EDITION = 2;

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
      const given = typeof row.photo === "string" ? row.photo.trim() : "";
      const photo = isRetiredPhoto(given) ? "" : given;
      return {
        id: row.id?.trim() || `s${index + 1}`,
        title,
        collectionId,
        trending: row.trending === true,
        font,
        color,
        ...(photo ? { photo } : {}),
      };
    })
    .filter((item): item is HomeSection => Boolean(item))
    .slice(0, 8);
  const rows = cleaned.length > 0 ? cleaned : defaultSections;
  if (!rows.some((item) => item.trending)) {
    const first = rows.find((item) => /trend/i.test(item.title)) ?? rows[0];
    if (first) first.trending = true;
  }
  const sareeIds = new Set(shopCategories.filter((item) => item.kind === "saree").map((item) => item.id));
  const dressHome: Record<string, string> = { c7: "c12", c8: "c11", c9: "c5", c10: "c6", c18: "c3" };
  return rows.map((row) => {
    if (sareeIds.has(row.collectionId)) return row;
    const next = dressHome[row.collectionId];
    return next ? { ...row, collectionId: next } : row;
  });
}

export async function readSections(): Promise<HomeSection[]> {
  const home = (await houseDb()).collection<SectionDoc>("home");
  const doc = await home.findOne({ _id: "sections" });
  if (!doc?.items?.length) {
    await home.updateOne({ _id: "sections" }, { $setOnInsert: { items: defaultSections, edition: EDITION } }, { upsert: true });
    return defaultSections;
  }
  if (doc.edition !== EDITION) {
    // Bands made for the old catalogue point at empty categories. Keep a copy and start fresh.
    await home.updateOne({ _id: "sections-before-sbs" }, { $setOnInsert: { items: doc.items } }, { upsert: true });
    await home.updateOne({ _id: "sections" }, { $set: { items: defaultSections, edition: EDITION } });
    return defaultSections;
  }
  const items = clean(doc.items);
  const changed = items.some((item, index) => item.collectionId !== doc.items?.[index]?.collectionId);
  if (changed) await home.updateOne({ _id: "sections" }, { $set: { items } });
  return items;
}

export async function saveSections(input: unknown): Promise<HomeSection[]> {
  const items = clean(input);
  for (const item of items) {
    if (item.photo?.startsWith("data:image")) item.photo = await savePhotoBlob(item.photo);
  }
  const home = (await houseDb()).collection<SectionDoc>("home");
  await home.updateOne({ _id: "sections" }, { $set: { items, edition: EDITION } }, { upsert: true });
  return items;
}
