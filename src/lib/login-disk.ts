import fs from "fs";
import path from "path";
import { phoneDigits, seedLogins, type LoginRecord, type LoginRole } from "./login-seed";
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

function publicPerson(person: LoginRecord) {
  return { id: person.id, name: person.name, role: person.role, area: person.area, phone: person.phone };
}

export async function findLogin(phone: string, pin: string) {
  const digits = phoneDigits(phone).slice(-10);
  const code = pin.trim();
  if (digits.length < 10 || !/^\d{4}$/.test(code)) return null;
  const person = [...(await extras()), ...seedLogins].find(
    (item) => phoneDigits(item.phone ?? "").slice(-10) === digits || item.id === digits,
  );
  if (!person || person.pin !== code) return null;
  return publicPerson(person);
}

export async function saveLogin(input: {
  id?: string;
  name: string;
  role: LoginRole;
  phone: string;
  area?: string;
  pin?: string;
}) {
  const digits = phoneDigits(input.phone);
  if (digits.length < 10) throw new Error("Enter a 10-digit phone number.");
  const pin = (input.pin ?? "").trim() || digits.slice(-4);
  if (!/^\d{4}$/.test(pin)) throw new Error("PIN must be 4 digits.");
  const role: LoginRole = input.role === "admin" || input.role === "user" ? input.role : "sales";
  const collection = await logins();
  const taken = await collection.findOne({ phone: { $regex: digits.slice(-10) + "$" } });
  const seedTaken = seedLogins.some((item) => phoneDigits(item.phone ?? "").slice(-10) === digits.slice(-10));
  if (taken || seedTaken) throw new Error("That phone number already has a login.");
  const base = (input.id ?? "").trim().toLowerCase() || `u${digits.slice(-4)}`;
  let id = base;
  let n = 2;
  while (seedLogins.some((item) => item.id === id) || (await collection.findOne({ _id: id }))) {
    id = `${base}${n}`;
    n += 1;
  }
  const person: LoginRecord = {
    id,
    name: input.name.trim(),
    role,
    phone: input.phone.trim(),
    area: input.area?.trim() || "Surat",
    pin,
  };
  await collection.insertOne({ ...person, _id: id });
  return person;
}
