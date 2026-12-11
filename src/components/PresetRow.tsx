"use client";

import { Fabric } from "@/components/Fabric";
import type { ClothChoice } from "@/lib/types";

export function PresetRow({
  value,
  choices,
  onChange,
}: {
  value: string;
  choices: ClothChoice[];
  onChange: (id: string) => void;
}) {
  return (
    <div className="presets">
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          className={value === choice.id ? "preset on" : "preset"}
          onClick={() => onChange(choice.id)}
        >
          <Fabric
            pattern={choice.pattern}
            ground={choice.ground}
            ink={choice.ink}
            accent={choice.accent}
            className="preset-swatch"
          />
          <span>{choice.label}</span>
        </button>
      ))}
    </div>
  );
}
