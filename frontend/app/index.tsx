/* eslint-disable react/no-unescaped-entities */
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Role = "mistry" | "vendor";
type MistryScreen = "home" | "customize" | "checkout" | "orders";
type VendorScreen = "jobs" | "job";
type OrderStatus = "Booked" | "Assigned" | "In Progress" | "Job Done" | "Out for Delivery";

const API_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

const C = {
  bg: "#F9F8F6",
  card: "#FFFFFF",
  ink: "#1C1C1E",
  muted: "#6F6D68",
  line: "#E5E2DA",
  soft: "#EFECE6",
  green: "#3A4D39",
  green2: "#D8E2DC",
  orange: "#F57C00",
  borderStrong: "#C2BDB2",
};

type CatalogItem = {
  id: string;
  design_no: string;
  name: string;
  category: string;
  material: string;
  rate: string;
  rate_value: number;
  icon: keyof typeof Ionicons.glyphMap;
};

type Order = {
  id: string;
  order_number: string;
  design_id: string;
  design_name: string;
  design_category: string;
  material: string;
  height_ft: number;
  width_ft: number;
  qty: number;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_area: string;
  payment_method: string;
  token_amount: number;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
};

// ---------------- Toast ----------------
const toastListeners: ((t: { title: string; subtitle?: string }) => void)[] = [];
const showToast = (title: string, subtitle?: string) => {
  toastListeners.forEach((l) => l({ title, subtitle }));
};

function Toast() {
  const [msg, setMsg] = useState<{ title: string; subtitle?: string } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const listener = (t: { title: string; subtitle?: string }) => {
      setMsg(t);
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 240, useNativeDriver: true }).start(() => setMsg(null));
      }, 2600);
    };
    toastListeners.push(listener);
    return () => {
      const i = toastListeners.indexOf(listener);
      if (i >= 0) toastListeners.splice(i, 1);
    };
  }, [opacity]);

  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { opacity }]} testID="global-toast">
      <Icon name="checkmark-circle" size={20} color={C.card} />
      <View style={styles.flex}>
        <Text style={styles.toastTitle} testID="global-toast-title">{msg.title}</Text>
        {msg.subtitle ? <Text style={styles.toastSubtitle} testID="global-toast-subtitle">{msg.subtitle}</Text> : null}
      </View>
    </Animated.View>
  );
}

