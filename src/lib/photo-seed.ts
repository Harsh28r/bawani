export type SeedPiece = {
  id: string;
  collectionId: string;
  collectionName: string;
  kind: "saree" | "dress";
  name: string;
  brand: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photo: string;
  photos: string[];
};

const cloth = (
  id: string,
  collectionId: string,
  collectionName: string,
  kind: SeedPiece["kind"],
  name: string,
  fabric: string,
  price: number,
  mrp: number,
  stock: number,
): SeedPiece => ({
  id,
  collectionId,
  collectionName,
  kind,
  name,
  brand: kind === "saree" ? "Bawani" : "",
  fabric,
  price,
  mrp,
  stock,
  photo: `/cloth/${id}.jpg`,
  photos: [`/cloth/${id}.jpg`],
});

export const seedPieces: SeedPiece[] = [
  cloth("p1", "c1", "New Arrival", "saree", "Gulabi kadwa", "Katan silk", 18500, 24000, 18),
  cloth("p2", "c1", "New Arrival", "saree", "Neel minakari", "Tissue", 32000, 41000, 9),
  cloth("p3", "c1", "New Arrival", "saree", "Marigold booti", "Katan silk", 24000, 30000, 14),
  cloth("p4", "c2", "New Launch", "saree", "Ivory temple", "Mulberry silk", 28000, 36000, 11),
  cloth("p5", "c2", "New Launch", "saree", "Rani border", "Korvai silk", 22000, 28500, 16),
  cloth("p6", "c2", "New Launch", "saree", "Peacock green", "Korvai silk", 36000, 45000, 7),
  cloth("p7", "c3", "Daily Wear", "saree", "Pearl booti", "Silk cotton", 6800, 8900, 30),
  cloth("p8", "c3", "Daily Wear", "saree", "Mist grey", "Chanderi", 5400, 7200, 24),
  cloth("p9", "c3", "Daily Wear", "saree", "Lotus pink", "Chanderi", 6100, 8000, 20),
  cloth("p10", "c4", "Festive Edit", "saree", "Double ikat red", "Patola silk", 48000, 62000, 4),
  cloth("p11", "c4", "Festive Edit", "saree", "Elephant ikat", "Patola silk", 26500, 34000, 8),
  cloth("p12", "c4", "Festive Edit", "saree", "Nari kunj", "Patola silk", 31000, 40000, 6),
  cloth("p13", "c5", "Party Wear", "saree", "Black gold", "Organza", 9200, 12500, 22),
  cloth("p14", "c5", "Party Wear", "saree", "Wine shimmer", "Organza", 8800, 11000, 18),
  cloth("p15", "c5", "Party Wear", "saree", "Ivory haze", "Organza", 7600, 9800, 26),
  cloth("p16", "c6", "Best Selling", "saree", "Indigo check", "Handloom cotton", 2400, 3200, 40),
  cloth("p17", "c6", "Best Selling", "saree", "Madder stripe", "Handloom cotton", 2100, 2800, 36),
  cloth("p18", "c6", "Best Selling", "saree", "Leaf green", "Handloom cotton", 2600, 3400, 28),
  cloth("p19", "c7", "Kurtis", "dress", "Midnight column", "Crepe", 7800, 10500, 15),
  cloth("p20", "c7", "Kurtis", "dress", "Sand drape", "Modal", 6400, 8600, 12),
  cloth("p21", "c7", "Kurtis", "dress", "Black shirt dress", "Linen", 5200, 6900, 19),
  cloth("p22", "c8", "Gowns", "dress", "Saffron floor", "Georgette", 8900, 12000, 14),
  cloth("p23", "c8", "Gowns", "dress", "Rose flare", "Georgette", 7600, 9900, 17),
  cloth("p24", "c8", "Gowns", "dress", "Ivory anarkali", "Net", 11200, 14500, 8),
  cloth("p25", "c9", "Evening Wear", "dress", "Champagne slip", "Satin", 6900, 9200, 11),
  cloth("p26", "c9", "Evening Wear", "dress", "Black bias", "Crepe satin", 7400, 9800, 14),
  cloth("p27", "c9", "Evening Wear", "dress", "Ivory slip", "Silk satin", 8100, 11000, 9),
  cloth("p28", "c10", "Ready to Wear", "dress", "Wine column", "Crepe", 9800, 13200, 8),
  cloth("p29", "c10", "Ready to Wear", "dress", "Emerald sheath", "Crepe", 9200, 12400, 10),
  cloth("p30", "c10", "Ready to Wear", "dress", "Gold hour", "Lurex", 11500, 15000, 6),
].map((piece) => {
  const more: Record<string, string[]> = {
    p19: ["/cloth/p19.jpg", "/cloth/p19b.jpg", "/cloth/p19c.jpg"],
    p22: ["/cloth/p22.jpg", "/cloth/p22b.jpg", "/cloth/p22c.jpg"],
    p25: ["/cloth/p25.jpg", "/cloth/p25b.jpg", "/cloth/p25c.jpg"],
  };
  const photos = more[piece.id] ?? piece.photos;
  return { ...piece, photos, photo: photos[0] };
});
