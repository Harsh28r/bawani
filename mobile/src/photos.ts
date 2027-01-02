import { ImageSourcePropType } from "react-native";

export const photos: Record<string, ImageSourcePropType> = {
  sbs1: require("../assets/cloth/sbs1.jpg"),
  sbs2: require("../assets/cloth/sbs2.jpg"),
  sbs3: require("../assets/cloth/sbs3.jpg"),
  sbs4: require("../assets/cloth/sbs4.jpg"),
  sbs5: require("../assets/cloth/sbs5.jpg"),
  sbs6: require("../assets/cloth/sbs6.jpg"),
  sbs7: require("../assets/cloth/sbs7.jpg"),
  sbs8: require("../assets/cloth/sbs8.jpg"),
  sbs9: require("../assets/cloth/sbs9.jpg"),
  sbs10: require("../assets/cloth/sbs10.jpg"),
  sbs11: require("../assets/cloth/sbs11.jpg"),
  sbs12: require("../assets/cloth/sbs12.jpg"),
  sbs13: require("../assets/cloth/sbs13.jpg"),
  sbs14: require("../assets/cloth/sbs14.jpg"),
  sbs15: require("../assets/cloth/sbs15.jpg"),
  sbs16: require("../assets/cloth/sbs16.jpg"),
};

export function photoOf(id: string) {
  return photos[id] ?? photos.sbs1;
}

export function photosOf(id: string) {
  return [photoOf(id)];
}

/** Bundled copy of a /cloth/sbsN.jpg photo, so it shows sharp without a download. */
export function bundledPhoto(path: string): ImageSourcePropType | null {
  const match = /\/cloth\/(sbs\d+)\.jpg/.exec(path);
  return match ? photos[match[1]] ?? null : null;
}

export function bundledPath(source: ImageSourcePropType) {
  const id = Object.keys(photos).find((key) => photos[key] === source);
  return id ? `/cloth/${id}.jpg` : undefined;
}
