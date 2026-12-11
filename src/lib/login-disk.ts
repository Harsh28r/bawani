import fs from "fs";
import path from "path";
import { seedLogins, type LoginRecord } from "./login-seed";
import { houseDb } from "./mongo";

type LoginDoc = LoginRecord & { _id: string };

const storePath = path.join(process.cwd(), "data", "logins.json");

async function logins() {
  return (await houseDb()).collection<LoginDoc>("logins");
}

async function extras(): Promise<LoginRecord[]> {
  const collection = await logins();
  if ((await collection.countDocuments()) === 0) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as LoginRecord[];
      const fresh = Array.isArray(parsed) ? parsed.filter((item) => item.id && !seedLogins.some((seed) => seed.id === item.id)) : [];
      if (fresh.length > 0) {
        await collection.insertMany(fresh.map((item) => ({ ...item, _id: item.id })));
      }
    } catch {
      /* no extra logins on disk */
    }
  }
  const docs = await collection.find({}).toArray();
  return docs.map(({ _id: _ignored, ...person }) => person);
}

export async function findLogin(id: string, pin: string) {
  const key = id.trim().toLowerCase();
  const code = pin.trim();
  const person = [...(await extras()), ...seedLogins].find((item) => item.id === key);
  if (!person || person.pin !== code) return null;
  return { id: person.id, name: person.name, role: person.role, area: person.area };
}

export async function saveLogin(input: LoginRecord) {
  const id = input.id.trim().toLowerCase();
  if (!/^[a-z][a-z0-9]{1,15}$/.test(id)) throw new Error("Login ID is letters and numbers, like meera.");
  if (!/^\d{4}$/.test(input.pin)) throw new Error("PIN must be 4 digits.");
  const collection = await logins();
  const taken = seedLogins.some((item) => item.id === id) || (await collection.findOne({ _id: id }));
  if (taken) throw new Error("That login ID is already used.");
  const person = { ...input, id, pin: input.pin.trim() };
  await collection.insertOne({ ...person, _id: id });
  return person;
}
