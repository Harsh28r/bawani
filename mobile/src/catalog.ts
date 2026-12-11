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
  { id: "c7", name: "Kurtis", kind: "dress", note: "Kurtis", ground: "#2c2628", ink: "#e6d2c4" },
  { id: "c8", name: "Gowns", kind: "dress", note: "Gowns", ground: "#5c2038", ink: "#f0d5b0" },
  { id: "c9", name: "Evening Wear", kind: "dress", note: "Evening", ground: "#1c1a1b", ink: "#e7e1d8" },
  { id: "c10", name: "Ready to Wear", kind: "dress", note: "Ready", ground: "#4a1830", ink: "#f0d5b0" },
  { id: "c18", name: "Casual Wear", kind: "dress", note: "Casual", ground: "#d8c7b0", ink: "#5c4636" },
];

export const pieces: Piece[] = [
  { id: "p1", collectionId: "c1", name: "Gulabi kadwa", fabric: "Katan silk", price: 18500, mrp: 24000, stock: 18, ground: "#6e1230", ink: "#f2d48a" },
  { id: "p2", collectionId: "c1", name: "Neel minakari", fabric: "Tissue", price: 32000, mrp: 41000, stock: 9, ground: "#14284a", ink: "#e8c56b" },
  { id: "p3", collectionId: "c1", name: "Marigold booti", fabric: "Katan silk", price: 24000, mrp: 30000, stock: 14, ground: "#8a3b12", ink: "#f3d48a" },
  { id: "p4", collectionId: "c2", name: "Ivory temple", fabric: "Mulberry silk", price: 28000, mrp: 36000, stock: 11, ground: "#f4efe6", ink: "#8a6232" },
  { id: "p5", collectionId: "c2", name: "Rani border", fabric: "Korvai silk", price: 22000, mrp: 28500, stock: 16, ground: "#8b1e3f", ink: "#f0c36a" },
  { id: "p6", collectionId: "c2", name: "Peacock green", fabric: "Korvai silk", price: 36000, mrp: 45000, stock: 7, ground: "#1c4a3a", ink: "#e6c56a" },
  { id: "p7", collectionId: "c3", name: "Pearl booti", fabric: "Silk cotton", price: 6800, mrp: 8900, stock: 30, ground: "#f7f1e6", ink: "#b08a4f" },
  { id: "p8", collectionId: "c3", name: "Mist grey", fabric: "Chanderi", price: 5400, mrp: 7200, stock: 24, ground: "#d9d4cc", ink: "#5c5148" },
  { id: "p9", collectionId: "c3", name: "Lotus pink", fabric: "Chanderi", price: 6100, mrp: 8000, stock: 20, ground: "#f0cfcb", ink: "#7a2430" },
  { id: "p10", collectionId: "c4", name: "Double ikat red", fabric: "Patola silk", price: 48000, mrp: 62000, stock: 4, ground: "#c4492c", ink: "#f4e1a8" },
  { id: "p11", collectionId: "c4", name: "Elephant ikat", fabric: "Patola silk", price: 26500, mrp: 34000, stock: 8, ground: "#1d3f78", ink: "#f4e1a8" },
  { id: "p12", collectionId: "c4", name: "Nari kunj", fabric: "Patola silk", price: 31000, mrp: 40000, stock: 6, ground: "#7a2430", ink: "#f0d48a" },
  { id: "p13", collectionId: "c5", name: "Black gold", fabric: "Organza", price: 9200, mrp: 12500, stock: 22, ground: "#1d2430", ink: "#e7d7b1" },
  { id: "p14", collectionId: "c5", name: "Wine shimmer", fabric: "Organza", price: 8800, mrp: 11000, stock: 18, ground: "#5c2038", ink: "#f0d5b0" },
  { id: "p15", collectionId: "c5", name: "Ivory haze", fabric: "Organza", price: 7600, mrp: 9800, stock: 26, ground: "#f6f1e8", ink: "#c4a574" },
  { id: "p16", collectionId: "c6", name: "Indigo check", fabric: "Handloom cotton", price: 2400, mrp: 3200, stock: 40, ground: "#f3efe4", ink: "#243056" },
  { id: "p17", collectionId: "c6", name: "Madder stripe", fabric: "Handloom cotton", price: 2100, mrp: 2800, stock: 36, ground: "#f6efe6", ink: "#8c3b2a" },
  { id: "p18", collectionId: "c6", name: "Leaf green", fabric: "Handloom cotton", price: 2600, mrp: 3400, stock: 28, ground: "#e7efe4", ink: "#1e3a32" },
  { id: "p19", collectionId: "c7", name: "Midnight column", fabric: "Crepe", price: 7800, mrp: 10500, stock: 15, ground: "#241c22", ink: "#e6d2c4" },
  { id: "p20", collectionId: "c7", name: "Sand drape", fabric: "Modal", price: 6400, mrp: 8600, stock: 12, ground: "#d8c7b0", ink: "#5c4636" },
  { id: "p21", collectionId: "c7", name: "Black shirt dress", fabric: "Linen", price: 5200, mrp: 6900, stock: 19, ground: "#1c1a1b", ink: "#e7e1d8" },
  { id: "p22", collectionId: "c8", name: "Saffron floor", fabric: "Georgette", price: 8900, mrp: 12000, stock: 14, ground: "#c46a1d", ink: "#f8e2b0" },
  { id: "p23", collectionId: "c8", name: "Rose flare", fabric: "Georgette", price: 7600, mrp: 9900, stock: 17, ground: "#a84b62", ink: "#f6d5c8" },
  { id: "p24", collectionId: "c8", name: "Ivory anarkali", fabric: "Net", price: 11200, mrp: 14500, stock: 8, ground: "#f7f1e7", ink: "#b08958" },
  { id: "p25", collectionId: "c9", name: "Champagne slip", fabric: "Satin", price: 6900, mrp: 9200, stock: 11, ground: "#e7d3b0", ink: "#5c4636" },
  { id: "p26", collectionId: "c9", name: "Black bias", fabric: "Crepe satin", price: 7400, mrp: 9800, stock: 14, ground: "#141414", ink: "#f3eee4" },
  { id: "p27", collectionId: "c9", name: "Ivory slip", fabric: "Silk satin", price: 8100, mrp: 11000, stock: 9, ground: "#f6f1e8", ink: "#8a6232" },
  { id: "p28", collectionId: "c10", name: "Wine column", fabric: "Crepe", price: 9800, mrp: 13200, stock: 8, ground: "#5c2038", ink: "#f0d5b0" },
  { id: "p29", collectionId: "c10", name: "Emerald sheath", fabric: "Crepe", price: 9200, mrp: 12400, stock: 10, ground: "#1c4a3a", ink: "#e6c56a" },
  { id: "p30", collectionId: "c10", name: "Gold hour", fabric: "Lurex", price: 11500, mrp: 15000, stock: 6, ground: "#8a6232", ink: "#f8edd4" },
];

export function inr(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}
