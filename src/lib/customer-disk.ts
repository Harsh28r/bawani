import type { Customer } from "./types";
import { houseDb } from "./mongo";
import { createSeed } from "./seed";

type CustomerDoc = Customer & { _id: string };

async function customers() {
  return (await houseDb()).collection<CustomerDoc>("customers");
}

export async function readCustomers(): Promise<Customer[]> {
  const collection = await customers();
  if ((await collection.countDocuments()) === 0) {
    const seeded = createSeed().customers;
    if (seeded.length > 0) {
      await collection.insertMany(seeded.map((item) => ({ ...item, _id: item.id })));
    }
  }
  const docs = await collection.find({}).toArray();
  return docs.map(({ _id: _ignored, ...customer }) => customer);
}

export async function saveCustomer(input: Customer): Promise<Customer> {
  const customer: Customer = {
    id: input.id.trim(),
    shop: input.shop.trim(),
    name: input.name.trim(),
    phone: input.phone.trim(),
    area: input.area.trim(),
    lat: Number(input.lat) || 0,
    lng: Number(input.lng) || 0,
  };
  if (!customer.id || !customer.shop || !customer.name) {
    throw new Error("Name the customer and the shop.");
  }
  const collection = await customers();
  await collection.updateOne({ _id: customer.id }, { $set: { ...customer, _id: customer.id } }, { upsert: true });
  return customer;
}
