"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function PhotoPeek({
  src,
  alt,
  width,
  height,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const lightbox =
    open && ready
      ? createPortal(
          <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}>
            <button type="button" className="photo-lightbox-close" onClick={() => setOpen(false)}>
              Close
            </button>
            <img src={src} alt={alt} />
            <p>{alt}</p>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button type="button" className="photo-peek" onClick={() => setOpen(true)} aria-label={`Open ${alt}`}>
        <Image src={src} alt={alt} width={width} height={height} unoptimized />
      </button>
      {lightbox}
    </>
  );
}
