"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Fabric, PRESETS } from "@/components/Fabric";
import { PhotoDrop } from "@/components/PhotoDrop";
import { PresetRow } from "@/components/PresetRow";
import { inr } from "@/lib/format";
import { readPhotoFiles } from "@/lib/image";
import { deleteCatalogPiece, deleteCategoryRequest, publishCatalogPhotos, publishCategory } from "@/lib/publish-photo";
import { useHouse } from "@/lib/store";
import type { Product } from "@/lib/types";

export function CollectionDesk({ id }: { id: string }) {
  const { collections, products, addProduct, setProductPhotos, updateCollection, deleteCollection, updateProduct, deleteProduct, session } = useHouse();
  const router = useRouter();
  const collection = collections.find((item) => item.id === id);
  const pieces = products.filter((product) => product.collectionId === id);
  const [name, setName] = useState("");
  const [fabric, setFabric] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("6");
  const [preset, setPreset] = useState("same");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editCollection, setEditCollection] = useState(false);
  const [cName, setCName] = useState("");
  const [cNote, setCNote] = useState("");
  const [cStory, setCStory] = useState("");
  const [editPiece, setEditPiece] = useState<Product | null>(null);
  const [draft, setDraft] = useState({ name: "", fabric: "", price: "", mrp: "", stock: "" });
  const canUpload = session?.role === "super" || session?.role === "admin";

  const choices = useMemo(() => {
    if (!collection) return PRESETS;
    return [
      {
        id: "same",
        label: "Same cloth",
        pattern: collection.pattern,
        ground: collection.ground,
        ink: collection.ink,
        accent: collection.accent,
      },
      ...PRESETS,
    ];
  }, [collection]);

  const housePhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const product of products) {
      const srcs = product.photos?.length ? product.photos : product.photo ? [product.photo] : [];
      for (const src of srcs) {
        if (!src || src.startsWith("data:") || seen.has(src)) continue;
        seen.add(src);
        list.push(src);
        if (list.length >= 48) return list;
      }
    }
    return list;
  }, [products]);

  if (!collection) {
    return (
      <div className="page-head">
        <h1>This collection is not in the house.</h1>
      </div>
    );
  }

  async function onPhotos(files: FileList | undefined) {
    if (!files?.length) return;
    try {
      const next = await readPhotoFiles(files);
      setPhotos((current) => [...current, ...next]);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this photo.");
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (photos.length === 0) {
      setError("Add at least one photo. A saree can have several.");
      return;
    }
    const cloth = choices.find((item) => item.id === preset) ?? choices[0];
    const priceNumber = Number(price);
    if (!name.trim()) {
      setError("Name the piece.");
      return;
    }
    if (priceNumber <= 0) {
      setError("Set a wholesale price.");
      return;
    }
    setSaving(true);
    try {
      await publishCategory({
        id: collection!.id,
        name: collection!.name,
        kind: collection!.kind,
        note: collection!.note,
        story: collection!.story,
        pattern: collection!.pattern,
        ground: collection!.ground,
        ink: collection!.ink,
        accent: collection!.accent,
        by: collection!.by,
      });
      const saved = await publishCatalogPhotos({
        collectionId: collection!.id,
        collectionName: collection!.name,
        kind: collection!.kind,
        name,
        fabric: fabric || cloth.label,
        price: priceNumber,
        mrp: Number(mrp || price),
        stock: Number(stock || 0),
        photos,
      });
      const message = addProduct({
        id: saved.id,
        collectionId: collection!.id,
        name,
        fabric: fabric || cloth.label,
        sku,
        price: priceNumber,
        mrp: Number(mrp || price),
        stock: Number(stock || 0),
        pattern: cloth.pattern,
        ground: cloth.ground,
        ink: cloth.ink,
        accent: cloth.accent,
        photo: saved.photos[0],
        photos: saved.photos,
      });
      if (message) {
        setError(message);
        return;
      }
      setName("");
      setFabric("");
      setSku("");
      setPrice("");
      setMrp("");
      setStock("6");
      setPhotos([]);
      setError(null);
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the photo.");
    } finally {
      setSaving(false);
    }
  }

  function toggleReuse(src: string) {
    setPhotos((current) => (current.includes(src) ? current.filter((item) => item !== src) : [...current, src]));
    setError(null);
  }

  function reusePhotos(product: (typeof pieces)[number]) {
    const next = product.photos?.length ? product.photos : product.photo ? [product.photo] : [];
    if (!next.length) return;
    setPhotos([...next]);
    setError(null);
    setOpen(true);
  }

  function openCollectionEdit() {
    setCName(collection!.name);
    setCNote(collection!.note);
    setCStory(collection!.story);
    setEditCollection(true);
    setOpen(false);
    setEditPiece(null);
    setError(null);
  }

  async function saveCollectionEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!cName.trim()) {
      setError("Name the category.");
      return;
    }
    setSaving(true);
    try {
      await publishCategory({
        id: collection!.id,
        name: cName,
        kind: collection!.kind,
        note: cNote,
        story: cStory,
        pattern: collection!.pattern,
        ground: collection!.ground,
        ink: collection!.ink,
        accent: collection!.accent,
        by: collection!.by,
      });
      updateCollection({ ...collection!, name: cName.trim(), note: cNote, story: cStory });
      setEditCollection(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this category.");
    } finally {
      setSaving(false);
    }
  }

  async function removeCollection() {
    const count = pieces.length;
    if (!window.confirm(`Delete "${collection!.name}" and its ${count} piece${count === 1 ? "" : "s"}? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await deleteCategoryRequest(collection!.id);
      deleteCollection(collection!.id);
      router.push("/collections");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this category.");
      setSaving(false);
    }
  }

  function openPieceEdit(product: Product) {
    setDraft({
      name: product.name,
      fabric: product.fabric,
      price: String(product.price),
      mrp: String(product.mrp),
      stock: String(product.stock),
    });
    setEditPiece(product);
    setOpen(false);
    setEditCollection(false);
    setError(null);
  }

  async function savePieceEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editPiece) return;
    const priceNumber = Number(draft.price);
    if (!draft.name.trim()) {
      setError("Name the piece.");
      return;
    }
    if (priceNumber <= 0) {
      setError("Set a wholesale price.");
      return;
    }
    const photos = editPiece.photos?.length ? editPiece.photos : editPiece.photo ? [editPiece.photo] : [];
    if (photos.length === 0) {
      setError("This piece has no photo to keep.");
      return;
    }
    setSaving(true);
    try {
      const saved = await publishCatalogPhotos({
        id: editPiece.id,
        collectionId: collection!.id,
        collectionName: collection!.name,
        kind: collection!.kind,
        name: draft.name,
        fabric: draft.fabric.trim() || editPiece.fabric,
        price: priceNumber,
        mrp: Number(draft.mrp || priceNumber),
        stock: Number(draft.stock || 0),
        photos,
      });
      updateProduct({
        ...editPiece,
        name: draft.name.trim(),
        fabric: draft.fabric.trim() || editPiece.fabric,
        price: priceNumber,
        mrp: Number(draft.mrp || priceNumber),
        stock: Number(draft.stock || 0),
        photo: saved.photos[0] ?? editPiece.photo,
        photos: saved.photos.length ? saved.photos : editPiece.photos,
      });
      setEditPiece(null);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this piece.");
    } finally {
      setSaving(false);
    }
  }

  async function removePiece(product: Product) {
    if (!window.confirm(`Delete "${product.name}" from ${collection!.name}? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await deleteCatalogPiece(product.id);
      deleteProduct(product.id);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this piece.");
    } finally {
      setSaving(false);
    }
  }

  async function addMore(productId: string, files: FileList | undefined) {
    if (!files?.length) return;
    const product = pieces.find((item) => item.id === productId);
    if (!product) return;
    setSaving(true);
    try {
      await publishCategory({
        id: collection!.id,
        name: collection!.name,
        kind: collection!.kind,
        note: collection!.note,
        story: collection!.story,
        pattern: collection!.pattern,
        ground: collection!.ground,
        ink: collection!.ink,
        accent: collection!.accent,
        by: collection!.by,
      });
      const next = await readPhotoFiles(files);
      const saved = await publishCatalogPhotos({
        id: product.id,
        collectionId: collection!.id,
        collectionName: collection!.name,
        kind: collection!.kind,
        name: product.name,
        fabric: product.fabric,
        price: product.price,
        mrp: product.mrp,
        stock: product.stock,
        photos: next,
        append: true,
      });
      setProductPhotos(product.id, saved.photos);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add the photos.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <header className="page-head split-head">
        <div>
          <p className="eyebrow">
            Sarees · uploaded by {collection.by}
          </p>
          <h1>{collection.name}</h1>
          <p className="lede">{collection.story}</p>
        </div>
        {canUpload ? (
          <div className="desk-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setOpen((value) => !value);
                setEditCollection(false);
                setEditPiece(null);
              }}
            >
              {open ? "Close" : "Upload from this computer"}
            </button>
            <button
              type="button"
              className="btn quiet"
              onClick={() => {
                if (editCollection) setEditCollection(false);
                else openCollectionEdit();
              }}
            >
              {editCollection ? "Close" : "Edit category"}
            </button>
            <button type="button" className="btn quiet" onClick={() => void removeCollection()} disabled={saving}>
              Delete category
            </button>
          </div>
        ) : null}
      </header>
      {canUpload && editCollection ? (
        <form className="panel" onSubmit={saveCollectionEdit}>
          <div className="panel-head">
            <h2>Edit category</h2>
            <p>Rename the collection or change how sales should show it. Pieces inside stay put.</p>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={cName} onChange={(event) => setCName(event.target.value)} placeholder="New Arrival" />
            </label>
            <label className="field">
              <span>Short note</span>
              <input value={cNote} onChange={(event) => setCNote(event.target.value)} placeholder="Wedding counter" />
            </label>
          </div>
          <label className="field">
            <span>How sales should show it</span>
            <textarea rows={3} value={cStory} onChange={(event) => setCStory(event.target.value)} />
          </label>
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Saving" : "Save category"}
          </button>
        </form>
      ) : null}
      {canUpload && editPiece ? (
        <form className="panel" onSubmit={savePieceEdit}>
          <div className="panel-head">
            <h2>Edit piece</h2>
            <p>{editPiece.name} — photos stay the same.</p>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className="field">
              <span>Fabric</span>
              <input value={draft.fabric} onChange={(event) => setDraft({ ...draft, fabric: event.target.value })} />
            </label>
            <label className="field">
              <span>Wholesale price</span>
              <input value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} inputMode="numeric" />
            </label>
            <label className="field">
              <span>MRP</span>
              <input value={draft.mrp} onChange={(event) => setDraft({ ...draft, mrp: event.target.value })} inputMode="numeric" />
            </label>
            <label className="field">
              <span>In the house</span>
              <input value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: event.target.value })} inputMode="numeric" />
            </label>
          </div>
          {error ? <p className="notice">{error}</p> : null}
          <div className="desk-actions">
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Saving" : "Save piece"}
            </button>
            <button type="button" className="btn quiet" onClick={() => setEditPiece(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      {canUpload && open ? (
        <form className="panel" onSubmit={submit}>
          <div className="panel-head">
            <h2>Upload from this computer</h2>
            <p>Drop photos from the desktop, or click and pick them. One piece can have several. Sales swipe through all of them.</p>
          </div>
          <PhotoDrop count={photos.length} onFiles={(files) => void onPhotos(files)} />
          {photos.length > 0 ? (
            <div className="photo-row">
              {photos.map((src, index) => (
                <img key={`${src.slice(0, 24)}-${index}`} src={src} alt="" />
              ))}
            </div>
          ) : null}
          {housePhotos.length > 0 ? (
            <div className="reuse-block">
              <p className="reuse-label">Or pick a photo already in the house — the same photo can sit on many pieces.</p>
              <div className="photo-row">
                {housePhotos.map((src) => (
                  <button
                    key={src}
                    type="button"
                    className={`reuse-pick${photos.includes(src) ? " on" : ""}`}
                    onClick={() => toggleReuse(src)}
                    title="Use this photo"
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Gulabi kadwa" />
            </label>
            <label className="field">
              <span>Fabric</span>
              <input value={fabric} onChange={(event) => setFabric(event.target.value)} placeholder="Katan silk" />
            </label>
            <label className="field">
              <span>SKU</span>
              <input value={sku} onChange={(event) => setSku(event.target.value)} placeholder="BAN-04" />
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
          <PresetRow value={preset} choices={choices} onChange={setPreset} />
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Saving the photo" : `Upload to ${collection.name}`}
          </button>
        </form>
      ) : null}
      {error && !open ? <p className="notice">{error}</p> : null}
      <div className="product-grid">
        {pieces.map((product) => (
          <article key={product.id} className="catalog-piece">
            <div className="shot">
              {(product.photos?.[0] ?? product.photo) ? (
                <img src={product.photos?.[0] ?? product.photo} alt="" />
              ) : (
                <Fabric
                  pattern={product.pattern}
                  ground={product.ground}
                  ink={product.ink}
                  accent={product.accent}
                  className="shot-fill"
                />
              )}
              {(product.photos?.length ?? 0) > 1 ? <span className="photo-count">{product.photos?.length}</span> : null}
            </div>
            {(product.photos?.length ?? 0) > 1 ? (
              <div className="photo-row">
                {product.photos?.map((src) => (
                  <img key={src} src={src} alt="" />
                ))}
              </div>
            ) : null}
            <div className="piece-copy">
              {collection?.kind === "saree" ? <p className="piece-brand">Bawani</p> : null}
              <h3>{product.name}</h3>
              <p>
                {product.fabric} · {product.sku}
              </p>
              <div className="price-row">
                <strong>{inr(product.price)}</strong>
                {product.mrp > product.price ? <s>{inr(product.mrp)}</s> : null}
              </div>
              <small>{product.stock} in the house</small>
              {canUpload ? (
                <label className="text-btn photo-replace">
                  Add photos from this computer
                  <input
                    type="file"
                    accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp"
                    multiple
                    onChange={(event) => {
                      void addMore(product.id, event.target.files ?? undefined);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
              ) : null}
              {canUpload ? (
                <button type="button" className="text-btn" onClick={() => reusePhotos(product)}>
                  Same photos, new piece
                </button>
              ) : null}
              {canUpload ? (
                <button type="button" className="text-btn" onClick={() => openPieceEdit(product)}>
                  Edit
                </button>
              ) : null}
              {canUpload ? (
                <button type="button" className="text-btn danger" onClick={() => void removePiece(product)} disabled={saving}>
                  Delete
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
