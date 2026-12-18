"use client";

import Link from "next/link";
import { useState } from "react";
import { Fabric, PRESETS } from "@/components/Fabric";
import { PresetRow } from "@/components/PresetRow";
import { publishCategory } from "@/lib/publish-photo";
import { can } from "@/lib/format";
import { useHouse } from "@/lib/store";
import type { Kind } from "@/lib/types";

export function CollectionsView() {
  const { collections, products, addCollection, session } = useHouse();
  const canUpload = can(session, "upload");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("saree");
  const [note, setNote] = useState("");
  const [story, setStory] = useState("");
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [error, setError] = useState<string | null>(null);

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
          <p className="lede">The categories sales open on the phone. New cloth and home bands are under Settings.</p>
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
                      <span className="catalog-count">{mine.length}</span>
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
