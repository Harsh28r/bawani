import fs from "fs";
import path from "path";
import { phoneShow, phoneTen, pinFour, seedLogins, type LoginRecord, type LoginRole } from "./login-seed";
import { houseDb } from "./mongo";
import { can } from "./format";
import type { Permission } from "./types";

const PERM_V = 3;

/** Older saved lists pick up dispatch, and admins pick up order approval. */
function upgradePerms(role: LoginRole, perms: string[] | undefined, v: number | undefined) {
  if (!Array.isArray(perms) || v === PERM_V) return perms;
  let next = perms;
  if (role === "admin" && next.includes("orders") && !next.includes("dispatch")) next = [...next, "dispatch"];
  if (role === "admin" && !next.includes("approve")) next = [...next, "approve"];
  return next;
}

type LoginDoc = LoginRecord & { _id: string };
export type RolePerms = Partial<Record<LoginRole, string[]>>;

const storePath = path.join(process.cwd(), "data", "logins.json");

async function logins() {
  return (await houseDb()).collection<LoginDoc>("logins");
}

async function settings() {
  return (await houseDb()).collection<{ _id: string; perms?: RolePerms; permV?: number }>("settings");
}

async function removedIds(): Promise<Set<string>> {
  try {
    const doc = await (await settings()).findOne({ _id: "removedLogins" });
    const ids = (doc as { ids?: string[] } | null)?.ids;
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

export async function getRolePerms(): Promise<RolePerms> {
  try {
    const doc = await (await settings()).findOne({ _id: "rolePerms" });
    const perms: RolePerms = {};
    for (const [role, list] of Object.entries(doc?.perms ?? {})) {
      perms[role as LoginRole] = upgradePerms(role as LoginRole, list, doc?.permV);
    }
    return perms;
  } catch {
    return {};
  }
}

export async function saveRolePerms(perms: RolePerms) {
  const collection = await settings();
  const existing = await getRolePerms();
  const clean: RolePerms = { ...existing };
  for (const role of ["super", "admin", "sales", "user"] as const) {
    const list = perms[role];
    if (Array.isArray(list)) clean[role] = [...new Set(list.filter((item) => typeof item === "string"))];
  }
  await collection.updateOne({ _id: "rolePerms" }, { $set: { perms: clean, permV: PERM_V } }, { upsert: true });
  return clean;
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
  return {
    id: person.id,
    name: person.name,
    role: person.role,
    area: person.area,
    phone: person.phone,
    perms: upgradePerms(person.role, person.perms, person.permV),
  };
}

export async function loginMay(id: string, perm: Permission) {
  const found = await findLoginById(id);
  if (!found) return null;
  const perms = (found.person.perms ?? found.rolePerms[found.person.role]) as Permission[] | undefined;
  return can({ role: found.person.role, perms }, perm) ? found.person : null;
}

export async function listLogins() {
  const [rolePerms, removed] = await Promise.all([getRolePerms(), removedIds()]);
  const seen = new Set<string>();
  const people = [...(await extras()), ...seedLogins]
    .filter((person) => {
      if (removed.has(person.id) || seen.has(person.id)) return false;
      seen.add(person.id);
      return true;
    })
    .map((person) => publicPerson(person));
  return { people, rolePerms, permV: PERM_V };
}

export async function findLogin(phone: string, pin: string) {
  const digits = phoneTen(phone);
  const code = pinFour(pin);
  if (!digits || !code) return null;
  const [rolePerms, removed] = await Promise.all([getRolePerms(), removedIds()]);
  const person = [...(await extras()), ...seedLogins].find(
    (item) =>
      !removed.has(item.id) &&
      (phoneTen(item.phone ?? "") === digits || item.id === digits),
  );
  if (!person || person.pin !== code) return null;
  return { person: publicPerson(person), rolePerms, permV: PERM_V };
}

export async function findLoginById(id: string) {
  const key = id.trim().toLowerCase();
  if (!key) return null;
  const [rolePerms, removed] = await Promise.all([getRolePerms(), removedIds()]);
  const person = [...(await extras()), ...seedLogins].find(
    (item) => !removed.has(item.id) && item.id.toLowerCase() === key,
  );
  if (!person) return null;
  return { person: publicPerson(person), rolePerms, permV: PERM_V };
}

export async function deleteLogin(idOrPhone: string) {
  const digits = phoneTen(idOrPhone);
  const key = idOrPhone.trim().toLowerCase();
  const removed = await removedIds();
  const all = [...(await extras()), ...seedLogins].filter((person) => !removed.has(person.id));
  const target =
    all.find((item) => item.id.toLowerCase() === key) ??
    (digits ? all.find((item) => phoneTen(item.phone ?? "") === digits) : undefined);
  if (!target) return false;
  if (seedLogins.some((seed) => seed.id === target.id)) {
    await (await settings()).updateOne(
      { _id: "removedLogins" },
      { $addToSet: { ids: target.id } },
      { upsert: true },
    );
    return true;
  }
  await (await logins()).deleteOne({ _id: target.id });
  return true;
}

export async function saveLogin(input: {
  id?: string;
  name: string;
  role: LoginRole;
  phone: string;
  area?: string;
  pin?: string;
  perms?: string[] | null;
}) {
  const digits = phoneTen(input.phone);
  if (!digits) throw new Error("Enter a 10-digit phone number.");
  const typedPin = (input.pin ?? "").trim();
  const pin = typedPin ? pinFour(typedPin) : "";
  if (typedPin && !pin) throw new Error("PIN must be 4 digits.");
  const editable = input.role === "admin" || input.role === "user" || input.role === "sales" ? input.role : null;
  const collection = await logins();
  const all = [...(await extras()), ...seedLogins];
  const existing = all.find((item) => phoneTen(item.phone ?? "") === digits);

  if (existing) {
    const next: LoginRecord = {
      ...existing,
      name: input.name.trim() || existing.name,
      role: editable ?? existing.role,
      phone: phoneShow(digits),
      area: input.area?.trim() || existing.area,
      pin: pin || existing.pin,
      perms: input.perms === null ? undefined : input.perms ?? upgradePerms(existing.role, existing.perms, existing.permV),
      permV: PERM_V,
    };
    if (input.perms === null) {
      const { perms: _dropped, ...rest } = next;
      await collection.updateOne(
        { _id: existing.id },
        { $set: { ...rest, _id: existing.id }, $unset: { perms: "" } },
        { upsert: true },
      );
    } else {
      await collection.updateOne({ _id: existing.id }, { $set: { ...next, _id: existing.id } }, { upsert: true });
    }
    return next;
  }

  const role: LoginRole = editable ?? "sales";

  const nextPin = pin || digits.slice(-4);
  if (!pinFour(nextPin)) throw new Error("PIN must be 4 digits.");
  const base = (input.id ?? "").trim().toLowerCase() || `u${digits.slice(-4)}`;
  let id = base;
  let n = 2;
  while (all.some((item) => item.id === id) || (await collection.findOne({ _id: id }))) {
    id = `${base}${n}`;
    n += 1;
  }
  const person: LoginRecord = {
    id,
    name: input.name.trim(),
    role,
    phone: phoneShow(digits),
    area: input.area?.trim() || "Surat",
    pin: nextPin,
    perms: input.perms ?? undefined,
    permV: PERM_V,
  };
  await collection.insertOne({ ...person, _id: id });
  return person;
}
