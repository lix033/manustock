"use client";

import { getDB, migrate, replaceDB } from "./store";
import { allPhotoKeys, blobToDataURL, dataURLToBlob, getPhoto, putPhoto } from "./photos";
import type { DB } from "./types";

interface BackupFile {
  app: "manustock";
  exportedAt: string;
  db: DB;
  photos?: Record<string, string>;
}

function usedPhotoIds(db: DB) {
  const ids = new Set<string>();
  const add = (x: { photoIds?: string[] }) => x.photoIds?.forEach((id) => ids.add(id));
  db.articles.forEach(add);
  db.purchases.forEach(add);
  db.sales.forEach(add);
  db.repairs.forEach(add);
  db.deals.forEach(add);
  return ids;
}

export async function exportBackup(withPhotos: boolean) {
  const db = getDB();
  const file: BackupFile = { app: "manustock", exportedAt: new Date().toISOString(), db };
  if (withPhotos) {
    file.photos = {};
    for (const id of usedPhotoIds(db)) {
      const blob = await getPhoto(id);
      if (blob) file.photos[id] = await blobToDataURL(blob);
    }
  }
  const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const name = `manustock-sauvegarde-${stamp}.json`;

  // Sur téléphone, le partage natif permet d'envoyer la sauvegarde par WhatsApp, Drive…
  const shareFile = new File([blob], name, { type: "application/json" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [shareFile] })) {
    try {
      await navigator.share({ files: [shareFile], title: "Sauvegarde Manu Stock" });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function importBackup(file: File) {
  const text = await file.text();
  let parsed: BackupFile;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Fichier illisible.");
  }
  if (parsed?.app !== "manustock" || !parsed.db) throw new Error("Ce fichier n'est pas une sauvegarde Manu Stock.");
  const db = migrate(parsed.db);
  if (parsed.photos) {
    for (const [id, data] of Object.entries(parsed.photos)) {
      await putPhoto(await dataURLToBlob(data), id);
    }
  }
  replaceDB(db);
}

export async function storageEstimate() {
  const photos = (await allPhotoKeys().catch(() => [])).length;
  let used = 0;
  let quota = 0;
  if (navigator.storage?.estimate) {
    const e = await navigator.storage.estimate();
    used = e.usage ?? 0;
    quota = e.quota ?? 0;
  }
  const local = (localStorage.getItem("manustock:db") ?? "").length * 2;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  return { photos, used, quota, local, persisted };
}

export async function requestPersistence() {
  if (navigator.storage?.persist) return navigator.storage.persist();
  return false;
}
