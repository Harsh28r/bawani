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
  videos?: string[];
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
  cloth("sbs1", "c2", "New Launch", "Article Jall", "SBS", 1655, 1655, 50),
  cloth("sbs2", "c2", "New Launch", "Kalash City", "SBS", 1535, 1535, 50),
  cloth("sbs3", "c2", "New Launch", "Kanika Multi", "SBS", 1255, 1255, 50),
  cloth("sbs4", "c2", "New Launch", "Satyavati", "SBS", 1235, 1235, 50),
  cloth("sbs5", "c6", "Best Selling", "Golmal", "SBS", 1175, 1175, 50),
  cloth("sbs6", "c6", "Best Selling", "New Plant", "SBS", 1055, 1055, 50),
  cloth("sbs7", "c6", "Best Selling", "G-2", "SBS", 655, 655, 50),
  cloth("sbs8", "c6", "Best Selling", "Lunta", "SBS", 595, 595, 50),
  cloth("sbs9", "c1", "New Arrival", "White Jyoti", "SBS", 695, 695, 50),
  cloth("sbs10", "c1", "New Arrival", "Selvi 1", "SBS", 675, 675, 50),
  cloth("sbs11", "c1", "New Arrival", "Selvi 2", "SBS", 675, 675, 50),
  cloth("sbs12", "c1", "New Arrival", "Jagmag White", "SBS", 655, 655, 50),
  cloth("sbs13", "c3", "Daily Wear", "Black Jyoti", "SBS", 695, 695, 50),
  cloth("sbs14", "c3", "Daily Wear", "Black Selvi 1", "SBS", 675, 675, 50),
  cloth("sbs15", "c3", "Daily Wear", "Black Selvi 2", "SBS", 675, 675, 50),
  cloth("sbs16", "c3", "Daily Wear", "Black Magic", "SBS", 655, 655, 50),
];
