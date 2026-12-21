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
  { id: "p31", collectionId: "c1", name: "Sindoor zari", fabric: "Katan silk", price: 21500, mrp: 28000, stock: 12, ground: "#8b1e3f", ink: "#f2d48a" },
  { id: "p32", collectionId: "c1", name: "Ivory kadwa", fabric: "Banarasi silk", price: 19800, mrp: 26000, stock: 10, ground: "#f4efe6", ink: "#8a6232" },
  { id: "p33", collectionId: "c2", name: "Temple gold", fabric: "Kanjivaram silk", price: 29500, mrp: 38000, stock: 8, ground: "#c4a574", ink: "#7a2430" },
  { id: "p34", collectionId: "c2", name: "Coral korvai", fabric: "Korvai silk", price: 24800, mrp: 32000, stock: 9, ground: "#c4492c", ink: "#f0c36a" },
  { id: "p35", collectionId: "c3", name: "Sage chanderi", fabric: "Chanderi", price: 5900, mrp: 7800, stock: 22, ground: "#d5e0d0", ink: "#1e3a32" },
  { id: "p36", collectionId: "c3", name: "Honey booti", fabric: "Silk cotton", price: 6400, mrp: 8400, stock: 18, ground: "#f0d48a", ink: "#8a6232" },
  { id: "p37", collectionId: "c4", name: "Emerald ikat", fabric: "Patola silk", price: 27500, mrp: 35000, stock: 7, ground: "#1c4a3a", ink: "#f4e1a8" },
  { id: "p38", collectionId: "c4", name: "Copper border", fabric: "Silk", price: 16800, mrp: 22000, stock: 11, ground: "#b5651d", ink: "#f4e1a8" },
  { id: "p39", collectionId: "c5", name: "Rose organza", fabric: "Organza", price: 8400, mrp: 11200, stock: 16, ground: "#a84b62", ink: "#f6d5c8" },
  { id: "p40", collectionId: "c5", name: "Midnight shimmer", fabric: "Organza", price: 9600, mrp: 12800, stock: 14, ground: "#14284a", ink: "#e8c56b" },
  { id: "p41", collectionId: "c6", name: "Turmeric check", fabric: "Handloom cotton", price: 2300, mrp: 3100, stock: 32, ground: "#f0d48a", ink: "#7a2430" },
  { id: "p42", collectionId: "c6", name: "Ink stripe", fabric: "Handloom cotton", price: 2200, mrp: 2900, stock: 30, ground: "#243056", ink: "#f3efe4" },
  { id: "p43", collectionId: "c11", name: "Rani bridal", fabric: "Banarasi silk", price: 42000, mrp: 54000, stock: 5, ground: "#8b1e3f", ink: "#f0d5b0" },
  { id: "p44", collectionId: "c11", name: "Gold tissue", fabric: "Tissue", price: 38500, mrp: 49000, stock: 6, ground: "#c4a574", ink: "#f8edd4" },
  { id: "p45", collectionId: "c11", name: "Maroon katan", fabric: "Katan silk", price: 36000, mrp: 46000, stock: 7, ground: "#6e1230", ink: "#f2d48a" },
  { id: "p46", collectionId: "c11", name: "Pearl veil", fabric: "Silk", price: 27500, mrp: 35000, stock: 8, ground: "#f7f1e7", ink: "#b08958" },
  { id: "p47", collectionId: "c12", name: "Sky cotton", fabric: "Cotton", price: 799, mrp: 999, stock: 48, ground: "#d6e4f0", ink: "#1d3f78" },
  { id: "p48", collectionId: "c12", name: "Mustard check", fabric: "Cotton", price: 849, mrp: 999, stock: 42, ground: "#f0d48a", ink: "#7a2430" },
  { id: "p49", collectionId: "c12", name: "Rose print", fabric: "Cotton", price: 899, mrp: 999, stock: 40, ground: "#f0cfcb", ink: "#7a2430" },
  { id: "p50", collectionId: "c12", name: "Mint stripe", fabric: "Cotton", price: 749, mrp: 999, stock: 50, ground: "#d5e0d0", ink: "#1e3a32" },
  { id: "p51", collectionId: "c13", name: "Indigo cotton", fabric: "Handloom cotton", price: 1800, mrp: 2400, stock: 34, ground: "#243056", ink: "#f3efe4" },
  { id: "p52", collectionId: "c13", name: "Madder cotton", fabric: "Cotton", price: 1650, mrp: 2200, stock: 36, ground: "#8c3b2a", ink: "#f6efe6" },
  { id: "p53", collectionId: "c13", name: "Leaf cotton", fabric: "Cotton", price: 1750, mrp: 2300, stock: 30, ground: "#1e3a32", ink: "#e7efe4" },
  { id: "p54", collectionId: "c13", name: "Sand cotton", fabric: "Cotton", price: 1550, mrp: 2100, stock: 38, ground: "#d8c7b0", ink: "#5c4636" },
  { id: "p55", collectionId: "c14", name: "Blush chiffon", fabric: "Chiffon", price: 4200, mrp: 5600, stock: 20, ground: "#f0cfcb", ink: "#7a2430" },
  { id: "p56", collectionId: "c14", name: "Sea chiffon", fabric: "Chiffon", price: 4500, mrp: 5900, stock: 18, ground: "#1c4a3a", ink: "#e6c56a" },
  { id: "p57", collectionId: "c14", name: "Ivory chiffon", fabric: "Chiffon", price: 3900, mrp: 5200, stock: 22, ground: "#f6f1e8", ink: "#c4a574" },
  { id: "p58", collectionId: "c14", name: "Wine chiffon", fabric: "Chiffon", price: 4800, mrp: 6400, stock: 16, ground: "#5c2038", ink: "#f0d5b0" },
  { id: "p59", collectionId: "c15", name: "Saffron georgette", fabric: "Georgette", price: 5600, mrp: 7400, stock: 18, ground: "#c46a1d", ink: "#f8e2b0" },
  { id: "p60", collectionId: "c15", name: "Teal georgette", fabric: "Georgette", price: 5900, mrp: 7800, stock: 15, ground: "#1c4a3a", ink: "#e6c56a" },
  { id: "p61", collectionId: "c15", name: "Black georgette", fabric: "Georgette", price: 6200, mrp: 8200, stock: 14, ground: "#1d2430", ink: "#e7d7b1" },
  { id: "p62", collectionId: "c15", name: "Peach georgette", fabric: "Georgette", price: 5400, mrp: 7200, stock: 17, ground: "#f0cfcb", ink: "#7a2430" },
  { id: "p63", collectionId: "c16", name: "Gold organza", fabric: "Organza", price: 9800, mrp: 12800, stock: 12, ground: "#c4a574", ink: "#f8edd4" },
  { id: "p64", collectionId: "c16", name: "Lilac organza", fabric: "Organza", price: 8600, mrp: 11400, stock: 13, ground: "#7a2e4a", ink: "#f0d0a0" },
  { id: "p65", collectionId: "c16", name: "Navy organza", fabric: "Organza", price: 9100, mrp: 12000, stock: 11, ground: "#14284a", ink: "#e8c56b" },
  { id: "p66", collectionId: "c16", name: "Champagne organza", fabric: "Organza", price: 8900, mrp: 11800, stock: 12, ground: "#e7d3b0", ink: "#5c4636" },
  { id: "p67", collectionId: "c17", name: "Jaal print", fabric: "Crepe silk", price: 7200, mrp: 9400, stock: 16, ground: "#f4efe6", ink: "#7a2430" },
  { id: "p68", collectionId: "c17", name: "Floral print", fabric: "Chinon", price: 6800, mrp: 8900, stock: 18, ground: "#f7f1e6", ink: "#a84b62" },
  { id: "p69", collectionId: "c17", name: "Geometric print", fabric: "Satin silk", price: 7500, mrp: 9800, stock: 14, ground: "#1d3f78", ink: "#f4e1a8" },
  { id: "p70", collectionId: "c17", name: "Paisley print", fabric: "Modal silk", price: 6400, mrp: 8400, stock: 19, ground: "#b5651d", ink: "#f4e1a8" },
];

export function inr(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}
