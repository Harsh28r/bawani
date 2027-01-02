export const PREMIUM_ID = "premium";
export const PREMIUM_FROM = 2000;
export const PREMIUM_NOTE = "Every saree priced ₹2,000 or more comes here on its own.";
export const LOW_ID = "low-range";
export const MEDIUM_ID = "medium-range";
export const MEDIUM_FROM = 1000;
export const TOP_ID = "most-sold";
export const FRESH_ID = "just-added";

const TOP_LIMIT = 10;
const FRESH_DAYS = 15;

export type AutoCatalog = { id: string; name: string; short: string; note: string; ground: string };

/** Catalogues that fill themselves from price, orders and upload date. */
export const AUTO_CATALOGS: AutoCatalog[] = [
  { id: TOP_ID, name: "Most Sold", short: "Top sellers", note: "The 10 sarees ordered most come here on their own, best first.", ground: "#b5651d" },
  { id: FRESH_ID, name: "Just Added", short: "Last 15 days", note: "Sarees uploaded in the last 15 days show here on their own.", ground: "#3d5a80" },
  { id: LOW_ID, name: "Low Range", short: "Under ₹1,000", note: "Every saree priced under ₹1,000 comes here on its own.", ground: "#2f6b4f" },
  { id: MEDIUM_ID, name: "Medium Range", short: "₹1,000 – ₹1,999", note: "Every saree priced ₹1,000 to ₹1,999 comes here on its own.", ground: "#6b3f7a" },
  { id: PREMIUM_ID, name: "Premium", short: "₹2,000 and above", note: PREMIUM_NOTE, ground: "#2a1018" },
];

type Ranked = { id: string; collectionId: string; price: number; sold?: number; rank?: number };

export function autoCatalog(id: string | null | undefined) {
  return AUTO_CATALOGS.find((item) => item.id === id);
}

export function isPremium(piece: { price: number }) {
  return Number(piece.price) >= PREMIUM_FROM;
}

export function rangeOf(piece: { price: number }) {
  const price = Number(piece.price);
  return price >= PREMIUM_FROM ? PREMIUM_ID : price >= MEDIUM_FROM ? MEDIUM_ID : LOW_ID;
}

function addedAt(id: string) {
  const stamp = /^u([a-z0-9]{8})$/.exec(id)?.[1];
  return stamp ? parseInt(stamp, 36) : 0;
}

export function isFresh(piece: { id: string }) {
  const at = addedAt(piece.id);
  return at > 0 && Date.now() - at < FRESH_DAYS * 86400000;
}

/** Gives the best sellers a rank, 1 being the most ordered. */
export function rankSold<T extends { sold?: number; rank?: number }>(pieces: T[]): T[] {
  const top = pieces
    .filter((piece) => (piece.sold ?? 0) > 0)
    .sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0))
    .slice(0, TOP_LIMIT);
  return pieces.map((piece) => {
    const at = top.indexOf(piece);
    return { ...piece, rank: at < 0 ? 0 : at + 1 };
  });
}

export function inCatalog(piece: Ranked, catalogId: string | null | undefined) {
  if (catalogId === TOP_ID) return (piece.rank ?? 0) > 0;
  if (catalogId === FRESH_ID) return isFresh(piece);
  if (catalogId === LOW_ID || catalogId === MEDIUM_ID || catalogId === PREMIUM_ID) return rangeOf(piece) === catalogId;
  return piece.collectionId === catalogId;
}

export function catalogOrder(catalogId: string | null | undefined) {
  return (a: Ranked, b: Ranked) => {
    if (catalogId === TOP_ID) return (a.rank ?? 0) - (b.rank ?? 0);
    if (catalogId === FRESH_ID) return addedAt(b.id) - addedAt(a.id);
    return 0;
  };
}

export function inCatalogList<T extends Ranked>(pieces: T[], catalogId: string | null | undefined) {
  return pieces.filter((piece) => inCatalog(piece, catalogId)).sort(catalogOrder(catalogId));
}

export function highlightOf(piece: Ranked) {
  if (piece.rank) return "Bestseller";
  if (isFresh(piece)) return "New";
  return "";
}

/** Everything uploaded before the SBS catalogue arrived is retired. */
const RETIRED_BEFORE = 1798618800000;

function oldStamp(stamp: string | undefined) {
  if (!stamp) return false;
  const at = parseInt(stamp, 36);
  return Number.isFinite(at) && at > 1600000000000 && at < RETIRED_BEFORE;
}

export function isRetiredPhoto(photo: string | undefined) {
  if (!photo) return false;
  if (/\/cloth\/p\d+[a-z]?\.jpg/.test(photo) || photo.startsWith("/uploads/")) return true;
  return oldStamp(/\/ph-([a-z0-9]{8})-/.exec(photo)?.[1]);
}

export function isRetiredPiece(id: string) {
  if (/^p\d+$/.test(id)) return true;
  return oldStamp(/^u([a-z0-9]{8})$/.exec(id)?.[1]);
}
