import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { inr } from "./catalog";
import appLogo from "../assets/logo.jpg";
import { ClothVideo, PlayMark, ZoomPhoto } from "./zoom";

function needsMark(source: ImageSourcePropType, video?: string) {
  if (video) return false;
  if (typeof source === "number") return true;
  if (source && typeof source === "object" && !Array.isArray(source) && "uri" in source && typeof source.uri === "string") {
    return !source.uri.includes("phw-");
  }
  return true;
}

export type Slide = { key: string; source: ImageSourcePropType; name: string; price?: number; note?: string; id?: string; video?: string; part?: string };
export type Peek = { slides: Slide[]; at: number };

export function peekOf(slides: Slide[], key: string): Peek | null {
  const at = slides.findIndex((slide) => slide.key === key);
  return at < 0 ? null : { slides, at };
}

/** Arrows and a counter in their own row, clear of the photo. */
export function StepArrows({ at, count, onStep, dark, label }: { at: number; count: number; onStep: (dir: number) => void; dark?: boolean; label?: string }) {
  if (count < 2) return null;
  const arrow = (dir: number) => {
    const off = dir < 0 ? at <= 0 : at >= count - 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? "Previous photo" : "Next photo"}
        disabled={off}
        hitSlop={8}
        onPress={() => onStep(dir)}
        style={[s.arrow, dark && s.arrowDark, off && { opacity: 0.25 }]}
      >
        <Ionicons name={dir < 0 ? "chevron-back" : "chevron-forward"} size={20} color={dark ? "#f0c869" : "#7a1f3f"} />
      </Pressable>
    );
  };
  return (
    <View style={s.arrows}>
      {arrow(-1)}
      <Text style={[s.stepText, dark && { color: "#f0c869" }]}>{label ?? `${at + 1} / ${count}`}</Text>
      {arrow(1)}
    </View>
  );
}

