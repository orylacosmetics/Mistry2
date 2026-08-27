import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

const API_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
export const FILE_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api/files`;

export function imageUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  return `${FILE_BASE}/${path}`;
}

export async function pickImageFromLibrary(): Promise<{ uri: string; name: string; type: string } | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
    allowsEditing: false,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const uri = asset.uri;
  const nameFromUri = uri.split("/").pop() || `image-${Date.now()}.jpg`;
  const mime = asset.mimeType || (nameFromUri.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg");
  return { uri, name: nameFromUri, type: mime };
}

export async function uploadImage(
  picked: { uri: string; name: string; type: string },
  scope: string = "misc",
): Promise<{ path: string; size: number; content_type: string }> {
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(picked.uri)).blob();
    form.append("file", blob, picked.name);
  } else {
    form.append("file", { uri: picked.uri, name: picked.name, type: picked.type } as any);
  }
  form.append("scope", scope);
  const res = await fetch(`${API_BASE}/upload`, {
    method: "POST",
    body: form,
    // Do NOT set Content-Type — the runtime adds the multipart boundary.
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Upload failed (${res.status})`);
  }
  return res.json();
}

export async function pickAndUpload(scope: string = "misc"): Promise<{ path: string } | null> {
  const picked = await pickImageFromLibrary();
  if (!picked) return null;
  return await uploadImage(picked, scope);
}
