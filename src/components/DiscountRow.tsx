"use client";

import { discountOf, priceFromDiscount } from "@/lib/discount";

export function DiscountRow({
  price,
  mrp,
  onPrice,
}: {
  price: string;
  mrp: string;
  onPrice: (next: string) => void;
}) {
  const wholesale = Number(price);
  const list = Number(mrp);
  if (!(wholesale > 0) || !(list > 0)) return null;
  const off = discountOf(wholesale, list);
  function bump(delta: number) {
    onPrice(String(priceFromDiscount(list, off + delta)));
  }
  return (
    <div className="discount-row">
      <span>Discount {off}%</span>
      <button type="button" aria-label="Lower discount" onClick={() => bump(-1)}>
        −
      </button>
      <button type="button" aria-label="Raise discount" onClick={() => bump(1)}>
        +
      </button>
      <small>Wholesale updates on its own.</small>
    </div>
  );
}
