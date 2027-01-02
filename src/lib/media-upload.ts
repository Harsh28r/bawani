import { houseKeyHeaders } from "./house-key";
import { shrinkImage } from "./image";

const PART = 3_000_000;
const PHOTO_LIMIT = 40_000_000;
const VIDEO_LIMIT = 150_000_000;

const BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  "3gp": "video/3gpp",
};
const KNOWN = new Set(Object.values(BY_EXT));

/** Picked files wait here, untouched, until the piece is saved. */
const waiting = new Map<string, { blob: Blob; type: string }>();

export const MEDIA_ACCEPT = "image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,video/mp4,video/quicktime,video/webm,video/3gpp,.mp4,.mov,.m4v,.webm,.3gp";

function typeOf(file: File) {
  if (KNOWN.has(file.type)) return file.type;
  return BY_EXT[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
}

export function isVideoFile(file: File) {
  return file.type.startsWith("video/") || typeOf(file).startsWith("video/");
}

function hold(blob: Blob, type: string) {
  const url = URL.createObjectURL(blob);
  waiting.set(url, { blob, type });
  return url;
}

async function photoUrl(file: File) {
  const type = typeOf(file);
  if (type && file.size <= PHOTO_LIMIT) return hold(file, type);
  return shrinkImage(file, 12_000_000, 6000);
}

/** A still from the video, used as the cover when a piece has no photo. */
function posterOf(url: string) {
  return new Promise<string>((resolve, reject) => {
    const video = document.createElement("video");
    const timer = setTimeout(() => reject(new Error("This video could not be read. Use an MP4.")), 15000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onloadeddata = () => {
      video.currentTime = Math.min(1, (video.duration || 2) / 4);
    };
    video.onseeked = () => {
      clearTimeout(timer);
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    video.onerror = () => {
      clearTimeout(timer);
      reject(new Error("This video could not be read. Use an MP4."));
    };
    video.src = url;
  });
}

export async function pickMedia(files: FileList | File[]) {
  const photos: string[] = [];
  const videos: string[] = [];
  for (const file of [...files]) {
    if (isVideoFile(file)) {
      const type = typeOf(file);
      if (!type) throw new Error("Use an MP4, MOV or WebM video.");
      if (file.size > VIDEO_LIMIT) throw new Error("Keep each video under 150 MB.");
      videos.push(hold(file, type));
    } else if (file.type.startsWith("image/") || typeOf(file)) {
      photos.push(await photoUrl(file));
    }
  }
  if (photos.length === 0 && videos.length === 0) throw new Error("Choose a photo or a video. JPG, PNG and MP4 work.");
  return { photos, videos };
}

export async function pickPhotos(files: FileList | File[]) {
  return (await pickMedia([...files].filter((file) => !isVideoFile(file)))).photos;
}

export async function coverFor(photos: string[], videos: string[]) {
  if (photos.length > 0 || videos.length === 0) return photos;
  return [await posterOf(videos[0])];
}

async function send(blob: Blob, type: string) {
  const count = Math.max(1, Math.ceil(blob.size / PART));
  const upload = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.slice(0, 32);
  for (let index = 0; index < count; index += 1) {
    const part = blob.slice(index * PART, (index + 1) * PART);
    const address = `/api/media?type=${encodeURIComponent(type)}&upload=${upload}&index=${index}&count=${count}`;
    let body: { url?: string; error?: string } = {};
    for (let attempt = 0; ; attempt += 1) {
      const response = await fetch(address, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream", ...houseKeyHeaders() },
        body: part,
      }).catch(() => null);
      body = response ? ((await response.json().catch(() => ({}))) as typeof body) : {};
      if (response?.ok) break;
      if (attempt >= 2 || (response && response.status < 500)) throw new Error(body.error || "The upload failed. Check the connection and try again.");
    }
    if (index === count - 1) {
      if (!body.url) throw new Error("The upload failed. Try again.");
      return body.url;
    }
  }
  throw new Error("The upload failed. Try again.");
}

const sent = new Map<string, string>();

/** Uploads each new file on its own at full quality and returns lasting addresses. */
export async function uploadMedia(list: string[]) {
  const out: string[] = [];
  for (const item of list) {
    const done = sent.get(item);
    if (done) {
      out.push(done);
      continue;
    }
    let file = waiting.get(item);
    if (!file && item.startsWith("data:image")) {
      const blob = await (await fetch(item)).blob();
      file = { blob, type: KNOWN.has(blob.type) ? blob.type : "image/jpeg" };
    }
    if (!file) {
      if (item.startsWith("blob:")) throw new Error("Pick that file again.");
      out.push(item);
      continue;
    }
    const url = await send(file.blob, file.type);
    sent.set(item, url);
    out.push(url);
  }
  return out;
}
