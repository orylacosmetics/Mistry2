/* eslint-disable react/no-unescaped-entities */
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { imageUrl, pickAndUpload } from "@/src/lib/uploads";

type Role = "mistry" | "vendor";
type MistryScreen = "home" | "customize" | "checkout" | "orders" | "orderDetail";
type VendorScreen = "jobs" | "job";
type OrderStatus = "Booked" | "Assigned" | "In Progress" | "Job Done" | "Out for Delivery";

const API_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

const C = {
  bg: "#F9F8F6", card: "#FFFFFF", ink: "#1C1C1E", muted: "#6F6D68",
  line: "#E5E2DA", soft: "#EFECE6", green: "#3A4D39", green2: "#D8E2DC",
  orange: "#F57C00", borderStrong: "#C2BDB2", danger: "#B23A3A",
};

type Profile = { id: string; name: string; phone: string; address: string; avatar_path?: string | null };
type Category = { id: string; name: string; status: string };
type CatalogItem = {
  id: string; design_no: string; name: string; category: string; material: string;
  rate: string; rate_value: number; icon: keyof typeof Ionicons.glyphMap;
  category_id?: string | null; image_path?: string | null;
};
type Order = {
  id: string; order_number: string; design_id: string; design_name: string; design_category: string;
  material: string; height_ft: number; width_ft: number; qty: number;
  customer_name: string; customer_phone: string; customer_address: string; customer_area: string;
  payment_method: string; token_amount: number; total_amount: number; status: OrderStatus;
  vendor_id?: string | null; vendor_name?: string; mistry_id?: string | null; mistry_name?: string;
  created_at: string;
};
type OrderImage = { id: string; order_id: string; path: string; source: "admin" | "mistry" | "vendor"; uploader_name: string; uploaded_at: string };

// ---------- Toast ----------
const toastListeners: ((t: { title: string; subtitle?: string }) => void)[] = [];
const showToast = (title: string, subtitle?: string) => toastListeners.forEach((l) => l({ title, subtitle }));

function Toast() {
  const [msg, setMsg] = useState<{ title: string; subtitle?: string } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = (t: { title: string; subtitle?: string }) => {
      setMsg(t);
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      setTimeout(() => Animated.timing(opacity, { toValue: 0, duration: 240, useNativeDriver: true }).start(() => setMsg(null)), 2600);
    };
    toastListeners.push(l);
    return () => { const i = toastListeners.indexOf(l); if (i >= 0) toastListeners.splice(i, 1); };
  }, [opacity]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { opacity }]} testID="global-toast">
      <Icon name="checkmark-circle" size={20} color={C.card} />
      <View style={styles.flex}>
        <Text style={styles.toastTitle} testID="global-toast-title">{msg.title}</Text>
        {msg.subtitle ? <Text style={styles.toastSubtitle}>{msg.subtitle}</Text> : null}
      </View>
    </Animated.View>
  );
}

function Icon({ name, size = 22, color = C.ink }: { name: keyof typeof Ionicons.glyphMap; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

function Header({ title, subtitle, onBack, onLanguage, avatarPath }: { title: string; subtitle?: string; onBack?: () => void; onLanguage?: () => void; avatarPath?: string | null }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <Pressable onPress={onBack} style={styles.iconButton} testID="header-back-button">
            <Icon name="arrow-back" />
          </Pressable>
        ) : avatarPath ? (
          <View style={styles.avatarSmall}>
            <Image source={{ uri: imageUrl(avatarPath) || "" }} style={styles.avatarImg} />
          </View>
        ) : null}
        <View style={styles.flex}>
          <Text style={styles.h1} testID="header-title">{title}</Text>
          {subtitle ? <Text style={styles.subtitle} testID="header-subtitle" numberOfLines={1}>{subtitle}</Text> : null}
        </View>
      </View>
      {onLanguage ? (
        <Pressable onPress={onLanguage} style={styles.language} testID="header-language-button">
          <Text style={styles.languageText}>EN</Text>
          <Icon name="chevron-down" size={14} color={C.green} />
        </Pressable>
      ) : null}
    </View>
  );
}

