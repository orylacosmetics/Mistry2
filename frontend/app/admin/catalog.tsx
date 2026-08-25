import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { A, API_BASE, AdminIcon, AdminModal, btnStyles, cardStyles, inputStyles, showAdminToast } from "@/src/admin/ui";

type CatalogItem = {
  id: string;
  design_no: string;
  name: string;
  category: string;
  material: string;
  rate: string;
  rate_value: number;
  icon: string;
};

const ICON_OPTIONS = [
  "grid-outline",
  "triangle-outline",
  "layers-outline",
  "remove-outline",
  "apps-outline",
  "reorder-four-outline",
  "prism-outline",
  "cube-outline",
];

const emptyForm = { id: "", design_no: "", name: "", category: "Gates", material: "Steel 304", rate_value: "150", icon: "grid-outline" };

export default function CatalogPage() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/catalog`);
      setItems(await res.json());
    } catch {
      showAdminToast("Couldn't load catalog", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (i: CatalogItem) => {
    setForm({
      id: i.id,
      design_no: i.design_no,
      name: i.name,
      category: i.category,
      material: i.material,
      rate_value: String(i.rate_value),
      icon: i.icon,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.design_no.trim()) {
      showAdminToast("Design # and name required", "err");
      return;
    }
    const rv = Number(form.rate_value);
    if (!rv || rv < 1) {
      showAdminToast("Enter a valid rate", "err");
      return;
    }
    const payload = {
      design_no: form.design_no.trim(),
      name: form.name.trim(),
      category: form.category.trim(),
      material: form.material.trim(),
      rate_value: rv,
      icon: form.icon,
    };
    try {
      setSaving(true);
      const url = form.id ? `${API_BASE}/catalog/${form.id}` : `${API_BASE}/catalog`;
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      showAdminToast(form.id ? "Design updated" : "Design added");
      setModalOpen(false);
      await load();
    } catch {
      showAdminToast("Save failed", "err");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (i: CatalogItem) => {
    try {
      const res = await fetch(`${API_BASE}/catalog/${i.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showAdminToast("Design removed");
      await load();
    } catch {
      showAdminToast("Delete failed", "err");
    }
  };

  return (
    <View testID="catalog-page">
      <View style={cardStyles.rowHead}>
        <Text style={cardStyles.sectionSub}>Manage the designs Mistry partners can book for their customers.</Text>
        <Pressable onPress={openNew} style={btnStyles.primary} testID="catalog-new-button">
          <AdminIcon name="add" size={16} color="#fff" />
          <Text style={btnStyles.primaryText}>Add design</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ padding: 40, alignItems: "center" }}>
          <ActivityIndicator color={A.green} />
        </View>
      ) : (
        <View style={styles.grid}>
          {items.map((i) => (
            <View key={i.id} style={[cardStyles.panel, styles.card]} testID={`catalog-card-${i.design_no}`}>
              <View style={styles.visual}>
                <AdminIcon name={i.icon as any} size={40} color={A.green} />
                <View style={styles.designNo}><Text style={styles.designNoText}>#{i.design_no}</Text></View>
              </View>
              <Text style={styles.name}>{i.name}</Text>
              <Text style={styles.meta}>{i.category} · {i.material}</Text>
              <Text style={styles.rate}>{i.rate}</Text>

              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(i)} style={[btnStyles.ghost, { flex: 1 }]} testID={`catalog-edit-${i.design_no}`}>
                  <AdminIcon name="create-outline" size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => remove(i)} style={btnStyles.danger} testID={`catalog-delete-${i.design_no}`}>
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
        title={form.id ? "Edit design" : "Add design"}
        testID="catalog-modal"
      >
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Design #</Text>
            <TextInput
              value={form.design_no}
              onChangeText={(v) => setForm({ ...form, design_no: v })}
              placeholder="07"
              placeholderTextColor={A.muted}
              style={inputStyles.input}
              testID="catalog-form-designno"
            />
          </View>
          <View style={[inputStyles.field, { flex: 2 }]}>
            <Text style={inputStyles.label}>Name</Text>
            <TextInput
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="Meadow Grid"
              placeholderTextColor={A.muted}
              style={inputStyles.input}
              testID="catalog-form-name"
            />
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Category</Text>
            <TextInput
              value={form.category}
              onChangeText={(v) => setForm({ ...form, category: v })}
              placeholder="Gates"
              placeholderTextColor={A.muted}
              style={inputStyles.input}
              testID="catalog-form-category"
            />
          </View>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Material</Text>
            <TextInput
              value={form.material}
              onChangeText={(v) => setForm({ ...form, material: v })}
              placeholder="Steel 304"
              placeholderTextColor={A.muted}
              style={inputStyles.input}
              testID="catalog-form-material"
            />
          </View>
        </View>

        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Rate (₹ per sq.ft)</Text>
          <TextInput
            value={form.rate_value}
            onChangeText={(v) => setForm({ ...form, rate_value: v.replace(/[^0-9]/g, "") })}
            placeholder="185"
            keyboardType="numeric"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="catalog-form-rate"
          />
        </View>

        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Icon</Text>
          <View style={styles.iconRow}>
            {ICON_OPTIONS.map((ic) => (
              <Pressable
                key={ic}
                onPress={() => setForm({ ...form, icon: ic })}
                style={[styles.iconBtn, form.icon === ic && styles.iconBtnActive]}
                testID={`catalog-form-icon-${ic}`}
              >
                <AdminIcon name={ic as any} size={20} color={form.icon === ic ? "#fff" : A.ink} />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
          <Pressable onPress={() => setModalOpen(false)} style={btnStyles.ghost}>
            <Text style={btnStyles.ghostText}>Cancel</Text>
          </Pressable>
          <Pressable onPress={save} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="catalog-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : (
              <>
                <AdminIcon name="checkmark" size={14} color="#fff" />
                <Text style={btnStyles.primaryText}>{form.id ? "Save changes" : "Create design"}</Text>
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
  card: { minWidth: 220, padding: 16, flexGrow: 1, flexBasis: "22%" },
  visual: {
    height: 130,
    borderRadius: 14,
    backgroundColor: A.soft,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 12,
  },
  designNo: { position: "absolute", top: 10, right: 10, backgroundColor: A.panel, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  designNoText: { fontSize: 11, color: A.muted, fontWeight: "800" },
  name: { fontSize: 15, fontWeight: "800", color: A.ink },
  meta: { fontSize: 12, color: A.muted, marginTop: 3 },
  rate: { fontSize: 13, color: A.green, fontWeight: "800", marginTop: 8 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },

  iconRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: A.line, backgroundColor: A.panel, alignItems: "center", justifyContent: "center" },
  iconBtnActive: { backgroundColor: A.green, borderColor: A.green },
});
