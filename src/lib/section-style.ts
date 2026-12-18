export const sectionFonts = ["serif", "italic", "sans", "display"] as const;
export const sectionColors = ["#7a1f3f", "#b98d2f", "#1b1612", "#33101f", "#234239", "#9e2b45"] as const;

export type SectionFont = (typeof sectionFonts)[number];
export type SectionColor = (typeof sectionColors)[number];
