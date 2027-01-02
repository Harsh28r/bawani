"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Fabric, PRESETS } from "@/components/Fabric";
import { useClothLooks } from "@/lib/cloth-looks";
import { PhotoDrop } from "@/components/PhotoDrop";
import { mediaSlides, PhotoPeek, PickedMedia, slideAt } from "@/components/PhotoPeek";
import { PresetRow } from "@/components/PresetRow";
import { can, inr } from "@/lib/format";
import { MEDIA_ACCEPT, pickMedia, pickPhotos } from "@/lib/media-upload";
import { autoCatalog, highlightOf, rangeOf } from "@/lib/catalog-rules";
import { DiscountRow } from "@/components/DiscountRow";
import { houseKeyHeaders } from "@/lib/house-key";

type SplitBox = { x: number; y: number; w: number; h: number };

function cropRegion(src: string, box: SplitBox) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const sx = box.x * image.naturalWidth;
      const sy = box.y * image.naturalHeight;
      const sw = Math.max(8, box.w * image.naturalWidth);
      const sh = Math.max(8, box.h * image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(sw);
      canvas.height = Math.round(sh);
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not crop this photo."));
        return;
      }
      context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.97));
    };
    image.onerror = () => reject(new Error("Could not read this photo."));
    image.src = src;
  });
}
import { deleteCatalogPiece, deleteCategoryRequest, publishCatalogPhotos, publishCategory } from "@/lib/publish-photo";
import { useHouse } from "@/lib/store";
import type { Product } from "@/lib/types";

