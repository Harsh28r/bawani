"use client";

import { useEffect, useState } from "react";
import { PRESETS } from "@/components/Fabric";
import { houseKeyHeaders } from "@/lib/house-key";
import { uploadMedia } from "@/lib/media-upload";
import type { ClothChoice } from "@/lib/types";

export function useClothLooks() {
  const [looks, setLooks] = useState<ClothChoice[]>([]);

  useEffect(() => {
    let live = true;
    fetch("/api/looks", { cache: "no-store", headers: houseKeyHeaders() })
      .then((response) => response.json())
      .then((body: { looks?: ClothChoice[] }) => {
        if (live && Array.isArray(body.looks)) setLooks(body.looks);
      })
      .catch(() => {
        /* keep the built-in Zari and cloth looks */
      });
    return () => {
      live = false;
    };
  }, []);

  return {
    looks,
    choices: [...looks, ...PRESETS],
    addLook: (look: ClothChoice) => setLooks((current) => [look, ...current.filter((item) => item.id !== look.id)]),
  };
}

export async function publishLook(input: { label: string; photo: string }) {
  const [photo] = await uploadMedia([input.photo]);
  const response = await fetch("/api/looks", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
    body: JSON.stringify({
      label: input.label,
      photo,
      pattern: "zari",
      ground: "#6e1230",
      ink: "#f2d48a",
      accent: "#f8edd4",
    }),
  });
  const body = (await response.json()) as { look?: ClothChoice; error?: string };
  if (!response.ok || !body.look) throw new Error(body.error || "Could not save this cloth look.");
  return body.look;
}
