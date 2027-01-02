"use client";

import { useState } from "react";
import { MEDIA_ACCEPT } from "@/lib/media-upload";

export function PhotoDrop({
  count,
  onFiles,
  videos,
}: {
  count: number;
  videos?: boolean;
  onFiles: (files: FileList) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <label
      className={over ? "photo-drop over" : "photo-drop"}
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
      }}
    >
      <span>
        {over
          ? "Drop here"
          : videos
            ? count === 0
              ? "Drop photos or videos here, or click to choose. Full quality is kept."
              : "Drop another photo or video, or click to add more"
            : count === 0
              ? "Drop photos from your computer, or click to choose"
              : "Drop another photo, or click to add more"}
      </span>
      <input
        type="file"
        accept={videos ? MEDIA_ACCEPT : "image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp"}
        multiple
        onChange={(event) => {
          if (event.target.files?.length) onFiles(event.target.files);
          event.currentTarget.value = "";
        }}
      />
    </label>
  );
}
