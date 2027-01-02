import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer } from "expo-audio";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import * as FileSystem from "expo-file-system/legacy";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  AppState,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  PanResponder,
  Image,
  ImageSourcePropType,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  Vibration,
  View,
} from "react-native";
import appLogo from "./assets/logo.jpg";
import orderBeep from "./assets/order-beep.wav";
import { Kind, collections, inr, pieces, sales, shops } from "./src/catalog";
import { houseOrigin, loadHouse, checkLogin, sendFieldOrder, fallbackSections, canRep, permLabel, PERMISSIONS, fetchAppRelease, isNewerVersion, APP_VERSION, houseHeaders, phoneTen, phoneShow, pinFour, type HouseCategory, type HouseSection, type Permission, refreshPerms, sendOrderStatus } from "./src/house";
import { saveClothPhotos, shareOnWhatsApp } from "./src/cloth-files";
import { deskPushToken, readyOrderNotices, showOrderNotice } from "./src/order-notice";
import { bundledPath, bundledPhoto, photoOf, photosOf } from "./src/photos";
import { AUTO_CATALOGS, autoCatalog, catalogOrder, FRESH_ID, highlightOf, inCatalog, inCatalogList, isPremium, LOW_ID, MEDIUM_ID, PREMIUM_ID, rangeOf, rankSold, TOP_ID } from "./src/catalog-rules";
import { ClothVideo, PlayMark, ZoomPhoto } from "./src/zoom";
import { CatalogDesk } from "./src/catalog-desk";
import { DispatchBar, IconAction, OrderCarousel, peekOf, PhotoSlider, StatusChip, StatusFilter, StepArrows, stepIndex, type Peek, type Slide } from "./src/slides";

type Page = "gallery" | "viewer" | "wishlist" | "cart" | "order" | "slip" | "profile" | "history" | "dispatch" | "desk";

type Rep = { id: string; name: string; area: string; phone: string; role: "super" | "admin" | "sales" | "user"; perms?: Permission[] };

const deskLogins: Rep[] = [
  { id: "super", name: "Ananya Shah", area: "All territories", phone: "98250 10001", role: "super" },
  { id: "admin", name: "Rohan Mehta", area: "Catalog desk", phone: "98250 10002", role: "admin" },
];

type DeskOrder = {
  id: string;
  code?: string;
  salesId?: string;
  salesName: string;
  shop?: string;
  buyer: string;
  address?: string;
  pin: string;
  place: string;
  note?: string;
  lines?: { id: string; name: string; qty: number; price: number; photo?: string; have?: number; short?: number }[];
  total: number;
  at: string;
  status?: string;
  activity?: { status: string; by: string; at: string }[];
};

type PastLine = { id: string; name: string; qty: number; amount: number; photo?: string };

type PastOrder = {
  id: string;
  at: number;
  shop: string;
  buyer: string;
  address: string;
  pin: string;
  place: string;
  note: string;
  lines: PastLine[];
  total: number;
  lat: number;
  lng: number;
  deskCode?: string;
  status?: string;
};

const orderBook = new Map<string, PastOrder[]>();

function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setUp(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return up;
}

function areaLine(spot: { district?: string | null; city?: string | null; subregion?: string | null; region?: string | null }) {
  return [spot.district, spot.city || spot.subregion, spot.region]
    .filter((part): part is string => Boolean(part))
    .filter((part, index, all) => all.indexOf(part) === index)
    .join(", ");
}

