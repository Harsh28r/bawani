import { Ionicons } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from "react-native";

const MAX = 6;
const DOUBLE = 2.8;

type Frame = { s: number; x: number; y: number };
type Touch = { pageX: number; pageY: number };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Pinch zooms around the fingers, double-tap zooms on the tapped spot,
 * and one finger drags the zoomed photo until any edge is in view.
 */
export function ZoomPhoto({
  source,
  width,
  height,
  inline,
  background = "transparent",
  onTap,
  onSwipe,
  onDrag,
  onZoom,
  onBack,
  zoomBy,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  /** Sits inside a scrolling page, so vertical drags scroll the page until zoomed. */
  inline?: boolean;
  background?: string;
  onTap?: () => void;
  onSwipe?: (dir: number) => void;
  onDrag?: (dx: number) => void;
  onZoom?: (zoomed: boolean) => void;
  /** Two fingers dragged down closes the open photo. */
  onBack?: () => void;
  zoomBy?: { dir: number; n: number };
}) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [anim] = useState(() => ({ s: new Animated.Value(1), x: new Animated.Value(0), y: new Animated.Value(0) }));
  const [size, setSize] = useState<{ w: number; h: number } | null>(() => {
    if (typeof source !== "number") return null;
    const asset = Image.resolveAssetSource(source);
    return asset?.width && asset?.height ? { w: asset.width, h: asset.height } : null;
  });
  const props = useRef({ width, height, size, inline, onTap, onSwipe, onDrag, onZoom, onBack });
  props.current = { width, height, size, inline, onTap, onSwipe, onDrag, onZoom, onBack };

  const [engine] = useState(() => {
    const g = {
      now: { s: 1, x: 0, y: 0 } as Frame,
      base: { s: 1, x: 0, y: 0 } as Frame,
      cx: 0,
      cy: 0,
      fingers: 0,
      fx: 0,
      fy: 0,
      gap: 0,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      pinched: false,
      over: 0,
      lastTap: 0,
      tapTimer: null as ReturnType<typeof setTimeout> | null,
      zoomed: false,
      began: 0,
      pairY: 0,
      pairGap: 0,
      dismiss: false,
    };

    const limit = (f: Frame): Frame => {
      const { width: w, height: h, size: img } = props.current;
      const s = clamp(f.s, 1, MAX);
      const fit = img ? Math.min(w / img.w, h / img.h) : 1;
      const iw = img ? img.w * fit : w;
      const ih = img ? img.h * fit : h;
      const mx = Math.max(0, (iw * s - w) / 2);
      const my = Math.max(0, (ih * s - h) / 2);
      return { s, x: clamp(f.x, -mx, mx), y: clamp(f.y, -my, my) };
    };

    const around = (from: Frame, s: number, fx: number, fy: number, tx = fx, ty = fy): Frame => {
      const next = clamp(s, 1, MAX);
      const k = next / from.s;
      return { s: next, x: tx - (fx - from.x) * k, y: ty - (fy - from.y) * k };
    };

    const put = (f: Frame, smooth = false) => {
      g.now = f;
      const zoomed = f.s > 1.02;
      if (zoomed !== g.zoomed) {
        g.zoomed = zoomed;
        props.current.onZoom?.(zoomed);
      }
      if (smooth) {
        Animated.parallel(
          (["s", "x", "y"] as const).map((key) => Animated.timing(anim[key], { toValue: f[key], duration: 200, useNativeDriver: true })),
        ).start();
      } else {
        anim.s.setValue(f.s);
        anim.x.setValue(f.x);
        anim.y.setValue(f.y);
      }
    };

    const measure = () => {
      box.current?.measure((_x, _y, w, h, px, py) => {
        if (typeof px === "number" && w) {
          g.cx = px + w / 2;
          g.cy = py + h / 2;
        }
      });
    };

    const read = (touches: ReadonlyArray<Touch>) => {
      if (touches.length >= 2) {
        const [a, b] = touches;
        return { n: 2, x: (a.pageX + b.pageX) / 2 - g.cx, y: (a.pageY + b.pageY) / 2 - g.cy, gap: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) || 1 };
      }
      return { n: 1, x: touches[0].pageX - g.cx, y: touches[0].pageY - g.cy, gap: 1 };
    };

    const rebase = (touches: ReadonlyArray<Touch>) => {
      const t = read(touches);
      g.fingers = t.n;
      g.fx = t.x;
      g.fy = t.y;
      g.gap = t.gap;
      g.base = g.now;
      if (t.n === 2) {
        g.pinched = true;
        g.over = 0;
        g.pairY = (touches[0].pageY + touches[1].pageY) / 2;
        g.pairGap = t.gap;
        g.dismiss = false;
        props.current.onDrag?.(0);
      }
    };

    const settle = () => {
      if (g.now.s < 1.08) put({ s: 1, x: 0, y: 0 }, true);
      else put(limit(g.now), true);
    };

    const tap = (x: number, y: number) => {
      const at = Date.now();
      if (at - g.lastTap < 320) {
        g.lastTap = 0;
        if (g.tapTimer) clearTimeout(g.tapTimer);
        g.tapTimer = null;
        if (g.now.s > 1.02) put({ s: 1, x: 0, y: 0 }, true);
        else put(limit(around(g.now, DOUBLE, x - g.cx, y - g.cy)), true);
        return;
      }
      g.lastTap = at;
      if (props.current.onTap) {
        g.tapTimer = setTimeout(() => {
          g.tapTimer = null;
          if (g.now.s > 1.02) put({ s: 1, x: 0, y: 0 }, true);
          else props.current.onTap?.();
        }, 300);
      }
    };

    const claimInline = (event: GestureResponderEvent, dx: number, dy: number) =>
      event.nativeEvent.touches.length >= 2 || g.zoomed || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2);

    const end = (vx: number, cancelled: boolean) => {
      const dx = g.lastX - g.startX;
      const dy = g.lastY - g.startY;
      const tapped = !cancelled && !g.pinched && !g.moved && Date.now() - g.began < 400;
      if (!cancelled && g.dismiss && props.current.onBack) {
        g.dismiss = false;
        put({ s: 1, x: 0, y: 0 });
        props.current.onBack();
        return;
      }
      if (g.pinched || g.zoomed) {
        settle();
        const over = g.over;
        g.over = 0;
        if (!cancelled && !g.pinched && Math.abs(over) > 90 && props.current.onSwipe) {
          put({ s: 1, x: 0, y: 0 });
          props.current.onSwipe(over < 0 ? 1 : -1);
        } else if (tapped) tap(g.startX, g.startY);
        return;
      }
      if (!cancelled && g.moved && props.current.onSwipe && Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > 60 || (Math.abs(dx) > 20 && Math.abs(vx) > 0.5))) {
        props.current.onSwipe(dx < 0 ? 1 : -1);
        return;
      }
      props.current.onDrag?.(0);
      if (tapped) tap(g.startX, g.startY);
    };

    const pan = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (event, gesture) => !props.current.inline || claimInline(event, gesture.dx, gesture.dy),
      onMoveShouldSetPanResponderCapture: (event) => event.nativeEvent.touches.length >= 2 || g.zoomed,
      onPanResponderTerminationRequest: (_event, gesture) =>
        Boolean(props.current.inline) && !g.zoomed && !g.pinched && !(Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy)),
      onShouldBlockNativeResponder: () => !props.current.inline || g.zoomed,
      onPanResponderGrant: (event) => {
        const { pageX, pageY, locationX, locationY, touches } = event.nativeEvent;
        if (touches.length <= 1) {
          g.cx = pageX - locationX + props.current.width / 2;
          g.cy = pageY - locationY + props.current.height / 2;
        }
        g.startX = g.lastX = pageX;
        g.startY = g.lastY = pageY;
        g.moved = false;
        g.pinched = false;
        g.over = 0;
        g.began = Date.now();
        if (touches.length) rebase(touches);
        else g.fingers = 0;
      },
      onPanResponderStart: (event) => {
        if (event.nativeEvent.touches.length >= 2) rebase(event.nativeEvent.touches);
      },
      onPanResponderMove: (event) => {
        const touches = event.nativeEvent.touches;
        if (!touches.length) return;
        const n = touches.length >= 2 ? 2 : 1;
        if (n !== g.fingers) {
          rebase(touches);
          return;
        }
        const t = read(touches);
        if (n === 2) {
          const midY = (touches[0].pageY + touches[1].pageY) / 2;
          const pinch = Math.abs(t.gap - g.pairGap) > 28;
          if (!pinch && midY - g.pairY > 80 && props.current.onBack) g.dismiss = true;
          else if (pinch) g.dismiss = false;
          put(limit(around(g.base, g.base.s * (t.gap / g.gap), g.fx, g.fy, t.x, t.y)));
          return;
        }
        g.lastX = touches[0].pageX;
        g.lastY = touches[0].pageY;
        const dx = g.lastX - g.startX;
        const dy = g.lastY - g.startY;
        if (Math.hypot(dx, dy) > 10) g.moved = true;
        if (g.base.s > 1.02) {
          const want = { s: g.base.s, x: g.base.x + t.x - g.fx, y: g.base.y + t.y - g.fy };
          const got = limit(want);
          g.over = Math.abs(t.x - g.fx) > Math.abs(t.y - g.fy) ? want.x - got.x : 0;
          put(got);
        } else if (g.moved && !g.pinched && Math.abs(dx) > Math.abs(dy)) {
          props.current.onDrag?.(dx);
        }
      },
      onPanResponderRelease: (_event, gesture) => end(gesture.vx, false),
      onPanResponderTerminate: () => end(0, true),
    });

    const step = (dir: number) => {
      if (dir === 0) put({ s: 1, x: 0, y: 0 }, true);
      else put(limit(around(g.now, g.now.s * (dir > 0 ? 1.7 : 1 / 1.7), 0, 0)), true);
    };
    const reset = () => {
      if (g.now.s !== 1) put({ s: 1, x: 0, y: 0 });
    };
    const dispose = () => {
      if (g.tapTimer) clearTimeout(g.tapTimer);
    };
    return { pan, step, reset, measure, dispose };
  });

  useEffect(() => {
    engine.reset();
    engine.measure();
  }, [engine, width, height]);
  useEffect(() => engine.dispose, [engine]);
  const seen = useRef(zoomBy?.n ?? 0);
  useEffect(() => {
    if (!zoomBy || zoomBy.n === seen.current) return;
    seen.current = zoomBy.n;
    engine.step(zoomBy.dir);
  }, [engine, zoomBy]);

  return (
    <View
      ref={box}
      collapsable={false}
      {...engine.pan.panHandlers}
      onLayout={engine.measure}
      style={{ width, height, overflow: "hidden", backgroundColor: background }}
    >
      <Animated.View pointerEvents="none" style={{ width, height, transform: [{ translateX: anim.x }, { translateY: anim.y }, { scale: anim.s }] }}>
        <Image
          source={source}
          resizeMode="contain"
          resizeMethod="scale"
          fadeDuration={0}
          style={{ width, height }}
          onLoad={(event) => {
            const got = event.nativeEvent.source;
            if (got?.width && got?.height) setSize({ w: got.width, h: got.height });
          }}
        />
      </Animated.View>
    </View>
  );
}

