import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { A, API_BASE, AdminIcon, cardStyles, showAdminToast } from "@/src/admin/ui";

type Stats = {
  total_orders: number;
  active_jobs: number;
  completed: number;
  unassigned: number;
  total_revenue: number;
  vendors_count: number;
  catalog_count: number;
  unique_customers: number;
  breakdown: Record<string, number>;
};

const STATUS_COLORS: Record<string, string> = {
  "Booked": "#B7791F",
  "Assigned": "#3A4D39",
  "In Progress": "#0F766E",
  "Job Done": "#5A6C57",
  "Out for Delivery": "#2E7D32",
};

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/admin/stats`);
      setStats(await res.json());
    } catch {
      showAdminToast("Couldn't load stats", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading || !stats) {
    return (
      <View style={{ padding: 60, alignItems: "center" }} testID="dashboard-loading">
        <ActivityIndicator color={A.green} />
      </View>
    );
  }

  const kpis = [
    { label: "Total orders", value: stats.total_orders, icon: "receipt-outline", tint: A.greenTint, color: A.green },
    { label: "Active jobs", value: stats.active_jobs, icon: "hammer-outline", tint: "#FFF4E5", color: "#B7791F" },
    { label: "Completed", value: stats.completed, icon: "checkmark-done-outline", tint: "#E8F5E9", color: "#2E7D32" },
    { label: "Unassigned", value: stats.unassigned, icon: "alert-circle-outline", tint: "#FDECEA", color: "#B23A3A" },
    { label: "Revenue", value: `₹ ${stats.total_revenue.toLocaleString("en-IN")}`, icon: "cash-outline", tint: A.greenSoft, color: A.green },
    { label: "Vendors", value: stats.vendors_count, icon: "people-outline", tint: A.soft, color: A.ink },
    { label: "Catalog", value: stats.catalog_count, icon: "layers-outline", tint: A.soft, color: A.ink },
    { label: "Customers", value: stats.unique_customers, icon: "person-outline", tint: A.soft, color: A.ink },
  ];

  const total = Object.values(stats.breakdown).reduce((a, b) => a + b, 0) || 1;

  return (
    <View testID="dashboard-content">
      <Text style={cardStyles.sectionSub}>Real-time snapshot of your workshop operations.</Text>

      <View style={styles.kpiGrid}>
        {kpis.map((k) => (
          <View key={k.label} style={[cardStyles.panel, styles.kpi]} testID={`kpi-${k.label.toLowerCase().replace(/\s+/g, "-")}`}>
            <View style={[styles.kpiIcon, { backgroundColor: k.tint }]}>
              <AdminIcon name={k.icon as any} size={18} color={k.color} />
            </View>
            <View style={styles.kpiBody}>
              <Text style={styles.kpiLabel}>{k.label}</Text>
              <Text style={styles.kpiValue}>{k.value}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={[cardStyles.panel, styles.breakdown]} testID="status-breakdown">
        <Text style={styles.blockTitle}>Order status breakdown</Text>
        <Text style={styles.blockSub}>Where your active orders currently sit.</Text>

        <View style={styles.bar}>
          {Object.entries(stats.breakdown).map(([status, count]) => (
            <View key={status} style={{ flex: count / total, backgroundColor: STATUS_COLORS[status] || A.muted }} />
          ))}
        </View>

        <View style={styles.legendGrid}>
          {Object.entries(stats.breakdown).map(([status, count]) => (
            <View key={status} style={styles.legendRow} testID={`breakdown-${status.toLowerCase().replace(/\s+/g, "-")}`}>
              <View style={[styles.legendDot, { backgroundColor: STATUS_COLORS[status] || A.muted }]} />
              <Text style={styles.legendLabel}>{status}</Text>
              <Text style={styles.legendCount}>{count}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 20, marginBottom: 24 },
  kpi: { minWidth: 150, flexGrow: 1, flexBasis: "45%", padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  kpiIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kpiBody: { flex: 1 },
  kpiLabel: { fontSize: 12, color: A.muted, fontWeight: "600" },
  kpiValue: { fontSize: 22, fontWeight: "800", color: A.ink, marginTop: 3, letterSpacing: -0.4 },

  breakdown: { padding: 22 },
  blockTitle: { fontSize: 16, fontWeight: "800", color: A.ink },
  blockSub: { fontSize: 12, color: A.muted, marginTop: 4, marginBottom: 16 },
  bar: { flexDirection: "row", height: 14, borderRadius: 7, overflow: "hidden", backgroundColor: A.soft },
  legendGrid: { flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 18 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 160 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 13, color: A.ink, fontWeight: "600" },
  legendCount: { fontSize: 13, color: A.muted, fontWeight: "800" },
});
