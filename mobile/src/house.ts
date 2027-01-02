import { collections, pieces as bundled } from "./catalog";
import { isRetiredPhoto, isRetiredPiece } from "./catalog-rules";

export type Permission =
  | "catalog"
  | "order"
  | "hold"
  | "share"
  | "download"
  | "charts"
  | "orders"
  | "dispatch"
  | "places"
  | "sections"
  | "upload"
  | "approve"
  | "team";

export const PERMISSIONS: { id: Permission; label: string; hint: string }[] = [
  { id: "catalog", label: "Browse cloth", hint: "See the showroom and collections" },
  { id: "order", label: "Write orders", hint: "Sell — place orders" },
  { id: "hold", label: "Sell / Hold", hint: "Put sarees on hold or back on sale" },
  { id: "share", label: "WhatsApp share", hint: "Send cloth photos on WhatsApp" },
  { id: "download", label: "Download images", hint: "Save cloth photos" },
  { id: "orders", label: "View orders", hint: "Open the orders book" },
  { id: "dispatch", label: "Dispatch orders", hint: "Pack, dispatch and deliver orders" },
  { id: "charts", label: "Charts & reports", hint: "Floor graphs and rankings" },
  { id: "places", label: "Places", hint: "Where orders were written" },
  { id: "sections", label: "Home sections", hint: "Edit the app home bands" },
  { id: "upload", label: "Upload cloth", hint: "Add collections and pieces" },
  { id: "approve", label: "Approve orders", hint: "Decide whether a new order is sent" },
  { id: "team", label: "Manage team", hint: "Create logins and permissions" },
];

const ROLE_PERMS: Record<string, Permission[]> = {
  super: PERMISSIONS.map((item) => item.id),
  admin: PERMISSIONS.map((item) => item.id).filter((id) => id !== "team"),
  sales: ["catalog", "order", "share", "download", "orders"],
  user: ["catalog", "order"],
};

export function canRep(person: { role: string; perms?: Permission[] } | null | undefined, perm: Permission) {
  if (!person) return false;
  if (person.role === "super") return true;
  if (person.perms) return person.perms.includes(perm) || (perm === "orders" && (person.perms.includes("dispatch") || person.perms.includes("approve")));
  return ROLE_PERMS[person.role]?.includes(perm) ?? false;
}

/** Older servers send admin lists without dispatch or approval. */
function withDispatch(role: string, perms: Permission[] | undefined, permV?: number) {
  if (!perms || (permV && permV >= 3)) return perms;
  let next = perms;
  if (role === "admin" && next.includes("orders") && !next.includes("dispatch")) next = [...next, "dispatch" as Permission];
  if (role === "admin" && !next.includes("approve")) next = [...next, "approve" as Permission];
  return next;
}

export function permLabel(perm: Permission) {
  return PERMISSIONS.find((item) => item.id === perm)?.label ?? perm;
}

export type HousePiece = {
  id: string;
  collectionId: string;
  collectionName: string;
  kind: "saree" | "dress";
  name: string;
  brand?: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photo: string;
  photos?: string[];
  videos?: string[];
  sold?: number;
  held?: boolean;
};

const liveHouse = "https://api.shribhawanisari.com";
const deskLan = "http://192.168.0.227:3001";

export function houseOrigin() {
  if (process.env.EXPO_PUBLIC_HOUSE_ORIGIN) return process.env.EXPO_PUBLIC_HOUSE_ORIGIN;
  if (!__DEV__) return liveHouse;
  return deskLan;
}

/** Indian mobile: 10 digits, with spaces, dashes, +91, 91, or a leading 0. */
export function phoneTen(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  else if (digits.length === 13 && digits.startsWith("091")) digits = digits.slice(3);
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return digits;
}

