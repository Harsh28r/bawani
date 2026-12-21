"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FieldOrder } from "./field-order";
import { nearestPlace } from "./live";
import { createSeed } from "./seed";
import { retiredCategoryNames, shopCategories } from "./shop-categories";
import type {
  Collection,
  Customer,
  HouseData,
  Order,
  OrderLine,
  OrderStatus,
  Permission,
  Person,
  Ping,
  Product,
  Role,
  TrayLine,
} from "./types";
import { can, kmBetween, lineTotal, uid } from "./format";
import { phoneShow, phoneTen, pinFour } from "./login-seed";
import { houseKeyHeaders } from "./house-key";
import { freshRoute } from "./live";

const STORAGE_KEY = "sutra-house-v1";
const SESSION_KEY = "sutra-session";
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

type RemoteLogin = {
  id: string;
  name: string;
  role: Role;
  phone: string;
  area: string;
  perms?: string[];
};

function remoteRole(role: unknown, fallback: Role): Role {
  return role === "super" || role === "admin" || role === "user" || role === "sales" ? role : fallback;
}

function personTitle(role: Role) {
  if (role === "admin") return "Admin";
  if (role === "user") return "Customer";
  if (role === "super") return "Super admin";
  return "Sales";
}

function readSession(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    if (!raw.startsWith("{")) return raw;
    const saved = JSON.parse(raw) as { id?: string; at?: number };
    if (!saved.id || !saved.at || Date.now() - saved.at > SESSION_TTL) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return saved.id;
  } catch {
    return null;
  }
}

function writeSession(id: string | null) {
  if (!id) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: Date.now() }));
}

const EMPTY: HouseData = {
  people: [],
  collections: [],
  products: [],
  customers: [],
  orders: [],
};

export interface PlaceInput {
  customerId: string | null;
  draft: { shop: string; name: string; phone: string; area: string } | null;
  salesId: string;
  place: string;
  lat: number;
  lng: number;
  note: string;
}

