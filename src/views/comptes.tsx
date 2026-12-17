"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Minus, Plus, Receipt } from "lucide-react";
import type { AccountFlow } from "@/lib/ledger";
import type { AccountId } from "@/lib/types";
import { ACCOUNTS, accountColor, accountLabel, cn, fmtShort, money, sum } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { useLedger } from "@/components/fields";
import { useOpenForm, type FormReq } from "@/components/forms-provider";
import { BalancesCard, StatCard } from "@/components/lists";
import { Button, Chips, Empty } from "@/components/ui";

type Range = "jour" | "semaine" | "mois" | "tout";

function reqOf(f: AccountFlow): FormReq {
  switch (f.type) {
    case "achat":
      return { kind: "purchase", id: f.refId };
    case "vente":
      return { kind: "sale", id: f.refId };
    case "reparation":
    case "rep_depense":
      return { kind: "repair", id: f.refId };
    case "deal":
      return { kind: "deal", id: f.refId };
    default:
      return { kind: "cash", id: f.refId };
  }
}

export function ComptesView() {
  const ledger = useLedger();
  const openForm = useOpenForm();
  const [acc, setAcc] = useState<"all" | AccountId>("all");
  const [range, setRange] = useState<Range>("mois");
  const [limit, setLimit] = useState(60);

  const flows = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (range === "semaine") d.setDate(d.getDate() - 6);
    if (range === "mois") d.setDate(1);
    const start = range === "tout" ? 0 : d.getTime();
    return ledger.flows.filter((f) => (acc === "all" || f.accountId === acc) && new Date(f.date).getTime() >= start);
  }, [ledger.flows, acc, range]);

  // Les transferts internes ne sont ni des entrées ni des sorties réelles
  const real = flows.filter((f) => f.type !== "transfert");
  const totalIn = sum(real.filter((f) => f.amount > 0), (f) => f.amount);
  const totalOut = -sum(real.filter((f) => f.amount < 0), (f) => f.amount);

  const actions: { label: string; icon: typeof Plus; req: FormReq }[] = [
    { label: "Dépense", icon: Receipt, req: { kind: "cash", cashKind: "depense" } },
    { label: "Transfert", icon: ArrowLeftRight, req: { kind: "cash", cashKind: "transfert" } },
    { label: "Apport", icon: Plus, req: { kind: "cash", cashKind: "apport" } },
    { label: "Retrait", icon: Minus, req: { kind: "cash", cashKind: "retrait" } },
  ];

  return (
    <>
      <PageHeader title="Comptes" subtitle="Poche · Flooz · T-Money" />
      <Page>
        <BalancesCard balances={ledger.balances} onAccount={(a) => setAcc(a === acc ? "all" : a)} />
        <div className="mt-3 grid grid-cols-4 gap-2">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={() => openForm(a.req)} className="flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface py-3 text-xs font-semibold active:scale-95">
              <a.icon className="h-5 w-5 text-brand-600" />
              {a.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <Chips value={acc} onChange={setAcc} options={[{ value: "all", label: "Tous les comptes" }, ...ACCOUNTS.map((a) => ({ value: a.id as AccountId, label: a.short }))]} />
          <Chips
            value={range}
            onChange={setRange}
            options={[
              { value: "jour", label: "Aujourd'hui" },
              { value: "semaine", label: "7 jours" },
              { value: "mois", label: "Ce mois" },
              { value: "tout", label: "Tout" },
            ]}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <StatCard label="Entrées" value={money(totalIn)} tone="good" icon={<ArrowDownLeft className="h-4 w-4" />} />
          <StatCard label="Sorties" value={money(totalOut)} tone="bad" icon={<ArrowUpRight className="h-4 w-4" />} />
        </div>

        <div className="mt-4">
          {flows.length === 0 ? (
            <Empty title="Aucun mouvement" text="Les ventes, achats, réparations et dépenses apparaîtront ici." />
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {flows.slice(0, limit).map((f, i) => (
                <button key={`${f.refId}-${f.accountId}-${i}`} type="button" onClick={() => openForm(reqOf(f))} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60">
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: accountColor(f.accountId) }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{f.label}</span>
                    <span className="block text-xs text-muted">
                      {accountLabel(f.accountId)} · {fmtShort(f.date)}
                    </span>
                  </span>
                  <span className={cn("font-bold tabular-nums", f.amount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                    {f.amount > 0 ? "+" : "−"}
                    {money(Math.abs(f.amount))}
                  </span>
                </button>
              ))}
            </div>
          )}
          {flows.length > limit && (
            <Button variant="secondary" block className="mt-3" onClick={() => setLimit(limit + 60)}>
              Voir plus
            </Button>
          )}
        </div>
      </Page>
    </>
  );
}
