import { ImageSourcePropType } from "react-native";

export const photos: Record<string, ImageSourcePropType> = {
  p1: require("../assets/cloth/p1.jpg"),
  p2: require("../assets/cloth/p2.jpg"),
  p3: require("../assets/cloth/p3.jpg"),
  p4: require("../assets/cloth/p4.jpg"),
  p5: require("../assets/cloth/p5.jpg"),
  p6: require("../assets/cloth/p6.jpg"),
  p7: require("../assets/cloth/p7.jpg"),
  p8: require("../assets/cloth/p8.jpg"),
  p9: require("../assets/cloth/p9.jpg"),
  p10: require("../assets/cloth/p10.jpg"),
  p11: require("../assets/cloth/p11.jpg"),
  p12: require("../assets/cloth/p12.jpg"),
  p13: require("../assets/cloth/p13.jpg"),
  p14: require("../assets/cloth/p14.jpg"),
  p15: require("../assets/cloth/p15.jpg"),
  p16: require("../assets/cloth/p16.jpg"),
  p17: require("../assets/cloth/p17.jpg"),
  p18: require("../assets/cloth/p18.jpg"),
  p19: require("../assets/cloth/p19.jpg"),
  p19b: require("../assets/cloth/p19b.jpg"),
  p19c: require("../assets/cloth/p19c.jpg"),
  p20: require("../assets/cloth/p20.jpg"),
  p21: require("../assets/cloth/p21.jpg"),
  p22: require("../assets/cloth/p22.jpg"),
  p22b: require("../assets/cloth/p22b.jpg"),
  p22c: require("../assets/cloth/p22c.jpg"),
  p23: require("../assets/cloth/p23.jpg"),
  p24: require("../assets/cloth/p24.jpg"),
  p25: require("../assets/cloth/p25.jpg"),
  p25b: require("../assets/cloth/p25b.jpg"),
  p25c: require("../assets/cloth/p25c.jpg"),
  p26: require("../assets/cloth/p26.jpg"),
  p27: require("../assets/cloth/p27.jpg"),
  p28: require("../assets/cloth/p28.jpg"),
  p29: require("../assets/cloth/p29.jpg"),
  p30: require("../assets/cloth/p30.jpg"),
};

export function photoOf(id: string) {
  return photos[id] ?? photos.p1;
}

export function photosOf(id: string) {
  if (id === "p19") return [photos.p19, photos.p19b, photos.p19c];
  if (id === "p22") return [photos.p22, photos.p22b, photos.p22c];
  if (id === "p25") return [photos.p25, photos.p25b, photos.p25c];
  return [photoOf(id)];
}
