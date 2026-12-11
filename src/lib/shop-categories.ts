import type { Collection } from "./types";

export const retiredCategoryNames = new Set([
  "Banarasi Bridal",
  "Kanjivaram Temple",
  "Chanderi Daylight",
  "Patola Ikat",
  "Organza Evening",
  "Handloom Check",
  "Column Dresses",
  "Anarkali Floor",
  "Slip Dresses",
  "Evening Dresses",
]);

export const shopCategories: Collection[] = [
  { id: "c1", name: "New Arrival", kind: "saree", note: "Just in", story: "The newest sarees. Open this when a shop asks what arrived today.", pattern: "zari", ground: "#6e1230", ink: "#f2d48a", accent: "#f8edd4", by: "Ananya Shah" },
  { id: "c2", name: "New Launch", kind: "saree", note: "This drop", story: "The fresh catalogue. Show this before the older rails.", pattern: "temple", ground: "#8b1e3f", ink: "#f0c36a", accent: "#f7efe2", by: "Ananya Shah" },
  { id: "c3", name: "Daily Wear", kind: "saree", note: "Everyday", story: "Light sarees for work, college, and the weekday counter.", pattern: "booti", ground: "#efe6d4", ink: "#8a6232", accent: "#fffaf2", by: "Rohan Mehta" },
  { id: "c4", name: "Festive Edit", kind: "saree", note: "Festive", story: "Colour and border work for puja, teej, and family functions.", pattern: "ikat", ground: "#c4492c", ink: "#f4e1a8", accent: "#1d3f78", by: "Rohan Mehta" },
  { id: "c5", name: "Party Wear", kind: "saree", note: "Party", story: "Organza and shimmer for an evening out.", pattern: "organza", ground: "#1d2430", ink: "#e7d7b1", accent: "#f7f1e6", by: "Rohan Mehta" },
  { id: "c6", name: "Best Selling", kind: "saree", note: "Repeat", story: "The sarees shops reorder.", pattern: "check", ground: "#f3efe4", ink: "#7c2432", accent: "#1e3a32", by: "Rohan Mehta" },
  { id: "c11", name: "Bridal & Beyond", kind: "saree", note: "Wedding", story: "Wedding, haldi, and engagement sarees.", pattern: "zari", ground: "#4a1830", ink: "#f0d5b0", accent: "#f8edd4", by: "Ananya Shah" },
  { id: "c12", name: "Under 999", kind: "saree", note: "Opening price", story: "The low price rail.", pattern: "check", ground: "#f6efe6", ink: "#7a2430", accent: "#1e3a32", by: "Rohan Mehta" },
  { id: "c13", name: "Cotton", kind: "saree", note: "Cotton", story: "Cotton sarees.", pattern: "check", ground: "#e7efe4", ink: "#1e3a32", accent: "#f3efe4", by: "Rohan Mehta" },
  { id: "c14", name: "Chiffon", kind: "saree", note: "Chiffon", story: "Light chiffon sarees.", pattern: "organza", ground: "#f0cfcb", ink: "#7a2430", accent: "#fffaf2", by: "Rohan Mehta" },
  { id: "c15", name: "Georgette", kind: "saree", note: "Georgette", story: "Georgette sarees.", pattern: "drape", ground: "#7a2e4a", ink: "#f0d0a0", accent: "#f8efe4", by: "Ananya Shah" },
  { id: "c16", name: "Organza", kind: "saree", note: "Organza", story: "Tissue and organza sarees.", pattern: "organza", ground: "#243044", ink: "#e7d7b1", accent: "#f7f1e6", by: "Rohan Mehta" },
  { id: "c17", name: "Designer Printed", kind: "saree", note: "Prints", story: "Printed sarees.", pattern: "booti", ground: "#1d3f78", ink: "#f4e1a8", accent: "#f7efe2", by: "Rohan Mehta" },
  { id: "c7", name: "Kurtis", kind: "dress", note: "Kurtis", story: "Kurtis for the daily rail.", pattern: "stripe", ground: "#2c2628", ink: "#e6d2c4", accent: "#c4a48a", by: "Ananya Shah" },
  { id: "c8", name: "Gowns", kind: "dress", note: "Gowns", story: "Floor gowns.", pattern: "drape", ground: "#5c2038", ink: "#f0d5b0", accent: "#f8efe4", by: "Ananya Shah" },
  { id: "c9", name: "Evening Wear", kind: "dress", note: "Evening", story: "Evening dresses.", pattern: "drape", ground: "#1c1a1b", ink: "#e7e1d8", accent: "#f7f1e7", by: "Ananya Shah" },
  { id: "c10", name: "Ready to Wear", kind: "dress", note: "Ready", story: "Ready-to-wear pieces.", pattern: "drape", ground: "#4a1830", ink: "#f0d5b0", accent: "#f8efe4", by: "Rohan Mehta" },
  { id: "c18", name: "Casual Wear", kind: "dress", note: "Casual", story: "Easy pieces for a casual visit.", pattern: "stripe", ground: "#d8c7b0", ink: "#5c4636", accent: "#fffaf2", by: "Rohan Mehta" },
];
