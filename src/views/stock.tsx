"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Archive, ArchiveRestore, Package, Pencil, Plus, Trash2 } from "lucide-react";
import type { MoveType } from "@/lib/ledger";
import { stockOf } from "@/lib/ledger";
import { deletePhotos } from "@/lib/photos";
import { remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { Article, ArticleCategory } from "@/lib/types";
import { CATEGORIES, CONDITIONS, cn, fmtShort, matches, money, sum } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { useLedger } from "@/components/fields";
import { useOpenForm, type FormReq } from "@/components/forms-provider";
import { PhotoStrip, Thumb } from "@/components/photos";
import { Badge, Button, Chips, Empty, Row, SearchInput, SectionTitle, Sheet, useFeedback } from "@/components/ui";

type Filter = "tous" | "dispo" | "bas" | "rupture" | "archives";

const MOVE_LABEL: Record<MoveType, string> = {
  initial: "Stock initial",
  achat: "Achat",
  vente: "Vente",
  reparation: "Pièce utilisée (réparation)",
  deal_in: "Reprise (deal)",
  deal_out: "Cédé (deal)",
  inventaire: "Ajustement d'inventaire",
};

export function StockView() {
  const params = useSearchParams();
  const db = useData();
  const ledger = useLedger();
  const openForm = useOpenForm();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"all" | ArticleCategory>("all");
  const [filter, setFilter] = useState<Filter>(params.get("filtre") === "bas" ? "bas" : "tous");
  const [detail, setDetail] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      db.articles
        .map((a) => ({ a, s: stockOf(ledger, a.id) }))
        .filter(({ a }) => (filter === "archives" ? a.archived : !a.archived))
        .filter(({ a }) => cat === "all" || a.category === cat)
        .filter(({ a, s }) => {
          if (filter === "dispo") return s.qty > 0;
          if (filter === "bas") return s.qty <= a.minStock && s.qty > 0;
          if (filter === "rupture") return s.qty <= 0;
          return true;
        })
        .filter(({ a }) => matches(q, a.name, a.brand, a.model, a.imei, a.note))
        .sort((x, y) => x.a.name.localeCompare(y.a.name)),
    [db.articles, ledger, filter, cat, q],
  );

  const active = db.articles.filter((a) => !a.archived);
  const totalValue = sum(active, (a) => stockOf(ledger, a.id).value);
  const totalUnits = sum(active, (a) => Math.max(0, stockOf(ledger, a.id).qty));

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle={`${totalUnits} unités · valeur ${money(totalValue)}`}
        actions={
          <span className="hidden md:block">
            <Button size="sm" onClick={() => openForm({ kind: "article" })}>
              <Plus className="h-4 w-4" /> Article
            </Button>
          </span>
        }
      />
      <Page>
        <div className="space-y-3">
          <SearchInput value={q} onChange={setQ} placeholder="Nom, marque, modèle, IMEI…" />
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              { value: "tous", label: "Tous" },
              { value: "dispo", label: "Disponibles" },
              { value: "bas", label: "Stock bas" },
              { value: "rupture", label: "Rupture" },
              { value: "archives", label: "Archivés" },
            ]}
          />
          <Chips value={cat} onChange={setCat} options={[{ value: "all", label: "Toutes catégories" }, ...Object.entries(CATEGORIES).map(([value, label]) => ({ value: value as ArticleCategory, label }))]} />
        </div>

        <div className="mt-4">
          {rows.length === 0 ? (
            <Empty
              icon={<Package className="h-8 w-8" />}
              title={db.articles.length ? "Aucun article ici" : "Votre stock est vide"}
              text={db.articles.length ? "Modifiez la recherche ou les filtres." : "Ajoutez les articles déjà en boutique, ou enregistrez un achat."}
              action={
                <Button onClick={() => openForm({ kind: "article" })}>
                  <Plus className="h-5 w-5" /> Ajouter un article
                </Button>
              }
            />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map(({ a, s }) => (
                <button key={a.id} type="button" onClick={() => setDetail(a.id)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 text-left transition active:scale-[0.99]">
                  {a.photoIds[0] ? (
                    <Thumb id={a.photoIds[0]} className="pointer-events-none h-14 w-14 shrink-0" />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-muted dark:bg-slate-800">
                      <Package className="h-6 w-6" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{a.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {CATEGORIES[a.category]} · {CONDITIONS[a.condition]}
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold tabular-nums">{money(a.sellPrice)}</span>
                  </span>
                  <span
                    className={cn(
                      "flex h-11 min-w-11 flex-col items-center justify-center rounded-xl px-2 text-center",
                      s.qty <= 0 ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : s.qty <= a.minStock ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
                    )}
                  >
                    <span className="text-lg font-extrabold leading-none tabular-nums">{s.qty}</span>
                    <span className="text-[9px] font-semibold uppercase">stock</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" onClick={() => openForm({ kind: "article" })} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-12 items-center gap-2 rounded-full bg-slate-900 px-5 font-semibold text-white shadow-xl active:scale-95 md:hidden dark:bg-slate-100 dark:text-slate-900">
          <Plus className="h-5 w-5" /> Article
        </button>
      </Page>
      {detail && <ArticleDetail id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

function ArticleDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const db = useData();
  const ledger = useLedger();
  const me = useCurrentMember();
  const openForm = useOpenForm();
  const { confirm, toast } = useFeedback();
  const a = db.articles.find((x) => x.id === id);
  const moves = useMemo(() => ledger.moves.filter((m) => m.articleId === id).reverse(), [ledger, id]);
  if (!a) return null;
  const s = stockOf(ledger, a.id);
  const unitMargin = a.sellPrice - s.avgCost;
  const usedInOps = moves.some((m) => m.type !== "initial");
  const isAdmin = me?.role === "admin";

  const reqFor = (type: MoveType, refId: string): FormReq | null => {
    if (type === "achat") return { kind: "purchase", id: refId };
    if (type === "vente") return { kind: "sale", id: refId };
    if (type === "reparation") return { kind: "repair", id: refId };
    if (type === "deal_in" || type === "deal_out") return { kind: "deal", id: refId };
    return null;
  };

  async function del(article: Article) {
    if (usedInOps) {
      if (await confirm({ title: "Archiver l'article ?", text: "Il est utilisé dans des opérations : il sera masqué mais l'historique est conservé.", confirm: "Archiver" })) {
        upsert("articles", { ...article, archived: true });
        toast("Article archivé");
        onClose();
      }
      return;
    }
    if (await confirm({ title: "Supprimer l'article ?", text: "Cette action est définitive.", confirm: "Supprimer", danger: true })) {
      remove("articles", article.id);
      deletePhotos(article.photoIds).catch(() => {});
      toast("Article supprimé");
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={a.name}
      size="lg"
      footer={
        <div className="flex gap-2">
          {isAdmin && (
            <Button variant="secondary" onClick={() => (a.archived ? (upsert("articles", { ...a, archived: false }), toast("Article restauré")) : del(a))} aria-label={a.archived ? "Restaurer" : "Supprimer ou archiver"}>
              {a.archived ? <ArchiveRestore className="h-5 w-5" /> : usedInOps ? <Archive className="h-5 w-5" /> : <Trash2 className="h-5 w-5 text-rose-600" />}
            </Button>
          )}
          <Button block className="flex-1" onClick={() => openForm({ kind: "article", id: a.id })}>
            <Pencil className="h-4 w-4" /> Modifier
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <PhotoStrip ids={a.photoIds} size="h-28 w-28" />
        <div className="flex flex-wrap gap-1.5">
          <Badge>{CATEGORIES[a.category]}</Badge>
          <Badge>{CONDITIONS[a.condition]}</Badge>
          {a.brand && <Badge>{a.brand}</Badge>}
          {a.model && <Badge>{a.model}</Badge>}
          {a.archived && <Badge className="bg-rose-100 text-rose-700">Archivé</Badge>}
        </div>
        {a.imei && <p className="text-sm text-muted">IMEI : <span className="font-mono text-foreground">{a.imei}</span></p>}

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-xs text-muted">En stock</p>
            <p className={cn("text-2xl font-extrabold tabular-nums", s.qty <= 0 && "text-rose-600")}>{s.qty}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-xs text-muted">Entrées</p>
            <p className="text-2xl font-extrabold tabular-nums">{s.in}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-xs text-muted">Sorties</p>
            <p className="text-2xl font-extrabold tabular-nums">{s.out}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-3">
          <Row label="Prix de vente" value={money(a.sellPrice)} />
          <Row label="Coût moyen d'achat (CUMP)" value={money(s.avgCost)} />
          <Row label="Marge unitaire" value={money(unitMargin)} className={unitMargin < 0 ? "text-rose-600" : ""} />
          <Row label="Valeur du stock" value={money(s.value)} strong />
          <Row label="Alerte si stock ≤" value={a.minStock} />
        </div>
        {a.note && <p className="whitespace-pre-wrap rounded-2xl bg-surface p-3 text-sm">{a.note}</p>}

        <SectionTitle>Historique des mouvements</SectionTitle>
        {moves.length === 0 ? (
          <p className="text-sm text-muted">Aucun mouvement.</p>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {moves.map((m, i) => {
              const req = reqFor(m.type, m.refId);
              return (
                <button
                  key={`${m.refId}-${i}`}
                  type="button"
                  disabled={!req}
                  onClick={() => req && openForm(req)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-slate-50 disabled:active:bg-transparent dark:active:bg-slate-800"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{MOVE_LABEL[m.type]}</span>
                    <span className="block text-xs text-muted">
                      {fmtShort(m.date)}
                      {m.unitPrice ? ` · ${money(m.unitPrice)} / u` : ""}
                    </span>
                  </span>
                  <span className={cn("font-bold tabular-nums", m.qty > 0 ? "text-emerald-600" : "text-rose-600")}>
                    {m.qty > 0 ? "+" : ""}
                    {m.qty}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Sheet>
  );
}
