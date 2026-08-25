import { useCallback, useEffect, useMemo, useState } from "react";
/* eslint-disable react/no-unescaped-entities */
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { A, API_BASE, AdminIcon, AdminModal, btnStyles, cardStyles, showAdminToast } from "@/src/admin/ui";

type Order = {
  id: string;
  order_number: string;
  design_name: string;
  material: string;
  height_ft: number;
  width_ft: number;
  qty: number;
  customer_name: string;
  customer_phone: string;
  customer_area: string;
  total_amount: number;
  status: string;
  vendor_id?: string | null;
  vendor_name?: string;
  created_at: string;
};

type Vendor = { id: string; name: string; workshop_area: string; status: string };

const STATUSES = ["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"];
const STATUS_TINT: Record<string, { bg: string; fg: string }> = {
  "Booked": { bg: "#FFF4E5", fg: "#B7791F" },
  "Assigned": { bg: "#EEF2EC", fg: "#3A4D39" },
  "In Progress": { bg: "#E0F2F1", fg: "#0F766E" },
  "Job Done": { bg: "#EFECE6", fg: "#5A6C57" },
  "Out for Delivery": { bg: "#E8F5E9", fg: "#2E7D32" },
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [assignFor, setAssignFor] = useState<Order | null>(null);
  const [statusFor, setStatusFor] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [oRes, vRes] = await Promise.all([
        fetch(`${API_BASE}/orders`).then((r) => r.json()),
        fetch(`${API_BASE}/vendors`).then((r) => r.json()),
      ]);
      setOrders(oRes);
      setVendors(vRes);
    } catch {
      showAdminToast("Couldn't load orders", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.design_name.toLowerCase().includes(q) ||
        (o.vendor_name || "").toLowerCase().includes(q)
      );
    });
  }, [orders, query, statusFilter]);

  const doAssign = async (vendorId: string) => {
    if (!assignFor) return;
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE}/orders/${assignFor.id}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendor_id: vendorId }),
      });
      if (!res.ok) throw new Error();
      showAdminToast("Vendor assigned");
      setAssignFor(null);
      await load();
    } catch {
      showAdminToast("Assign failed", "err");
    } finally {
      setBusy(false);
    }
  };

  const doStatus = async (status: string) => {
    if (!statusFor) return;
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE}/orders/${statusFor.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      showAdminToast("Status updated");
      setStatusFor(null);
      await load();
    } catch {
      showAdminToast("Update failed", "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View testID="orders-page">
      <Text style={cardStyles.sectionSub}>All bookings across Mistry partners. Assign vendors and update fabrication status.</Text>

      <View style={styles.toolbar}>
        <View style={styles.search}>
          <AdminIcon name="search" size={16} color={A.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search order #, customer, design, vendor"
            placeholderTextColor={A.muted}
            style={styles.searchInput}
            testID="orders-search-input"
          />
        </View>
        <View style={styles.chips}>
          {["All", ...STATUSES].map((s) => {
            const active = statusFilter === s;
            return (
              <Pressable
                key={s}
                onPress={() => setStatusFilter(s)}
                style={[styles.chip, active && styles.chipActive]}
                testID={`orders-chip-${s.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableScroll} contentContainerStyle={styles.tableScrollInner}>
      <View style={[cardStyles.panel, styles.tableWrap]}>
        <View style={[styles.row, styles.head]}>
          <Text style={[styles.cell, styles.colOrder, styles.headText]}>Order</Text>
          <Text style={[styles.cell, styles.colDesign, styles.headText]}>Design</Text>
          <Text style={[styles.cell, styles.colCustomer, styles.headText]}>Customer</Text>
          <Text style={[styles.cell, styles.colVendor, styles.headText]}>Vendor</Text>
          <Text style={[styles.cell, styles.colAmount, styles.headText]}>Amount</Text>
          <Text style={[styles.cell, styles.colStatus, styles.headText]}>Status</Text>
          <Text style={[styles.cell, styles.colActions, styles.headText]}>Actions</Text>
        </View>
        {loading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color={A.green} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ padding: 40, alignItems: "center" }} testID="orders-empty">
            <AdminIcon name="receipt-outline" size={28} color={A.muted} />
            <Text style={{ color: A.muted, marginTop: 10, fontSize: 13 }}>No orders match your filters.</Text>
          </View>
        ) : (
          filtered.map((o) => {
            const t = STATUS_TINT[o.status] || { bg: A.soft, fg: A.ink };
            return (
              <View key={o.id} style={styles.row} testID={`orders-row-${o.order_number}`}>
                <View style={[styles.cell, styles.colOrder]}>
                  <Text style={styles.orderNum}>{o.order_number}</Text>
                  <Text style={styles.rowSub}>{o.qty} pcs · {o.height_ft}'×{o.width_ft}'</Text>
                </View>
                <View style={[styles.cell, styles.colDesign]}>
                  <Text style={styles.rowMain}>{o.design_name}</Text>
                  <Text style={styles.rowSub}>{o.material}</Text>
                </View>
                <View style={[styles.cell, styles.colCustomer]}>
                  <Text style={styles.rowMain}>{o.customer_name}</Text>
                  <Text style={styles.rowSub}>{o.customer_phone}</Text>
                </View>
                <View style={[styles.cell, styles.colVendor]}>
                  <Text style={[styles.rowMain, !o.vendor_name && { color: A.muted, fontStyle: "italic" }]}>
                    {o.vendor_name || "Unassigned"}
                  </Text>
                </View>
                <View style={[styles.cell, styles.colAmount]}>
                  <Text style={styles.rowMain}>₹ {o.total_amount.toLocaleString("en-IN")}</Text>
                </View>
                <View style={[styles.cell, styles.colStatus]}>
                  <View style={[styles.pill, { backgroundColor: t.bg }]}>
                    <Text style={[styles.pillText, { color: t.fg }]} testID={`orders-status-${o.order_number}`}>{o.status}</Text>
                  </View>
                </View>
                <View style={[styles.cell, styles.colActions, { flexDirection: "row", gap: 6 }]}>
                  <Pressable
                    onPress={() => setAssignFor(o)}
                    style={btnStyles.ghost}
                    testID={`orders-assign-btn-${o.order_number}`}
                  >
                    <AdminIcon name="person-add-outline" size={14} color={A.ink} />
                    <Text style={btnStyles.ghostText}>Assign</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setStatusFor(o)}
                    style={btnStyles.primary}
                    testID={`orders-status-btn-${o.order_number}`}
                  >
                    <AdminIcon name="sync-outline" size={14} color="#fff" />
                    <Text style={btnStyles.primaryText}>Status</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>
      </ScrollView>

      <AdminModal
        visible={!!assignFor}
        onClose={() => setAssignFor(null)}
        title={`Assign vendor · ${assignFor?.order_number ?? ""}`}
        testID="orders-assign-modal"
      >
        <Text style={{ color: A.muted, fontSize: 13, marginBottom: 14 }}>
          Choose a workshop to fulfil this order. It'll immediately show up in that vendor's queue.
        </Text>
        <View style={{ gap: 8 }}>
          {vendors.filter((v) => v.status === "active").map((v) => (
            <Pressable
              key={v.id}
              onPress={() => doAssign(v.id)}
              disabled={busy}
              style={[styles.vendorOption, busy && { opacity: 0.6 }]}
              testID={`orders-assign-vendor-${v.id}`}
            >
              <View style={styles.vendorIcon}><AdminIcon name="hammer-outline" size={16} color={A.green} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: A.ink }}>{v.name}</Text>
                <Text style={{ fontSize: 12, color: A.muted, marginTop: 2 }}>{v.workshop_area || "—"}</Text>
              </View>
              <AdminIcon name="chevron-forward" size={16} color={A.muted} />
            </Pressable>
          ))}
          {vendors.length === 0 && (
            <Text style={{ color: A.muted, textAlign: "center", padding: 16 }}>
              No active vendors. Add vendors first.
            </Text>
          )}
        </View>
      </AdminModal>

      <AdminModal
        visible={!!statusFor}
        onClose={() => setStatusFor(null)}
        title={`Update status · ${statusFor?.order_number ?? ""}`}
        testID="orders-status-modal"
      >
        <Text style={{ color: A.muted, fontSize: 13, marginBottom: 14 }}>Move this order to any stage in the flow.</Text>
        <View style={{ gap: 8 }}>
          {STATUSES.map((s) => {
            const t = STATUS_TINT[s];
            const isCurrent = statusFor?.status === s;
            return (
              <Pressable
                key={s}
                onPress={() => doStatus(s)}
                disabled={busy || isCurrent}
                style={[styles.statusOption, isCurrent && styles.statusOptionCurrent]}
                testID={`orders-status-option-${s.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <View style={[styles.statusDot, { backgroundColor: t.fg }]} />
                <Text style={{ flex: 1, fontSize: 14, fontWeight: "700", color: isCurrent ? A.muted : A.ink }}>{s}</Text>
                {isCurrent ? <Text style={{ fontSize: 11, color: A.muted, fontWeight: "700" }}>CURRENT</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </AdminModal>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 20, marginBottom: 18, alignItems: "center" },
  search: {
    minWidth: 300,
    flexGrow: 1,
    height: 44,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.panel,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: A.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: A.line,
    backgroundColor: A.panel,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: A.green, borderColor: A.green },
  chipText: { fontSize: 12, fontWeight: "700", color: A.muted },
  chipTextActive: { color: "#fff" },

  tableScroll: { marginTop: 0 },
  tableScrollInner: { minWidth: "100%" as any },
  tableWrap: { overflow: "hidden" as any, minWidth: 1060 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: A.line, minHeight: 62 },
  head: { backgroundColor: A.soft, minHeight: 44 },
  headText: { fontSize: 11, fontWeight: "800", color: A.muted, textTransform: "uppercase", letterSpacing: 0.4 },
  cell: { paddingRight: 12, justifyContent: "center" },
  colOrder: { width: 130 },
  colDesign: { width: 160 },
  colCustomer: { width: 170 },
  colVendor: { width: 170 },
  colAmount: { width: 110 },
  colStatus: { width: 130 },
  colActions: { flex: 1, minWidth: 190, alignItems: "flex-end" },
  orderNum: { fontSize: 13, fontWeight: "800", color: A.green },
  rowMain: { fontSize: 13, color: A.ink, fontWeight: "600" },
  rowSub: { fontSize: 11, color: A.muted, marginTop: 2 },
  pill: { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 11, fontWeight: "800" },

  vendorOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: A.line,
    borderRadius: 12,
    backgroundColor: A.bg,
  },
  vendorIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: A.greenSoft, alignItems: "center", justifyContent: "center" },
  statusOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: A.line,
    borderRadius: 12,
    backgroundColor: A.bg,
  },
  statusOptionCurrent: { backgroundColor: A.soft, borderColor: A.line, opacity: 0.7 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
});