export function PlayMark({ small }: { small?: boolean }) {
  const size = small ? 28 : 52;
  return (
    <View style={z.center} pointerEvents="none">
      <View style={[z.play, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name="play" size={size * 0.5} color="#fff" style={{ marginLeft: size * 0.06 }} />
      </View>
    </View>
  );
}

export function ClothVideo({ uri, width, height }: { uri: string; width: number; height: number }) {
  const [status, setStatus] = useState<string>("loading");
  const player = useVideoPlayer(uri, (made) => {
    made.loop = true;
    made.play();
  });
  useEffect(() => {
    setStatus(player.status);
    const sub = player.addListener("statusChange", (event) => setStatus(event.status));
    return () => sub.remove();
  }, [player]);
  return (
    <View style={{ width, height, backgroundColor: "#000" }}>
      <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls surfaceType="textureView" />
      {status === "loading" || status === "idle" ? (
        <View style={z.center} pointerEvents="none">
          <ActivityIndicator color="#f0c869" size="large" />
        </View>
      ) : null}
      {status === "error" ? (
        <View style={z.center} pointerEvents="none">
          <Text style={{ color: "#fff" }}>This video could not play.</Text>
        </View>
      ) : null}
    </View>
  );
}

const z = StyleSheet.create({
  center: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  play: { backgroundColor: "rgba(20,10,14,0.62)", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
});
