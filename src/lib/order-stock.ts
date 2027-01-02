import { readCatalog } from "./catalog-disk";
import type { FieldLine, FieldOrder } from "./field-order";
import { readFieldOrders } from "./order-disk";

export type StockLine = FieldLine & { have: number; short: number };

function counts(order: FieldOrder) {
  return order.status !== "rejected";
}

/** Remaining pieces after every order that was not refused. */
export async function stockLines(lines: FieldLine[], skipId?: string): Promise<StockLine[]> {
  const [pieces, orders] = await Promise.all([readCatalog(), readFieldOrders()]);
  const used = new Map<string, number>();
  for (const order of orders) {
    if (!counts(order) || order.id === skipId) continue;
    for (const line of order.lines ?? []) {
      used.set(line.id, (used.get(line.id) ?? 0) + (Number(line.qty) || 0));
    }
  }
  const stock = new Map(pieces.map((piece) => [piece.id, piece.stock]));
  return lines.map((line) => {
    const have = Math.max(0, (stock.get(line.id) ?? 0) - (used.get(line.id) ?? 0));
    return { ...line, have, short: Math.max(0, line.qty - have) };
  });
}

export function stockNote(lines: StockLine[]) {
  const short = lines.filter((line) => line.short > 0);
  if (short.length === 0) return "Every piece is in the house.";
  return short
    .map((line) => `${line.name}: asked ${line.qty}, ${line.have} in the house`)
    .join(" · ");
}
