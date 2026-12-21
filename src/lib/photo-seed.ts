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
  name: string,
  fabric: string,
  price: number,
  mrp: number,
  stock: number,
): SeedPiece => ({
  id,
  collectionId,
  collectionName,
  kind: "saree",
  name,
  brand: "Bawani",
  fabric,
  price,
  mrp,
  stock,
  photo: `/cloth/${id}.jpg`,
  photos: [`/cloth/${id}.jpg`],
});

export const seedPieces: SeedPiece[] = [
  cloth("p1", "c1", "New Arrival", "Gulabi kadwa", "Katan silk", 18500, 24000, 18),
  cloth("p2", "c1", "New Arrival", "Neel minakari", "Tissue", 32000, 41000, 9),
  cloth("p3", "c1", "New Arrival", "Marigold booti", "Katan silk", 24000, 30000, 14),
  cloth("p31", "c1", "New Arrival", "Sindoor zari", "Katan silk", 21500, 28000, 12),
  cloth("p32", "c1", "New Arrival", "Ivory kadwa", "Banarasi silk", 19800, 26000, 10),
  cloth("p4", "c2", "New Launch", "Ivory temple", "Mulberry silk", 28000, 36000, 11),
  cloth("p5", "c2", "New Launch", "Rani border", "Korvai silk", 22000, 28500, 16),
  cloth("p6", "c2", "New Launch", "Peacock green", "Korvai silk", 36000, 45000, 7),
  cloth("p33", "c2", "New Launch", "Temple gold", "Kanjivaram silk", 29500, 38000, 8),
  cloth("p34", "c2", "New Launch", "Coral korvai", "Korvai silk", 24800, 32000, 9),
  cloth("p7", "c3", "Daily Wear", "Pearl booti", "Silk cotton", 6800, 8900, 30),
  cloth("p8", "c3", "Daily Wear", "Mist grey", "Chanderi", 5400, 7200, 24),
  cloth("p9", "c3", "Daily Wear", "Lotus pink", "Chanderi", 6100, 8000, 20),
  cloth("p35", "c3", "Daily Wear", "Sage chanderi", "Chanderi", 5900, 7800, 22),
  cloth("p36", "c3", "Daily Wear", "Honey booti", "Silk cotton", 6400, 8400, 18),
  cloth("p10", "c4", "Festive Edit", "Double ikat red", "Patola silk", 48000, 62000, 4),
  cloth("p11", "c4", "Festive Edit", "Elephant ikat", "Patola silk", 26500, 34000, 8),
  cloth("p12", "c4", "Festive Edit", "Nari kunj", "Patola silk", 31000, 40000, 6),
  cloth("p37", "c4", "Festive Edit", "Emerald ikat", "Patola silk", 27500, 35000, 7),
  cloth("p38", "c4", "Festive Edit", "Copper border", "Silk", 16800, 22000, 11),
  cloth("p13", "c5", "Party Wear", "Black gold", "Organza", 9200, 12500, 22),
  cloth("p14", "c5", "Party Wear", "Wine shimmer", "Organza", 8800, 11000, 18),
  cloth("p15", "c5", "Party Wear", "Ivory haze", "Organza", 7600, 9800, 26),
  cloth("p39", "c5", "Party Wear", "Rose organza", "Organza", 8400, 11200, 16),
  cloth("p40", "c5", "Party Wear", "Midnight shimmer", "Organza", 9600, 12800, 14),
  cloth("p16", "c6", "Best Selling", "Indigo check", "Handloom cotton", 2400, 3200, 40),
  cloth("p17", "c6", "Best Selling", "Madder stripe", "Handloom cotton", 2100, 2800, 36),
  cloth("p18", "c6", "Best Selling", "Leaf green", "Handloom cotton", 2600, 3400, 28),
  cloth("p41", "c6", "Best Selling", "Turmeric check", "Handloom cotton", 2300, 3100, 32),
  cloth("p42", "c6", "Best Selling", "Ink stripe", "Handloom cotton", 2200, 2900, 30),
  cloth("p43", "c11", "Bridal & Beyond", "Rani bridal", "Banarasi silk", 42000, 54000, 5),
  cloth("p44", "c11", "Bridal & Beyond", "Gold tissue", "Tissue", 38500, 49000, 6),
  cloth("p45", "c11", "Bridal & Beyond", "Maroon katan", "Katan silk", 36000, 46000, 7),
  cloth("p46", "c11", "Bridal & Beyond", "Pearl veil", "Silk", 27500, 35000, 8),
  cloth("p47", "c12", "Under 999", "Sky cotton", "Cotton", 799, 999, 48),
  cloth("p48", "c12", "Under 999", "Mustard check", "Cotton", 849, 999, 42),
  cloth("p49", "c12", "Under 999", "Rose print", "Cotton", 899, 999, 40),
  cloth("p50", "c12", "Under 999", "Mint stripe", "Cotton", 749, 999, 50),
  cloth("p51", "c13", "Cotton", "Indigo cotton", "Handloom cotton", 1800, 2400, 34),
  cloth("p52", "c13", "Cotton", "Madder cotton", "Cotton", 1650, 2200, 36),
  cloth("p53", "c13", "Cotton", "Leaf cotton", "Cotton", 1750, 2300, 30),
  cloth("p54", "c13", "Cotton", "Sand cotton", "Cotton", 1550, 2100, 38),
  cloth("p55", "c14", "Chiffon", "Blush chiffon", "Chiffon", 4200, 5600, 20),
  cloth("p56", "c14", "Chiffon", "Sea chiffon", "Chiffon", 4500, 5900, 18),
  cloth("p57", "c14", "Chiffon", "Ivory chiffon", "Chiffon", 3900, 5200, 22),
  cloth("p58", "c14", "Chiffon", "Wine chiffon", "Chiffon", 4800, 6400, 16),
  cloth("p59", "c15", "Georgette", "Saffron georgette", "Georgette", 5600, 7400, 18),
  cloth("p60", "c15", "Georgette", "Teal georgette", "Georgette", 5900, 7800, 15),
  cloth("p61", "c15", "Georgette", "Black georgette", "Georgette", 6200, 8200, 14),
  cloth("p62", "c15", "Georgette", "Peach georgette", "Georgette", 5400, 7200, 17),
  cloth("p63", "c16", "Organza", "Gold organza", "Organza", 9800, 12800, 12),
  cloth("p64", "c16", "Organza", "Lilac organza", "Organza", 8600, 11400, 13),
  cloth("p65", "c16", "Organza", "Navy organza", "Organza", 9100, 12000, 11),
  cloth("p66", "c16", "Organza", "Champagne organza", "Organza", 8900, 11800, 12),
  cloth("p67", "c17", "Designer Printed", "Jaal print", "Crepe silk", 7200, 9400, 16),
  cloth("p68", "c17", "Designer Printed", "Floral print", "Chinon", 6800, 8900, 18),
  cloth("p69", "c17", "Designer Printed", "Geometric print", "Satin silk", 7500, 9800, 14),
  cloth("p70", "c17", "Designer Printed", "Paisley print", "Modal silk", 6400, 8400, 19),
];
