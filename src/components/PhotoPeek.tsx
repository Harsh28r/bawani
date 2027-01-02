"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type PeekSlide = { src: string; alt: string; video?: string; key?: string };

type Media = { id: string; name: string; photo?: string; photos?: string[]; videos?: string[] };

function unmarkedPhoto(src: string) {
  if (!src || src.includes("phw-")) return false;
  return true;
}

function BrandMark({ src }: { src: string }) {
  if (!unmarkedPhoto(src)) return null;
  return <img className="brand-mark" src="/logo.jpg" alt="" />;
}

/** Every photo and video of each piece, in order. */
export function mediaSlides<T extends Media>(pieces: T[], label: (piece: T) => string = (piece) => piece.name): PeekSlide[] {
  return pieces.flatMap((piece) => {
    const photos = piece.photos?.length ? piece.photos : piece.photo ? [piece.photo] : [];
    const alt = label(piece);
    return [
      ...photos.map((src, index) => ({ src, alt, key: `${piece.id}-${index}` })),
      ...(photos[0] ? (piece.videos ?? []).map((video, index) => ({ src: photos[0], alt, video, key: `${piece.id}-v${index}` })) : []),
    ];
  });
}

export function slideAt(slides: PeekSlide[], id: string) {
  return Math.max(0, slides.findIndex((slide) => slide.key === `${id}-0`));
}

type View = { s: number; x: number; y: number };
const FLAT: View = { s: 1, x: 0, y: 0 };
const MAX = 6;

function ZoomStage({ slide, onStep }: { slide: PeekSlide; onStep: (dir: number) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [view, setView] = useState<View>(FLAT);
  const now = useRef<View>(FLAT);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, startX: 0, pinched: false });

  function fit(next: View) {
    const box = stage.current?.getBoundingClientRect();
    const img = image.current;
    const s = Math.min(MAX, Math.max(1, next.s));
    let out = FLAT;
    if (box && img && s > 1.01) {
      const ratio = img.naturalWidth && img.naturalHeight ? Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight) : 0;
      const w = ratio ? img.naturalWidth * ratio : box.width;
      const h = ratio ? img.naturalHeight * ratio : box.height;
      const mx = Math.max(0, (w * s - box.width) / 2);
      const my = Math.max(0, (h * s - box.height) / 2);
      out = { s, x: Math.min(mx, Math.max(-mx, next.x)), y: Math.min(my, Math.max(-my, next.y)) };
    }
    now.current = out;
    setView(out);
  }

  function zoomAt(scale: number, cx?: number, cy?: number, dx = 0, dy = 0) {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const from = now.current;
    const s = Math.min(MAX, Math.max(1, scale));
    const fx = cx === undefined ? 0 : cx - box.left - box.width / 2;
    const fy = cy === undefined ? 0 : cy - box.top - box.height / 2;
    const k = s / from.s;
    fit({ s, x: fx - (fx - from.x) * k + dx, y: fy - (fy - from.y) * k + dy });
  }

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomAt(now.current.s * Math.exp(-event.deltaY * 0.0025), event.clientX, event.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function down(event: React.PointerEvent) {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (points.current.size === 1) gesture.current = { moved: 0, startX: event.clientX, pinched: false };
    else gesture.current.pinched = true;
  }

  function move(event: React.PointerEvent) {
    const before = points.current.get(event.pointerId);
    if (!before) return;
    const after = { x: event.clientX, y: event.clientY };
    const other = [...points.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    points.current.set(event.pointerId, after);
    gesture.current.moved += Math.hypot(after.x - before.x, after.y - before.y);
    if (other) {
      const gap = Math.hypot(before.x - other.x, before.y - other.y) || 1;
      const next = Math.hypot(after.x - other.x, after.y - other.y);
      zoomAt(now.current.s * (next / gap), (before.x + other.x) / 2, (before.y + other.y) / 2, (after.x - before.x) / 2, (after.y - before.y) / 2);
    } else if (now.current.s > 1) {
      fit({ ...now.current, x: now.current.x + after.x - before.x, y: now.current.y + after.y - before.y });
    }
  }

  function up(event: React.PointerEvent) {
    if (!points.current.delete(event.pointerId) || points.current.size > 0) return;
    const { moved, startX, pinched } = gesture.current;
    if (pinched || event.type === "pointercancel") return;
    if (moved < 8) {
      if (now.current.s > 1) fit(FLAT);
      else zoomAt(2.5, event.clientX, event.clientY);
    } else if (now.current.s === 1 && Math.abs(event.clientX - startX) > 48) {
      onStep(event.clientX < startX ? 1 : -1);
    }
  }

  return (
    <>
      <div
        ref={stage}
        className={view.s > 1 ? "zoom-stage zoomed" : "zoom-stage"}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <img ref={image} src={slide.src} alt={slide.alt} draggable={false} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }} />
        <BrandMark src={slide.src} />
      </div>
      <div className="zoom-tools">
        <button type="button" aria-label="Zoom out" disabled={view.s <= 1} onClick={() => zoomAt(now.current.s / 1.6)}>−</button>
        <button type="button" aria-label="Reset zoom" onClick={() => fit(FLAT)}>{view.s.toFixed(1)}×</button>
        <button type="button" aria-label="Zoom in" disabled={view.s >= MAX} onClick={() => zoomAt(now.current.s * 1.6)}>+</button>
        <span>Click or scroll to zoom, drag to move</span>
      </div>
    </>
  );
}

