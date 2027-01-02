"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { PhotoDrop } from "@/components/PhotoDrop";
import { PhotoPeek, PickedMedia } from "@/components/PhotoPeek";
import { pickMedia, pickPhotos, uploadMedia } from "@/lib/media-upload";
import { publishCatalogPhotos, publishCategory } from "@/lib/publish-photo";
import { can } from "@/lib/format";
import { DiscountRow } from "@/components/DiscountRow";
import { houseKeyHeaders } from "@/lib/house-key";
import { sectionColors, sectionFonts, type SectionFont } from "@/lib/section-style";
import { useHouse } from "@/lib/store";

const fontLabel: Record<SectionFont, string> = {
  serif: "Serif",
  italic: "Italic",
  sans: "Plain",
  display: "Tall",
};

function previewStyle(font: SectionFont, color: string): CSSProperties {
  return {
    color,
    fontFamily: font === "sans" ? "var(--font-body), sans-serif" : "var(--font-display), Palatino, serif",
    fontStyle: font === "italic" ? "italic" : "normal",
    fontWeight: font === "sans" || font === "display" ? 800 : 500,
    letterSpacing: font === "display" ? "0.16em" : "0.02em",
    textTransform: font === "display" ? "uppercase" : "none",
  };
}

type SectionRow = { id: string; title: string; collectionId: string; trending?: boolean; font?: SectionFont; color?: string; photo?: string };

function HomeSections({ collections }: { collections: { id: string; name: string; kind: string }[] }) {
  const [rows, setRows] = useState<SectionRow[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    void fetch("/api/sections", { headers: houseKeyHeaders() })
      .then((response) => response.json())
      .then((body: { sections?: SectionRow[] }) => {
        if (live && Array.isArray(body.sections)) setRows(body.sections);
      })
      .catch(() => {
        if (live) setNote("The home sections could not be loaded.");
      });
    return () => {
      live = false;
    };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!rows) return;
    setSaving(true);
    setNote(null);
    try {
      const sections = await Promise.all(rows.map(async (row) => (row.photo ? { ...row, photo: (await uploadMedia([row.photo]))[0] } : row)));
      const response = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
        body: JSON.stringify({ sections }),
      });
      const body = (await response.json()) as {
        sections?: SectionRow[];
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Could not save the sections.");
      setRows(body.sections ?? rows);
      setNote("Saved. The phones show these home banners.");
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Could not save the sections.");
    } finally {
      setSaving(false);
    }
  }

  if (!rows) return null;
  return (
    <form className="panel" onSubmit={(event) => void save(event)}>
      <div className="panel-head">
        <h2>App home banners</h2>
        <p>Each home section is a banner on the sales and customer phones. Name it, pick the cloth category, and drop a banner photo. If you skip the photo, the first cloth in that category fills the banner.</p>
      </div>
      {rows.map((row, index) => {
        const font = row.font && sectionFonts.includes(row.font) ? row.font : "serif";
        const color = row.color && sectionColors.includes(row.color as (typeof sectionColors)[number]) ? row.color : "#7a1f3f";
        return (
          <article className="section-card" key={row.id}>
            <div className="section-card-top">
              <p className="section-preview" style={previewStyle(font, color)}>
                {row.title.trim() || "Section name"}
              </p>
              <button
                type="button"
                className="btn quiet small"
                disabled={rows.length <= 1}
                onClick={() => setRows((current) => current?.filter((_, at) => at !== index) ?? current)}
              >
                Remove
              </button>
            </div>
            <PhotoDrop
              count={row.photo ? 1 : 0}
              onFiles={(files) => {
                void pickPhotos(files)
                  .then((photos) => {
                    const photo = photos[0];
                    if (!photo) return;
                    setRows((current) => current?.map((item, at) => (at === index ? { ...item, photo } : item)) ?? current);
                    setNote(null);
                  })
                  .catch((reason) => {
                    setNote(reason instanceof Error ? reason.message : "Could not read this banner photo.");
                  });
              }}
            />
            {row.photo ? (
              <div className="banner-preview">
                <PhotoPeek src={row.photo} alt={row.title || "Banner photo"} fill />
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => setRows((current) => current?.map((item, at) => (at === index ? { ...item, photo: "" } : item)) ?? current)}
                >
                  Use cloth photo
                </button>
              </div>
            ) : null}
            <div className="form-grid">
              <label className="field">
                <span>Section name</span>
                <input
                  value={row.title}
                  onChange={(event) =>
                    setRows((current) => current?.map((item, at) => (at === index ? { ...item, title: event.target.value } : item)) ?? current)
                  }
                />
              </label>
              <label className="field">
                <span>Cloth from</span>
                <select
                  value={row.collectionId}
                  onChange={(event) =>
                    setRows((current) =>
                      current?.map((item, at) => (at === index ? { ...item, collectionId: event.target.value } : item)) ?? current,
                    )
                  }
                >
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="section-style">
              <span>Font on the phone</span>
              <div className="font-picks">
                {sectionFonts.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={font === item ? "font-pick on" : "font-pick"}
                    style={previewStyle(item, font === item ? "#fff" : color)}
                    onClick={() =>
                      setRows((current) => current?.map((entry, at) => (at === index ? { ...entry, font: item } : entry)) ?? current)
                    }
                  >
                    {fontLabel[item]}
                  </button>
                ))}
              </div>
            </div>
            <div className="section-style">
              <span>Color</span>
              <div className="color-picks">
                {sectionColors.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={color === item ? "color-pick on" : "color-pick"}
                    style={{ background: item }}
                    aria-label={item}
                    onClick={() =>
                      setRows((current) => current?.map((entry, at) => (at === index ? { ...entry, color: item } : entry)) ?? current)
                    }
                  />
                ))}
              </div>
            </div>
            <label className="section-check">
              <input
                type="checkbox"
                checked={row.trending === true}
                onChange={(event) =>
                  setRows((current) =>
                    current?.map((item, at) => (at === index ? { ...item, trending: event.target.checked } : item)) ?? current,
                  )
                }
              />
              <span>Show in the app&apos;s Trending tab</span>
            </label>
          </article>
        );
      })}
      <button
        type="button"
        className="btn quiet small"
        disabled={rows.length >= 8 || collections.length === 0}
        onClick={() =>
          setRows((current) => [
            ...(current ?? []),
            { id: `s${Date.now().toString(36)}`, title: "", collectionId: collections[0]?.id ?? "", font: "serif", color: "#7a1f3f", photo: "" },
          ])
        }
      >
        Add section
      </button>
      {note ? <p className="lede">{note}</p> : null}
      <button className="btn primary" type="submit" disabled={saving}>
        {saving ? "Saving" : "Save banners"}
      </button>
    </form>
  );
}

