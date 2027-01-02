import type { MoveMode, OrderLine, OrderStatus, Permission, Role } from "./types";

export function inr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function lineTotal(lines: Pick<OrderLine, "qty" | "price">[]) {
  return lines.reduce((sum, line) => sum + line.qty * line.price, 0);
}

export function ago(iso: string) {
  const delta = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(delta / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

export function isToday(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
}

export function coord(lat: number, lng: number) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

export function roleLabel(role: Role) {
  if (role === "super") return "Super admin";
  if (role === "admin") return "Admin";
  if (role === "user") return "Customer";
  return "Sales";
}

export function isFieldRole(role: Role | undefined | null) {
  return role === "sales" || role === "user";
}

export const PERMISSIONS: { id: Permission; label: string; hint: string }[] = [
  { id: "catalog", label: "Browse cloth", hint: "See the showroom and collections" },
  { id: "order", label: "Write orders", hint: "Sell — place orders for clients" },
  { id: "hold", label: "Sell / Hold", hint: "Put sarees on hold or back on sale in the app" },
  { id: "share", label: "WhatsApp share", hint: "Send cloth photos on WhatsApp" },
  { id: "download", label: "Download images", hint: "Save cloth photos to the phone" },
  { id: "orders", label: "View orders", hint: "Open the orders book" },
  { id: "dispatch", label: "Dispatch orders", hint: "Handle all orders: pack, dispatch and deliver" },
  { id: "charts", label: "Charts & reports", hint: "Floor graphs and rankings" },
  { id: "places", label: "Places", hint: "Where orders were written" },
  { id: "sections", label: "Home sections", hint: "Edit the app home bands" },
  { id: "upload", label: "Upload cloth", hint: "Add collections and pieces" },
  { id: "approve", label: "Approve orders", hint: "Decide whether a new order is sent" },
  { id: "team", label: "Manage team", hint: "Create logins and set permissions" },
];

export const ROLE_PERMS: Record<Role, Permission[]> = {
  super: PERMISSIONS.map((item) => item.id),
  admin: PERMISSIONS.map((item) => item.id).filter((id) => id !== "team"),
  sales: ["catalog", "order", "share", "download", "orders"],
  user: ["catalog", "order"],
};

export function can(person: { role: Role; perms?: Permission[] } | null | undefined, perm: Permission) {
  if (!person) return false;
  if (person.role === "super") return true;
  if (person.perms) return person.perms.includes(perm) || (perm === "orders" && (person.perms.includes("dispatch") || person.perms.includes("approve")));
  return ROLE_PERMS[person.role]?.includes(perm) ?? false;
}

export function permLabel(perm: Permission) {
  return PERMISSIONS.find((item) => item.id === perm)?.label ?? perm;
}

export function statusLabel(status: OrderStatus) {
  if (status === "review") return "Waiting approval";
  if (status === "placed") return "Just written";
  if (status === "packed") return "In the house";
  if (status === "out") return "On the way";
  if (status === "rejected") return "Not sent";
  return "With the customer";
}

export function nextStatus(status: OrderStatus): OrderStatus | null {
  if (status === "placed") return "packed";
  if (status === "packed") return "out";
  if (status === "out") return "delivered";
  return null;
}

export function isPendingOrder(status?: string) {
  return status === "review" || status === "placed" || status === "packed" || !status;
}

export function orderAgeDays(at: string) {
  return (Date.now() - new Date(at).getTime()) / 86_400_000;
}

export function modeLabel(mode: MoveMode) {
  if (mode === "visit") return "With a customer";
  if (mode === "moving") return "Between shops";
  return "At a stop";
}

export function isLight(hex: string) {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return true;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 168;
}

export function kmBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const dx = (a.lat - b.lat) * 110.574;
  const mid = ((a.lat + b.lat) / 2) * (Math.PI / 180);
  const dy = (a.lng - b.lng) * 111.32 * Math.cos(mid);
  return Math.hypot(dx, dy);
}

export function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

const PIN_COLORS = [
  "#7a2430",
  "#234239",
  "#8a5a2a",
  "#243056",
  "#6b2d5b",
  "#3f5c3a",
  "#8c3b2a",
  "#1f4e5f",
  "#6a4b2b",
  "#4a3040",
];

export function pinColor(index: number) {
  return PIN_COLORS[index % PIN_COLORS.length];
}
