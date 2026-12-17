"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronRight, HandCoins, TrendingUp, Wrench } from "lucide-react";
import { activity } from "@/lib/activity";
import { payables, periodReport, receivables, stockOf } from "@/lib/ledger";
import { useCurrentMember, useData } from "@/lib/store";
import { REPAIR_STATUS, cn, money, periodRange, sum } from "@/lib/utils";
import { Page, PageHeader, QUICK_ACTIONS } from "@/components/app-shell";
import { useLedger } from "@/components/fields";
import { useOpenForm } from "@/components/forms-provider";
import { ActivityList, BalancesCard, StatCard } from "@/components/lists";
import { Badge, Card, Empty, SectionTitle } from "@/components/ui";

export function DashboardView() {
  const db = useData();
  const ledger = useLedger();
  const me = useCurrentMember();
  const openForm = useOpenForm();
  const router = useRouter();

  const today = useMemo(() => {
    const { start, end } = periodRange("jour", new Date());
    return periodReport(db, ledger, start, end);
  }, [db, ledger]);

  const lowStock = useMemo(
    () =>
      db.articles
        .filter((a) => !a.archived)
        .map((a) => ({ a, qty: stockOf(ledger, a.id).qty }))
        .filter(({ a, qty }) => qty <= a.minStock && (qty > 0 || stockOf(ledger, a.id).in > 0 || a.initialQty > 0))
        .sort((x, y) => x.qty - y.qty),
    [db.articles, ledger],
  );
  const recv = useMemo(() => receivables(db), [db]);
  const pay = useMemo(() => payables(db), [db]);
  const openRepairs = db.repairs.filter((r) => r.status === "recu" || r.status === "en_cours" || r.status === "termine");
  const recent = useMemo(() => activity(db).slice(0, 8), [db]);
  const stockValue = sum([...ledger.stock.values()], (s) => s.value);

  const hello = new Date().getHours() < 13 ? "Bonjour" : "Bonsoir";

  return (
    <>
      <PageHeader title={`${hello} ${me?.name.split(" ")[0] ?? ""}`} subtitle={new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())} />
      <Page>
        <BalancesCard balances={ledger.balances} onAccount={() => router.push("/comptes")} />

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:hidden">
          {QUICK_ACTIONS.slice(0, 6).map((a) => (
            <button key={a.label} type="button" onClick={() => openForm(a.req)} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5 text-sm font-semibold active:scale-95">
              <span className={cn("flex h-7 w-7 items-center justify-center rounded-full text-white", a.color)}>
                <a.icon className="h-4 w-4" />
              </span>
              {a.label}
            </button>
          ))}
        </div>

        <SectionTitle action={<Link href="/inventaire" className="text-sm font-semibold text-brand-600">Détails</Link>}>Aujourd&apos;hui</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Ventes" value={money(today.sales.revenue)} sub={`${today.sales.count} vente${today.sales.count > 1 ? "s" : ""} · ${today.sales.units} art.`} icon={<TrendingUp className="h-4 w-4" />} />
          <StatCard label="Réparations" value={money(today.repairs.revenue)} sub={`${today.repairs.count} fiche${today.repairs.count > 1 ? "s" : ""}`} icon={<Wrench className="h-4 w-4" />} />
          <StatCard label="Dépenses" value={money(today.expenses.total)} tone={today.expenses.total ? "bad" : undefined} />
          <StatCard label="Bénéfice du jour" value={money(today.netProfit)} tone={today.netProfit >= 0 ? "good" : "bad"} sub={`Entrées ${money(today.cashIn)}`} />
        </div>

        {(lowStock.length > 0 || recv.length > 0 || pay.length > 0) && (
          <>
            <SectionTitle>À surveiller</SectionTitle>
            <div className="grid gap-3 md:grid-cols-3">
              {lowStock.length > 0 && (
                <Card onClick={() => router.push("/stock?filtre=bas")} className="p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      <AlertTriangle className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{lowStock.length} article{lowStock.length > 1 ? "s" : ""} en stock bas</p>
                      <p className="truncate text-xs text-muted">{lowStock.slice(0, 3).map(({ a, qty }) => `${a.name} (${qty})`).join(", ")}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </div>
                </Card>
              )}
              {recv.length > 0 && (
                <Card onClick={() => router.push("/contacts")} className="p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                      <HandCoins className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">Clients vous doivent</p>
                      <p className="text-xs text-muted">{recv.length} opération{recv.length > 1 ? "s" : ""} non soldée{recv.length > 1 ? "s" : ""}</p>
                    </div>
                    <span className="font-bold tabular-nums">{money(sum(recv, (r) => r.due))}</span>
                  </div>
                </Card>
              )}
              {pay.length > 0 && (
                <Card onClick={() => router.push("/contacts")} className="p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                      <HandCoins className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">Vous devez aux fournisseurs</p>
                      <p className="text-xs text-muted">{pay.length} achat{pay.length > 1 ? "s" : ""} non soldé{pay.length > 1 ? "s" : ""}</p>
                    </div>
                    <span className="font-bold tabular-nums">{money(sum(pay, (r) => r.due))}</span>
                  </div>
                </Card>
              )}
            </div>
          </>
        )}

        {openRepairs.length > 0 && (
          <>
            <SectionTitle action={<Link href="/reparations" className="text-sm font-semibold text-brand-600">Tout voir</Link>}>Réparations en atelier</SectionTitle>
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {openRepairs.slice(0, 5).map((r) => (
                <button key={r.id} type="button" onClick={() => openForm({ kind: "repair", id: r.id })} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.device}</p>
                    <p className="truncate text-xs text-muted">{r.issue || "—"}</p>
                  </div>
                  <Badge className={REPAIR_STATUS[r.status].cls}>{REPAIR_STATUS[r.status].label}</Badge>
                </button>
              ))}
            </div>
          </>
        )}

        <SectionTitle>Activité récente</SectionTitle>
        {recent.length ? (
          <ActivityList items={recent} />
        ) : (
          <Empty title="Aucune opération pour l'instant" text="Commencez par ajouter vos articles en stock ou enregistrer un achat avec le bouton +." />
        )}

        <p className="mt-6 text-center text-xs text-muted">Valeur du stock : {money(stockValue)}</p>
      </Page>
    </>
  );
}
