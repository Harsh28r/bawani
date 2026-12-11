"use client";

import { useState } from "react";

export function PhotoDrop({
  count,
  onFiles,
}: {
  count: number;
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
          ? "Drop the photos"
          : count === 0
            ? "Drop photos from your computer, or click to choose"
            : "Drop another photo, or click to add more"}
      </span>
      <input
        type="file"
        accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp"
        multiple
        onChange={(event) => {
          if (event.target.files?.length) onFiles(event.target.files);
          event.currentTarget.value = "";
        }}
      />
    </label>
  );
}
