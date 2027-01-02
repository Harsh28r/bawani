"use client";

import { useState } from "react";
import { Fabric } from "@/components/Fabric";
import { publishLook } from "@/lib/cloth-looks";
import { pickPhotos } from "@/lib/media-upload";
import type { ClothChoice } from "@/lib/types";

export function PresetRow({
  value,
  choices,
  onChange,
  onLookAdded,
}: {
  value: string;
  choices: ClothChoice[];
  onChange: (id: string) => void;
  onLookAdded?: (look: ClothChoice) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("Zari");
  const [photo, setPhoto] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    try {
      const [next] = await pickPhotos(files);
      setPhoto(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this photo.");
    }
  }

  async function saveLook() {
    if (!photo) {
      setError("Upload a Zari or cloth photo.");
      return;
    }
    setSaving(true);
    try {
      const look = await publishLook({ label: label.trim() || "Zari", photo });
      onLookAdded?.(look);
      onChange(look.id);
      setAdding(false);
      setPhoto("");
      setLabel("Zari");
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this cloth look.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="preset-block">
      <div className="presets">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className={value === choice.id ? "preset on" : "preset"}
            onClick={() => onChange(choice.id)}
          >
            {choice.photo ? (
              <img src={choice.photo} alt="" className="preset-swatch" />
            ) : (
              <Fabric
                pattern={choice.pattern}
                ground={choice.ground}
                ink={choice.ink}
                accent={choice.accent}
                className="preset-swatch"
              />
            )}
            <span>{choice.label}</span>
          </button>
        ))}
        {onLookAdded ? (
          <button type="button" className={adding ? "preset on preset-add" : "preset preset-add"} onClick={() => setAdding((open) => !open)}>
            <span className="preset-plus">+</span>
            <span>Upload Zari</span>
          </button>
        ) : null}
      </div>
      {adding ? (
        <div className="look-upload">
          <label className="field">
            <span>Look name</span>
            <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Zari" />
          </label>
          <label className="look-drop">
            {photo ? <img src={photo} alt="" /> : <span>Drop a Zari photo, or click to choose</span>}
            <input type="file" accept="image/*" onChange={(event) => void onFiles(event.target.files)} />
          </label>
          {error ? <p className="notice">{error}</p> : null}
          <button type="button" className="btn primary" onClick={() => void saveLook()} disabled={saving}>
            {saving ? "Saving look" : "Save Zari look"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
