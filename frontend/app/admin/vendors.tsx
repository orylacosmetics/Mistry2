import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { A, API_BASE, AdminIcon, AdminModal, btnStyles, cardStyles, inputStyles, showAdminToast } from "@/src/admin/ui";

type Vendor = {
  id: string;
  name: string;
  phone: string;
  workshop_area: string;
  skills: string[];
  status: "active" | "inactive";
  created_at: string;
};

const emptyForm = { id: "", name: "", phone: "", workshop_area: "", skills: "" };

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/vendors`);
      setVendors(await res.json());
    } catch {
      showAdminToast("Couldn't load vendors", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (v: Vendor) => {
    setForm({
      id: v.id,
      name: v.name,
      phone: v.phone,
      workshop_area: v.workshop_area || "",
      skills: (v.skills || []).join(", "),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      showAdminToast("Name and phone required", "err");
      return;
    }
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      workshop_area: form.workshop_area.trim(),
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
    };
    try {
      setSaving(true);
      const url = form.id ? `${API_BASE}/vendors/${form.id}` : `${API_BASE}/vendors`;
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      showAdminToast(form.id ? "Vendor updated" : "Vendor added");
      setModalOpen(false);
      await load();
    } catch {
      showAdminToast("Save failed", "err");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (v: Vendor) => {
    try {
      const res = await fetch(`${API_BASE}/vendors/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: v.status === "active" ? "inactive" : "active" }),
      });
      if (!res.ok) throw new Error();
      showAdminToast(v.status === "active" ? "Vendor paused" : "Vendor activated");
      await load();
    } catch {
      showAdminToast("Update failed", "err");
    }
  };

  const remove = async (v: Vendor) => {
    try {
      const res = await fetch(`${API_BASE}/vendors/${v.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showAdminToast("Vendor removed");
      await load();
    } catch {
      showAdminToast("Delete failed", "err");
    }
  };

  return (
    <View testID="vendors-page">
      <View style={cardStyles.rowHead}>
        <Text style={cardStyles.sectionSub}>Manage the workshops that fabricate your orders.</Text>
        <Pressable onPress={openNew} style={btnStyles.primary} testID="vendors-new-button">
          <AdminIcon name="add" size={16} color="#fff" />
          <Text style={btnStyles.primaryText}>Add vendor</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ padding: 40, alignItems: "center" }}>
          <ActivityIndicator color={A.green} />
        </View>
      ) : vendors.length === 0 ? (
        <View style={[cardStyles.panel, { padding: 40, alignItems: "center" }]} testID="vendors-empty">
          <AdminIcon name="hammer-outline" size={32} color={A.muted} />
          <Text style={{ color: A.muted, marginTop: 12 }}>No vendors yet. Add your first workshop.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {vendors.map((v) => (
            <View key={v.id} style={[cardStyles.panel, styles.card]} testID={`vendor-card-${v.id}`}>
              <View style={styles.cardHead}>
                <View style={styles.avatar}><AdminIcon name="hammer-outline" size={18} color={A.green} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{v.name}</Text>
                  <Text style={styles.meta}>{v.workshop_area || "—"}</Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: v.status === "active" ? "#E8F5E9" : A.soft }]}>
                  <View style={[styles.dot, { backgroundColor: v.status === "active" ? "#2E7D32" : A.muted }]} />
                  <Text style={[styles.statusText, { color: v.status === "active" ? "#2E7D32" : A.muted }]}>{v.status}</Text>
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Contact</Text>
                <Text style={styles.sectionValue}>{v.phone}</Text>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Skills</Text>
                <View style={styles.skillWrap}>
                  {(v.skills || []).length === 0 ? (
                    <Text style={{ color: A.muted, fontSize: 12 }}>—</Text>
                  ) : (
                    v.skills.map((s) => (
                      <View key={s} style={styles.skillChip}>
                        <Text style={styles.skillText}>{s}</Text>
                      </View>
                    ))
                  )}
                </View>
              </View>

              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(v)} style={[btnStyles.ghost, { flex: 1 }]} testID={`vendor-edit-${v.id}`}>
                  <AdminIcon name="create-outline" size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => toggleStatus(v)} style={[btnStyles.ghost, { flex: 1 }]} testID={`vendor-toggle-${v.id}`}>
                  <AdminIcon name={v.status === "active" ? "pause-outline" : "play-outline"} size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>{v.status === "active" ? "Pause" : "Activate"}</Text>
                </Pressable>
                <Pressable onPress={() => remove(v)} style={btnStyles.danger} testID={`vendor-delete-${v.id}`}>
                  <AdminIcon name="trash-outline" size={14} color={A.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <AdminModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit vendor" : "Add vendor"}
        testID="vendors-modal"
      >
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Workshop name</Text>
          <TextInput
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            placeholder="Mahesh Ironworks"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="vendor-form-name"
          />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Phone</Text>
          <TextInput
            value={form.phone}
            onChangeText={(v) => setForm({ ...form, phone: v })}
            placeholder="+91 98290 11122"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="vendor-form-phone"
          />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Workshop area</Text>
          <TextInput
            value={form.workshop_area}
            onChangeText={(v) => setForm({ ...form, workshop_area: v })}
            placeholder="Sitapura Industrial"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="vendor-form-area"
          />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Skills (comma separated)</Text>
          <TextInput
            value={form.skills}
            onChangeText={(v) => setForm({ ...form, skills: v })}
            placeholder="Steel 304, GI Sheet"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="vendor-form-skills"
          />
        </View>

        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
          <Pressable onPress={() => setModalOpen(false)} style={btnStyles.ghost}>
            <Text style={btnStyles.ghostText}>Cancel</Text>
          </Pressable>
          <Pressable onPress={save} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="vendor-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : (
              <>
                <AdminIcon name="checkmark" size={14} color="#fff" />
                <Text style={btnStyles.primaryText}>{form.id ? "Save changes" : "Create vendor"}</Text>
              </>
            )}
          </Pressable>
        </View>
      </AdminModal>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 20 },
  card: { minWidth: 260, padding: 20, flexGrow: 1, flexBasis: "30%" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: A.greenSoft, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 15, fontWeight: "800", color: A.ink },
  meta: { fontSize: 12, color: A.muted, marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: "800", textTransform: "capitalize" },
  section: { marginTop: 16 },
  sectionLabel: { fontSize: 11, fontWeight: "800", color: A.muted, letterSpacing: 0.4, textTransform: "uppercase" },
  sectionValue: { fontSize: 13, color: A.ink, marginTop: 5, fontWeight: "600" },
  skillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 7 },
  skillChip: { backgroundColor: A.soft, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  skillText: { fontSize: 11, color: A.ink, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 8, marginTop: 18 },
});
