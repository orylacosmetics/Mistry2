import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { A, API_BASE, AdminIcon, AdminModal, btnStyles, cardStyles, ImagePickerField, inputStyles, showAdminToast } from "@/src/admin/ui";
import { imageUrl } from "@/src/lib/uploads";

type CatalogItem = {
  id: string; design_no: string; name: string; category: string; material: string;
  rate: string; rate_value: number; icon: string;
  category_id?: string | null; subcategory_id?: string | null; image_path?: string | null;
};
type Cat = { id: string; name: string; status: string };
type Sub = { id: string; category_id: string; name: string; status: string };

const emptyForm = {
  id: "", design_no: "", name: "", material: "Steel 304", rate_value: "150", icon: "grid-outline",
  category_id: "", subcategory_id: "", image_path: null as string | null,
};

const ICON_OPTIONS = ["grid-outline", "triangle-outline", "layers-outline", "remove-outline", "apps-outline", "reorder-four-outline", "prism-outline", "cube-outline"];

export default function CatalogPage() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<CatalogItem | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [i, c, s] = await Promise.all([
        fetch(`${API_BASE}/catalog`).then((r) => r.json()),
        fetch(`${API_BASE}/categories`).then((r) => r.json()),
        fetch(`${API_BASE}/subcategories`).then((r) => r.json()),
      ]);
      setItems(i);
      setCats(c);
      setSubs(s);
    } catch { showAdminToast("Load failed", "err"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(emptyForm); setModalOpen(true); };
  const openEdit = (i: CatalogItem) => {
    setForm({
      id: i.id, design_no: i.design_no, name: i.name, material: i.material,
      rate_value: String(i.rate_value), icon: i.icon,
      category_id: i.category_id || "", subcategory_id: i.subcategory_id || "",
      image_path: i.image_path || null,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.design_no.trim()) { showAdminToast("Design # and name required", "err"); return; }
    const rv = Number(form.rate_value);
    if (!rv || rv < 1) { showAdminToast("Enter a valid rate", "err"); return; }
    const payload: any = {
      design_no: form.design_no.trim(), name: form.name.trim(),
      material: form.material.trim(), rate_value: rv, icon: form.icon,
      category_id: form.category_id || null, subcategory_id: form.subcategory_id || null,
      image_path: form.image_path,
    };
    try {
      setSaving(true);
      const url = form.id ? `${API_BASE}/catalog/${form.id}` : `${API_BASE}/catalog`;
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      showAdminToast(form.id ? "Design updated" : "Design added");
      setModalOpen(false);
      await load();
    } catch { showAdminToast("Save failed", "err"); }
    finally { setSaving(false); }
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    try {
      const res = await fetch(`${API_BASE}/catalog/${confirmDel.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showAdminToast("Design removed");
      setConfirmDel(null);
      await load();
    } catch { showAdminToast("Delete failed", "err"); }
  };

  const catName = (id?: string | null) => cats.find((c) => c.id === id)?.name || "—";
  const subName = (id?: string | null) => subs.find((s) => s.id === id)?.name || "";
  const availableSubs = subs.filter((s) => s.category_id === form.category_id);

  return (
    <View testID="catalog-page">
      <View style={cardStyles.rowHead}>
        <Text style={cardStyles.sectionSub}>Designs Mistry partners can book. Uploaded images appear across the mobile app.</Text>
        <Pressable onPress={openNew} style={btnStyles.primary} testID="catalog-new-button">
          <AdminIcon name="add" size={16} color="#fff" />
          <Text style={btnStyles.primaryText}>Add design</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ padding: 40, alignItems: "center" }}><ActivityIndicator color={A.green} /></View>
      ) : (
        <View style={styles.grid}>
          {items.map((i) => (
            <View key={i.id} style={[cardStyles.panel, styles.card]} testID={`catalog-card-${i.design_no}`}>
              <View style={styles.visual}>
                {i.image_path ? (
                  <Image source={{ uri: imageUrl(i.image_path) }} style={styles.visualImg} />
                ) : (
                  <AdminIcon name={i.icon as any} size={40} color={A.green} />
                )}
                <View style={styles.designNo}><Text style={styles.designNoText}>#{i.design_no}</Text></View>
              </View>
              <Text style={styles.name}>{i.name}</Text>
              <Text style={styles.meta}>
                {catName(i.category_id || undefined)}{subName(i.subcategory_id || undefined) ? ` · ${subName(i.subcategory_id || undefined)}` : ""}
              </Text>
              <Text style={styles.meta}>{i.material}</Text>
              <Text style={styles.rate}>{i.rate}</Text>
              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(i)} style={[btnStyles.ghost, { flex: 1 }]} testID={`catalog-edit-${i.design_no}`}>
                  <AdminIcon name="create-outline" size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => setConfirmDel(i)} style={btnStyles.danger} testID={`catalog-delete-${i.design_no}`}>
                  <AdminIcon name="trash-outline" size={14} color={A.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <AdminModal visible={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? "Edit design" : "Add design"} testID="catalog-modal">
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Design #</Text>
            <TextInput value={form.design_no} onChangeText={(v) => setForm({ ...form, design_no: v })} placeholder="07" placeholderTextColor={A.muted} style={inputStyles.input} testID="catalog-form-designno" />
          </View>
          <View style={[inputStyles.field, { flex: 2 }]}>
            <Text style={inputStyles.label}>Name</Text>
            <TextInput value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Meadow Grid" placeholderTextColor={A.muted} style={inputStyles.input} testID="catalog-form-name" />
          </View>
        </View>

        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Category</Text>
          <View style={styles.chipRow}>
            {cats.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setForm({ ...form, category_id: c.id, subcategory_id: "" })}
                style={[styles.chip, form.category_id === c.id && styles.chipActive]}
                testID={`catalog-form-cat-${c.id}`}
              >
                <Text style={[styles.chipText, form.category_id === c.id && styles.chipTextActive]}>{c.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {form.category_id ? (
          <View style={inputStyles.field}>
            <Text style={inputStyles.label}>Subcategory</Text>
            <View style={styles.chipRow}>
              {availableSubs.length === 0 ? (
                <Text style={{ color: A.muted, fontSize: 12 }}>No subcategories in this category.</Text>
              ) : (
                availableSubs.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => setForm({ ...form, subcategory_id: form.subcategory_id === s.id ? "" : s.id })}
                    style={[styles.chip, form.subcategory_id === s.id && styles.chipActive]}
                    testID={`catalog-form-sub-${s.id}`}
                  >
                    <Text style={[styles.chipText, form.subcategory_id === s.id && styles.chipTextActive]}>{s.name}</Text>
                  </Pressable>
                ))
              )}
            </View>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Material</Text>
            <TextInput value={form.material} onChangeText={(v) => setForm({ ...form, material: v })} placeholder="Steel 304" placeholderTextColor={A.muted} style={inputStyles.input} testID="catalog-form-material" />
          </View>
          <View style={[inputStyles.field, { flex: 1 }]}>
            <Text style={inputStyles.label}>Rate ₹/sq.ft</Text>
            <TextInput value={form.rate_value} onChangeText={(v) => setForm({ ...form, rate_value: v.replace(/[^0-9]/g, "") })} placeholder="185" keyboardType="numeric" placeholderTextColor={A.muted} style={inputStyles.input} testID="catalog-form-rate" />
          </View>
        </View>

        <ImagePickerField value={form.image_path} onChange={(p) => setForm({ ...form, image_path: p })} scope="catalog" label="Product image" testID="catalog-form-image" />

        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Fallback icon</Text>
          <View style={styles.iconRow}>
            {ICON_OPTIONS.map((ic) => (
              <Pressable key={ic} onPress={() => setForm({ ...form, icon: ic })} style={[styles.iconBtn, form.icon === ic && styles.iconBtnActive]} testID={`catalog-form-icon-${ic}`}>
                <AdminIcon name={ic as any} size={18} color={form.icon === ic ? "#fff" : A.ink} />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setModalOpen(false)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={save} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="catalog-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={btnStyles.primaryText}>{form.id ? "Save" : "Create"}</Text>}
          </Pressable>
        </View>
      </AdminModal>

      <AdminModal visible={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete design" testID="catalog-delete-modal">
        <Text style={{ color: A.ink, fontSize: 14, marginBottom: 16 }}>Delete "{confirmDel?.name}"?</Text>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setConfirmDel(null)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={doDelete} style={btnStyles.danger} testID="catalog-delete-confirm"><Text style={btnStyles.dangerText}>Delete</Text></Pressable>
        </View>
      </AdminModal>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 20 },
  card: { minWidth: 220, padding: 16, flexGrow: 1, flexBasis: "22%" },
  visual: { height: 130, borderRadius: 14, backgroundColor: A.soft, alignItems: "center", justifyContent: "center", position: "relative", marginBottom: 12, overflow: "hidden" as any },
  visualImg: { position: "absolute" as any, top: 0, left: 0, right: 0, bottom: 0, width: "100%" as any, height: "100%" as any },
  designNo: { position: "absolute", top: 10, right: 10, backgroundColor: A.panel, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  designNoText: { fontSize: 11, color: A.muted, fontWeight: "800" },
  name: { fontSize: 15, fontWeight: "800", color: A.ink },
  meta: { fontSize: 12, color: A.muted, marginTop: 2 },
  rate: { fontSize: 13, color: A.green, fontWeight: "800", marginTop: 8 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 12, height: 34, borderRadius: 10, borderWidth: 1, borderColor: A.line, backgroundColor: A.panel, alignItems: "center", justifyContent: "center" },
  chipActive: { backgroundColor: A.green, borderColor: A.green },
  chipText: { fontSize: 12, fontWeight: "700", color: A.muted },
  chipTextActive: { color: "#fff" },
  iconRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: A.line, backgroundColor: A.panel, alignItems: "center", justifyContent: "center" },
  iconBtnActive: { backgroundColor: A.green, borderColor: A.green },
});
