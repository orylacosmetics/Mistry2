import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { A, API_BASE, AdminIcon, cardStyles, showAdminToast } from "@/src/admin/ui";

type Customer = {
  name: string;
  phone: string;
  area: string;
  orders: number;
  total_value: number;
  last_order_at: string | null;
};

function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  return `${m} month${m === 1 ? "" : "s"} ago`;
}

export default function CustomersPage() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/customers`);
      setRows(await res.json());
    } catch {
      showAdminToast("Couldn't load customers", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.area || "").toLowerCase().includes(q),
    );
  }, [rows, query]);

  return (
    <View testID="customers-page">
      <Text style={cardStyles.sectionSub}>Every customer a Mistry has ever booked for. Sorted by most recent order.</Text>

      <View style={styles.search}>
        <AdminIcon name="search" size={16} color={A.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, phone or area"
          placeholderTextColor={A.muted}
          style={styles.searchInput}
          testID="customers-search-input"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ minWidth: "100%" as any }}>
      <View style={[cardStyles.panel, { overflow: "hidden" as any, minWidth: 940 }]}>
        <View style={[styles.row, styles.head]}>
          <Text style={[styles.cell, styles.colName, styles.headText]}>Customer</Text>
          <Text style={[styles.cell, styles.colPhone, styles.headText]}>Phone</Text>
          <Text style={[styles.cell, styles.colArea, styles.headText]}>Area</Text>
          <Text style={[styles.cell, styles.colOrders, styles.headText]}>Orders</Text>
          <Text style={[styles.cell, styles.colValue, styles.headText]}>Lifetime value</Text>
          <Text style={[styles.cell, styles.colLast, styles.headText]}>Last order</Text>
        </View>
        {loading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color={A.green} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ padding: 40, alignItems: "center" }} testID="customers-empty">
            <AdminIcon name="people-outline" size={28} color={A.muted} />
            <Text style={{ color: A.muted, marginTop: 10, fontSize: 13 }}>No customers found.</Text>
          </View>
        ) : (
          filtered.map((c, idx) => (
            <View key={`${c.phone}-${idx}`} style={styles.row} testID={`customers-row-${c.phone}`}>
              <View style={[styles.cell, styles.colName, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(c.name || "?").slice(0, 1).toUpperCase()}</Text>
                </View>
                <View>
                  <Text style={styles.rowMain}>{c.name || "—"}</Text>
                </View>
              </View>
              <Text style={[styles.cell, styles.colPhone, styles.rowMain]}>{c.phone || "—"}</Text>
              <Text style={[styles.cell, styles.colArea, styles.rowSub]}>{c.area || "—"}</Text>
              <View style={[styles.cell, styles.colOrders]}>
                <View style={styles.badge}><Text style={styles.badgeText}>{c.orders}</Text></View>
              </View>
              <Text style={[styles.cell, styles.colValue, styles.rowMain]}>₹ {c.total_value.toLocaleString("en-IN")}</Text>
              <Text style={[styles.cell, styles.colLast, styles.rowSub]}>{timeAgo(c.last_order_at)}</Text>
            </View>
          ))
        )}
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: 20,
    marginBottom: 18,
    height: 44,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.panel,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
    maxWidth: 460,
  },
  searchInput: { flex: 1, fontSize: 14, color: A.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: A.line,
    minHeight: 60,
  },
  head: { backgroundColor: A.soft, minHeight: 44 },
  headText: { fontSize: 11, fontWeight: "800", color: A.muted, textTransform: "uppercase", letterSpacing: 0.4 },
  cell: { paddingRight: 12, justifyContent: "center" },
  colName: { width: 220 },
  colPhone: { width: 160 },
  colArea: { flex: 1, minWidth: 160 },
  colOrders: { width: 100 },
  colValue: { width: 160 },
  colLast: { width: 140 },
  rowMain: { fontSize: 13, color: A.ink, fontWeight: "600" },
  rowSub: { fontSize: 12, color: A.muted },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: A.greenSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: A.green, fontWeight: "800", fontSize: 14 },
  badge: { alignSelf: "flex-start", backgroundColor: A.greenTint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { color: A.green, fontWeight: "800", fontSize: 12 },
});
