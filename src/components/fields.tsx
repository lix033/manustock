"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Package, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { computeLedger, stockOf } from "@/lib/ledger";
import { upsert, useData } from "@/lib/store";
import type { AccountId, Article, ArticleCategory, Contact, Line, Payment } from "@/lib/types";
import { ACCOUNTS, CATEGORIES, cn, matches, money, nowISO, sum, uid } from "@/lib/utils";
import { Badge, Button, Chips, Empty, Field, Input, MoneyInput, QtyStepper, SearchInput, Segmented, Sheet, useFeedback } from "./ui";
import { Thumb } from "./photos";
import { ArticleForm } from "./forms/article-form";

export function useLedger() {
  const db = useData();
  return useMemo(() => computeLedger(db), [db]);
}

// ---------------- Sélection d'article ----------------

export function ArticlePicker({
  open,
  onClose,
  onPick,
  mode,
  reserved,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (a: Article) => void;
  /** in : entrée en stock (achat, reprise) — out : sortie (vente, pièce) */
  mode: "in" | "out";
  /** Quantités déjà prises dans l'opération en cours d'édition (rendues disponibles) */
  reserved?: Record<string, number>;
}) {
  const db = useData();
  const ledger = useLedger();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"all" | ArticleCategory>("all");
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    return db.articles
      .filter((a) => !a.archived)
      .filter((a) => cat === "all" || a.category === cat)
      .filter((a) => matches(q, a.name, a.brand, a.model, a.imei))
      .map((a) => ({ a, qty: stockOf(ledger, a.id).qty + (reserved?.[a.id] ?? 0) }))
      .sort((x, y) => (mode === "out" ? Number(y.qty > 0) - Number(x.qty > 0) : 0) || x.a.name.localeCompare(y.a.name));
  }, [db.articles, cat, q, ledger, reserved, mode]);

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={mode === "in" ? "Choisir ou créer un article" : "Choisir un article en stock"}
        size="lg"
        footer={
          <Button block variant={mode === "in" ? "primary" : "secondary"} onClick={() => setCreating(true)}>
            <Plus className="h-5 w-5" /> Nouvel article
          </Button>
        }
      >
        <div className="space-y-3">
          <SearchInput value={q} onChange={setQ} placeholder="Nom, marque, modèle, IMEI…" />
          <Chips
            value={cat}
            onChange={setCat}
            options={[{ value: "all", label: "Tous" }, ...Object.entries(CATEGORIES).map(([value, label]) => ({ value: value as ArticleCategory, label }))]}
          />
          {list.length === 0 ? (
            <Empty icon={<Package className="h-8 w-8" />} title="Aucun article" text={q ? "Aucun résultat pour cette recherche." : "Créez votre premier article."} />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {list.map(({ a, qty }) => {
                const disabled = mode === "out" && qty <= 0;
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        onPick(a);
                        onClose();
                      }}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-slate-50 disabled:opacity-45 dark:active:bg-slate-800"
                    >
                      {a.photoIds[0] ? (
                        <Thumb id={a.photoIds[0]} className="pointer-events-none h-11 w-11 shrink-0" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-muted dark:bg-slate-800">
                          <Package className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{a.name}</p>
                        <p className="truncate text-xs text-muted">
                          {[CATEGORIES[a.category], a.imei && `IMEI …${a.imei.slice(-5)}`].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums">{money(a.sellPrice)}</p>
                        <p className={cn("text-xs font-medium", qty <= 0 ? "text-rose-600" : qty <= a.minStock ? "text-amber-600" : "text-muted")}>
                          {qty <= 0 ? "Rupture" : `${qty} en stock`}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Sheet>
      <ArticleForm
        open={creating}
        onClose={() => setCreating(false)}
        initialName={q}
        hideInitialStock={mode === "in"}
        onSaved={(a) => {
          setCreating(false);
          if (mode === "in" || a.initialQty > 0) {
            onPick(a);
            onClose();
          }
        }}
      />
    </>
  );
}

// ---------------- Lignes d'articles ----------------

export function LinesEditor({
  lines,
  onChange,
  mode,
  priceLabel,
  reserved,
  addLabel = "Ajouter un article",
  defaultPrice = "sell",
}: {
  defaultPrice?: "sell" | "cost";
  lines: Line[];
  onChange: (l: Line[]) => void;
  mode: "in" | "out";
  priceLabel: string;
  reserved?: Record<string, number>;
  addLabel?: string;
}) {
  const db = useData();
  const ledger = useLedger();
  const [picking, setPicking] = useState(false);
  const byId = useMemo(() => new Map(db.articles.map((a) => [a.id, a])), [db.articles]);

  const available = (articleId: string) => stockOf(ledger, articleId).qty + (reserved?.[articleId] ?? 0);

  function add(a: Article) {
    const existing = lines.find((l) => l.articleId === a.id);
    if (existing) {
      const max = mode === "out" ? available(a.id) : Infinity;
      onChange(lines.map((l) => (l.articleId === a.id ? { ...l, qty: Math.min(max, l.qty + 1) } : l)));
      return;
    }
    const st = stockOf(ledger, a.id);
    onChange([...lines, { articleId: a.id, qty: 1, unitPrice: mode === "out" ? (defaultPrice === "cost" ? st.avgCost : a.sellPrice) : st.avgCost || a.initialCost || 0 }]);
  }

  return (
    <div>
      <div className="space-y-2">
        {lines.map((l, i) => {
          const a = byId.get(l.articleId);
          const max = mode === "out" ? Math.max(l.qty, available(l.articleId)) : undefined;
          const cost = stockOf(ledger, l.articleId).avgCost;
          return (
            <div key={l.articleId} className="rounded-2xl border border-line bg-surface p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a?.name ?? "Article supprimé"}</p>
                  <p className="text-xs text-muted">
                    {mode === "out" ? `Dispo : ${available(l.articleId)} · Coût moyen ${money(cost)}` : `Stock actuel : ${stockOf(ledger, l.articleId).qty}`}
                  </p>
                </div>
                <button type="button" aria-label="Retirer" className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full text-muted active:bg-slate-100 dark:active:bg-slate-800" onClick={() => onChange(lines.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-end gap-2">
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-muted">Qté</span>
                  <QtyStepper value={l.qty} max={max} onChange={(qty) => onChange(lines.map((x, j) => (j === i ? { ...x, qty } : x)))} />
                </div>
                <div className="flex-1">
                  <span className="mb-1 block text-[11px] font-medium text-muted">{priceLabel}</span>
                  <MoneyInput value={l.unitPrice} onChange={(unitPrice) => onChange(lines.map((x, j) => (j === i ? { ...x, unitPrice } : x)))} className="[&_input]:h-10" />
                </div>
              </div>
              {mode === "out" && defaultPrice === "sell" && l.unitPrice > 0 && cost > 0 && l.unitPrice < cost && <p className="mt-1.5 text-xs font-medium text-rose-600">Attention : prix inférieur au coût d&apos;achat ({money(cost)})</p>}
              {l.qty > 1 && <p className="mt-1.5 text-right text-xs text-muted">Sous-total : {money(l.qty * l.unitPrice)}</p>}
            </div>
          );
        })}
      </div>
      <Button variant="secondary" block className="mt-2 border-dashed" onClick={() => setPicking(true)}>
        <Plus className="h-5 w-5" /> {addLabel}
      </Button>
      <ArticlePicker open={picking} onClose={() => setPicking(false)} onPick={add} mode={mode} reserved={reserved} />
    </div>
  );
}

export function reservedFrom(lines?: Line[]) {
  const r: Record<string, number> = {};
  for (const l of lines ?? []) r[l.articleId] = (r[l.articleId] ?? 0) + l.qty;
  return r;
}

// ---------------- Règlement ----------------

export type PayState = { mode: "full"; account: AccountId } | { mode: "custom"; amounts: Record<AccountId, number> };

export function initPay(payments: Payment[] | undefined, total: number, def: AccountId = "poche"): PayState {
  if (!payments) return { mode: "full", account: def };
  if (payments.length === 1 && Math.abs(payments[0].amount) === total && total > 0) return { mode: "full", account: payments[0].accountId };
  const amounts = { poche: 0, flooz: 0, tmoney: 0 } as Record<AccountId, number>;
  for (const p of payments) amounts[p.accountId] += Math.abs(p.amount);
  return { mode: "custom", amounts };
}

export function resolvePay(s: PayState, total: number, sign = 1): Payment[] {
  if (s.mode === "full") return total > 0 ? [{ accountId: s.account, amount: total * sign }] : [];
  return (Object.entries(s.amounts) as [AccountId, number][]).filter(([, v]) => v > 0).map(([accountId, v]) => ({ accountId, amount: v * sign }));
}

export function PaymentEditor({ value, onChange, total, label = "Règlement", creditLabel = "Reste à payer (crédit)" }: { value: PayState; onChange: (v: PayState) => void; total: number; label?: string; creditLabel?: string }) {
  const paidAmount = value.mode === "full" ? total : sum(Object.values(value.amounts), (x) => x);
  const rest = total - paidAmount;
  const tab = value.mode === "full" ? value.account : "custom";
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      <Segmented
        value={tab}
        onChange={(v) => {
          if (v === "custom") {
            if (value.mode === "custom") return;
            const amounts: Record<AccountId, number> = { poche: 0, flooz: 0, tmoney: 0 };
            amounts[value.account] = total;
            onChange({ mode: "custom", amounts });
          }
          else onChange({ mode: "full", account: v as AccountId });
        }}
        options={[...ACCOUNTS.map((a) => ({ value: a.id as AccountId | "custom", label: a.short })), { value: "custom", label: "Partiel" }]}
      />
      {value.mode === "custom" && (
        <div className="mt-3 space-y-2 rounded-2xl border border-line bg-surface p-3">
          {ACCOUNTS.map((a) => (
            <div key={a.id} className="flex items-center gap-3">
              <span className="flex w-24 items-center gap-2 text-sm font-medium">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
                {a.short}
              </span>
              <MoneyInput className="flex-1 [&_input]:h-10" value={value.amounts[a.id]} onChange={(v) => onChange({ mode: "custom", amounts: { ...value.amounts, [a.id]: v } })} />
            </div>
          ))}
          <p className="text-xs text-muted">Laissez tout à 0 si rien n&apos;est payé maintenant.</p>
        </div>
      )}
      {total > 0 && (
        <div className={cn("mt-2 flex justify-between rounded-xl px-3 py-2 text-sm font-semibold", rest > 0 ? "bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200" : rest < 0 ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-200" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200")}>
          <span>{rest > 0 ? creditLabel : rest < 0 ? "Trop perçu" : "Soldé"}</span>
          <span className="tabular-nums">{money(Math.abs(rest))}</span>
        </div>
      )}
    </div>
  );
}

// ---------------- Contact ----------------

export function ContactField({ kind, value, onChange, label }: { kind: Contact["kind"]; value?: string; onChange: (id?: string) => void; label?: string }) {
  const db = useData();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { toast } = useFeedback();
  const current = db.contacts.find((c) => c.id === value);
  const list = db.contacts.filter((c) => c.kind === kind && matches(q, c.name, c.phone));
  const noun = kind === "client" ? "client" : "fournisseur";

  function create() {
    if (!name.trim()) return toast("Indiquez un nom", "error");
    const c: Contact = { id: uid(), kind, name: name.trim(), phone: phone.trim() || undefined, createdAt: nowISO() };
    upsert("contacts", c);
    onChange(c.id);
    setCreating(false);
    setOpen(false);
    setName("");
    setPhone("");
  }

  return (
    <Field label={label ?? (kind === "client" ? "Client" : "Fournisseur")}>
      <button type="button" onClick={() => setOpen(true)} className="flex h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 text-left">
        <Users className="h-[18px] w-[18px] text-muted" />
        <span className={cn("flex-1 truncate", !current && "text-muted")}>{current ? `${current.name}${current.phone ? ` · ${current.phone}` : ""}` : kind === "client" ? "Client de passage" : "Non précisé"}</span>
        <ChevronRight className="h-4 w-4 text-muted" />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Choisir un ${noun}`}
        footer={
          creating ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setCreating(false)}>
                Annuler
              </Button>
              <Button onClick={create}>Enregistrer</Button>
            </div>
          ) : (
            <Button block onClick={() => { setCreating(true); setName(q); }}>
              <UserPlus className="h-5 w-5" /> Nouveau {noun}
            </Button>
          )
        }
      >
        {creating ? (
          <div className="space-y-3">
            <Field label="Nom">
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "client" ? "Ex : Kodjo A." : "Ex : Grossiste Assigamé"} />
            </Field>
            <Field label="Téléphone">
              <Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="90 00 00 00" />
            </Field>
          </div>
        ) : (
          <div className="space-y-3">
            <SearchInput value={q} onChange={setQ} placeholder="Nom ou téléphone…" />
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              <li>
                <button type="button" className="flex w-full items-center justify-between px-4 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800" onClick={() => { onChange(undefined); setOpen(false); }}>
                  <span className="text-muted">{kind === "client" ? "Client de passage" : "Non précisé"}</span>
                  {!value && <Badge className="bg-brand-100 text-brand-700">Choisi</Badge>}
                </button>
              </li>
              {list.map((c) => (
                <li key={c.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800" onClick={() => { onChange(c.id); setOpen(false); }}>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.name}</span>
                      {c.phone && <span className="block text-xs text-muted">{c.phone}</span>}
                    </span>
                    {value === c.id && <Badge className="bg-brand-100 text-brand-700">Choisi</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Sheet>
    </Field>
  );
}

export function TotalBar({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <div>
        <p className="text-xs font-medium text-muted">{label}</p>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
      <p className="text-2xl font-extrabold tabular-nums">{money(value)}</p>
    </div>
  );
}