export function phoneShow(phone: string) {
  const ten = phoneTen(phone);
  if (!ten) return phone.trim();
  return `${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function pinFour(pin: string) {
  const digits = pin.replace(/\D/g, "");
  return /^\d{4}$/.test(digits) ? digits : null;
}

export async function checkLogin(phone: string, pin: string) {
  const digits = phoneTen(phone);
  const code = pinFour(pin);
  if (!digits || !code) return null;
  try {
    const response = await fetch(`${houseOrigin()}/api/logins`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: digits, pin: code }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      person?: { id: string; name: string; role: "super" | "admin" | "sales" | "user"; area: string; phone?: string; perms?: Permission[] };
      rolePerms?: Partial<Record<string, Permission[]>>;
      permV?: number;
    };
    const person = body.person;
    if (!person) return null;
    return { ...person, perms: withDispatch(person.role, person.perms ?? body.rolePerms?.[person.role], body.permV) };
  } catch {
    return null;
  }
}

export const APP_VERSION = "1.2.19";

export type AppRelease = { version: string; apk: string };

export async function fetchAppRelease(): Promise<AppRelease | null> {
  try {
    const response = await fetch(`${houseOrigin()}/api/version`);
    if (!response.ok) return null;
    const body = (await response.json()) as { version?: string; apk?: string };
    if (!body.version || !body.apk) return null;
    return { version: body.version, apk: body.apk };
  } catch {
    return null;
  }
}

export function isNewerVersion(latest: string, current: string) {
  const a = latest.split(".").map((part) => parseInt(part, 10) || 0);
  const b = current.split(".").map((part) => parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

export const HOUSE_KEY = "bawani-house-9f2c7a1d4e";

export function houseHeaders(json = false) {
  return {
    "x-house-key": HOUSE_KEY,
    ...(json ? { "Content-Type": "application/json" } : {}),
  } as Record<string, string>;
}

export async function sendFieldOrder(order: {
  id: string;
  salesId: string;
  salesName: string;
  shop: string;
  buyer: string;
  address: string;
  pin: string;
  place: string;
  note: string;
  lines: { id: string; name: string; qty: number; price: number; photo?: string }[];
  total: number;
  lat: number;
  lng: number;
}) {
  try {
    const response = await fetch(`${houseOrigin()}/api/orders`, {
      method: "POST",
      headers: houseHeaders(true),
      body: JSON.stringify(order),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { order?: { code?: string } };
    return body.order?.code ? { code: body.order.code } : null;
  } catch {
    return null;
  }
}

export async function refreshPerms(id: string, role: string) {
  try {
    const response = await fetch(`${houseOrigin()}/api/logins`, { headers: houseHeaders() });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      people?: { id: string; role: string; perms?: Permission[] }[];
      rolePerms?: Partial<Record<string, Permission[]>>;
      permV?: number;
    };
    const found = body.people?.find((item) => item.id === id);
    if (!found || found.role !== role) return null;
    return { perms: withDispatch(role, found.perms ?? body.rolePerms?.[role], body.permV) };
  } catch {
    return null;
  }
}

export async function sendOrderStatus(id: string, status: string, by: string) {
  try {
    const response = await fetch(`${houseOrigin()}/api/orders`, {
      method: "PATCH",
      headers: houseHeaders(true),
      body: JSON.stringify({ id, status, by }),
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return body.error || "Could not update this order.";
  } catch {
    return "No connection. Try again.";
  }
}

export type HouseCategory = {
  id: string;
  name: string;
  kind: "saree" | "dress";
  ground: string;
};

export type HouseSection = {
  id: string;
  title: string;
  collectionId: string;
  trending?: boolean;
  font?: "serif" | "italic" | "sans" | "display";
  color?: string;
  photo?: string;
};

export const fallbackSections: HouseSection[] = [
  { id: "s1", title: "New Launch", collectionId: "c2" },
  { id: "s2", title: "Trending Now", collectionId: "c6", trending: true },
  { id: "s3", title: "New Arrival", collectionId: "c1" },
  { id: "s4", title: "Daily Wear", collectionId: "c3" },
];

export async function loadHouse() {
  const origins = process.env.EXPO_PUBLIC_HOUSE_ORIGIN ? [houseOrigin()] : __DEV__ ? [...new Set([houseOrigin(), deskLan])] : [liveHouse];
  for (const origin of origins) {
    try {
      const response = await fetch(`${origin}/api/catalog?t=${Date.now()}`, { headers: houseHeaders() });
      if (!response.ok) {
        console.log("Sutra catalog", origin, response.status);
        continue;
      }
      const body = (await response.json()) as {
        pieces?: HousePiece[];
        categories?: HouseCategory[];
        sections?: HouseSection[];
        edition?: number;
      };
      if (!Array.isArray(body.pieces) || body.pieces.length === 0) continue;
      const categories = Array.isArray(body.categories) ? body.categories : [];
      let pieces = body.pieces;
      if (!body.edition) {
        // The server still serves the old catalogue, so show the bundled one.
        pieces = [
          ...pieces.filter((piece) => !isRetiredPiece(piece.id)),
          ...bundled.map((piece): HousePiece => ({
            id: piece.id,
            collectionId: piece.collectionId,
            collectionName: collections.find((item) => item.id === piece.collectionId)?.name ?? "House",
            kind: "saree",
            name: piece.name,
            fabric: piece.fabric,
            price: piece.price,
            mrp: piece.mrp,
            stock: piece.stock,
            photo: `/cloth/${piece.id}.jpg`,
            photos: [`/cloth/${piece.id}.jpg`],
          })),
        ];
      }
      for (const piece of pieces) {
        if (categories.some((item) => item.id === piece.collectionId)) continue;
        categories.unshift({
          id: piece.collectionId,
          name: piece.collectionName,
          kind: piece.kind,
          ground: "#6e1230",
        });
      }
      const sections = Array.isArray(body.sections)
        ? body.sections
            .filter((item) => item.title && item.collectionId)
            .map((item) => ({
              id: item.id,
              title: item.title,
              collectionId: item.collectionId,
              trending: item.trending === true,
              font: item.font,
              color: item.color,
              photo: isRetiredPhoto(item.photo) ? undefined : item.photo,
            }))
            .slice(0, 8)
        : [];
      return { pieces, categories, sections: sections.length > 0 ? sections : fallbackSections, origin };
    } catch (error) {
      console.log("Sutra catalog miss", origin, error instanceof Error ? error.message : "failed");
    }
  }
  return null;
}
