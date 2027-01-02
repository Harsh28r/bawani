export type Role = "super" | "admin" | "sales" | "user";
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
export type Kind = "saree" | "dress";
export type Pattern =
  | "zari"
  | "temple"
  | "ikat"
  | "check"
  | "organza"
  | "booti"
  | "drape"
  | "stripe";
export type OrderStatus = "review" | "placed" | "packed" | "out" | "delivered" | "rejected";
export type MoveMode = "visit" | "moving" | "idle";

export interface RouteStop {
  lat: number;
  lng: number;
  place: string;
  mode: MoveMode;
}

export interface Person {
  id: string;
  name: string;
  role: Role;
  phone: string;
  area: string;
  title: string;
  pin: string;
  route: RouteStop[];
  perms?: Permission[];
  /** True when this login inherits the role defaults instead of custom perms. */
  permInherit?: boolean;
}

export interface Collection {
  id: string;
  name: string;
  kind: Kind;
  note: string;
  story: string;
  pattern: Pattern;
  ground: string;
  ink: string;
  accent: string;
  by: string;
}

export interface Product {
  id: string;
  collectionId: string;
  name: string;
  fabric: string;
  sku: string;
  price: number;
  mrp: number;
  stock: number;
  pattern: Pattern;
  ground: string;
  ink: string;
  accent: string;
  photo?: string;
  photos?: string[];
  videos?: string[];
  sold?: number;
  rank?: number;
}

export interface Customer {
  id: string;
  shop: string;
  name: string;
  phone: string;
  area: string;
  lat: number;
  lng: number;
}

export interface OrderLine {
  productId: string;
  name: string;
  qty: number;
  price: number;
  photo?: string;
  have?: number;
  short?: number;
}

export interface Order {
  id: string;
  code: string;
  customerId: string;
  salesId: string;
  place: string;
  lat: number;
  lng: number;
  lines: OrderLine[];
  status: OrderStatus;
  activity?: { status: string; by: string; at: string }[];
  note: string;
  at: string;
}

export interface Ping {
  salesId: string;
  lat: number;
  lng: number;
  mode: MoveMode;
  place: string;
  at: number;
  live?: boolean;
}

export interface TrayLine {
  productId: string;
  qty: number;
}

export interface HouseData {
  people: Person[];
  collections: Collection[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
}

export interface ClothChoice {
  id: string;
  label: string;
  pattern: Pattern;
  ground: string;
  ink: string;
  accent: string;
  photo?: string;
}
