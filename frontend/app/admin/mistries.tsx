import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import {
  A, API_BASE, AdminIcon, AdminModal, btnStyles, cardStyles, ImagePickerField, inputStyles, showAdminToast,
} from "@/src/admin/ui";
import { imageUrl } from "@/src/lib/uploads";

type Mistry = { id: string; name: string; phone: string; address: string; avatar_path?: string | null; status: string };

const emptyForm = { id: "", name: "", phone: "", address: "", avatar_path: null as string | null };

export default function MistriesPage() {
  const [rows, setRows] = useState<Mistry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<Mistry | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/mistries`);
      setRows(await res.json());
    } catch { showAdminToast("Load failed", "err"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(emptyForm); setModalOpen(true); };
  const openEdit = (m: Mistry) => {
    setForm({ id: m.id, name: m.name, phone: m.phone, address: m.address, avatar_path: m.avatar_path || null });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.phone.trim()) { showAdminToast("Name and phone required", "err"); return; }
    try {
      setSaving(true);
      const url = form.id ? `${API_BASE}/mistries/${form.id}` : `${API_BASE}/mistries`;
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), avatar_path: form.avatar_path }),
      });
      if (!res.ok) throw new Error();
      showAdminToast(form.id ? "Mistry updated" : "Mistry added");
      setModalOpen(false);
      await load();
    } catch { showAdminToast("Save failed", "err"); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (m: Mistry) => {
    try {
      const res = await fetch(`${API_BASE}/mistries/${m.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: m.status === "active" ? "inactive" : "active" }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch { showAdminToast("Update failed", "err"); }
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    try {
      const res = await fetch(`${API_BASE}/mistries/${confirmDel.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showAdminToast("Mistry removed");
      setConfirmDel(null);
      await load();
    } catch { showAdminToast("Delete failed", "err"); }
  };

  return (
    <View testID="mistries-page">
      <View style={cardStyles.rowHead}>
        <Text style={cardStyles.sectionSub}>Mistry (retail partner) profiles that sign in on the mobile app.</Text>
        <Pressable onPress={openNew} style={btnStyles.primary} testID="mistries-new-button">
          <AdminIcon name="add" size={16} color="#fff" />
          <Text style={btnStyles.primaryText}>Add mistry</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ padding: 40, alignItems: "center" }}><ActivityIndicator color={A.green} /></View>
      ) : rows.length === 0 ? (
        <View style={[cardStyles.panel, { padding: 40, alignItems: "center" }]} testID="mistries-empty">
          <AdminIcon name="person-outline" size={32} color={A.muted} />
          <Text style={{ color: A.muted, marginTop: 12 }}>No mistries yet.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {rows.map((m) => (
            <View key={m.id} style={[cardStyles.panel, styles.card]} testID={`mistry-card-${m.id}`}>
              <View style={styles.cardHead}>
                <View style={styles.avatar}>
                  {m.avatar_path ? <Image source={{ uri: imageUrl(m.avatar_path) }} style={styles.avatarImg} /> : <AdminIcon name="person-outline" size={18} color={A.green} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{m.name}</Text>
                  <Text style={styles.meta}>{m.phone}</Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: m.status === "active" ? "#E8F5E9" : A.soft }]}>
                  <View style={[styles.dot, { backgroundColor: m.status === "active" ? "#2E7D32" : A.muted }]} />
                  <Text style={[styles.statusText, { color: m.status === "active" ? "#2E7D32" : A.muted }]}>{m.status}</Text>
                </View>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Address</Text>
                <Text style={styles.sectionValue}>{m.address || "—"}</Text>
              </View>
              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(m)} style={[btnStyles.ghost, { flex: 1 }]} testID={`mistry-edit-${m.id}`}>
                  <AdminIcon name="create-outline" size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => toggleStatus(m)} style={[btnStyles.ghost, { flex: 1 }]} testID={`mistry-toggle-${m.id}`}>
                  <AdminIcon name={m.status === "active" ? "pause-outline" : "play-outline"} size={14} color={A.ink} />
                  <Text style={btnStyles.ghostText}>{m.status === "active" ? "Pause" : "Activate"}</Text>
                </Pressable>
                <Pressable onPress={() => setConfirmDel(m)} style={btnStyles.danger} testID={`mistry-delete-${m.id}`}>
                  <AdminIcon name="trash-outline" size={14} color={A.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      <AdminModal visible={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? "Edit mistry" : "Add mistry"} testID="mistries-modal">
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Name</Text>
          <TextInput value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Rajesh Kumar" placeholderTextColor={A.muted} style={inputStyles.input} testID="mistry-form-name" />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Phone</Text>
          <TextInput value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="+91 98765 43210" placeholderTextColor={A.muted} style={inputStyles.input} testID="mistry-form-phone" />
        </View>
        <View style={inputStyles.field}>
          <Text style={inputStyles.label}>Address</Text>
          <TextInput value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} placeholder="Kolkata, West Bengal" placeholderTextColor={A.muted} style={inputStyles.input} testID="mistry-form-address" />
        </View>
        <ImagePickerField value={form.avatar_path} onChange={(p) => setForm({ ...form, avatar_path: p })} scope="mistries" label="Profile photo" testID="mistry-form-avatar" />
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setModalOpen(false)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={save} disabled={saving} style={[btnStyles.primary, saving && { opacity: 0.6 }]} testID="mistry-form-save">
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={btnStyles.primaryText}>{form.id ? "Save" : "Create"}</Text>}
          </Pressable>
        </View>
      </AdminModal>

      <AdminModal visible={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete mistry" testID="mistry-delete-modal">
        <Text style={{ color: A.ink, fontSize: 14, marginBottom: 16 }}>Delete "{confirmDel?.name}"? This can't be undone.</Text>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <Pressable onPress={() => setConfirmDel(null)} style={btnStyles.ghost}><Text style={btnStyles.ghostText}>Cancel</Text></Pressable>
          <Pressable onPress={doDelete} style={btnStyles.danger} testID="mistry-delete-confirm"><Text style={btnStyles.dangerText}>Delete</Text></Pressable>
        </View>
      </AdminModal>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 20 },
  card: { minWidth: 300, padding: 20, flexGrow: 1, flexBasis: "30%" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: A.greenSoft, alignItems: "center", justifyContent: "center", overflow: "hidden" as any },
  avatarImg: { width: "100%", height: "100%" },
  name: { fontSize: 15, fontWeight: "800", color: A.ink },
  meta: { fontSize: 12, color: A.muted, marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: "800", textTransform: "capitalize" },
  section: { marginTop: 12 },
  sectionLabel: { fontSize: 10, fontWeight: "800", color: A.muted, letterSpacing: 0.4, textTransform: "uppercase" },
  sectionValue: { fontSize: 13, color: A.ink, marginTop: 4, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
});
