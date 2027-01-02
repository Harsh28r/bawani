import fs from "fs";
import path from "path";
import type { FieldOrder } from "./field-order";
import { houseDb } from "./mongo";

type OrderDoc = FieldOrder & { _id: string };

const storePath = path.join(process.cwd(), "data", "orders.json");

async function orders() {
  return (await houseDb()).collection<OrderDoc>("orders");
}

async function ready() {
  const collection = await orders();
  if ((await collection.countDocuments()) > 0) return collection;
  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as FieldOrder[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      await collection.insertMany(parsed.map((order) => ({ ...order, _id: order.id })));
    }
  } catch {
    /* no file to bring across */
  }
  return collection;
}

export async function readFieldOrders(): Promise<FieldOrder[]> {
  const collection = await ready();
  const docs = await collection.find({}).sort({ at: -1 }).toArray();
  return docs.map(({ _id: _ignored, ...order }) => order);
}

export async function saveFieldOrder(input: Omit<FieldOrder, "code" | "at"> & { at?: string; code?: string }): Promise<FieldOrder> {
  const collection = await ready();
  const existing = await collection.findOne({ _id: input.id });
  if (existing) {
    const { _id: _ignored, ...order } = existing;
    return order;
  }
  const numbers = (await collection.find({}, { projection: { code: 1 } }).toArray())
    .map((order) => Number(order.code.replace(/\D/g, "")))
    .filter((value) => !Number.isNaN(value));
  const order: FieldOrder = {
    ...input,
    code: input.code?.trim() || `SR-${Math.max(2400, ...numbers, 2400) + 1}`,
    at: input.at || new Date().toISOString(),
    lat: Number(input.lat) || 0,
    lng: Number(input.lng) || 0,
  };
  await collection.insertOne({ ...order, _id: order.id });
  return order;
}

export async function updateFieldOrderStatus(id: string, status: string, by?: string): Promise<boolean> {
  const collection = await ready();
  const result = await collection.updateOne(
    { _id: id },
    by ? { $set: { status }, $push: { activity: { status, by, at: new Date().toISOString() } } } : { $set: { status } },
  );
  return result.matchedCount > 0;
}