export function SettingsView() {
  const { collections, addProduct, session } = useHouse();
  const canUpload = can(session, "upload");
  const canSections = can(session, "sections");
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [pieceName, setPieceName] = useState("");
  const [fabric, setFabric] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("6");
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function onPhotos(files: FileList) {
    try {
      const next = await pickMedia(files);
      setPhotos((current) => [...current, ...next.photos]);
      setVideos((current) => [...current, ...next.videos]);
      setPhotoError(null);
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : "Could not read this photo.");
    }
  }

  async function uploadPiece(event: React.FormEvent) {
    event.preventDefault();
    const collection = collections.find((item) => item.id === collectionId) ?? collections[0];
    const priceNumber = Number(price);
    if (!collection) {
      setPhotoError("Make a collection first, then drop the photos.");
      return;
    }
    if (photos.length === 0 && videos.length === 0) {
      setPhotoError("Drop a photo from your computer, or click the box and choose one.");
      return;
    }
    if (!pieceName.trim()) {
      setPhotoError("Name the piece.");
      return;
    }
    if (priceNumber <= 0) {
      setPhotoError("Set a wholesale price.");
      return;
    }
    setSaving(true);
    try {
      await publishCategory({
        id: collection.id,
        name: collection.name,
        kind: collection.kind,
        note: collection.note,
        story: collection.story,
        pattern: collection.pattern,
        ground: collection.ground,
        ink: collection.ink,
        accent: collection.accent,
        by: collection.by,
      });
      const saved = await publishCatalogPhotos({
        collectionId: collection.id,
        collectionName: collection.name,
        kind: collection.kind,
        name: pieceName,
        fabric: fabric || collection.note || "Silk",
        price: priceNumber,
        mrp: Number(mrp || price),
        stock: Number(stock || 0),
        photos,
        videos,
      });
      const message = addProduct({
        id: saved.id,
        collectionId: collection.id,
        name: pieceName,
        fabric: fabric || collection.note || "Silk",
        sku: "",
        price: priceNumber,
        mrp: Number(mrp || price),
        stock: Number(stock || 0),
        pattern: collection.pattern,
        ground: collection.ground,
        ink: collection.ink,
        accent: collection.accent,
        photo: saved.photos[0],
        photos: saved.photos,
        videos: saved.videos ?? [],
      });
      if (message) {
        setPhotoError(message);
        return;
      }
      setPhotos([]);
      setVideos([]);
      setPieceName("");
      setFabric("");
      setPrice("");
      setMrp("");
      setStock("6");
      setPhotoError(null);
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : "Could not save the photo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">Desk</p>
        <h1>Settings</h1>
        <p className="lede">Upload cloth from this computer, and set the home banners the phones show first.</p>
      </header>
      {canUpload ? (
        <form className="panel" onSubmit={uploadPiece}>
          <div className="panel-head">
            <h2>Upload photos and videos from this computer</h2>
            <p>Drag them off the desktop onto the box, or click the box and pick JPG, PNG or MP4 files. Several photos and videos belong to one piece. Files keep their original quality.</p>
          </div>
          <PhotoDrop videos count={photos.length + videos.length} onFiles={(files) => void onPhotos(files)} />
          <PickedMedia photos={photos} videos={videos} onPhotos={setPhotos} onVideos={setVideos} />
          <div className="form-grid">
            <label className="field">
              <span>Collection</span>
              <select value={collectionId || collections[0]?.id || ""} onChange={(event) => setCollectionId(event.target.value)}>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Name</span>
              <input value={pieceName} onChange={(event) => setPieceName(event.target.value)} placeholder="Gulabi kadwa" />
            </label>
            <label className="field">
              <span>Fabric</span>
              <input value={fabric} onChange={(event) => setFabric(event.target.value)} placeholder="Katan silk" />
            </label>
            <label className="field">
              <span>Wholesale price</span>
              <input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" placeholder="18500" />
            </label>
            <label className="field">
              <span>MRP</span>
              <input value={mrp} onChange={(event) => setMrp(event.target.value)} inputMode="numeric" placeholder="24000" />
            </label>
            <DiscountRow price={price} mrp={mrp} onPrice={setPrice} />
            <label className="field">
              <span>In the house</span>
              <input value={stock} onChange={(event) => setStock(event.target.value)} inputMode="numeric" />
            </label>
          </div>
          {photoError ? <p className="notice">{photoError}</p> : null}
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Uploading in full quality" : "Upload from this computer"}
          </button>
        </form>
      ) : null}
      {canSections ? <HomeSections collections={collections} /> : null}
    </div>
  );
}
