export async function readPhotoFiles(files: FileList | File[]) {
  const list = [...files].filter(
    (file) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name),
  );
  if (list.length === 0) throw new Error("Choose a photo from this computer. JPG and PNG work.");
  // All photos of one upload travel in a single request, which the host caps near 4.5 MB.
  const budget = Math.min(1_800_000, Math.floor(3_000_000 / list.length));
  return Promise.all(list.map((file) => shrinkImage(file, budget)));
}

function readAsIs(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this photo."));
    reader.readAsDataURL(file);
  });
}

export function shrinkImage(file: File, budget = 1_800_000, maxEdge = 2600) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const longest = Math.max(image.width, image.height);
      if (file.size <= budget && longest <= 3000 && /^image\/(jpeg|png|webp)$/.test(file.type)) {
        URL.revokeObjectURL(url);
        readAsIs(file).then(resolve, reject);
        return;
      }
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read this photo."));
        return;
      }
      let edge = Math.min(longest, maxEdge);
      let quality = 0.94;
      let out = "";
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const scale = edge / longest;
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        out = canvas.toDataURL("image/jpeg", quality);
        if (out.length * 0.75 <= budget) break;
        if (quality > 0.86) quality -= 0.06;
        else edge = Math.round(edge * 0.82);
      }
      URL.revokeObjectURL(url);
      resolve(out);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this photo."));
    };
    image.src = url;
  });
}