export function PhotoPeek({
  src,
  alt,
  width,
  height,
  fill,
  slides,
  index,
  video,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  slides?: PeekSlide[];
  index?: number;
  video?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list: PeekSlide[] = slides && slides.length > 0 ? slides : [{ src, alt, video }];
  const count = list.length;
  const spot = Math.min(at, count - 1);
  const shown = list[spot];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight") setAt((value) => (value + 1) % count);
      if (event.key === "ArrowLeft") setAt((value) => (value - 1 + count) % count);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, count]);

  const step = (dir: number) => setAt((value) => (value + dir + count) % count);

  const lightbox =
    open
      ? createPortal(
          <div className="photo-lightbox zoom-box" role="dialog" aria-modal="true" aria-label={shown.alt} onClick={(event) => event.stopPropagation()}>
            <div className="zoom-head">
              <p>
                {shown.alt}
                {shown.video ? " · Video" : ""}
                {count > 1 ? <span className="photo-lightbox-count"> · {spot + 1} / {count}</span> : null}
              </p>
              <button type="button" className="photo-lightbox-close" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <div className="zoom-body">
              {count > 1 ? (
                <button type="button" className="photo-lightbox-step prev" aria-label="Previous photo" onClick={() => step(-1)}>
                  ‹
                </button>
              ) : null}
              <div className="zoom-main">
                {shown.video ? (
                  <video key={`${spot}-${shown.video}`} src={shown.video} poster={shown.src || undefined} controls autoPlay playsInline />
                ) : (
                  <ZoomStage key={`${spot}-${shown.src}`} slide={shown} onStep={(dir) => count > 1 && step(dir)} />
                )}
              </div>
              {count > 1 ? (
                <button type="button" className="photo-lightbox-step next" aria-label="Next photo" onClick={() => step(1)}>
                  ›
                </button>
              ) : null}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        className={`${fill ? "photo-peek fill" : "photo-peek"}${video ? " has-video" : ""}`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setAt(index ?? Math.max(0, list.findIndex((slide) => (video ? slide.video === video : slide.src === src))));
          setOpen(true);
        }}
        aria-label={`Open ${alt}${video ? " video" : ""}`}
      >
        {!src && video ? (
          <video src={`${video}#t=0.5`} muted preload="metadata" playsInline />
        ) : fill || !width || !height ? (
          <img src={src} alt={alt} />
        ) : (
          <Image src={src} alt={alt} width={width} height={height} unoptimized />
        )}
        {video ? <span className="play-mark" aria-hidden>▶</span> : <BrandMark src={src} />}
      </button>
      {lightbox}
    </>
  );
}

/** Previews of picked files, each removable. */
export function PickedMedia({
  photos,
  videos,
  onPhotos,
  onVideos,
}: {
  photos: string[];
  videos: string[];
  onPhotos: (next: string[]) => void;
  onVideos: (next: string[]) => void;
}) {
  if (photos.length + videos.length === 0) return null;
  const slides: PeekSlide[] = [
    ...photos.map((src) => ({ src, alt: "Upload photo" })),
    ...videos.map((video) => ({ src: "", alt: "Upload", video })),
  ];
  return (
    <div className="photo-row">
      {slides.map((slide, index) => (
        <div className="picked" key={`${slide.src.slice(-24)}-${slide.video ?? ""}-${index}`}>
          <PhotoPeek src={slide.src} video={slide.video} alt={slide.alt} width={72} height={96} slides={slides} index={index} />
          <button
            type="button"
            onClick={() =>
              slide.video ? onVideos(videos.filter((item) => item !== slide.video)) : onPhotos(photos.filter((_, at) => at !== index))
            }
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
