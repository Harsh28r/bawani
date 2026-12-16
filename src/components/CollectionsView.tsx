"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Fabric, PRESETS } from "@/components/Fabric";
import { PhotoDrop } from "@/components/PhotoDrop";
import { PresetRow } from "@/components/PresetRow";
import { readPhotoFiles } from "@/lib/image";
import { publishCatalogPhotos, publishCategory } from "@/lib/publish-photo";
import { can } from "@/lib/format";
import { houseKeyHeaders } from "@/lib/house-key";
import { useHouse } from "@/lib/store";
import type { Kind } from "@/lib/types";

function HomeSections({ collections }: { collections: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<{ id: string; title: string; collectionId: string; trending?: boolean }[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    void fetch("/api/sections", { headers: houseKeyHeaders() })
      .then((response) => response.json())
      .then((body: { sections?: { id: string; title: string; collectionId: string; trending?: boolean }[] }) => {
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
      const response = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
        body: JSON.stringify({ sections: rows }),
      });
      const body = (await response.json()) as {
        sections?: { id: string; title: string; collectionId: string; trending?: boolean }[];
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Could not save the sections.");
      setRows(body.sections ?? rows);
      setNote("Saved. The sales phone shows these sections.");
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
        <h2>App home sections</h2>
        <p>Bands on the sales phone. Add, rename, or remove a band, and point it at a category. The cloth in that category fills the band.</p>
      </div>
      {rows.map((row, index) => (
        <div className="form-grid" key={row.id}>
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
          <label className="field">
            <span>App tabs</span>
            <label style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 8 }}>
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
          </label>
          <button
            type="button"
            className="btn quiet small"
            disabled={rows.length <= 1}
            onClick={() => setRows((current) => current?.filter((_, at) => at !== index) ?? current)}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn"
        disabled={rows.length >= 8 || collections.length === 0}
        onClick={() =>
          setRows((current) => [
            ...(current ?? []),
            { id: `s${Date.now().toString(36)}`, title: "", collectionId: collections[0]?.id ?? "" },
          ])
        }
      >
        Add section
      </button>
      {note ? <p className="lede">{note}</p> : null}
      <button className="btn primary" type="submit" disabled={saving}>
        {saving ? "Saving" : "Save sections"}
      </button>
    </form>
  );
}

export function CollectionsView() {
  const { collections, products, addCollection, addProduct, session } = useHouse();
  const canUpload = can(session, "upload");
  const canSections = can(session, "sections");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("saree");
  const [note, setNote] = useState("");
  const [story, setStory] = useState("");
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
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
      const next = await readPhotoFiles(files);
      setPhotos((current) => [...current, ...next]);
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
    if (photos.length === 0) {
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
      });
      if (message) {
        setPhotoError(message);
        return;
      }
      setPhotos([]);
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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cloth = PRESETS.find((item) => item.id === preset) ?? PRESETS[0];
    if (!name.trim()) {
      setError("Name the category.");
      return;
    }
    try {
      const category = await publishCategory({
        name,
        kind,
        note,
        story,
        pattern: cloth.pattern,
        ground: cloth.ground,
        ink: cloth.ink,
        accent: cloth.accent,
        by: "",
      });
      const message = addCollection({
        id: category.id,
        name,
        kind,
        note,
        story,
        pattern: cloth.pattern,
        ground: cloth.ground,
        ink: cloth.ink,
        accent: cloth.accent,
        by: "",
      });
      if (message) {
        setError(message);
        return;
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this category.");
      return;
    }
    setName("");
    setNote("");
    setStory("");
    setOpen(false);
    setError(null);
  }

  return (
    <div>
      <header className="page-head split-head">
        <div>
          <p className="eyebrow">House catalog</p>
          <h1>Collections</h1>
          <p className="lede">
            A new category shows on the sales phone. Photos you drop here show inside that category.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={() => setOpen((value) => !value)}>
          {open ? "Close" : "New category"}
        </button>
      </header>
      {canSections ? <HomeSections collections={collections} /> : null}
      {open ? (
        <form className="panel" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="New Arrival" />
            </label>
            <label className="field">
              <span>Kind</span>
              <select value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
                <option value="saree">Sarees</option>
                <option value="dress">Dresses</option>
              </select>
            </label>
            <label className="field">
              <span>Short note</span>
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Wedding counter" />
            </label>
          </div>
          <label className="field">
            <span>How sales should show it</span>
            <textarea
              rows={3}
              value={story}
              onChange={(event) => setStory(event.target.value)}
              placeholder="Open this tray first when the shop is buying for a wedding."
            />
          </label>
          <PresetRow value={preset} choices={PRESETS} onChange={setPreset} />
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit">
            Save category
          </button>
        </form>
      ) : null}
      {canUpload ? (
        <form className="panel" onSubmit={uploadPiece}>
          <div className="panel-head">
            <h2>Upload photos from this computer</h2>
            <p>Drag them off the desktop onto the box, or click the box and pick JPG or PNG files. Several photos belong to one piece.</p>
          </div>
          <PhotoDrop count={photos.length} onFiles={(files) => void onPhotos(files)} />
          {photos.length > 0 ? (
            <div className="photo-row">
              {photos.map((src, index) => (
                <img key={`${src.slice(0, 24)}-${index}`} src={src} alt="" />
              ))}
            </div>
          ) : null}
          <div className="form-grid">
            <label className="field">
              <span>Collection</span>
              <select value={collectionId || collections[0]?.id || ""} onChange={(event) => setCollectionId(event.target.value)}>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.kind === "saree" ? "Sarees" : "Dresses"} · {collection.name}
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
            <label className="field">
              <span>In the house</span>
              <input value={stock} onChange={(event) => setStock(event.target.value)} inputMode="numeric" />
            </label>
          </div>
          {photoError ? <p className="notice">{photoError}</p> : null}
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Saving the photo" : "Upload from this computer"}
          </button>
        </form>
      ) : null}
      {(["saree", "dress"] as const).map((group) => {
        const rows = collections.filter((collection) => collection.kind === group);
        if (rows.length === 0) return null;
        return (
          <section key={group} className="catalog-group">
            <h2>{group === "saree" ? "Sarees" : "Dresses"}</h2>
            <div className="catalog">
              {rows.map((collection) => {
                const mine = products.filter((product) => product.collectionId === collection.id);
                const cover = mine.find((product) => product.photo);
                return (
                  <Link key={collection.id} href={`/collections/${collection.id}`} className="catalog-card">
                    <div className="catalog-shot">
                      {cover?.photo ? (
                        <img className="catalog-cover" src={cover.photo} alt="" />
                      ) : (
                        <Fabric
                          pattern={collection.pattern}
                          ground={collection.ground}
                          ink={collection.ink}
                          accent={collection.accent}
                          className="shot-fill"
                        />
                      )}
                    </div>
                    <div className="catalog-copy">
                      <span>{mine.length} pieces</span>
                      <strong>{collection.name}</strong>
                      <em>{collection.note}</em>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
