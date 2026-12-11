import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  AppState,
  FlatList,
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
  View,
} from "react-native";
import { Kind, collections, inr, pieces, sales, shops } from "./src/catalog";
import { houseOrigin, loadHouse, checkLogin, sendFieldOrder, fallbackSections, type HouseCategory, type HouseSection } from "./src/house";
import { photoOf, photosOf } from "./src/photos";

type Page = "gallery" | "viewer" | "wishlist" | "cart" | "order" | "slip" | "profile" | "history" | "desk";

type Rep = { id: string; name: string; area: string; phone: string; role: "super" | "admin" | "sales" };

const deskLogins: Rep[] = [
  { id: "super", name: "Ananya Shah", area: "All territories", phone: "98250 10001", role: "super" },
  { id: "admin", name: "Rohan Mehta", area: "Catalog desk", phone: "98250 10002", role: "admin" },
];

type PastLine = { id: string; name: string; qty: number; amount: number };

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
};

const orderBook = new Map<string, PastOrder[]>();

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
};

const serif = Platform.OS === "ios" ? "Georgia" : "serif";

function localLibrary(): Shot[] {
  return pieces.map((item) => {
    const collection = collections.find((entry) => entry.id === item.collectionId);
    return {
      id: item.id,
      collectionId: item.collectionId,
      collectionName: collection?.name ?? "House",
      kind: collection?.kind ?? "saree",
      name: item.name,
      brand: (collection?.kind ?? "saree") === "saree" ? "Bawani" : "",
      fabric: item.fabric,
      price: item.price,
      mrp: item.mrp,
      stock: item.stock,
      photos: photosOf(item.id),
      source: photoOf(item.id),
    };
  });
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const [person, setPerson] = useState<Rep | null>(null);
  const [loginId, setLoginId] = useState("");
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
  const [bannerId, setBannerId] = useState("s1");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [photoAt, setPhotoAt] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [viewerFrom, setViewerFrom] = useState<Page>("gallery");
  const [wish, setWish] = useState<Record<string, true>>({});
  const [tray, setTray] = useState<Record<string, number>>({});
  const [shop, setShop] = useState(shops[0].shop);
  const [buyer, setBuyer] = useState("");
  const [address, setAddress] = useState("");
  const [postcode, setPostcode] = useState("");
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [place, setPlace] = useState("");
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState<PastOrder[]>([]);
  const [deskOrders, setDeskOrders] = useState<
    { id: string; salesName: string; buyer: string; pin: string; place: string; total: number; at: string }[]
  >([]);
  const [deskCloth, setDeskCloth] = useState<{ id: string; name: string; collectionName: string; uri: string }[]>([]);
  const [reached, setReached] = useState<boolean | null>(null);
  const [reading, setReading] = useState<PastOrder | null>(null);
  const [menuFrom, setMenuFrom] = useState<Page>("gallery");
  const [cartFrom, setCartFrom] = useState<Page>("gallery");
  const placeAsked = useRef(false);
  const uploadedMark = useRef("");

  async function loadPlace() {
    setLocating(true);
    setLocNote(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocNote("Location is off. Type the pin code.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const spots = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      let spot: { district?: string | null; city?: string | null; subregion?: string | null; region?: string | null } | undefined = spots[0];
      let code = (spots[0]?.postalCode ?? "").replace(/\D/g, "").slice(0, 6);
      if (!code) {
        const found = await pinFromMap(pos.coords.latitude, pos.coords.longitude);
        if (found) {
          code = found.pin;
          spot = { district: found.suburb, city: found.city, region: found.state };
        }
      }
      setSpot({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      if (code) setPostcode(code);
      const area = spot ? areaLine(spot) : "";
      if (area) setPlace(area);
      setLocNote(code ? `Pin ${code}${area ? ` · ${area}` : ""}` : "Location found. Type the pin code if it is missing.");
    } catch {
      setLocNote("Could not read this place. Type the pin code.");
    } finally {
      setLocating(false);
    }
  }

  useEffect(() => {
    if (!person || page === "gallery") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (zoomOpen) setZoomOpen(false);
      else if (page === "viewer") setPage(viewerFrom === "wishlist" ? "wishlist" : "gallery");
      else if (page === "order") setPage("cart");
      else if (page === "cart") setPage(cartFrom === "viewer" ? "viewer" : cartFrom === "profile" ? "profile" : "gallery");
      else if (page === "wishlist") setPage(menuFrom === "profile" ? "profile" : "gallery");
      else if (page === "slip" || page === "history") setPage(page === "slip" ? "history" : "profile");
      else setPage("gallery");
      return true;
    });
    return () => sub.remove();
  }, [cartFrom, menuFrom, page, person, viewerFrom, zoomOpen]);

  useEffect(() => {
    if (page !== "order") {
      placeAsked.current = false;
      return;
    }
    if (placeAsked.current || postcode) return;
    placeAsked.current = true;
    void loadPlace();
  }, [page, postcode]);

  useEffect(() => {
    if (!person || person.role === "sales") return;
    let live = true;
    async function pull() {
      try {
        const response = await fetch(`${houseOrigin()}/api/orders`);
        if (response.ok) {
          const body = (await response.json()) as {
            orders?: { id: string; salesName: string; buyer: string; pin: string; place: string; total: number; at: string }[];
          };
          if (live && body.orders) setDeskOrders(body.orders);
        }
      } catch {
        /* the phone will try again */
      }
      const house = await loadHouse();
      if (!live || !house) return;
      const remote = house.pieces;
      const origin = house.origin;
      setDeskCloth(
        remote
          .filter((item) => (item.photos?.length ? item.photos : [item.photo]).some((photo) => photo.includes("/uploads/")))
          .map((item) => {
            const photo = (item.photos ?? []).find((src) => src.includes("/uploads/")) ?? item.photo;
            return {
              id: item.id,
              name: item.name,
              collectionName: house.categories.find((category) => category.id === item.collectionId)?.name || item.collectionName,
              uri: photo.startsWith("http") ? photo : `${origin}${photo}`,
            };
          }),
      );
    }
    void pull();
    const timer = setInterval(() => void pull(), 6000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [person]);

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
      const stamp = `${(house.sections ?? []).map((item) => item.title + item.collectionId).join(",")}@${house.categories.map((item) => item.id + item.name).join(",")}@${remote
        .map((item) => `${item.id}:${item.name}:${item.collectionId}:${(item.photos?.length ? item.photos : [item.photo]).join(",")}`)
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
      setRemoteCategories(house.categories);
      const origin = house.origin;
      const shotOf = (photo: string) => {
        const url = photo.startsWith("http") ? photo : `${origin}${photo}`;
        return { uri: photo.includes("/cloth/") ? `${url}?v=2` : url };
      };
      const categoryName = (id: string, fallback: string) => house.categories.find((item) => item.id === id)?.name || fallback;
      setLibrary(
        remote.map((item) => {
          const photos = (item.photos?.length ? item.photos : [item.photo]).map(shotOf);
          return {
            id: item.id,
            collectionId: item.collectionId,
            collectionName: categoryName(item.collectionId, item.collectionName),
            kind: item.kind,
            name: item.name,
            brand: item.brand || (item.kind === "saree" ? "Bawani" : ""),
            fabric: item.fabric,
            price: item.price,
            mrp: item.mrp,
            stock: item.stock,
            photos,
            source: photos[0],
          };
        }),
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

  const albums = useMemo(() => {
    return remoteCategories.map((item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind,
      ground: item.ground,
      cover: library.find((shot) => shot.collectionId === item.id) ?? null,
    }));
  }, [library, remoteCategories]);

  const activeAlbum = albums.find((item) => item.id === collectionId) ?? albums[0];
  const rail = library
    .filter((item) => item.collectionId === activeAlbum?.id)
    .sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u")));
  const needle = query.trim().toLowerCase();
  const gridData = (needle
    ? library.filter((item) => `${item.name} ${item.collectionName}`.toLowerCase().includes(needle))
    : onHome
      ? []
      : rail
  ).sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u")));
  const focus = library.find((item) => item.id === focusId) ?? null;
  const lines = useMemo(
    () =>
      Object.entries(tray)
        .map(([id, qty]) => {
          const shot = library.find((item) => item.id === id);
          return shot && qty > 0 ? { shot, qty } : null;
        })
        .filter((line): line is { shot: Shot; qty: number } => line !== null),
    [library, tray],
  );
  const total = lines.reduce((sum, line) => sum + line.shot.price * line.qty, 0);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const wishCount = Object.keys(wish).length;
  const wished = library.filter((item) => wish[item.id]);
  const tile = (width - 48) / 2;
  const thumb = Math.floor((width - 32 - 18) / 4);
  const hero = Math.min(Math.round(width * 1.05), Math.round(height * 0.5));
  const card = (width - 40) / 2;

  function add(id: string) {
    const shot = library.find((item) => item.id === id);
    if (!shot) return;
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

  function showSection(section: HouseSection) {
    setBannerId(section.id);
    setCollectionId(section.collectionId);
    setOnHome(false);
    setQuery("");
  }

  function openKind(kind: Kind) {
    setFilter(kind);
    const first = library.find((item) => item.kind === kind);
    if (first) setCollectionId(first.collectionId);
    setOnHome(false);
    setQuery("");
  }

  function openShot(shot: Shot) {
    setViewerFrom(page === "wishlist" ? "wishlist" : "gallery");
    setZoomOpen(false);
    setFocusId(shot.id);
    setPhotoAt(0);
    setPage("viewer");
  }

  function openCart() {
    setCartFrom(page === "viewer" || page === "profile" ? page : "gallery");
    setPage("cart");
  }

  function openOrder() {
    if (count === 0) return;
    setPage("order");
  }

  function goBack() {
    if (zoomOpen) {
      setZoomOpen(false);
      return;
    }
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
    setPage("gallery");
    setTray({});
    setWish({});
    setZoomOpen(false);
  }

  function remember(order: PastOrder) {
    if (!person) return;
    const next = [order, ...(orderBook.get(person.id) ?? [])];
    orderBook.set(person.id, next);
    setHistory(next);
    setReading(order);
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
      return next;
    });
    setReading((current) => (current ? stamp(current) : current));
  }

  function showPhoto(at: number) {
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
    const id = loginId.trim().toLowerCase();
    const code = pin.trim();
    const local = sales.find((item) => item.id === id);
    if (local) {
      const localPin = local.phone.replace(/\D/g, "").slice(-4);
      if (localPin !== code) {
        setSignError("That ID and PIN do not match.");
        return;
      }
      setPerson({ id: local.id, name: local.name, area: local.area, phone: local.phone, role: "sales" });
      setHistory(orderBook.get(local.id) ?? []);
      setPlace(local.area);
      setSignError(null);
      return;
    }
    const desk = deskLogins.find((item) => item.id === id);
    if (desk) {
      if (desk.phone.replace(/\D/g, "").slice(-4) !== code) {
        setSignError("That ID and PIN do not match.");
        return;
      }
      setPerson(desk);
      setPage("desk");
      setSignError(null);
      return;
    }
    const remote = await checkLogin(id, code);
    if (!remote) {
      setSignError("That ID and PIN do not match.");
      return;
    }
    if (remote.role === "super" || remote.role === "admin") {
      setPerson({
        id: remote.id,
        name: remote.name,
        area: remote.area,
        phone: "",
        role: remote.role === "super" ? "super" : "admin",
      });
      setPage("desk");
      setSignError(null);
      return;
    }
    if (remote.role !== "sales") {
      setSignError("That ID and PIN do not match.");
      return;
    }
    setPerson({ id: remote.id, name: remote.name, area: remote.area, phone: "", role: "sales" });
    setHistory(orderBook.get(remote.id) ?? []);
    setPlace(remote.area);
    setSignError(null);
  }

  if (!person) {
    return (
      <View style={styles.sign}>
        <StatusBar style="light" />
        <Text style={styles.signKicker}>Sales sign in</Text>
        <Text style={styles.signHero}>Sutra</Text>
        <Text style={styles.signCopy}>
          Super admin and admin open the order desk. Sales opens the gallery.
        </Text>
        <View style={styles.signForm}>
          <Text style={styles.signLabel}>Login ID</Text>
          <TextInput
            value={loginId}
            onChangeText={setLoginId}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="meera"
            placeholderTextColor="rgba(247,241,231,0.35)"
            style={styles.signInput}
          />
          <Text style={styles.signLabel}>PIN</Text>
          <TextInput
            value={pin}
            onChangeText={(value) => setPin(value.replace(/\D/g, "").slice(0, 4))}
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
            placeholder="4 digits"
            placeholderTextColor="rgba(247,241,231,0.35)"
            style={styles.signInput}
          />
          {signError ? <Text style={styles.signError}>{signError}</Text> : null}
          <Pressable style={styles.signButton} onPress={() => void enter()}>
            <Text style={styles.signButtonText}>Sign in</Text>
          </Pressable>
          <Text style={styles.signHint}>super · 0001{"\n"}admin · 0002{"\n"}meera · 1011</Text>
        </View>
      </View>
    );
  }

  if (person.role !== "sales") {
    return (
      <View style={styles.paper}>
        <StatusBar style="dark" />
        <ScrollView style={styles.fill} contentContainerStyle={styles.pad}>
          <View style={styles.lookHead}>
            <View>
              <Text style={styles.kicker}>{person.role === "super" ? "Super admin" : "Admin"}</Text>
              <Text style={styles.pageTitle}>{person.name.split(" ")[0]}</Text>
            </View>
            <Pressable onPress={signOut}>
              <Text style={styles.back}>Sign out</Text>
            </Pressable>
          </View>
          <Text style={styles.orderLede}>
            Photos uploaded from the computer show here, then on the sales gallery.
            {deskCloth.length === 0 ? " None yet." : ` ${deskCloth.length} uploaded.`}
          </Text>
          {deskCloth.map((piece) => (
            <View key={piece.id} style={styles.histCard}>
              <Image source={{ uri: piece.uri }} resizeMode="contain" style={styles.deskPhoto} />
              <Text style={styles.histShop}>{piece.name}</Text>
              <Text style={styles.histMeta}>{piece.collectionName}</Text>
            </View>
          ))}
          <Text style={styles.orderLede}>
            Orders written on a sales phone show up here. {deskOrders.length === 0 ? "None yet." : `${deskOrders.length} so far.`}
          </Text>
          <DeskBars orders={deskOrders} />
          {deskOrders.map((order) => (
            <View key={order.id} style={styles.histCard}>
              <Text style={styles.histShop}>{order.buyer}</Text>
              <Text style={styles.histMeta}>
                {order.salesName}
                {order.pin ? ` · Pin ${order.pin}` : ""}
                {order.place ? ` · ${order.place}` : ""}
              </Text>
              <Text style={styles.histMeta}>{writtenAt(new Date(order.at).getTime())}</Text>
              <Text style={styles.histTotal}>{inr(order.total)}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  if (page === "slip" && reading) {
    return (
      <View style={[styles.paper, styles.slipPage]}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <Text style={styles.kicker}>Order slip</Text>
        <View style={styles.slip}>
          <Text style={styles.slipBrand}>Sutra</Text>
          <Text style={styles.slipLine}>{person.name} wrote this</Text>
          <Text style={styles.slipLine}>{reading.buyer}</Text>
          {reading.shop ? <Text style={styles.slipLine}>{reading.shop}</Text> : null}
          {reading.address ? <Text style={styles.slipLine}>{reading.address}</Text> : null}
          <Text style={styles.slipLine}>{[reading.pin ? `Pin ${reading.pin}` : "", reading.place].filter(Boolean).join(" · ")}</Text>
          {reading.lines.map((line, lineIndex) => (
            <Text key={`${reading.id}-${lineIndex}`} style={styles.slipLine}>
              {line.name}  × {line.qty}   {inr(line.amount)}
            </Text>
          ))}
          {reading.note ? <Text style={styles.slipLine}>{reading.note}</Text> : null}
          <Text style={styles.slipLine}>Total  {inr(reading.total)}</Text>
          <Text style={styles.slipLine}>{reading.deskCode ? `The desk has this · ${reading.deskCode}` : "Saved on this phone. The desk is not connected."}</Text>
          <Text style={styles.slipWhen}>{writtenAt(reading.at)}</Text>
        </View>
        <Pressable style={styles.maroon} onPress={() => setPage("history")}>
          <Text style={styles.maroonText}>Order history</Text>
        </Pressable>
        <Pressable onPress={() => setPage("gallery")}>
          <Text style={styles.slipBack}>Back to the gallery</Text>
        </Pressable>
      </View>
    );
  }

  if (page === "cart") {
    return (
      <View style={styles.paper}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.pad}>
          <Text style={styles.kicker}>For this client</Text>
          <Text style={styles.pageTitle}>Cart</Text>
          {lines.length === 0 ? (
            <Text style={styles.orderLede}>Nothing in the cart. Open a cloth and tap Add to cart.</Text>
          ) : (
            lines.map((line) => (
              <View key={line.shot.id} style={styles.line}>
                <Image source={line.shot.source} style={styles.thumb} />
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
    return (
      <View style={styles.paper}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.pad}>
        <Text style={styles.kicker}>Write it here</Text>
        <Text style={styles.pageTitle}>The order</Text>
        <Text style={styles.orderLede}>Type the client and the address. The pin code is taken from where you are standing.</Text>
        <Field label="Client name" value={buyer} onChange={setBuyer} />
        <Field label="Address" value={address} onChange={setAddress} multiline />
        <Pressable style={styles.fetchBtn} disabled={locating} onPress={() => void loadPlace()}>
          <Text style={styles.fetchBtnText}>{locating ? "Finding this place…" : postcode ? "Fetch again" : "Fetch pin code"}</Text>
        </Pressable>
        {locNote ? <Text style={styles.locNote}>{locNote}</Text> : null}
        <Field label="Pin code" value={postcode} onChange={(value) => setPostcode(value.replace(/\D/g, "").slice(0, 6))} keyboard="number-pad" />
        <Field label="Area" value={place} onChange={setPlace} />
        <Field label="Shop" value={shop} onChange={setShop} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shopRow}>
          {shops.map((item) => {
            const on = shop === item.shop;
            return (
              <Pressable key={item.shop} style={[styles.shop, on && styles.shopOn]} onPress={() => setShop(item.shop)}>
                <Text style={[styles.shopText, on && styles.shopTextOn]}>{item.shop}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Field label="Note" value={note} onChange={setNote} />
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <Pressable onPress={() => setPage("cart")}>
          <Text style={styles.back}>Edit cart · {count}</Text>
        </Pressable>
        {lines.map((line) => (
          <View key={line.shot.id} style={styles.line}>
            <Image source={line.shot.source} style={styles.thumb} />
            <View style={styles.lineCopy}>
              {line.shot.brand ? <Text style={styles.brandLine}>{line.shot.brand}</Text> : null}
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
        <Pressable
          style={[styles.maroon, count === 0 && styles.off]}
          disabled={count === 0}
          onPress={() => {
            if (!buyer.trim() || !address.trim()) {
              setFormError("Type the client name and the address.");
              return;
            }
            setFormError(null);
            const saved = {
              id: `ord-${Date.now()}`,
              at: Date.now(),
              shop,
              buyer: buyer.trim(),
              address: address.trim(),
              pin: postcode,
              place: place.trim() || person.area,
              note: note.trim(),
              lines: lines.map((line) => ({
                id: line.shot.id,
                name: line.shot.brand ? `${line.shot.brand} · ${line.shot.name}` : line.shot.name,
                qty: line.qty,
                amount: line.shot.price * line.qty,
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
            setLocNote(null);
            setNote("");
            setPage("slip");
          }}
        >
          <Text style={styles.maroonText}>Place this order</Text>
        </Pressable>
        </ScrollView>
      </View>
    );
  }

  if (page === "profile") {
    return (
      <View style={styles.paper}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.pad}>
        <Text style={styles.kicker}>Signed in</Text>
        <View style={styles.profileHero}>
          <View style={styles.avatarLg}>
            <Text style={styles.avatarLgText}>{person.name.slice(0, 1)}</Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{person.name}</Text>
            <Text style={styles.muted}>ID {person.id}</Text>
            <Text style={styles.muted}>
              {person.area}
              {person.phone ? ` · ${person.phone}` : ""}
            </Text>
          </View>
        </View>
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{history.length}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{wishCount}</Text>
            <Text style={styles.statLabel}>Wishlist</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{count}</Text>
            <Text style={styles.statLabel}>Cart</Text>
          </View>
        </View>
        <View style={styles.menuCard}>
          <Pressable style={styles.menuRow} onPress={() => setPage("history")}>
            <Text style={styles.menuText}>Order history</Text>
            <Text style={styles.menuGo}>Open</Text>
          </Pressable>
          <Pressable
            style={styles.menuRow}
            onPress={() => {
              setMenuFrom("profile");
              setPage("wishlist");
            }}
          >
            <Text style={styles.menuText}>Wishlist</Text>
            <Text style={styles.menuGo}>{wishCount > 0 ? String(wishCount) : "Open"}</Text>
          </Pressable>
          <Pressable style={[styles.menuRow, styles.menuLast]} onPress={openCart}>
            <Text style={styles.menuText}>Cart</Text>
            <Text style={styles.menuGo}>{count > 0 ? inr(total) : "Empty"}</Text>
          </Pressable>
        </View>
        <Pressable style={styles.signOutBtn} onPress={signOut}>
          <Text style={styles.back}>Sign out</Text>
        </Pressable>
        </ScrollView>
      </View>
    );
  }

  if (page === "history") {
    return (
      <View style={styles.paper}>
        <StatusBar style="dark" />
        <View style={styles.backBar}>
          <BackButton onPress={goBack} />
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.historyPad}>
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
            <Text style={styles.muted} numberOfLines={2}>
              {order.lines.map((line) => `${line.name} × ${line.qty}`).join("  ·  ")}
            </Text>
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
        <StatusBar style="light" />
        <View style={styles.navyBar}>
          <Pressable onPress={goBack} hitSlop={12}>
            <Text style={styles.navyIcon}>Back</Text>
          </Pressable>
          <Text style={styles.wishTitle}>Wishlist</Text>
          <Text style={styles.navyIcon}>{wished.length}</Text>
        </View>
        <FlatList
          style={styles.fill}
          key="wishlist"
          data={wished}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.grid}
          ListEmptyComponent={
            <View style={styles.wishEmpty}>
              <Text style={styles.wishEmptyTitle}>Nothing saved yet</Text>
              <Text style={styles.wishEmptyCopy}>Tap the heart on a saree or a dress. It stays here for this visit.</Text>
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
              inCart={Boolean(tray[item.id])}
              onOpen={() => openShot(item)}
              onWish={() => toggleWish(item.id)}
              onAdd={() => add(item.id)}
            />
          )}
        />
        {wished.length > 0 ? (
          <View style={styles.shopBar}>
            <Pressable style={styles.shopTab} onPress={() => setPage("gallery")}>
              <Text style={styles.shopTabMark}>⌂</Text>
              <Text style={styles.shopTabText}>Shop</Text>
            </Pressable>
            <Pressable style={styles.shopTab} onPress={openCart}>
              <Text style={[styles.shopTabMark, styles.tabOn]}>{count > 0 ? count : "▣"}</Text>
              <Text style={[styles.shopTabText, styles.tabOn]}>{count > 0 ? `Bag · ${inr(total)}` : "Bag"}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  if (page === "viewer" && focus) {
    const shot = focus;
    const at = Math.min(photoAt, Math.max(shot.photos.length - 1, 0));
    const photos = shot.photos.map((source, photoIndex) => ({ key: `${shot.id}-${photoIndex}`, source }));
    const off = shot.mrp > shot.price ? Math.round((1 - shot.price / shot.mrp) * 100) : 0;
    const saved = Boolean(wish[shot.id]);
    const others = library.filter((item) => item.collectionId === shot.collectionId && item.id !== shot.id);
    const shown = shot.photos.length > 4 ? 3 : shot.photos.length;
    const extra = shot.photos.length - shown;
    return (
      <View style={styles.product}>
        <StatusBar style="dark" />
        <ScrollView style={styles.productScroll} contentContainerStyle={styles.productBody} nestedScrollEnabled>
          <View style={styles.stage}>
            <Zoomable
              source={photos[at]?.source ?? shot.source}
              width={width}
              height={hero}
              resetKey={`${shot.id}-${at}`}
              onSwipe={(dir) => showPhoto(Math.min(Math.max(at + dir, 0), photos.length - 1))}
            />
            <Pressable style={styles.zoomChip} onPress={() => setZoomOpen(true)}>
              <Text style={styles.zoomChipText}>Zoom</Text>
            </Pressable>
            <View style={styles.photoPill}>
              <Text style={styles.photoPillText}>
                {at + 1}/{shot.photos.length}
              </Text>
            </View>
          </View>
          {shot.photos.length > 1 ? (
            <View style={styles.thumbs}>
              {shot.photos.slice(0, shown).map((source, photoIndex) => (
                <Pressable key={`${shot.id}-thumb-${photoIndex}`} onPress={() => showPhoto(photoIndex)}>
                  <Image
                    source={source}
                    style={[styles.thumbPhoto, { width: thumb, height: thumb }, photoIndex === at && styles.thumbOn]}
                  />
                </Pressable>
              ))}
              {extra > 0 ? (
                <Pressable
                  style={{ width: thumb, height: thumb }}
                  onPress={() => {
                    showPhoto(shown);
                    setZoomOpen(true);
                  }}
                >
                  <Image source={shot.photos[shown]} style={[styles.thumbPhoto, { width: thumb, height: thumb }]} />
                  <View style={[styles.viewMore, { width: thumb, height: thumb }]}>
                    <Text style={styles.viewMoreText}>View more</Text>
                    <Text style={styles.viewMoreCount}>+{extra}</Text>
                  </View>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          <View style={styles.productCopy}>
            {shot.brand ? <Text style={styles.brandLine}>{shot.brand}</Text> : null}
            <Text style={styles.viewerName}>{shot.name}</Text>
            <Text style={styles.muted}>
              {shot.fabric} · {shot.collectionName}
              {shot.photos.length > 1 ? ` · ${shot.photos.length} photos` : ""}
            </Text>
            <View style={styles.priceRow}>
              <Text style={styles.viewerPrice}>{inr(shot.price)}</Text>
              {off > 0 ? <Text style={styles.mrp}>{inr(shot.mrp)}</Text> : null}
              {off > 0 ? <Text style={styles.offTag}>{off}% off</Text> : null}
            </View>
            <Text style={styles.stockLine}>{shot.stock} in stock</Text>
            {others.length > 0 ? (
              <View>
                <Text style={styles.moreLabel}>More in {shot.collectionName}</Text>
                <View style={styles.moreGrid}>
                  {others.map((item) => (
                    <ClothCard
                      key={item.id}
                      item={item}
                      tile={card}
                      saved={Boolean(wish[item.id])}
                      inCart={Boolean(tray[item.id])}
                      onOpen={() => openShot(item)}
                      onWish={() => toggleWish(item.id)}
                      onAdd={() => add(item.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
        <View style={styles.buyBar}>
          <Pressable style={[styles.wishBtn, saved && styles.wishBtnOn]} onPress={() => toggleWish(shot.id)}>
            <Text style={[styles.wishBtnText, saved && styles.wishBtnTextOn]}>{saved ? "♥  Wishlisted" : "♡  Wishlist"}</Text>
          </Pressable>
          <Pressable style={styles.cartBtn} onPress={() => ((tray[shot.id] ?? 0) > 0 ? openCart() : add(shot.id))}>
            <Text style={styles.cartBtnText}>{(tray[shot.id] ?? 0) > 0 ? "Go to cart" : "Add to cart"}</Text>
          </Pressable>
        </View>
        <BackButton floating onPress={goBack} />
        <Pressable style={[styles.heartHit, styles.heartFloat]} onPress={() => toggleWish(shot.id)}>
          <Text style={[styles.heartMark, saved && styles.heartOn]}>{saved ? "♥" : "♡"}</Text>
        </Pressable>
        {count > 0 ? (
          <Pressable style={styles.orderLink} onPress={openCart}>
            <Text style={styles.orderLinkText}>
              Cart · {count} · {inr(total)}
            </Text>
          </Pressable>
        ) : null}
        {zoomOpen ? (
          <View style={styles.zoomPage}>
            <View style={styles.zoomTop}>
              <BackButton onPress={() => setZoomOpen(false)} />
              <Text style={styles.zoomCount}>
                {at + 1}/{shot.photos.length}
              </Text>
            </View>
            <Zoomable
              source={photos[at]?.source ?? shot.source}
              width={width}
              height={Math.round(height * 0.62)}
              resetKey={`full-${shot.id}-${at}`}
              captureTap
              onSwipe={(dir) => showPhoto(Math.min(Math.max(at + dir, 0), photos.length - 1))}
            />
            <Text style={styles.zoomHint}>Pinch or double-tap to zoom</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
              {shot.photos.map((source, photoIndex) => (
                <Pressable key={`${shot.id}-zoom-${photoIndex}`} onPress={() => showPhoto(photoIndex)}>
                  <Image
                    source={source}
                    style={[styles.thumbPhoto, { width: thumb, height: thumb }, photoIndex === at && styles.thumbOn]}
                  />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
    );
  }

  const deal = Math.floor((width - 40) / 2.45);
  const sareeCover = library.find((item) => item.kind === "saree") ?? null;
  const dressCover = library.find((item) => item.kind === "dress") ?? null;

  return (
    <View style={styles.store}>
      <StatusBar style="light" />
      <FlatList
        key="gallery"
        data={gridData}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={gridData.length > 1 ? styles.gridRow : undefined}
        contentContainerStyle={styles.grid}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          onHome && !needle ? undefined : (
            <Text style={styles.emptyAlbum}>
              {needle ? "No cloth matches that search." : "Nothing in this section yet. Upload a photo from the computer and it shows here."}
            </Text>
          )
        }
        ListHeaderComponent={
          <View>
            <View style={styles.navyBar}>
              <Text style={styles.shopMark}>Sutra</Text>
              <View style={styles.navyIcons}>
                <Pressable onPress={() => setPage("wishlist")} hitSlop={8}>
                  <Text style={styles.navyIcon}>{wishCount > 0 ? "♥" : "♡"}</Text>
                </Pressable>
                <Pressable onPress={openCart} hitSlop={8}>
                  <Text style={styles.navyIcon}>Bag{count > 0 ? ` ${count}` : ""}</Text>
                </Pressable>
                <Text style={styles.navyIcon}>⌕</Text>
              </View>
            </View>
            <View style={styles.searchWrap}>
              <View style={styles.searchBox}>
                <Text style={styles.searchGlyph}>⌕</Text>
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
              <Text style={styles.blockTitle}>SEARCH</Text>
            ) : onHome ? (
              <>
                <View style={styles.kindRow}>
                  {[
                    { label: "SAREES", kind: "saree" as const, cover: sareeCover },
                    { label: "DRESSES", kind: "dress" as const, cover: dressCover },
                  ].map((entry) => (
                    <Pressable key={entry.kind} style={styles.kindCard} onPress={() => openKind(entry.kind)}>
                      <View style={styles.kindPhoto}>
                        {entry.cover ? (
                          <Image source={entry.cover.source} resizeMode="cover" style={StyleSheet.absoluteFill} />
                        ) : null}
                      </View>
                      <Text style={styles.kindLabel}>{entry.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {homeSections.map((section, index) => {
                  const shots = library
                    .filter((item) => item.collectionId === section.collectionId)
                    .sort((a, b) => Number(!a.id.startsWith("u")) - Number(!b.id.startsWith("u")));
                  const layout = index % 3;
                  const tileW = (width - 42) / 2;
                  return (
                    <View key={section.id}>
                      <Text style={styles.blockTitle}>{section.title.toUpperCase()}</Text>
                      {shots.length === 0 ? (
                        <Text style={styles.emptyAlbum}>Nothing in this section yet. Upload cloth into it from the computer.</Text>
                      ) : layout === 0 ? (
                        <>
                          <Pressable style={styles.banner} onPress={() => showSection(section)}>
                            <Image
                              source={shots[0].source}
                              resizeMode={shots[0].id.startsWith("u") ? "contain" : "cover"}
                              style={StyleSheet.absoluteFill}
                            />
                            <View style={styles.shopNowPill}>
                              <Text style={styles.shopNowText}>SHOP NOW</Text>
                            </View>
                          </Pressable>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dealRail}>
                            {shots.slice(0, 8).map((shot) => (
                              <ClothCard
                                key={shot.id}
                                item={shot}
                                tile={deal}
                                saved={Boolean(wish[shot.id])}
                                inCart={Boolean(tray[shot.id])}
                                onOpen={() => openShot(shot)}
                                onWish={() => toggleWish(shot.id)}
                                onAdd={() => add(shot.id)}
                              />
                            ))}
                          </ScrollView>
                        </>
                      ) : layout === 2 && shots.length >= 3 ? (
                        <View style={styles.mosaic}>
                          <Pressable style={styles.mosaicBig} onPress={() => openShot(shots[0])}>
                            <Image source={shots[0].source} resizeMode="cover" style={StyleSheet.absoluteFill} />
                            <Text style={styles.mosaicLabel}>{shots[0].collectionName}</Text>
                          </Pressable>
                          <View style={styles.mosaicSide}>
                            {shots.slice(1, 3).map((shot) => (
                              <Pressable key={shot.id} style={styles.mosaicSmall} onPress={() => openShot(shot)}>
                                <Image source={shot.source} resizeMode="cover" style={StyleSheet.absoluteFill} />
                                <Text style={styles.mosaicLabel}>{shot.name}</Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      ) : (
                        <View style={styles.quad}>
                          {shots.slice(0, 4).map((shot) => (
                            <Pressable key={shot.id} style={[styles.quadTile, { width: tileW, height: tileW }]} onPress={() => openShot(shot)}>
                              <Image source={shot.source} resizeMode="cover" style={StyleSheet.absoluteFill} />
                              <Text style={styles.quadLabel} numberOfLines={1}>
                                {shot.name}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      )}
                      <Pressable style={styles.viewAll} onPress={() => showSection(section)}>
                        <Text style={styles.viewAllText}>View All</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            ) : (
              <Text style={styles.blockTitle}>{(activeAlbum?.name ?? "Cloth").toUpperCase()}</Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <ClothCard
            item={item}
            tile={tile}
            saved={Boolean(wish[item.id])}
            inCart={Boolean(tray[item.id])}
            onOpen={() => openShot(item)}
            onWish={() => toggleWish(item.id)}
            onAdd={() => add(item.id)}
          />
        )}
      />
      <View style={styles.shopBar}>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            setOnHome(true);
            setQuery("");
          }}
        >
          <Text style={[styles.shopTabMark, onHome && !needle && styles.tabOn]}>⌂</Text>
          <Text style={[styles.shopTabText, onHome && !needle && styles.tabOn]}>Home</Text>
        </Pressable>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            setOnHome(false);
            setQuery("");
          }}
        >
          <Text style={[styles.shopTabMark, !onHome && !needle && styles.tabOn]}>▦</Text>
          <Text style={[styles.shopTabText, !onHome && !needle && styles.tabOn]}>Collection</Text>
        </Pressable>
        <Pressable style={styles.shopTab} onPress={openCart}>
          <Text style={[styles.shopTabMark, count > 0 && styles.tabOn]}>{count > 0 ? count : "▣"}</Text>
          <Text style={[styles.shopTabText, count > 0 && styles.tabOn]}>Bag</Text>
        </Pressable>
        <Pressable
          style={styles.shopTab}
          onPress={() => {
            const trend = homeSections.find((item) => /trend/i.test(item.title)) ?? homeSections[1] ?? homeSections[0];
            if (trend) showSection(trend);
          }}
        >
          <Text style={styles.shopTabMark}>✦</Text>
          <Text style={styles.shopTabText}>Trending</Text>
        </Pressable>
        <Pressable style={styles.shopTab} onPress={() => setPage("profile")}>
          <Text style={styles.shopTabMark}>{person.name.slice(0, 1)}</Text>
          <Text style={styles.shopTabText}>Account</Text>
        </Pressable>
      </View>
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
  if (rows.length === 0) return null;
  return (
    <View style={styles.chartCard}>
      <Text style={styles.kicker}>Booked by person</Text>
      {rows.map(([name, total]) => (
        <View key={name} style={styles.chartRow}>
          <Text style={styles.chartName}>{name}</Text>
          <View style={styles.chartTrack}>
            <View style={[styles.chartFill, { width: `${Math.max(8, (total / peak) * 100)}%` }]} />
          </View>
          <Text style={styles.chartValue}>{inr(total)}</Text>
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

function fingerGap(touches: ReadonlyArray<{ pageX: number; pageY: number }>) {
  if (touches.length < 2) return 0;
  const dx = touches[0].pageX - touches[1].pageX;
  const dy = touches[0].pageY - touches[1].pageY;
  return Math.hypot(dx, dy);
}

function Zoomable({
  source,
  width,
  height,
  resetKey,
  onSwipe,
  captureTap,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  resetKey: string;
  onSwipe?: (dir: number) => void;
  captureTap?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const saved = useRef(1);
  const pinchStart = useRef(0);
  const pinchBase = useRef(1);
  const lastTap = useRef(0);
  const pinching = useRef(false);
  const swipe = useRef(onSwipe);
  const tap = useRef(Boolean(captureTap));
  swipe.current = onSwipe;
  tap.current = Boolean(captureTap);

  useEffect(() => {
    saved.current = 1;
    scale.setValue(1);
  }, [resetKey, scale]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => tap.current,
      onMoveShouldSetPanResponder: (event, gesture) => {
        if (event.nativeEvent.touches.length >= 2) return true;
        return Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy);
      },
      onMoveShouldSetPanResponderCapture: (event) => event.nativeEvent.touches.length >= 2,
      onPanResponderGrant: (event) => {
        pinching.current = event.nativeEvent.touches.length >= 2;
        if (pinching.current) {
          pinchStart.current = fingerGap(event.nativeEvent.touches);
          pinchBase.current = saved.current;
        }
      },
      onPanResponderMove: (event) => {
        if (event.nativeEvent.touches.length < 2) return;
        if (pinchStart.current <= 0) {
          pinchStart.current = fingerGap(event.nativeEvent.touches);
          pinchBase.current = saved.current;
          pinching.current = true;
          return;
        }
        pinching.current = true;
        const next = Math.min(4, Math.max(1, pinchBase.current * (fingerGap(event.nativeEvent.touches) / pinchStart.current)));
        saved.current = next;
        scale.setValue(next);
      },
      onPanResponderRelease: (_event, gesture) => {
        const wasPinch = pinching.current;
        pinching.current = false;
        pinchStart.current = 0;
        if (wasPinch) return;
        if (swipe.current && saved.current <= 1.05 && Math.abs(gesture.dx) > 48 && Math.abs(gesture.dx) > Math.abs(gesture.dy)) {
          swipe.current(gesture.dx < 0 ? 1 : -1);
          return;
        }
        const now = Date.now();
        if (Math.abs(gesture.dx) < 10 && Math.abs(gesture.dy) < 10 && now - lastTap.current < 280) {
          const next = saved.current > 1.05 ? 1 : 2.6;
          saved.current = next;
          lastTap.current = 0;
          Animated.spring(scale, { toValue: next, useNativeDriver: true, friction: 7 }).start();
          return;
        }
        lastTap.current = now;
      },
    }),
  ).current;

  return (
    <View
      {...pan.panHandlers}
      style={{ width, height, overflow: "hidden", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}
    >
      <Animated.Image source={source} resizeMode="contain" style={{ width, height, transform: [{ scale }] }} />
    </View>
  );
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

function ClothCard({
  item,
  tile,
  saved,
  inCart,
  onOpen,
  onWish,
  onAdd,
}: {
  item: Shot;
  tile: number;
  saved: boolean;
  inCart: boolean;
  onOpen: () => void;
  onWish: () => void;
  onAdd: () => void;
}) {
  const off = item.mrp > item.price ? Math.round((1 - item.price / item.mrp) * 100) : 0;
  const photoHeight = Math.round(tile * 1.22);
  return (
    <View style={{ width: tile }}>
      <Pressable onPress={onOpen}>
        <View style={[styles.tile, { width: tile, height: photoHeight }]}>
          <Image
            source={item.source}
            resizeMode={item.id.startsWith("u") ? "contain" : "cover"}
            style={{ width: tile, height: photoHeight }}
          />
        </View>
        <Text style={styles.tileName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.cardPrices} numberOfLines={1}>
          <Text style={styles.salePrice}>{inr(item.price)}</Text>
          {off > 0 ? <Text style={styles.mrpPrice}> {inr(item.mrp)}</Text> : null}
          {off > 0 ? <Text style={styles.offInline}> -{off}%</Text> : null}
        </Text>
      </Pressable>
      <Pressable style={styles.tileHeart} onPress={onWish}>
        <Text style={[styles.tileHeartMark, saved && styles.heartOn]}>{saved ? "♥" : "♡"}</Text>
      </Pressable>
      <Pressable style={styles.addBtn} onPress={onAdd}>
        <Text style={styles.addBtnText}>{inCart ? "Added" : "Add To Cart"}</Text>
      </Pressable>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
  keyboard,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  keyboard?: "default" | "number-pad";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        keyboardType={keyboard ?? "default"}
        style={[styles.input, multiline && styles.inputMulti]}
        placeholderTextColor="#8a7b70"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sign: { flex: 1, backgroundColor: "#2a0c12", paddingTop: 64 },
  signKicker: { color: "#e6d3ae", letterSpacing: 3, textTransform: "uppercase", fontSize: 11, paddingHorizontal: 22 },
  signHero: { fontFamily: serif, color: "#f7f1e7", fontSize: 72, paddingHorizontal: 22, marginTop: 6 },
  signCopy: { color: "rgba(247,241,231,0.78)", fontSize: 16, lineHeight: 22, paddingHorizontal: 22, marginBottom: 18, maxWidth: 360 },
  signForm: { paddingHorizontal: 22, gap: 8 },
  signLabel: { color: "#e6d3ae", letterSpacing: 1.4, textTransform: "uppercase", fontSize: 11, marginTop: 8 },
  signInput: {
    backgroundColor: "rgba(247,241,231,0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: "#f7f1e7",
    fontSize: 18,
  },
  signButton: { marginTop: 14, backgroundColor: "#f7f1e7", borderRadius: 999, paddingVertical: 14, alignItems: "center" },
  signButtonText: { color: "#2a0c12", fontSize: 16 },
  signError: { color: "#f0c2b0", marginTop: 6 },
  signHint: { color: "rgba(247,241,231,0.55)", marginTop: 12 },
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
  paper: { flex: 1, backgroundColor: "#f3eee4" },
  fill: { flex: 1 },
  pad: { padding: 20, paddingTop: 8, paddingBottom: 48, gap: 8 },
  lookTop: { paddingTop: 56, paddingHorizontal: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  lookHead: { paddingTop: 8, paddingHorizontal: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  lookSide: { alignItems: "flex-end", gap: 2 },
  who: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#2a0c12", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#f7f1e7", fontFamily: serif, fontSize: 18 },
  whoName: { fontFamily: serif, fontSize: 18, color: "#1b1612" },
  profileHero: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10 },
  profileCopy: { flex: 1 },
  avatarLg: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#2a0c12", alignItems: "center", justifyContent: "center" },
  avatarLgText: { color: "#f7f1e7", fontFamily: serif, fontSize: 28 },
  profileName: { fontFamily: serif, fontSize: 28, color: "#1b1612" },
  statRow: { flexDirection: "row", gap: 8, marginTop: 18 },
  stat: { flex: 1, backgroundColor: "#fffaf3", borderRadius: 16, paddingVertical: 12, paddingHorizontal: 10 },
  statNum: { fontFamily: serif, fontSize: 26, color: "#1b1612" },
  statLabel: { color: "#6d6258", fontSize: 12, marginTop: 2 },
  menuCard: { marginTop: 16, backgroundColor: "#fffaf3", borderRadius: 18, overflow: "hidden" },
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
  menuText: { fontSize: 16, color: "#1b1612", flex: 1, paddingRight: 8 },
  menuGo: { color: "#7a2430", fontSize: 14 },
  signOutBtn: { marginTop: 22, alignItems: "center" },
  historyPad: { paddingBottom: 40 },
  histCard: { backgroundColor: "#fffaf3", borderRadius: 18, padding: 16, marginHorizontal: 20, marginTop: 10, gap: 4 },
  chartCard: { backgroundColor: "#fffaf3", borderRadius: 18, padding: 16, marginHorizontal: 20, marginTop: 8, gap: 10 },
  chartRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chartName: { width: 72, fontSize: 14, color: "#1b1612" },
  chartTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: "#e7dfd0", overflow: "hidden" },
  chartFill: { height: "100%", borderRadius: 7, backgroundColor: "#7a2430" },
  chartValue: { width: 78, textAlign: "right", fontSize: 13, color: "#6d6258" },
  deskPhoto: { width: "100%", height: 280, borderRadius: 12, marginBottom: 8, backgroundColor: "#f3eee4" },
  histShop: { fontFamily: serif, fontSize: 22, color: "#1b1612" },
  histMeta: { color: "#6d6258" },
  histTotal: { fontFamily: serif, fontSize: 22, color: "#1b1612", marginTop: 6 },
  slipWhen: { color: "#8a7b70", marginTop: 8 },
  slipBack: { textAlign: "center", color: "#7a2430", marginTop: 14, fontSize: 15 },
  kicker: { color: "#a68456", letterSpacing: 2, textTransform: "uppercase", fontSize: 11 },
  pageTitle: { fontFamily: serif, fontSize: 42, color: "#1b1612", marginTop: 2 },
  lede: { color: "#6d6258", fontSize: 15, lineHeight: 21, paddingHorizontal: 20, marginTop: 6 },
  back: { color: "#7a2430", fontSize: 15, paddingBottom: 8 },
  backBar: { paddingTop: 46, paddingHorizontal: 16, paddingBottom: 6, backgroundColor: "#f3eee4" },
  backBtn: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  backFloat: { position: "absolute", top: 50, left: 14, zIndex: 6 },
  backCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#2a0c12",
    borderWidth: 2,
    borderColor: "#f7f1e7",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#1b1612",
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
  backLabel: { fontSize: 17, color: "#1b1612" },
  kinds: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingTop: 16 },
  kindWord: { fontFamily: serif, fontSize: 22, color: "#8a7b70" },
  kindLive: { color: "#1b1612" },
  kindDot: { color: "#c4b39a", fontSize: 22 },
  store: { flex: 1, backgroundColor: "#ffffff" },
  navyBar: {
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: "#7a2430",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navyIcons: { flexDirection: "row", alignItems: "center", gap: 16 },
  navyIcon: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  shopMark: { fontFamily: serif, fontSize: 30, color: "#ffffff", fontStyle: "italic" },
  wishTitle: { fontFamily: serif, fontSize: 26, color: "#ffffff" },
  wishEmpty: { paddingHorizontal: 28, paddingTop: 48, alignItems: "center", gap: 10 },
  wishEmptyTitle: { fontFamily: serif, fontSize: 28, color: "#7a2430", textAlign: "center" },
  wishEmptyCopy: { color: "#6d6258", fontSize: 15, lineHeight: 22, textAlign: "center" },
  wishGo: { paddingHorizontal: 22, marginTop: 8 },
  searchWrap: { backgroundColor: "#ffffff", paddingHorizontal: 12, paddingTop: 12 },
  searchBox: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#eadfd6",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  searchGlyph: { fontSize: 16, color: "#7a2430", marginRight: 6 },
  searchInput: { flex: 1, fontSize: 14, color: "#3c2a26", paddingVertical: 0 },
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
  blockTitle: {
    marginTop: 26,
    marginBottom: 14,
    textAlign: "center",
    color: "#7a2430",
    fontFamily: serif,
    fontSize: 22,
    letterSpacing: 1.4,
  },
  kindRow: { flexDirection: "row", gap: 12, paddingHorizontal: 16, marginTop: 16 },
  kindCard: { flex: 1 },
  kindPhoto: { height: 128, borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  kindLabel: { marginTop: 8, textAlign: "center", fontSize: 12, fontWeight: "700", letterSpacing: 1.6, color: "#7a2430" },
  banner: { marginHorizontal: 16, height: 214, borderRadius: 18, overflow: "hidden", backgroundColor: "#4a1c18" },
  shopNowPill: {
    position: "absolute",
    right: 14,
    bottom: 14,
    backgroundColor: "#7a2430",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  shopNowText: { color: "#ffffff", fontSize: 12, fontWeight: "700", letterSpacing: 0.6 },
  dealRail: { paddingHorizontal: 16, gap: 12, paddingTop: 14 },
  mosaic: { flexDirection: "row", gap: 10, paddingHorizontal: 16, height: 292 },
  mosaicBig: { flex: 1.15, borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  mosaicSide: { flex: 1, gap: 10 },
  mosaicSmall: { flex: 1, borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  mosaicLabel: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 8,
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowRadius: 4,
  },
  quad: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 },
  quadTile: { borderRadius: 16, overflow: "hidden", backgroundColor: "#f6efe8" },
  quadLabel: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 10,
    color: "#ffffff",
    fontFamily: serif,
    fontSize: 16,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowRadius: 4,
  },
  viewAll: { marginHorizontal: 16, marginTop: 16, backgroundColor: "#f6efe8", borderRadius: 12, paddingVertical: 13, alignItems: "center" },
  viewAllText: { color: "#7a2430", fontSize: 15, fontWeight: "700" },
  tabOn: { color: "#7a2430" },
  shopBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#eadfd6",
    flexDirection: "row",
    paddingTop: 8,
    paddingBottom: 18,
  },
  shopTab: { flex: 1, alignItems: "center", gap: 2 },
  shopTabMark: { fontSize: 15, fontWeight: "700", color: "#5c463f" },
  shopTabText: { fontSize: 11, color: "#8d736c" },
  sectionRail: { paddingHorizontal: 12, gap: 10, paddingTop: 10 },
  albums: { paddingHorizontal: 16, gap: 12, paddingTop: 8, paddingBottom: 4 },
  album: { width: 62, height: 62, borderRadius: 31, overflow: "hidden", backgroundColor: "#f4f4f4", borderWidth: 1, borderColor: "#eeeeee" },
  albumPhoto: { width: "100%", height: "100%" },
  albumOn: { borderWidth: 2, borderColor: "#111111" },
  albumName: { width: 62, marginTop: 6, fontSize: 11, lineHeight: 14, textAlign: "center", color: "#222222" },
  emptyAlbum: { color: "#6d6258", paddingHorizontal: 20, paddingTop: 28, fontSize: 15 },
  albumNameOn: { color: "#1b1612" },
  grid: { paddingBottom: 96, backgroundColor: "#ffffff" },
  gridRow: { gap: 10, paddingHorizontal: 12, marginTop: 12 },
  tile: { borderRadius: 14, overflow: "hidden", backgroundColor: "#f6efe8" },
  offBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "#7a2430",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  offBadgeText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  cardPrices: { paddingHorizontal: 4, paddingBottom: 8 },
  salePrice: { color: "#3c2a26", fontSize: 14, fontWeight: "800" },
  mrpPrice: { color: "#a89890", fontSize: 11, textDecorationLine: "line-through" },
  offInline: { color: "#7a2430", fontSize: 12, fontWeight: "800" },
  addBtn: { marginTop: 8, backgroundColor: "#7a2430", borderRadius: 8, paddingVertical: 9, alignItems: "center" },
  addBtnText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  tileHeart: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,250,243,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  tileHeartMark: { fontSize: 16, color: "#111111" },
  heartOn: { color: "#7a2430" },
  tileName: { color: "#3c2a26", fontSize: 13, lineHeight: 17, paddingHorizontal: 2, paddingTop: 8 },
  brandLine: { color: "#a68456", fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase" },
  tilePrice: { color: "#e6d3ae", fontSize: 12, marginTop: 2 },
  muted: { color: "#6d6258" },
  dock: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 18,
    backgroundColor: "#2a0c12",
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
  product: { flex: 1, backgroundColor: "#fff" },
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
  heartMark: { fontSize: 22, color: "#1b1612" },
  stage: { backgroundColor: "#fff" },
  productScroll: { flex: 1, backgroundColor: "#fff" },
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
    backgroundColor: "#fff",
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
  zoomChip: {
    position: "absolute",
    left: 12,
    bottom: 12,
    backgroundColor: "rgba(27,22,18,0.72)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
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
  zoomCount: { color: "#1b1612", fontSize: 15 },
  zoomHint: { textAlign: "center", color: "#6d6258", marginTop: 8 },
  thumbPhoto: { borderRadius: 8, backgroundColor: "#f3eee4", borderWidth: 1, borderColor: "#e7dfd0" },
  thumbOn: { borderWidth: 2, borderColor: "#1b1612" },
  productBody: { paddingBottom: 28, backgroundColor: "#fff" },
  productCopy: { paddingHorizontal: 16, paddingTop: 14, gap: 6 },
  viewerName: { fontFamily: serif, fontSize: 28, color: "#1b1612" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 4 },
  viewerPrice: { fontFamily: serif, fontSize: 26, color: "#1b1612" },
  mrp: { color: "#8a7b70", textDecorationLine: "line-through", fontSize: 14 },
  offTag: { color: "#7a2430", fontSize: 15, fontWeight: "700" },
  stockLine: { color: "#388e3c", marginTop: 2 },
  moreLabel: { marginTop: 18, color: "#1b1612", fontSize: 16 },
  moreGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 10 },
  buyBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: "#eee6da",
    backgroundColor: "#fff",
  },
  wishBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e0d5c4",
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  wishBtnOn: { borderColor: "#7a2430", backgroundColor: "#f8efe8" },
  wishBtnText: { color: "#1b1612", fontSize: 14 },
  wishBtnTextOn: { color: "#7a2430" },
  cartBtn: { flex: 1.4, backgroundColor: "#7a2430", borderRadius: 4, alignItems: "center", justifyContent: "center", paddingVertical: 12 },
  cartBtnText: { color: "#f7f1e7", fontSize: 15 },
  orderLink: { paddingBottom: 12, alignItems: "center", backgroundColor: "#fff" },
  orderLinkText: { color: "#7a2430", fontSize: 14 },
  shopRow: { gap: 8, paddingVertical: 8 },
  shop: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: "#e7dfd0" },
  shopOn: { backgroundColor: "#2a0c12" },
  shopText: { color: "#1b1612" },
  shopTextOn: { color: "#f7f1e7" },
  field: { gap: 4, marginTop: 8 },
  input: { backgroundColor: "#fffaf3", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: "#1b1612" },
  inputMulti: { minHeight: 76, textAlignVertical: "top" },
  fetchBtn: { marginTop: 12, borderWidth: 1, borderColor: "#7a2430", borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  fetchBtnText: { color: "#7a2430", fontSize: 15 },
  locNote: { color: "#6d6258", marginTop: 8 },
  orderLede: { color: "#6d6258", fontSize: 15, lineHeight: 21, marginBottom: 4 },
  formError: { color: "#7a2430", marginTop: 8 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  thumb: { width: 52, height: 68, borderRadius: 10 },
  lineCopy: { flex: 1 },
  lineName: { fontFamily: serif, fontSize: 18, color: "#1b1612" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepMark: { fontSize: 22, color: "#7a2430", paddingHorizontal: 4 },
  stepQty: { fontSize: 16, color: "#1b1612", minWidth: 16, textAlign: "center" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginVertical: 12 },
  total: { fontFamily: serif, fontSize: 32, color: "#1b1612" },
  maroon: { backgroundColor: "#7a2430", borderRadius: 999, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  maroonText: { color: "#f7f1e7", fontSize: 16 },
  off: { opacity: 0.4 },
  slipPage: { paddingHorizontal: 20, paddingTop: 8 },
  slip: { marginTop: 18, backgroundColor: "#fffaf3", borderRadius: 24, padding: 22, gap: 8 },
  slipBrand: { fontFamily: serif, fontSize: 36, color: "#1b1612" },
  slipLine: { fontSize: 16, color: "#1b1612", lineHeight: 22 },
});