export function CollectionDesk({ id }: { id: string }) {
  const { collections, products, addProduct, setProductPhotos, updateCollection, deleteCollection, updateProduct, deleteProduct, session } = useHouse();
  const router = useRouter();
  const collection = collections.find((item) => item.id === id);
  const pieces = products.filter((product) => product.collectionId === id);
  const allSlides = mediaSlides(pieces);
  const [name, setName] = useState("");
  const [fabric, setFabric] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("6");
  const [preset, setPreset] = useState("same");
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editCollection, setEditCollection] = useState(false);
  const [cName, setCName] = useState("");
  const [cNote, setCNote] = useState("");
  const [cStory, setCStory] = useState("");
  const [editPiece, setEditPiece] = useState<Product | null>(null);
  const [draft, setDraft] = useState({ name: "", fabric: "", price: "", mrp: "", stock: "" });
  const [splitOpen, setSplitOpen] = useState(false);
  const [split, setSplit] = useState<{ src: string; boxes: SplitBox[] } | null>(null);
  const [splitDrafts, setSplitDrafts] = useState<{ name: string; price: string }[]>([]);
  const [splitRect, setSplitRect] = useState<SplitBox | null>(null);
  const splitStage = useRef<HTMLDivElement | null>(null);
  const splitDrag = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const canUpload = can(session, "upload");
  const canHold = can(session, "hold");
  const { looks, addLook } = useClothLooks();

  const choices = useMemo(() => {
    if (!collection) return [...looks, ...PRESETS];
    return [
      {
        id: "same",
        label: "Same cloth",
        pattern: collection.pattern,
        ground: collection.ground,
        ink: collection.ink,
        accent: collection.accent,
      },
      ...looks,
      ...PRESETS,
    ];
  }, [collection, looks]);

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
      const next = await pickMedia(files);
      setPhotos((current) => [...current, ...next.photos]);
      setVideos((current) => [...current, ...next.videos]);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this photo.");
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (photos.length === 0 && videos.length === 0) {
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
        videos,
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
        videos: saved.videos ?? [],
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
      setVideos([]);
      setError(null);
      setOpen(true);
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
    if (photos.length === 0 && videos.length === 0) {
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
        stock: Number(draft.stock || 0) + (editPiece.sold ?? 0),
        photos,
        videos: editPiece.videos ?? [],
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
        videos: saved.videos ?? [],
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

  function toggleSplit() {
    setSplitOpen((value) => !value);
    setOpen(false);
    setEditCollection(false);
    setEditPiece(null);
    setError(null);
  }

  async function onSplitFiles(files: FileList | undefined) {
    if (!files?.length) return;
    try {
      const next = await pickPhotos(files);
      setSplit({ src: next[0], boxes: [] });
      setSplitDrafts([]);
      setSplitRect(null);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this photo.");
    }
  }

  function splitPos(event: React.PointerEvent) {
    const el = splitStage.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function onSplitDown(event: React.PointerEvent) {
    const p = splitPos(event);
    splitDrag.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    setSplitRect({ x: p.x, y: p.y, w: 0, h: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onSplitMove(event: React.PointerEvent) {
    const drag = splitDrag.current;
    if (!drag) return;
    const p = splitPos(event);
    drag.x1 = p.x;
    drag.y1 = p.y;
    setSplitRect({
      x: Math.min(drag.x0, drag.x1),
      y: Math.min(drag.y0, drag.y1),
      w: Math.abs(drag.x1 - drag.x0),
      h: Math.abs(drag.y1 - drag.y0),
    });
  }

  function onSplitUp() {
    const drag = splitDrag.current;
    splitDrag.current = null;
    setSplitRect(null);
    if (!drag || !split) return;
    const box: SplitBox = {
      x: Math.min(drag.x0, drag.x1),
      y: Math.min(drag.y0, drag.y1),
      w: Math.abs(drag.x1 - drag.x0),
      h: Math.abs(drag.y1 - drag.y0),
    };
    if (box.w < 0.03 || box.h < 0.03) return;
    setSplit({ ...split, boxes: [...split.boxes, box] });
    setSplitDrafts((current) => [...current, { name: `Piece ${split.boxes.length + 1}`, price: "" }]);
  }

  function undoSplitBox() {
    setSplit((current) => (current ? { ...current, boxes: current.boxes.slice(0, -1) } : current));
    setSplitDrafts((current) => current.slice(0, -1));
  }

  async function submitSplit(event: React.FormEvent) {
    event.preventDefault();
    if (!split || split.boxes.length === 0) {
      setError("Pehle photo pe boxes draw karo — har saree ke upar ek box.");
      return;
    }
    if (splitDrafts.length !== split.boxes.length) {
      setError("Box aur name/price count match nahi ho raha. Dobara try karo.");
      return;
    }
    for (const item of splitDrafts) {
      if (!item.name.trim() || Number(item.price) <= 0) {
        setError("Har box ka name aur wholesale price bharo.");
        return;
      }
    }
    const cloth = choices[0];
    setSaving(true);
    try {
      for (let index = 0; index < split.boxes.length; index += 1) {
        const box = split.boxes[index];
        const item = splitDrafts[index];
        const dataUrl = await cropRegion(split.src, box);
        const priceNumber = Number(item.price);
        const saved = await publishCatalogPhotos({
          collectionId: collection!.id,
          collectionName: collection!.name,
          kind: collection!.kind,
          name: item.name,
          fabric: cloth.label,
          price: priceNumber,
          mrp: priceNumber,
          stock: 6,
          photos: [dataUrl],
        });
        const message = addProduct({
          id: saved.id,
          collectionId: collection!.id,
          name: item.name,
          fabric: cloth.label,
          sku: "",
          price: priceNumber,
          mrp: priceNumber,
          stock: 6,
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
      }
      setSplit(null);
      setSplitOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not split this photo.");
    } finally {
      setSaving(false);
    }
  }

  async function addMore(productId: string, files: File[]) {
    if (!files.length) return;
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
      const next = await pickMedia(files);
      const saved = await publishCatalogPhotos({
        id: product.id,
        collectionId: collection!.id,
        collectionName: collection!.name,
        kind: collection!.kind,
        name: product.name,
        fabric: product.fabric,
        price: product.price,
        mrp: product.mrp,
        stock: product.stock + (product.sold ?? 0),
        photos: next.photos,
        videos: next.videos,
        append: true,
      });
      setProductPhotos(product.id, saved.photos, saved.videos ?? []);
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
                setSplitOpen(false);
              }}
            >
              {open ? "Close" : "+ Add piece"}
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
            <button
              type="button"
              className="btn quiet"
              onClick={toggleSplit}
            >
              {splitOpen ? "Close" : "Split group photo"}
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
            <DiscountRow price={draft.price} mrp={draft.mrp} onPrice={(next) => setDraft({ ...draft, price: next })} />
            <label className="field">
              <span>In the house</span>
              <input value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: event.target.value })} inputMode="numeric" />
            </label>
          </div>
          {editPiece.videos?.length ? (
            <PickedMedia photos={[]} videos={editPiece.videos} onPhotos={() => undefined} onVideos={(videos) => setEditPiece({ ...editPiece, videos })} />
          ) : null}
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
            <p>Drop photos and videos from the desktop, or click and pick them. One piece can have several. Sales swipe through all of them in original quality.</p>
          </div>
          <PhotoDrop videos count={photos.length + videos.length} onFiles={(files) => void onPhotos(files)} />
          <PickedMedia photos={photos} videos={videos} onPhotos={setPhotos} onVideos={setVideos} />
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
              {Number(price) > 0 ? <small>Goes into {autoCatalog(rangeOf({ price: Number(price) }))?.name} automatically.</small> : null}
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
          <p className="preset-label">Cloth look · Zari and uploaded photos</p>
          <PresetRow value={preset} choices={choices} onChange={setPreset} onLookAdded={addLook} />
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? "Uploading in full quality" : `Upload to ${collection.name}`}
          </button>
        </form>
      ) : null}
      {canUpload && splitOpen ? (
        <form className="panel" onSubmit={submitSplit}>
          <div className="panel-head">
            <h2>Split a group photo</h2>
            <p>Ek photo me kai saree ho to drop karo, phir har saree ke upar box draw karo. Har box ka apna piece banega.</p>
          </div>
          {!split ? (
            <PhotoDrop count={0} onFiles={(files) => void onSplitFiles(files)} />
          ) : (
            <>
              <div className="split-stage" ref={splitStage}>
                <img src={split.src} alt="Group photo" className="split-img" draggable={false} />
                <div
                  className="split-overlay"
                  onPointerDown={onSplitDown}
                  onPointerMove={onSplitMove}
                  onPointerUp={onSplitUp}
                >
                  {split.boxes.map((box, index) => (
                    <div
                      key={index}
                      className="split-box"
                      style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
                    >
                      <span className="split-tag">{index + 1}</span>
                    </div>
                  ))}
                  {splitRect && splitRect.w > 0.005 && splitRect.h > 0.005 ? (
                    <div
                      className="split-box live"
                      style={{
                        left: `${splitRect.x * 100}%`,
                        top: `${splitRect.y * 100}%`,
                        width: `${splitRect.w * 100}%`,
                        height: `${splitRect.h * 100}%`,
                      }}
                    />
                  ) : null}
                </div>
              </div>
              <p className="reuse-label">{split.boxes.length === 0 ? "Photo pe click-drag karke boxes banao — har saree ke upar ek." : `${split.boxes.length} box${split.boxes.length === 1 ? "" : "es"} — har ek ka naam aur price bharo:`}</p>
              {split.boxes.map((box, index) => (
                <div className="split-row" key={index}>
                  <span className="split-num">{index + 1}</span>
                  <input
                    className="split-input"
                    value={splitDrafts[index]?.name ?? ""}
                    onChange={(event) =>
                      setSplitDrafts((current) =>
                        current.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)),
                      )
                    }
                    placeholder="Piece name"
                  />
                  <input
                    className="split-input price"
                    value={splitDrafts[index]?.price ?? ""}
                    onChange={(event) =>
                      setSplitDrafts((current) =>
                        current.map((item, i) => (i === index ? { ...item, price: event.target.value } : item)),
                      )
                    }
                    inputMode="numeric"
                    placeholder="Price"
                  />
                </div>
              ))}
              <div className="desk-actions">
                {split.boxes.length > 0 ? (
                  <button type="button" className="btn quiet" onClick={undoSplitBox} disabled={saving}>
                    Undo last box
                  </button>
                ) : null}
                <button type="button" className="btn quiet" onClick={() => setSplit(null)} disabled={saving}>
                  Change photo
                </button>
                <button className="btn primary" type="submit" disabled={saving || split.boxes.length === 0}>
                  {saving ? "Creating pieces" : `Create ${split.boxes.length || ""} piece${split.boxes.length === 1 ? "" : "s"}`}
                </button>
              </div>
            </>
          )}
          {error ? <p className="notice">{error}</p> : null}
        </form>
      ) : null}
      {error && !open && !splitOpen && !editCollection && !editPiece ? <p className="notice">{error}</p> : null}
      <div className="product-grid">
        {pieces.map((product) => (
          <article key={product.id} className="catalog-piece">
            <div className="shot">
              {(product.photos?.[0] ?? product.photo) ? (
                <PhotoPeek
                  src={product.photos?.[0] ?? product.photo ?? ""}
                  alt={product.name}
                  fill
                  slides={allSlides}
                  index={slideAt(allSlides, product.id)}
                />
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
            {mediaSlides([product]).length > 1 ? (
              <div className="photo-row">
                {mediaSlides([product]).map((slide, index, own) => (
                  <PhotoPeek key={slide.key} src={slide.src} video={slide.video} alt={product.name} width={72} height={96} slides={own} index={index} />
                ))}
              </div>
            ) : null}
            <div className="piece-copy">
              {collection?.kind === "saree" ? <p className="piece-brand">Bawani{highlightOf(product) ? <span className="piece-tag">{highlightOf(product)}</span> : null}</p> : null}
              <h3>{product.name}</h3>
              <p>
                {product.fabric} · {product.sku}
              </p>
              <div className="price-row">
                <strong>{inr(product.price)}</strong>
                {product.mrp > product.price ? <s>{inr(product.mrp)}</s> : null}
              </div>
              <small className="piece-stock"><b>{product.stock}</b> in the house{product.sold ? ` · ${product.sold} sold` : ""}</small>
              {canUpload ? (
                <label className="text-btn photo-replace">
                  {saving ? "Uploading…" : "Add photos or videos"}
                  <input
                    type="file"
                    accept={MEDIA_ACCEPT}
                    disabled={saving}
                    multiple
                    onChange={(event) => {
                      void addMore(product.id, [...(event.target.files ?? [])]);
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
              {canHold ? (
                <button
                  type="button"
                  className="hold-btn"
                  onClick={() =>
                    void fetch("/api/hold", {
                      method: "POST",
                      headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
                      body: JSON.stringify({ id: product.id, held: true, by: session?.id }),
                    })
                  }
                >
                  ✕ Hold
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
      {canUpload ? (
        <button
          type="button"
          className="add-piece-fab"
          onClick={() => {
            setOpen(true);
            setEditCollection(false);
            setEditPiece(null);
            setSplitOpen(false);
          }}
          aria-label={`Add another piece to ${collection?.name ?? "this category"}`}
        >
          +
        </button>
      ) : null}
    </div>
  );
}
