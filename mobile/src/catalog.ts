export type Kind = "saree" | "dress";

export type Cloth = {
  id: string;
  name: string;
  kind: Kind;
  note: string;
  ground: string;
  ink: string;
};

export type Piece = {
  id: string;
  collectionId: string;
  name: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  ground: string;
  ink: string;
};

export type Sales = { id: string; name: string; area: string; phone: string };

export const sales: Sales[] = [
  { id: "meera", name: "Meera Joshi", area: "Bombay Market", phone: "98250 11011" },
  { id: "kabir", name: "Kabir Shah", area: "Ring Road", phone: "98791 22018" },
  { id: "aisha", name: "Aisha Patel", area: "Sahara Darwaja", phone: "99044 31820" },
  { id: "dev", name: "Dev Sharma", area: "Varachha", phone: "98241 44190" },
  { id: "zara", name: "Zara Khan", area: "Adajan", phone: "97129 55210" },
  { id: "arjun", name: "Arjun Desai", area: "Piplod", phone: "98253 66340" },
  { id: "noor", name: "Noor Begum", area: "Textile Market", phone: "98980 77421" },
  { id: "vikram", name: "Vikram Iyer", area: "Udhna", phone: "98765 88102" },
  { id: "leela", name: "Leela Nair", area: "Athwa", phone: "98240 22918" },
  { id: "farhan", name: "Farhan Qureshi", area: "Katargam", phone: "99099 31028" },
];

export const shops = [
  { shop: "Lakshmi Silks", name: "Komal Jain", area: "Bombay Market" },
  { shop: "Chandni Selection", name: "Rakesh Patel", area: "Ring Road" },
  { shop: "Noor Boutique", name: "Farida Sheikh", area: "Athwa" },
  { shop: "Rajwadi", name: "Nitin Shah", area: "Varachha" },
  { shop: "Meher Sisters", name: "Pooja Mehta", area: "Adajan" },
  { shop: "Gulmarg Dresses", name: "Sana Kapoor", area: "Katargam" },
  { shop: "Athwa Couture", name: "Reema Nair", area: "Athwa" },
];

export const collections: Cloth[] = [
  { id: "c1", name: "New Arrival", kind: "saree", note: "Just in", ground: "#6e1230", ink: "#f2d48a" },
  { id: "c2", name: "New Launch", kind: "saree", note: "This drop", ground: "#8b1e3f", ink: "#f0c36a" },
  { id: "c3", name: "Daily Wear", kind: "saree", note: "Everyday", ground: "#efe6d4", ink: "#8a6232" },
  { id: "c4", name: "Festive Edit", kind: "saree", note: "Festive", ground: "#c4492c", ink: "#f4e1a8" },
  { id: "c5", name: "Party Wear", kind: "saree", note: "Party", ground: "#1d2430", ink: "#e7d7b1" },
  { id: "c6", name: "Best Selling", kind: "saree", note: "Repeat", ground: "#f3efe4", ink: "#7c2432" },
  { id: "c11", name: "Bridal & Beyond", kind: "saree", note: "Wedding", ground: "#4a1830", ink: "#f0d5b0" },
  { id: "c12", name: "Under 999", kind: "saree", note: "Opening price", ground: "#f6efe6", ink: "#7a2430" },
  { id: "c13", name: "Cotton", kind: "saree", note: "Cotton", ground: "#e7efe4", ink: "#1e3a32" },
  { id: "c14", name: "Chiffon", kind: "saree", note: "Chiffon", ground: "#f0cfcb", ink: "#7a2430" },
  { id: "c15", name: "Georgette", kind: "saree", note: "Georgette", ground: "#7a2e4a", ink: "#f0d0a0" },
  { id: "c16", name: "Organza", kind: "saree", note: "Organza", ground: "#243044", ink: "#e7d7b1" },
  { id: "c17", name: "Designer Printed", kind: "saree", note: "Prints", ground: "#1d3f78", ink: "#f4e1a8" },
];

export const pieces: Piece[] = [
  { id: "sbs1", collectionId: "c2", name: "Article Jall", fabric: "SBS", price: 1655, mrp: 1655, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs2", collectionId: "c2", name: "Kalash City", fabric: "SBS", price: 1535, mrp: 1535, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs3", collectionId: "c2", name: "Kanika Multi", fabric: "SBS", price: 1255, mrp: 1255, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs4", collectionId: "c2", name: "Satyavati", fabric: "SBS", price: 1235, mrp: 1235, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs5", collectionId: "c6", name: "Golmal", fabric: "SBS", price: 1175, mrp: 1175, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs6", collectionId: "c6", name: "New Plant", fabric: "SBS", price: 1055, mrp: 1055, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs7", collectionId: "c6", name: "G-2", fabric: "SBS", price: 655, mrp: 655, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs8", collectionId: "c6", name: "Lunta", fabric: "SBS", price: 595, mrp: 595, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs9", collectionId: "c1", name: "White Jyoti", fabric: "SBS", price: 695, mrp: 695, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs10", collectionId: "c1", name: "Selvi 1", fabric: "SBS", price: 675, mrp: 675, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs11", collectionId: "c1", name: "Selvi 2", fabric: "SBS", price: 675, mrp: 675, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs12", collectionId: "c1", name: "Jagmag White", fabric: "SBS", price: 655, mrp: 655, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs13", collectionId: "c3", name: "Black Jyoti", fabric: "SBS", price: 695, mrp: 695, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs14", collectionId: "c3", name: "Black Selvi 1", fabric: "SBS", price: 675, mrp: 675, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs15", collectionId: "c3", name: "Black Selvi 2", fabric: "SBS", price: 675, mrp: 675, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
  { id: "sbs16", collectionId: "c3", name: "Black Magic", fabric: "SBS", price: 655, mrp: 655, stock: 50, ground: "#6e1230", ink: "#f2d48a" },
];

export function inr(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}
