import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import {
  A,
  API_BASE,
  AdminIcon,
  AdminModal,
  btnStyles,
  cardStyles,
  ImagePickerField,
  inputStyles,
  showAdminToast,
} from "@/src/admin/ui";
import { imageUrl } from "@/src/lib/uploads";

type Cat = { id: string; name: string; slug: string; image_path?: string | null; status: string; display_order: number };
type Sub = { id: string; category_id: string; name: string; image_path?: string | null; status: string };

const emptyCat = { id: "", name: "", slug: "", image_path: null as string | null };
const emptySub = { id: "", category_id: "", name: "", image_path: null as string | null };

export default function CategoriesPage() {
  const [cats, setCats] = useState<Cat[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [catModal, setCatModal] = useState(false);
  const [subModal, setSubModal] = useState(false);
  const [confirmDel, setConfirmDel] = useState<{ kind: "cat" | "sub"; id: string; name: string } | null>(null);
  const [manageCat, setManageCat] = useState<Cat | null>(null);
  const [catForm, setCatForm] = useState(emptyCat);
  const [subForm, setSubForm] = useState(emptySub);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [c, s] = await Promise.all([
        fetch(`${API_BASE}/categories`).then((r) => r.json()),
        fetch(`${API_BASE}/subcategories`).then((r) => r.json()),
      ]);
      setCats(c);
      setSubs(s);
    } catch {
      showAdminToast("Load failed", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const subCountByCat = useMemo(() => {
    const m: Record<string, number> = {};
    subs.forEach((s) => { m[s.category_id] = (m[s.category_id] || 0) + 1; });
    return m;
  }, [subs]);

  const openNewCat = () => { setCatForm(emptyCat); setCatModal(true); };
  const openEditCat = (c: Cat) => {
    setCatForm({ id: c.id, name: c.name, slug: c.slug, image_path: c.image_path || null });
    setCatModal(true);
  };
  const openManage = (c: Cat) => { setManageCat(c); };
  const openNewSub = (categoryId: string) => { setSubForm({ ...emptySub, category_id: categoryId }); setSubModal(true); };
  const openEditSub = (s: Sub) => { setSubForm({ id: s.id, category_id: s.category_id, name: s.name, image_path: s.image_path || null }); setSubModal(true); };

  const saveCat = async () => {
    if (!catForm.name.trim()) { showAdminToast("Name required", "err"); return; }
    try {
      setSaving(true);
      const url = catForm.id ? `${API_BASE}/categories/${catForm.id}` : `${API_BASE}/categories`;
      const method = catForm.id ? "PATCH" : "POST";
      const body: any = { name: catForm.name.trim(), image_path: catForm.image_path };
      if (catForm.slug.trim()) body.slug = catForm.slug.trim();
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Save failed");
      }
      showAdminToast(catForm.id ? "Category updated" : "Category added");
      setCatModal(false);
      await load();
    } catch (e: any) {
      showAdminToast(e?.message || "Save failed", "err");
    } finally {
      setSaving(false);
    }
  };

  const saveSub = async () => {
    if (!subForm.name.trim()) { showAdminToast("Name required", "err"); return; }
    try {
      setSaving(true);
      const url = subForm.id ? `${API_BASE}/subcategories/${subForm.id}` : `${API_BASE}/subcategories`;
      const method = subForm.id ? "PATCH" : "POST";
      const body = { category_id: subForm.category_id, name: subForm.name.trim(), image_path: subForm.image_path };
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Save failed");
      }
      showAdminToast(subForm.id ? "Subcategory updated" : "Subcategory added");
      setSubModal(false);
      await load();
    } catch (e: any) {
      showAdminToast(e?.message || "Save failed", "err");
    } finally {
      setSaving(false);
    }
  };

  const toggleCatStatus = async (c: Cat) => {
    try {
      const res = await fetch(`${API_BASE}/categories/${c.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: c.status === "active" ? "inactive" : "active" }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch { showAdminToast("Update failed", "err"); }
  };

  const toggleSubStatus = async (s: Sub) => {
    try {
      const res = await fetch(`${API_BASE}/subcategories/${s.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: s.status === "active" ? "inactive" : "active" }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch { showAdminToast("Update failed", "err"); }
  };

  const confirmDelete = async () => {
    if (!confirmDel) return;
    try {
      const url = confirmDel.kind === "cat"
        ? `${API_BASE}/categories/${confirmDel.id}`
        : `${API_BASE}/subcategories/${confirmDel.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Delete failed");
      }
      showAdminToast("Deleted");
      setConfirmDel(null);
      await load();
    } catch (e: any) {
      showAdminToast(e?.message || "Delete failed", "err");
    }
  };

  return (
    <View testID="categories-page">
      <View style={cardStyles.rowHead}>
        <Text style={cardStyles.sectionSub}>Organize your designs by category and subcategory. Uploaded images appear on the Mistry catalog.</Text>
        <Pressable onPress={openNewCat} style={btnStyles.primary} testID="categories-new-button">
          <AdminIcon name="add" size={16} color="#fff" />
          <Text style={btnStyles.primaryText}>Add category</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ padding: 40, alignItems: "center" }}><ActivityIndicator color={A.green} /></View>
      ) : (
        <View style={styles.grid}>
          {cats.map((c) => (
            <View key={c.id} style={[cardStyles.panel, styles.card]} testID={`category-card-${c.id}`}>
              <View style={styles.visual}>
                {c.image_path ? (
                  <Image source={{ uri: imageUrl(c.image_path) }} style={styles.visualImg} />
                ) : (
                  <AdminIcon name="pricetag-outline" size={36} color={A.green} />
                )}
                <View style={[styles.statusPill, { backgroundColor: c.status === "active" ? "#E8F5E9" : A.soft }]}>
                  <View style={[styles.dot, { backgroundColor: c.status === "active" ? "#2E7D32" : A.muted }]} />
                  <Text style={[styles.statusText, { color: c.status === "active" ? "#2E7D32" : A.muted }]}>{c.status}</Text>
                </View>
              </View>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.meta}>{subCountByCat[c.id] || 0} subcategor{(subCountByCat[c.id] || 0) === 1 ? "y" : "ies"}</Text>
              <View style={styles.actions}>
                <Pressable onPress={() => openManage(c)} style={[btnStyles.ghost, { flex: 1 }]} testID={`category-manage-${c.id}`}>
                  <AdminIcon name="list-outline" size={13} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Manage</Text>
                </Pressable>
                <Pressable onPress={() => openEditCat(c)} style={[btnStyles.ghost, { flex: 1 }]} testID={`category-edit-${c.id}`}>
                  <AdminIcon name="create-outline" size={13} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => toggleCatStatus(c)} style={btnStyles.ghost} testID={`category-toggle-${c.id}`}>
                  <AdminIcon name={c.status === "active" ? "pause-outline" : "play-outline"} size={13} color={A.ink} />
                </Pressable>
                <Pressable onPress={() => setConfirmDel({ kind: "cat", id: c.id, name: c.name })} style={btnStyles.danger} testID={`category-delete-${c.id}`}>
                  <AdminIcon name="trash-outline" size={13} color={A.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Category modal */}
      <AdminModal visible={catModal} onClose={() => setCatModal(false)} title={catForm.id ? "Edit category" : "Add category"} testID="category-modal">
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Name</Text>
          <TextInput
            value={catForm.name}
            onChangeText={(v) => setCatForm({ ...catForm, name: v })}
            placeholder="Gates"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="category-form-name"
          />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Slug (optional)</Text>
          <TextInput
            value={catForm.slug}
            onChangeText={(v) => setCatForm({ ...catForm, slug: v })}
            placeholder="auto-generated from name"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="category-form-slug"
          />
        </View>
        <ImagePickerField
          value={catForm.image_path}
          onChange={(p) => setCatForm({ ...catForm, image_path: p })}
          scope={`categories/${catForm.name || "new"}`}
          label="Category image"
          testID="category-form-image"
        />
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setCatModal(false)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={saveCat} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="category-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={btnStyles.primaryText}>{catForm.id ? "Save" : "Create"}</Text>}
          </Pressable>
        </View>
      </AdminModal>

      {/* Manage subs modal */}
      <AdminModal visible={!!manageCat} onClose={() => setManageCat(null)} title={`Subcategories · ${manageCat?.name ?? ""}`} testID="subcategories-modal">
        <View style={{ gap: 8, marginBottom: 12 }}>
          {subs.filter((s) => s.category_id === manageCat?.id).map((s) => (
            <View key={s.id} style={styles.subRow} testID={`subcategory-row-${s.id}`}>
              <View style={styles.subThumb}>
                {s.image_path ? <Image source={{ uri: imageUrl(s.image_path) }} style={styles.subThumbImg} /> : <AdminIcon name="ellipse-outline" size={16} color={A.muted} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: A.ink }}>{s.name}</Text>
                <Text style={{ fontSize: 11, color: A.muted, textTransform: "capitalize" }}>{s.status}</Text>
              </View>
              <Pressable onPress={() => openEditSub(s)} style={btnStyles.ghost} testID={`subcategory-edit-${s.id}`}>
                <AdminIcon name="create-outline" size={12} color={A.ink} />
              </Pressable>
              <Pressable onPress={() => toggleSubStatus(s)} style={btnStyles.ghost} testID={`subcategory-toggle-${s.id}`}>
                <AdminIcon name={s.status === "active" ? "pause-outline" : "play-outline"} size={12} color={A.ink} />
              </Pressable>
              <Pressable onPress={() => setConfirmDel({ kind: "sub", id: s.id, name: s.name })} style={btnStyles.danger} testID={`subcategory-delete-${s.id}`}>
                <AdminIcon name="trash-outline" size={12} color={A.danger} />
              </Pressable>
            </View>
          ))}
          {subs.filter((s) => s.category_id === manageCat?.id).length === 0 && (
            <Text style={{ color: A.muted, fontSize: 12, textAlign: "center", padding: 12 }}>No subcategories yet.</Text>
          )}
        </View>
        <Pressable onPress={() => manageCat && openNewSub(manageCat.id)} style={btnStyles.primary} testID="subcategory-add-button">
          <AdminIcon name="add" size={14} color="#fff" />
          <Text style={btnStyles.primaryText}>Add subcategory</Text>
        </Pressable>
      </AdminModal>

      {/* Sub modal */}
      <AdminModal visible={subModal} onClose={() => setSubModal(false)} title={subForm.id ? "Edit subcategory" : "Add subcategory"} testID="subcategory-modal">
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Name</Text>
          <TextInput
            value={subForm.name}
            onChangeText={(v) => setSubForm({ ...subForm, name: v })}
            placeholder="Main Gate"
            placeholderTextColor={A.muted}
            style={inputStyles.input}
            testID="subcategory-form-name"
          />
        </View>
        <ImagePickerField
          value={subForm.image_path}
          onChange={(p) => setSubForm({ ...subForm, image_path: p })}
          scope={`subcategories/${subForm.name || "new"}`}
          label="Subcategory image"
          testID="subcategory-form-image"
        />
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setSubModal(false)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={saveSub} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="subcategory-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={btnStyles.primaryText}>{subForm.id ? "Save" : "Create"}</Text>}
          </Pressable>
        </View>
      </AdminModal>

      {/* Delete confirm */}
      <AdminModal visible={!!confirmDel} onClose={() => setConfirmDel(null)} title="Confirm delete" testID="confirm-delete-modal">
        <Text style={{ color: A.ink, fontSize: 14, marginBottom: 16 }}>
          Delete "{confirmDel?.name}"? This can't be undone.
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setConfirmDel(null)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={confirmDelete} style={btnStyles.danger} testID="confirm-delete-yes">
            <Text style={btnStyles.dangerText}>Delete</Text>
          </Pressable>
        </View>
      </AdminModal>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 20 },
  card: { minWidth: 240, padding: 14, flexGrow: 1, flexBasis: "22%" },
  visual: { height: 130, borderRadius: 12, backgroundColor: A.soft, alignItems: "center", justifyContent: "center", position: "relative", marginBottom: 12, overflow: "hidden" as any },
  visualImg: { position: "absolute" as any, top: 0, left: 0, right: 0, bottom: 0, width: "100%" as any, height: "100%" as any },
  statusPill: { position: "absolute", top: 8, left: 8, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: "#fff" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: "800", textTransform: "capitalize" },
  name: { fontSize: 15, fontWeight: "800", color: A.ink },
  meta: { fontSize: 12, color: A.muted, marginTop: 3 },
  actions: { flexDirection: "row", gap: 6, marginTop: 12, flexWrap: "wrap" },
  subRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderWidth: 1, borderColor: A.line, borderRadius: 12, backgroundColor: A.bg },
  subThumb: { width: 36, height: 36, borderRadius: 10, backgroundColor: A.soft, alignItems: "center", justifyContent: "center", overflow: "hidden" as any },
  subThumbImg: { width: "100%", height: "100%" },
});