function BottomTabs({ role, screen, setScreen }: { role: Role; screen: string; setScreen: (screen: any) => void }) {
  const tabs = role === "mistry"
    ? [{ key: "home", label: "Catalog", icon: "grid-outline" }, { key: "orders", label: "Orders", icon: "receipt-outline" }]
    : [{ key: "jobs", label: "Job queue", icon: "hammer-outline" }, { key: "job", label: "Today", icon: "calendar-outline" }];
  return (
    <View style={styles.tabs}>
      {tabs.map((t) => (
        <Pressable key={t.key} onPress={() => setScreen(t.key)} style={styles.tab} testID={`${role}-tab-${t.key}`}>
          <Icon name={t.icon as any} size={22} color={screen === t.key ? C.green : C.muted} />
          <Text style={[styles.tabText, screen === t.key && styles.tabActive]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------- Role + Profile Selection ----------
function RoleSelection({ onSelectRole }: { onSelectRole: (role: Role) => void }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.rolePage}>
        <View style={styles.brandMark}><Icon name="construct" size={26} color={C.card} /></View>
        <Text style={styles.eyebrow}>FORGEOS FABRICATION</Text>
        <Text style={styles.heroTitle} testID="role-hero-title">Build with precision.</Text>
        <Text style={styles.heroCopy}>Choose your workspace to get started.</Text>
        <Text style={styles.sectionLabel}>I am signing in as</Text>
        <Pressable onPress={() => onSelectRole("mistry")} style={styles.roleCard} testID="role-select-mistry">
          <View style={styles.roleIcon}><Icon name="storefront-outline" size={26} color={C.green} /></View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Mistry</Text>
            <Text style={styles.cardCopy}>Browse designs and book for customers</Text>
          </View>
          <Icon name="arrow-forward" color={C.green} />
        </Pressable>
        <Pressable onPress={() => onSelectRole("vendor")} style={styles.roleCard} testID="role-select-vendor">
          <View style={styles.roleIcon}><Icon name="hammer-outline" size={26} color={C.green} /></View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Vendor workshop</Text>
            <Text style={styles.cardCopy}>View assigned work and update progress</Text>
          </View>
          <Icon name="arrow-forward" color={C.green} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileSelection({ role, onBack, onSelect }: { role: Role; onBack: () => void; onSelect: (p: Profile) => void }) {
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE}/${role === "mistry" ? "mistries" : "vendors"}`);
        const data = await res.json();
        setRows(data.filter((r: any) => r.status !== "inactive"));
      } catch { showToast("Couldn't load profiles"); }
      finally { setLoading(false); }
    })();
  }, [role]);

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Pick your profile" subtitle={`${role === "mistry" ? "Mistry partners" : "Workshops"} on ForgeOS`} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} testID="profile-selection-scroll">
        {loading ? (
          <ActivityIndicator color={C.green} style={{ marginTop: 40 }} />
        ) : rows.length === 0 ? (
          <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
            <Icon name="people-outline" size={32} color={C.muted} />
            <Text style={styles.smallText}>No {role} profiles yet. Ask Admin to add one.</Text>
          </View>
        ) : (
          rows.map((p) => (
            <Pressable key={p.id} onPress={() => onSelect(p)} style={styles.profileCard} testID={`profile-pick-${p.id}`}>
              <View style={styles.profileAvatar}>
                {p.avatar_path ? <Image source={{ uri: imageUrl(p.avatar_path) || "" }} style={styles.avatarImg} /> : <Icon name={role === "mistry" ? "person-outline" : "hammer-outline"} size={22} color={C.green} />}
              </View>
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>{p.name}</Text>
                <Text style={styles.cardCopy}>{p.address || p.phone}</Text>
              </View>
              <Icon name="arrow-forward" color={C.green} />
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- Order Images Panel ----------
function OrderImagesPanel({ orderId, currentSource, currentProfile }: { orderId: string; currentSource: "mistry" | "vendor"; currentProfile: Profile }) {
  const [images, setImages] = useState<OrderImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<OrderImage | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/images`);
      setImages(await res.json());
    } catch { /* silent */ }
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  const doUpload = async () => {
    try {
      setUploading(true);
      const up = await pickAndUpload(`orders/${orderId}`);
      if (!up?.path) return;
      const form = new FormData();
      form.append("path", up.path);
      form.append("source", currentSource);
      form.append("uploader_id", currentProfile.id);
      form.append("uploader_name", currentProfile.name);
      const res = await fetch(`${API_BASE}/orders/${orderId}/images`, { method: "POST", body: form });
      if (!res.ok) throw new Error();
      showToast("Image shared", `Everyone on the job can see it now.`);
      await load();
    } catch { showToast("Upload failed"); }
    finally { setUploading(false); }
  };

  const grouped = {
    admin: images.filter((i) => i.source === "admin"),
    mistry: images.filter((i) => i.source === "mistry"),
    vendor: images.filter((i) => i.source === "vendor"),
  };

  const renderGroup = (label: string, list: OrderImage[], tint: string, testId: string) => {
    if (list.length === 0) return null;
    return (
      <View style={{ marginTop: 14 }} testID={testId}>
        <Text style={styles.imgGroupLabel}>{label} · {list.length}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imgStrip}>
          {list.map((img) => (
            <Pressable key={img.id} onPress={() => setPreview(img)} style={[styles.imgThumb, { borderColor: tint }]} testID={`order-image-${img.id}`}>
              <Image source={{ uri: imageUrl(img.path) || "" }} style={styles.imgThumbImg} />
              <View style={[styles.imgSourceBadge, { backgroundColor: tint }]}>
                <Text style={styles.imgSourceBadgeText}>{img.source}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  };

  const hasAny = images.length > 0;

  return (
    <View>
      <View style={styles.rowBetween}>
        <Text style={styles.h2}>Shared images</Text>
        <Pressable onPress={doUpload} disabled={uploading} style={styles.uploadInline} testID="order-image-upload">
          {uploading ? <ActivityIndicator color={C.green} /> : (<>
            <Icon name="camera-outline" size={16} color={C.green} />
            <Text style={styles.uploadInlineText}>Add photo</Text>
          </>)}
        </Pressable>
      </View>
      {!hasAny ? (
        <View style={styles.emptyImages} testID="order-image-empty">
          <Icon name="image-outline" size={26} color={C.muted} />
          <Text style={styles.smallText}>No shared images yet. Add reference photos or on-site pics.</Text>
        </View>
      ) : (
        <>
          {renderGroup("Admin", grouped.admin, "#B7791F", "order-image-group-admin")}
          {renderGroup("Mistry", grouped.mistry, C.green, "order-image-group-mistry")}
          {renderGroup("Vendor", grouped.vendor, "#0F766E", "order-image-group-vendor")}
        </>
      )}

      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <Pressable style={styles.previewBackdrop} onPress={() => setPreview(null)} testID="order-image-preview">
          {preview ? (
            <>
              <Image source={{ uri: imageUrl(preview.path) || "" }} style={styles.previewImg} resizeMode="contain" />
              <View style={styles.previewMeta}>
                <Text style={styles.previewMetaTitle}>{preview.source.toUpperCase()} · {preview.uploader_name || "—"}</Text>
              </View>
            </>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

// ---------- Mistry ----------
function MistryApp({ profile, onLogout }: { profile: Profile; onLogout: () => void }) {
  const [screen, setScreen] = useState<MistryScreen>("home");
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CatalogItem | null>(null);
  const [query, setQuery] = useState("");
  const [material, setMaterial] = useState("Steel 304");
  const [height, setHeight] = useState("6");
  const [width, setWidth] = useState("8");
  const [qty, setQty] = useState("2");
  const [category, setCategory] = useState("All");
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  const loadInit = useCallback(async () => {
    try {
      setLoading(true);
      const [c, cats] = await Promise.all([
        fetch(`${API_BASE}/catalog`).then((r) => r.json()),
        fetch(`${API_BASE}/categories`).then((r) => r.json()),
      ]);
      setCatalog(c);
      setCategories(cats.filter((x: Category) => x.status === "active"));
      if (c[0]) setSelected(c[0]);
    } catch { showToast("Unable to load catalog"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadInit(); }, [loadInit]);

  const filtered = useMemo(() =>
    catalog.filter((d) =>
      d.name.toLowerCase().includes(query.toLowerCase()) &&
      (category === "All" || d.category === category)
    ), [catalog, query, category]);

  const totalEstimate = useMemo(() => {
    if (!selected) return 0;
    const h = Math.ceil(Number(height) || 0);
    const w = Math.ceil(Number(width) || 0);
    const q = Math.max(1, Number(qty) || 1);
    return Math.round(h * w * selected.rate_value * q * 1.18);
  }, [selected, height, width, qty]);

  if (screen === "customize" && selected) {
    return <Customize design={selected} material={material} setMaterial={setMaterial} height={height} setHeight={setHeight} width={width} setWidth={setWidth} qty={qty} setQty={setQty} total={totalEstimate} onBack={() => setScreen("home")} onNext={() => setScreen("checkout")} />;
  }
  if (screen === "checkout" && selected) {
    return <Checkout design={selected} material={material} height={height} width={width} qty={qty} total={totalEstimate} mistry={profile} onBack={() => setScreen("customize")} onDone={(order) => { setActiveOrder(order); setScreen("orderDetail"); showToast("Order booked", `Receipt ${order.order_number} is ready.`); }} />;
  }
  if (screen === "orderDetail" && activeOrder) {
    return <MistryOrderDetail order={activeOrder} mistry={profile} onBack={() => setScreen("orders")} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header
          title={screen === "orders" ? "Your orders" : `Hi, ${profile.name.split(" ")[0]}`}
          subtitle={screen === "orders" ? "Track every fabrication project" : profile.address || "What are we making today?"}
          onLanguage={() => showToast("Language", "Hindi / English toggle ready for connection.")}
          avatarPath={screen !== "orders" ? profile.avatar_path : undefined}
        />
        {screen === "orders" ? (
          <MistryOrders mistry={profile} onOpen={(o) => { setActiveOrder(o); setScreen("orderDetail"); }} />
        ) : (
          <ScrollView contentContainerStyle={styles.content} testID="mistry-home-scroll">
            <LinearGradient colors={["#3A4D39", "#58735A"]} style={styles.heroCard}>
              <View style={styles.heroTag}><Text style={styles.heroTagText}>BOOK FOR YOUR CUSTOMER</Text></View>
              <Text style={styles.heroCardTitle}>Turn an idea into something solid.</Text>
              <Text style={styles.heroCardCopy}>Choose from the catalog or start with a custom design.</Text>
              <Pressable onPress={() => { if (selected) setScreen("customize"); }} style={styles.lightButton} testID="mistry-start-custom-button">
                <Text style={styles.lightButtonText}>Start a custom design</Text>
                <Icon name="arrow-forward" size={17} color={C.green} />
              </Pressable>
            </LinearGradient>
            <View style={styles.search}>
              <Icon name="search" size={19} color={C.muted} />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search designs" placeholderTextColor={C.muted} style={styles.searchInput} testID="catalog-search-input" />
              <Pressable><Icon name="options-outline" size={20} color={C.green} /></Pressable>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.h2}>Catalog</Text>
              <Text style={styles.link}>View all</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {["All", ...categories.map((c) => c.name)].map((x) => (
                <Pressable key={x} onPress={() => setCategory(x)} style={[styles.chip, category === x && styles.chipActive]} testID={`catalog-chip-${x.toLowerCase()}`}>
                  <Text style={[styles.chipText, category === x && styles.chipTextActive]}>{x === "All" ? "All designs" : x}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {loading ? (
              <View style={styles.loading} testID="catalog-loading">
                <ActivityIndicator color={C.green} />
              </View>
            ) : (
              <View style={styles.grid}>
                {filtered.map((d) => (
                  <Pressable key={d.id} onPress={() => { setSelected(d); setMaterial(d.material); setScreen("customize"); }} style={styles.designCard} testID={`catalog-design-${d.design_no}`}>
                    <View style={styles.designVisual}>
                      {d.image_path ? (
                        <Image source={{ uri: imageUrl(d.image_path) || "" }} style={styles.designImg} />
                      ) : (
                        <Icon name={d.icon} size={52} color={C.green} />
                      )}
                      <Text style={styles.designNo}>{d.design_no}</Text>
                    </View>
                    <Text style={styles.designName}>{d.name}</Text>
                    <Text style={styles.designMeta}>{d.category} · {d.material}</Text>
                    <Text style={styles.rate}>{d.rate}</Text>
                  </Pressable>
                ))}
                {filtered.length === 0 ? <Text style={styles.emptyText} testID="catalog-empty">No designs match your filters.</Text> : null}
              </View>
            )}
          </ScrollView>
        )}
        <BottomTabs role="mistry" screen={screen} setScreen={setScreen} />
        <Pressable onPress={onLogout} style={styles.switchRole} testID="mistry-switch-workspace">
          <Icon name="swap-horizontal" size={15} color={C.muted} />
          <Text style={styles.switchText}>Switch workspace</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// ---------- Customize ----------
function Customize({ design, material, setMaterial, height, setHeight, width, setWidth, qty, setQty, total, onBack, onNext }: any) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title="Configure design" subtitle={design.name} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="customize-scroll">
          <View style={styles.preview}>
            {design.image_path ? <Image source={{ uri: imageUrl(design.image_path) || "" }} style={styles.previewFullImg} /> : <Icon name={design.icon} size={88} color={C.green} />}
            <View style={styles.previewBadge}><Text style={styles.previewBadgeText}>CATALOG DESIGN</Text></View>
          </View>
          <Text style={styles.h2}>Material grade</Text>
          <View style={styles.optionRow}>
            {["Black Iron", "GI Sheet", "Steel 304"].map((x) => (
              <Pressable key={x} onPress={() => setMaterial(x)} style={[styles.option, material === x && styles.optionSelected]} testID={`customize-material-${x.replace(/\s+/g, "-").toLowerCase()}`}>
                <Text style={[styles.optionText, material === x && styles.optionTextSelected]}>{x}</Text>
                {material === x ? <Icon name="checkmark-circle" size={18} color={C.card} /> : null}
              </Pressable>
            ))}
          </View>
          <Text style={styles.h2}>Order size</Text>
          <View style={styles.measureRow}>
            <View style={styles.measure}><Text style={styles.measureLabel}>Height · feet</Text><TextInput keyboardType="numeric" value={height} onChangeText={setHeight} style={styles.measureInput} testID="customize-height-input" /></View>
            <Text style={styles.multiply}>×</Text>
            <View style={styles.measure}><Text style={styles.measureLabel}>Width · feet</Text><TextInput keyboardType="numeric" value={width} onChangeText={setWidth} style={styles.measureInput} testID="customize-width-input" /></View>
          </View>
          <Text style={styles.helper}>Billing rounds each dimension up to the next whole foot.</Text>
          <Text style={styles.h2}>Quantity</Text>
          <View style={styles.qtyRow}>
            <Pressable onPress={() => setQty(String(Math.max(1, Number(qty) - 1)))} style={styles.qtyButton} testID="customize-qty-minus"><Icon name="remove" /></Pressable>
            <Text style={styles.qtyText} testID="customize-qty-value">{qty} pieces</Text>
            <Pressable onPress={() => setQty(String(Number(qty) + 1))} style={styles.qtyButton} testID="customize-qty-plus"><Icon name="add" /></Pressable>
          </View>
        </ScrollView>
        <View style={styles.bottomBar}>
          <View><Text style={styles.smallText}>Estimated total incl. GST</Text><Text style={styles.total} testID="customize-total">₹ {total.toLocaleString("en-IN")}</Text></View>
          <Pressable onPress={onNext} style={styles.primary} testID="customize-continue-button"><Text style={styles.primaryText}>Continue</Text><Icon name="arrow-forward" size={18} color={C.card} /></Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------- Checkout ----------
function Checkout({ design, material, height, width, qty, total, mistry, onBack, onDone }: { design: CatalogItem; material: string; height: string; width: string; qty: string; total: number; mistry: Profile; onBack: () => void; onDone: (o: Order) => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"cash" | "online">("cash");
  const [submitting, setSubmitting] = useState(false);
  const token = Math.round(total * 0.3);

  const submit = async () => {
    if (!name.trim() || !phone.trim() || !address.trim()) { showToast("Missing details", "Fill name, phone, address."); return; }
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE}/orders`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          design_id: design.id, design_name: design.name, design_category: design.category, material,
          height_ft: Math.ceil(Number(height) || 1), width_ft: Math.ceil(Number(width) || 1),
          qty: Math.max(1, Number(qty) || 1),
          customer_name: name.trim(), customer_phone: phone.trim(),
          customer_address: address.trim(), customer_area: address.trim().split(",")[0] || "",
          payment_method: payment, token_amount: token, total_amount: total,
          mistry_id: mistry.id, mistry_name: mistry.name,
        }),
      });
      if (!res.ok) throw new Error();
      onDone(await res.json());
    } catch { showToast("Booking failed"); }
    finally { setSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title="Customer details" subtitle="Almost ready to book" onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="checkout-scroll" keyboardShouldPersistTaps="handled">
          <View style={styles.summary}>
            <View><Text style={styles.smallText}>ORDER SUMMARY</Text><Text style={styles.cardTitle}>{design.name} · {qty} pieces</Text><Text style={styles.cardCopy}>{height}' × {width}' · {material}</Text></View>
            <Text style={styles.summaryPrice} testID="checkout-total">₹ {total.toLocaleString("en-IN")}</Text>
          </View>
          <View style={styles.field}><Text style={styles.fieldLabel}>Customer name</Text><TextInput value={name} onChangeText={setName} placeholder="Enter customer name" placeholderTextColor={C.muted} style={styles.input} testID="checkout-name-input" /></View>
          <View style={styles.field}><Text style={styles.fieldLabel}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Enter phone number" placeholderTextColor={C.muted} style={styles.input} testID="checkout-phone-input" /></View>
          <View style={styles.field}><Text style={styles.fieldLabel}>Delivery address</Text><TextInput value={address} onChangeText={setAddress} placeholder="Enter delivery address" placeholderTextColor={C.muted} style={[styles.input, { minHeight: 82, textAlignVertical: "top", paddingTop: 12 }]} multiline testID="checkout-address-input" /></View>
          <Text style={styles.h2}>Token payment</Text>
          <Pressable style={[styles.payment, payment === "cash" && styles.paymentSelected]} onPress={() => setPayment("cash")} testID="checkout-payment-cash">
            <Icon name="cash-outline" size={22} color={payment === "cash" ? C.green : C.muted} />
            <View style={styles.flex}><Text style={styles.cardTitle}>Cash at booking</Text><Text style={styles.cardCopy}>Record advance from customer</Text></View>
            {payment === "cash" ? <Icon name="checkmark-circle" color={C.green} /> : null}
          </Pressable>
          <Pressable style={[styles.payment, payment === "online" && styles.paymentSelected]} onPress={() => setPayment("online")} testID="checkout-payment-online">
            <Icon name="card-outline" size={22} color={payment === "online" ? C.green : C.muted} />
            <View style={styles.flex}><Text style={styles.cardTitle}>Online payment</Text><Text style={styles.cardCopy}>UPI, card or wallet</Text></View>
            {payment === "online" ? <Icon name="checkmark-circle" color={C.green} /> : null}
          </Pressable>
        </ScrollView>
        <View style={styles.bottomBar}>
          <View><Text style={styles.smallText}>Token due now</Text><Text style={styles.total} testID="checkout-token">₹ {token.toLocaleString("en-IN")}</Text></View>
          <Pressable onPress={submit} disabled={submitting} style={[styles.primary, submitting && { opacity: 0.6 }]} testID="checkout-place-order-button">
            {submitting ? <ActivityIndicator color={C.card} /> : <Text style={styles.primaryText}>Place order</Text>}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------- Mistry Orders List ----------
const TIMELINE_STEPS: OrderStatus[] = ["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"];

function MistryOrders({ mistry, onOpen }: { mistry: Profile; onOpen: (o: Order) => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders?mistry_id=${encodeURIComponent(mistry.id)}`);
      setOrders(await res.json());
    } catch { showToast("Couldn't load orders"); }
    finally { setLoading(false); }
  }, [mistry.id]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <View style={styles.loading} testID="orders-loading"><ActivityIndicator color={C.green} /></View>;
  if (orders.length === 0) return <View style={styles.loading}><Icon name="receipt-outline" size={36} color={C.muted} /><Text style={styles.smallText}>No orders yet. Book from the catalog.</Text></View>;

  return (
    <ScrollView contentContainerStyle={styles.content} testID="orders-scroll">
      {orders.map((o) => (
        <Pressable key={o.id} onPress={() => onOpen(o)} style={styles.orderRow} testID={`orders-row-${o.order_number}`}>
          <View style={styles.flex}>
            <Text style={styles.orderNumber}>{o.order_number}</Text>
            <Text style={styles.cardCopy}>{o.design_name} · {o.customer_name}</Text>
          </View>
          <Text style={styles.jobStatus}>{o.status}</Text>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function MistryOrderDetail({ order, mistry, onBack }: { order: Order; mistry: Profile; onBack: () => void }) {
  const [current, setCurrent] = useState(order);
  useEffect(() => {
    const t = setInterval(async () => {
      try { const r = await fetch(`${API_BASE}/orders/${order.id}`); if (r.ok) setCurrent(await r.json()); } catch { /* silent */ }
    }, 10000);
    return () => clearInterval(t);
  }, [order.id]);
  const currentIdx = TIMELINE_STEPS.indexOf(current.status);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title={current.order_number} subtitle={`${current.design_name} · ${current.material}`} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="order-detail-scroll">
          <View style={styles.orderHero}>
            <View><Text style={styles.smallText}>STATUS</Text><Text style={styles.orderNumber} testID="orders-active-status">{current.status}</Text><Text style={styles.cardCopy}>{current.vendor_name || "Awaiting vendor"}</Text></View>
            <View style={styles.statusDot}><Icon name="time-outline" color={C.green} /></View>
          </View>
          <Text style={styles.h2}>Fabrication progress</Text>
          {TIMELINE_STEPS.map((step, i) => (
            <View key={step} style={styles.timeline}>
              <View style={[styles.timelineDot, i <= currentIdx && styles.timelineDone]}>{i <= currentIdx ? <Icon name="checkmark" size={13} color={C.card} /> : null}</View>
              <View style={styles.flex}><Text style={[styles.cardTitle, i > currentIdx && styles.muted]}>{step}</Text></View>
            </View>
          ))}
          <OrderImagesPanel orderId={current.id} currentSource="mistry" currentProfile={mistry} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ---------- Vendor ----------
function VendorApp({ profile, onLogout }: { profile: Profile; onLogout: () => void }) {
  const [screen, setScreen] = useState<VendorScreen>("jobs");
  const [jobs, setJobs] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/jobs?vendor_id=${encodeURIComponent(profile.id)}`);
      setJobs(await res.json());
    } catch { showToast("Couldn't load jobs"); }
    finally { setLoading(false); }
  }, [profile.id]);
  useEffect(() => { load(); }, [load]);

  if (screen === "job" && activeJobId) {
    return <JobDetail jobId={activeJobId} vendor={profile} onBack={() => { setScreen("jobs"); load(); }} onStatusUpdated={load} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title={`Hi, ${profile.name.split(" ")[0]}`} subtitle={profile.address || `${jobs.length} job${jobs.length === 1 ? "" : "s"} in your queue`} avatarPath={profile.avatar_path} onLanguage={() => showToast("Language", "Hindi / English toggle ready for connection.")} />
        <ScrollView contentContainerStyle={styles.content} testID="vendor-jobs-scroll">
          <View style={styles.availability}>
            <View style={styles.liveDot} />
            <View style={styles.flex}><Text style={styles.cardTitle}>Available for new jobs</Text><Text style={styles.cardCopy}>Admin can assign work to you</Text></View>
            <View style={styles.toggleOn}><View style={styles.toggleKnob} /></View>
          </View>
          <View style={styles.rowBetween}><Text style={styles.h2}>Assigned jobs</Text><Text style={styles.link}>All jobs</Text></View>
          {loading ? <View style={styles.loading} testID="vendor-jobs-loading"><ActivityIndicator color={C.green} /></View>
            : jobs.length === 0 ? <View style={styles.loading}><Icon name="hammer-outline" size={36} color={C.muted} /><Text style={styles.smallText}>No jobs in your queue yet.</Text></View>
            : jobs.map((job) => (
                <Pressable key={job.id} onPress={() => { setActiveJobId(job.id); setScreen("job"); }} style={styles.jobCard} testID={`vendor-job-${job.order_number}`}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.orderNumber}>{job.order_number}</Text>
                    <Text style={styles.jobStatus} testID={`vendor-job-status-${job.order_number}`}>{job.status}</Text>
                  </View>
                  <Text style={styles.jobName}>{job.design_name}</Text>
                  <View style={styles.specRow}>
                    <Text style={styles.spec}>{job.qty} pieces</Text>
                    <Text style={styles.spec}>{job.height_ft}' × {job.width_ft}'</Text>
                    <Text style={styles.spec}>{job.material}</Text>
                  </View>
                  <View style={styles.address}>
                    <Icon name="location-outline" size={16} color={C.muted} />
                    <Text style={[styles.cardCopy, styles.flex]}>{job.customer_area || job.customer_address}</Text>
                    <Icon name="chevron-forward" size={18} color={C.muted} />
                  </View>
                </Pressable>
              ))
          }
        </ScrollView>
        <BottomTabs role="vendor" screen={screen} setScreen={setScreen} />
        <Pressable onPress={onLogout} style={styles.switchRole} testID="vendor-switch-workspace">
          <Icon name="swap-horizontal" size={15} color={C.muted} />
          <Text style={styles.switchText}>Switch workspace</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function JobDetail({ jobId, vendor, onBack, onStatusUpdated }: { jobId: string; vendor: Profile; onBack: () => void; onStatusUpdated: () => void }) {
  const [job, setJob] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/jobs/${jobId}`);
      if (!res.ok) throw new Error();
      setJob(await res.json());
    } catch { showToast("Couldn't load job"); }
    finally { setLoading(false); }
  }, [jobId]);
  useEffect(() => { load(); }, [load]);

  const advance = async () => {
    if (!job) return;
    const nextStatus: OrderStatus =
      job.status === "Assigned" ? "In Progress" :
      job.status === "In Progress" ? "Job Done" :
      job.status === "Job Done" ? "Out for Delivery" : "In Progress";
    try {
      setSaving(true);
      const res = await fetch(`${API_BASE}/jobs/${jobId}/status`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setJob(updated);
      showToast("Job updated", `Status is now ${updated.status}`);
      onStatusUpdated();
    } catch { showToast("Update failed"); }
    finally { setSaving(false); }
  };

  if (loading || !job) return (
    <SafeAreaView style={styles.safe}>
      <Header title="Job specification" onBack={onBack} />
      <View style={styles.loading} testID="job-detail-loading"><ActivityIndicator color={C.green} /></View>
    </SafeAreaView>
  );

  const label = job.status === "Assigned" ? "Accept & start" : job.status === "In Progress" ? "Mark job done" : job.status === "Job Done" ? "Send out for delivery" : "Update status";

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title={job.order_number} subtitle="Price-free work order" onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="job-detail-scroll">
          <View style={styles.jobHeader}>
            <Text style={styles.smallText}>ORDER NUMBER</Text>
            <Text style={styles.orderNumber} testID="job-detail-order-number">{job.order_number}</Text>
            <Text style={styles.jobName}>{job.design_name}</Text>
            <View style={styles.jobStatusLarge}>
              <View style={styles.liveDot} />
              <Text style={styles.jobStatus} testID="job-detail-status">{job.status}</Text>
            </View>
          </View>
          <Text style={styles.h2}>Fabrication details</Text>
          <View style={styles.specGrid}>
            <View style={styles.specCell}><Text style={styles.smallText}>QUANTITY</Text><Text style={styles.specValue}>{job.qty} pieces</Text></View>
            <View style={styles.specCell}><Text style={styles.smallText}>ORDER SIZE</Text><Text style={styles.specValue}>{job.height_ft}' × {job.width_ft}'</Text></View>
            <View style={styles.specCell}><Text style={styles.smallText}>MATERIAL</Text><Text style={styles.specValue}>{job.material}</Text></View>
            <View style={styles.specCell}><Text style={styles.smallText}>CUSTOMER AREA</Text><Text style={styles.specValue}>{job.customer_area || "—"}</Text></View>
            <View style={styles.specCell}><Text style={styles.smallText}>CUSTOMER</Text><Text style={styles.specValue}>{job.customer_name}</Text></View>
            <View style={styles.specCell}><Text style={styles.smallText}>MISTRY</Text><Text style={styles.specValue}>{job.mistry_name || "—"}</Text></View>
          </View>
          <OrderImagesPanel orderId={job.id} currentSource="vendor" currentProfile={vendor} />
        </ScrollView>
        <View style={styles.bottomBar}>
          <Pressable onPress={advance} disabled={saving || job.status === "Out for Delivery"} style={[styles.primary, (saving || job.status === "Out for Delivery") && { opacity: 0.5 }]} testID="job-detail-advance-button">
            {saving ? <ActivityIndicator color={C.card} /> : (<><Text style={styles.primaryText}>{label}</Text><Icon name="arrow-forward" size={18} color={C.card} /></>)}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------- Root ----------
export default function Index() {
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const reset = () => { setProfile(null); setRole(null); };

  return (
    <View style={styles.root} testID="app-root">
      {!role ? (
        <RoleSelection onSelectRole={setRole} />
      ) : !profile ? (
        <ProfileSelection role={role} onBack={reset} onSelect={setProfile} />
      ) : role === "mistry" ? (
        <MistryApp profile={profile} onLogout={reset} />
      ) : (
        <VendorApp profile={profile} onLogout={reset} />
      )}
      <Toast />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  rolePage: { flexGrow: 1, padding: 24, paddingTop: 70, justifyContent: "center" },
  brandMark: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.green, alignItems: "center", justifyContent: "center", marginBottom: 26 },
  eyebrow: { color: C.green, fontSize: 12, fontWeight: "800", letterSpacing: 1.5, marginBottom: 10 },
  heroTitle: { color: C.ink, fontSize: 34, fontWeight: "800", letterSpacing: -1.2 },
  heroCopy: { color: C.muted, fontSize: 16, lineHeight: 24, marginTop: 12, marginBottom: 40, maxWidth: 340 },
  sectionLabel: { color: C.muted, fontSize: 13, fontWeight: "700", marginBottom: 12 },
  roleCard: { minHeight: 92, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 14 },
  roleIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.green2, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, color: C.ink, fontWeight: "700" },
  cardCopy: { fontSize: 13, color: C.muted, lineHeight: 19, marginTop: 4 },
  smallText: { fontSize: 12, color: C.muted, letterSpacing: 0.2 },
  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  h1: { color: C.ink, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  h2: { color: C.ink, fontSize: 20, fontWeight: "800", marginTop: 24, marginBottom: 14 },
  subtitle: { color: C.muted, fontSize: 13, marginTop: 3 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  avatarSmall: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.green2, alignItems: "center", justifyContent: "center", overflow: "hidden" as any },
  avatarImg: { width: "100%", height: "100%" },
  language: { paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: C.green2, flexDirection: "row", alignItems: "center", gap: 3 },
  languageText: { color: C.green, fontWeight: "800", fontSize: 12 },
  content: { padding: 20, paddingBottom: 150 },
  profileCard: { minHeight: 76, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 14 },
  profileAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.green2, alignItems: "center", justifyContent: "center", overflow: "hidden" as any },
  heroCard: { borderRadius: 24, padding: 22, minHeight: 230, justifyContent: "flex-end", overflow: "hidden" },
  heroTag: { position: "absolute", top: 20, left: 22, borderWidth: 1, borderColor: "rgba(255,255,255,.35)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  heroTagText: { color: "#EAF1EB", fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  heroCardTitle: { color: C.card, fontSize: 25, lineHeight: 30, fontWeight: "800", maxWidth: 280 },
  heroCardCopy: { color: "#D8E2DC", fontSize: 14, marginTop: 8, marginBottom: 16 },
  lightButton: { backgroundColor: C.card, paddingHorizontal: 15, minHeight: 44, borderRadius: 13, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8 },
  lightButtonText: { color: C.green, fontWeight: "800", fontSize: 13 },
  search: { height: 52, borderWidth: 1, borderColor: C.line, borderRadius: 16, backgroundColor: C.card, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, marginTop: 18, gap: 8 },
  searchInput: { flex: 1, color: C.ink, fontSize: 15 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { color: C.green, fontSize: 13, fontWeight: "700" },
  chips: { gap: 8, paddingBottom: 4 },
  chip: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, flexShrink: 0 },
  chipText: { color: C.muted, fontSize: 13 },
  chipActive: { backgroundColor: C.green, borderColor: C.green },
  chipTextActive: { color: C.card, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  designCard: { width: "48%", backgroundColor: C.card, borderRadius: 18, padding: 10, borderWidth: 1, borderColor: C.line },
  designVisual: { height: 130, borderRadius: 13, backgroundColor: C.soft, alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" as any },
  designImg: { position: "absolute" as any, top: 0, left: 0, right: 0, bottom: 0, width: "100%" as any, height: "100%" as any },
  designNo: { position: "absolute", top: 9, right: 9, color: C.muted, fontSize: 11, fontWeight: "700", backgroundColor: "rgba(255,255,255,0.85)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  designName: { color: C.ink, fontWeight: "800", fontSize: 15, marginTop: 12 },
  designMeta: { color: C.muted, fontSize: 11, marginTop: 4 },
  rate: { color: C.green, fontWeight: "800", fontSize: 12, marginTop: 9, marginBottom: 4 },
  emptyText: { color: C.muted, fontSize: 13, marginTop: 20, width: "100%", textAlign: "center" },
  loading: { padding: 40, alignItems: "center", gap: 12 },
  tabs: { position: "absolute", bottom: 24, left: 20, right: 20, height: 68, backgroundColor: "rgba(255,255,255,.96)", borderRadius: 22, borderWidth: 1, borderColor: C.line, flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  tab: { alignItems: "center", justifyContent: "center", minWidth: 80, minHeight: 54, gap: 4 },
  tabText: { color: C.muted, fontSize: 11, fontWeight: "600" },
  tabActive: { color: C.green, fontWeight: "800" },
  switchRole: { position: "absolute", bottom: 2, alignSelf: "center", flexDirection: "row", gap: 5, alignItems: "center", minHeight: 22 },
  switchText: { color: C.muted, fontSize: 11 },
  preview: { height: 220, backgroundColor: C.soft, borderRadius: 24, alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" as any },
  previewFullImg: { position: "absolute" as any, top: 0, left: 0, right: 0, bottom: 0, width: "100%" as any, height: "100%" as any },
  previewBadge: { position: "absolute", left: 16, top: 16, backgroundColor: C.card, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 6 },
  previewBadgeText: { color: C.green, fontSize: 10, fontWeight: "800" },
  optionRow: { gap: 9 },
  option: { minHeight: 52, borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: C.card, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  optionSelected: { backgroundColor: C.green, borderColor: C.green },
  optionText: { color: C.ink, fontSize: 14, fontWeight: "600" },
  optionTextSelected: { color: C.card },
  measureRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  measure: { flex: 1, height: 72, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 11 },
  measureLabel: { color: C.muted, fontSize: 11 },
  measureInput: { color: C.ink, fontSize: 19, fontWeight: "700", padding: 0, marginTop: 4 },
  multiply: { color: C.muted, fontSize: 18 },
  helper: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  qtyButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  qtyText: { color: C.ink, fontWeight: "800", fontSize: 16 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 18, paddingBottom: 22, backgroundColor: "rgba(249,248,246,.97)", borderTopWidth: 1, borderColor: C.line, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  total: { fontSize: 20, color: C.ink, fontWeight: "800", marginTop: 3 },
  primary: { minHeight: 50, paddingHorizontal: 18, borderRadius: 15, backgroundColor: C.green, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryText: { color: C.card, fontSize: 14, fontWeight: "800" },
  summary: { backgroundColor: C.green2, borderRadius: 18, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryPrice: { color: C.green, fontWeight: "800", fontSize: 16 },
  field: { marginTop: 18 },
  fieldLabel: { color: C.ink, fontSize: 13, fontWeight: "700", marginBottom: 7 },
  input: { backgroundColor: C.card, minHeight: 50, borderWidth: 1, borderColor: C.line, borderRadius: 13, paddingHorizontal: 14, color: C.ink, fontSize: 15 },
  payment: { minHeight: 72, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 15, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  paymentSelected: { borderColor: C.green, backgroundColor: "#F2F7F2" },
  orderHero: { backgroundColor: C.green2, borderRadius: 20, padding: 18, flexDirection: "row", justifyContent: "space-between" },
  orderNumber: { color: C.green, fontWeight: "800", fontSize: 15, marginTop: 4 },
  statusDot: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  timeline: { flexDirection: "row", alignItems: "flex-start", gap: 14, minHeight: 62 },
  timelineDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  timelineDone: { backgroundColor: C.green, borderColor: C.green },
  muted: { color: C.muted },
  orderRow: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  availability: { backgroundColor: C.green2, borderRadius: 18, padding: 15, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#388E3C" },
  toggleOn: { width: 45, height: 27, borderRadius: 14, backgroundColor: C.green, padding: 3, justifyContent: "center", alignItems: "flex-end" },
  toggleKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: C.card },
  jobCard: { backgroundColor: C.card, borderRadius: 19, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 12 },
  jobStatus: { color: C.green, fontSize: 11, fontWeight: "800", backgroundColor: C.green2, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5, overflow: "hidden" },
  jobName: { color: C.ink, fontSize: 19, fontWeight: "800", marginTop: 13 },
  specRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 12 },
  spec: { color: C.muted, backgroundColor: C.soft, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, fontSize: 12 },
  address: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 15 },
  jobHeader: { backgroundColor: C.green2, borderRadius: 20, padding: 18 },
  jobStatusLarge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, marginTop: 14, backgroundColor: C.card, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7 },
  specGrid: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, flexDirection: "row", flexWrap: "wrap", rowGap: 18, columnGap: 22 },
  specCell: { width: "45%" },
  specValue: { color: C.ink, fontWeight: "700", fontSize: 14, marginTop: 5 },
  toast: { position: "absolute", left: 20, right: 20, top: 60, backgroundColor: C.green, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, zIndex: 999, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
  toastTitle: { color: C.card, fontSize: 14, fontWeight: "800" },
  toastSubtitle: { color: "#D8E2DC", fontSize: 12, marginTop: 2 },
  // ---- Order images ----
  uploadInline: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 10, borderWidth: 1, borderColor: C.green, backgroundColor: "rgba(58,77,57,0.06)" },
  uploadInlineText: { color: C.green, fontWeight: "800", fontSize: 12 },
  emptyImages: { padding: 20, alignItems: "center", gap: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, borderStyle: "dashed" as any },
  imgGroupLabel: { fontSize: 11, fontWeight: "800", color: C.muted, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 8 },
  imgStrip: { gap: 10, paddingRight: 6 },
  imgThumb: { width: 110, height: 110, borderRadius: 14, backgroundColor: C.soft, borderWidth: 2, overflow: "hidden" as any, position: "relative" },
  imgThumbImg: { width: "100%", height: "100%" },
  imgSourceBadge: { position: "absolute", bottom: 6, left: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  imgSourceBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.4 },
  previewBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", alignItems: "center", justifyContent: "center", padding: 20 },
  previewImg: { width: "100%", height: "70%" },
  previewMeta: { position: "absolute", top: 60, alignSelf: "center", backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  previewMetaTitle: { color: C.ink, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
});
