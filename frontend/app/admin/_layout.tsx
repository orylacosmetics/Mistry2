import { Slot, useRouter, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import { A, API_BASE, AdminIcon, AdminToast, PIN_KEY, btnStyles, showAdminToast } from "@/src/admin/ui";
import { storage } from "@/src/utils/storage";

type NavItem = { key: string; label: string; icon: string; path: string };

const NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: "grid-outline", path: "/admin" },
  { key: "categories", label: "Categories", icon: "pricetags-outline", path: "/admin/categories" },
  { key: "catalog", label: "Catalog", icon: "layers-outline", path: "/admin/catalog" },
  { key: "orders", label: "Orders", icon: "receipt-outline", path: "/admin/orders" },
  { key: "mistries", label: "Mistries", icon: "person-outline", path: "/admin/mistries" },
  { key: "vendors", label: "Vendors", icon: "hammer-outline", path: "/admin/vendors" },
  { key: "customers", label: "Customers", icon: "people-outline", path: "/admin/customers" },
];

function PinGate({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!pin.trim()) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/admin/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      if (!res.ok) throw new Error();
      await storage.setItem(PIN_KEY, true);
      onOk();
    } catch {
      showAdminToast("Wrong PIN — try again", "err");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={pinStyles.wrap} testID="admin-pin-gate">
      <View style={pinStyles.card}>
        <View style={pinStyles.brand}>
          <AdminIcon name="shield-checkmark" size={26} color="#fff" />
        </View>
        <Text style={pinStyles.eyebrow}>FORGEOS · ADMIN</Text>
        <Text style={pinStyles.title}>Enter your access PIN</Text>
        <Text style={pinStyles.copy}>Restricted to workshop administrators.</Text>
        <TextInput
          value={pin}
          onChangeText={setPin}
          placeholder="• • • •"
          placeholderTextColor={A.muted}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          style={pinStyles.input}
          onSubmitEditing={submit}
          testID="admin-pin-input"
        />
        <Pressable
          onPress={submit}
          disabled={loading || pin.length === 0}
          style={[btnStyles.primary, { marginTop: 6 }, (loading || pin.length === 0) && { opacity: 0.5 }]}
          testID="admin-pin-submit"
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={btnStyles.primaryText}>Unlock console</Text>}
        </Pressable>
      </View>
    </View>
  );
}

