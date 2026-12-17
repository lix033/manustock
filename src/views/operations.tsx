"use client";

import { useMemo, useState } from "react";
import { Handshake, Plus, ShoppingBag, ShoppingCart, Wrench } from "lucide-react";
import { activity, type ActivityItem } from "@/lib/activity";
import { paid, purchaseTotal, saleTotal } from "@/lib/ledger";
import { useData } from "@/lib/store";
import type { RepairStatus } from "@/lib/types";
import { REPAIR_STATUS, cn, matches, money, sum } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { useOpenForm, type FormReq } from "@/components/forms-provider";
import { ActivityList, ActivityRow } from "@/components/lists";
import { Badge, Button, Chips, Empty, SearchInput } from "@/components/ui";

type Range = "jour" | "semaine" | "mois" | "tout";
const RANGES: { value: Range; label: string }[] = [
  { value: "jour", label: "Aujourd'hui" },
  { value: "semaine", label: "7 jours" },
  { value: "mois", label: "Ce mois" },
  { value: "tout", label: "Tout" },
];

function rangeStart(r: Range) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (r === "semaine") d.setDate(d.getDate() - 6);
  if (r === "mois") d.setDate(1);
  if (r === "tout") return 0;
  return d.getTime();
}

interface Config {
  title: string;
  kind: ActivityItem["kind"];
  newReq: FormReq;
  newLabel: string;
  icon: typeof Plus;
  emptyText: string;
  totalLabel: string;
  emptyTitle: string;
}

const CONFIGS: Record<"ventes" | "achats" | "reparations" | "deals", Config> = {
  ventes: { title: "Ventes", kind: "vente", newReq: { kind: "sale" }, newLabel: "Vente", icon: ShoppingCart, emptyText: "Enregistrez une vente avec le bouton ci-dessous.", totalLabel: "Chiffre d'affaires", emptyTitle: "Aucune vente" },
  achats: { title: "Achats", kind: "achat", newReq: { kind: "purchase" }, newLabel: "Achat", icon: ShoppingBag, emptyText: "Chaque achat fait entrer les articles en stock.", totalLabel: "Total des achats", emptyTitle: "Aucun achat" },
  reparations: { title: "Réparations", kind: "reparation", newReq: { kind: "repair" }, newLabel: "Réparation", icon: Wrench, emptyText: "Enregistrez les appareils déposés par vos clients.", totalLabel: "Montant des services", emptyTitle: "Aucune réparation" },
  deals: { title: "Deals", kind: "deal", newReq: { kind: "deal" }, newLabel: "Deal", icon: Handshake, emptyText: "Échanges de téléphones et commissions.", totalLabel: "Montant des deals", emptyTitle: "Aucun deal" },
};

export function OperationsView({ type }: { type: keyof typeof CONFIGS }) {
  const cfg = CONFIGS[type];
  const db = useData();
  const openForm = useOpenForm();
  const [range, setRange] = useState<Range>(type === "reparations" ? "tout" : "mois");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"actives" | RepairStatus | "toutes">("actives");

  const repairById = useMemo(() => new Map(db.repairs.map((r) => [r.id, r])), [db.repairs]);
  const all = useMemo(() => activity(db).filter((a) => a.kind === cfg.kind), [db, cfg.kind]);
  const items = useMemo(() => {
    const start = rangeStart(range);
    return all.filter((a) => {
      if (new Date(a.date).getTime() < start) return false;
      if (type === "reparations") {
        const r = repairById.get(a.key);
        if (status === "actives" && r && !["recu", "en_cours", "termine"].includes(r.status)) return false;
        if (status !== "actives" && status !== "toutes" && r?.status !== status) return false;
        return matches(q, a.title, a.subtitle, r?.imei, db.contacts.find((c) => c.id === r?.contactId)?.name);
      }
      return matches(q, a.title, a.subtitle);
    });
  }, [all, range, q, type, status, repairById, db.contacts]);

  const total = sum(items, (i) => (i.sign === 0 && type !== "deals" ? 0 : i.amount));

  // Reste à payer par opération (ventes, achats, réparations)
  const dueOf = (id: string) => {
    if (type === "ventes") {
      const s = db.sales.find((x) => x.id === id);
      return s ? saleTotal(s) - paid(s.payments) : 0;
    }
    if (type === "achats") {
      const p = db.purchases.find((x) => x.id === id);
      return p ? purchaseTotal(p) - paid(p.payments) : 0;
    }
    if (type === "reparations") {
      const r = repairById.get(id);
      return r && r.status !== "annule" ? r.price - paid(r.payments) : 0;
    }
    return 0;
  };

  return (
    <>
      <PageHeader
        title={cfg.title}
        subtitle={`${items.length} opération${items.length > 1 ? "s" : ""} · ${money(total)}`}
        actions={
          <span className="hidden md:block">
            <Button size="sm" onClick={() => openForm(cfg.newReq)}>
              <Plus className="h-4 w-4" /> {cfg.newLabel}
            </Button>
          </span>
        }
      />
      <Page>
        <div className="space-y-3">
          <SearchInput value={q} onChange={setQ} placeholder={type === "reparations" ? "Appareil, client, IMEI…" : "Article, client…"} />
          <Chips value={range} onChange={setRange} options={RANGES} />
          {type === "reparations" && (
            <Chips
              value={status}
              onChange={setStatus}
              options={[
                { value: "actives", label: "En atelier" },
                ...(Object.keys(REPAIR_STATUS) as RepairStatus[]).map((s) => ({ value: s, label: REPAIR_STATUS[s].label })),
                { value: "toutes", label: "Toutes" },
              ]}
            />
          )}
        </div>

        <div className="mt-4">
          {items.length ? (
            <ActivityList
              items={items}
              render={(it) => {
                const due = dueOf(it.key);
                const r = type === "reparations" ? repairById.get(it.key) : undefined;
                return (
                  <ActivityRow
                    item={it}
                    extra={
                      (r || due > 0) && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {r && <Badge className={REPAIR_STATUS[r.status].cls}>{REPAIR_STATUS[r.status].label}</Badge>}
                          {due > 0 && <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">Reste {money(due)}</Badge>}
                        </span>
                      )
                    }
                  />
                );
              }}
            />
          ) : (
            <Empty icon={<cfg.icon className="h-8 w-8" />} title={all.length ? "Aucun résultat" : cfg.emptyTitle} text={all.length ? "Changez la période ou la recherche." : cfg.emptyText} />
          )}
        </div>

        <button
          type="button"
          onClick={() => openForm(cfg.newReq)}
          className={cn(
            "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-12 items-center gap-2 rounded-full bg-slate-900 px-5 font-semibold text-white shadow-xl active:scale-95 md:hidden dark:bg-slate-100 dark:text-slate-900",
          )}
        >
          <Plus className="h-5 w-5" /> {cfg.newLabel}
        </button>
      </Page>
    </>
  );
}
