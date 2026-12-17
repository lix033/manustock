"use client";

import { useSyncExternalStore } from "react";
import type { DB, Member } from "./types";

const DB_KEY = "manustock:db";
const SESSION_KEY = "manustock:session";

export function emptyDB(): DB {
  return {
    version: 1,
    settings: {
      shopName: "Manu Stock",
      currency: "FCFA",
      initialBalances: { poche: 0, flooz: 0, tmoney: 0 },
      autoLockMinutes: 15,
    },
    members: [],
    articles: [],
    contacts: [],
    purchases: [],
    sales: [],
    repairs: [],
    deals: [],
    cash: [],
    counts: [],
  };
}

/** Complète un objet lu (ancienne version, import) avec les champs manquants */
export function migrate(raw: unknown): DB {
  const base = emptyDB();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<DB>;
  return {
    ...base,
    ...r,
    version: 1,
    settings: {
      ...base.settings,
      ...(r.settings ?? {}),
      initialBalances: { ...base.settings.initialBalances, ...(r.settings?.initialBalances ?? {}) },
    },
    members: r.members ?? [],
    articles: r.articles ?? [],
    contacts: r.contacts ?? [],
    purchases: r.purchases ?? [],
    sales: r.sales ?? [],
    repairs: r.repairs ?? [],
    deals: r.deals ?? [],
    cash: r.cash ?? [],
    counts: r.counts ?? [],
  };
}

// ---------------- Base de données ----------------

let db: DB | null = null;
const listeners = new Set<() => void>();
let lastError: string | null = null;

function load(): DB {
  if (db) return db;
  try {
    const raw = localStorage.getItem(DB_KEY);
    db = raw ? migrate(JSON.parse(raw)) : emptyDB();
  } catch {
    db = emptyDB();
  }
  return db;
}

function emit() {
  for (const l of listeners) l();
}

function persist(next: DB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(next));
    lastError = null;
  } catch (e) {
    lastError =
      e instanceof DOMException && e.name === "QuotaExceededError"
        ? "Mémoire du téléphone pleine : exportez une sauvegarde et supprimez d'anciennes photos."
        : "Impossible d'enregistrer les données.";
    throw new Error(lastError);
  }
}

export function getDB(): DB {
  return load();
}

/** Applique une modification de façon immuable puis enregistre. */
export function updateDB(fn: (d: DB) => DB) {
  const next = fn(load());
  persist(next);
  db = next;
  emit();
}

export function replaceDB(next: DB) {
  persist(next);
  db = next;
  emit();
}

export function getLastError() {
  return lastError;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === DB_KEY) {
      db = null; // un autre onglet a modifié la base
      cb();
    }
    if (e.key === SESSION_KEY) {
      session = undefined;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Renvoie null côté serveur et pendant l'hydratation, la base ensuite. */
export function useDB(): DB | null {
  return useSyncExternalStore(subscribe, getDB, () => null);
}

/** Variante pour les composants rendus seulement quand la base est chargée. */
export function useData(): DB {
  const d = useDB();
  return d ?? emptyDB();
}

// ---------------- Session (membre connecté) ----------------

interface Session {
  memberId: string;
  at: number;
}

let session: Session | null | undefined;

function loadSession(): Session | null {
  if (session !== undefined) return session;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    session = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    session = null;
  }
  return session;
}

export function login(memberId: string) {
  session = { memberId, at: Date.now() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  emit();
}

export function logout() {
  session = null;
  localStorage.removeItem(SESSION_KEY);
  emit();
}

export function touchSession() {
  const s = loadSession();
  if (!s) return;
  const now = Date.now();
  if (now - s.at < 30_000) return; // évite d'écrire à chaque clic
  session = { ...s, at: now };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function sessionExpired(minutes: number) {
  const s = loadSession();
  if (!s || minutes <= 0) return false;
  return Date.now() - s.at > minutes * 60_000;
}

function getSessionId() {
  return loadSession()?.memberId ?? "";
}

export function useSessionMemberId(): string | null {
  return useSyncExternalStore(subscribe, getSessionId, () => null);
}

export function useCurrentMember(): Member | null {
  const d = useDB();
  const id = useSessionMemberId();
  if (!d || !id) return null;
  return d.members.find((m) => m.id === id && m.active) ?? null;
}

// ---------------- Helpers de collection ----------------

type Collection = "articles" | "contacts" | "purchases" | "sales" | "repairs" | "deals" | "cash" | "counts" | "members";

export function upsert<K extends Collection>(col: K, item: DB[K][number]) {
  updateDB((d) => {
    const list = d[col] as unknown as { id: string }[];
    const it = item as unknown as { id: string };
    const exists = list.some((x) => x.id === it.id);
    const next = exists ? list.map((x) => (x.id === it.id ? it : x)) : [it, ...list];
    return { ...d, [col]: next };
  });
}

export function remove<K extends Collection>(col: K, id: string) {
  updateDB((d) => {
    const list = d[col] as unknown as { id: string }[];
    return { ...d, [col]: list.filter((x) => x.id !== id) };
  });
}
