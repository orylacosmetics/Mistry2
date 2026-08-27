import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { imageUrl, pickAndUpload } from "@/src/lib/uploads";

export const A = {
  bg: "#F9F8F6",
  panel: "#FFFFFF",
  ink: "#1C1C1E",
  muted: "#6F6D68",
  line: "#E5E2DA",
  soft: "#EFECE6",
  green: "#3A4D39",
  greenSoft: "#D8E2DC",
  greenTint: "#F2F7F2",
  danger: "#B23A3A",
  amber: "#B7791F",
};

export const API_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
export const PIN_KEY = "admin_pin_ok";

export function AdminIcon({
  name,
  size = 18,
  color = A.ink,
}: {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}

// ---------- Toast ----------
const listeners: ((t: { title: string; kind?: "ok" | "err" }) => void)[] = [];
export function showAdminToast(title: string, kind: "ok" | "err" = "ok") {
  listeners.forEach((l) => l({ title, kind }));
}

export function AdminToast() {
  const [msg, setMsg] = useState<{ title: string; kind?: "ok" | "err" } | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = (t: { title: string; kind?: "ok" | "err" }) => {
      setMsg(t);
      Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      setTimeout(() => {
        Animated.timing(op, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMsg(null));
      }, 2400);
    };
    listeners.push(l);
    return () => {
      const i = listeners.indexOf(l);
      if (i >= 0) listeners.splice(i, 1);
    };
  }, [op]);
  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[toastStyles.wrap, { opacity: op, backgroundColor: msg.kind === "err" ? A.danger : A.green }]}
      testID="admin-toast"
    >
      <AdminIcon name={msg.kind === "err" ? "alert-circle" : "checkmark-circle"} size={20} color="#fff" />
      <Text style={toastStyles.text} testID="admin-toast-text">{msg.title}</Text>
    </Animated.View>
  );
}

const toastStyles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 24,
    right: 24,
    zIndex: 9999,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  text: { color: "#fff", fontWeight: "700", fontSize: 14 },
});

// ---------- Modal ----------
export function AdminModal({
  visible,
  onClose,
  title,
  children,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  testID?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={modalStyles.backdrop}>
        <View style={modalStyles.card} testID={testID}>
          <View style={modalStyles.head}>
            <Text style={modalStyles.title}>{title}</Text>
            <Pressable onPress={onClose} style={modalStyles.close} testID={`${testID}-close`}>
              <AdminIcon name="close" size={20} color={A.muted} />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(28,28,30,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: A.panel,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: A.line,
  },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  title: { fontSize: 18, fontWeight: "800", color: A.ink },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: A.soft, alignItems: "center", justifyContent: "center" },
});

// ---------- Buttons ----------
export const btnStyles = StyleSheet.create({
  primary: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 11,
    backgroundColor: A.green,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  ghost: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.panel,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  ghostText: { color: A.ink, fontWeight: "700", fontSize: 13 },
  danger: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: A.danger,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  dangerText: { color: A.danger, fontWeight: "700", fontSize: 12 },
});

export const cardStyles = StyleSheet.create({
  section: { marginBottom: 24 },
  panel: { backgroundColor: A.panel, borderRadius: 18, borderWidth: 1, borderColor: A.line },
  sectionTitle: { fontSize: 22, fontWeight: "800", color: A.ink, letterSpacing: -0.3 },
  sectionSub: { fontSize: 13, color: A.muted, marginTop: 4 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
});

export const inputStyles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: "700", color: A.ink, marginBottom: 6, letterSpacing: 0.3, textTransform: "uppercase" },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.bg,
    paddingHorizontal: 12,
    color: A.ink,
    fontSize: 14,
  },
});

// ---------- Image picker widget ----------
export function ImagePickerField({
  value,
  onChange,
  scope,
  label = "Image",
  testID,
}: {
  value?: string | null;
  onChange: (path: string | null) => void;
  scope: string;
  label?: string;
  testID?: string;
}) {
  const [busy, setBusy] = useState(false);
  const pick = async () => {
    try {
      setBusy(true);
      const res = await pickAndUpload(scope);
      if (res?.path) {
        onChange(res.path);
        showAdminToast("Image uploaded");
      }
    } catch (e: any) {
      showAdminToast(e?.message?.slice(0, 60) || "Upload failed", "err");
    } finally {
      setBusy(false);
    }
  };
  const url = imageUrl(value);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={pickerStyles.row}>
        <View style={pickerStyles.thumb} testID={`${testID}-preview`}>
          {url ? (
            <Image source={{ uri: url }} style={pickerStyles.thumbImg} />
          ) : (
            <AdminIcon name="image-outline" size={22} color={A.muted} />
          )}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <Pressable onPress={pick} disabled={busy} style={pickerStyles.pickBtn} testID={`${testID}-upload`}>
            {busy ? (
              <ActivityIndicator color={A.green} />
            ) : (
              <>
                <AdminIcon name="cloud-upload-outline" size={14} color={A.green} />
                <Text style={pickerStyles.pickText}>{value ? "Replace image" : "Upload image"}</Text>
              </>
            )}
          </Pressable>
          {value ? (
            <Pressable onPress={() => onChange(null)} style={pickerStyles.removeBtn} testID={`${testID}-remove`}>
              <AdminIcon name="trash-outline" size={12} color={A.danger} />
              <Text style={pickerStyles.removeText}>Remove</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const pickerStyles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  thumb: { width: 72, height: 72, borderRadius: 14, backgroundColor: A.soft, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  pickBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: A.line, borderRadius: 10, backgroundColor: A.panel, paddingHorizontal: 12, paddingVertical: 10, alignSelf: "flex-start" },
  pickText: { color: A.green, fontWeight: "800", fontSize: 12 },
  removeBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  removeText: { color: A.danger, fontWeight: "700", fontSize: 11 },
});
