"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Fabric, PRESETS } from "@/components/Fabric";
import { PresetRow } from "@/components/PresetRow";
import { publishCategory } from "@/lib/publish-photo";
import { can } from "@/lib/format";
import { useHouse } from "@/lib/store";

export function CollectionsView() {
  const { collections, products, addCollection, session } = useHouse();
  const canUpload = can(session, "upload");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const kind = "saree" as const;
  const [note, setNote] = useState("");
  const [story, setStory] = useState("");
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [error, setError] = useState<string | null>(null);
  const [album, setAlbum] = useState("all");

  const sareeCollections = collections.filter((collection) => collection.kind === "saree");
  const albumOrder = [
    ...sareeCollections.filter((collection) => products.some((product) => product.collectionId === collection.id)),
    ...sareeCollections.filter((collection) => !products.some((product) => product.collectionId === collection.id)),
  ];
  const gallery = useMemo(() => {
    const rows = products.filter((product) => {
      const collection = sareeCollections.find((item) => item.id === product.collectionId);
      if (!collection) return false;
      return album === "all" || product.collectionId === album;
    });
    return rows.map((product) => ({
      product,
      collection: sareeCollections.find((item) => item.id === product.collectionId),
    }));
  }, [album, products, sareeCollections]);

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
          <p className="lede">Every saree in the house, grouped by category. Tap a photo to open that collection.</p>
        </div>
        {canUpload ? (
          <button type="button" className="btn primary" onClick={() => setOpen((value) => !value)}>
            {open ? "Close" : "New category"}
          </button>
        ) : null}
      </header>
      {canUpload && open ? (
        <form className="panel" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="New Arrival" />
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
      <div className="gallery-albums">
        <button type="button" className={album === "all" ? "chip on" : "chip"} onClick={() => setAlbum("all")}>
          All · {products.filter((product) => sareeCollections.some((item) => item.id === product.collectionId)).length}
        </button>
        {albumOrder.map((collection) => {
          const count = products.filter((product) => product.collectionId === collection.id).length;
          return (
            <button
              key={collection.id}
              type="button"
              className={`${album === collection.id ? "chip on" : "chip"}${count === 0 ? " chip-empty" : ""}`}
              onClick={() => setAlbum(collection.id)}
            >
              {collection.name} · {count}
            </button>
          );
        })}
      </div>
      {album !== "all" ? (
        <p className="gallery-open">
          <Link href={`/collections/${album}`}>Open {sareeCollections.find((item) => item.id === album)?.name} to upload</Link>
        </p>
      ) : null}
      {gallery.length === 0 ? (
        <p className="empty gallery-empty">
          {album === "all"
            ? "No saree in the house yet. Open a collection and upload cloth."
            : "No saree in this category yet. Open it to upload cloth."}
        </p>
      ) : null}
      <div className="house-gallery">
        {gallery.map(({ product, collection }) => (
          <Link key={product.id} href={`/collections/${product.collectionId}`} className="gallery-tile">
            {product.photo ? (
              <img src={product.photo} alt="" />
            ) : (
              <Fabric
                pattern={product.pattern}
                ground={product.ground}
                ink={product.ink}
                accent={product.accent}
                className="shot-fill"
              />
            )}
            <span className="gallery-caption">
              <strong>{collection?.name ?? "Catalogue"}</strong>
              <em>{product.name}</em>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