// ---------------- Helpers ----------------
function Icon({ name, size = 22, color = C.ink }: { name: keyof typeof Ionicons.glyphMap; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

function Header({ title, subtitle, onBack, onLanguage }: { title: string; subtitle?: string; onBack?: () => void; onLanguage?: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <Pressable onPress={onBack} style={styles.iconButton} testID="header-back-button">
            <Icon name="arrow-back" />
          </Pressable>
        ) : null}
        <View>
          <Text style={styles.h1} testID="header-title">{title}</Text>
          {subtitle ? <Text style={styles.subtitle} testID="header-subtitle">{subtitle}</Text> : null}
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
  const tabs =
    role === "mistry"
      ? [
          { key: "home", label: "Catalog", icon: "grid-outline" },
          { key: "orders", label: "Orders", icon: "receipt-outline" },
        ]
      : [
          { key: "jobs", label: "Job queue", icon: "hammer-outline" },
          { key: "job", label: "Today", icon: "calendar-outline" },
        ];
  return (
    <View style={styles.tabs}>
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => setScreen(tab.key)}
          style={styles.tab}
          testID={`${role}-tab-${tab.key}`}
        >
          <Icon name={tab.icon as keyof typeof Ionicons.glyphMap} size={22} color={screen === tab.key ? C.green : C.muted} />
          <Text style={[styles.tabText, screen === tab.key && styles.tabActive]}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------------- Role Selection ----------------
function RoleSelection({ onSelect }: { onSelect: (role: Role) => void }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.rolePage}>
        <View style={styles.brandMark}>
          <Icon name="construct" size={26} color={C.card} />
        </View>
        <Text style={styles.eyebrow}>FORGEOS FABRICATION</Text>
        <Text style={styles.heroTitle} testID="role-hero-title">Build with precision.</Text>
        <Text style={styles.heroCopy}>Choose your workspace to get started. One calm place for every order and every job.</Text>
        <Text style={styles.sectionLabel}>I am signing in as</Text>
        <Pressable onPress={() => onSelect("mistry")} style={styles.roleCard} testID="role-select-mistry">
          <View style={styles.roleIcon}><Icon name="storefront-outline" size={26} color={C.green} /></View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Mistry</Text>
            <Text style={styles.cardCopy}>Browse designs and book for customers</Text>
          </View>
          <Icon name="arrow-forward" color={C.green} />
        </Pressable>
        <Pressable onPress={() => onSelect("vendor")} style={styles.roleCard} testID="role-select-vendor">
          <View style={styles.roleIcon}><Icon name="hammer-outline" size={26} color={C.green} /></View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Vendor workshop</Text>
            <Text style={styles.cardCopy}>View assigned work and update progress</Text>
          </View>
          <Icon name="arrow-forward" color={C.green} />
        </Pressable>
        <View style={styles.privacyRow}>
          <Icon name="shield-checkmark-outline" size={17} color={C.muted} />
          <Text style={styles.smallText}>Your workspace is protected and private</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------- Mistry App ----------------
function MistryApp({ onReset }: { onReset: () => void }) {
  const [screen, setScreen] = useState<MistryScreen>("home");
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CatalogItem | null>(null);
  const [query, setQuery] = useState("");
  const [material, setMaterial] = useState("Steel 304");
  const [height, setHeight] = useState("6");
  const [width, setWidth] = useState("8");
  const [qty, setQty] = useState("2");
  const [category, setCategory] = useState("All");
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/catalog`);
      const data: CatalogItem[] = await res.json();
      setCatalog(data);
      if (data[0]) setSelected(data[0]);
    } catch {
      showToast("Unable to load catalog", "Check your connection and retry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const filtered = useMemo(
    () =>
      catalog.filter(
        (d) =>
          d.name.toLowerCase().includes(query.toLowerCase()) &&
          (category === "All" || d.category === category),
      ),
    [catalog, query, category],
  );

  const totalEstimate = useMemo(() => {
    if (!selected) return 0;
    const h = Math.ceil(Number(height) || 0);
    const w = Math.ceil(Number(width) || 0);
    const q = Math.max(1, Number(qty) || 1);
    const base = h * w * selected.rate_value * q;
    return Math.round(base * 1.18); // + 18% GST
  }, [selected, height, width, qty]);

  if (screen === "customize" && selected) {
    return (
      <Customize
        design={selected}
        material={material}
        setMaterial={setMaterial}
        height={height}
        setHeight={setHeight}
        width={width}
        setWidth={setWidth}
        qty={qty}
        setQty={setQty}
        total={totalEstimate}
        onBack={() => setScreen("home")}
        onNext={() => setScreen("checkout")}
      />
    );
  }

  if (screen === "checkout" && selected) {
    return (
      <Checkout
        design={selected}
        material={material}
        height={height}
        width={width}
        qty={qty}
        total={totalEstimate}
        onBack={() => setScreen("customize")}
        onDone={(order) => {
          setLastOrder(order);
          setScreen("orders");
          showToast("Order booked", `Receipt ${order.order_number} is ready.`);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header
          title={screen === "orders" ? "Your orders" : "Good morning, Arjun"}
          subtitle={screen === "orders" ? "Track every fabrication project" : "What are we making today?"}
          onLanguage={() => showToast("Language", "Hindi / English toggle ready for connection.")}
        />
        {screen === "orders" ? (
          <Orders lastOrder={lastOrder} />
        ) : (
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} testID="mistry-home-scroll">
            <LinearGradient colors={["#3A4D39", "#58735A"]} style={styles.heroCard}>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>BOOK FOR YOUR CUSTOMER</Text>
              </View>
              <Text style={styles.heroCardTitle}>Turn an idea into something solid.</Text>
              <Text style={styles.heroCardCopy}>Choose from the catalog or start with a custom design.</Text>
              <Pressable
                onPress={() => {
                  if (selected) setScreen("customize");
                }}
                style={styles.lightButton}
                testID="mistry-start-custom-button"
              >
                <Text style={styles.lightButtonText}>Start a custom design</Text>
                <Icon name="arrow-forward" size={17} color={C.green} />
              </Pressable>
            </LinearGradient>

            <View style={styles.search}>
              <Icon name="search" size={19} color={C.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search designs"
                placeholderTextColor={C.muted}
                style={styles.searchInput}
                testID="catalog-search-input"
              />
              <Pressable><Icon name="options-outline" size={20} color={C.green} /></Pressable>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.h2}>Catalog</Text>
              <Text style={styles.link}>View all</Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {["All", "Gates", "Railings", "Partitions", "Balcony"].map((x) => (
                <Pressable
                  key={x}
                  onPress={() => setCategory(x)}
                  style={[styles.chip, category === x && styles.chipActive]}
                  testID={`catalog-chip-${x.toLowerCase()}`}
                >
                  <Text style={[styles.chipText, category === x && styles.chipTextActive]}>{x === "All" ? "All designs" : x}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {loading ? (
              <View style={styles.loading} testID="catalog-loading">
                <ActivityIndicator color={C.green} />
                <Text style={styles.smallText}>Loading catalog…</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {filtered.map((design) => (
                  <Pressable
                    key={design.id}
                    onPress={() => {
                      setSelected(design);
                      setMaterial(design.material);
                      setScreen("customize");
                    }}
                    style={styles.designCard}
                    testID={`catalog-design-${design.design_no}`}
                  >
                    <View style={styles.designVisual}>
                      <Icon name={design.icon} size={52} color={C.green} />
                      <Text style={styles.designNo}>{design.design_no}</Text>
                    </View>
                    <Text style={styles.designName}>{design.name}</Text>
                    <Text style={styles.designMeta}>{design.category} · {design.material}</Text>
                    <Text style={styles.rate}>{design.rate}</Text>
                  </Pressable>
                ))}
                {filtered.length === 0 ? (
                  <Text style={styles.emptyText} testID="catalog-empty">No designs match your filters.</Text>
                ) : null}
              </View>
            )}
          </ScrollView>
        )}
        <BottomTabs role="mistry" screen={screen} setScreen={setScreen} />
        <Pressable onPress={onReset} style={styles.switchRole} testID="mistry-switch-workspace">
          <Icon name="swap-horizontal" size={15} color={C.muted} />
          <Text style={styles.switchText}>Switch workspace</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// ---------------- Customize ----------------
function Customize({
  design, material, setMaterial, height, setHeight, width, setWidth, qty, setQty, total, onBack, onNext,
}: {
  design: CatalogItem;
  material: string;
  setMaterial: (m: string) => void;
  height: string;
  setHeight: (v: string) => void;
  width: string;
  setWidth: (v: string) => void;
  qty: string;
  setQty: (v: string) => void;
  total: number;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title="Configure design" subtitle={design.name} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="customize-scroll">
          <View style={styles.preview}>
            <Icon name={design.icon} size={88} color={C.green} />
            <View style={styles.previewBadge}><Text style={styles.previewBadgeText}>CATALOG DESIGN</Text></View>
          </View>
          <Text style={styles.h2}>Material grade</Text>
          <View style={styles.optionRow}>
            {["Black Iron", "GI Sheet", "Steel 304"].map((x) => (
              <Pressable
                key={x}
                onPress={() => setMaterial(x)}
                style={[styles.option, material === x && styles.optionSelected]}
                testID={`customize-material-${x.replace(/\s+/g, "-").toLowerCase()}`}
              >
                <Text style={[styles.optionText, material === x && styles.optionTextSelected]}>{x}</Text>
                {material === x ? <Icon name="checkmark-circle" size={18} color={C.card} /> : null}
              </Pressable>
            ))}
          </View>
          <Text style={styles.h2}>Order size</Text>
          <View style={styles.measureRow}>
            <View style={styles.measure}>
              <Text style={styles.measureLabel}>Height · feet</Text>
              <TextInput keyboardType="numeric" value={height} onChangeText={setHeight} style={styles.measureInput} testID="customize-height-input" />
            </View>
            <Text style={styles.multiply}>×</Text>
            <View style={styles.measure}>
              <Text style={styles.measureLabel}>Width · feet</Text>
              <TextInput keyboardType="numeric" value={width} onChangeText={setWidth} style={styles.measureInput} testID="customize-width-input" />
            </View>
          </View>
          <Text style={styles.helper}>Actual size is fabricated exactly. Billing rounds each dimension up to the next whole foot.</Text>
          <Text style={styles.h2}>Quantity</Text>
          <View style={styles.qtyRow}>
            <Pressable onPress={() => setQty(String(Math.max(1, Number(qty) - 1)))} style={styles.qtyButton} testID="customize-qty-minus">
              <Icon name="remove" />
            </Pressable>
            <Text style={styles.qtyText} testID="customize-qty-value">{qty} pieces</Text>
            <Pressable onPress={() => setQty(String(Number(qty) + 1))} style={styles.qtyButton} testID="customize-qty-plus">
              <Icon name="add" />
            </Pressable>
          </View>
        </ScrollView>
        <View style={styles.bottomBar}>
          <View>
            <Text style={styles.smallText}>Estimated total incl. GST</Text>
            <Text style={styles.total} testID="customize-total">₹ {total.toLocaleString("en-IN")}</Text>
          </View>
          <Pressable onPress={onNext} style={styles.primary} testID="customize-continue-button">
            <Text style={styles.primaryText}>Continue</Text>
            <Icon name="arrow-forward" size={18} color={C.card} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------------- Checkout ----------------
function Checkout({
  design, material, height, width, qty, total, onBack, onDone,
}: {
  design: CatalogItem;
  material: string;
  height: string;
  width: string;
  qty: string;
  total: number;
  onBack: () => void;
  onDone: (order: Order) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"cash" | "online">("cash");
  const [submitting, setSubmitting] = useState(false);
  const token = Math.round(total * 0.3);

  const submit = async () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      showToast("Missing details", "Please fill customer name, phone and address.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          design_id: design.id,
          design_name: design.name,
          design_category: design.category,
          material,
          height_ft: Math.ceil(Number(height) || 1),
          width_ft: Math.ceil(Number(width) || 1),
          qty: Math.max(1, Number(qty) || 1),
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          customer_address: address.trim(),
          customer_area: address.trim().split(",")[0] || "",
          payment_method: payment,
          token_amount: token,
          total_amount: total,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const order: Order = await res.json();
      onDone(order);
    } catch {
      showToast("Booking failed", "Please retry in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title="Customer details" subtitle="Almost ready to book" onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} testID="checkout-scroll" keyboardShouldPersistTaps="handled">
          <View style={styles.summary}>
            <View>
              <Text style={styles.smallText}>ORDER SUMMARY</Text>
              <Text style={styles.cardTitle}>{design.name} · {qty} pieces</Text>
              <Text style={styles.cardCopy}>{height}' × {width}' actual · {material}</Text>
            </View>
            <Text style={styles.summaryPrice} testID="checkout-total">₹ {total.toLocaleString("en-IN")}</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Customer name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Enter customer name" placeholderTextColor={C.muted} style={styles.input} testID="checkout-name-input" />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Phone number</Text>
            <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Enter phone number" placeholderTextColor={C.muted} style={styles.input} testID="checkout-phone-input" />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Delivery address</Text>
            <TextInput value={address} onChangeText={setAddress} placeholder="Enter delivery address" placeholderTextColor={C.muted} style={[styles.input, { minHeight: 82, textAlignVertical: "top", paddingTop: 12 }]} multiline testID="checkout-address-input" />
          </View>

          <Text style={styles.h2}>Token payment</Text>
          <Pressable style={[styles.payment, payment === "cash" && styles.paymentSelected]} onPress={() => setPayment("cash")} testID="checkout-payment-cash">
            <Icon name="cash-outline" size={22} color={payment === "cash" ? C.green : C.muted} />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Cash at booking</Text>
              <Text style={styles.cardCopy}>Record the advance collected from customer</Text>
            </View>
            {payment === "cash" ? <Icon name="checkmark-circle" color={C.green} /> : null}
          </Pressable>
          <Pressable style={[styles.payment, payment === "online" && styles.paymentSelected]} onPress={() => setPayment("online")} testID="checkout-payment-online">
            <Icon name="card-outline" size={22} color={payment === "online" ? C.green : C.muted} />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Online payment</Text>
              <Text style={styles.cardCopy}>UPI, card or wallet</Text>
            </View>
            {payment === "online" ? <Icon name="checkmark-circle" color={C.green} /> : null}
          </Pressable>
        </ScrollView>
        <View style={styles.bottomBar}>
          <View>
            <Text style={styles.smallText}>Token due now</Text>
            <Text style={styles.total} testID="checkout-token">₹ {token.toLocaleString("en-IN")}</Text>
          </View>
          <Pressable onPress={submit} disabled={submitting} style={[styles.primary, submitting && { opacity: 0.6 }]} testID="checkout-place-order-button">
            {submitting ? <ActivityIndicator color={C.card} /> : <Text style={styles.primaryText}>Place order</Text>}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------------- Mistry Orders ----------------
const TIMELINE_STEPS: OrderStatus[] = ["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"];

function Orders({ lastOrder }: { lastOrder: Order | null }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders`);
      const data: Order[] = await res.json();
      setOrders(data);
    } catch {
      showToast("Couldn't load orders", "Please retry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, lastOrder]);

  const active = lastOrder || orders[0];

  if (loading && !active) {
    return (
      <View style={styles.loading} testID="orders-loading">
        <ActivityIndicator color={C.green} />
      </View>
    );
  }

  if (!active) {
    return (
      <View style={styles.loading}>
        <Icon name="receipt-outline" size={36} color={C.muted} />
        <Text style={styles.smallText}>No orders yet. Book from the catalog.</Text>
      </View>
    );
  }

  const currentIdx = TIMELINE_STEPS.indexOf(active.status);

  return (
    <ScrollView contentContainerStyle={styles.content} testID="orders-scroll">
      <View style={styles.orderHero}>
        <View>
          <Text style={styles.smallText}>ACTIVE ORDER</Text>
          <Text style={styles.orderNumber} testID="orders-active-number">{active.order_number}</Text>
          <Text style={styles.cardCopy}>{active.design_name} · {active.material}</Text>
        </View>
        <View style={styles.statusDot}><Icon name="time-outline" color={C.green} /></View>
      </View>
      <View style={styles.statusPill} testID="orders-active-status">
        <View style={styles.liveDot} />
        <Text style={styles.jobStatus}>{active.status}</Text>
      </View>
      <Text style={styles.h2}>Fabrication progress</Text>
      {TIMELINE_STEPS.map((step, index) => (
        <View key={step} style={styles.timeline}>
          <View style={[styles.timelineDot, index <= currentIdx && styles.timelineDone]}>
            {index <= currentIdx ? <Icon name="checkmark" size={13} color={C.card} /> : null}
          </View>
          <View style={styles.flex}>
            <Text style={[styles.cardTitle, index > currentIdx && styles.muted]}>{step}</Text>
            {index === currentIdx ? <Text style={styles.cardCopy}>Current stage</Text> : null}
          </View>
        </View>
      ))}
      <View style={styles.receipt}>
        <Icon name="document-text-outline" color={C.green} />
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>Digital receipt</Text>
          <Text style={styles.cardCopy}>Token ₹ {active.token_amount.toLocaleString("en-IN")} paid · Balance ₹ {(active.total_amount - active.token_amount).toLocaleString("en-IN")}</Text>
        </View>
        <Icon name="download-outline" color={C.green} />
      </View>

      {orders.length > 1 ? (
        <>
          <Text style={styles.h2}>Recent orders</Text>
          {orders.slice(1, 6).map((o) => (
            <View key={o.id} style={styles.pastOrder} testID={`orders-past-${o.order_number}`}>
              <View style={styles.flex}>
                <Text style={styles.orderNumber}>{o.order_number}</Text>
                <Text style={styles.cardCopy}>{o.design_name} · {o.customer_name}</Text>
              </View>
              <Text style={styles.jobStatus}>{o.status}</Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

// ---------------- Vendor App ----------------
function VendorApp({ onReset }: { onReset: () => void }) {
  const [screen, setScreen] = useState<VendorScreen>("jobs");
  const [jobs, setJobs] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/jobs`);
      const data: Order[] = await res.json();
      setJobs(data);
    } catch {
      showToast("Couldn't load jobs", "Please retry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (screen === "job" && activeJobId) {
    return (
      <JobDetail
        jobId={activeJobId}
        onBack={() => { setScreen("jobs"); load(); }}
        onStatusUpdated={() => { load(); }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header
          title="Workshop floor"
          subtitle={`${jobs.length} job${jobs.length === 1 ? "" : "s"} in your queue`}
          onLanguage={() => showToast("Language", "Hindi / English toggle ready for connection.")}
        />
        <ScrollView contentContainerStyle={styles.content} testID="vendor-jobs-scroll">
          <View style={styles.availability}>
            <View style={styles.liveDot} />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Available for new jobs</Text>
              <Text style={styles.cardCopy}>Admin can assign work to you</Text>
            </View>
            <View style={styles.toggleOn}><View style={styles.toggleKnob} /></View>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.h2}>Assigned jobs</Text>
            <Text style={styles.link}>All jobs</Text>
          </View>
          {loading ? (
            <View style={styles.loading} testID="vendor-jobs-loading"><ActivityIndicator color={C.green} /></View>
          ) : jobs.length === 0 ? (
            <View style={styles.loading}>
              <Icon name="hammer-outline" size={36} color={C.muted} />
              <Text style={styles.smallText}>No jobs in your queue yet.</Text>
            </View>
          ) : (
            jobs.map((job) => (
              <Pressable
                key={job.id}
                onPress={() => { setActiveJobId(job.id); setScreen("job"); }}
                style={styles.jobCard}
                testID={`vendor-job-${job.order_number}`}
              >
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
          )}
          <View style={styles.vendorNotice}>
            <Icon name="eye-off-outline" size={19} color={C.green} />
            <Text style={[styles.cardCopy, styles.flex]}>Job cards show fabrication details only. Pricing and payment information stays with Admin.</Text>
          </View>
        </ScrollView>
        <BottomTabs role="vendor" screen={screen} setScreen={setScreen} />
        <Pressable onPress={onReset} style={styles.switchRole} testID="vendor-switch-workspace">
          <Icon name="swap-horizontal" size={15} color={C.muted} />
          <Text style={styles.switchText}>Switch workspace</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// ---------------- Job Detail ----------------
function JobDetail({ jobId, onBack, onStatusUpdated }: { jobId: string; onBack: () => void; onStatusUpdated: () => void }) {
  const [job, setJob] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/jobs/${jobId}`);
      if (!res.ok) throw new Error();
      setJob(await res.json());
    } catch {
      showToast("Couldn't load job", "Please retry");
    } finally {
      setLoading(false);
    }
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
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
      const updated: Order = await res.json();
      setJob(updated);
      showToast("Job updated", `Status is now ${updated.status}`);
      onStatusUpdated();
    } catch {
      showToast("Update failed", "Please retry");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !job) {
    return (
      <SafeAreaView style={styles.safe}>
        <Header title="Job specification" onBack={onBack} />
        <View style={styles.loading} testID="job-detail-loading"><ActivityIndicator color={C.green} /></View>
      </SafeAreaView>
    );
  }

  const buttonLabel =
    job.status === "Assigned" ? "Accept & start" :
    job.status === "In Progress" ? "Mark job done" :
    job.status === "Job Done" ? "Send out for delivery" :
    "Update status";

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.flex}>
        <Header title="Job specification" subtitle="Price-free work order" onBack={onBack} />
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
            <View style={styles.specCell}>
              <Text style={styles.smallText}>QUANTITY</Text>
              <Text style={styles.specValue}>{job.qty} pieces</Text>
            </View>
            <View style={styles.specCell}>
              <Text style={styles.smallText}>ORDER SIZE</Text>
              <Text style={styles.specValue}>{job.height_ft}' × {job.width_ft}'</Text>
            </View>
            <View style={styles.specCell}>
              <Text style={styles.smallText}>MATERIAL</Text>
              <Text style={styles.specValue}>{job.material}</Text>
            </View>
            <View style={styles.specCell}>
              <Text style={styles.smallText}>CUSTOMER AREA</Text>
              <Text style={styles.specValue}>{job.customer_area || "—"}</Text>
            </View>
          </View>
          <Text style={styles.h2}>Reference images</Text>
          <View style={styles.imagePlaceholder}>
            <Icon name="image-outline" size={34} color={C.green} />
            <Text style={styles.cardCopy}>Design references available in job card</Text>
          </View>
          <Text style={styles.h2}>Completion proof</Text>
          <Pressable style={styles.upload} testID="job-detail-upload">
            <Icon name="camera-outline" size={22} color={C.green} />
            <View>
              <Text style={styles.cardTitle}>Add completion photos</Text>
              <Text style={styles.cardCopy}>Front, close-up and installed view</Text>
            </View>
          </Pressable>
        </ScrollView>
        <View style={styles.bottomBar}>
          <Pressable
            onPress={advance}
            disabled={saving || job.status === "Out for Delivery"}
            style={[styles.primary, (saving || job.status === "Out for Delivery") && { opacity: 0.5 }]}
            testID="job-detail-advance-button"
          >
            {saving ? <ActivityIndicator color={C.card} /> : (
              <>
                <Text style={styles.primaryText}>{buttonLabel}</Text>
                <Icon name="arrow-forward" size={18} color={C.card} />
              </>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ---------------- Root ----------------
export default function Index() {
  const [role, setRole] = useState<Role | null>(null);
  return (
    <View style={styles.root} testID="app-root">
      {!role ? (
        <RoleSelection onSelect={setRole} />
      ) : role === "mistry" ? (
        <MistryApp onReset={() => setRole(null)} />
      ) : (
        <VendorApp onReset={() => setRole(null)} />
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
  privacyRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 24 },
  smallText: { fontSize: 12, color: C.muted, letterSpacing: 0.2 },
  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  h1: { color: C.ink, fontSize: 25, fontWeight: "800", letterSpacing: -0.5 },
  h2: { color: C.ink, fontSize: 20, fontWeight: "800", marginTop: 24, marginBottom: 14 },
  subtitle: { color: C.muted, fontSize: 13, marginTop: 3 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  language: { paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: C.green2, flexDirection: "row", alignItems: "center", gap: 3 },
  languageText: { color: C.green, fontWeight: "800", fontSize: 12 },
  content: { padding: 20, paddingBottom: 150 },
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
  designVisual: { height: 130, borderRadius: 13, backgroundColor: C.soft, alignItems: "center", justifyContent: "center", position: "relative" },
  designNo: { position: "absolute", top: 9, right: 9, color: C.muted, fontSize: 11, fontWeight: "700" },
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
  preview: { height: 220, backgroundColor: C.soft, borderRadius: 24, alignItems: "center", justifyContent: "center", position: "relative" },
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
  statusPill: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", marginTop: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 },
  timeline: { flexDirection: "row", alignItems: "flex-start", gap: 14, minHeight: 62 },
  timelineDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  timelineDone: { backgroundColor: C.green, borderColor: C.green },
  muted: { color: C.muted },
  receipt: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, minHeight: 68, padding: 15, flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10 },
  pastOrder: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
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
  vendorNotice: { flexDirection: "row", gap: 9, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, marginTop: 10 },
  jobHeader: { backgroundColor: C.green2, borderRadius: 20, padding: 18 },
  jobStatusLarge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, marginTop: 14, backgroundColor: C.card, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7 },
  specGrid: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, flexDirection: "row", flexWrap: "wrap", rowGap: 18, columnGap: 22 },
  specCell: { width: "45%" },
  specValue: { color: C.ink, fontWeight: "700", fontSize: 14, marginTop: 5 },
  imagePlaceholder: { height: 130, borderWidth: 1, borderStyle: "dashed", borderColor: C.borderStrong || C.line, borderRadius: 16, backgroundColor: C.soft, alignItems: "center", justifyContent: "center", gap: 8 },
  upload: { minHeight: 74, borderWidth: 1, borderColor: C.green, borderRadius: 16, padding: 15, flexDirection: "row", alignItems: "center", gap: 12 },
  toast: { position: "absolute", left: 20, right: 20, top: 60, backgroundColor: C.green, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, zIndex: 999, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
  toastTitle: { color: C.card, fontSize: 14, fontWeight: "800" },
  toastSubtitle: { color: "#D8E2DC", fontSize: 12, marginTop: 2 },
});