export default function AdminLayout() {
  const [ok, setOk] = useState<boolean | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const narrow = width < 900;

  useEffect(() => {
    (async () => {
      const stored = await storage.getItem<boolean>(PIN_KEY, false);
      setOk(!!stored);
    })();
  }, []);

  const signOut = async () => {
    await storage.removeItem(PIN_KEY);
    setOk(false);
  };

  // The admin console is a web experience. When someone opens /admin inside
  // Expo Go (native), route them out gracefully instead of trying to render a
  // desktop console in a phone shell.
  if (Platform.OS !== "web") {
    const webUrl = `${process.env.EXPO_PUBLIC_BACKEND_URL || ""}/admin`;
    return (
      <View style={styles.nativeWrap} testID="admin-native-notice">
        <View style={styles.nativeCard}>
          <View style={styles.brandMark}><AdminIcon name="desktop-outline" size={22} color="#fff" /></View>
          <Text style={styles.nativeTitle}>Admin runs in a browser</Text>
          <Text style={styles.nativeCopy}>
            The Admin console is a web app. Open the link below on any phone or laptop browser and sign in with your PIN.
          </Text>
          <View style={styles.nativeUrlBox}>
            <Text style={styles.nativeUrl} selectable>{webUrl}</Text>
          </View>
          <Pressable
            onPress={() => Linking.openURL(webUrl)}
            style={[btnStyles.primary, { alignSelf: "stretch" }]}
            testID="admin-native-open-browser"
          >
            <AdminIcon name="open-outline" size={16} color="#fff" />
            <Text style={btnStyles.primaryText}>Open in browser</Text>
          </Pressable>
          <Pressable
            onPress={() => router.replace("/")}
            style={[btnStyles.ghost, { alignSelf: "stretch", marginTop: 10 }]}
            testID="admin-native-back"
          >
            <AdminIcon name="arrow-back" size={16} color={A.ink} />
            <Text style={btnStyles.ghostText}>Back to the mobile app</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (ok === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={A.green} />
      </View>
    );
  }

  if (!ok) {
    return (
      <View style={styles.root}>
        <PinGate onOk={() => setOk(true)} />
        <AdminToast />
      </View>
    );
  }

  const current = NAV.find((n) => (n.path === "/admin" ? pathname === "/admin" : pathname.startsWith(n.path))) || NAV[0];

  if (narrow) {
    return (
      <View style={styles.rootNarrow} testID="admin-shell">
        <View style={styles.topStrip}>
          <View style={styles.brandRowNarrow}>
            <View style={styles.brandMark}><AdminIcon name="construct" size={18} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.brandTitle}>ForgeOS</Text>
              <Text style={styles.brandSub}>Admin console</Text>
            </View>
            <Pressable onPress={signOut} style={styles.lockNarrow} testID="admin-signout">
              <AdminIcon name="lock-closed-outline" size={16} color={A.muted} />
              <Text style={styles.signOutText}>Lock</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroller}>
            {NAV.map((n) => {
              const active = current.key === n.key;
              return (
                <Pressable
                  key={n.key}
                  onPress={() => router.push(n.path as any)}
                  style={[styles.navPill, active && styles.navPillActive]}
                  testID={`admin-nav-${n.key}`}
                >
                  <AdminIcon name={n.icon as any} size={15} color={active ? "#fff" : A.muted} />
                  <Text style={[styles.navPillText, active && styles.navPillTextActive]}>{n.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView style={styles.mainNarrow} contentContainerStyle={styles.mainInnerNarrow} testID={`admin-page-${current.key}`}>
          <View style={styles.topBarNarrow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.crumb}>Admin · {current.label}</Text>
              <Text style={styles.h1Narrow}>{current.label}</Text>
            </View>
            <View style={styles.avatar}><Text style={styles.avatarText}>AD</Text></View>
          </View>
          <Slot />
        </ScrollView>

        <AdminToast />
      </View>
    );
  }

  return (
    <View style={styles.root} testID="admin-shell">
      <View style={styles.side} testID="admin-sidebar">
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><AdminIcon name="construct" size={20} color="#fff" /></View>
          <View>
            <Text style={styles.brandTitle}>ForgeOS</Text>
            <Text style={styles.brandSub}>Admin console</Text>
          </View>
        </View>

        <View style={{ marginTop: 26, gap: 4 }}>
          {NAV.map((n) => {
            const active = current.key === n.key;
            return (
              <Pressable
                key={n.key}
                onPress={() => router.push(n.path as any)}
                style={[styles.navItem, active && styles.navItemActive]}
                testID={`admin-nav-${n.key}`}
              >
                <AdminIcon name={n.icon as any} size={18} color={active ? A.green : A.muted} />
                <Text style={[styles.navText, active && styles.navTextActive]}>{n.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.sideFoot}>
          <Pressable onPress={signOut} style={styles.signOut} testID="admin-signout">
            <AdminIcon name="log-out-outline" size={18} color={A.muted} />
            <Text style={styles.signOutText}>Lock console</Text>
          </Pressable>
          <Text style={styles.footNote}>PIN gated · Session only</Text>
        </View>
      </View>

      <ScrollView style={styles.main} contentContainerStyle={styles.mainInner} testID={`admin-page-${current.key}`}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.crumb}>Admin · {current.label}</Text>
            <Text style={styles.h1}>{current.label}</Text>
          </View>
          <View style={styles.topRight}>
            <View style={styles.avatar}><Text style={styles.avatarText}>AD</Text></View>
          </View>
        </View>
        <Slot />
      </ScrollView>

      <AdminToast />
    </View>
  );
}

const pinStyles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: A.bg, alignItems: "center", justifyContent: "center", padding: 24 },
  card: { width: "100%", maxWidth: 380, backgroundColor: A.panel, borderRadius: 22, padding: 26, borderWidth: 1, borderColor: A.line },
  brand: { width: 52, height: 52, borderRadius: 16, backgroundColor: A.green, alignItems: "center", justifyContent: "center", marginBottom: 22 },
  eyebrow: { color: A.green, fontSize: 11, fontWeight: "800", letterSpacing: 1.6, marginBottom: 10 },
  title: { color: A.ink, fontSize: 22, fontWeight: "800" },
  copy: { color: A.muted, fontSize: 13, marginTop: 6, marginBottom: 22 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: A.line,
    borderRadius: 12,
    backgroundColor: A.bg,
    paddingHorizontal: 14,
    color: A.ink,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 8,
    textAlign: "center",
    marginBottom: 14,
  },
});

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: "row", backgroundColor: A.bg, minHeight: "100%" as any },
  rootNarrow: { flex: 1, flexDirection: "column", backgroundColor: A.bg, minHeight: "100%" as any },
  topStrip: {
    backgroundColor: A.panel,
    borderBottomWidth: 1,
    borderBottomColor: A.line,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 12,
  },
  brandRowNarrow: { flexDirection: "row", alignItems: "center", gap: 10 },
  lockNarrow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: A.soft },
  tabScroller: { gap: 8, paddingRight: 6 },
  navPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.panel,
    flexShrink: 0,
  },
  navPillActive: { backgroundColor: A.green, borderColor: A.green },
  navPillText: { color: A.muted, fontSize: 12, fontWeight: "700" },
  navPillTextActive: { color: "#fff", fontWeight: "800" },
  mainNarrow: { flex: 1, backgroundColor: A.bg },
  mainInnerNarrow: { padding: 16, paddingBottom: 40 },
  topBarNarrow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, gap: 12 },
  h1Narrow: { fontSize: 22, color: A.ink, fontWeight: "800", letterSpacing: -0.4, marginTop: 4 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: A.bg },
  side: {
    width: 240,
    padding: 20,
    backgroundColor: A.panel,
    borderRightWidth: 1,
    borderRightColor: A.line,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: A.green, alignItems: "center", justifyContent: "center" },
  brandTitle: { fontSize: 16, fontWeight: "800", color: A.ink },
  brandSub: { fontSize: 11, color: A.muted, marginTop: 2 },
  navItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 11 },
  navItemActive: { backgroundColor: A.greenTint },
  navText: { color: A.muted, fontWeight: "600", fontSize: 13 },
  navTextActive: { color: A.green, fontWeight: "800" },
  sideFoot: { borderTopWidth: 1, borderTopColor: A.line, paddingTop: 14, marginTop: 14 },
  signOut: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  signOutText: { color: A.muted, fontWeight: "700", fontSize: 12 },
  footNote: { fontSize: 10, color: A.muted, marginTop: 6 },
  main: { flex: 1, backgroundColor: A.bg },
  mainInner: { padding: 32, paddingBottom: 60, maxWidth: 1180 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  crumb: { fontSize: 11, color: A.muted, letterSpacing: 1.2, textTransform: "uppercase" },
  h1: { fontSize: 28, color: A.ink, fontWeight: "800", letterSpacing: -0.5, marginTop: 4 },
  topRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: A.greenSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: A.green, fontWeight: "800", fontSize: 12 },
  nativeWrap: { flex: 1, backgroundColor: A.bg, alignItems: "center", justifyContent: "center", padding: 24 },
  nativeCard: {
    width: "100%" as any,
    maxWidth: 400,
    backgroundColor: A.panel,
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: A.line,
  },
  nativeTitle: { fontSize: 22, fontWeight: "800", color: A.ink, letterSpacing: -0.4, marginTop: 18 },
  nativeCopy: { fontSize: 14, color: A.muted, lineHeight: 21, marginTop: 8, marginBottom: 18 },
  nativeUrlBox: { backgroundColor: A.bg, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: A.line, marginBottom: 18 },
  nativeUrl: { color: A.green, fontSize: 13, fontWeight: "700" },
});
