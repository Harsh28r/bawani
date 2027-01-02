import { houseDb } from "./mongo";

export type PushRecord = {
  token: string;
  phone: string;
  role: string;
  at: string;
};

type PushDoc = PushRecord & { _id: string };

async function tokens() {
  return (await houseDb()).collection<PushDoc>("pushTokens");
}

export async function savePushToken(input: { token: string; phone: string; role: string }) {
  const token = input.token.trim();
  const phone = input.phone.trim();
  const role = input.role.trim();
  if (!token || !phone) throw new Error("A phone and push token are required.");
  const collection = await tokens();
  await collection.updateOne(
    { _id: token },
    { $set: { token, phone, role, at: new Date().toISOString() } },
    { upsert: true },
  );
}

export async function deskPushTokens() {
  const collection = await tokens();
  const docs = await collection.find({ role: { $in: ["super", "admin", "dispatch"] } }).toArray();
  return docs.map((doc) => doc.token);
}

export async function approvePushTokens() {
  const collection = await tokens();
  const docs = await collection.find({ role: { $in: ["super", "admin", "approve"] } }).toArray();
  return docs.map((doc) => doc.token);
}

export async function phonePushTokens(phone: string) {
  const collection = await tokens();
  const docs = await collection.find({ phone: phone.trim() }).toArray();
  return docs.map((doc) => doc.token);
}

export async function dropPushToken(token: string) {
  const collection = await tokens();
  await collection.deleteOne({ _id: token });
}
