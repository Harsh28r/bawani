import { NativeModules } from "react-native";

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
  held?: boolean;
};

const deskLan = __DEV__ ? "http://192.168.0.227:8081" : "http://192.168.0.227:3010";

export function houseOrigin() {
  if (!__DEV__) return "http://192.168.0.227:3010";
  const source = NativeModules as { SourceCode?: { scriptURL?: string } };
  const script = source.SourceCode?.scriptURL ?? "";
  const match = script.match(/(?:https?|exp):\/\/([^/:]+):(\d+)/i);
  if (!match) return deskLan;
  const host = match[1];
  if (host === "localhost" || host === "127.0.0.1") return deskLan;
  return `http://${host}:${match[2]}`;
}

export async function checkLogin(id: string, pin: string) {
  try {
    const response = await fetch(`${houseOrigin()}/api/logins`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, pin }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      person?: { id: string; name: string; role: string; area: string };
    };
    return body.person ?? null;
  } catch {
    return null;
  }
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
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  lat: number;
  lng: number;
}) {
  try {
    const response = await fetch(`${houseOrigin()}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { order?: { code?: string } };
    return body.order?.code ? { code: body.order.code } : null;
  } catch {
    return null;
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
};

export const fallbackSections: HouseSection[] = [
  { id: "s1", title: "New Launch", collectionId: "c2" },
  { id: "s2", title: "Trending Now", collectionId: "c6" },
  { id: "s3", title: "New Arrival", collectionId: "c1" },
  { id: "s4", title: "Daily Wear", collectionId: "c3" },
];

export async function loadHouse() {
  const origins = [...new Set([houseOrigin(), deskLan])];
  for (const origin of origins) {
    try {
      const response = await fetch(`${origin}/api/catalog?t=${Date.now()}`);
      if (!response.ok) {
        console.log("Sutra catalog", origin, response.status);
        continue;
      }
      const body = (await response.json()) as {
        pieces?: HousePiece[];
        categories?: HouseCategory[];
        sections?: HouseSection[];
      };
      if (!Array.isArray(body.pieces) || body.pieces.length === 0) continue;
      const categories = Array.isArray(body.categories) ? body.categories : [];
      for (const piece of body.pieces) {
        if (categories.some((item) => item.id === piece.collectionId)) continue;
        categories.unshift({
          id: piece.collectionId,
          name: piece.collectionName,
          kind: piece.kind,
          ground: "#6e1230",
        });
      }
      const sections = Array.isArray(body.sections)
        ? body.sections.filter((item) => item.title && item.collectionId).slice(0, 4)
        : [];
      return { pieces: body.pieces, categories, sections: sections.length > 0 ? sections : fallbackSections, origin };
    } catch (error) {
      console.log("Sutra catalog miss", origin, error instanceof Error ? error.message : "failed");
    }
  }
  return null;
}
