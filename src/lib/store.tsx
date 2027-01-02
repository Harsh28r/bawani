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
import { rankSold } from "./catalog-rules";
import { freshRoute } from "./live";

type RemoteLogin = {
  id: string;
  name: string;
  role: Role;
  phone: string;
  area: string;
  perms?: string[];
};

type CatalogPiece = {
  id: string;
  collectionId: string;
  name: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photo?: string;
  photos?: string[];
  videos?: string[];
  sold?: number;
  kind?: string;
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

function wipeBrowserCopies() {
  try {
    localStorage.removeItem("sutra-house-v1");
    localStorage.removeItem("sutra-session");
    localStorage.removeItem("sutra-notices-cleared");
  } catch {
    /* private mode can block storage */
  }
}

const EMPTY: HouseData = {
  people: [],
  collections: [],
  products: [],
  customers: [],
  orders: [],
};

const SEED_PEOPLE = createSeed().people;

function personFromLogin(remote: RemoteLogin, rolePerms?: Partial<Record<Role, string[]>>, prev?: Person): Person {
  const role = remoteRole(remote.role, prev?.role ?? "sales");
  const inherit = !Array.isArray(remote.perms);
  const pick = (inherit ? rolePerms?.[role] : remote.perms) as Permission[] | undefined;
  const seeded = SEED_PEOPLE.find((item) => item.id === remote.id);
  const area = remote.area?.trim() || prev?.area || seeded?.area || "Surat";
  return {
    id: remote.id,
    name: remote.name?.trim() || prev?.name || remote.id,
    role,
    phone: remote.phone?.trim() || prev?.phone || "",
    area,
    title: personTitle(role),
    pin: prev?.pin || "",
    route: prev?.route?.length ? prev.route : seeded?.route?.length ? seeded.route : role === "sales" ? freshRoute(area) : [],
    perms: pick,
    permInherit: inherit,
  };
}

function productsFromCatalog(pieces: CatalogPiece[], collections: Collection[]): Product[] {
  const byId = new Map(collections.map((item) => [item.id, item]));
  return rankSold<Product>(pieces
    .filter((piece) => piece.kind !== "dress" && byId.has(piece.collectionId))
    .map((piece) => {
      const collection = byId.get(piece.collectionId);
      return {
        id: piece.id,
        videos: piece.videos ?? [],
        sold: piece.sold ?? 0,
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
    }));
}

function ordersFromField(incoming: FieldOrder[], products: Product[], customers: Customer[]) {
  const nextCustomers = [...customers];
  const orders: Order[] = incoming.map((field) => {
    const customerId = `kf-${field.id}`;
    if (!nextCustomers.some((item) => item.id === customerId || item.shop === field.shop)) {
      nextCustomers.unshift({
        id: customerId,
        shop: field.shop.trim() || field.buyer,
        name: field.buyer,
        phone: "",
        area: field.place,
        lat: field.lat || 0,
        lng: field.lng || 0,
      });
    }
    const customer = nextCustomers.find((item) => item.id === customerId) ?? nextCustomers.find((item) => item.shop === field.shop);
    const lines: OrderLine[] = field.lines.map((line) => {
      const product = products.find((item) => item.id === line.id) ?? products.find((item) => item.name === line.name);
      return {
        productId: product?.id ?? line.id,
        name: line.name,
        qty: line.qty,
        price: line.price,
        photo: product?.photo ?? line.photo,
        have: line.have,
        short: line.short,
      };
    });
    return {
      id: field.id,
      code: field.code,
      customerId: customer?.id ?? customerId,
      salesId: field.salesId,
      place: [field.pin ? `Pin ${field.pin}` : "", field.place, field.address].filter(Boolean).join(" · "),
      lat: field.lat || 0,
      lng: field.lng || 0,
      lines,
      status: (field.status as OrderStatus) ?? "placed",
      activity: field.activity,
      note: field.note,
      at: field.at,
    };
  });
  return { orders, customers: nextCustomers };
}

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
  updateCollection: (input: Collection) => void;
  deleteCollection: (id: string) => void;
  addProduct: (input: Omit<Product, "id"> & { id?: string }) => string | null;
  updateProduct: (input: Product) => void;
  deleteProduct: (id: string) => void;
  setProductPhoto: (id: string, photo: string) => void;
  setProductPhotos: (id: string, photos: string[], videos?: string[]) => void;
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
    (records: RemoteLogin[], nextRolePerms?: Partial<Record<Role, string[]>>) => {
      if (nextRolePerms) setRolePerms(nextRolePerms as Partial<Record<Role, Permission[]>>);
      const current = dataRef.current;
      const people = [...current.people];
      for (const remote of records) {
        if (!remote?.id) continue;
        const index = people.findIndex(
          (person) =>
            person.id.toLowerCase() === remote.id.toLowerCase() ||
            (phoneTen(remote.phone ?? "") !== null && phoneTen(person.phone) === phoneTen(remote.phone ?? "")),
        );
        const next = personFromLogin(remote, nextRolePerms, index >= 0 ? people[index] : undefined);
        if (index >= 0) people[index] = next;
        else people.push(next);
      }
      const nextData = { ...current, people };
      dataRef.current = nextData;
      setData(nextData);
      return people;
    },
    [],
  );

  const pullHouse = useCallback(async () => {
    const headers = houseKeyHeaders();
    const [loginRes, catalogRes, orderRes, customerRes] = await Promise.all([
      fetch("/api/logins", { cache: "no-store", headers }),
      fetch("/api/catalog", { cache: "no-store", headers }),
      fetch("/api/orders", { cache: "no-store", headers }),
      fetch("/api/customers", { cache: "no-store", headers }),
    ]);
    const loginBody = loginRes.ok
      ? ((await loginRes.json()) as { people?: RemoteLogin[]; rolePerms?: Partial<Record<Role, string[]>> })
      : null;
    const catalogBody = catalogRes.ok
      ? ((await catalogRes.json()) as { pieces?: CatalogPiece[]; categories?: Collection[] })
      : null;
    const orderBody = orderRes.ok ? ((await orderRes.json()) as { orders?: FieldOrder[] }) : null;
    const customerBody = customerRes.ok ? ((await customerRes.json()) as { customers?: Customer[] }) : null;

    const collections = (catalogBody?.categories ?? []).filter((item) => item.kind === "saree");
    const products = productsFromCatalog(catalogBody?.pieces ?? [], collections);
    const customers = customerBody?.customers ?? dataRef.current.customers;
    const mapped = ordersFromField(orderBody?.orders ?? [], products, customers);
    const pending = dataRef.current.orders.filter((order) => !mapped.orders.some((item) => item.id === order.id));
    const people = (loginBody?.people ?? []).map((remote) => {
      const prev = dataRef.current.people.find((person) => person.id === remote.id);
      return personFromLogin(remote, loginBody?.rolePerms, prev);
    });
    if (loginBody?.rolePerms) setRolePerms(loginBody.rolePerms as Partial<Record<Role, Permission[]>>);
    const next: HouseData = {
      people: people.length ? people : dataRef.current.people,
      collections: collections.length ? collections : dataRef.current.collections,
      products: products.length ? products : dataRef.current.products,
      customers: mapped.customers,
      orders: [...pending, ...mapped.orders],
    };
    dataRef.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    wipeBrowserCopies();
    let live = true;
    void (async () => {
      try {
        await pullHouse();
        const sessionRes = await fetch("/api/session", { cache: "no-store", credentials: "include" });
        if (sessionRes.ok) {
          const payload = (await sessionRes.json()) as {
            person?: RemoteLogin | null;
            rolePerms?: Partial<Record<Role, string[]>>;
          };
          if (payload.person?.id) {
            applyRemotePeople(
              [
                ...(dataRef.current.people.map((person) => ({
                  id: person.id,
                  name: person.name,
                  role: person.role,
                  phone: person.phone,
                  area: person.area,
                  perms: person.perms,
                })) as RemoteLogin[]),
                payload.person,
              ],
              payload.rolePerms,
            );
            if (live) setSessionId(payload.person.id);
          }
        }
      } catch {
        /* the desk stays empty until the house answers */
      } finally {
        if (live) setReady(true);
      }
    })();
    const timer = window.setInterval(() => {
      void pullHouse().catch(() => {
        /* keep the last house copy */
      });
    }, 8000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [applyRemotePeople, pullHouse]);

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

  const api = useMemo<House>(() => {
    const commit = (next: HouseData) => {
      dataRef.current = next;
      setData(next);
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
      },
      signIn: async (id, pin) => {
        const digits = phoneTen(id);
        const code = pinFour(pin);
        if (!digits) return { error: "Enter a 10-digit mobile number." };
        if (!code) return { error: "Enter the 4-digit PIN." };
        try {
          const response = await fetch("/api/logins", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: digits, pin: code }),
          });
          if (!response.ok) {
            return { error: "That phone number and PIN do not match." };
          }
          const payload = (await response.json()) as {
            person?: RemoteLogin;
            rolePerms?: Partial<Record<Role, string[]>>;
          };
          if (!payload.person) return { error: "That phone number and PIN do not match." };
          const [person] = applyRemotePeople(
            [
              ...dataRef.current.people.map((item) => ({
                id: item.id,
                name: item.name,
                role: item.role,
                phone: item.phone,
                area: item.area,
                perms: item.perms,
              })),
              payload.person,
            ],
            payload.rolePerms,
          ).filter((item) => item.id === payload.person?.id);
          if (!person) return { error: "That phone number and PIN do not match." };
          setSessionId(person.id);
          void pullHouse().catch(() => {
            /* the next poll will fill the house */
          });
          return { person };
        } catch {
          return { error: "Could not reach the house database." };
        }
      },
      leave: () => {
        setSessionId(null);
        setGps(null);
        void fetch("/api/session", { method: "DELETE", credentials: "include" }).catch(() => {
          /* the cookie expires on its own */
        });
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
      updateCollection: (input) => {
        commit({
          ...dataRef.current,
          collections: dataRef.current.collections.map((item) => (item.id === input.id ? input : item)),
        });
      },
      deleteCollection: (id) => {
        commit({
          ...dataRef.current,
          collections: dataRef.current.collections.filter((item) => item.id !== id),
          products: dataRef.current.products.filter((product) => product.collectionId !== id),
        });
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
      updateProduct: (input) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.map((product) => (product.id === input.id ? input : product)),
        });
      },
      deleteProduct: (id) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.filter((product) => product.id !== id),
        });
      },
      setProductPhoto: (id, photo) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.map((product) =>
            product.id === id ? { ...product, photo, photos: [photo] } : product,
          ),
        });
      },
      setProductPhotos: (id, photos, videos) => {
        commit({
          ...dataRef.current,
          products: dataRef.current.products.map((product) =>
            product.id === id ? { ...product, photo: photos[0], photos, videos: videos ?? product.videos } : product,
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
        void fetch("/api/logins", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({
            id: loginId,
            name: person.name,
            role,
            phone: person.phone,
            area: person.area,
            pin,
            perms: input.perms ?? null,
          }),
        }).catch(() => {
          /* the next poll will retry the house copy */
        });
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
        void fetch("/api/logins", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({
            id: next.id,
            name: next.name,
            role: next.role,
            phone: next.phone,
            area: next.area,
            pin: patch.pin || undefined,
            perms: patch.perms === null ? null : patch.perms,
          }),
        }).catch(() => {
          /* the next poll will retry the house copy */
        });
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
          /* the next poll will retry the house copy */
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
          void fetch("/api/customers", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
            body: JSON.stringify(created),
          }).catch(() => {
            /* the next poll will retry the house copy */
          });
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
            photo: product.photo,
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
          status: "review",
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
              photo: line.photo,
            })),
            total: lineTotal(lines),
            lat: order.lat,
            lng: order.lng,
            status: order.status,
          }),
        }).catch(() => {
          /* the next poll will retry the house copy */
        });
        return { order };
      },
      receiveFieldOrders: (incoming) => {
        const house = dataRef.current;
        const mapped = ordersFromField(incoming, house.products, house.customers);
        const pending = house.orders.filter((order) => !mapped.orders.some((item) => item.id === order.id));
        commit({ ...house, customers: mapped.customers, orders: [...pending, ...mapped.orders] });
      },
      setStatus: (orderId, status) => {
        const who = sessionRef.current;
        const deciding = status === "placed" || status === "rejected";
        if (!who || (deciding ? !can(who, "approve") : !can(who, "dispatch"))) return;
        commit({
          ...dataRef.current,
          orders: dataRef.current.orders.map((order) =>
            order.id === orderId
              ? { ...order, status, activity: [...(order.activity ?? []), { status, by: who.name, at: new Date().toISOString() }] }
              : order,
          ),
        });
        void fetch("/api/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
          body: JSON.stringify({ id: orderId, status, by: who.id }),
        }).catch(() => {
          /* the next poll will retry the house copy */
        });
      },
      resetHouse: () => {
        setTray([]);
        setRemote({});
        void pullHouse().catch(() => {
          /* keep the last house copy */
        });
      },
    };
  }, [applyRemotePeople, data, gps, gpsError, pullHouse, ready, remote, rolePerms, session, tray]);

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
