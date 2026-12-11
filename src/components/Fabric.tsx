"use client";

import { useId } from "react";
import type { ClothChoice, Pattern } from "@/lib/types";

export const PRESETS: ClothChoice[] = [
  { id: "zari", label: "Zari", pattern: "zari", ground: "#6e1230", ink: "#f2d48a", accent: "#f8edd4" },
  { id: "temple", label: "Temple", pattern: "temple", ground: "#8b1e3f", ink: "#f0c36a", accent: "#f7efe2" },
  { id: "booti", label: "Booti", pattern: "booti", ground: "#efe6d4", ink: "#8a6232", accent: "#fffaf2" },
  { id: "ikat", label: "Ikat", pattern: "ikat", ground: "#c4492c", ink: "#f4e1a8", accent: "#1d3f78" },
  { id: "organza", label: "Organza", pattern: "organza", ground: "#1d2430", ink: "#e7d7b1", accent: "#f7f1e6" },
  { id: "check", label: "Check", pattern: "check", ground: "#f3efe4", ink: "#7c2432", accent: "#1e3a32" },
  { id: "drape", label: "Drape", pattern: "drape", ground: "#2c2628", ink: "#e6d2c4", accent: "#c4a48a" },
  { id: "stripe", label: "Stripe", pattern: "stripe", ground: "#7a2e4a", ink: "#f0d0a0", accent: "#f8efe4" },
];

export function Fabric({
  pattern,
  ground,
  ink,
  accent,
  className,
}: {
  pattern: Pattern;
  ground: string;
  ink: string;
  accent: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const patternId = `${id}-${pattern}`;

  return (
    <svg className={className} viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {pattern === "zari" ? (
          <pattern id={patternId} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M14 2 L18 14 L14 26 L10 14 Z" fill={ink} opacity="0.9" />
            <path d="M0 14 H10 M18 14 H28" stroke={accent} strokeWidth="0.6" />
          </pattern>
        ) : null}
        {pattern === "temple" ? (
          <pattern id={patternId} width="24" height="20" patternUnits="userSpaceOnUse">
            <path d="M2 18 L12 4 L22 18 Z" fill={ink} />
          </pattern>
        ) : null}
        {pattern === "booti" ? (
          <pattern id={patternId} width="36" height="36" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="10" r="2.2" fill={ink} />
            <circle cx="26" cy="24" r="1.4" fill={ink} opacity="0.7" />
            <path d="M8 10 l6 2" stroke={accent} strokeWidth="0.6" />
          </pattern>
        ) : null}
        {pattern === "ikat" ? (
          <pattern id={patternId} width="48" height="40" patternUnits="userSpaceOnUse">
            <rect width="48" height="40" fill={ground} />
            <rect x="4" y="6" width="18" height="12" fill={accent} opacity="0.85" />
            <rect x="22" y="18" width="20" height="14" fill={ink} opacity="0.9" />
            <rect x="8" y="24" width="10" height="8" fill={ground} />
          </pattern>
        ) : null}
        {pattern === "organza" ? (
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M0 14 L14 0" stroke={ink} strokeWidth="0.6" opacity="0.65" />
          </pattern>
        ) : null}
        {pattern === "check" ? (
          <pattern id={patternId} width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M11 0 V22 M0 11 H22" stroke={ink} strokeWidth="1" opacity="0.75" />
          </pattern>
        ) : null}
        {pattern === "drape" ? (
          <linearGradient id={patternId} x1="0" x2="1">
            <stop offset="0" stopColor={ground} />
            <stop offset="0.18" stopColor={ink} stopOpacity="0.28" />
            <stop offset="0.4" stopColor={ground} />
            <stop offset="0.62" stopColor={accent} stopOpacity="0.35" />
            <stop offset="1" stopColor={ground} />
          </linearGradient>
        ) : null}
        {pattern === "stripe" ? (
          <pattern id={patternId} width="26" height="20" patternUnits="userSpaceOnUse">
            <rect width="8" height="20" fill={ink} opacity="0.8" />
            <rect x="16" width="3" height="20" fill={accent} opacity="0.9" />
          </pattern>
        ) : null}
      </defs>
      <rect width="200" height="260" fill={ground} />
      {pattern === "drape" ? (
        <rect width="200" height="260" fill={`url(#${patternId})`} />
      ) : (
        <rect width="200" height="260" fill={`url(#${patternId})`} />
      )}
      <rect width="14" height="260" fill={ink} />
      <rect x="4" width="1.5" height="260" fill={accent} />
      <rect y="232" width="200" height="28" fill={ink} />
      <rect y="236" width="200" height="1.5" fill={accent} />
    </svg>
  );
}
