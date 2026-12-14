import { File, Paths } from "expo-file-system";
import { Asset as MediaAsset, requestPermissionsAsync } from "expo-media-library";
import * as Sharing from "expo-sharing";
import { Image, type ImageSourcePropType } from "react-native";

function sourceUri(source: ImageSourcePropType): string | null {
  const item = Array.isArray(source) ? source[0] : source;
  if (typeof item === "number") return Image.resolveAssetSource(item)?.uri ?? null;
  if (item && typeof item === "object" && "uri" in item && typeof item.uri === "string") return item.uri;
  return null;
}

function fileName(name: string) {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return clean.slice(0, 32) || "cloth";
}

async function localFile(source: ImageSourcePropType, name: string) {
  const uri = sourceUri(source);
  if (!uri) throw new Error("This photo could not be read.");
  if (uri.startsWith("file:")) return new File(uri);
  const dest = new File(Paths.cache, `${fileName(name)}-${Date.now()}.jpg`);
  return File.downloadFileAsync(uri, dest);
}

export async function shareOnWhatsApp(sources: ImageSourcePropType[], name: string) {
  if (sources.length === 0) throw new Error("This cloth has no photo.");
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this phone.");
  for (let index = 0; index < sources.length; index += 1) {
    const file = await localFile(sources[index], `${fileName(name)}-${index + 1}`);
    await Sharing.shareAsync(file.uri, {
      mimeType: "image/jpeg",
      UTI: "public.jpeg",
      dialogTitle: "WhatsApp",
    });
  }
}

export async function saveClothPhotos(sources: ImageSourcePropType[], name: string) {
  if (sources.length === 0) throw new Error("This cloth has no photo.");
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) throw new Error("Allow photos so this cloth can be saved.");
  for (let index = 0; index < sources.length; index += 1) {
    const file = await localFile(sources[index], `${fileName(name)}-${index + 1}`);
    await MediaAsset.create(file.uri);
  }
}