export function IconAction({
  icon,
  label,
  onPress,
  on,
  tone,
  badge,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  on?: boolean;
  tone?: string;
  badge?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={[s.action, on && { backgroundColor: tone ?? "#7a1f3f", borderColor: tone ?? "#f0c869" }]}
    >
      <Ionicons name={icon} size={22} color={on ? "#fff" : "#f0c869"} />
      {badge ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function PhotoSlider({
  peek,
  onClose,
  actions,
  noteFor,
}: {
  peek: Peek;
  onClose: () => void;
  noteFor?: (slide: Slide) => string | undefined;
  actions?: (slide: Slide) => ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(peek.at);
  const [stage, setStage] = useState(Math.round(height * 0.7));
  const [zoomed, setZoomed] = useState(false);
  const [zoomBy, setZoomBy] = useState({ dir: 0, n: 0 });
  const [shift] = useState(() => new Animated.Value(0));
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = peek.slides.length;
  const spot = Math.min(at, count - 1);
  const slide = peek.slides[spot];

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  useEffect(() => {
    const timer = setTimeout(() => strip.current?.scrollTo({ x: Math.max(0, spot * 58 - width / 2 + 29), animated: true }), 60);
    return () => clearTimeout(timer);
  }, [spot, width]);

  function go(next: number) {
    if (next < 0 || next >= count || next === spot) {
      Animated.spring(shift, { toValue: 0, useNativeDriver: true }).start();
      return;
    }
    const dir = next > spot ? 1 : -1;
    setZoomed(false);
    setAt(next);
    shift.setValue(dir * width * 0.6);
    Animated.timing(shift, { toValue: 0, duration: 200, useNativeDriver: true }).start();
  }
  const step = (dir: number) => go(spot + dir);
  const drag = (dx: number) => {
    if (dx === 0) Animated.spring(shift, { toValue: 0, useNativeDriver: true }).start();
    else shift.setValue((dx > 0 && spot === 0) || (dx < 0 && spot === count - 1) ? dx / 4 : dx);
  };
  const zoom = (dir: number) => setZoomBy((now) => ({ dir, n: now.n + 1 }));

  if (!slide) return null;
  const note = [noteFor?.(slide) ?? slide.note, slide.part].filter(Boolean).join(" · ");
  const near = [-1, 1].map((d) => peek.slides[spot + d] ? { item: peek.slides[spot + d], d } : null);
  const from = Math.max(0, spot - 20);
  return (
    <View style={[s.page, { paddingTop: Math.max(insets.top, 32) + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={s.top}>
        <Text style={s.count}>{count > 1 ? `${spot + 1} / ${count}` : ""}</Text>
        <View style={s.actions}>
          {slide.video ? null : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" disabled={!zoomed} onPress={() => zoom(-1)} hitSlop={4} style={[s.close, !zoomed && { opacity: 0.35 }]}>
                <Ionicons name="remove" size={22} color="#fff" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={() => zoom(1)} hitSlop={4} style={s.close}>
                <Ionicons name="add" size={22} color="#fff" />
              </Pressable>
            </>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={s.close}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>
      </View>
      <View style={{ flex: 1, overflow: "hidden" }} onLayout={(event) => setStage(Math.round(event.nativeEvent.layout.height))}>
        <Animated.View style={{ width, height: stage, position: "relative", transform: [{ translateX: shift }] }}>
          {near.map((side) =>
            side ? (
              <Image key={`${side.item.key}-near`} source={side.item.source} resizeMode="contain" fadeDuration={0} style={{ position: "absolute", left: side.d * width, width, height: stage }} />
            ) : null,
          )}
          {slide.video ? (
            <ClothVideo key={slide.key} uri={slide.video} width={width} height={stage} />
          ) : (
            <>
              <ZoomPhoto key={slide.key} source={slide.source} width={width} height={stage} onSwipe={count > 1 ? step : undefined} onDrag={drag} onZoom={setZoomed} onBack={onClose} zoomBy={zoomBy} />
              {needsMark(slide.source, slide.video) ? (
                <Image source={appLogo} style={{ position: "absolute", right: 16, bottom: 16, width: Math.max(42, Math.round(width * 0.16)), height: Math.max(42, Math.round(width * 0.16)), borderRadius: 99, opacity: 0.88 }} />
              ) : null}
            </>
          )}
        </Animated.View>
      </View>
      <Text style={s.hint}>{slide.video ? "Video" : zoomed ? "Drag to see any part · double-tap to zoom out" : "Pinch or double-tap anywhere to zoom · two fingers down to go back"}</Text>
      {count > 1 ? (
        <View style={s.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous photo" disabled={spot === 0} onPress={() => step(-1)} hitSlop={6} style={[s.arrow, s.arrowDark, spot === 0 && { opacity: 0.25 }]}>
            <Ionicons name="chevron-back" size={22} color="#f0c869" />
          </Pressable>
          <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip} style={{ flex: 1 }}>
            {from > 0 ? <View style={{ width: from * 58 - 6 }} /> : null}
            {peek.slides.slice(from, spot + 21).map((item, i) => (
              <Pressable key={item.key} onPress={() => go(from + i)} accessibilityLabel={`Show ${item.name}`}>
                <Image source={item.source} resizeMode="contain" style={[s.mini, from + i === spot && s.miniOn]} />
                {item.video ? <PlayMark small /> : null}
              </Pressable>
            ))}
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel="Next photo" disabled={spot === count - 1} onPress={() => step(1)} hitSlop={6} style={[s.arrow, s.arrowDark, spot === count - 1 && { opacity: 0.25 }]}>
            <Ionicons name="chevron-forward" size={22} color="#f0c869" />
          </Pressable>
        </View>
      ) : null}
      <View style={s.foot}>
        <View style={{ flex: 1 }}>
          <Text style={s.name} numberOfLines={1}>{slide.name}</Text>
          <Text numberOfLines={1}>
            {slide.price != null ? <Text style={s.price}>{inr(slide.price)}</Text> : null}
            {note ? <Text style={s.note}>{slide.price != null ? "   " : ""}{note}</Text> : null}
          </Text>
        </View>
        {actions ? <View style={s.actions}>{actions(slide)}</View> : null}
      </View>
    </View>
  );
}

/** Inline carousel for the pieces inside one order. */
export function OrderCarousel({ slides, height = 260, onOpen }: { slides: Slide[]; height?: number; onOpen: (peek: Peek) => void }) {
  const [index, setIndex] = useState(0);
  const [shift] = useState(() => new Animated.Value(0));
  const start = useRef(0);
  const count = slides.length;
  if (count === 0) return null;
  const at = Math.min(index, count - 1);
  const slide = slides[at];

  function step(dir: number) {
    const next = at + dir;
    if (next < 0 || next >= count) return;
    setIndex(next);
    shift.setValue(dir * 60);
    Animated.timing(shift, { toValue: 0, duration: 180, useNativeDriver: true }).start();
  }

  return (
    <View style={s.carousel}>
      <View
        style={{ height, overflow: "hidden", backgroundColor: "#f4efe8" }}
        onTouchStart={(event) => {
          start.current = event.nativeEvent.pageX;
        }}
        onMoveShouldSetResponderCapture={(event) => count > 1 && Math.abs(event.nativeEvent.pageX - start.current) > 18}
        onResponderTerminationRequest={() => false}
        onResponderRelease={(event) => {
          const moved = event.nativeEvent.pageX - start.current;
          if (Math.abs(moved) > 36) step(moved < 0 ? 1 : -1);
        }}
      >
        <Animated.View style={{ flex: 1, transform: [{ translateX: shift }] }}>
          <Pressable style={{ flex: 1, position: "relative" }} onPress={() => onOpen({ slides, at })} accessibilityLabel={`Open ${slide.name}`}>
            <Image source={slide.source} resizeMode="contain" resizeMethod="resize" resizeMultiplier={2} style={{ width: "100%", height: "100%" }} />
            {needsMark(slide.source, slide.video) ? (
              <Image source={appLogo} style={{ position: "absolute", right: 10, bottom: 10, width: 40, height: 40, borderRadius: 20, opacity: 0.88 }} />
            ) : null}
          </Pressable>
        </Animated.View>
      </View>
      {count > 1 ? <View style={{ paddingVertical: 6 }}><StepArrows at={at} count={count} onStep={step} /></View> : null}
      <View style={s.caption}>
        <Text style={s.capName} numberOfLines={1}>{slide.name}</Text>
        {slide.note ? <Text style={s.capNote}>{slide.note}</Text> : null}
        {slide.price != null ? <Text style={s.capPrice}>{inr(slide.price)}</Text> : null}
      </View>
    </View>
  );
}

export const ORDER_STEPS = [
  { id: "placed", label: "New", action: "", icon: "receipt-outline", color: "#9a6b12" },
  { id: "packed", label: "Packed", action: "Mark packed", icon: "cube-outline", color: "#3d5a80" },
  { id: "out", label: "Dispatched", action: "Dispatch", icon: "car-outline", color: "#7a1f3f" },
  { id: "delivered", label: "Delivered", action: "Mark delivered", icon: "checkmark-done-outline", color: "#1f7a4d" },
] as const;

export function stepIndex(status?: string) {
  if (status === "review") return -1;
  if (status === "rejected") return -2;
  return Math.max(0, ORDER_STEPS.findIndex((step) => step.id === status));
}

export function isPendingOrder(status?: string) {
  return status === "review" || status === "placed" || status === "packed" || !status;
}

export function StatusChip({ status }: { status?: string }) {
  if (status === "review") {
    return (
      <View style={[s.chip, { backgroundColor: "#9a6b12" }]}>
        <Ionicons name="hourglass-outline" size={12} color="#fff" />
        <Text style={s.chipText}>Waiting</Text>
      </View>
    );
  }
  if (status === "rejected") {
    return (
      <View style={[s.chip, { backgroundColor: "#9e2b45" }]}>
        <Ionicons name="close" size={12} color="#fff" />
        <Text style={s.chipText}>Not sent</Text>
      </View>
    );
  }
  const step = ORDER_STEPS[Math.max(0, stepIndex(status))];
  return (
    <View style={[s.chip, { backgroundColor: step.color }]}>
      <Ionicons name={step.icon} size={12} color="#fff" />
      <Text style={s.chipText}>{step.label}</Text>
    </View>
  );
}

export function StatusFilter({ value, onChange, orders }: { value: string; onChange: (value: string) => void; orders: { status?: string; at?: string }[] }) {
  const days = (at?: string) => (at ? (Date.now() - new Date(at).getTime()) / 86_400_000 : 0);
  const rows = [
    { id: "pending", label: "Pending", n: orders.filter((order) => isPendingOrder(order.status)).length },
    { id: "week", label: "7 days", n: orders.filter((order) => days(order.at) <= 7).length },
    { id: "fortnight", label: "15 days", n: orders.filter((order) => days(order.at) <= 15).length },
    { id: "other", label: "Other", n: orders.filter((order) => days(order.at) > 15).length },
    { id: "all", label: "All", n: orders.length },
  ];
  return (
    <View style={s.filters}>
      {rows.map((row) => (
        <Pressable key={row.id} onPress={() => onChange(row.id)} style={[s.filter, value === row.id && s.filterOn]}>
          <Text style={[s.filterText, value === row.id && { color: "#fff" }]}>{row.label} · {row.n}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function DispatchBar({
  status,
  activity,
  onMove,
}: {
  status?: string;
  activity?: { status: string; by: string; at: string }[];
  onMove?: (status: string) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const at = stepIndex(status);
  const next = at < 0 ? null : ORDER_STEPS[at + 1];
  const prev = at > 0 ? ORDER_STEPS[at - 1] : null;
  const last = activity?.[activity.length - 1];

  async function move(to: string) {
    if (!onMove || busy) return;
    setBusy(true);
    setError(await onMove(to));
    setBusy(false);
  }

  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <View style={s.track}>
        {ORDER_STEPS.map((step, index) => (
          <View key={step.id} style={{ flex: 1, gap: 4 }}>
            <View style={[s.bar, index <= at && { backgroundColor: ORDER_STEPS[at].color }]} />
            <Text style={[s.barText, index === at && { color: step.color, fontWeight: "800" }]} numberOfLines={1}>{step.label}</Text>
          </View>
        ))}
      </View>
      {last ? (
        <Text style={s.by}>
          {(last.status === "review" ? "Waiting" : last.status === "rejected" ? "Not sent" : last.status === "placed" ? "Approved" : ORDER_STEPS[Math.max(0, stepIndex(last.status))].label)} by {last.by} · {new Date(last.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
        </Text>
      ) : null}
      {onMove ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {prev ? (
            <Pressable accessibilityLabel={`Back to ${prev.label}`} disabled={busy} onPress={() => void move(prev.id)} style={s.undo}>
              <Ionicons name="arrow-undo-outline" size={18} color="#7a1f3f" />
            </Pressable>
          ) : null}
          {next ? (
            <Pressable disabled={busy} onPress={() => void move(next.id)} style={[s.go, { backgroundColor: next.color }, busy && { opacity: 0.5 }]}>
              <Ionicons name={next.icon} size={18} color="#fff" />
              <Text style={s.goText}>{busy ? "Saving…" : next.action}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {error ? <Text style={{ color: "#9e2b45", fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#140a0e", zIndex: 60, elevation: 60 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  count: { color: "#f0c869", fontWeight: "800", fontSize: 15 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  arrows: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  arrow: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2cba0", alignItems: "center", justifyContent: "center" },
  arrowDark: { backgroundColor: "rgba(255,255,255,0.08)", borderColor: "rgba(240,200,105,0.55)" },
  stepText: { color: "#5c463f", fontWeight: "700", fontSize: 13 },
  hint: { color: "rgba(255,255,255,0.6)", fontSize: 12, textAlign: "center", paddingVertical: 6 },
  nav: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 },
  strip: { gap: 6, alignItems: "center" },
  mini: { width: 52, height: 60, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 2, borderColor: "transparent", opacity: 0.6 },
  miniOn: { borderColor: "#f0c869", opacity: 1 },
  foot: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 12, minHeight: 64 },
  name: { color: "#fff", fontSize: 16, fontWeight: "700" },
  price: { color: "#f0c869", fontSize: 22, fontWeight: "800" },
  note: { color: "rgba(255,255,255,0.75)", fontSize: 14 },
  actions: { flexDirection: "row", gap: 8, alignItems: "center" },
  action: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: "rgba(240,200,105,0.55)", backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: "#f0c869", alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#2a1018", fontSize: 11, fontWeight: "800" },
  carousel: { borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#ead7b4", backgroundColor: "#fff", marginVertical: 6 },
  caption: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  capName: { flex: 1, color: "#33101f", fontWeight: "700", fontSize: 14 },
  capNote: { color: "#b98d2f", fontWeight: "800", fontSize: 15 },
  capPrice: { color: "#7a1f3f", fontWeight: "800", fontSize: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  filter: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#ead7b4", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  filterOn: { backgroundColor: "#7a1f3f", borderColor: "#7a1f3f" },
  filterText: { color: "#5c463f", fontSize: 12, fontWeight: "700" },
  track: { flexDirection: "row", gap: 4 },
  bar: { height: 5, borderRadius: 3, backgroundColor: "#eee3d3" },
  barText: { fontSize: 10, color: "#8d736c" },
  by: { fontSize: 12, color: "#6d6258" },
  undo: { width: 44, height: 42, borderRadius: 12, borderWidth: 1, borderColor: "#e5c9c9", alignItems: "center", justifyContent: "center" },
  go: { flex: 1, height: 42, borderRadius: 12, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  goText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
