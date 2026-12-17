import type { AccountId, ArticleCategory, ArticleCondition, RepairStatus, Role } from "./types";

/** Identifiant unique. Fonctionne aussi hors contexte sécurisé (http sur le réseau local). */
export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" && globalThis.isSecureContext) {
    return crypto.randomUUID();
  }
  const rnd = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${Date.now().toString(16)}-${rnd(4)}-${rnd(4)}-${rnd(12)}`;
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export function money(n: number, withUnit = true) {
  const v = nf.format(Math.round(n || 0)).replace(/ | /g, " ");
  return withUnit ? `${v} F` : v;
}

export function num(n: number) {
  return nf.format(n || 0).replace(/ | /g, " ");
}

/** Lit un montant saisi ("12 500", "12.500", "12500") */
export function parseAmount(v: string): number {
  const cleaned = v.replace(/[^\d-]/g, "");
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
}

export function sum<T>(arr: T[], f: (x: T) => number) {
  let s = 0;
  for (const x of arr) s += f(x) || 0;
  return s;
}

// ---------- Dates ----------

export function nowISO() {
  return new Date().toISOString();
}

/** Valeur pour <input type="datetime-local"> */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(v: string) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? nowISO() : d.toISOString();
}

const dfDay = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });
const dfFull = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const dfTime = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function fmtDate(iso: string) {
  return dfFull.format(new Date(iso));
}

export function fmtShort(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (sameDay(d, today)) return `Auj. ${dfTime.format(d)}`;
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return `Hier ${dfTime.format(d)}`;
  return dfDay.format(d);
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export type PeriodKind = "jour" | "mois" | "annee";

export function periodRange(kind: PeriodKind, anchor: Date): { start: Date; end: Date; label: string } {
  const a = new Date(anchor);
  if (kind === "jour") {
    const start = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const label = new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(start);
    return { start, end, label };
  }
  if (kind === "mois") {
    const start = new Date(a.getFullYear(), a.getMonth(), 1);
    const end = new Date(a.getFullYear(), a.getMonth() + 1, 1);
    const label = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(start);
    return { start, end, label };
  }
  const start = new Date(a.getFullYear(), 0, 1);
  const end = new Date(a.getFullYear() + 1, 0, 1);
  return { start, end, label: String(a.getFullYear()) };
}

export function shiftAnchor(kind: PeriodKind, anchor: Date, dir: number) {
  const d = new Date(anchor);
  if (kind === "jour") d.setDate(d.getDate() + dir);
  else if (kind === "mois") d.setMonth(d.getMonth() + dir, 1);
  else d.setFullYear(d.getFullYear() + dir);
  return d;
}

export function inRange(iso: string, start: Date, end: Date) {
  const t = new Date(iso).getTime();
  return t >= start.getTime() && t < end.getTime();
}

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function matches(q: string, ...fields: (string | undefined)[]) {
  if (!q.trim()) return true;
  const nq = normalize(q.trim());
  return fields.some((f) => f && normalize(f).includes(nq));
}

// ---------- Libellés ----------

export const ACCOUNTS: { id: AccountId; label: string; short: string; color: string }[] = [
  { id: "poche", label: "Poche (espèces)", short: "Poche", color: "#16a34a" },
  { id: "flooz", label: "Flooz", short: "Flooz", color: "#2563eb" },
  { id: "tmoney", label: "T-Money", short: "T-Money", color: "#eab308" },
];

export const accountLabel = (id: AccountId) => ACCOUNTS.find((a) => a.id === id)?.short ?? id;
export const accountColor = (id: AccountId) => ACCOUNTS.find((a) => a.id === id)?.color ?? "#64748b";

export const CATEGORIES: Record<ArticleCategory, string> = {
  telephone: "Téléphone",
  accessoire: "Accessoire",
  piece: "Pièce détachée",
  autre: "Autre",
};

export const CONDITIONS: Record<ArticleCondition, string> = {
  neuf: "Neuf",
  occasion: "Occasion",
  reconditionne: "Reconditionné",
};

export const ROLES: Record<Role, string> = {
  admin: "Gérant",
  vendeur: "Vendeur",
  technicien: "Technicien",
};

export const REPAIR_STATUS: Record<RepairStatus, { label: string; cls: string }> = {
  recu: { label: "Reçu", cls: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  en_cours: { label: "En cours", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" },
  termine: { label: "Terminé", cls: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200" },
  livre: { label: "Livré", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" },
  annule: { label: "Annulé", cls: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" },
};

export const EXPENSE_CATEGORIES = [
  "Loyer",
  "Électricité",
  "Transport",
  "Crédit / Internet",
  "Repas",
  "Salaire",
  "Fournitures",
  "Taxes",
  "Autre",
];

export const MEMBER_COLORS = ["#0f766e", "#7c3aed", "#ea580c", "#db2777", "#2563eb"];

export const MAX_MEMBERS = 3;