async function pinFromMap(lat: number, lng: number) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`,
      { headers: { Accept: "application/json", "User-Agent": "SutraSales/1.0 (order pin)" } },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as {
      address?: { postcode?: string; city?: string; town?: string; suburb?: string; state?: string; road?: string };
    };
    const code = (body.address?.postcode ?? "").replace(/\D/g, "").slice(0, 6);
    if (!code) return null;
    return {
      pin: code,
      city: body.address?.city || body.address?.town || "",
      suburb: body.address?.suburb || "",
      state: body.address?.state || "",
      road: body.address?.road || "",
    };
  } catch {
    return null;
  }
}

type Shot = {
  id: string;
  collectionId: string;
  collectionName: string;
  kind: Kind;
  name: string;
  brand: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photos: ImageSourcePropType[];
  source: ImageSourcePropType;
  held: boolean;
  videos: string[];
  sold: number;
  rank?: number;
};

const serif = Platform.OS === "ios" ? "Georgia" : "serif";

function needsMark(source: ImageSourcePropType) {
  if (typeof source === "number") return true;
  const uri = sourceUri(source);
  return Boolean(uri && !uri.includes("phw-"));
}

function sourceUri(source: ImageSourcePropType) {
  if (source && typeof source === "object" && !Array.isArray(source) && "uri" in source && typeof source.uri === "string") {
    return source.uri;
  }
  return bundledPath(source);
}

function remotePhoto(photo: string, origin = houseOrigin()): ImageSourcePropType {
  const local = bundledPhoto(photo);
  if (local) return local;
  return { uri: photo.startsWith("http") || photo.startsWith("file") || photo.startsWith("data:") ? photo : `${origin}${photo}` };
}

/** Every photo and video of each saree, in order. */
function shotSlides(items: Shot[]): Slide[] {
  return items.flatMap((item) => {
    const photos = item.photos.length ? item.photos : [item.source];
    const total = photos.length + item.videos.length;
    const base = { id: item.id, name: item.name, price: item.price };
    return [
      ...photos.map((source, index): Slide => ({ ...base, key: index === 0 ? item.id : `${item.id}-${index}`, source, part: total > 1 ? `Photo ${index + 1}/${photos.length}` : undefined })),
      ...item.videos.map((video, index): Slide => ({ ...base, key: `${item.id}-v${index}`, source: photos[0], video, part: "Video" })),
    ];
  });
}

function shareable(item: Shot): ImageSourcePropType[] {
  return [...(item.photos.length ? item.photos : [item.source]), ...item.videos.map((uri) => ({ uri }))];
}

function orderSlides<T extends { id: string; name: string; qty: number }>(
  lines: T[],
  photo: (line: T) => ImageSourcePropType | null,
  price: (line: T) => number,
  more?: (id: string) => ImageSourcePropType[],
): Slide[] {
  return lines.flatMap((line, index) => {
    const source = photo(line);
    if (!source) return [];
    const base = { name: line.name, price: price(line), note: `× ${line.qty}` };
    const extra = more?.(line.id) ?? [];
    return [{ key: String(index), source, ...base }, ...extra.map((item, at) => ({ key: `${index}-${at + 1}`, source: item, ...base }))];
  });
}

const autoCategories: HouseCategory[] = AUTO_CATALOGS.map((item) => ({
  id: item.id,
  name: item.id === PREMIUM_ID ? `★ ${item.name}` : item.name,
  kind: "saree",
  ground: item.ground,
}));

const AUTO_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  [TOP_ID]: "trophy",
  [FRESH_ID]: "sparkles",
  [LOW_ID]: "pricetag",
  [MEDIUM_ID]: "pricetags",
  [PREMIUM_ID]: "diamond",
};

function localLibrary(): Shot[] {
  return pieces.map((item) => {
    const collection = collections.find((entry) => entry.id === item.collectionId);
    return {
      id: item.id,
      collectionId: item.collectionId,
      collectionName: collection?.name ?? "House",
      kind: collection?.kind ?? "saree",
      name: item.name,
      brand: (collection?.kind ?? "saree") === "saree" ? "Bhavani" : "",
      fabric: item.fabric,
      price: item.price,
      mrp: item.mrp,
      stock: item.stock,
      photos: photosOf(item.id),
      source: photoOf(item.id),
      held: false,
      videos: [],
      sold: 0,
    };
  });
}

function App() {
  const { width, height } = useWindowDimensions();
  const keyboardUp = useKeyboardUp();
  const insets = useSafeAreaInsets();
  const [person, setPerson] = useState<Rep | null>(null);
  const [sessionPin, setSessionPin] = useState("");
  const [sessionReady, setSessionReady] = useState(false);
  const [updateApk, setUpdateApk] = useState<string | null>(null);
  const [profilePhone, setProfilePhone] = useState("");
  const [profileArea, setProfileArea] = useState("");
  const [profileNote, setProfileNote] = useState<string | null>(null);
  const [loginPhone, setLoginPhone] = useState("");
  const [pin, setPin] = useState("");
  const [signError, setSignError] = useState<string | null>(null);
  const [page, setPage] = useState<Page>("gallery");
  const [library, setLibrary] = useState<Shot[]>(localLibrary);
  const [homeSections, setHomeSections] = useState<HouseSection[]>(fallbackSections);
  const [remoteCategories, setRemoteCategories] = useState<HouseCategory[]>(
    collections.map((item) => ({ id: item.id, name: item.name, kind: item.kind, ground: item.ground })),
  );
  const [filter, setFilter] = useState<Kind>("saree");
  const [collectionId, setCollectionId] = useState("c1");
  const [query, setQuery] = useState("");
  const [onHome, setOnHome] = useState(true);
  const [bandsOpen, setBandsOpen] = useState(false);
  const [bandFilter, setBandFilter] = useState<"all" | "trending">("all");
  const [libraryMode, setLibraryMode] = useState(true);
  const [albumFrom, setAlbumFrom] = useState<"home" | "collection">("home");
  const [libraryCols, setLibraryCols] = useState(3);
  const libraryColsRef = useRef(3);
  const pinchStart = useRef(0);
  const pinchNow = useRef(0);
  const libraryOpen = useRef(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [photoAt, setPhotoAt] = useState(0);
  const [stageZoom, setStageZoom] = useState(false);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [viewerFrom, setViewerFrom] = useState<Page>("gallery");
  const [wish, setWish] = useState<Record<string, true>>({});
  const [tray, setTray] = useState<Record<string, number>>({});
  const [shop, setShop] = useState(shops[0].shop);
  const [buyer, setBuyer] = useState("");
  const [address, setAddress] = useState("");
  const [postcode, setPostcode] = useState("");
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [place, setPlace] = useState("");
  const [city, setCity] = useState("");
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState<PastOrder[]>([]);
  const [deskOrders, setDeskOrders] = useState<DeskOrder[]>([]);
  const [reached, setReached] = useState<boolean | null>(null);
  const [reading, setReading] = useState<PastOrder | null>(null);
  const [menuFrom, setMenuFrom] = useState<Page>("gallery");
  const [cartFrom, setCartFrom] = useState<Page>("gallery");
  const placeAsked = useRef(false);
  const uploadedMark = useRef("");
  const sessionBooted = useRef(false);
  const bootPulse = useRef(new Animated.Value(0)).current;
  const sessionFile = `${FileSystem.documentDirectory}sutra-session.json`;
  const bagFile = `${FileSystem.documentDirectory}sutra-bag.json`;
  const ordersFile = `${FileSystem.documentDirectory}sutra-orders.json`;

  async function persistBag() {
    try {
      await FileSystem.writeAsStringAsync(bagFile, JSON.stringify({ wish, tray }));
    } catch {
      /* bag stays in memory */
    }
  }

  async function persistOrders() {
    try {
      const data: Record<string, PastOrder[]> = {};
      orderBook.forEach((list, key) => {
        data[key] = list;
      });
      await FileSystem.writeAsStringAsync(ordersFile, JSON.stringify(data));
    } catch {
      /* history stays in memory */
    }
  }

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bootPulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(bootPulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bootPulse]);

  useEffect(() => {
    void (async () => {
      try {
        const bagInfo = await FileSystem.getInfoAsync(bagFile);
        if (bagInfo.exists) {
          const bag = JSON.parse(await FileSystem.readAsStringAsync(bagFile)) as {
            wish?: Record<string, true>;
            tray?: Record<string, number>;
          };
          if (bag.wish) setWish(bag.wish);
          if (bag.tray) setTray(bag.tray);
        }
        const ordersInfo = await FileSystem.getInfoAsync(ordersFile);
        if (ordersInfo.exists) {
          const saved = JSON.parse(await FileSystem.readAsStringAsync(ordersFile)) as Record<string, PastOrder[]>;
          Object.entries(saved).forEach(([key, list]) => {
            if (Array.isArray(list)) orderBook.set(key, list);
          });
        }
      } catch {
        /* fresh install — empty bag and history */
      }
    })();
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const info = await FileSystem.getInfoAsync(sessionFile);
        if (info.exists) {
          const raw = await FileSystem.readAsStringAsync(sessionFile);
          const saved = JSON.parse(raw) as { person?: Rep; pin?: string; at?: number };
          if (saved.person && saved.at && Date.now() - saved.at < 30 * 24 * 60 * 60 * 1000) {
            if (live) {
              setPerson(saved.person);
              if (saved.pin) setSessionPin(saved.pin);
              if (saved.person.role === "sales" || saved.person.role === "user") setHistory(orderBook.get(saved.person.id) ?? []);
              if (saved.pin && saved.person.phone) {
                const who = saved.person;
                void checkLogin(saved.person.phone, saved.pin).then((remote) => {
                  if (!live || !remote || remote.id !== who.id) return;
                  setPerson({
                    id: remote.id,
                    name: remote.name,
                    area: remote.area,
                    phone: remote.phone ?? "",
                    role: remote.role,
                    perms: remote.perms,
                  });
                  if (remote.role === "sales" || remote.role === "user") setHistory(orderBook.get(remote.id) ?? []);
                });
              }
            }
          } else {
            await FileSystem.deleteAsync(sessionFile, { idempotent: true });
          }
        }
      } catch {
        /* a fresh phone starts signed out */
      } finally {
        sessionBooted.current = true;
        if (live) setSessionReady(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    void fetchAppRelease().then((release) => {
      if (live && release && isNewerVersion(release.version, APP_VERSION)) {
        setUpdateApk(release.apk);
      }
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!sessionBooted.current) return;
    void persistBag();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wish, tray]);

  useEffect(() => {
    if (!sessionBooted.current) return;
    void (async () => {
      try {
        if (person) await FileSystem.writeAsStringAsync(sessionFile, JSON.stringify({ person, pin: sessionPin, at: Date.now() }));
        else await FileSystem.deleteAsync(sessionFile, { idempotent: true });
      } catch {
        /* the session stays in memory */
      }
    })();
  }, [person, sessionPin]);

  async function loadPlace() {
    setLocating(true);
    setLocNote(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocNote("Location is off. Turn it on so the pin can be fetched.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const spots = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      const here = spots[0];
      let code = (here?.postalCode ?? "").replace(/\D/g, "").slice(0, 6);
      let street = [here?.name, here?.street].filter((part): part is string => Boolean(part)).join(", ");
      let area = here?.district || here?.subregion || "";
      let town = here?.city || "";
      if (!code || !street) {
        const found = await pinFromMap(pos.coords.latitude, pos.coords.longitude);
        if (found) {
          code = code || found.pin;
          street = street || found.road;
          area = area || found.suburb;
          town = town || found.city;
        }
      }
      setSpot({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      if (code) setPostcode(code);
      if (street) setAddress((current) => current || street);
      if (area) setPlace((current) => current || area);
      if (town) setCity((current) => current || town);
      const written = [street, area, town, code].filter(Boolean).join(", ");
      setLocNote(written ? written : "Location found. Type the address if a line is missing.");
    } catch {
      setLocNote("Could not read this place. Try fetch again.");
    } finally {
      setLocating(false);
    }
  }

  useEffect(() => {
    if (!person) return;
    setProfilePhone(person.phone);
    setProfileArea(person.area);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.phone, person?.area]);

  const personId = person?.id;
  const personRole = person?.role;
  useEffect(() => {
    if (!personId || !personRole || personRole === "super") return;
    let live = true;
    const pull = () =>
      void refreshPerms(personId, personRole).then((fresh) => {
        if (!live || !fresh) return;
        setPerson((current) =>
          current && current.id === personId && JSON.stringify(current.perms ?? null) !== JSON.stringify(fresh.perms ?? null)
            ? { ...current, perms: fresh.perms }
            : current,
        );
      });
    pull();
    const timer = setInterval(pull, 30000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") pull();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [personId, personRole]);

  useEffect(() => {
    if (!person || (person.role !== "sales" && person.role !== "user")) return;
    void pullRemoteOrders(person).then(() => {
      const pending = (orderBook.get(person.id) ?? []).filter((order) => !order.deskCode).slice(0, 3);
      pending.forEach((order) => void tellDesk(order));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id]);

  useEffect(() => {
    if (page !== "history" || !person) return;
    void pullRemoteOrders(person);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, person?.id]);

  useEffect(() => {
    if (!person || page !== "gallery") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (peek) {
        setPeek(null);
        return true;
      }
      if (query.trim()) {
        setQuery("");
        return true;
      }
      if (!onHome && !bandsOpen) {
        if (albumFrom === "collection") {
          setBandsOpen(true);
          setBandFilter("all");
          setLibraryMode(true);
        } else {
          setOnHome(true);
          setBandsOpen(false);
        }
        return true;
      }
      if (!onHome && !libraryMode) {
        setLibraryMode(true);
        return true;
      }
      if (!onHome) {
        setOnHome(true);
        setBandsOpen(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [albumFrom, bandsOpen, libraryMode, onHome, page, peek, person, query]);

  useEffect(() => {
    if (!person || page === "gallery") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (peek) setPeek(null);
            else if (page === "viewer") setPage(viewerFrom === "wishlist" ? "wishlist" : "gallery");
      else if (page === "order") setPage("cart");
      else if (page === "cart") setPage(cartFrom === "viewer" ? "viewer" : cartFrom === "profile" ? "profile" : "gallery");
      else if (page === "wishlist") setPage(menuFrom === "profile" ? "profile" : "gallery");
      else if (page === "slip" || page === "history") setPage(page === "slip" ? "history" : "profile");
      else setPage("gallery");
      return true;
    });
    return () => sub.remove();
  }, [cartFrom, menuFrom, page, peek, person, viewerFrom]);

  useEffect(() => {
    if (page !== "order") {
      placeAsked.current = false;
      return;
    }
    if (placeAsked.current || postcode) return;
    placeAsked.current = true;
    void loadPlace();
  }, [page, postcode]);

  const fieldDispatcher = (person?.role === "sales" || person?.role === "user") && canRep(person, "dispatch");
  const fieldApprover = (person?.role === "sales" || person?.role === "user") && canRep(person, "approve");
  const readsBook = Boolean(person) && ((person?.role !== "sales" && person?.role !== "user") || fieldDispatcher || fieldApprover);
  useEffect(() => {
    if (!person) return;
    const { id, phone, role } = person;
    void deskPushToken().then((token) => {
      if (!token) return;
      return fetch(`${houseOrigin()}/api/push`, {
        method: "POST",
        headers: houseHeaders(true),
        body: JSON.stringify({ token, phone, role, by: id }),
      });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id]);

  useEffect(() => {
    if (!readsBook) return;
    let live = true;
    async function pull() {
      try {
        const response = await fetch(`${houseOrigin()}/api/orders`, { headers: houseHeaders() });
        if (response.ok) {
          const body = (await response.json()) as { orders?: DeskOrder[] };
          if (live && body.orders) setDeskOrders(body.orders);
        }
      } catch {
        /* the phone will try again */
      }
    }
    void pull();
    const timer = setInterval(() => void pull(), 6000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void pull();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [readsBook, personId]);

  useEffect(() => {
    let live = true;
    const seen = { current: "" };
    async function pull() {
      const house = await loadHouse();
      if (!live) return;
      if (!house) {
        setReached(false);
        return;
      }
      setReached(true);
      const remote = house.pieces;
      const stamp = `${(house.sections ?? []).map((item) => item.title + item.collectionId + (item.font ?? "") + (item.color ?? "") + (item.photo ?? "") + (item.trending ? "1" : "0")).join(",")}@${house.categories.map((item) => item.id + item.name).join(",")}@${remote
        .map((item) => `${item.id}:${item.name}:${item.price}:${item.mrp}:${item.stock}:${item.collectionId}:${item.held ? "hold" : "sell"}:${item.sold ?? 0}:${(item.videos ?? []).join(",")}:${(item.photos?.length ? item.photos : [item.photo]).join(",")}`)
        .join("|")}`;
      if (stamp === seen.current) return;
      seen.current = stamp;
      const uploaded = remote.filter(
        (item) => item.id.startsWith("u") || (item.photos ?? [item.photo]).some((photo) => photo.includes("/uploads/")),
      );
      const mark = uploaded.map((item) => item.id).join(",");
      if (mark && mark !== uploadedMark.current) {
        uploadedMark.current = mark;
        const newest = uploaded[0];
        if (newest) {
          setFilter(newest.kind);
          setCollectionId(newest.collectionId);
        }
      }
      setHomeSections(house.sections ?? fallbackSections);
      setRemoteCategories(house.categories.filter((item) => item.kind === "saree"));
      const origin = house.origin;
      const shotOf = (photo: string) => remotePhoto(photo, origin);
      const categoryName = (id: string, fallback: string) => house.categories.find((item) => item.id === id)?.name || fallback;
      setLibrary(
        rankSold(remote.filter((item) => item.kind === "saree").map((item): Shot => {
          const photos = (item.photos?.length ? item.photos : [item.photo]).map(shotOf);
          return {
            id: item.id,
            collectionId: item.collectionId,
            collectionName: categoryName(item.collectionId, item.collectionName),
            kind: item.kind,
            name: item.name,
            brand: item.brand || (item.kind === "saree" ? "Bhavani" : ""),
            fabric: item.fabric,
            price: item.price,
            mrp: item.mrp,
            stock: item.stock,
            photos,
            source: photos[0],
            held: Boolean(item.held),
            videos: (item.videos ?? []).map((video) => (video.startsWith("http") ? video : `${origin}${video}`)),
            sold: item.sold ?? 0,
          };
        })),
      );
    }
    void pull();
    const timer = setInterval(() => void pull(), 5000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void pull();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const catalogBusy = reached === null;
  const fieldLogin = person?.role === "sales" || person?.role === "user";
  const canSell = canRep(person, "order");
  const canHold = canRep(person, "hold");
  const shelf = fieldLogin ? library.filter((item) => (canHold || !item.held) && item.stock > 0) : library;

  const albums = useMemo(() => {
    const rows = remoteCategories.map((item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind,
      ground: item.ground,
      cover: catalogBusy ? null : (shelf.find((shot) => shot.collectionId === item.id) ?? null),
    }));
    const auto = AUTO_CATALOGS.map((item) => ({
      id: item.id,
      name: item.name,
      kind: "saree" as Kind,
      ground: item.ground,
      cover: catalogBusy ? null : (inCatalogList(shelf, item.id)[0] ?? null),
    })).filter((item) => item.id !== FRESH_ID || item.cover);
    return [...auto, ...(fieldLogin ? rows.filter((item) => item.cover || catalogBusy) : rows)];
  }, [catalogBusy, person, remoteCategories, shelf]);

  const activeAlbum = albums.find((item) => item.id === collectionId) ?? albums.find((item) => !autoCatalog(item.id)) ?? albums[0];
  const activeAuto = autoCatalog(activeAlbum?.id);
  const rail = shelf
    .filter((item) => inCatalog(item, activeAlbum?.id))
    .sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u")));
  const needle = query.trim().toLowerCase();
  const folderView = bandsOpen && bandFilter === "all" && !libraryMode;
  const libraryAll = bandsOpen && bandFilter === "all" && libraryMode;
  const gridData = (needle
    ? shelf.filter((item) => `${item.name} ${item.collectionName} ${autoCatalog(rangeOf(item))?.name ?? ""} ${item.rank ? "most sold bestseller" : ""}`.toLowerCase().includes(needle))
    : onHome || folderView || (bandsOpen && bandFilter === "trending")
      ? []
      : libraryAll
        ? shelf
        : rail
  ).sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u"))).sort(catalogOrder(needle ? null : activeAlbum?.id));
  const focus = shelf.find((item) => item.id === focusId) ?? null;
  const lines = useMemo(
    () =>
      Object.entries(tray)
        .map(([id, qty]) => {
          const shot = shelf.find((item) => item.id === id);
          return shot && !shot.held && qty > 0 ? { shot, qty } : null;
        })
        .filter((line): line is { shot: Shot; qty: number } => line !== null),
    [shelf, tray],
  );
  const total = lines.reduce((sum, line) => sum + line.shot.price * line.qty, 0);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const wished = shelf.filter((item) => wish[item.id]);
  const wishCount = wished.length;
  const tablet = width >= 700;
  const inLibrary = libraryAll && !needle;
  const librarySlides = inLibrary ? shotSlides(gridData) : [];
  const byId = new Map(inLibrary ? gridData.map((item) => [item.id, item]) : []);
  const cells: { key: string; item: Shot; slide?: Slide }[] = inLibrary
    ? librarySlides.flatMap((slide) => {
        const item = byId.get(slide.id ?? "");
        return item ? [{ key: slide.key, item, slide }] : [];
      })
    : gridData.map((item) => ({ key: item.id, item }));
  const cols = inLibrary ? libraryCols : width >= 1024 ? 4 : tablet ? 3 : 2;
  const side = inLibrary ? 0 : tablet ? 24 : 16;
  const gap = inLibrary ? 2 : 12;
  const tile = Math.floor((width - side * 2 - gap * (cols - 1)) / cols);
  const thumb = Math.floor((width - 32 - 18) / (tablet ? 6 : 4));
  libraryColsRef.current = libraryCols;
  libraryOpen.current = inLibrary && !peek;
  const libraryPinch = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (event) => libraryOpen.current && event.nativeEvent.touches.length >= 2,
        onPanResponderGrant: (event) => {
          const touches = event.nativeEvent.touches;
          if (touches.length < 2) return;
          const distance = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
          pinchStart.current = distance;
          pinchNow.current = distance;
        },
        onPanResponderMove: (event) => {
          const touches = event.nativeEvent.touches;
          if (touches.length < 2) return;
          pinchNow.current = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
        },
        onPanResponderRelease: () => {
          if (pinchStart.current <= 0 || pinchNow.current <= 0) {
            pinchStart.current = 0;
            pinchNow.current = 0;
            return;
          }
          const scale = pinchNow.current / pinchStart.current;
          const maxCols = width >= 1024 ? 6 : 5;
          if (scale > 1.12) setLibraryCols(Math.max(2, libraryColsRef.current - 1));
          else if (scale < 0.88) setLibraryCols(Math.min(maxCols, libraryColsRef.current + 1));
          pinchStart.current = 0;
          pinchNow.current = 0;
        },
        onPanResponderTerminate: () => {
          pinchStart.current = 0;
          pinchNow.current = 0;
        },
      }),
    [width],
  );
  const hero = Math.min(Math.round(width * (tablet ? 0.92 : 1.42)), Math.round(height * 0.62));

  function add(id: string) {
    const shot = shelf.find((item) => item.id === id);
    if (!shot || shot.held || !canSell) return;
    setTray((current) => {
      const next = (current[id] ?? 0) + 1;
      if (next > shot.stock) return current;
      return { ...current, [id]: next };
    });
  }

  function setQty(id: string, qty: number) {
    setTray((current) => {
      const next = { ...current };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  }

  function clothPhoto(id: string, photo?: string): ImageSourcePropType | null {
    const found = library.find((item) => item.id === id);
    if (found) return found.source;
    if (!photo) return null;
    return remotePhoto(photo);
  }

  function showSection(section: HouseSection, from: "home" | "collection" = "home") {
    setCollectionId(section.collectionId);
    setOnHome(false);
    setBandsOpen(false);
    setBandFilter("all");
    setAlbumFrom(from);
    setQuery("");
  }

  function openShot(shot: Shot) {
    setViewerFrom(page === "wishlist" ? "wishlist" : "gallery");
    setStageZoom(false);
    setFocusId(shot.id);
    setPhotoAt(0);
    setPage("viewer");
  }

  function openCart() {
    setCartFrom(page === "viewer" || page === "profile" ? page : "gallery");
    setPage("cart");
  }

  function openOrder() {
    if (count === 0 || !canSell) return;
    setPage("order");
  }

  function goBack() {
    if (page === "viewer") {
      setPage(viewerFrom === "wishlist" ? "wishlist" : "gallery");
      return;
    }
    if (page === "order") {
      setPage("cart");
      return;
    }
    if (page === "cart") {
      setPage(cartFrom === "viewer" ? "viewer" : cartFrom === "profile" ? "profile" : "gallery");
      return;
    }
    if (page === "wishlist") {
      setPage(menuFrom === "profile" ? "profile" : "gallery");
      return;
    }
    if (page === "slip") {
      setPage("history");
      return;
    }
    if (page === "history") {
      setPage("profile");
      return;
    }
    setPage("gallery");
  }

  function signOut() {
    setPerson(null);
    setSessionPin("");
    setPage("gallery");
    setTray({});
    setWish({});
    setStageZoom(false);
    setPeek(null);
    setDeskOrders([]);
    void FileSystem.deleteAsync(bagFile, { idempotent: true }).catch(() => {});
  }

  function remember(order: PastOrder) {
    if (!person) return;
    const next = [order, ...(orderBook.get(person.id) ?? [])];
    orderBook.set(person.id, next);
    setHistory(next);
    setReading(order);
    void persistOrders();
  }

  async function pullRemoteOrders(rep: Rep) {
    try {
      const response = await fetch(`${houseOrigin()}/api/orders`, { headers: houseHeaders() });
      if (!response.ok) return;
      const body = (await response.json()) as { orders?: DeskOrder[] };
      const remote = (body.orders ?? []).filter((order) => order.salesId === rep.id);
      if (remote.length === 0 && (orderBook.get(rep.id) ?? []).length === 0) return;
      const mapped: PastOrder[] = remote.map((order) => ({
        id: order.id,
        at: Date.parse(order.at) || Date.now(),
        shop: order.shop ?? "",
        buyer: order.buyer,
        address: order.address ?? "",
        pin: order.pin ?? "",
        place: order.place ?? "",
        note: order.note ?? "",
        lines: (order.lines ?? []).map((line) => ({
          id: line.id,
          name: line.name,
          qty: line.qty,
          amount: line.price * line.qty,
          photo: line.photo,
        })),
        total: order.total,
        lat: 0,
        lng: 0,
        deskCode: order.code,
        status: order.status ?? "placed",
      }));
      const merged = [...mapped, ...(orderBook.get(rep.id) ?? [])]
        .filter((order, index, all) => all.findIndex((item) => item.id === order.id) === index)
        .sort((a, b) => b.at - a.at)
        .slice(0, 300);
      orderBook.set(rep.id, merged);
      setHistory(merged);
      setReading((current) => (current ? merged.find((item) => item.id === current.id) ?? current : current));
      void persistOrders();
    } catch {
      /* offline — the local book stays */
    }
  }

  async function tellDesk(order: PastOrder) {
    if (!person) return;
    const desk = await sendFieldOrder({
      id: order.id,
      salesId: person.id,
      salesName: person.name,
      shop: order.shop,
      buyer: order.buyer,
      address: order.address,
      pin: order.pin,
      place: order.place,
      note: order.note,
      lines: order.lines.map((line) => ({
        id: line.id,
        name: line.name,
        qty: line.qty,
        price: line.qty > 0 ? Math.round(line.amount / line.qty) : line.amount,
        photo: line.photo,
      })),
      total: order.total,
      lat: order.lat,
      lng: order.lng,
    });
    if (!desk) return;
    const stamp = (item: PastOrder) => (item.id === order.id ? { ...item, deskCode: desk.code } : item);
    setHistory((current) => {
      const next = current.map(stamp);
      orderBook.set(person.id, next);
      void persistOrders();
      return next;
    });
    setReading((current) => (current ? stamp(current) : current));
  }

  function showPhoto(at: number) {
    setStageZoom(false);
    setPhotoAt(at);
  }

  function toggleWish(id: string) {
    setWish((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  }

  async function enter() {
    const digits = phoneTen(loginPhone);
    const code = pinFour(pin);
    if (!digits) {
      setSignError("Enter a 10-digit mobile number.");
      return;
    }
    if (!code) {
      setSignError("Enter the 4-digit PIN.");
      return;
    }
    const tail = (value: string) => phoneTen(value);

    const remote = await checkLogin(digits, code);
    if (remote) {
      if (remote.role === "super" || remote.role === "admin") {
        setPerson({
          id: remote.id,
          name: remote.name,
          area: remote.area,
          phone: remote.phone ?? "",
          role: remote.role,
          perms: remote.perms,
        });
        setSessionPin(code);
        setPage("desk");
        setSignError(null);
        return;
      }
      if (remote.role === "sales" || remote.role === "user") {
        setPerson({ id: remote.id, name: remote.name, area: remote.area, phone: remote.phone ?? "", role: remote.role, perms: remote.perms });
        setSessionPin(code);
        setHistory(orderBook.get(remote.id) ?? []);
        setPlace(remote.area);
        if (remote.role === "user") {
          setBuyer(remote.name);
          setShop("Bhavani app");
        }
        setSignError(null);
        return;
      }
      setSignError("That phone number and PIN do not match.");
      return;
    }

    // Offline fallback — local demo logins only when the house API is unreachable.
    const local = sales.find((item) => tail(item.phone) === digits);
    if (local) {
      if (phoneTen(local.phone)?.slice(-4) !== code) {
        setSignError("That phone number and PIN do not match.");
        return;
      }
      setPerson({ id: local.id, name: local.name, area: local.area, phone: local.phone, role: "sales" });
      setSessionPin(code);
      setHistory(orderBook.get(local.id) ?? []);
      setPlace(local.area);
      setSignError(null);
      return;
    }
    const desk = deskLogins.find((item) => tail(item.phone) === digits);
    if (desk) {
      if (phoneTen(desk.phone)?.slice(-4) !== code) {
        setSignError("That phone number and PIN do not match.");
        return;
      }
      setPerson(desk);
      setSessionPin(code);
      setPage("desk");
      setSignError(null);
      return;
    }
    setSignError("That phone number and PIN do not match.");
  }

  if (!sessionReady) {
    const pulse = bootPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
    const shimmer = bootPulse.interpolate({ inputRange: [0, 1], outputRange: ["25%", "100%"] });
    return (
      <LinearGradient colors={["#2e0d1b", "#7a1f3f", "#a4552f"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bootRoot}>
        <StatusBar style="light" />
        <View style={[styles.bootBlob, { top: -60, right: -50, backgroundColor: "#e9c46a" }]} pointerEvents="none" />
        <View style={[styles.bootBlob, { bottom: 120, left: -70, backgroundColor: "#f4d58d" }]} pointerEvents="none" />
        <View style={[styles.bootBlob, { top: "30%", left: 40, width: 90, height: 90, backgroundColor: "#e9c46a" }]} pointerEvents="none" />
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <Image source={appLogo} style={styles.bootLogo} />
        </Animated.View>
        <Text style={styles.bootBrand}>Bhavani</Text>
        <Text style={styles.bootSub}>SHREE BHAVANI SARI</Text>
        <View style={styles.bootBar}>
          <Animated.View style={[styles.bootBarFill, { width: shimmer }]} />
        </View>
      </LinearGradient>
    );
  }

  if (updateApk) {
    return (
      <LinearGradient colors={["#2e0d1b", "#7a1f3f", "#a4552f"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bootRoot}>
        <StatusBar style="light" />
        <Image source={appLogo} style={styles.bootLogo} />
        <Text style={styles.bootBrand}>Update available</Text>
        <Text style={styles.bootSub}>A newer version of Bhavani is ready. Download it to continue.</Text>
        <Pressable style={styles.signButton} onPress={() => void Linking.openURL(updateApk)}>
          <Text style={styles.signButtonText}>Download update</Text>
          <Ionicons name="download-outline" size={18} color="#fff" />
        </Pressable>
        <Text style={styles.signHint}>You are on v{APP_VERSION}</Text>
      </LinearGradient>
    );
  }

  if (!person) {
    return (
      <LinearGradient colors={["#2a0c18", "#7a1f3f", "#c47a3a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sign}>
        <StatusBar style="light" />
        <View style={[styles.signBlob, styles.signBlobA]} pointerEvents="none" />
        <View style={[styles.signBlob, styles.signBlobB]} pointerEvents="none" />
        <View style={[styles.signBlob, styles.signBlobC]} pointerEvents="none" />
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={[styles.signScroll, width >= 700 && styles.signScrollTablet, keyboardUp && styles.signScrollKeypad, { paddingBottom: (keyboardUp ? 28 : 40) + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <Image source={appLogo} style={[styles.signLogo, { borderColor: "#f0c869" }]} />
          <Text style={[styles.signKicker, { color: "#f0c869" }, width >= 700 && styles.signCenter]}>Shree Bhavani Sari</Text>
          <Text style={[styles.signHero, { color: "#fff" }, width >= 700 && styles.signCenter]}>Bhavani</Text>
          <Text style={[styles.signCopy, { color: "rgba(255,255,255,0.84)" }, width >= 700 && styles.signCopyTablet]}>Sarees from Surat, shown the way the shop will sell them.</Text>
          <View style={[styles.signCard, width >= 700 && styles.signCardTablet]}>
            <Text style={styles.signLabel}>Mobile number</Text>
            <View style={styles.signField}>
              <Ionicons name="call-outline" size={18} color="#7a1f3f" />
              <TextInput
                value={loginPhone}
                onChangeText={(value) => setLoginPhone(value.replace(/[^\d\s+\-()]/g, ""))}
                keyboardType="phone-pad"
                autoCorrect={false}
                placeholder="98XXX XXXXX"
                placeholderTextColor="#b09a92"
                style={styles.signInput}
              />
            </View>
            <Text style={styles.signLabel}>PIN</Text>
            <View style={styles.signField}>
              <Ionicons name="lock-closed-outline" size={18} color="#7a1f3f" />
              <TextInput
                value={pin}
                onChangeText={(value) => setPin(value.replace(/\D/g, "").slice(0, 4))}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="4 digits"
                placeholderTextColor="#b09a92"
                style={styles.signInput}
              />
            </View>
            {signError ? <Text style={styles.signError}>{signError}</Text> : null}
            <Pressable style={styles.signButton} onPress={() => void enter()}>
              <Text style={styles.signButtonText}>Sign in</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </Pressable>
          </View>
          <Text style={[styles.signHint, { color: "#f0c869" }]}>Demo lines — desk, sales, customer</Text>
          <View style={styles.signChips}>
            <Text style={[styles.signChip, styles.signChipLight]}>98250 10001 · 0001</Text>
            <Text style={[styles.signChip, styles.signChipLight]}>98250 11011 · 1011</Text>
            <Text style={[styles.signChip, styles.signChipLight]}>98765 00001 · 0001</Text>
          </View>
        </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    );
  }

  async function setHold(id: string, held: boolean) {
    if (!canHold) return;
    setLibrary((current) => current.map((item) => (item.id === id ? { ...item, held } : item)));
    try {
      const response = await fetch(`${houseOrigin()}/api/hold`, {
        method: "POST",
        headers: houseHeaders(true),
        body: JSON.stringify({ id, held, by: person?.id }),
      });
      if (!response.ok) throw new Error("hold");
    } catch {
      setLibrary((current) => current.map((item) => (item.id === id ? { ...item, held: !held } : item)));
    }
  }

  async function moveOrder(id: string, status: string) {
    const deciding = status === "placed" || status === "rejected";
    if (!person || (deciding ? !canRep(person, "approve") : !canRep(person, "dispatch"))) {
      return deciding ? "This login does not have the approve permission." : "This login does not have the dispatch permission.";
    }
    const error = await sendOrderStatus(id, status, person.id);
    if (!error) {
      const step = { status, by: person.name, at: new Date().toISOString() };
      setDeskOrders((current) => current.map((order) => (order.id === id ? { ...order, status, activity: [...(order.activity ?? []), step] } : order)));
    }
    return error;
  }

  const cartFor = (id: string) => (canSell && !shelf.find((item) => item.id === id)?.held ? () => add(id) : undefined);
  const openShots = (items: Shot[], id: string) => setPeek(peekOf(shotSlides(items), id));
  const pastSlides = (order: PastOrder) => orderSlides(order.lines, (line) => clothPhoto(line.id, line.photo), (line) => line.amount, (id) => library.find((item) => item.id === id)?.photos.slice(1) ?? []);
  const cartSlides = lines.flatMap((line) => shotSlides([line.shot]).map((slide) => ({ ...slide, id: undefined, note: `× ${line.qty}` })));
  const peekLayer = peek ? (
    <PhotoSlider
      peek={peek}
      noteFor={(slide) => (slide.id && shelf.find((item) => item.id === slide.id)?.held ? "On hold" : undefined)}
      onClose={() => setPeek(null)}
      actions={(slide) => {
        const shot = slide.id ? shelf.find((item) => item.id === slide.id) : undefined;
        if (!shot) return null;
        const qty = tray[shot.id] ?? 0;
        const saved = Boolean(wish[shot.id]);
        return (
          <>
            {canHold ? (
              <IconAction
                icon={shot.held ? "checkmark" : "close"}
                label={shot.held ? "Put on sale" : "Put on hold"}
                on
                tone={shot.held ? "#1f7a4d" : "#9e2b45"}
                onPress={() => void setHold(shot.id, !shot.held)}
              />
            ) : null}
            <IconAction icon={saved ? "heart" : "heart-outline"} label="Favourite" on={saved} onPress={() => toggleWish(shot.id)} />
            {canSell && !shot.held && qty > 0 ? <IconAction icon="remove" label="Remove one" onPress={() => setQty(shot.id, qty - 1)} /> : null}
            {canSell && !shot.held ? (
              <IconAction icon={qty > 0 ? "cart" : "cart-outline"} label="Add to cart" on={qty > 0} badge={qty} onPress={() => add(shot.id)} />
            ) : null}
          </>
        );
      }}
    />
  ) : null;

  if (person.role === "super" || person.role === "admin") {
    return (
      <DeskHouse
        role={person.role}
        name={person.name}
        phone={person.phone}
        perms={person.perms}
        onOut={signOut}
        library={library}
        categories={remoteCategories}
        sections={homeSections}
        orders={deskOrders}
        reached={reached}
        onHold={(id, held) => void setHold(id, held)}
        onMove={moveOrder}
      />
    );
  }

  if (page === "slip" && reading) {
    return (
      <View style={[styles.paper, styles.slipPage, { paddingBottom: insets.bottom }]}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.slipScroll}>
          <View style={styles.slip}>
            <View style={styles.slipHead}>
              <View>
                <Text style={styles.slipKicker}>Order slip</Text>
                <Text style={styles.slipBrand}>Bhavani</Text>
              </View>
              {reading.deskCode ? (
                <View style={styles.slipCode}>
                  <Text style={styles.slipCodeText}>{reading.deskCode}</Text>
                </View>
              ) : null}
            </View>
            <View style={[styles.slipStatus, reading.deskCode ? styles.slipStatusOn : null]}>
              <Ionicons name={reading.deskCode ? "checkmark-circle" : "phone-portrait-outline"} size={14} color={reading.deskCode ? "#2f6b4f" : "#8a6a20"} />
              <Text style={[styles.slipStatusText, reading.deskCode ? styles.slipStatusTextOn : null]}>
                {reading.deskCode ? "The desk has this order" : "Saved on this phone · desk not connected"}
              </Text>
            </View>
            {reading.deskCode ? <DispatchBar status={reading.status} /> : null}
            <View style={styles.slipWho}>
              <Text style={styles.slipWhoName}>{reading.buyer}</Text>
              {reading.shop && reading.shop !== reading.buyer ? <Text style={styles.slipLine}>{reading.shop}</Text> : null}
              {reading.address ? <Text style={styles.slipLine}>{reading.address}</Text> : null}
              <Text style={styles.slipLine}>
                {[reading.pin ? `Pin ${reading.pin}` : "", reading.place].filter(Boolean).join(" · ")}
              </Text>
              {reading.note ? <Text style={styles.slipNote}>{reading.note}</Text> : null}
            </View>
            <View style={styles.slipRule} />
            <OrderCarousel key={reading.id} slides={pastSlides(reading)} onOpen={setPeek} />
            {reading.lines.map((line, lineIndex) => {
              return (
                <View key={`${reading.id}-${lineIndex}`} style={styles.orderShot}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.slipItemName} numberOfLines={2}>{line.name}</Text>
                    <Text style={styles.slipItemMeta}>× {line.qty}</Text>
                  </View>
                  <Text style={styles.slipItemAmt}>{inr(line.amount)}</Text>
                </View>
              );
            })}
            <View style={styles.slipRule} />
            <View style={styles.slipTotalRow}>
              <Text style={styles.slipTotalLabel}>Total</Text>
              <Text style={styles.slipTotalValue}>{inr(reading.total)}</Text>
            </View>
            <Text style={styles.slipWhen}>{writtenAt(reading.at)}</Text>
            {person.name ? <Text style={styles.slipBy}>{person.name} wrote this</Text> : null}
          </View>
        </ScrollView>
        <Pressable style={styles.maroon} onPress={() => setPage("history")}>
          <Text style={styles.maroonText}>Order history</Text>
        </Pressable>
        <Pressable onPress={() => setPage("gallery")}>
          <Text style={styles.slipBack}>Back to the gallery</Text>
        </Pressable>
        {peekLayer}
      </View>
    );
  }

  if (page === "cart") {
    return (
      <View style={styles.paper}>
        {peekLayer}
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.pad, { paddingBottom: 48 + insets.bottom }]}>
          <Text style={styles.kicker}>{person.role === "user" ? "Your bag" : "For this client"}</Text>
          <Text style={styles.pageTitle}>Cart</Text>
          {lines.length === 0 ? (
            <Text style={styles.orderLede}>Nothing in the cart. Open a cloth and tap Add to cart.</Text>
          ) : (
            lines.map((line) => (
              <View key={line.shot.id} style={styles.line}>
                <Pressable onPress={() => setPeek(peekOf(cartSlides, line.shot.id))}>
                  <Image source={line.shot.source} style={styles.thumb} resizeMode="contain" />
                </Pressable>
                <View style={styles.lineCopy}>
                  {line.shot.brand ? <Text style={styles.brandLine}>{line.shot.brand}</Text> : null}
                  <Text style={styles.lineName}>{line.shot.name}</Text>
                  <Text style={styles.muted}>
                    {line.shot.fabric} · {inr(line.shot.price)}
                  </Text>
                </View>
                <View style={styles.stepper}>
                  <Pressable onPress={() => setQty(line.shot.id, line.qty - 1)}>
                    <Text style={styles.stepMark}>−</Text>
                  </Pressable>
                  <Text style={styles.stepQty}>{line.qty}</Text>
                  <Pressable onPress={() => add(line.shot.id)}>
                    <Text style={styles.stepMark}>+</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
          <View style={styles.totalRow}>
            <Text style={styles.muted}>Cart total</Text>
            <Text style={styles.total}>{inr(total)}</Text>
          </View>
          <Pressable style={[styles.maroon, count === 0 && styles.off]} disabled={count === 0} onPress={openOrder}>
            <Text style={styles.maroonText}>Place order</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  if (page === "order") {
    const fullAddress = [address.trim(), place.trim(), city.trim(), postcode.trim() && `Pin ${postcode.trim()}`].filter(Boolean).join(", ");
    return (
      <KeyboardAvoidingView style={styles.store} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {peekLayer}
        <StatusBar style="dark" />
        <View style={styles.navyBar}>
          <Pressable onPress={goBack} hitSlop={12} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#7a1f3f" />
          </Pressable>
          <Text style={styles.wishTitle}>Order</Text>
          <Text style={styles.wishCount}>{count}</Text>
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.orderPad, { paddingBottom: 36 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <Text style={styles.orderLede}>
            {person.role === "user"
              ? "Confirm your delivery address. The house packs and dispatches once the order is in."
              : "Write the client and the full address. Use this location fills the street, area, city, and pin."}
          </Text>
          <OrderCarousel slides={cartSlides} height={220} onOpen={setPeek} />
          <View style={styles.signCard}>
            <Text style={styles.signLabel}>{person.role === "user" ? "Deliver to" : "Client"}</Text>
            {person.role === "user" ? (
              <Text style={styles.lineName}>{person.name}{person.phone ? ` · ${person.phone}` : ""}</Text>
            ) : (
              <>
                <Field label="Name" value={buyer} onChange={setBuyer} />
                <Field label="Shop" value={shop} onChange={setShop} />
              </>
            )}
            <Text style={[styles.signLabel, { marginTop: 8 }]}>Address</Text>
            <Field label="Street, building" value={address} onChange={setAddress} multiline />
            <Field label="Area" value={place} onChange={setPlace} />
            <Field label="City" value={city} onChange={setCity} />
            <Field label="Pin code" value={postcode || (locating ? "Fetching…" : "")} onChange={() => undefined} keyboard="number-pad" locked />
            <Pressable style={styles.fetchBtn} disabled={locating} onPress={() => void loadPlace()}>
              <Text style={styles.fetchBtnText}>{locating ? "Finding this place…" : postcode ? "Pin fetched · locked" : "Fetch pin from this place"}</Text>
            </Pressable>
            {locNote ? <Text style={styles.locNote}>{locNote}</Text> : null}
            <Field label="Note for the house" value={note} onChange={setNote} multiline />
          </View>
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <View style={styles.signCard}>
            <Text style={styles.signLabel}>Your pieces</Text>
            {lines.map((line) => (
              <View key={line.shot.id} style={styles.line}>
                <Pressable onPress={() => setPeek(peekOf(cartSlides, line.shot.id))}>
                  <Image source={line.shot.source} style={styles.thumb} resizeMode="contain" />
                </Pressable>
                <View style={styles.lineCopy}>
                  <Text style={styles.lineName}>{line.shot.name}</Text>
                  <Text style={styles.muted}>
                    {line.qty} × {inr(line.shot.price)}
                  </Text>
                </View>
                <Text style={styles.stepQty}>{inr(line.shot.price * line.qty)}</Text>
              </View>
            ))}
            <View style={styles.totalRow}>
              <Text style={styles.muted}>Wholesale</Text>
              <Text style={styles.total}>{inr(total)}</Text>
            </View>
          </View>
          <Pressable
            style={[styles.signButton, count === 0 && styles.off]}
            disabled={count === 0}
            onPress={() => {
              if (!canRep(person, "order")) {
                setFormError("This login cannot write orders. Ask the desk for order access.");
                return;
              }
              const deliverBuyer = person.role === "user" ? person.name : buyer.trim();
              const deliverShop = person.role === "user" ? person.name : shop.trim() || buyer.trim();
              if (!deliverBuyer || !address.trim() || !place.trim() || !city.trim() || postcode.trim().length < 6) {
                setFormError("Fill the name, street, area, city, and a 6-digit pin.");
                return;
              }
              setFormError(null);
              const saved = {
                id: `ord-${Date.now()}`,
                at: Date.now(),
                shop: deliverShop,
                buyer: deliverBuyer,
                address: fullAddress,
                pin: postcode,
                place: [place.trim(), city.trim()].filter(Boolean).join(", "),
                note: note.trim(),
                lines: lines.map((line) => ({
                  id: line.shot.id,
                  name: line.shot.name,
                  qty: line.qty,
                  amount: line.shot.price * line.qty,
                  photo: sourceUri(line.shot.source),
                })),
                total,
                lat: spot?.lat ?? 0,
                lng: spot?.lng ?? 0,
              };
              remember(saved);
              void tellDesk(saved);
              setTray({});
              setBuyer("");
              setAddress("");
              setPostcode("");
              setPlace("");
              setCity("");
              setLocNote(null);
              setNote("");
              setPage("slip");
            }}
          >
            <Text style={styles.signButtonText}>{person.role === "user" ? "Place my order" : "Place this order"}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  if (page === "profile") {
    return (
      <KeyboardAvoidingView style={styles.store} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <StatusBar style="dark" />
        <View style={styles.navyBar}>
          <Pressable onPress={goBack} hitSlop={12} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#7a1f3f" />
          </Pressable>
          <Text style={styles.wishTitle}>Account</Text>
          <Pressable onPress={signOut} hitSlop={8}>
            <Text style={styles.wishCount}>Out</Text>
          </Pressable>
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.orderPad, { paddingBottom: 36 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <View style={styles.profileHero}>
            <View style={styles.avatarLg}>
              <Text style={styles.avatarLgText}>{person.name.slice(0, 1)}</Text>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileName}>{person.name}</Text>
              <Text style={styles.muted}>{person.phone || `ID ${person.id}`}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>{person.role === "user" ? "Customer" : "Sales"}</Text>
              </View>
            </View>
          </View>
          <View style={styles.statRow}>
            <Pressable style={styles.stat} onPress={() => setPage("history")}>
              <Text style={styles.statNum}>{history.length}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </Pressable>
            <Pressable
              style={styles.stat}
              onPress={() => {
                setMenuFrom("profile");
                setPage("wishlist");
              }}
            >
              <Text style={styles.statNum}>{wishCount}</Text>
              <Text style={styles.statLabel}>Wishlist</Text>
            </Pressable>
            <Pressable style={styles.stat} onPress={openCart}>
              <Text style={styles.statNum}>{count}</Text>
              <Text style={styles.statLabel}>Cart</Text>
            </Pressable>
          </View>
          <View style={styles.signCard}>
            <Text style={styles.signLabel}>Delivery details</Text>
            <Field
              label="Phone · required"
              value={profilePhone}
              onChange={(value) => setProfilePhone(value.replace(/[^\d\s+\-()]/g, ""))}
              keyboard="number-pad"
            />
            <Field label="Area · required" value={profileArea} onChange={setProfileArea} />
            {profileNote ? <Text style={profileNote === "Saved." ? styles.locNote : styles.formError}>{profileNote}</Text> : null}
            <Pressable
              style={styles.signButton}
              onPress={() => {
                const ten = phoneTen(profilePhone);
                if (!ten || !profileArea.trim()) {
                  setProfileNote("Enter a 10-digit phone and the area.");
                  return;
                }
                setPerson({ ...person, phone: phoneShow(ten), area: profileArea.trim() });
                setPlace((current) => current || profileArea.trim());
                setProfileNote("Saved.");
              }}
            >
              <Text style={styles.signButtonText}>Save</Text>
            </Pressable>
          </View>
          <View style={styles.menuCard}>
            {fieldDispatcher || fieldApprover ? (
              <Pressable style={styles.menuRow} onPress={() => setPage("dispatch")}>
                <Ionicons name="car-outline" size={18} color="#7a1f3f" style={{ marginRight: 10 }} />
                <Text style={styles.menuText}>{fieldApprover ? "Approve orders" : "Dispatch orders"}</Text>
                <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
              </Pressable>
            ) : null}
            <Pressable style={styles.menuRow} onPress={() => setPage("history")}>
              <Ionicons name="receipt-outline" size={18} color="#7a1f3f" style={{ marginRight: 10 }} />
              <Text style={styles.menuText}>Order history</Text>
              <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
            </Pressable>
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                setMenuFrom("profile");
                setPage("wishlist");
              }}
            >
              <Ionicons name="heart-outline" size={18} color="#7a1f3f" style={{ marginRight: 10 }} />
              <Text style={styles.menuText}>Wishlist</Text>
              <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
            </Pressable>
            <Pressable style={[styles.menuRow, styles.menuLast]} onPress={openCart}>
              <Ionicons name="bag-handle-outline" size={18} color="#7a1f3f" style={{ marginRight: 10 }} />
              <Text style={styles.menuText}>Cart</Text>
              <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
            </Pressable>
            <View style={[styles.menuRow, styles.menuLast, { pointerEvents: "none" }]}>
              <Ionicons name="information-circle-outline" size={18} color="#8d736c" style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: "#8d736c" }]}>Version {APP_VERSION}</Text>
            </View>
          </View>
          <Pressable style={styles.signOutBtn} onPress={signOut}>
            <Ionicons name="log-out-outline" size={18} color="#9e2b45" />
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  if (page === "dispatch" && (fieldDispatcher || fieldApprover)) {
    return (
      <View style={styles.store}>
        <StatusBar style="dark" />
        <View style={styles.navyBar}>
          <Pressable onPress={goBack} hitSlop={12} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#7a1f3f" />
          </Pressable>
          <Text style={styles.wishTitle}>{fieldApprover && !fieldDispatcher ? "Approve" : "Dispatch"}</Text>
          <Text style={styles.wishCount}>{deskOrders.filter((order) => order.status === "review" || order.status === "placed" || order.status === "packed" || !order.status).length}</Text>
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.orderPad, { paddingBottom: 36 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <OrderBook orders={deskOrders} library={library} onPeek={setPeek} onMove={fieldDispatcher ? moveOrder : undefined} onDecide={fieldApprover ? moveOrder : undefined} />
        </ScrollView>
        {peekLayer}
      </View>
    );
  }

  if (page === "history") {
    return (
      <View style={styles.paper}>
        {peekLayer}
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.historyPad, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.lookHead}>
          <View>
            <Text style={styles.kicker}>{person.name}</Text>
            <Text style={styles.pageTitle}>Orders</Text>
          </View>
        </View>
        <Text style={styles.lede}>
          {history.length === 0
            ? "Orders you write for a shop show up here."
            : `${history.length} written from this phone.`}
        </Text>
        {history.map((order) => (
          <Pressable
            key={order.id}
            style={styles.histCard}
            onPress={() => {
              setReading(order);
              setPage("slip");
            }}
          >
            <Text style={styles.histShop}>{order.buyer || order.shop}</Text>
            <Text style={styles.histMeta}>
              {[order.pin ? `Pin ${order.pin}` : "", order.address, order.place].filter(Boolean).join(" · ")}
            </Text>
            <Text style={styles.histMeta}>{writtenAt(order.at)}</Text>
            {order.deskCode ? <StatusChip status={order.status} /> : null}
            <View style={styles.orderShotRow}>
              {order.lines.map((line, lineIndex) => {
                const photo = clothPhoto(line.id, line.photo);
                return (
                  <OrderThumb
                    key={`${order.id}-${lineIndex}`}
                    photo={photo}
                    name={`${line.name} × ${line.qty}`}
                    onOpen={() => setPeek(peekOf(pastSlides(order), String(lineIndex)))}
                  />
                );
              })}
            </View>
            <Text style={styles.histTotal}>{inr(order.total)}</Text>
          </Pressable>
        ))}
        </ScrollView>
      </View>
    );
  }

  if (page === "wishlist") {
    return (
      <View style={styles.store}>
        {peekLayer}
        <StatusBar style="dark" />
        <View style={styles.navyBar}>
          <Pressable onPress={goBack} hitSlop={12} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#7a1f3f" />
          </Pressable>
          <Text style={styles.wishTitle}>Wishlist</Text>
          <Text style={styles.wishCount}>{wished.length}</Text>
        </View>
        <FlatList
          style={styles.fill}
          key={cols === 2 ? "wishlist" : `wishlist-${cols}`}
          data={wished}
          keyExtractor={(item) => item.id}
          numColumns={cols}
          columnWrapperStyle={[styles.gridRow, tablet && styles.gridRowTablet]}
          contentContainerStyle={[styles.grid, { paddingBottom: 110 + insets.bottom }]}
          ListEmptyComponent={
            <View style={styles.wishEmpty}>
              <Text style={styles.wishEmptyTitle}>Nothing saved yet</Text>
              <Text style={styles.wishEmptyCopy}>Tap the heart on a saree. It stays here for this visit.</Text>
              <Pressable style={[styles.addBtn, styles.wishGo]} onPress={() => setPage("gallery")}>
                <Text style={styles.addBtnText}>Back to the shop</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <ClothCard
              item={item}
              tile={tile}
              saved
              qty={tray[item.id] ?? 0}
              onLess={() => setQty(item.id, (tray[item.id] ?? 0) - 1)}
              onOpen={() => openShot(item)}
              onPeek={() => openShots(wished, item.id)}
              onWish={() => toggleWish(item.id)}
              onAdd={cartFor(item.id)}
            />
          )}
        />
        {wished.length > 0 ? (
          <View style={[styles.shopBar, { bottom: 14 + insets.bottom }]}>
            <Pressable style={styles.shopTab} onPress={() => setPage("gallery")}>
              <Ionicons name="home-outline" size={22} color="#8d736c" />
              <Text style={styles.shopTabText}>Shop</Text>
            </Pressable>
            <Pressable style={styles.shopTab} onPress={openCart}>
              <Ionicons name="bag-handle" size={22} color="#7a1f3f" />
              <Text style={[styles.shopTabText, styles.tabOn]}>{count > 0 ? `Bag · ${inr(total)}` : "Bag"}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  if (page === "viewer" && focus) {
    const shot = focus;
    const media = shotSlides([shot]);
    const at = Math.min(photoAt, Math.max(media.length - 1, 0));
    const current = media[at];
    const off = shot.mrp > shot.price ? Math.round((1 - shot.price / shot.mrp) * 100) : 0;
    const saved = Boolean(wish[shot.id]);
    const others = shelf.filter((item) => item.collectionId === shot.collectionId && item.id !== shot.id);
    const siblings = viewerFrom === "wishlist" ? wished : gridData.some((item) => item.id === shot.id) ? gridData : shelf.filter((item) => item.collectionId === shot.collectionId);
    const spotAt = siblings.findIndex((item) => item.id === shot.id);
    const many = media.length > 1;
    const range = autoCatalog(rangeOf(shot));
    const mark = highlightOf(shot);
    const stepViewer = (dir: number) => {
      if (many && media[at + dir]) {
        showPhoto(at + dir);
        return;
      }
      const next = siblings[spotAt + dir];
      if (spotAt >= 0 && next) {
        setFocusId(next.id);
        showPhoto(dir < 0 ? Math.max(0, shotSlides([next]).length - 1) : 0);
      }
    };
    const openZoom = () => {
      setStageZoom(false);
      setPeek(peekOf(spotAt >= 0 ? shotSlides(siblings) : media, current.key));
    };
    const canBack = at > 0 || spotAt > 0;
    const canNext = at < media.length - 1 || (spotAt >= 0 && spotAt < siblings.length - 1);
    const navCount = canBack || canNext ? 3 : 1;
    return (
      <View style={styles.product}>
        <StatusBar style="dark" />
        <View style={[styles.productTop, { paddingTop: Math.max(insets.top, 28) + 4, paddingBottom: 6 }]}>
          <BackButton onPress={goBack} />
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <Pressable style={styles.zoomChip} onPress={openZoom} accessibilityLabel="Zoom">
              <Ionicons name="scan-outline" size={16} color="#fff" />
              <Text style={styles.zoomChipText}>Zoom</Text>
            </Pressable>
            <Pressable style={styles.heartHit} onPress={() => toggleWish(shot.id)} accessibilityLabel="Favourite">
              <Ionicons name={saved ? "heart" : "heart-outline"} size={22} color={saved ? "#7a1f3f" : "#38221e"} />
            </Pressable>
          </View>
        </View>
        <ScrollView style={styles.productScroll} contentContainerStyle={styles.productBody} nestedScrollEnabled scrollEnabled={!stageZoom}>
          <View style={styles.stage}>
            {current.video ? (
              peek ? <View style={{ width, height: hero, backgroundColor: "#000" }} /> : <ClothVideo key={current.key} uri={current.video} width={width} height={hero} />
            ) : (
              <ZoomPhoto
                key={`${current.key}-${peek ? "away" : "here"}`}
                source={current.source}
                width={width}
                height={hero}
                background="#fff"
                inline
                onTap={openZoom}
                onSwipe={stepViewer}
                onZoom={setStageZoom}
              />
            )}
          </View>
          {navCount > 1 ? (
            <View style={{ paddingTop: 10 }}>
              <StepArrows
                at={!canBack ? 0 : !canNext ? 2 : 1}
                count={navCount}
                onStep={stepViewer}
                label={many ? `${at + 1} / ${media.length}` : `${spotAt + 1} / ${siblings.length}`}
              />
            </View>
          ) : null}
          {many ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
              {media.map((item, photoIndex) => (
                <Pressable key={`${item.key}-thumb`} onPress={() => showPhoto(photoIndex)} onLongPress={() => setPeek({ slides: media, at: photoIndex })}>
                  <Image
                    source={item.source}
                    resizeMode="contain"
                    style={[styles.thumbPhoto, { width: thumb, height: thumb }, photoIndex === at && styles.thumbOn]}
                  />
                  {item.video ? <PlayMark small /> : null}
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.productCopy}>
            <Text style={styles.brandLine} numberOfLines={1}>{shot.collectionName}</Text>
            <Text style={styles.viewerName}>{shot.name}</Text>
            <View style={styles.priceRow}>
              <Text style={styles.viewerPrice}>{inr(shot.price)}</Text>
              {off > 0 ? <Text style={styles.mrp}>{inr(shot.mrp)}</Text> : null}
              {off > 0 ? <Text style={styles.offTag}>{off}% off</Text> : null}
            </View>
            <View style={styles.factRow}>
              {mark ? <Text style={[styles.fact, { backgroundColor: "#b5651d", borderColor: "#b5651d", color: "#fff", fontWeight: "800" }]}>{shot.rank ? `★ ${mark}` : mark}</Text> : null}
              {isPremium(shot) ? <Text style={[styles.fact, styles.premiumFact]}>★ Premium</Text> : range ? <Text style={[styles.fact, { color: range.ground, borderColor: range.ground, fontWeight: "700" }]}>{range.name}</Text> : null}
              {shot.held ? <Text style={[styles.fact, { backgroundColor: "#9e2b45", color: "#fff" }]}>On hold</Text> : null}
              <Text style={styles.fact}>{shot.fabric}</Text>
              <Text style={styles.fact}>{shot.stock} in stock</Text>
              {shot.photos.length > 1 ? <Text style={styles.fact}>{shot.photos.length} photos</Text> : null}
              {shot.videos.length > 0 ? <Text style={styles.fact}>{shot.videos.length} video{shot.videos.length > 1 ? "s" : ""}</Text> : null}
            </View>
            {canHold ? <HoldSignal held={shot.held} onHold={(held) => void setHold(shot.id, held)} /> : null}
            <ClothActions
              sources={shareable(shot)}
              hasVideo={shot.videos.length > 0}
              name={shot.name}
              price={shot.price}
              mrp={shot.mrp}
              canShare={canRep(person, "share")}
              canDownload={canRep(person, "download")}
            />
            {others.length > 0 ? (
              <View>
                <Text style={styles.moreLabel} numberOfLines={1}>More in {shot.collectionName}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.dealRail, tablet && styles.dealRailTablet]}>
                  {others.slice(0, 8).map((item) => (
                    <ClothCard
                      key={item.id}
                      item={item}
                      tile={Math.floor((width - 48) / 2.3)}
                      saved={Boolean(wish[item.id])}
                      qty={tray[item.id] ?? 0}
              onLess={() => setQty(item.id, (tray[item.id] ?? 0) - 1)}
                      onOpen={() => openShot(item)}
                      onPeek={() => openShots(others, item.id)}
                      onWish={() => toggleWish(item.id)}
                      onAdd={cartFor(item.id)}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </View>
        </ScrollView>
        <View style={[styles.buyBar, { paddingBottom: 14 + insets.bottom }]}>
          <Pressable style={[styles.wishBtn, saved && styles.wishBtnOn]} onPress={() => toggleWish(shot.id)}>
            <Ionicons name={saved ? "heart" : "heart-outline"} size={18} color={saved ? "#7a1f3f" : "#38221e"} />
            <Text style={[styles.wishBtnText, saved && styles.wishBtnTextOn]}>{saved ? "Saved" : "Wishlist"}</Text>
          </Pressable>
          {!canSell || shot.held ? null : (tray[shot.id] ?? 0) > 0 ? (
            <View style={[styles.cartBtn, styles.qtyBar]}>
              <Pressable onPress={() => setQty(shot.id, (tray[shot.id] ?? 0) - 1)} hitSlop={10}>
                <Ionicons name="remove" size={22} color="#fff" />
              </Pressable>
              <Text style={styles.cartBtnText}>{tray[shot.id]}</Text>
              <Pressable onPress={() => add(shot.id)} hitSlop={10}>
                <Ionicons name="add" size={24} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <Pressable style={styles.cartBtn} onPress={() => add(shot.id)}>
              <Text style={styles.cartBtnText}>Add to cart</Text>
            </Pressable>
          )}
        </View>
        {count > 0 ? (
          <Pressable style={[styles.orderLink, { paddingBottom: 12 + insets.bottom }]} onPress={openCart}>
            <Text style={styles.orderLinkText}>
              Cart · {count} · {inr(total)}
            </Text>
          </Pressable>
        ) : null}
        {peekLayer}
      </View>
    );
  }

  const deal = Math.floor((width - 32) / (width >= 1024 ? 4.2 : width >= 700 ? 3.25 : 2.15));
  const sectionLook = (section: HouseSection) => {
    const font = section.font ?? "serif";
    return {
      color: section.color || "#7a1f3f",
      fontFamily: font === "sans" ? undefined : serif,
      fontStyle: font === "italic" ? ("italic" as const) : ("normal" as const),
      fontWeight: font === "sans" || font === "display" ? ("800" as const) : ("600" as const),
      letterSpacing: font === "display" ? 2.2 : 0.4,
      textTransform: font === "display" ? ("uppercase" as const) : ("none" as const),
    };
  };

  const sectionBand = (section: HouseSection, index: number) => {
    const shots = shelf
      .filter((item) => inCatalog(item, section.collectionId))
      .sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u")))
      .sort(catalogOrder(section.collectionId));
    const bannerPhoto = section.photo
      ? ({ uri: section.photo.startsWith("http") ? section.photo : `${houseOrigin()}${section.photo}` } as ImageSourcePropType)
      : shots[0]?.source;
    if (!bannerPhoto && shots.length === 0) return null;
    const layout = section.collectionId === TOP_ID ? 9 : index % 3;
    const quadCols = width >= 1024 ? 4 : width >= 700 ? 3 : 2;
    const quadPad = width >= 700 ? 24 : 16;
    const quadGap = width >= 700 ? 12 : 10;
    const tileW = (width - quadPad * 2 - quadGap * (quadCols - 1)) / quadCols;
    return (
      <View key={section.id}>
        <View style={[styles.titleRow, tablet && styles.titleRowTablet]}>
          <View style={styles.titleRule} />
          <Text style={[styles.blockTitle, sectionLook(section)]}>{section.title}</Text>
          <View style={styles.titleRule} />
        </View>
        {layout === 9 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.dealRail, tablet && styles.dealRailTablet]}>
            {shots.slice(0, 10).map((shot) => (
              <ClothCard
                key={shot.id}
                item={shot}
                tile={deal}
                saved={Boolean(wish[shot.id])}
                qty={tray[shot.id] ?? 0}
                onLess={() => setQty(shot.id, (tray[shot.id] ?? 0) - 1)}
                onOpen={() => openShot(shot)}
                onPeek={() => openShots(shots, shot.id)}
                onWish={() => toggleWish(shot.id)}
                onAdd={cartFor(shot.id)}
              />
            ))}
          </ScrollView>
        ) : layout === 0 ? (
          <>
            <View style={[styles.banner, width >= 700 && styles.bannerTablet]}>
              <Pressable style={{ flex: 1, backgroundColor: "#f4f1ec" }} onPress={() => showSection(section)}>
                {bannerPhoto ? <Image source={bannerPhoto} resizeMode="contain" style={styles.photoFit} /> : null}
              </Pressable>
              <Pressable style={styles.bannerCopy} onPress={() => showSection(section)}>
                <Text style={[styles.bannerTitle, sectionLook(section), { flex: 1, fontSize: 22, color: "#f0c869" }]} numberOfLines={1}>{section.title}</Text>
                <View style={[styles.shopNowPill, { marginTop: 0 }]}>
                  <Text style={styles.shopNowText}>Shop now</Text>
                </View>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.dealRail, tablet && styles.dealRailTablet]}>
              {shots.slice(0, 8).map((shot) => (
                <ClothCard
                  key={shot.id}
                  item={shot}
                  tile={deal}
                  saved={Boolean(wish[shot.id])}
                  qty={tray[shot.id] ?? 0}
                  onLess={() => setQty(shot.id, (tray[shot.id] ?? 0) - 1)}
                  onOpen={() => showSection(section)}
                  showPeek={false}
                  onWish={() => toggleWish(shot.id)}
                  onAdd={cartFor(shot.id)}
                />
              ))}
            </ScrollView>
          </>
        ) : layout === 2 && shots.length >= 3 ? (
          <View style={[styles.mosaic, tablet && styles.mosaicTablet]}>
            <View style={styles.mosaicBig}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => showSection(section)}>
                <View style={[StyleSheet.absoluteFill, styles.photoWell, { bottom: 36 }]}>
                  <Image source={shots[0].source} resizeMode="contain" style={styles.photoFit} />
                </View>
              </Pressable>
              <Pressable style={styles.mosaicHit} onPress={() => showSection(section)}>
                <Text style={styles.mosaicLabel} numberOfLines={1}>{shots[0].collectionName}</Text>
              </Pressable>
            </View>
            <View style={styles.mosaicSide}>
              {shots.slice(1, 3).map((shot) => (
                <View key={shot.id} style={styles.mosaicSmall}>
                  <Pressable style={StyleSheet.absoluteFill} onPress={() => showSection(section)}>
                    <View style={[StyleSheet.absoluteFill, styles.photoWell, { bottom: 36 }]}>
                      <Image source={shot.source} resizeMode="contain" style={styles.photoFit} />
                    </View>
                  </Pressable>
                  <Pressable style={styles.mosaicHit} onPress={() => showSection(section)}>
                    <Text style={styles.mosaicLabel} numberOfLines={1}>{shot.name}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={[styles.quad, tablet && styles.quadTablet]}>
            {shots.slice(0, quadCols * 2).map((shot) => (
              <View key={shot.id} style={[styles.quadTile, { width: tileW, height: Math.round(tileW * 1.5) }]}>
                <Pressable style={StyleSheet.absoluteFill} onPress={() => showSection(section)}>
                  <View style={[StyleSheet.absoluteFill, styles.photoWell, { bottom: 36 }]}>
                    <Image source={shot.source} resizeMode="contain" style={styles.photoFit} />
                  </View>
                </Pressable>
                <Pressable style={styles.quadChip} onPress={() => showSection(section)}>
                  <Text style={styles.quadLabel} numberOfLines={1}>
                    {shot.name}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <Pressable style={styles.viewAll} onPress={() => showSection(section)}>
          <Text style={styles.viewAllText}>View all</Text>
          <Ionicons name="arrow-forward" size={16} color="#7a1f3f" />
        </Pressable>
      </View>
    );
  };

  const filled = homeSections.filter((section) => shelf.some((item) => inCatalog(item, section.collectionId)));
  const bands: HouseSection[] = filled.length > 0
    ? homeSections
    : albums.filter((album) => album.cover && !autoCatalog(album.id)).slice(0, 4).map((album) => ({ id: album.id, title: album.name, collectionId: album.id }));
  const autoBand = (id: string, title: string, color: string): HouseSection[] =>
    shelf.some((item) => inCatalog(item, id)) && !bands.some((section) => section.collectionId === id) ? [{ id, title, collectionId: id, color }] : [];
  const topBand = autoBand(TOP_ID, "★ Most Sold", "#b5651d");
  const homeBands: HouseSection[] = [
    ...bands,
    ...autoBand(PREMIUM_ID, "★ Premium", "#9a6b12"),
    ...autoBand(LOW_ID, "Low Range", "#2f6b4f"),
    ...autoBand(MEDIUM_ID, "Medium Range", "#6b3f7a"),
  ];

  const trendSections = (() => {
    const flagged = filled.filter((item) => item.trending);
    if (flagged.length > 0) return flagged;
    const guess = filled.find((item) => /trend/i.test(item.title)) ?? filled[1] ?? filled[0] ?? bands[0];
    return guess ? [guess] : [];
  })();

  return (
    <View style={styles.store} {...(inLibrary ? libraryPinch.panHandlers : {})}>
      <StatusBar style="light" />
      <FlatList
        key={inLibrary ? `library-${cols}` : cols === 2 ? "gallery" : `gallery-${cols}`}
        data={cells}
        keyExtractor={(cell) => cell.key}
        numColumns={cols}
        columnWrapperStyle={cells.length > 1 ? (inLibrary ? styles.libraryRow : [styles.gridRow, tablet && styles.gridRowTablet]) : undefined}
        contentContainerStyle={[inLibrary ? styles.libraryGrid : styles.grid, keyboardUp && styles.gridKeypad]}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
        maxToRenderPerBatch={6}
        windowSize={7}
        initialNumToRender={6}
        updateCellsBatchingPeriod={30}
        ListEmptyComponent={
          (onHome || bandsOpen) && !needle ? undefined : (
            <Text style={styles.emptyAlbum}>
              {needle ? "No cloth matches that search." : activeAuto ? `Nothing in ${activeAuto.name} yet. ${activeAuto.note}` : "Nothing in this section yet. Upload a photo from the computer and it shows here."}
            </Text>
          )
        }
        ListHeaderComponent={
          <View>
            <LinearGradient colors={["#3a1020", "#7a1f3f", "#9a3d4a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.jewelHead}>
              <View style={styles.brandLockup}>
                <Image source={appLogo} style={[styles.brandLogo, { borderColor: "#f0c869" }]} />
                <View>
                  <Text style={styles.jewelMark}>Bhavani</Text>
                  <Text style={styles.jewelSub}>Shree Bhavani Sari</Text>
                </View>
              </View>
              <View style={styles.navyIcons}>
                {fieldDispatcher || fieldApprover ? (
                  <Pressable onPress={() => setPage("dispatch")} hitSlop={8} style={styles.jewelIcon} accessibilityLabel="Orders">
                    <Ionicons name="car-outline" size={20} color="#fff" />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => setPage("wishlist")} hitSlop={8} style={styles.jewelIcon}>
                  <Ionicons name={wishCount > 0 ? "heart" : "heart-outline"} size={20} color="#fff" />
                </Pressable>
                <Pressable onPress={openCart} hitSlop={8} style={styles.jewelIcon}>
                  <Ionicons name="bag-handle-outline" size={20} color="#fff" />
                  {count > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{count}</Text>
                    </View>
                  ) : null}
                </Pressable>
              </View>
            </LinearGradient>
            <View style={styles.searchWrap}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={16} color="#7a1f3f" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="What are you looking for?"
                  placeholderTextColor="#9a9a9a"
                  style={styles.searchInput}
                  returnKeyType="search"
                />
              </View>
            </View>
            {reached === false ? (
              <Text style={styles.emptyAlbum}>Same Wi-Fi as the computer. Photos from the desk show here as soon as this phone reaches it.</Text>
            ) : null}
            {needle ? (
              <Text style={[styles.blockTitle, tablet && styles.blockTitleTablet]}>SEARCH</Text>
            ) : onHome ? (
              <>
                <Text style={[styles.railLabel, tablet && styles.railLabelTablet]}>Saree categories</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.albums, tablet && styles.albumsTablet]}>
                  {albums.map((album, at) => {
                    const ring = ["#7a1f3f", "#b98d2f", "#3f6b4f", "#3d5a80", "#8a4b6b", "#b5651d"][at % 6];
                    return (
                      <Pressable
                        key={album.id}
                        onPress={() => {
                          setFilter(album.kind);
                          setCollectionId(album.id);
                          setOnHome(false);
                          setBandsOpen(false);
                          setAlbumFrom("home");
                          setQuery("");
                        }}
                      >
                        {AUTO_ICON[album.id] ? (
                          <View style={[styles.album, styles.premiumAlbum, album.id !== PREMIUM_ID && { backgroundColor: album.ground, borderColor: album.ground }]}>
                            <Ionicons name={AUTO_ICON[album.id]} size={28} color={album.id === PREMIUM_ID ? "#f0c869" : "#fff"} />
                          </View>
                        ) : album.cover ? (
                          <View style={[styles.album, { borderColor: ring }]}>
                            <Image source={album.cover.source} resizeMode="contain" style={styles.albumPhoto} />
                          </View>
                        ) : (
                          <View style={[styles.album, { backgroundColor: album.ground, borderColor: ring }]} />
                        )}
                        <Text style={styles.albumName} numberOfLines={2}>
                          {album.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {catalogBusy
                  ? [0, 1].map((index) => <SkeletonBand key={index} tile={deal} />)
                  : [...topBand.map((section) => sectionBand(section, 0)), ...homeBands.map((section, index) => sectionBand(section, index))]}
              </>
            ) : bandsOpen ? (
              bandFilter === "trending" ? (
                <>
                  {[...topBand, ...trendSections].map((section, index) => sectionBand(section, index))}
                </>
              ) : (
              <>
                <View style={styles.libraryHead}>
                  <Text style={styles.libraryKicker}>Collections</Text>
                  <Text style={styles.libraryTitle}>{libraryMode ? `All photos · ${librarySlides.length}` : "Collections"}</Text>
                  <View style={styles.modeToggle}>
                    <Pressable style={[styles.modeBtn, libraryMode && styles.modeBtnOn]} onPress={() => setLibraryMode(true)}>
                      <Ionicons name="images-outline" size={15} color={libraryMode ? "#fff" : "#7a1f3f"} />
                      <Text style={[styles.modeBtnText, libraryMode && styles.modeBtnTextOn]}>Library</Text>
                    </Pressable>
                    <Pressable style={[styles.modeBtn, !libraryMode && styles.modeBtnOn]} onPress={() => setLibraryMode(false)}>
                      <Ionicons name="folder-outline" size={15} color={!libraryMode ? "#fff" : "#7a1f3f"} />
                      <Text style={[styles.modeBtnText, !libraryMode && styles.modeBtnTextOn]}>Folders</Text>
                    </Pressable>
                  </View>
                  {libraryMode ? <Text style={styles.libraryHint}>Pinch to resize the grid. Tap a photo to zoom into it.</Text> : null}
                </View>
                {libraryMode
                  ? null
                  : albums.map((album, at) => {
                      const countIn = shelf.filter((item) => inCatalog(item, album.id)).length;
                      const auto = autoCatalog(album.id);
                      if (auto && album.id !== PREMIUM_ID) {
                        return (
                          <Pressable key={album.id} style={[styles.bandCard, { borderLeftWidth: 5, borderLeftColor: auto.ground, backgroundColor: "#fffaf0" }]} onPress={() => showSection({ id: auto.id, title: auto.name, collectionId: auto.id }, "collection")}>
                            <View style={[styles.bandCover, { backgroundColor: auto.ground, alignItems: "center", justifyContent: "center" }]}>
                              <Ionicons name={AUTO_ICON[auto.id]} size={30} color="#fff" />
                            </View>
                            <View style={styles.bandInfo}>
                              <Text style={[styles.bandKicker, { color: auto.ground }]}>{auto.short}</Text>
                              <Text style={styles.bandTitle}>{auto.name}</Text>
                              <Text style={styles.bandCount}>{countIn} {countIn === 1 ? "piece" : "pieces"}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={auto.ground} />
                          </Pressable>
                        );
                      }
                      if (album.id === PREMIUM_ID) {
                        return (
                          <Pressable
                            key={album.id}
                            style={[styles.bandCard, styles.premiumCard]}
                            onPress={() => showSection({ id: PREMIUM_ID, title: "Premium", collectionId: PREMIUM_ID }, "collection")}
                          >
                            <View style={[styles.bandCover, { backgroundColor: "#3a1020", alignItems: "center", justifyContent: "center" }]}>
                              {album.cover ? <Image source={album.cover.source} resizeMode="contain" style={StyleSheet.absoluteFill} /> : <Ionicons name="diamond" size={30} color="#f0c869" />}
                            </View>
                            <View style={styles.bandInfo}>
                              <Text style={styles.bandKicker}>₹2,000 and above</Text>
                              <Text style={[styles.bandTitle, { color: "#f0c869" }]}>Premium</Text>
                              <Text style={[styles.bandCount, { color: "rgba(255,255,255,0.75)" }]}>{countIn} {countIn === 1 ? "piece" : "pieces"}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="#f0c869" />
                          </Pressable>
                        );
                      }
                      const accent = ["#7a1f3f", "#b98d2f", "#2f6b4f", "#2f4f78", "#8a4b6b"][at % 5];
                      return (
                        <Pressable
                          key={album.id}
                          style={[styles.bandCard, { borderLeftWidth: 5, borderLeftColor: accent }]}
                          onPress={() => {
                            setFilter(album.kind);
                            setCollectionId(album.id);
                            setOnHome(false);
                            setBandsOpen(false);
                            setAlbumFrom("collection");
                            setQuery("");
                          }}
                        >
                          <View style={styles.bandCover}>
                            {album.cover ? (
                              <Image
                                source={album.cover.source}
                                resizeMode="contain"
                                style={StyleSheet.absoluteFill}
                              />
                            ) : (
                              <View style={[StyleSheet.absoluteFill, { backgroundColor: album.ground }]} />
                            )}
                          </View>
                          <View style={styles.bandInfo}>
                            <Text style={styles.bandTitle} numberOfLines={1}>
                              {album.name}
                            </Text>
                            <Text style={styles.bandCount}>
                              {countIn} {countIn === 1 ? "piece" : "pieces"}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
                        </Pressable>
                      );
                    })}
              </>
              )
            ) : (
              <View>
              <View style={[styles.titleRow, tablet && styles.titleRowTablet]}>
                <Pressable
                  onPress={() => {
                    if (albumFrom === "collection") {
                      setBandsOpen(true);
                      setBandFilter("all");
                      setLibraryMode(true);
                    } else {
                      setOnHome(true);
                      setBandsOpen(false);
                    }
                  }}
                  hitSlop={8}
                >
                  <Ionicons name="chevron-back" size={22} color="#7a1f3f" />
                </Pressable>
                <View style={styles.titleRule} />
                <Text style={[styles.blockTitle, { flexShrink: 1 }]} numberOfLines={1}>{activeAlbum?.name ?? "Cloth"}</Text>
                <View style={styles.titleRule} />
              </View>
              {activeAuto && gridData.length > 0 ? <Text style={[styles.libraryHint, { textAlign: "center", marginBottom: 10, paddingHorizontal: 16 }]}>{activeAuto.note}</Text> : null}
              </View>
            )}
          </View>
        }
        renderItem={({ item: { item, slide } }) =>
          catalogBusy ? (
            inLibrary ? <View style={{ width: tile, height: Math.round(tile * 1.4), backgroundColor: "#efe4da" }} /> : <SkeletonCard tile={tile} />
          ) : inLibrary ? (
            <LibraryTile
              item={item}
              slide={slide}
              tile={tile}
              saved={Boolean(wish[item.id])}
              qty={tray[item.id] ?? 0}
              onOpen={() => openShots(gridData, slide?.key ?? item.id)}
              onWish={() => toggleWish(item.id)}
              onAdd={cartFor(item.id)}
            />
          ) : (
            <ClothCard
              item={item}
              tile={tile}
              saved={Boolean(wish[item.id])}
              qty={tray[item.id] ?? 0}
              onLess={() => setQty(item.id, (tray[item.id] ?? 0) - 1)}
              onOpen={() => openShot(item)}
              onPeek={() => openShots(gridData, item.id)}
              onWish={() => toggleWish(item.id)}
              onAdd={cartFor(item.id)}
            />
          )
        }
      />
      {keyboardUp ? null : (
      <View style={[styles.jewelTabs, tablet && styles.jewelTabsTablet, { bottom: 12 + insets.bottom }]}>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            setOnHome(true);
            setBandsOpen(false);
            setBandFilter("all");
            setLibraryMode(false);
            setQuery("");
          }}
        >
          <Ionicons name={onHome && !needle ? "home" : "home-outline"} size={22} color={onHome && !needle ? "#f0c869" : "rgba(255,255,255,0.62)"} />
          <Text style={[styles.jewelTabText, tablet && styles.jewelTabTextTablet, onHome && !needle && styles.jewelTabOn]}>Home</Text>
        </Pressable>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            setOnHome(false);
            setBandsOpen(true);
            setBandFilter("all");
            setLibraryMode(false);
            setQuery("");
          }}
        >
          <Ionicons name={!onHome && bandsOpen && bandFilter === "all" && !needle ? "grid" : "grid-outline"} size={20} color={!onHome && bandsOpen && bandFilter === "all" && !needle ? "#f0c869" : "rgba(255,255,255,0.62)"} />
          <Text style={[styles.jewelTabText, tablet && styles.jewelTabTextTablet, !onHome && bandsOpen && bandFilter === "all" && !needle && styles.jewelTabOn]}>Collection</Text>
        </Pressable>
        <Pressable style={styles.shopTab} onPress={openCart}>
          <View>
            <Ionicons name={count > 0 ? "bag-handle" : "bag-handle-outline"} size={22} color={count > 0 ? "#f0c869" : "rgba(255,255,255,0.62)"} />
            {count > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{count}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.jewelTabText, tablet && styles.jewelTabTextTablet, count > 0 && styles.jewelTabOn]}>Bag</Text>
        </Pressable>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            setOnHome(false);
            setBandsOpen(true);
            setBandFilter("trending");
            setQuery("");
          }}
        >
          <Ionicons name={bandFilter === "trending" ? "flame" : "flame-outline"} size={22} color={bandFilter === "trending" ? "#f0c869" : "rgba(255,255,255,0.62)"} />
          <Text style={[styles.jewelTabText, tablet && styles.jewelTabTextTablet, bandFilter === "trending" && styles.jewelTabOn]}>Trending</Text>
        </Pressable>
        <Pressable style={styles.shopTab} onPress={() => setPage("profile")}>
          <Ionicons name="person-outline" size={22} color="rgba(255,255,255,0.62)" />
          <Text style={[styles.jewelTabText, tablet && styles.jewelTabTextTablet]}>Account</Text>
        </Pressable>
      </View>
      )}
      {peekLayer}
    </View>
  );
}

type DeskTab = "floor" | "showroom" | "collections" | "orders" | "places" | "team" | "profile";

const DESK_TABS: { id: DeskTab; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { id: "floor", label: "Floor", icon: "speedometer-outline", color: "#7a1f3f" },
  { id: "showroom", label: "Showroom", icon: "storefront-outline", color: "#3d5a80" },
  { id: "collections", label: "Collections", icon: "albums-outline", color: "#b98d2f" },
  { id: "orders", label: "Orders", icon: "receipt-outline", color: "#3f6b4f" },
  { id: "profile", label: "Account", icon: "person-outline", color: "#4a5568" },
];

function sameDay(at: string) {
  const date = new Date(at);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

function ClothActions({ sources, name, price, mrp, canShare = true, canDownload = true, hasVideo }: { hasVideo?: boolean; sources: ImageSourcePropType[]; name: string; price?: number; mrp?: number; canShare?: boolean; canDownload?: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const caption = (() => {
    if (price == null) return `${name} · Bhavani`;
    const off = mrp != null && mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
    const parts = [`${name} — ${inr(price)}`];
    if (mrp != null && mrp > price) parts.push(`MRP ${inr(mrp)}`);
    if (off > 0) parts.push(`${off}% off`);
    parts.push("Shree Bhavani Sari");
    return parts.join(" · ");
  })();

  async function share() {
    if (busy || sources.length === 0) return;
    setBusy(true);
    setNote(null);
    try {
      await shareOnWhatsApp(sources, name, caption);
      setNote("Caption copied — paste it in WhatsApp if needed.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not share these photos.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (busy || sources.length === 0) return;
    setBusy(true);
    setNote(null);
    try {
      await saveClothPhotos(sources, name);
      setNote(sources.length === 1 ? "Saved on this phone." : `Saved ${sources.length} ${hasVideo ? "files" : "photos"} on this phone.`);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not save these photos.");
    } finally {
      setBusy(false);
    }
  }

  if (!canShare && !canDownload) return null;

  return (
    <View style={[styles.actionCard, busy && styles.actionBusy]}>
      <Text style={styles.actionKicker}>Share this cloth</Text>
      <View style={styles.actionRow}>
        {canShare ? (
          <>
            <Pressable style={styles.actionItem} onPress={() => void share()} disabled={busy}>
              <View style={[styles.actionIcon, styles.actionWhats]}>
                <Ionicons name="logo-whatsapp" size={22} color="#fff" />
              </View>
              <Text style={styles.actionLabel}>WhatsApp</Text>
              <Text style={styles.actionHint}>{sources.length === 1 ? "This photo" : `All ${sources.length} ${hasVideo ? "files" : "photos"}`}</Text>
            </Pressable>
            {canDownload ? <View style={styles.actionSplit} /> : null}
          </>
        ) : null}
        {canDownload ? (
          <Pressable style={styles.actionItem} onPress={() => void save()} disabled={busy}>
            <View style={[styles.actionIcon, styles.actionSave]}>
              <Ionicons name="download-outline" size={22} color="#7a1f3f" />
            </View>
            <Text style={styles.actionLabel}>Download</Text>
            <Text style={styles.actionHint}>{sources.length === 1 ? "1 photo" : `${sources.length} ${hasVideo ? "files" : "photos"}`}</Text>
          </Pressable>
        ) : null}
      </View>
      {note ? <Text style={styles.actionNote}>{note}</Text> : null}
    </View>
  );
}

function HoldSignal({ held, onHold, compact }: { held: boolean; onHold: (held: boolean) => void; compact?: boolean }) {
  if (compact) {
    return (
      <View style={styles.signalMini}>
        <Pressable style={[styles.signalMiniBtn, !held && styles.signalGreen]} onPress={() => onHold(false)}>
          <Text style={[styles.signalMiniText, !held && { color: "#fff" }]}>Sell</Text>
        </Pressable>
        <Pressable style={[styles.signalMiniBtn, styles.signalRed]} onPress={() => onHold(true)}>
          <Text style={[styles.signalMiniText, { color: "#fff" }]}>✕ Hold</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.actionCard}>
      <Text style={styles.actionKicker}>{held ? "On hold" : "On sale"}</Text>
      <View style={styles.actionRow}>
        <Pressable style={styles.actionItem} onPress={() => onHold(false)}>
          <View style={[styles.actionIcon, !held ? styles.signalGreen : styles.signalIdle]}>
            <Ionicons name="checkmark" size={20} color={!held ? "#fff" : "#8d736c"} />
          </View>
          <Text style={[styles.actionLabel, !held && styles.actionLabelOn]}>Sell</Text>
          <Text style={styles.actionHint}>Sales can see it</Text>
        </Pressable>
        <View style={styles.actionSplit} />
        <Pressable style={styles.actionItem} onPress={() => onHold(true)}>
          <View style={[styles.actionIcon, styles.signalRed]}>
            <Ionicons name="close" size={18} color="#fff" />
          </View>
          <Text style={[styles.actionLabel, held && styles.actionLabelHold]}>Hold</Text>
          <Text style={styles.actionHint}>Hidden from sales and customers</Text>
        </Pressable>
      </View>
    </View>
  );
}

function deskPhoto(library: Shot[], line: { id: string; photo?: string }): ImageSourcePropType | null {
  const found = library.find((item) => item.id === line.id);
  if (found) return found.source;
  return line.photo ? remotePhoto(line.photo) : null;
}

function deskSlides(library: Shot[], order: DeskOrder) {
  return orderSlides(order.lines ?? [], (line) => deskPhoto(library, line), (line) => line.price, (id) => library.find((item) => item.id === id)?.photos.slice(1) ?? []);
}

function orderDays(at: string) {
  return (Date.now() - new Date(at).getTime()) / 86_400_000;
}

function pendingOrder(status?: string) {
  return status === "review" || status === "placed" || status === "packed" || !status;
}

function OrderBook({
  orders,
  library,
  onPeek,
  onMove,
  onDecide,
}: {
  orders: DeskOrder[];
  library: Shot[];
  onPeek: (peek: Peek | null) => void;
  onMove?: (id: string, status: string) => Promise<string | null>;
  onDecide?: (id: string, status: "placed" | "rejected") => Promise<string | null>;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("pending");
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(15);
  const needle = query.trim().toLowerCase();
  const shown = orders
    .filter((order) => {
      const days = orderDays(order.at);
      if (status === "pending" && !pendingOrder(order.status)) return false;
      if (status === "week" && days > 7) return false;
      if (status === "fortnight" && days > 15) return false;
      if (status === "other" && days <= 15) return false;
      if (!needle) return true;
      const lines = (order.lines ?? []).map((line) => line.name).join(" ");
      return `${order.buyer} ${order.salesName} ${order.shop ?? ""} ${order.place} ${order.pin} ${order.code ?? ""} ${lines}`.toLowerCase().includes(needle);
    })
    .sort((a, b) => Number(pendingOrder(b.status)) - Number(pendingOrder(a.status)) || +new Date(b.at) - +new Date(a.at));
  return (
    <View style={{ gap: 10 }}>
      <TextInput value={query} onChangeText={setQuery} placeholder="Shop, place, or sales person" placeholderTextColor="#b09a92" style={styles.deskSearch} />
      <StatusFilter value={status} onChange={setStatus} orders={orders} />
      {shown.length === 0 ? <Text style={styles.orderLede}>Nothing in this view. Orders from a sales phone show up here.</Text> : null}
      {shown.slice(0, limit).map((order) => {
        const open = openId === order.id;
        return (
          <View key={order.id} style={styles.deskOrder}>
            <Pressable onPress={() => setOpenId(open ? null : order.id)} style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={styles.lineName}>{order.code ? order.code : order.buyer}</Text>
                <StatusChip status={order.status} />
              </View>
              <Text style={styles.muted}>{order.buyer}{order.shop ? ` · ${order.shop}` : ""}</Text>
              <Text style={styles.muted}>
                {order.salesName}
                {order.place ? ` · ${order.place}` : ""}
                {order.pin ? ` · Pin ${order.pin}` : ""}
              </Text>
              <Text style={styles.muted}>{writtenAt(new Date(order.at).getTime())}</Text>
            </Pressable>
            <OrderCarousel slides={deskSlides(library, order)} height={220} onOpen={onPeek} />
            <Pressable onPress={() => setOpenId(open ? null : order.id)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.salePrice}>{inr(order.total)}</Text>
              <Text style={styles.muted}>{open ? "Hide" : "Details"}</Text>
            </Pressable>
            {open ? (
              <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: "#f0e6d6", paddingTop: 8 }}>
                {(order.lines ?? []).map((line, index) => (
                  <Text key={index} style={[styles.muted, (line.short ?? 0) > 0 && { color: "#9e2b45", fontWeight: "700" }]}>
                    {line.name} · asked {line.qty} · {line.have ?? "?"} in the house
                    {(line.short ?? 0) > 0 ? ` · ${line.short} short` : ""} · {inr(line.price)}
                  </Text>
                ))}
                {order.address ? <Text style={styles.muted}>Address: {order.address}</Text> : null}
                {order.note ? <Text style={styles.muted}>Note: {order.note}</Text> : null}
                <Text style={styles.muted}>Code {order.code ?? order.id}</Text>
              </View>
            ) : null}
            {order.status === "review" && onDecide ? (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <Pressable style={[styles.maroon, { flex: 1 }]} onPress={() => void onDecide(order.id, "placed")}>
                  <Text style={styles.maroonText}>Send this order</Text>
                </Pressable>
                <Pressable style={[styles.deskChip, { flex: 1, alignItems: "center" }]} onPress={() => void onDecide(order.id, "rejected")}>
                  <Text style={styles.deskChipText}>Do not send</Text>
                </Pressable>
              </View>
            ) : null}
            <DispatchBar status={order.status} activity={order.activity} onMove={onMove && order.status !== "review" && order.status !== "rejected" ? (next) => onMove(order.id, next) : undefined} />
          </View>
        );
      })}
      {shown.length > limit ? (
        <Pressable style={styles.deskChip} onPress={() => setLimit(limit + 15)}>
          <Text style={styles.deskChipText}>Show more ({shown.length - limit})</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function DeskHouse({
  role,
  name,
  phone,
  perms,
  onOut,
  library,
  categories,
  sections,
  orders,
  reached,
  onHold,
  onMove,
}: {
  role: Rep["role"];
  name: string;
  phone: string;
  perms?: Permission[];
  onOut: () => void;
  library: Shot[];
  categories: HouseCategory[];
  sections: HouseSection[];
  orders: DeskOrder[];
  reached: boolean | null;
  onHold: (id: string, held: boolean) => void;
  onMove: (id: string, status: string) => Promise<string | null>;
}) {
  const { width } = useWindowDimensions();
  const keyboardUp = useKeyboardUp();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<DeskTab>("floor");
  const me = { role, perms };
  const canHold = canRep(me, "hold");
  const catalogs = [...autoCategories, ...categories];
  const deskTabs = DESK_TABS.filter((item) => {
    if (item.id === "orders") return canRep(me, "orders");
    if (item.id === "collections" || item.id === "showroom") return canRep(me, "catalog");
    return true;
  });
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showId, setShowId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(true);
  const [secRows, setSecRows] = useState<HouseSection[] | null>(null);
  const [secNote, setSecNote] = useState<string | null>(null);
  const [secSaving, setSecSaving] = useState(false);
  const [pings, setPings] = useState<DeskOrder[]>([]);
  const [banner, setBanner] = useState<DeskOrder | null>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const seenOrders = useRef<Set<string> | null>(null);
  const pingSound = useAudioPlayer(orderBeep);
  const deskCols = width >= 1024 ? 4 : width >= 700 ? 3 : 2;
  const cardWidth = Math.floor((width - 18 * 2 - 10 * (deskCols - 1)) / deskCols);

  useEffect(() => {
    void (async () => {
      await readyOrderNotices();
      const token = await deskPushToken();
      if (!token) return;
      try {
        await fetch(`${houseOrigin()}/api/push`, {
          method: "POST",
          headers: houseHeaders(true),
          body: JSON.stringify({ token, phone, role }),
        });
      } catch {
        /* the desk will try again next open */
      }
    })();
  }, [phone, role]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 8000);
    return () => clearTimeout(timer);
  }, [banner]);

  useEffect(() => {
    if (seenOrders.current === null) {
      if (orders.length === 0) return;
      seenOrders.current = new Set(orders.map((order) => order.id));
      return;
    }
    const fresh = orders.filter((order) => !seenOrders.current!.has(order.id));
    if (fresh.length === 0) return;
    fresh.forEach((order) => seenOrders.current!.add(order.id));
    setPings((current) =>
      [...fresh].reverse().concat(current).filter((order, index, all) => all.findIndex((item) => item.id === order.id) === index).slice(0, 5),
    );
    setBanner(fresh[fresh.length - 1] ?? null);
    void pingSound.seekTo(0).then(() => pingSound.play());
    Vibration.vibrate(250);
    fresh.forEach((order) => {
      const place = order.place || order.shop;
      void showOrderNotice(
        `New order · ${order.buyer}`,
        `${order.salesName}${place ? ` · ${place}` : ""} · ${inr(order.total)}`,
      );
    });
  }, [orders, pingSound]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (peek) {
        setPeek(null);
        return true;
      }
      if (pieceId) {
        setPieceId(null);
        return true;
      }
      if (collectionId) {
        setCollectionId(null);
        return true;
      }
      if (personId) {
        setPersonId(null);
        return true;
      }
      if (tab !== "floor") {
        setTab("floor");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [collectionId, peek, personId, pieceId, tab]);

  useEffect(() => {
    if (tab !== "profile" || secRows !== null) return;
    let live = true;
    void fetch(`${houseOrigin()}/api/sections`, { headers: houseHeaders() })
      .then((response) => response.json())
      .then((body: { sections?: HouseSection[] }) => {
        if (live && Array.isArray(body.sections)) setSecRows(body.sections);
      })
      .catch(() => {
        if (live) setSecNote("Could not reach the desk server. Same Wi-Fi as the computer.");
      });
    return () => {
      live = false;
    };
  }, [tab, secRows]);

  async function saveHomeSections() {
    if (!secRows) return;
    const rows = secRows
      .map((row) => ({ ...row, title: row.title.trim() }))
      .filter((row) => row.title && row.collectionId);
    if (rows.length === 0) {
      setSecNote("Give every band a name.");
      return;
    }
    setSecSaving(true);
    setSecNote(null);
    try {
      const response = await fetch(`${houseOrigin()}/api/sections`, {
        method: "POST",
        headers: houseHeaders(true),
        body: JSON.stringify({ sections: rows }),
      });
      const body = (await response.json()) as { sections?: typeof rows; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not save the sections.");
      setSecRows(body.sections ?? rows);
      setSecNote("Saved. Sales phones show these bands.");
    } catch (reason) {
      setSecNote(reason instanceof Error ? reason.message : "Could not save the sections.");
    } finally {
      setSecSaving(false);
    }
  }

  function go(next: DeskTab) {
    setTab(next);
    setCollectionId(null);
    setPieceId(null);
    setPersonId(null);
    setQuery("");
    if (next === "profile") setSecRows(null);
  }

  function openCollection(id: string) {
    setTab("showroom");
    setShowId(id);
    setCollectionId(null);
    setPieceId(null);
    setPersonId(null);
  }

  const piece = library.find((item) => item.id === pieceId) ?? null;
  const collection = catalogs.find((item) => item.id === collectionId) ?? null;
  const member = sales.find((item) => item.id === personId) ?? deskLogins.find((item) => item.id === personId) ?? null;
  const title = piece?.name ?? collection?.name ?? member?.name ?? DESK_TABS.find((item) => item.id === tab)?.label ?? "Floor";
  const drilled = Boolean(piece || collection || member);
  const booked = orders.reduce((sum, order) => sum + order.total, 0);
  const today = orders.filter((order) => sameDay(order.at));
  const todayBooked = today.reduce((sum, order) => sum + order.total, 0);
  const needle = query.trim().toLowerCase();

  const linePhoto = (line: { id: string; photo?: string }) => deskPhoto(library, line);

  function orderCard(order: DeskOrder) {
    return (
      <Pressable key={order.id} style={styles.deskOrder} onPress={() => go("orders")}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.lineName}>{order.buyer}</Text>
            <Text style={styles.muted}>
              {order.salesName}
              {order.shop ? ` · ${order.shop}` : ""}
              {order.place ? ` · ${order.place}` : ""}
              {order.pin ? ` · Pin ${order.pin}` : ""}
            </Text>
            {order.lines && order.lines.length > 0 ? (
              <Text style={styles.muted}>{order.lines.map((line) => `${line.name} × ${line.qty}`).join("  ·  ")}</Text>
            ) : null}
          </View>
        </View>
        {(order.lines ?? []).length > 0 ? (
          <View style={styles.orderShotRow}>
            {(order.lines ?? []).map((line, index) => {
              const photo = linePhoto(line);
              return (
                <OrderThumb
                  key={`${order.id}-${index}`}
                  photo={photo}
                  name={`${line.name} × ${line.qty}`}
                  onOpen={() => setPeek(peekOf(deskSlides(library, order), String(index)))}
                />
              );
            })}
          </View>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={styles.salePrice}>{inr(order.total)}</Text>
          <StatusChip status={order.status} />
        </View>
      </Pressable>
    );
  }

  function clothGrid(items: Shot[], every = false) {
    const slides = shotSlides(items);
    const cards = every
      ? items.flatMap((item) => shotSlides([item]).map((slide) => ({ item, slide })))
      : items.map((item) => ({ item, slide: shotSlides([item])[0] }));
    return (
      <View style={styles.deskGrid}>
        {cards.map(({ item, slide }) => {
          const media = item.photos.length + item.videos.length;
          const tags = [
            item.held ? "On hold" : "",
            item.rank ? `★ #${item.rank}` : highlightOf(item),
            item.sold ? `${item.sold} sold` : "",
            every ? slide.part ?? "" : media > 1 ? `${item.photos.length} photo${item.photos.length === 1 ? "" : "s"}${item.videos.length ? ` + ${item.videos.length} video` : ""}` : "",
          ].filter(Boolean);
          return (
          <View key={slide.key} style={{ width: cardWidth }}>
            <Pressable onPress={() => setPeek(peekOf(slides, slide.key))}>
              <Image source={slide.source} style={[styles.deskCover, { height: Math.round(cardWidth * 1.45) }]} resizeMode="contain" resizeMethod="resize" resizeMultiplier={2} />
              {slide.video ? <PlayMark /> : null}
            </Pressable>
            <Pressable onPress={() => setPieceId(item.id)}>
              {tags.length ? <Text style={[styles.cardTag, item.held && { color: "#9e2b45" }]} numberOfLines={2}>{tags.join(" · ")}</Text> : null}
              <Text style={styles.galleryCat} numberOfLines={1}>
                {item.collectionName}
              </Text>
              <Text style={styles.tileName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.salePrice}>{inr(item.price)}</Text>
            </Pressable>
          </View>
          );
        })}
      </View>
    );
  }

  let body: ReactNode = null;
  if (piece) {
    body = (
      <View style={{ gap: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {shotSlides([piece]).map((slide, index, own) => (
            <Pressable key={slide.key} onPress={() => setPeek({ slides: own, at: index })}>
              <Image source={slide.source} style={styles.deskHero} resizeMode="contain" />
              {slide.video ? <PlayMark /> : null}
            </Pressable>
          ))}
        </ScrollView>
        <Text style={styles.profileName}>{piece.name}</Text>
        <Text style={styles.salePrice}>{inr(piece.price)}</Text>
        <Text style={styles.muted}>
          {piece.collectionName} · {piece.fabric} · {piece.stock} in the house · {piece.sold} sold · {autoCatalog(rangeOf(piece))?.name}{piece.rank ? ` · #${piece.rank} bestseller` : ""}
        </Text>
        {piece.held ? (
          <View style={styles.holdFlag}>
            <Text style={styles.holdFlagText}>On hold</Text>
          </View>
        ) : null}
        <Text style={styles.orderLede}>
          {piece.held
            ? "On hold. Admin can still see it. Sales and customers will not."
            : "On sale. Sales and customers can see this cloth."}
        </Text>
        {canHold ? <HoldSignal held={piece.held} onHold={(held) => onHold(piece.id, held)} /> : null}
        <ClothActions
          sources={shareable(piece)}
          hasVideo={piece.videos.length > 0}
          name={piece.name}
          price={piece.price}
          mrp={piece.mrp}
          canShare={canRep(me, "share")}
          canDownload={canRep(me, "download")}
        />
        <Pressable style={styles.menuRow} onPress={() => openCollection(piece.collectionId)}>
          <Text style={styles.menuText}>Open {piece.collectionName}</Text>
          <Text style={styles.menuGo}>Collection</Text>
        </Pressable>
      </View>
    );
  } else if (member) {
    const mine = orders.filter((order) => order.salesId === member.id || order.salesName === member.name);
    const take = mine.filter((order) => sameDay(order.at)).reduce((sum, order) => sum + order.total, 0);
    body = (
      <View style={{ gap: 10 }}>
        <View style={styles.signCard}>
          <Text style={styles.signLabel}>{"role" in member ? (member.role === "super" ? "Super admin" : "Admin") : "Sales"}</Text>
          <Text style={styles.profileName}>{member.name}</Text>
          <Text style={styles.muted}>
            ID {member.id} · {member.area}
          </Text>
          <Text style={styles.orderLede}>
            {inr(take)} today · {mine.length} {mine.length === 1 ? "order" : "orders"}
          </Text>
        </View>
        {mine.length === 0 ? <Text style={styles.orderLede}>No order from this person yet.</Text> : mine.map(orderCard)}
      </View>
    );
  } else if (tab === "floor") {
    body = (
      <View style={{ gap: 14 }}>
        <LinearGradient colors={["#2a0c18", "#7a1f3f", "#b4536a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.opsHero}>
          <Text style={styles.opsKicker}>{role === "super" ? "House floor" : "Desk"}</Text>
          <Text style={styles.opsMoney}>{inr(todayBooked)}</Text>
          <Text style={styles.opsSub}>
            {today.length} {today.length === 1 ? "order" : "orders"} today · {inr(booked)} in the book
          </Text>
        </LinearGradient>
        {reached === false ? (
          <Text style={styles.formError}>This phone cannot reach the computer. Stay on the same Wi-Fi, with the website running.</Text>
        ) : null}
        <View style={styles.statRow}>
          {(
            [
              ["showroom" as DeskTab, library.length, "Cloth", "#fff4f6", "#7a1f3f"],
              ["collections" as DeskTab, categories.length, "Catalogues", "#fff8ea", "#9a6b12"],
              ["orders" as DeskTab, today.length, "Today", "#eef8f2", "#1f7a4d"],
            ] as const
          ).map(([id, value, label, wash, ink]) => (
            <Pressable key={label} style={[styles.stat, { backgroundColor: wash, borderColor: "#ead7b4" }]} onPress={() => go(id)}>
              <Text style={[styles.statNum, { color: ink }]}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {canRep(me, "charts") ? (
          <>
            <DeskDays orders={orders} />
            <DeskBars orders={orders} />
            <DeskCats orders={orders} library={library} />
            <DeskPlaces orders={orders} />
          </>
        ) : (
          <Text style={styles.orderLede}>Charts are off for this login. Ask the super admin for the charts permission.</Text>
        )}
        {canRep(me, "orders") ? (
          <View style={styles.signCard}>
            <Text style={styles.signLabel}>Written today</Text>
            {today.length === 0 ? (
              <Text style={[styles.orderLede, { marginTop: 8 }]}>No order has been written yet today.</Text>
            ) : (
              today.slice(0, 6).map(orderCard)
            )}
          </View>
        ) : null}
      </View>
    );
  } else if (tab === "showroom") {
    const shown = library.filter((item) => {
      if (!showLibrary && showId && !inCatalog(item, showId)) return false;
      if (!needle) return true;
      return `${item.name} ${item.fabric} ${item.collectionName}`.toLowerCase().includes(needle);
    }).sort(catalogOrder(showLibrary ? null : showId));
    body = (
      <View style={{ gap: 12 }}>
        <View style={styles.modeToggle}>
          <Pressable style={[styles.modeBtn, showLibrary && styles.modeBtnOn]} onPress={() => setShowLibrary(true)}>
            <Ionicons name="images-outline" size={15} color={showLibrary ? "#fff" : "#7a1f3f"} />
            <Text style={[styles.modeBtnText, showLibrary && styles.modeBtnTextOn]}>Library</Text>
          </Pressable>
          <Pressable style={[styles.modeBtn, !showLibrary && styles.modeBtnOn]} onPress={() => setShowLibrary(false)}>
            <Ionicons name="folder-outline" size={15} color={!showLibrary ? "#fff" : "#7a1f3f"} />
            <Text style={[styles.modeBtnText, !showLibrary && styles.modeBtnTextOn]}>Folders</Text>
          </Pressable>
        </View>
        <Text style={styles.orderLede}>
          {canHold
            ? "Open a piece to Sell or Hold it. Held cloth stays hidden from sales and customers."
            : "Held cloth stays here with an On hold label. Sales and customers do not see it."}
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search cloth"
          placeholderTextColor="#b09a92"
          style={styles.deskSearch}
        />
        {showLibrary ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Pressable onPress={() => setShowId(null)} style={[styles.deskChip, !showId && styles.deskChipOn]}>
            <Text style={[styles.deskChipText, !showId && styles.deskChipTextOn]}>All</Text>
          </Pressable>
          {catalogs.map((item) => (
            <Pressable key={item.id} onPress={() => setShowId(item.id)} style={[styles.deskChip, showId === item.id && styles.deskChipOn]}>
              <Text style={[styles.deskChipText, { maxWidth: 200 }, showId === item.id && styles.deskChipTextOn]} numberOfLines={1}>{item.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        )}
        {shown.length === 0 ? <Text style={styles.orderLede}>{autoCatalog(showId) && !needle ? autoCatalog(showId)?.note : "Nothing in this view."}</Text> : clothGrid(shown)}
      </View>
    );
  } else if (tab === "collections") {
    const shown = collectionId ? inCatalogList(library, collectionId) : library;
    body = (
      <View style={{ gap: 14 }}>
        <Text style={styles.orderLede}>Photo library of every saree. Open a picture to see the piece.</Text>
        {canRep(me, "upload") ? (
          <CatalogDesk
            categories={categories.filter((item) => item.kind === "saree").map((item) => ({ id: item.id, name: item.name }))}
            library={library.map((item) => ({
              id: item.id,
              collectionId: item.collectionId,
              name: item.name,
              fabric: item.fabric,
              price: item.price,
              mrp: item.mrp,
              stock: item.stock,
              photos: item.photos.map((photo) => sourceUri(photo)).filter((photo): photo is string => Boolean(photo)),
              videos: item.videos,
            }))}
          />
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
          <Pressable style={[styles.galleryChip, !collectionId && styles.galleryChipOn]} onPress={() => setCollectionId(null)}>
            <Text style={[styles.galleryChipText, !collectionId && styles.galleryChipTextOn]}>All · {library.length}</Text>
          </Pressable>
          {catalogs
            .filter((item) => item.kind === "saree")
            .map((item) => {
              const mine = library.filter((shot) => inCatalog(shot, item.id));
              const on = collectionId === item.id;
              return (
                <Pressable key={item.id} style={[styles.galleryChip, on && styles.galleryChipOn]} onPress={() => setCollectionId(item.id)}>
                  <Text style={[styles.galleryChipText, { maxWidth: 220 }, on && styles.galleryChipTextOn]} numberOfLines={1}>
                    {item.name} · {mine.length}
                  </Text>
                </Pressable>
              );
            })}
        </ScrollView>
        {shown.length === 0 ? <Text style={styles.orderLede}>{autoCatalog(collectionId)?.note ?? "No cloth in this catalogue yet."}</Text> : clothGrid(shown, true)}
      </View>
    );
  } else if (tab === "orders" && !canRep(me, "orders")) {
    body = <Text style={styles.orderLede}>Orders are off for this login. Ask the super admin for the orders permission.</Text>;
  } else if (tab === "orders") {
    body = <OrderBook orders={orders} library={library} onPeek={setPeek} onMove={canRep(me, "dispatch") ? onMove : undefined} onDecide={canRep(me, "approve") ? onMove : undefined} />;
  } else if (tab === "places" && !canRep(me, "places")) {
    body = <Text style={styles.orderLede}>Places are off for this login. Ask the super admin for the places permission.</Text>;
  } else if (tab === "places") {
    const groups = new Map<string, DeskOrder[]>();
    for (const order of orders) {
      const key = order.place || "No place yet";
      const list = groups.get(key) ?? [];
      list.push(order);
      groups.set(key, list);
    }
    const places = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
    body = (
      <View style={{ gap: 12 }}>
        <Text style={styles.orderLede}>Every order keeps the place a sales person was standing when they wrote it.</Text>
        {places.length === 0 ? <Text style={styles.orderLede}>No places yet. They appear with the first order.</Text> : null}
        {places.map(([place, list]) => {
          const sum = list.reduce((total, order) => total + order.total, 0);
          return (
            <View key={place} style={styles.signCard}>
              <Text style={styles.menuText}>{place}</Text>
              <Text style={styles.muted}>
                {list.length} {list.length === 1 ? "order" : "orders"} · {inr(sum)}
              </Text>
              {list.map((order) => (
                <Pressable key={order.id} style={styles.menuRow} onPress={() => go("orders")}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuText}>{order.shop || order.buyer}</Text>
                    <Text style={styles.muted}>
                      {order.buyer} · {order.salesName}
                    </Text>
                  </View>
                  <Text style={styles.menuGo}>{inr(order.total)}</Text>
                </Pressable>
              ))}
            </View>
          );
        })}
      </View>
    );
  } else if (tab === "profile") {
    body = (
      <View style={{ gap: 12 }}>
        <View style={styles.signCard}>
          <Text style={styles.signLabel}>{role === "super" ? "Super admin" : "Admin"}</Text>
          <Text style={styles.profileName}>{name}</Text>
          <Text style={styles.muted}>{phone ? `${phone} · ` : ""}{role === "super" ? "All territories" : "Catalog desk"}</Text>
        </View>
        {!canRep(me, "sections") ? (
          <Text style={styles.orderLede}>Home bands are off for this login. Ask the super admin for the sections permission.</Text>
        ) : null}
        {canRep(me, "sections") ? (
        <>
        <Text style={styles.orderLede}>
          Home banners on the sales and customer phones. Name a banner and pick the category whose cloth fills it. Banner photos are set on the website Settings page.
        </Text>
        {secRows === null ? (
          <Text style={styles.orderLede}>Loading the bands…</Text>
        ) : (
          <>
            {secRows.map((row, index) => (
              <View key={row.id} style={styles.signCard}>
                <Text style={styles.signLabel}>Section name</Text>
                <TextInput
                  value={row.title}
                  onChangeText={(value) =>
                    setSecRows((current) => current?.map((item, at) => (at === index ? { ...item, title: value } : item)) ?? current)
                  }
                  placeholder="New Launch"
                  placeholderTextColor="#b09a92"
                  style={styles.deskSearch}
                />
                <Text style={[styles.signLabel, { marginTop: 10 }]}>Cloth from</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                  {catalogs.map((item) => {
                    const on = row.collectionId === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() =>
                          setSecRows((current) => current?.map((entry, at) => (at === index ? { ...entry, collectionId: item.id } : entry)) ?? current)
                        }
                        style={[styles.deskChip, on && styles.deskChipOn]}
                      >
                        <Text style={[styles.deskChipText, on && styles.deskChipTextOn]} numberOfLines={1}>
                          {item.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Pressable
                  style={styles.trendRow}
                  onPress={() =>
                    setSecRows((current) => current?.map((entry, at) => (at === index ? { ...entry, trending: !entry.trending } : entry)) ?? current)
                  }
                >
                  <Ionicons name={row.trending ? "flame" : "flame-outline"} size={16} color={row.trending ? "#b98d2f" : "#8d736c"} />
                  <Text style={[styles.menuText, { flex: 1 }, row.trending && { color: "#b98d2f" }]}>
                    {row.trending ? "Trending band" : "Mark as trending"}
                  </Text>
                  {row.trending ? <Ionicons name="checkmark-circle" size={16} color="#b98d2f" /> : null}
                </Pressable>
                <Text style={styles.muted}>Trending bands show in the app's Trending tab.</Text>
                {secRows.length > 1 ? (
                  <Pressable
                    style={styles.menuRow}
                    onPress={() => setSecRows((current) => current?.filter((_, at) => at !== index) ?? current)}
                  >
                    <Text style={[styles.menuText, { color: "#9e2b45" }]}>Remove this band</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
            <Pressable
              style={styles.deskLink}
              disabled={secRows.length >= 8}
              onPress={() =>
                setSecRows((current) => [
                  ...(current ?? []),
                  { id: `s${Date.now().toString(36)}`, title: "", collectionId: categories[0]?.id ?? "" },
                ])
              }
            >
              <Ionicons name="add-circle-outline" size={20} color="#7a1f3f" />
              <View style={{ flex: 1 }}>
                <Text style={styles.menuText}>Add section</Text>
                <Text style={styles.muted}>{secRows.length >= 8 ? "Eight bands is the most the phone shows." : "Up to eight bands"}</Text>
              </View>
            </Pressable>
            {secNote ? <Text style={styles.locNote}>{secNote}</Text> : null}
            <Pressable style={[styles.signButton, secSaving && styles.off]} disabled={secSaving} onPress={() => void saveHomeSections()}>
              <Text style={styles.signButtonText}>{secSaving ? "Saving…" : "Save sections"}</Text>
            </Pressable>
          </>
        )}
        </>
        ) : null}
        <Pressable style={styles.deskLink} onPress={onOut}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuText, { color: "#9e2b45" }]}>Sign out</Text>
            <Text style={styles.muted}>Back to the login screen</Text>
          </View>
          <Ionicons name="log-out-outline" size={18} color="#9e2b45" />
        </Pressable>
      </View>
    );
  } else if (!canRep(me, "team")) {
    body = <Text style={styles.orderLede}>The team list is off for this login. Ask the super admin for the team permission.</Text>;
  } else {
    body = (
      <View style={{ gap: 12 }}>
        <Text style={styles.signLabel}>The road</Text>
        {sales.map((person) => {
          const mine = orders.filter((order) => order.salesId === person.id || order.salesName === person.name);
          const take = mine.filter((order) => sameDay(order.at)).reduce((sum, order) => sum + order.total, 0);
          return (
            <Pressable key={person.id} style={styles.deskLink} onPress={() => setPersonId(person.id)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuText}>{person.name}</Text>
                <Text style={styles.muted}>
                  ID {person.id} · {person.area}
                </Text>
                <Text style={styles.muted}>{inr(take)} today</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
            </Pressable>
          );
        })}
        <Text style={styles.signLabel}>The desk</Text>
        {deskLogins.map((person) => (
          <Pressable key={person.id} style={styles.deskLink} onPress={() => setPersonId(person.id)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuText}>{person.name}</Text>
              <Text style={styles.muted}>
                ID {person.id} · {person.role === "super" ? "Super admin" : "Admin"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#7a1f3f" />
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.store}>
      <StatusBar style="light" />
      <LinearGradient colors={["#3a1020", "#7a1f3f", "#9a3d4a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.jewelHead}>
        <View style={{ flex: 1 }}>
          {drilled ? (
            <Pressable
              onPress={() => {
                if (pieceId) setPieceId(null);
                else if (collectionId) setCollectionId(null);
                else setPersonId(null);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Ionicons name="chevron-back" size={22} color="#fff" />
              <Text style={styles.jewelTitle} numberOfLines={1}>
                {title}
              </Text>
            </Pressable>
          ) : (
            <>
              <Text style={styles.jewelKicker}>{role === "super" ? "Super admin" : "Admin"}</Text>
              <Text style={styles.jewelTitle}>{title}</Text>
            </>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {canRep(me, "orders") ? (
          <Pressable style={styles.jewelIcon} onPress={() => go("orders")} hitSlop={8}>
            <Ionicons name={pings.length > 0 ? "notifications" : "notifications-outline"} size={18} color="#fff" />
            {pings.length > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pings.length}</Text>
              </View>
            ) : null}
          </Pressable>
          ) : null}
          <Pressable onPress={onOut} hitSlop={8}>
            <Text style={styles.jewelOut}>Out</Text>
          </Pressable>
        </View>
      </LinearGradient>
      <ScrollView style={styles.fill} contentContainerStyle={[styles.deskPad, keyboardUp && styles.deskPadKeypad, { paddingBottom: (keyboardUp ? 28 : 120) + insets.bottom }]} keyboardShouldPersistTaps="handled">
        {pings.length > 0 && canRep(me, "orders") ? (
          <View style={{ gap: 8, marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.signLabel}>{pings.length} new {pings.length === 1 ? "order" : "orders"}</Text>
              <Pressable onPress={() => setPings([])} hitSlop={8}>
                <Text style={{ color: "#7a1f3f", fontWeight: "700", fontSize: 13 }}>Clear all</Text>
              </Pressable>
            </View>
            {pings.map((ping) => {
              const shots = (ping.lines ?? [])
                .map((line) => {
                  const found = library.find((item) => item.id === line.id);
                  if (found) return { source: found.source, name: line.name, qty: line.qty };
                  if (line.photo) {
                    return { source: remotePhoto(line.photo) as ImageSourcePropType | null, name: line.name, qty: line.qty };
                  }
                  return { source: null, name: line.name, qty: line.qty };
                });
              return (
                <Pressable key={ping.id} style={styles.pingCard} onPress={() => go("orders")}>
                  <View style={styles.pingHead}>
                    <Ionicons name="notifications" size={14} color="#b98d2f" />
                    <Text style={styles.pingTitle} numberOfLines={1}>
                      New order · {ping.buyer}
                    </Text>
                    <Pressable
                      onPress={() => setPings((current) => current.filter((item) => item.id !== ping.id))}
                      hitSlop={10}
                      style={{ marginLeft: "auto" }}
                    >
                      <Ionicons name="close" size={16} color="#8d736c" />
                    </Pressable>
                  </View>
                  <View style={styles.orderShotRow}>
                    {shots.map((shot, index) => (
                      <OrderThumb
                        key={index}
                        photo={shot.source}
                        name={`${shot.name} × ${shot.qty}`}
                        onOpen={() => setPeek(peekOf(deskSlides(library, ping), String(index)))}
                      />
                    ))}
                  </View>
                  <View style={styles.pingMeta}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pingWho} numberOfLines={1}>
                        {ping.salesName}
                        {ping.shop ? ` · ${ping.shop}` : ""}
                      </Text>
                      <Text style={styles.pingTotal}>{inr(ping.total)}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {body}
      </ScrollView>
      {banner && canRep(me, "orders") ? (
        <Pressable
          style={styles.noticeBanner}
          onPress={() => {
            setBanner(null);
            go("orders");
          }}
        >
          <Ionicons name="notifications" size={18} color="#f0c869" />
          <View style={{ flex: 1 }}>
            <Text style={styles.noticeBannerTitle} numberOfLines={1}>
              New order · {banner.buyer}
            </Text>
            <Text style={styles.noticeBannerBody} numberOfLines={1}>
              {banner.salesName}
              {banner.place || banner.shop ? ` · ${banner.place || banner.shop}` : ""} · {inr(banner.total)}
            </Text>
          </View>
          <Pressable onPress={() => setBanner(null)} hitSlop={10}>
            <Ionicons name="close" size={16} color="#fff" />
          </Pressable>
        </Pressable>
      ) : null}
      {peek ? (
        <PhotoSlider
          peek={peek}
          noteFor={(slide) => (slide.id && library.find((item) => item.id === slide.id)?.held ? "On hold" : undefined)}
          onClose={() => setPeek(null)}
          actions={(slide) => {
            const shot = slide.id ? library.find((item) => item.id === slide.id) : undefined;
            if (!shot) return null;
            return (
              <>
                {canHold ? (
                  <>
                    <IconAction icon="checkmark" label="Sell" on={!shot.held} tone="#1f7a4d" onPress={() => onHold(shot.id, false)} />
                    <IconAction icon="close" label="Hold" on tone="#9e2b45" onPress={() => onHold(shot.id, true)} />
                  </>
                ) : null}
                <IconAction
                  icon="information-circle-outline"
                  label="Details"
                  onPress={() => {
                    setPeek(null);
                    setPieceId(shot.id);
                  }}
                />
              </>
            );
          }}
        />
      ) : null}
      {keyboardUp ? null : (
      <View style={[styles.jewelTabs, width >= 700 && styles.jewelTabsTablet, { bottom: 12 + insets.bottom }]}>
        {deskTabs.map((item) => {
          const on = tab === item.id && !drilled;
          return (
            <Pressable key={item.id} style={[styles.shopTab, on && styles.jewelTabLive]} onPress={() => go(item.id)}>
              <Ionicons name={on ? item.icon.replace("-outline", "") as keyof typeof Ionicons.glyphMap : item.icon} size={20} color={on ? "#f0c869" : "rgba(255,255,255,0.62)"} />
              <Text style={[styles.jewelTabText, width >= 700 && styles.jewelTabTextTablet, on && styles.jewelTabOn]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      )}
    </View>
  );
}

function DeskBars({ orders }: { orders: { salesName: string; total: number }[] }) {
  const totals = new Map<string, number>();
  for (const order of orders) {
    const name = order.salesName.split(" ")[0] || "Sales";
    totals.set(name, (totals.get(name) ?? 0) + order.total);
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const peak = Math.max(...rows.map((row) => row[1]), 1);
  const paints = ["#7a1f3f", "#b98d2f", "#1f7a4d", "#5b4a8a", "#2f5f8a", "#b5651d"];
  return (
    <View style={styles.chartCard}>
      <Text style={styles.kicker}>Booked by person</Text>
      {rows.length === 0 ? <Text style={styles.orderLede}>The graph fills when an order is written.</Text> : null}
      {rows.map(([name, total], index) => (
        <View key={name} style={styles.chartBlock}>
          <View style={styles.chartHead}>
            <Text style={styles.chartNameWide} numberOfLines={1}>
              {index + 1}. {name}
            </Text>
            <Text style={styles.chartValue}>{inr(total)}</Text>
          </View>
          <View style={styles.chartTrack}>
            <View style={[styles.chartFill, { width: `${Math.max(8, (total / peak) * 100)}%`, backgroundColor: paints[index % paints.length] }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function DeskDays({ orders }: { orders: DeskOrder[] }) {
  const days = useMemo(() => {
    const rows: { label: string; value: number }[] = [];
    for (let index = 6; index >= 0; index -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - index);
      const mine = orders.filter((order) => {
        const at = new Date(order.at);
        return at.getFullYear() === date.getFullYear() && at.getMonth() === date.getMonth() && at.getDate() === date.getDate();
      });
      rows.push({
        label: date.toLocaleDateString("en-IN", { weekday: "short" }).slice(0, 2),
        value: mine.reduce((sum, order) => sum + order.total, 0),
      });
    }
    return rows;
  }, [orders]);
  const peak = Math.max(...days.map((day) => day.value), 1);
  const empty = days.every((day) => day.value === 0);
  return (
    <View style={styles.chartCard}>
      <Text style={styles.kicker}>Booked · last 7 days</Text>
      {empty ? <Text style={styles.orderLede}>The graph fills when an order is written.</Text> : null}
      <View style={styles.chartPlot}>
        {days.map((day, index) => (
          <View key={`${day.label}-${index}`} style={styles.chartCol}>
            <Text style={styles.chartTick}>{day.value > 0 ? inr(day.value) : ""}</Text>
            <View style={styles.chartStem}>
              <View
                style={[
                  styles.chartPillar,
                  {
                    height: `${Math.max(day.value > 0 ? 8 : 4, (day.value / peak) * 100)}%`,
                    backgroundColor: index === days.length - 1 ? "#7a1f3f" : day.value > 0 ? "#b98d2f" : "#eadfce",
                  },
                ]}
              />
            </View>
            <Text style={[styles.chartDay, index === days.length - 1 && styles.chartDayOn]}>{day.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DeskCats({ orders, library }: { orders: DeskOrder[]; library: Shot[] }) {
  const totals = new Map<string, number>();
  for (const order of orders) {
    for (const line of order.lines ?? []) {
      const shot = library.find((item) => item.id === line.id);
      const name = shot?.collectionName || "Catalogue";
      totals.set(name, (totals.get(name) ?? 0) + line.qty * line.price);
    }
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const peak = Math.max(...rows.map((row) => row[1]), 1);
  const paints = ["#7a1f3f", "#b98d2f", "#3d5a80", "#3f6b4f", "#8a4b6b", "#b5651d"];
  return (
    <View style={styles.chartCard}>
      <Text style={styles.kicker}>By catalogue</Text>
      {rows.length === 0 ? <Text style={styles.orderLede}>The graph fills when an order is written.</Text> : null}
      {rows.map(([name, total], index) => (
        <View key={name} style={styles.chartBlock}>
          <View style={styles.chartHead}>
            <Text style={styles.chartNameWide} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.chartValue}>{inr(total)}</Text>
          </View>
          <View style={styles.chartTrack}>
            <View style={[styles.chartFill, { width: `${Math.max(8, (total / peak) * 100)}%`, backgroundColor: paints[index % paints.length] }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function DeskPlaces({ orders }: { orders: DeskOrder[] }) {
  const totals = new Map<string, number>();
  for (const order of orders) {
    const place = (order.place || "No place").split("·")[0].trim() || "No place";
    totals.set(place, (totals.get(place) ?? 0) + order.total);
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const peak = Math.max(...rows.map((row) => row[1]), 1);
  return (
    <View style={styles.chartCard}>
      <Text style={styles.kicker}>Top places</Text>
      {rows.length === 0 ? <Text style={styles.orderLede}>The graph fills when an order is written.</Text> : null}
      {rows.map(([place, total], index) => (
        <View key={place} style={styles.chartBlock}>
          <View style={styles.chartHead}>
            <Text style={styles.chartNameWide} numberOfLines={1}>
              {place}
            </Text>
            <Text style={styles.chartValue}>{inr(total)}</Text>
          </View>
          <View style={styles.chartTrack}>
            <View style={[styles.chartFill, { width: `${Math.max(8, (total / peak) * 100)}%`, backgroundColor: index === 0 ? "#7a1f3f" : "#b98d2f" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function writtenAt(at: number) {
  const date = new Date(at);
  const time = date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const day = date.toDateString() === new Date().toDateString() ? "Today" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return `${day} · ${time}`;
}

function BackButton({ onPress, floating }: { onPress: () => void; floating?: boolean }) {
  return (
    <Pressable
      style={[styles.backBtn, floating && styles.backFloat]}
      onPress={onPress}
      hitSlop={14}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <View style={styles.backCircle}>
        <View style={styles.chevron} />
      </View>
      {floating ? null : <Text style={styles.backLabel}>Back</Text>}
    </Pressable>
  );
}

function ShimmerFill({ width }: { width: number }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1300, useNativeDriver: true }));
    anim.start();
    return () => anim.stop();
  }, [x]);
  const shift = x.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.7, width * 1.3] });
  return (
    <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: width * 0.7, transform: [{ translateX: shift }] }}>
      <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.6)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}

function SkeletonCard({ tile }: { tile: number }) {
  const photoHeight = Math.round(tile * 1.62);
  return (
    <View style={[styles.dealCard, { width: tile }]}>
      <View style={[styles.tile, { height: photoHeight }]}>
        <View style={styles.tileLoader}>
          <ShimmerFill width={tile} />
        </View>
      </View>
      <View style={styles.dealBody}>
        <View style={[styles.skLine, { width: "72%" }]} />
        <View style={[styles.skLine, { width: "42%", backgroundColor: "#ecd9ac" }]} />
      </View>
    </View>
  );
}

function SkeletonBand({ tile }: { tile: number }) {
  const { width } = useWindowDimensions();
  const tablet = width >= 700;
  return (
    <View>
      <View style={[styles.titleRow, tablet && styles.titleRowTablet]}>
        <View style={styles.titleRule} />
        <View style={styles.skTitle} />
        <View style={styles.titleRule} />
      </View>
      <View style={[styles.banner, tablet && styles.bannerTablet]}>
        <View style={styles.tileLoader}>
          <ShimmerFill width={width - (tablet ? 48 : 36)} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.dealRail, tablet && styles.dealRailTablet]}>
        {[0, 1, 2, 3].map((index) => (
          <SkeletonCard key={index} tile={tile} />
        ))}
      </ScrollView>
    </View>
  );
}

function OrderThumb({
  photo,
  name,
  onOpen,
}: {
  photo: ImageSourcePropType | null;
  name: string;
  onOpen: () => void;
}) {
  return (
    <Pressable style={styles.orderShotCard} onPress={onOpen} disabled={!photo}>
      {photo ? <Image source={photo} style={styles.orderShotPhoto} resizeMode="contain" /> : <View style={styles.orderShotPhoto} />}
      <Text style={styles.orderShotName} numberOfLines={2}>
        {name}
      </Text>
    </Pressable>
  );
}

function LibraryTile({
  item,
  slide,
  tile,
  saved,
  qty,
  onOpen,
  onWish,
  onAdd,
}: {
  item: Shot;
  slide?: Slide;
  tile: number;
  saved: boolean;
  qty: number;
  onOpen: () => void;
  onWish: () => void;
  onAdd?: () => void;
}) {
  const tiny = tile < 110;
  const dot = tiny ? 24 : 28;
  const round = { width: dot, height: dot, borderRadius: dot / 2 };
  return (
    <View style={{ width: tile, backgroundColor: "#fff" }}>
      <Pressable onPress={onOpen} style={{ height: Math.round(tile * 1.4), backgroundColor: "#efe4da" }} accessibilityLabel={slide?.video ? `${item.name} video` : item.name}>
        <Image source={slide?.source ?? item.source} resizeMode="contain" resizeMethod="resize" resizeMultiplier={2} style={{ width: "100%", height: "100%" }} />
        {needsMark(slide?.source ?? item.source) ? <Image source={appLogo} style={{ position: "absolute", right: 6, bottom: 6, width: Math.max(22, tile * 0.18), height: Math.max(22, tile * 0.18), borderRadius: 99, opacity: 0.88 }} /> : null}
        {slide?.video ? <PlayMark small={tile < 160} /> : null}
      </Pressable>
      <View style={styles.libBar}>
        <Text style={[styles.libPriceText, tiny && { fontSize: 11 }, item.held && { color: "#9e2b45" }]} numberOfLines={1}>{item.held ? "Hold" : inr(item.price)}</Text>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Pressable accessibilityLabel="Favourite" hitSlop={4} onPress={onWish} style={[styles.libIcon, round, saved && styles.tileHeartOn]}>
            <Ionicons name={saved ? "heart" : "heart-outline"} size={15} color={saved ? "#fff" : "#38221e"} />
          </Pressable>
          {onAdd ? (
            <Pressable accessibilityLabel="Add to cart" hitSlop={4} onPress={onAdd} style={[styles.libIcon, round, { backgroundColor: "#7a1f3f" }]}>
              <Ionicons name={qty > 0 ? "cart" : "cart-outline"} size={15} color="#fff" />
              {qty > 0 ? (
                <View style={styles.libQty}>
                  <Text style={styles.libQtyText}>{qty}</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function ClothCard({
  item,
  tile,
  saved,
  qty,
  onOpen,
  onPeek,
  showPeek = true,
  onWish,
  onAdd,
  onLess,
}: {
  item: Shot;
  tile: number;
  saved: boolean;
  qty: number;
  onOpen: () => void;
  onPeek?: () => void;
  showPeek?: boolean;
  onWish: () => void;
  onAdd?: () => void;
  onLess: () => void;
}) {
  const off = item.mrp > item.price ? Math.round((1 - item.price / item.mrp) * 100) : 0;
  const photoHeight = Math.round(tile * 1.5);
  const [loaded, setLoaded] = useState(false);
  const mark = highlightOf(item);
  const media = [item.photos.length > 1 ? `${item.photos.length} photos` : "", item.videos.length ? "▶ Video" : ""].filter(Boolean).join(" · ");
  const tag = item.held ? "On hold" : [mark ? `★ ${mark}` : "", media].filter(Boolean).join(" · ");
  return (
    <View style={[styles.dealCard, { width: tile }]}>
      <View style={[styles.tile, { height: photoHeight }]}>
        {!loaded ? (
          <View style={styles.tileLoader}>
            <ShimmerFill width={tile} />
          </View>
        ) : null}
        <Pressable onPress={onOpen} onLongPress={onPeek} style={styles.photoWell}>
          <Image
            source={item.source}
            resizeMode="contain"
            resizeMethod="resize"
            resizeMultiplier={2}
            style={[styles.photoFit, { opacity: loaded ? 1 : 0 }]}
            onLoadStart={() => setLoaded(false)}
            onLoad={() => setLoaded(true)}
          />
          {needsMark(item.source) ? <Image source={appLogo} style={{ position: "absolute", right: 8, bottom: 8, width: 36, height: 36, borderRadius: 18, opacity: 0.88 }} /> : null}
        </Pressable>
      </View>
      <View style={styles.cardBar}>
        <Pressable accessibilityLabel="Favourite" hitSlop={4} style={[styles.tileHeart, saved && styles.tileHeartOn]} onPress={onWish}>
          <Ionicons name={saved ? "heart" : "heart-outline"} size={16} color={saved ? "#fff" : "#38221e"} />
        </Pressable>
        {showPeek && (qty === 0 || tile >= 170) ? (
          <Pressable accessibilityLabel="Zoom" style={styles.tilePeek} onPress={onPeek ?? onOpen} hitSlop={4}>
            <Ionicons name="expand-outline" size={15} color="#7a1f3f" />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }} />
        {!onAdd ? null : qty > 0 ? (
          <View style={styles.tileQty}>
            <Pressable style={styles.tileQtyHit} onPress={onLess} hitSlop={6}>
              <Ionicons name="remove" size={15} color="#fff" />
            </Pressable>
            <Text style={styles.tileQtyNum}>{qty}</Text>
            <Pressable style={styles.tileQtyHit} onPress={onAdd} hitSlop={6}>
              <Ionicons name="add" size={17} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityLabel="Add to cart" style={styles.tileAdd} onPress={onAdd}>
            <Ionicons name="add" size={20} color="#fff" />
          </Pressable>
        )}
      </View>
      <View style={styles.dealBody}>
        <Pressable onPress={onOpen}>
          {tag ? <Text style={[styles.cardTag, item.held && { color: "#9e2b45" }]} numberOfLines={1}>{tag}</Text> : null}
          <Text style={[styles.galleryCat, { paddingTop: 2 }]} numberOfLines={1}>
            {item.collectionName}
          </Text>
          <Text style={[styles.tileName, { paddingTop: 2, minHeight: 20 }]} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.cardPrices} numberOfLines={1}>
            <Text style={styles.salePrice}>{inr(item.price)}</Text>
            {off > 0 ? <Text style={styles.mrpPrice}> {inr(item.mrp)}</Text> : null}
            {off > 0 ? <Text style={styles.offGreen}> {off}% off</Text> : null}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
  keyboard,
  locked,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  keyboard?: "default" | "number-pad";
  locked?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        editable={!locked}
        multiline={multiline}
        keyboardType={keyboard ?? "default"}
        style={[styles.input, multiline && styles.inputMulti, locked && { color: "#6d6258" }]}
        placeholderTextColor="#8a7b70"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sign: { flex: 1 },
  bootRoot: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  bootBlob: { position: "absolute", width: 240, height: 240, borderRadius: 120, opacity: 0.14 },
  bootLogo: { width: 120, height: 120, borderRadius: 34, borderWidth: 3, borderColor: "rgba(255,255,255,0.9)", backgroundColor: "#fff" },
  bootBrand: { fontFamily: serif, fontStyle: "italic", fontSize: 46, color: "#fff", marginTop: 26 },
  bootSub: { color: "#f0c869", letterSpacing: 4, fontSize: 12, fontWeight: "700", marginTop: 6 },
  bootBar: { marginTop: 34, width: 180, height: 5, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" },
  bootBarFill: { height: "100%", borderRadius: 4, backgroundColor: "#f0c869" },
  signBlob: { position: "absolute", borderRadius: 999 },
  signBlobA: { width: 260, height: 260, top: -80, right: -90, backgroundColor: "#7a1f3f", opacity: 0.1 },
  signBlobB: { width: 200, height: 200, bottom: 120, left: -80, backgroundColor: "#b98d2f", opacity: 0.14 },
  signBlobC: { width: 140, height: 140, top: "38%", right: 30, backgroundColor: "#c98a4b", opacity: 0.1 },
  signScroll: { paddingTop: 56, paddingHorizontal: 22, paddingBottom: 40 },
  signScrollTablet: { alignItems: "center", paddingHorizontal: 36 },
  signScrollKeypad: { paddingBottom: 28, paddingTop: 24 },
  signCardTablet: { width: "100%", maxWidth: 460 },
  signCenter: { textAlign: "center", alignSelf: "center" },
  signCopyTablet: { textAlign: "center", maxWidth: 460 },
  signLogo: { width: 96, height: 96, borderRadius: 28, marginBottom: 20, alignSelf: "center", borderWidth: 2, borderColor: "#eadfd0", backgroundColor: "#fff" },
  signKicker: { color: "#b98d2f", letterSpacing: 3, textTransform: "uppercase", fontSize: 11, fontWeight: "700" },
  signHero: { fontFamily: serif, fontStyle: "italic", color: "#7a1f3f", fontSize: 58, marginTop: 2 },
  signCopy: { color: "#6d6258", fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 22, maxWidth: 360 },
  signCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#f0e6d6",
    padding: 18,
    gap: 6,
    shadowColor: "#33101f",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  signLabel: { color: "#7a1f3f", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 11, marginTop: 8 },
  signField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#faf5ec",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#efe4d2",
    paddingHorizontal: 14,
  },
  signInput: { flex: 1, paddingVertical: 14, color: "#38221e", fontSize: 17 },
  signButton: { marginTop: 16, backgroundColor: "#7a1f3f", borderRadius: 16, paddingVertical: 16, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 },
  signButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  signError: { color: "#7a1f3f", marginTop: 6 },
  signHint: { color: "#8d736c", marginTop: 22, marginBottom: 10, letterSpacing: 0.4 },
  signChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  signChip: { backgroundColor: "#fff", color: "#5c463f", borderRadius: 999, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 8, fontSize: 13 },
  signChipLight: { backgroundColor: "rgba(255,255,255,0.14)", color: "#fff" },
  signList: { paddingBottom: 40 },
  signRow: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: "rgba(247,241,231,0.06)",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mono: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#e6d3ae",
    alignItems: "center",
    justifyContent: "center",
  },
  monoText: { color: "#f7f1e7", fontFamily: serif, fontSize: 18 },
  signCopyBlock: { flex: 1, marginLeft: 12 },
  signName: { color: "#f7f1e7", fontSize: 18, fontFamily: serif },
  signMeta: { color: "rgba(247,241,231,0.55)", marginTop: 2 },
  signArea: { color: "#e6d3ae", fontSize: 12, maxWidth: 110, textAlign: "right" },
  paper: { flex: 1, backgroundColor: "#f8f3ec" },
  fill: { flex: 1 },
  pad: { padding: 20, paddingTop: 8, paddingBottom: 48, gap: 8 },
  lookTop: { paddingTop: 56, paddingHorizontal: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  lookHead: { paddingTop: 8, paddingHorizontal: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  lookSide: { alignItems: "flex-end", gap: 2 },
  who: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#210a17", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#f7f1e7", fontFamily: serif, fontSize: 18 },
  whoName: { fontFamily: serif, fontSize: 18, color: "#16100d" },
  profileHero: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10 },
  profileCopy: { flex: 1 },
  avatarLg: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#7a1f3f", alignItems: "center", justifyContent: "center" },
  avatarLgText: { color: "#fff", fontFamily: serif, fontSize: 28 },
  profileName: { fontFamily: serif, fontSize: 28, color: "#7a1f3f" },
  statRow: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: "#f0e6d6", paddingVertical: 12, paddingHorizontal: 10 },
  statNum: { fontFamily: serif, fontSize: 26, color: "#7a1f3f" },
  statLabel: { color: "#6d6258", fontSize: 12, marginTop: 2 },
  menuCard: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#f0e6d6", overflow: "hidden" },
  menuRow: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#efe6da",
  },
  menuLast: { borderBottomWidth: 0 },
  menuText: { fontSize: 16, color: "#16100d", flex: 1, paddingRight: 8 },
  menuGo: { color: "#7a1f3f", fontSize: 14 },
  signOutBtn: { marginTop: 22, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: "#e5c9c9", backgroundColor: "#fdf3f3" },
  signOutText: { color: "#9e2b45", fontWeight: "700", fontSize: 15 },
  roleBadge: { alignSelf: "flex-start", backgroundColor: "#f3e9f5", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  roleBadgeText: { color: "#5b4a8a", fontSize: 11, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase" },
  historyPad: { paddingBottom: 40 },
  histCard: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#f0e6d6", padding: 16, marginHorizontal: 20, marginTop: 10, gap: 4 },
  chartCard: { backgroundColor: "#fffaf4", borderRadius: 22, borderWidth: 1, borderColor: "#ead7b4", padding: 16, gap: 12 },
  chartRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chartBlock: { gap: 6 },
  chartHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  chartName: { width: 72, fontSize: 14, color: "#16100d" },
  chartNameWide: { flex: 1, fontSize: 14, fontWeight: "700", color: "#33101f" },
  chartTrack: { height: 12, borderRadius: 999, backgroundColor: "#f0e4d2", overflow: "hidden" },
  chartFill: { height: "100%", borderRadius: 999, backgroundColor: "#7a1f3f" },
  chartValue: { fontSize: 13, fontWeight: "700", color: "#7a1f3f" },
  chartPlot: { flexDirection: "row", alignItems: "flex-end", gap: 8, height: 168, paddingTop: 4 },
  chartCol: { flex: 1, alignItems: "center", gap: 6 },
  chartTick: { fontSize: 9, color: "#8d736c", minHeight: 12, textAlign: "center" },
  chartStem: { width: "72%", height: 112, justifyContent: "flex-end" },
  chartPillar: { width: "100%", borderRadius: 10, minHeight: 4 },
  chartDay: { fontSize: 11, color: "#8d736c", fontWeight: "600" },
  chartDayOn: { color: "#7a1f3f" },
  deskPhoto: { width: "100%", height: 280, borderRadius: 12, marginBottom: 8, backgroundColor: "#f3eee4" },
  deskThumb: { width: 132, height: 168, borderRadius: 14, backgroundColor: "#efe4da" },
  deskOrder: { backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: "#f0e6d6", padding: 14, gap: 4 },
  deskPad: { padding: 18, paddingBottom: 120, gap: 12 },
  deskPadKeypad: { paddingBottom: 28 },
  deskLink: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#f0e6d6",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  opsHero: { borderRadius: 24, padding: 20, gap: 2, overflow: "hidden", borderWidth: 1, borderColor: "rgba(240,200,105,0.35)" },
  opsKicker: { color: "#f0c869", letterSpacing: 2.2, textTransform: "uppercase", fontSize: 11, fontWeight: "800" },
  opsMoney: { color: "#fff", fontFamily: serif, fontSize: 40, marginTop: 4 },
  opsSub: { color: "rgba(255,255,255,0.82)", fontSize: 13, marginTop: 4 },
  opsSection: { color: "#7a1f3f", fontFamily: serif, fontSize: 22, marginTop: 2 },
  opsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  opsTile: { width: "48%", flexGrow: 1, borderRadius: 20, padding: 14, gap: 6, minHeight: 118 },
  opsIcon: { width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  opsLabel: { fontSize: 16, fontWeight: "800" },
  opsCopy: { color: "#6d6258", fontSize: 12 },
  deskGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  deskCover: { width: "100%", height: 180, borderRadius: 16, backgroundColor: "#efe4da" },
  holdBadge: {
    position: "absolute",
    left: 8,
    top: 8,
    backgroundColor: "#9e2b45",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  holdBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },
  holdFlag: {
    alignSelf: "flex-start",
    backgroundColor: "#9e2b45",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  holdFlagText: { color: "#fff", fontSize: 13, fontWeight: "800", letterSpacing: 0.4 },
  deskHero: { width: 260, height: 340, borderRadius: 18, backgroundColor: "#efe4da" },
  deskMini: { width: 56, height: 72, borderRadius: 10, backgroundColor: "#efe4da" },
  deskSearch: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#efe4d2",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: "#38221e",
  },
  deskChip: { backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  deskChipOn: { backgroundColor: "#7a1f3f" },
  deskChipText: { color: "#5c463f", fontSize: 13 },
  deskChipTextOn: { color: "#fff" },
  deskTabText: { fontSize: 9, color: "#8d736c" },
  actionCard: {
    marginTop: 14,
    backgroundColor: "#fff",
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    shadowColor: "#33101f",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  actionBusy: { opacity: 0.6 },
  actionKicker: {
    textAlign: "center",
    color: "#b98d2f",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    fontSize: 11,
    marginBottom: 12,
  },
  actionRow: { flexDirection: "row", alignItems: "center" },
  actionItem: { flex: 1, alignItems: "center", gap: 4 },
  actionSplit: { width: 1, alignSelf: "stretch", backgroundColor: "#efe6da" },
  actionIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  actionWhats: { backgroundColor: "#1f7a4d" },
  actionSave: { backgroundColor: "#f8efe8" },
  actionLabel: { color: "#38221e", fontSize: 15, fontWeight: "700" },
  actionLabelOn: { color: "#1f7a4d" },
  actionLabelHold: { color: "#9e2b45" },
  actionHint: { color: "#8d736c", fontSize: 12 },
  actionNote: { textAlign: "center", color: "#7a1f3f", fontSize: 13, marginTop: 10 },
  signalMini: { flexDirection: "row", gap: 6, marginTop: 8 },
  signalMiniBtn: { flex: 1, borderRadius: 999, paddingVertical: 6, alignItems: "center", backgroundColor: "#f6f1eb" },
  signalMiniText: { color: "#6d6258", fontSize: 12, fontWeight: "700" },
  signalGreen: { backgroundColor: "#1f7a4d" },
  signalRed: { backgroundColor: "#9e2b45" },
  signalIdle: { backgroundColor: "#f6f1eb" },
  histShop: { fontFamily: serif, fontSize: 22, color: "#16100d" },
  histMeta: { color: "#6d6258" },
  histTotal: { fontFamily: serif, fontSize: 22, color: "#16100d", marginTop: 6 },
  slipWhen: { color: "#8a7b70", marginTop: 8 },
  slipBack: { textAlign: "center", color: "#7a1f3f", marginTop: 14, fontSize: 15 },
  kicker: { color: "#b98d2f", letterSpacing: 2, textTransform: "uppercase", fontSize: 11 },
  pageTitle: { fontFamily: serif, fontSize: 42, color: "#16100d", marginTop: 2 },
  lede: { color: "#6d6258", fontSize: 15, lineHeight: 21, paddingHorizontal: 20, marginTop: 6 },
  back: { color: "#7a1f3f", fontSize: 15, paddingBottom: 8 },
  backBar: { paddingTop: 46, paddingHorizontal: 16, paddingBottom: 6, backgroundColor: "#f3eee4" },
  backBtn: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  backFloat: { position: "absolute", top: 50, left: 14, zIndex: 6 },
  backCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#210a17",
    borderWidth: 2,
    borderColor: "#f7f1e7",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#16100d",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  chevron: {
    width: 11,
    height: 11,
    marginLeft: 4,
    borderLeftWidth: 2.5,
    borderBottomWidth: 2.5,
    borderColor: "#f7f1e7",
    transform: [{ rotate: "45deg" }],
  },
  backLabel: { fontSize: 17, color: "#16100d" },
  kinds: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingTop: 16 },
  kindWord: { fontFamily: serif, fontSize: 22, color: "#8a7b70" },
  kindLive: { color: "#16100d" },
  kindDot: { color: "#c4b39a", fontSize: 22 },
  store: { flex: 1, backgroundColor: "#f7f1e7" },
  jewelHead: {
    paddingTop: 52,
    paddingHorizontal: 18,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  jewelMark: { fontFamily: serif, fontSize: 30, color: "#fff", fontStyle: "italic", lineHeight: 32 },
  jewelSub: { color: "#f0c869", fontSize: 10, letterSpacing: 1.6, textTransform: "uppercase", marginTop: 2 },
  jewelTitle: { fontFamily: serif, fontSize: 26, color: "#fff" },
  jewelKicker: { color: "#f0c869", letterSpacing: 2.2, textTransform: "uppercase", fontSize: 11, fontWeight: "800" },
  jewelOut: { color: "#f0c869", fontSize: 16, fontWeight: "800", width: 38, textAlign: "center" },
  jewelIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(240,200,105,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  jewelTabs: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: "#2a1018",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(240,200,105,0.38)",
    flexDirection: "row",
    paddingTop: 8,
    paddingBottom: 8,
    shadowColor: "#1a0610",
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  jewelTabText: { fontSize: 10, color: "rgba(255,255,255,0.62)", fontWeight: "600" },
  jewelTabsTablet: { left: 28, right: 28, paddingTop: 10, paddingBottom: 10 },
  jewelTabTextTablet: { fontSize: 13 },
  jewelTabOn: { color: "#f0c869", fontWeight: "800" },
  jewelTabLive: { backgroundColor: "rgba(240,200,105,0.14)", marginHorizontal: 2, borderRadius: 16, paddingVertical: 4 },
  navyBar: {
    paddingTop: 52,
    paddingHorizontal: 18,
    paddingBottom: 8,
    backgroundColor: "#f6f1eb",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navyIcons: { flexDirection: "row", alignItems: "center", gap: 8 },
  navyIcon: { color: "#7a1f3f", fontSize: 16, fontWeight: "700" },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#fff", borderWidth: 1, borderColor: "#efe4d2", alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#7a1f3f",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  shopMark: { fontFamily: serif, fontSize: 30, color: "#7a1f3f", fontStyle: "italic", lineHeight: 30 },
  brandLockup: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandLogo: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: "#eadfd0" },
  brandSub: { color: "#8d736c", fontSize: 10, letterSpacing: 1.6, textTransform: "uppercase", marginTop: 1 },
  wishTitle: { fontFamily: serif, fontSize: 26, color: "#7a1f3f" },
  wishCount: { color: "#7a1f3f", fontSize: 16, fontWeight: "700", width: 38, textAlign: "center" },
  wishEmpty: { paddingHorizontal: 28, paddingTop: 48, alignItems: "center", gap: 10 },
  wishEmptyTitle: { fontFamily: serif, fontSize: 28, color: "#7a1f3f", textAlign: "center" },
  wishEmptyCopy: { color: "#6d6258", fontSize: 15, lineHeight: 22, textAlign: "center" },
  wishGo: { paddingHorizontal: 22, marginTop: 8 },
  searchWrap: { backgroundColor: "#f7f1e7", paddingHorizontal: 18, paddingTop: 6, paddingBottom: 4 },
  searchBox: {
    height: 48,
    borderRadius: 24,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#efe4d2",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 8,
    shadowColor: "#33101f",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  searchGlyph: { fontSize: 16, color: "#7a1f3f", marginRight: 6 },
  searchInput: { flex: 1, fontSize: 14, color: "#38221e", paddingVertical: 0 },
  heartTop: { fontSize: 22, color: "#111111" },
  bagHit: { alignItems: "center", marginRight: 8 },
  bagMark: { fontSize: 11, fontWeight: "700", color: "#111111" },
  bagCount: { fontSize: 11, fontWeight: "800", color: "#e10600" },
  shopProfile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },
  shopProfileText: { fontSize: 14, fontWeight: "700", color: "#111111" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 28, marginBottom: 14, paddingHorizontal: 18 },
  titleRowTablet: { paddingHorizontal: 24 },
  titleRule: { flex: 1, height: 1, backgroundColor: "#e8c87a" },
  blockTitle: {
    textAlign: "center",
    color: "#7a1f3f",
    fontFamily: serif,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  blockTitleTablet: { paddingHorizontal: 24 },
  kindRow: { flexDirection: "row", gap: 12, paddingHorizontal: 18, marginTop: 18 },
  kindRowTablet: { paddingHorizontal: 24, gap: 16 },
  kindCard: { flex: 1 },
  kindPhoto: { height: 180, borderRadius: 20, overflow: "hidden", backgroundColor: "#efe4da" },
  kindPhotoTablet: { height: 240 },
  kindShade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 56, backgroundColor: "rgba(60,16,24,0.45)" },
  kindLabel: { position: "absolute", left: 10, right: 10, bottom: 14, textAlign: "center", fontSize: 14, fontWeight: "800", letterSpacing: 2.2, color: "#fff" },
  bannerBlock: { marginTop: 16 },
  banner: { marginHorizontal: 18, height: 268, borderRadius: 28, overflow: "hidden", backgroundColor: "#4a1c18" },
  bannerTablet: { height: 340, marginHorizontal: 24 },
  bannerScrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: 128, backgroundColor: "rgba(28,8,12,0.48)" },
  bannerGlow: { position: "absolute", top: -70, right: -30, width: 210, height: 210, borderRadius: 105, backgroundColor: "rgba(233,196,106,0.28)" },
  bannerCopy: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: "#2a1018" },
  bannerTitle: { color: "#7a1f3f", fontFamily: serif, fontSize: 28, fontWeight: "700" },
  bannerTitleChip: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.92)", overflow: "hidden", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  shopNowPill: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: "#7a1f3f",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  shopNowText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  dealRail: { paddingHorizontal: 16, gap: 12, paddingTop: 14 },
  dealRailTablet: { paddingHorizontal: 24 },
  mosaic: { flexDirection: "row", gap: 10, paddingHorizontal: 16, height: 292 },
  mosaicTablet: { paddingHorizontal: 24, height: 420, gap: 14 },
  mosaicBig: { flex: 1.15, borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  mosaicSide: { flex: 1, gap: 10 },
  mosaicSmall: { flex: 1, borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  mosaicHit: { position: "absolute", left: 4, right: 4, bottom: 4 },
  mosaicLabel: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: "hidden",
    color: "#38221e",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  quad: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 },
  quadTablet: { paddingHorizontal: 24, gap: 12 },
  quadTile: { borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  quadChip: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  quadLabel: { color: "#38221e", fontFamily: serif, fontSize: 14, textAlign: "center" },
  viewAll: { marginHorizontal: 18, marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  viewAllText: { color: "#7a1f3f", fontSize: 15, fontWeight: "700" },
  bandCard: {
    marginHorizontal: 18,
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#fffaf4",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#ead7b4",
    padding: 10,
    shadowColor: "#33101f",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  bandCover: { width: 78, height: 104, borderRadius: 16, overflow: "hidden", backgroundColor: "#f4efe6", borderWidth: 1, borderColor: "#e8c87a" },
  bandInfo: { flex: 1 },
  bandKicker: { color: "#b98d2f", fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", fontWeight: "700", marginBottom: 3 },
  bandTitle: { color: "#3a1020", fontFamily: serif, fontSize: 20 },
  bandCount: { color: "#8d736c", fontSize: 12, marginTop: 4 },
  bandGo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f6efe4",
    alignItems: "center",
    justifyContent: "center",
  },
  libraryHead: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, backgroundColor: "#f7f1e7" },
  libraryKicker: { color: "#b98d2f", fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", fontWeight: "700" },
  libraryTitle: { color: "#3a1020", fontFamily: serif, fontSize: 26, marginTop: 4 },
  libraryHint: { color: "#8d736c", fontSize: 12, marginTop: 4 },
  libraryBack: { color: "#7a1f3f", fontSize: 14, fontWeight: "700", marginBottom: 8 },
  modeToggle: { flexDirection: "row", gap: 8, marginTop: 12 },
  modeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e8c87a",
    backgroundColor: "#fffaf4",
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  modeBtnOn: { backgroundColor: "#7a1f3f", borderColor: "#7a1f3f" },
  modeBtnText: { color: "#7a1f3f", fontSize: 13, fontWeight: "700" },
  modeBtnTextOn: { color: "#fff" },
  trendFlag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#7a1f3f",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  trendFlagText: { color: "#f0c869", fontSize: 10, fontWeight: "700" },
  trendRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingVertical: 4 },
  noticeBanner: {
    position: "absolute",
    left: 14,
    right: 14,
    top: 108,
    zIndex: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#3a1020",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#1b1012",
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  noticeBannerTitle: { color: "#fff", fontWeight: "800", fontSize: 14 },
  noticeBannerBody: { color: "rgba(255,255,255,0.78)", fontSize: 12, marginTop: 2 },
  pingCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#f0e0c8",
    borderLeftWidth: 4,
    borderLeftColor: "#b98d2f",
    padding: 12,
    gap: 8,
    shadowColor: "#33101f",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  pingHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  pingTitle: { flex: 1, color: "#33101f", fontFamily: serif, fontWeight: "700", fontSize: 15 },
  pingWho: { color: "#7a3a42", fontSize: 13 },
  pingMeta: { flexDirection: "row", alignItems: "center", gap: 10 },
  pingThumb: { width: 44, height: 56, borderRadius: 10, backgroundColor: "#f4efe6" },
  orderShot: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  orderShotRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  orderShotCard: { width: 56 },
  orderShotPhoto: { width: 56, height: 72, borderRadius: 8, backgroundColor: "#f4efe6" },
  orderShotName: { marginTop: 4, fontSize: 10, fontWeight: "700", color: "#33101f" },
  peekPage: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(20,10,14,0.94)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 40,
    paddingHorizontal: 12,
  },
  peekName: { marginTop: 12, color: "#fff", fontWeight: "700", fontSize: 16, textAlign: "center" },
  peekHint: { marginTop: 6, color: "rgba(255,255,255,0.7)", fontSize: 13 },
  pingTotal: { color: "#b98d2f", fontWeight: "800", fontSize: 16, marginTop: 2 },
  tabOn: { color: "#7a1f3f" },
  shopBar: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: "#fff",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#f0e6d6",
    flexDirection: "row",
    paddingTop: 10,
    paddingBottom: 10,
    shadowColor: "#33101f",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  shopTab: { flex: 1, alignItems: "center", gap: 2 },
  shopTabMark: { fontSize: 15, fontWeight: "700", color: "#5c463f" },
  shopTabText: { fontSize: 11, color: "#8d736c" },
  sectionRail: { paddingHorizontal: 12, gap: 10, paddingTop: 10 },
  railLabel: { marginTop: 22, marginBottom: 6, paddingHorizontal: 18, color: "#7a1f3f", fontFamily: serif, fontSize: 22 },
  railLabelTablet: { paddingHorizontal: 24 },
  albums: { paddingHorizontal: 18, gap: 14, paddingTop: 8, paddingBottom: 4 },
  albumsTablet: { paddingHorizontal: 24 },
  album: { width: 72, height: 72, borderRadius: 36, overflow: "hidden", backgroundColor: "#f4efe6", borderWidth: 2, borderColor: "#e8c87a" },
  albumPhoto: { width: "100%", height: "100%" },
  albumOn: { borderWidth: 2, borderColor: "#7a1f3f" },
  albumName: { width: 72, marginTop: 7, fontSize: 12, lineHeight: 15, textAlign: "center", color: "#4a3a33" },
  emptyAlbum: { color: "#6d6258", paddingHorizontal: 20, paddingTop: 28, fontSize: 15 },
  albumNameOn: { color: "#16100d" },
  grid: { paddingBottom: 110, backgroundColor: "#f7f1e7" },
  gridKeypad: { paddingBottom: 24 },
  gridRow: { gap: 12, paddingHorizontal: 16, marginTop: 12 },
  gridRowTablet: { paddingHorizontal: 24 },
  libraryGrid: { paddingBottom: 110, backgroundColor: "#f7f1e7" },
  libraryRow: { gap: 2, marginTop: 2 },
  libBar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 4, rowGap: 4, paddingHorizontal: 6, paddingVertical: 6 },
  libPriceText: { color: "#7a1f3f", fontSize: 13, fontWeight: "800" },
  libIcon: { backgroundColor: "#f4ece2", alignItems: "center", justifyContent: "center" },
  cardBar: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 8 },
  cardTag: { color: "#b5651d", fontSize: 11, fontWeight: "800", paddingHorizontal: 2, paddingTop: 4 },
  libQty: { position: "absolute", top: -5, right: -3, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: "#f0c869", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  libQtyText: { color: "#2a1018", fontSize: 10, fontWeight: "800" },
  premiumAlbum: { backgroundColor: "#2a1018", borderColor: "#f0c869", alignItems: "center", justifyContent: "center" },
  premiumCard: { backgroundColor: "#2a1018", borderColor: "#f0c869" },
  premiumFact: { backgroundColor: "#2a1018", color: "#f0c869", borderColor: "#f0c869", fontWeight: "800" },
  dealCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ead7b4",
    padding: 6,
    paddingBottom: 10,
    shadowColor: "#33101f",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  tile: { borderRadius: 12, overflow: "hidden", backgroundColor: "#f4f1ec" },
  photoWell: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#f4f1ec" },
  photoFit: { width: "100%", height: "100%" },
  tileLoader: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", backgroundColor: "#e9ded0" },
  skLine: { height: 12, borderRadius: 6, backgroundColor: "#e2d4c2", marginVertical: 5 },
  skTitle: { width: 120, height: 16, borderRadius: 8, backgroundColor: "#ecd9c4" },
  offBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "#1f7a4d",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  offBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  dealBody: { paddingHorizontal: 2, paddingTop: 4, gap: 2 },
  cardPrices: { paddingHorizontal: 2, paddingBottom: 2, paddingTop: 2 },
  salePrice: { color: "#1c1c1c", fontSize: 15, fontWeight: "800" },
  mrpPrice: { color: "#9a9088", fontSize: 11, textDecorationLine: "line-through" },
  offGreen: { color: "#1f7a4d", fontSize: 12, fontWeight: "800" },
  offInline: { color: "#7a1f3f", fontSize: 12, fontWeight: "800" },
  addBtn: { marginTop: 10, backgroundColor: "#7a1f3f", borderRadius: 12, paddingVertical: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 },
  qtyRow: {
    marginTop: 10,
    backgroundColor: "#7a1f3f",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  qtyHit: { width: 36, height: 34, alignItems: "center", justifyContent: "center" },
  qtyNum: { color: "#fff", fontSize: 15, fontWeight: "700" },
  qtyBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, borderRadius: 14 },
  addBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
  tileHeart: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#f4ece2", alignItems: "center", justifyContent: "center" },
  tileHeartOn: { backgroundColor: "#7a1f3f" },
  tilePeek: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#f4ece2", alignItems: "center", justifyContent: "center" },
  tileHeartMark: { fontSize: 16, color: "#111111" },
  tileAdd: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#7a1f3f", alignItems: "center", justifyContent: "center" },
  tileQty: { flexDirection: "row", alignItems: "center", backgroundColor: "#7a1f3f", borderRadius: 17, paddingHorizontal: 2, height: 34 },
  tileQtyHit: { width: 26, height: 34, alignItems: "center", justifyContent: "center" },
  tileQtyNum: { color: "#fff", fontSize: 14, fontWeight: "800", minWidth: 14, textAlign: "center" },
  heartOn: { color: "#7a1f3f" },
  tileName: { color: "#33201f", fontSize: 13, fontWeight: "700", lineHeight: 17, paddingHorizontal: 2, paddingTop: 8, minHeight: 34 },
  galleryCat: { color: "#7a1f3f", fontSize: 12, fontWeight: "700", paddingHorizontal: 2, paddingTop: 8 },
  galleryChip: { backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "#eadfd4" },
  galleryChipOn: { backgroundColor: "#7a1f3f", borderColor: "#7a1f3f" },
  galleryChipText: { color: "#5c463f", fontSize: 13, fontWeight: "700" },
  galleryChipTextOn: { color: "#fff" },
  brandLine: { color: "#b98d2f", fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase" },
  tilePrice: { color: "#e6d3ae", fontSize: 12, marginTop: 2 },
  muted: { color: "#6d6258" },
  dock: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 18,
    backgroundColor: "#210a17",
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dockKicker: { color: "#e6d3ae", fontSize: 12 },
  dockTotal: { color: "#f7f1e7", fontFamily: serif, fontSize: 26 },
  dockGo: { color: "#f7f1e7", fontSize: 15 },
  product: { flex: 1, backgroundColor: "#f8f3ec" },
  productTop: {
    paddingTop: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  heartHit: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: "#fffaf3", borderWidth: 2, borderColor: "#f7f1e7" },
  heartFloat: { position: "absolute", top: 50, right: 14, zIndex: 6 },
  heartMark: { fontSize: 22, color: "#16100d" },
  stage: { backgroundColor: "#f1e9dd" },
  productScroll: { flex: 1, backgroundColor: "#f8f3ec" },
  photoPill: {
    position: "absolute",
    right: 12,
    bottom: 12,
    backgroundColor: "rgba(27,22,18,0.72)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  photoPillText: { color: "#f7f1e7", fontSize: 12 },
  thumbs: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 6,
    backgroundColor: "#f6f1eb",
  },
  viewMore: {
    position: "absolute",
    top: 0,
    left: 0,
    borderRadius: 8,
    backgroundColor: "rgba(27,22,18,0.62)",
    alignItems: "center",
    justifyContent: "center",
  },
  viewMoreText: { color: "#f7f1e7", fontSize: 12 },
  viewMoreCount: { color: "#f7f1e7", fontSize: 16, marginTop: 2 },
  zoomChip: { backgroundColor: "#7a1f3f", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 6 },
  zoomChipText: { color: "#f7f1e7", fontSize: 13 },
  zoomPage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    backgroundColor: "#fff",
  },
  zoomTop: {
    paddingTop: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  zoomCount: { color: "#16100d", fontSize: 15 },
  zoomHint: { textAlign: "center", color: "#6d6258", marginTop: 8 },
  thumbPhoto: { borderRadius: 10, backgroundColor: "#f3eee4", borderWidth: 1, borderColor: "#e7dfd0" },
  thumbOn: { borderWidth: 2, borderColor: "#7a1f3f" },
  productBody: { paddingBottom: 28, backgroundColor: "#f6f1eb" },
  productCopy: { paddingHorizontal: 18, paddingTop: 16, gap: 6 },
  viewerName: { fontFamily: serif, fontSize: 32, color: "#38221e" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 4 },
  viewerPrice: { fontFamily: serif, fontSize: 28, color: "#7a1f3f" },
  mrp: { color: "#a89890", textDecorationLine: "line-through", fontSize: 15 },
  offTag: { color: "#7a1f3f", fontSize: 15, fontWeight: "700" },
  factRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  fact: { backgroundColor: "#fff", color: "#5c463f", borderRadius: 999, borderWidth: 1, borderColor: "#efe4d2", paddingHorizontal: 12, paddingVertical: 6, overflow: "hidden", fontSize: 13 },
  stockLine: { color: "#7a1f3f", marginTop: 2 },
  moreLabel: { marginTop: 22, marginBottom: 4, color: "#7a1f3f", fontFamily: serif, fontSize: 22 },
  moreGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 10 },
  buyBar: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#f0e6d6",
  },
  wishBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#eadfd6",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    flexDirection: "row",
    gap: 6,
    backgroundColor: "#fff",
  },
  wishBtnOn: { borderColor: "#7a1f3f", backgroundColor: "#f8efe8" },
  wishBtnText: { color: "#38221e", fontSize: 14, fontWeight: "600" },
  wishBtnTextOn: { color: "#7a1f3f" },
  cartBtn: { flex: 1.5, backgroundColor: "#7a1f3f", borderRadius: 16, alignItems: "center", justifyContent: "center", paddingVertical: 15 },
  cartBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  orderLink: { paddingBottom: 12, alignItems: "center", backgroundColor: "#fff" },
  orderLinkText: { color: "#7a1f3f", fontSize: 14 },
  shopRow: { gap: 8, paddingVertical: 8 },
  shop: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: "#e7dfd0" },
  shopOn: { backgroundColor: "#210a17" },
  shopText: { color: "#16100d" },
  shopTextOn: { color: "#f7f1e7" },
  field: { gap: 4, marginTop: 8 },
  input: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: "#eadfd2", paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: "#16100d" },
  inputMulti: { minHeight: 76, textAlignVertical: "top" },
  fetchBtn: { marginTop: 12, borderWidth: 1, borderColor: "#7a1f3f", borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  fetchBtnText: { color: "#7a1f3f", fontSize: 15 },
  locNote: { color: "#6d6258", marginTop: 8 },
  orderPad: { paddingHorizontal: 18, paddingBottom: 36, gap: 12 },
  orderLede: { color: "#6d6258", fontSize: 15, lineHeight: 21, marginBottom: 4 },
  formError: { color: "#7a1f3f", marginTop: 8 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  thumb: { width: 52, height: 68, borderRadius: 10 },
  lineCopy: { flex: 1 },
  lineName: { fontFamily: serif, fontSize: 18, color: "#16100d" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepMark: { fontSize: 22, color: "#7a1f3f", paddingHorizontal: 4 },
  stepQty: { fontSize: 16, color: "#16100d", minWidth: 16, textAlign: "center" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginVertical: 12 },
  total: { fontFamily: serif, fontSize: 32, color: "#16100d" },
  maroon: { backgroundColor: "#7a1f3f", borderRadius: 999, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  maroonText: { color: "#f7f1e7", fontSize: 16 },
  off: { opacity: 0.4 },
  slipPage: { paddingHorizontal: 20, paddingTop: 8 },
  slipScroll: { paddingBottom: 24 },
  slip: { marginTop: 18, backgroundColor: "#fffaf3", borderRadius: 24, padding: 22, gap: 8 },
  slipHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  slipKicker: { color: "#7a1f3f", fontSize: 11, fontWeight: "800", letterSpacing: 2.2, textTransform: "uppercase" },
  slipBrand: { fontFamily: serif, fontSize: 36, color: "#16100d" },
  slipCode: { backgroundColor: "#7a1f3f", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  slipCodeText: { color: "#fff", fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  slipStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#f6ecd8",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 4,
  },
  slipStatusOn: { backgroundColor: "#e3f0e6" },
  slipStatusText: { color: "#8a6a20", fontSize: 12, fontWeight: "700" },
  slipStatusTextOn: { color: "#2f6b4f" },
  slipWho: { marginTop: 10, gap: 2 },
  slipWhoName: { fontFamily: serif, fontSize: 22, color: "#16100d" },
  slipNote: { color: "#5c463f", fontSize: 14, fontStyle: "italic", marginTop: 4 },
  slipRule: { height: 1, backgroundColor: "#eadfd2", marginVertical: 10 },
  slipItemName: { fontFamily: serif, fontSize: 17, color: "#16100d" },
  slipItemMeta: { color: "#8d736c", fontSize: 13, marginTop: 1 },
  slipItemAmt: { fontFamily: serif, fontSize: 17, color: "#16100d", fontWeight: "700" },
  slipTotalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  slipTotalLabel: { color: "#5c463f", fontSize: 14, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
  slipTotalValue: { fontFamily: serif, fontSize: 30, color: "#7a1f3f" },
  slipBy: { color: "#8d736c", fontSize: 12, marginTop: 6 },
  slipLine: { fontSize: 16, color: "#16100d", lineHeight: 22 },
});

export default function SutraApp() {
  return (
    <SafeAreaProvider>
      <App />
    </SafeAreaProvider>
  );
}
