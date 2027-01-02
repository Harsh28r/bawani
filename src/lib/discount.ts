/** Discount shown when both the wholesale price and the MRP are set. */
export function discountOf(price: number, mrp: number) {
  if (!(price > 0) || !(mrp > 0)) return 0;
  return Math.max(0, Math.round((1 - price / mrp) * 100));
}

export function priceFromDiscount(mrp: number, off: number) {
  const cut = Math.min(90, Math.max(0, Math.round(off)));
  return Math.max(1, Math.round(mrp * (1 - cut / 100)));
}