interface House {
  ready: boolean;
  people: Person[];
  collections: Collection[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
  session: Person | null;
  gps: Ping | null;
  gpsError: string | null;
  remote: Record<string, Ping>;
  tray: TrayLine[];
  enter: (id: string) => void;
  signIn: (id: string, pin: string) => Promise<{ person?: Person; error?: string }>;
  leave: () => void;
  addToTray: (productId: string) => string | null;
  setTrayQty: (productId: string, qty: number) => void;
  clearTray: () => void;
  addCollection: (input: Omit<Collection, "id"> & { id?: string }) => string | null;
  addProduct: (input: Omit<Product, "id"> & { id?: string }) => string | null;
  setProductPhoto: (id: string, photo: string) => void;
  setProductPhotos: (id: string, photos: string[]) => void;
  addPerson: (input: {
    name: string;
    phone: string;
    area: string;
    role: Role;
    loginId: string;
    pin: string;
    perms?: Permission[];
  }) => string | null;
  updatePerson: (id: string, patch: {
    name?: string;
    phone?: string;
    area?: string;
    role?: Role;
    pin?: string;
    perms?: Permission[] | null;
  }) => string | null;
  deletePerson: (id: string) => string | null;
  saveRolePerms: (perms: Partial<Record<Role, Permission[]>>) => Promise<string | null>;
  rolePerms: Partial<Record<Role, Permission[]>>;
  placeOrder: (input: PlaceInput) => { order?: Order; error?: string };
  receiveFieldOrders: (incoming: FieldOrder[]) => void;
  setStatus: (orderId: string, status: OrderStatus) => void;
  resetHouse: () => void;
}

const HouseContext = createContext<House | null>(null);

function isHouse(value: unknown): value is HouseData {
  if (!value || typeof value !== "object") return false;
  const data = value as HouseData;
  return (
    Array.isArray(data.people) &&
    Array.isArray(data.collections) &&
    Array.isArray(data.products) &&
    Array.isArray(data.customers) &&
    Array.isArray(data.orders)
  );
}

function phoneDigits(phone: string) {
  return phone.replace(/\D/g, "");
}

function withPhotos(data: HouseData) {
  const extra: Record<string, string[]> = {
    p19: ["/cloth/p19.jpg", "/cloth/p19b.jpg", "/cloth/p19c.jpg"],
    p22: ["/cloth/p22.jpg", "/cloth/p22b.jpg", "/cloth/p22c.jpg"],
    p25: ["/cloth/p25.jpg", "/cloth/p25b.jpg", "/cloth/p25c.jpg"],
  };
  let changed = false;
  const products = data.products.map((product) => {
    const angles = extra[product.id];
    if (angles && (!product.photos || product.photos.length < 2)) {
      changed = true;
      return { ...product, photo: angles[0], photos: angles };
    }
    if (product.photo || product.photos?.length) return product;
    const number = Number(product.id.replace(/^p/, ""));
    if (!/^p\d+$/.test(product.id) || number < 1 || number > 70) return product;
    changed = true;
    const photo = `/cloth/${product.id}.jpg`;
    return { ...product, photo, photos: [photo] };
  });
  return changed ? { ...data, products } : data;
}

function withPins(data: HouseData) {
  let changed = false;
  const people = data.people.map((person) => {
    const fixed = person.id === "super" ? "0001" : person.id === "admin" ? "0002" : "";
    const pin = fixed || (typeof person.pin === "string" && /^\d{4}$/.test(person.pin) ? person.pin : phoneDigits(person.phone).slice(-4).padStart(4, "0"));
    if (person.pin === pin) return person;
    changed = true;
    return { ...person, pin };
  });
  return changed ? { ...data, people } : data;
}

function withShopCategories(data: HouseData) {
  const shopIds = new Set(shopCategories.map((item) => item.id));
  const seeded = shopCategories.map((shop) => {
    const found = data.collections.find((item) => item.id === shop.id);
    if (!found || retiredCategoryNames.has(found.name)) return shop;
    return found;
  });
  const custom = data.collections.filter((item) => !shopIds.has(item.id) && item.kind === "saree");
  return { ...data, collections: [...custom, ...seeded] };
}

function withSareeHouse(data: HouseData) {
  const shopped = withShopCategories(data);
  const collections = shopped.collections.filter((item) => item.kind === "saree");
  const ids = new Set(collections.map((item) => item.id));
  const seed = createSeed();
  const known = new Set(data.products.map((item) => item.id));
  const merged = [...data.products, ...seed.products.filter((item) => !known.has(item.id))];
  const products = merged.filter((item) => ids.has(item.collectionId));
  return withPhotos({ ...shopped, collections, products });
}

function persist(data: HouseData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    const slim: HouseData = {
      ...data,
      products: data.products.map((product) => {
        const copy = { ...product };
        delete copy.photo;
        delete copy.photos;
        return copy;
      }),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      /* keep the house in memory */
    }
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<HouseData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [tray, setTray] = useState<TrayLine[]>([]);
  const [gps, setGps] = useState<Ping | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [remote, setRemote] = useState<Record<string, Ping>>({});
  const [rolePerms, setRolePerms] = useState<Partial<Record<Role, Permission[]>>>({});
  const dataRef = useRef(data);
  const trayRef = useRef(tray);
  const sessionRef = useRef<Person | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const gpsRef = useRef<Ping | null>(null);

  dataRef.current = data;
  trayRef.current = tray;
  gpsRef.current = gps;
  const session = sessionId
    ? (data.people.find((person) => person.id === sessionId) ?? null)
    : null;
  sessionRef.current = session;

  const applyRemotePeople = useCallback(
    (records: RemoteLogin[], rolePerms?: Partial<Record<Role, string[]>>) => {
      if (rolePerms) setRolePerms(rolePerms as Partial<Record<Role, Permission[]>>);
      const current = dataRef.current;
      const people = [...current.people];
      const merged: Person[] = [];
      let changed = false;
      for (const remote of records) {
        if (!remote?.id) continue;
        const remoteDigits = phoneTen(remote.phone ?? "");
        const index = people.findIndex(
          (person) =>
            person.id.toLowerCase() === remote.id.toLowerCase() ||
            (remoteDigits !== null && phoneTen(person.phone) === remoteDigits),
        );
        const inherit = !Array.isArray(remote.perms);
        const pick = (role: Role) =>
          (inherit ? rolePerms?.[role] : remote.perms) as Permission[] | undefined;
        if (index >= 0) {
          const prev = people[index];
          const role = remoteRole(remote.role, prev.role);
          const next: Person = {
            ...prev,
            name: remote.name?.trim() || prev.name,
            role,
            phone: remote.phone?.trim() || prev.phone,
            area: remote.area?.trim() || prev.area,
            title: personTitle(role),
            perms: pick(role),
            permInherit: inherit,
          };
          if (JSON.stringify(next) !== JSON.stringify(prev)) {
            people[index] = next;
            changed = true;
          }
          merged.push(people[index]);
        } else {
          const role = remoteRole(remote.role, "sales");
          const area = remote.area?.trim() || "Surat";
          const person: Person = {
            id: remote.id,
            name: remote.name?.trim() || remote.id,
            role,
            phone: remote.phone?.trim() || "",
            area,
            title: personTitle(role),
            pin: "",
            route: role === "sales" ? freshRoute(area) : [],
            perms: pick(role),
            permInherit: inherit,
          };
          people.push(person);
          changed = true;
          merged.push(person);
        }
      }
      if (changed) {
        const nextData = { ...current, people };
        dataRef.current = nextData;
        setData(nextData);
        persist(nextData);
      }
      return merged;
    },
    [],
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      let next = createSeed();
      if (raw) {
        try {
          const parsed: unknown = JSON.parse(raw);
          if (isHouse(parsed)) next = parsed;
        } catch {
          next = createSeed();
        }
      }
      next = withSareeHouse(withPins(next));
      dataRef.current = next;
      setData(next);
      persist(next);
      setSessionId(readSession());
      const sync = () =>
        fetch("/api/logins", { headers: houseKeyHeaders() })
          .then((response) => (response.ok ? response.json() : null))
          .then((payload: { people?: RemoteLogin[]; rolePerms?: Partial<Record<Role, string[]>> } | null) => {
            if (payload?.people?.length) {
              applyRemotePeople(payload.people, payload.rolePerms ?? {});
            }
          })
          .catch(() => {
            /* keep the local copy when the server is unreachable */
          });
      void sync();
      const timer = window.setInterval(() => void sync(), 60000);
      return () => window.clearInterval(timer);
    } finally {
      setReady(true);
    }
  }, [applyRemotePeople]);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    const pullCatalog = () =>
      fetch("/api/catalog", { cache: "no-store", headers: houseKeyHeaders() })
        .then((response) => (response.ok ? response.json() : null))
        .then((payload: { pieces?: Array<{
          id: string;
          collectionId: string;
          name: string;
          fabric: string;
          price: number;
          mrp: number;
          stock: number;
          photo?: string;
          photos?: string[];
          kind?: string;
        }>; categories?: Collection[] } | null) => {
          if (!live || !payload?.pieces || !payload.categories) return;
          const collections = payload.categories.filter((item) => item.kind === "saree");
          const byId = new Map(collections.map((item) => [item.id, item]));
          const products: Product[] = payload.pieces
            .filter((piece) => piece.kind !== "dress" && byId.has(piece.collectionId))
            .map((piece) => {
              const collection = byId.get(piece.collectionId);
              return {
                id: piece.id,
                collectionId: piece.collectionId,
                name: piece.name,
                fabric: piece.fabric,
                sku: piece.id.toUpperCase(),
                price: piece.price,
                mrp: piece.mrp,
                stock: piece.stock,
                pattern: collection?.pattern ?? "zari",
                ground: collection?.ground ?? "#6e1230",
                ink: collection?.ink ?? "#f2d48a",
                accent: collection?.accent ?? "#f8edd4",
                photo: piece.photo,
                photos: piece.photos?.length ? piece.photos : piece.photo ? [piece.photo] : [],
              };
            });
          const next = { ...dataRef.current, collections, products };
          dataRef.current = next;
          setData(next);
          persist(next);
        })
        .catch(() => {
          /* keep the local catalog when the house is unreachable */
        });
    void pullCatalog();
    const timer = window.setInterval(() => void pullCatalog(), 8000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [ready]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("sutra-live");
    channel.onmessage = (event: MessageEvent<Ping>) => {
      const ping = event.data;
      if (!ping || typeof ping.salesId !== "string") return;
      setRemote((current) => ({ ...current, [ping.salesId]: { ...ping, live: true } }));
    };
    channelRef.current = channel;
    return () => channel.close();
  }, []);

  useEffect(() => {
    if (!ready || session?.role !== "sales" || !navigator.geolocation) return;
    const person = session;
    let last = { lat: 0, lng: 0, at: 0 };
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const at = Date.now();
        if (last.at && at - last.at < 4000 && kmBetween(last, { lat, lng }) < 0.03) return;
        last = { lat, lng, at };
        const ping: Ping = {
          salesId: person.id,
          lat,
          lng,
          mode: "visit",
          place: nearestPlace(person, lat, lng),
          at,
          live: true,
        };
        setGps(ping);
        setGpsError(null);
      },
      (error) => {
        setGpsError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission is off."
            : "This device did not return a location.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 12000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [ready, session]);

  useEffect(() => {
    if (!gps) return;
    const send = () => {
      const current = gpsRef.current;
      if (!current) return;
      channelRef.current?.postMessage({ ...current, at: Date.now(), live: true });
    };
    send();
    const timer = window.setInterval(send, 4000);
    return () => window.clearInterval(timer);
  }, [gps]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (!isHouse(parsed)) return;
        dataRef.current = parsed;
        setData(parsed);
      } catch {
        /* ignore a bad write from another tab */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const api = useMemo<House>(() => {
    const commit = (next: HouseData) => {
      dataRef.current = next;
      setData(next);
      persist(next);
    };

    return {
      ready,
      people: data.people,
      rolePerms,
      collections: data.collections,
      products: data.products,
      customers: data.customers,
      orders: data.orders,
      session,
      gps,
      gpsError,
      remote,
      tray,
      enter: (id) => {
        setSessionId(id);
        writeSession(id);
      },
      signIn: async (id, pin) => {
        const digits = phoneTen(id);
        const code = pinFour(pin);
        if (!digits) return { error: "Enter a 10-digit mobile number." };
        if (!code) return { error: "Enter the 4-digit PIN." };
        const lookup = digits;
        const local = dataRef.current.people.find((item) => phoneTen(item.phone) === digits);
        const acceptLocal = () => {
          if (local && local.pin === code) {
            setSessionId(local.id);
            writeSession(local.id);
            return { person: local };
          }
          return null;
        };
        try {
          const response = await fetch("/api/logins", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: lookup, pin: code }),
          });
          if (response.ok) {
            const payload = (await response.json()) as {
              person?: RemoteLogin;
              rolePerms?: Partial<Record<Role, string[]>>;
            };
            if (payload.person) {
              const [person] = applyRemotePeople([payload.person], payload.rolePerms);
              if (person) {
                setSessionId(person.id);
                writeSession(person.id);
                return { person };
              }
            }
          } else if (response.status === 400 || response.status === 401) {
            return acceptLocal() ?? { error: "That phone number and PIN do not match." };
          }
        } catch {
          /* server unreachable — fall back to the local copy */
        }
        return acceptLocal() ?? { error: "That phone number and PIN do not match." };
      },
      leave: () => {
        setSessionId(null);
        writeSession(null);
        setGps(null);
      },
      addToTray: (productId) => {
        const product = dataRef.current.products.find((item) => item.id === productId);
        if (!product) return "That piece is no longer in the house.";
        const existing = trayRef.current.find((line) => line.productId === productId);
        const nextQty = (existing?.qty ?? 0) + 1;
        if (nextQty > product.stock) return `${product.name} has ${product.stock} left.`;
        setTray((current) => {
          const line = current.find((item) => item.productId === productId);
          if (!line) return [...current, { productId, qty: 1 }];
          return current.map((item) =>
            item.productId === productId ? { ...item, qty: item.qty + 1 } : item,
          );
        });
        return null;
      },
      setTrayQty: (productId, qty) => {
        setTray((current) => {
          if (qty <= 0) return current.filter((line) => line.productId !== productId);
          const product = dataRef.current.products.find((item) => item.id === productId);
          const capped = product ? Math.min(qty, product.stock) : qty;
          return current.map((line) =>
            line.productId === productId ? { ...line, qty: capped } : line,
          );
        });
      },
      clearTray: () => setTray([]),
      addCollection: (input) => {
        const who = sessionRef.current;
        if (!who || who.role === "sales") return "Only admin or super admin can upload.";
        if (!input.name.trim()) return "Name the collection.";
        const collection: Collection = {
          ...input,
          id: input.id || uid("c"),
          name: input.name.trim(),
          by: input.by || who.name,
        };
        if (dataRef.current.collections.some((item) => item.id === collection.id)) return null;
        commit({
          ...dataRef.current,
          collections: [collection, ...dataRef.current.collections],
        });
        return null;
      },
      addProduct: (input) => {
        const who = sessionRef.current;
        if (!who || who.role === "sales") return "Only admin or super admin can upload.";
        if (!input.name.trim()) return "Name the piece.";
        if (input.price <= 0) return "Set a wholesale price.";
        const product: Product = {
          ...input,
          id: input.id || uid("p"),
          name: input.name.trim(),
          sku: input.sku.trim() || `NEW-${Math.floor(Math.random() * 900 + 100)}`,
        };
        commit({
          ...dataRef.current,
          products: [product, ...dataRef.current.products],
        });
        return null;
      },
      setProductPhoto: (id, photo) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.map((product) =>
            product.id === id ? { ...product, photo, photos: [photo] } : product,
          ),
        });
      },
      setProductPhotos: (id, photos) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.map((product) =>
            product.id === id ? { ...product, photo: photos[0], photos } : product,
          ),
        });
      },
      addPerson: (input) => {
        const who = sessionRef.current;
        if (!who || !can(who, "team")) return "Only a team manager can create a login.";
        const role: Role = input.role === "admin" || input.role === "user" ? input.role : "sales";
        const digits = phoneTen(input.phone);
        if (!digits) return "Enter a 10-digit phone.";
        if (dataRef.current.people.some((item) => phoneTen(item.phone) === digits)) {
          return "That phone already has a login.";
        }
        const typedPin = input.pin.trim();
        const pin = typedPin ? pinFour(typedPin) : digits.slice(-4);
        if (!pin) return "PIN must be 4 digits.";
        let loginId = input.loginId.trim().toLowerCase();
        if (!loginId) loginId = role === "user" ? `c${digits.slice(-4)}` : "";
        if (loginId && !/^[a-z][a-z0-9]{1,15}$/.test(loginId)) {
          return "Login ID is letters and numbers, like meera.";
        }
        if (!loginId) return "Give this person a login ID.";
        if (dataRef.current.people.some((item) => item.id.toLowerCase() === loginId)) {
          return "That login ID is already used.";
        }
        const person: Person = {
          id: loginId,
          name: input.name.trim(),
          role,
          phone: phoneShow(digits),
          pin,
          area: input.area.trim() || "Surat",
          title: role === "admin" ? "Admin" : role === "user" ? "Customer" : "Sales",
          route: role === "sales" ? freshRoute(input.area) : [],
          perms: input.perms,
          permInherit: !input.perms?.length,
        };
        commit({ ...dataRef.current, people: [...dataRef.current.people, person] });
        return null;
      },
      updatePerson: (id, patch) => {
        const who = sessionRef.current;
        if (!who || !can(who, "team")) return "Only a team manager can edit logins.";
        const people = dataRef.current.people;
        const target = people.find((item) => item.id === id);
        if (!target) return "That person is not on the team.";
        if (patch.phone) {
          const digits = phoneTen(patch.phone);
          if (!digits) return "Enter a 10-digit phone.";
          const clash = people.find((item) => item.id !== id && phoneTen(item.phone) === digits);
          if (clash) return "That phone already has a login.";
        }
        if (patch.pin && !pinFour(patch.pin)) return "PIN must be 4 digits.";
        if (patch.role === "super" && who.role !== "super") return "Only the super admin can make another super admin.";
        const next: Person = {
          ...target,
          name: patch.name?.trim() || target.name,
          phone: patch.phone ? phoneShow(patch.phone) : target.phone,
          area: patch.area?.trim() || target.area,
          role: patch.role ?? target.role,
          pin: (patch.pin ? pinFour(patch.pin) : null) || target.pin,
          title: (patch.role ?? target.role) === "admin" ? "Admin" : (patch.role ?? target.role) === "user" ? "Customer" : target.role === "super" ? "Super admin" : "Sales",
          perms: patch.perms === null ? undefined : patch.perms ?? target.perms,
          permInherit:
            patch.perms === null ? true : Array.isArray(patch.perms) ? false : target.permInherit,
        };
        commit({ ...dataRef.current, people: people.map((item) => (item.id === id ? next : item)) });
        return null;
      },
      deletePerson: (id) => {
        const who = sessionRef.current;
        if (!who || !can(who, "team")) return "Only a team manager can remove logins.";
        const target = dataRef.current.people.find((item) => item.id === id);
        if (!target) return "That person is not on the team.";
        if (target.id === who.id) return "You cannot remove your own login.";
        commit({
          ...dataRef.current,
          people: dataRef.current.people.filter((item) => item.id !== id),
        });
        void fetch("/api/logins", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({ id: target.id, phone: target.phone }),
        }).catch(() => {
          /* the website copy is already saved */
        });
        return null;
      },
      saveRolePerms: async (perms) => {
        const who = sessionRef.current;
        if (!who || !can(who, "team")) return "Only a team manager can set role permissions.";
        try {
          const response = await fetch("/api/logins", {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
            body: JSON.stringify({ rolePerms: perms }),
          });
          if (!response.ok) {
            const body = (await response.json().catch(() => null)) as { error?: string } | null;
            return body?.error ?? "Could not save role permissions.";
          }
        } catch {
          return "Could not reach the server.";
        }
        try {
          const response = await fetch("/api/logins", { cache: "no-store", headers: houseKeyHeaders() });
          if (response.ok) {
            const payload = (await response.json()) as {
              people?: RemoteLogin[];
              rolePerms?: Partial<Record<Role, string[]>>;
            };
            if (payload?.people?.length) {
              applyRemotePeople(payload.people, payload.rolePerms ?? {});
            }
          }
        } catch {
          /* permissions apply on the next sync */
        }
        return null;
      },
      placeOrder: (input) => {
        const house = dataRef.current;
        const who = sessionRef.current;
        if (!who) return { error: "Sign in before writing an order." };
        if (!can(who, "order")) return { error: "This login cannot write orders." };
        const sales = house.people.find((person) => person.id === input.salesId);
        if (!sales || (sales.role !== "sales" && sales.role !== "user")) {
          return { error: "Choose the person writing this." };
        }
        if ((who.role === "sales" || who.role === "user") && who.id !== sales.id) {
          return { error: "A field login writes orders as themselves." };
        }
        const counter = trayRef.current;
        if (!counter.length) return { error: "The counter is empty." };
        if (!input.place.trim()) return { error: "Name the place where this order is being written." };

        let customers = house.customers;
        let customerId = input.customerId;
        if (!customerId) {
          if (!input.draft?.shop.trim() || !input.draft.name.trim()) {
            return { error: "Add the customer this order is for." };
          }
          const draftPhone = input.draft.phone.trim() ? phoneTen(input.draft.phone) : "";
          if (input.draft.phone.trim() && !draftPhone) {
            return { error: "Enter a 10-digit phone for this customer." };
          }
          const created: Customer = {
            id: uid("k"),
            shop: input.draft.shop.trim(),
            name: input.draft.name.trim(),
            phone: draftPhone ? phoneShow(draftPhone) : "",
            area: input.draft.area.trim() || input.place.trim(),
            lat: input.lat,
            lng: input.lng,
          };
          customers = [created, ...customers];
          customerId = created.id;
        }

        const products = house.products.map((product) => ({ ...product }));
        const lines: OrderLine[] = [];
        for (const item of counter) {
          const product = products.find((entry) => entry.id === item.productId);
          if (!product) return { error: "A piece on the counter left the house." };
          if (item.qty < 1) continue;
          if (product.stock < item.qty) {
            return { error: `${product.name} has only ${product.stock} left.` };
          }
          product.stock -= item.qty;
          lines.push({
            productId: product.id,
            name: product.name,
            qty: item.qty,
            price: product.price,
          });
        }
        if (!lines.length) return { error: "Add at least one piece." };

        const numbers = house.orders
          .map((order) => Number(order.code.replace(/\D/g, "")))
          .filter((value) => !Number.isNaN(value));
        const code = `SR-${Math.max(2400, ...numbers, 2400) + 1}`;
        const order: Order = {
          id: uid("o"),
          code,
          customerId,
          salesId: sales.id,
          place: input.place.trim(),
          lat: input.lat,
          lng: input.lng,
          lines,
          status: "placed",
          note: input.note.trim(),
          at: new Date().toISOString(),
        };
        commit({
          ...house,
          customers,
          products,
          orders: [order, ...house.orders],
        });
        setTray([]);
        const customer = customers.find((item) => item.id === customerId);
        void fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({
            id: order.id,
            code: order.code,
            salesId: sales.id,
            salesName: sales.name,
            shop: customer?.shop || customer?.name || sales.name,
            buyer: customer?.name || customer?.shop || sales.name,
            address: customer?.area || order.place || input.place.trim(),
            pin: "",
            place: order.place,
            note: order.note,
            lines: order.lines.map((line) => ({
              id: line.productId,
              name: line.name,
              qty: line.qty,
              price: line.price,
            })),
            total: lineTotal(lines),
            lat: order.lat,
            lng: order.lng,
            status: order.status,
          }),
        }).catch(() => {
          /* the desk copy is already saved */
        });
        return { order };
      },
      receiveFieldOrders: (incoming) => {
        const house = dataRef.current;
        const known = new Map(house.orders.map((order) => [order.id, order] as const));
        const fresh = incoming.filter((order) => order.id && !known.has(order.id));
        const moved = incoming.filter(
          (order) => order.id && order.status && known.get(order.id)?.status !== order.status,
        );
        if (fresh.length === 0 && moved.length === 0) return;
        const products = house.products.map((product) => ({ ...product }));
        const customers = [...house.customers];
        const orders = [...house.orders];
        for (const field of moved) {
          const at = orders.findIndex((order) => order.id === field.id);
          if (at >= 0 && field.status) {
            orders[at] = { ...orders[at], status: field.status as OrderStatus };
          }
        }
        for (const field of fresh) {
          customers.unshift({
            id: `kf-${field.id}`,
            shop: field.shop.trim() || field.buyer,
            name: field.buyer,
            phone: "",
            area: field.place,
            lat: field.lat || 0,
            lng: field.lng || 0,
          });
          const lines: OrderLine[] = field.lines.map((line) => {
            const product = products.find((item) => item.id === line.id) ?? products.find((item) => item.name === line.name);
            if (product) product.stock = Math.max(0, product.stock - line.qty);
            return { productId: product?.id ?? line.id, name: line.name, qty: line.qty, price: line.price };
          });
          orders.unshift({
            id: field.id,
            code: field.code,
            customerId: `kf-${field.id}`,
            salesId: field.salesId,
            place: [field.pin ? `Pin ${field.pin}` : "", field.place, field.address].filter(Boolean).join(" · "),
            lat: field.lat || 0,
            lng: field.lng || 0,
            lines,
            status: (field.status as OrderStatus) ?? "placed",
            note: field.note,
            at: field.at,
          });
        }
        commit({ ...house, products, customers, orders });
      },
      setStatus: (orderId, status) => {
        const who = sessionRef.current;
        if (!who || who.role === "sales") return;
        commit({
          ...dataRef.current,
          orders: dataRef.current.orders.map((order) =>
            order.id === orderId ? { ...order, status } : order,
          ),
        });
        void fetch("/api/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({ id: orderId, status }),
        }).catch(() => {
          /* the desk copy is already saved */
        });
      },
      resetHouse: () => {
        const next = withSareeHouse(createSeed());
        commit(next);
        setTray([]);
        setRemote({});
      },
    };
  }, [applyRemotePeople, data, gps, gpsError, ready, remote, session, tray]);

  return <HouseContext.Provider value={api}>{children}</HouseContext.Provider>;
}

export function useHouse() {
  const house = useContext(HouseContext);
  if (!house) throw new Error("useHouse must be used inside Providers");
  return house;
}

export function Boot() {
  return (
    <div className="boot">
      <p>Bhavani</p>
    </div>
  );
}
