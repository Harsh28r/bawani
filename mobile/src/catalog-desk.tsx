import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { discountOf, priceFromDiscount } from "./discount";
import { dropHouseCategory, dropHousePiece, pickPhoneMedia, saveHouseCategory, saveHousePiece } from "./phone-upload";

type Piece = {
  id: string;
  collectionId: string;
  name: string;
  fabric: string;
  price: number;
  mrp: number;
  stock: number;
  photos: string[];
  videos: string[];
};

type Category = { id: string; name: string };

export function CatalogDesk({
  library,
  categories,
}: {
  library: Piece[];
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [collectionId, setCollectionId] = useState(categories[0]?.id ?? "");
  const [name, setName] = useState("");
  const [fabric, setFabric] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("1");
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [catName, setCatName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const off = discountOf(Number(price), Number(mrp));

  function bump(delta: number) {
    const list = Number(mrp);
    if (!(list > 0)) return;
    setPrice(String(priceFromDiscount(list, off + delta)));
  }

  function startNew() {
    setEditId(null);
    setName("");
    setFabric("");
    setPrice("");
    setMrp("");
    setStock("1");
    setPhotos([]);
    setVideos([]);
    setOpen(true);
    setNote(null);
  }

  function startEdit(piece: Piece) {
    setEditId(piece.id);
    setCollectionId(piece.collectionId);
    setName(piece.name);
    setFabric(piece.fabric);
    setPrice(String(piece.price));
    setMrp(String(piece.mrp));
    setStock(String(piece.stock));
    setPhotos(piece.photos);
    setVideos(piece.videos);
    setOpen(true);
    setNote(null);
  }

  async function pick() {
    setBusy(true);
    setNote("Uploading from this phone…");
    try {
      const picked = await pickPhoneMedia();
      setPhotos((current) => [...current, ...picked.photos]);
      setVideos((current) => [...current, ...picked.videos]);
      setNote(picked.photos.length || picked.videos.length ? "Photos are in. Save the piece." : null);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not upload.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const category = categories.find((item) => item.id === collectionId) ?? categories[0];
    if (!name.trim() || !(Number(price) > 0) || photos.length === 0) {
      setNote("Name, wholesale price, and at least one photo are required.");
      return;
    }
    setBusy(true);
    try {
      await saveHousePiece({
        id: editId ?? undefined,
        collectionId: category?.id || "c1",
        collectionName: category?.name || "House",
        name: name.trim(),
        fabric: fabric.trim() || "Silk",
        price: Number(price),
        mrp: Number(mrp || price),
        stock: Number(stock || 1),
        photos,
        videos,
      });
      setNote("Saved. The catalogue refreshes on its own.");
      setOpen(false);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={s.card}>
      <Text style={s.kicker}>Catalogue</Text>
      <Text style={s.title}>Add, edit, or remove cloth from this phone</Text>
      <View style={s.row}>
        <Pressable style={s.primary} onPress={startNew} disabled={busy}>
          <Ionicons name="camera-outline" size={16} color="#fff" />
          <Text style={s.primaryText}>Upload from phone</Text>
        </Pressable>
      </View>
      <TextInput value={catName} onChangeText={setCatName} placeholder="New category name" placeholderTextColor="#b09a92" style={s.input} />
      <Pressable
        style={s.quiet}
        disabled={busy || !catName.trim()}
        onPress={() => {
          setBusy(true);
          void saveHouseCategory({ name: catName.trim() })
            .then(() => {
              setCatName("");
              setNote("Category saved.");
            })
            .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not save the category."))
            .finally(() => setBusy(false));
        }}
      >
        <Text style={s.quietText}>Save category</Text>
      </Pressable>
      {categories.map((item) => (
        <View key={item.id} style={s.line}>
          <Text style={s.lineText}>{item.name}</Text>
          <Pressable
            onPress={() => {
              setBusy(true);
              void dropHouseCategory(item.id)
                .then(() => setNote("Category removed."))
                .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not remove."))
                .finally(() => setBusy(false));
            }}
          >
            <Text style={s.danger}>Delete</Text>
          </Pressable>
        </View>
      ))}
      {open ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Text style={s.kicker}>{editId ? "Edit piece" : "New piece"}</Text>
          <View style={s.chips}>
            {categories.map((item) => (
              <Pressable key={item.id} onPress={() => setCollectionId(item.id)} style={[s.chip, collectionId === item.id && s.chipOn]}>
                <Text style={[s.chipText, collectionId === item.id && s.chipTextOn]}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor="#b09a92" style={s.input} />
          <TextInput value={fabric} onChangeText={setFabric} placeholder="Fabric" placeholderTextColor="#b09a92" style={s.input} />
          <TextInput value={price} onChangeText={setPrice} placeholder="Wholesale price" placeholderTextColor="#b09a92" keyboardType="number-pad" style={s.input} />
          <TextInput value={mrp} onChangeText={setMrp} placeholder="MRP" placeholderTextColor="#b09a92" keyboardType="number-pad" style={s.input} />
          {Number(price) > 0 && Number(mrp) > 0 ? (
            <View style={s.discount}>
              <Text style={s.discountText}>Discount {off}%</Text>
              <Pressable style={s.step} onPress={() => bump(-1)}>
                <Text style={s.stepText}>−</Text>
              </Pressable>
              <Pressable style={s.step} onPress={() => bump(1)}>
                <Text style={s.stepText}>+</Text>
              </Pressable>
            </View>
          ) : null}
          <TextInput value={stock} onChangeText={setStock} placeholder="In the house" placeholderTextColor="#b09a92" keyboardType="number-pad" style={s.input} />
          <View style={s.thumbs}>
            {photos.map((uri) => (
              <Image key={uri} source={{ uri }} style={s.thumb} />
            ))}
          </View>
          <Pressable style={s.quiet} disabled={busy} onPress={() => void pick()}>
            <Text style={s.quietText}>{busy ? "Working…" : "Choose photos or videos"}</Text>
          </Pressable>
          <Pressable style={s.primary} disabled={busy} onPress={() => void save()}>
            <Text style={s.primaryText}>{busy ? "Saving…" : "Save piece"}</Text>
          </Pressable>
          <Pressable onPress={() => setOpen(false)}>
            <Text style={s.quietText}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}
      {library.slice(0, 40).map((piece) => (
        <View key={piece.id} style={s.line}>
          <Text style={s.lineText} numberOfLines={1}>
            {piece.name} · ₹{piece.price}
            {piece.mrp > piece.price ? ` · ${discountOf(piece.price, piece.mrp)}% off` : ""}
          </Text>
          <View style={s.row}>
            <Pressable onPress={() => startEdit(piece)}>
              <Text style={s.quietText}>Edit</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setBusy(true);
                void dropHousePiece(piece.id)
                  .then(() => setNote("Piece removed."))
                  .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not remove."))
                  .finally(() => setBusy(false));
              }}
            >
              <Text style={s.danger}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {note ? <Text style={s.note}>{note}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 14, gap: 8, borderWidth: 1, borderColor: "#f0e6d6" },
  kicker: { color: "#9a6b12", fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  title: { color: "#38221e", fontSize: 16, fontWeight: "700" },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  primary: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#7a1f3f", borderRadius: 999, paddingVertical: 12, paddingHorizontal: 14 },
  primaryText: { color: "#fff", fontWeight: "800" },
  quiet: { borderRadius: 999, borderWidth: 1, borderColor: "#e4d3c4", paddingVertical: 10, alignItems: "center" },
  quietText: { color: "#7a1f3f", fontWeight: "700" },
  input: { borderWidth: 1, borderColor: "#eadfd4", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: "#38221e", backgroundColor: "#fffaf6" },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: "#f4ece4" },
  lineText: { flex: 1, color: "#38221e", fontWeight: "600" },
  danger: { color: "#9e2b45", fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "#f6f1eb" },
  chipOn: { backgroundColor: "#7a1f3f" },
  chipText: { color: "#7a1f3f", fontWeight: "700", fontSize: 12 },
  chipTextOn: { color: "#fff" },
  discount: { flexDirection: "row", alignItems: "center", gap: 8 },
  discountText: { flex: 1, color: "#7a1f3f", fontWeight: "800" },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#7a1f3f", alignItems: "center", justifyContent: "center" },
  stepText: { color: "#fff", fontSize: 20, fontWeight: "700" },
  thumbs: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  thumb: { width: 56, height: 74, borderRadius: 8, backgroundColor: "#efe4da" },
  note: { color: "#7a1f3f", fontWeight: "600" },
});
