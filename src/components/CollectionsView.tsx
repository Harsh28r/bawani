"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Fabric, PRESETS } from "@/components/Fabric";
import { mediaSlides, PhotoPeek } from "@/components/PhotoPeek";
import { PresetRow } from "@/components/PresetRow";
import { useClothLooks } from "@/lib/cloth-looks";
import { publishCategory } from "@/lib/publish-photo";
import { can, inr } from "@/lib/format";
import { AUTO_CATALOGS, autoCatalog, catalogOrder, highlightOf, inCatalog, PREMIUM_ID } from "@/lib/catalog-rules";
import { useHouse } from "@/lib/store";

export function CollectionsView() {
  const { collections, products, addCollection, session } = useHouse();
  const canUpload = can(session, "upload");
  const { choices, addLook } = useClothLooks();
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
      return album === "all" || inCatalog(product, album);
    }).sort(catalogOrder(album));
    return rows.map((product) => ({
      product,
      collection: sareeCollections.find((item) => item.id === product.collectionId),
    }));
  }, [album, products, sareeCollections]);

  const tiles = gallery.flatMap(({ product, collection }) => {
    const own = mediaSlides([product], (item) => `${item.name} · ${inr(item.price)}`);
    return (own.length ? own : [null]).map((slide, part) => ({ product, collection, slide, part, total: own.length }));
  });
  const slides = tiles.flatMap((tile) => (tile.slide ? [tile.slide] : []));
  const auto = autoCatalog(album);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cloth = choices.find((item) => item.id === preset) ?? PRESETS[0];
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
      <header className="page-head split-head collections-head">
        <div>
          <p className="eyebrow">House catalog</p>
          <h1>Collections</h1>
          <p className="lede">Every saree in the house, grouped by category. Tap a photo to see it big. Tap the name to open that collection.</p>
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
          <p className="preset-label">Cloth look · Zari and uploaded photos</p>
          <PresetRow value={preset} choices={choices} onChange={setPreset} onLookAdded={addLook} />
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit">
            Save category
          </button>
        </form>
      ) : null}
      <div className="gallery-albums">
        <button type="button" className={album === "all" ? "chip on" : "chip"} onClick={() => setAlbum("all")}>
          All <b className="chip-count">{products.filter((product) => sareeCollections.some((item) => item.id === product.collectionId)).length}</b>
        </button>
        {AUTO_CATALOGS.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.short}
            className={`chip${album === item.id ? " on" : ""} ${item.id === PREMIUM_ID ? "chip-premium" : "chip-auto"}`}
            onClick={() => setAlbum(item.id)}
          >
            {item.id === PREMIUM_ID ? "★ " : ""}{item.name} <b className="chip-count">{products.filter((product) => inCatalog(product, item.id)).length}</b>
          </button>
        ))}
        {albumOrder.map((collection) => {
          const count = products.filter((product) => product.collectionId === collection.id).length;
          return (
            <button
              key={collection.id}
              type="button"
              className={`${album === collection.id ? "chip on" : "chip"}${count === 0 ? " chip-empty" : ""}`}
              onClick={() => setAlbum(collection.id)}
            >
              {collection.name} <b className="chip-count">{count}</b>
            </button>
          );
        })}
      </div>
      {auto ? (
        <p className="gallery-open">{auto.note}</p>
      ) : album !== "all" ? (
        <p className="gallery-open">
          <Link href={`/collections/${album}`} className="btn primary">
            Upload saree to {sareeCollections.find((item) => item.id === album)?.name}
          </Link>
        </p>
      ) : null}
      {gallery.length === 0 ? (
        <p className="empty gallery-empty">
          {album === "all"
            ? "No saree in the house yet. Open a collection and upload cloth."
            : auto
              ? `Nothing in ${auto.name} yet.`
              : "No saree in this category yet. Open it to upload cloth."}
        </p>
      ) : null}
      <div className="house-gallery">
        {tiles.map(({ product, collection, slide, part, total }) => (
          <div key={slide?.key ?? product.id} className="gallery-tile">
            <div className="gallery-shot">
              {slide ? (
                <PhotoPeek src={slide.src} video={slide.video} alt={product.name} fill slides={slides} index={slides.indexOf(slide)} />
              ) : (
                <Fabric
                  pattern={product.pattern}
                  ground={product.ground}
                  ink={product.ink}
                  accent={product.accent}
                  className="shot-fill"
                />
              )}
            </div>
            <Link href={`/collections/${product.collectionId}`} className="gallery-caption">
              <strong>{collection?.name ?? "Catalogue"}</strong>
              <em>{product.name} · {inr(product.price)}</em>
              {highlightOf(product) || total > 1 || product.sold ? (
                <small>
                  {[highlightOf(product), product.sold ? `${product.sold} sold` : "", slide?.video ? "Video" : total > 1 ? `${part + 1}/${total}` : ""].filter(Boolean).join(" · ")}
                </small>
              ) : null}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
