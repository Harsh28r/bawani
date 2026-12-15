import { File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import * as Clipboard from "expo-clipboard";
import Share from "react-native-share";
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

export async function shareOnWhatsApp(sources: ImageSourcePropType[], name: string, caption: string) {
  if (sources.length === 0) throw new Error("This cloth has no photo.");
  try {
    await Clipboard.setStringAsync(caption);
  } catch {
    // Clipboard is a fallback only.
  }
  const files: string[] = [];
  for (let index = 0; index < sources.length; index += 1) {
    const file = await localFile(sources[index], `${fileName(name)}-${index + 1}`);
    files.push(file.uri);
  }
  try {
    await Share.open({
      urls: files,
      message: caption,
      title: name,
      type: "image/jpeg",
      failOnCancel: false,
    });
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (/cancel|did not share/i.test(text)) return;
    throw new Error("Could not open the share sheet.");
  }
}

export async function saveClothPhotos(sources: ImageSourcePropType[], name: string) {
  if (sources.length === 0) throw new Error("This cloth has no photo.");
  const permission = await MediaLibrary.requestPermissionsAsync(false);
  if (!permission.granted) throw new Error("Allow photos so this cloth can be saved.");
  let saved = 0;
  let failed = 0;
  for (let index = 0; index < sources.length; index += 1) {
    try {
      const file = await localFile(sources[index], `${fileName(name)}-${index + 1}`);
      await MediaLibrary.createAssetAsync(file.uri);
      saved += 1;
    } catch {
      failed += 1;
    }
  }
  if (saved === 0) throw new Error("Could not save these photos. Check the photo permission.");
  if (failed > 0) throw new Error(`Saved ${saved} of ${sources.length} photos.`);
}
