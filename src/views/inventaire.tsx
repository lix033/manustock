"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardCheck, Download, Share2 } from "lucide-react";
import { periodReport, stockAt, stockOf } from "@/lib/ledger";
import { remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { StockCount } from "@/lib/types";
import { ACCOUNTS, cn, fmtDate, matches, money, nowISO, periodRange, shiftAnchor, sum, uid, type PeriodKind } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { useLedger } from "@/components/fields";
import { shareText } from "@/components/forms/common";
import { StatCard } from "@/components/lists";
import { Button, IconButton, QtyStepper, Row, SearchInput, SectionTitle, Segmented, Sheet, TextArea, useFeedback } from "@/components/ui";

export function InventaireView() {
  const db = useData();
  const ledger = useLedger();
  const [kind, setKind] = useState<PeriodKind>("jour");
  const [anchor, setAnchor] = useState(() => new Date());
  const [counting, setCounting] = useState(false);
  const [viewCount, setViewCount] = useState<StockCount | null>(null);

  const [now] = useState(() => Date.now());
  const { start, end, label } = useMemo(() => periodRange(kind, anchor), [kind, anchor]);
  const rep = useMemo(() => periodReport(db, ledger, start, end), [db, ledger, start, end]);
  const before = useMemo(() => stockAt(db, ledger, start), [db, ledger, start]);
  const after = useMemo(() => stockAt(db, ledger, end), [db, ledger, end]);
  const artName = useMemo(() => new Map(db.articles.map((a) => [a.id, a.name])), [db.articles]);
  const isFuture = end.getTime() > now;
  const kindLabel = { jour: "journalier", mois: "mensuel", annee: "annuel" }[kind];

  function share() {
    const lines = [
      `*${db.settings.shopName}* — Inventaire ${kindLabel}`,
      label,
      "",
      `Ventes : ${money(rep.sales.revenue)} (${rep.sales.count}) · marge ${money(rep.sales.margin)}`,
      `Réparations : ${money(rep.repairs.revenue)} · bénéfice ${money(rep.repairs.profit)}`,
      `Deals : bénéfice ${money(rep.deals.profit)}`,
      `Achats : ${money(rep.purchases.total)}`,
      `Dépenses : ${money(rep.expenses.total)}`,
      rep.inventoryLoss ? `Écarts d'inventaire : ${money(-rep.inventoryLoss)}` : "",
      `*Bénéfice net : ${money(rep.netProfit)}*`,
      "",
      `Stock fin de période : ${after.units} unités · ${money(after.value)}`,
      `Soldes actuels : ${ACCOUNTS.map((a) => `${a.short} ${money(ledger.balances[a.id])}`).join(" · ")}`,
    ];
    shareText(lines.filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n"));
  }

  function exportCSV() {
    const rows = [["Article", "Catégorie", "Quantité", "Coût moyen", "Valeur", "Prix de vente"]];
    for (const a of db.articles.filter((x) => !x.archived)) {
      const s = stockOf(ledger, a.id);
      rows.push([a.name, a.category, String(s.qty), String(s.avgCost), String(s.value), String(a.sellPrice)]);
    }
    const csv = "﻿" + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <>
      <PageHeader
        title="Inventaire"
        subtitle={`Rapport ${kindLabel}`}
        actions={
          <>
            <IconButton label="Exporter le stock (CSV)" onClick={exportCSV}>
              <Download className="h-5 w-5" />
            </IconButton>
            <IconButton label="Partager le rapport" onClick={share}>
              <Share2 className="h-5 w-5" />
            </IconButton>
          </>
        }
      />
      <Page>
        <Segmented<PeriodKind>
          value={kind}
          onChange={(k) => {
            setKind(k);
            setAnchor(new Date());
          }}
          options={[
            { value: "jour", label: "Journalier" },
            { value: "mois", label: "Mensuel" },
            { value: "annee", label: "Annuel" },
          ]}
        />
        <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-surface p-1">
          <IconButton label="Période précédente" onClick={() => setAnchor(shiftAnchor(kind, anchor, -1))}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <button type="button" onClick={() => setAnchor(new Date())} className="text-center font-semibold first-letter:uppercase">
            {label}
          </button>
          <IconButton label="Période suivante" onClick={() => setAnchor(shiftAnchor(kind, anchor, 1))} disabled={isFuture}>
            <ChevronRight className="h-5 w-5" />
          </IconButton>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Bénéfice net" value={money(rep.netProfit)} tone={rep.netProfit >= 0 ? "good" : "bad"} />
          <StatCard label="Ventes" value={money(rep.sales.revenue)} sub={`${rep.sales.count} vente${rep.sales.count > 1 ? "s" : ""} · ${rep.sales.units} art.`} />
          <StatCard label="Encaissé" value={money(rep.cashIn)} sub={`Décaissé ${money(rep.cashOut)}`} />
          <StatCard label="Valeur du stock" value={money(after.value)} sub={`${after.units} unités`} />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <SectionTitle>Compte de résultat</SectionTitle>
            <div className="rounded-2xl border border-line bg-surface p-3">
              <Row label="Chiffre d'affaires ventes" value={money(rep.sales.revenue)} />
              <Row label="Coût des articles vendus" value={`- ${money(rep.sales.cost)}`} />
              <Row label="Marge sur ventes" value={money(rep.sales.margin)} strong />
              <div className="my-2 border-t border-line" />
              <Row label={`Réparations (${rep.repairs.count})`} value={money(rep.repairs.revenue)} />
              <Row label="Dépenses des réparations" value={`- ${money(rep.repairs.costs)}`} />
              <Row label="Bénéfice réparations" value={money(rep.repairs.profit)} strong />
              <div className="my-2 border-t border-line" />
              <Row label={`Deals (${rep.deals.count})`} value={money(rep.deals.profit)} strong />
              <div className="my-2 border-t border-line" />
              {Object.entries(rep.expenses.byCategory).map(([k, v]) => (
                <Row key={k} label={k} value={`- ${money(v)}`} />
              ))}
              <Row label="Dépenses générales" value={`- ${money(rep.expenses.total)}`} strong />
              {rep.inventoryLoss !== 0 && <Row label="Écarts d'inventaire" value={money(-rep.inventoryLoss)} className={rep.inventoryLoss > 0 ? "text-rose-600" : ""} />}
              <Row label="Bénéfice net" value={money(rep.netProfit)} strong className={cn("mt-2 border-t-2 border-line pt-2 text-lg", rep.netProfit < 0 ? "text-rose-600" : "text-emerald-600")} />
            </div>
          </div>

          <div>
            <SectionTitle>Trésorerie de la période</SectionTitle>
            <div className="rounded-2xl border border-line bg-surface p-3">
              {ACCOUNTS.map((a) => (
                <div key={a.id} className="py-1.5">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
                      {a.short}
                    </span>
                    <span className="text-sm text-muted">solde actuel {money(ledger.balances[a.id])}</span>
                  </div>
                  <div className="mt-0.5 flex justify-between text-sm tabular-nums">
                    <span className="text-emerald-600">+ {money(rep.byAccount[a.id].in)}</span>
                    <span className="text-rose-600">− {money(rep.byAccount[a.id].out)}</span>
                  </div>
                </div>
              ))}
              <Row label="Achats de marchandises" value={money(rep.purchases.total)} className="mt-2 border-t border-line pt-2" />
            </div>

            <SectionTitle>Stock</SectionTitle>
            <div className="rounded-2xl border border-line bg-surface p-3">
              <Row label="Début de période" value={`${before.units} u · ${money(before.value)}`} />
              <Row label="Entrées" value={`+ ${sum(rep.articles, (x) => x.in)} u`} />
              <Row label="Sorties" value={`− ${sum(rep.articles, (x) => x.out)} u`} />
              <Row label="Fin de période" value={`${after.units} u · ${money(after.value)}`} strong />
            </div>

            {Object.keys(rep.byMember).length > 1 && (
              <>
                <SectionTitle>Par membre</SectionTitle>
                <div className="rounded-2xl border border-line bg-surface p-3">
                  {Object.entries(rep.byMember).map(([id, v]) => (
                    <Row key={id} label={db.members.find((m) => m.id === id)?.name ?? "—"} value={`${money(v.sales + v.repairs)} · ${v.ops} op.`} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <SectionTitle>Mouvements par article</SectionTitle>
        {rep.articles.length === 0 ? (
          <p className="text-sm text-muted">Aucun mouvement sur la période.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="grid grid-cols-[1fr_3rem_3rem_6rem] gap-2 border-b border-line px-3 py-2 text-xs font-semibold text-muted">
              <span>Article</span>
              <span className="text-right">Entr.</span>
              <span className="text-right">Sort.</span>
              <span className="text-right">Stock</span>
            </div>
            {rep.articles.map((r) => (
              <div key={r.articleId} className="grid grid-cols-[1fr_3rem_3rem_6rem] gap-2 border-b border-line px-3 py-2 text-sm last:border-0">
                <span className="truncate">{artName.get(r.articleId) ?? "—"}</span>
                <span className="text-right tabular-nums text-emerald-600">{r.in || ""}</span>
                <span className="text-right tabular-nums text-rose-600">{r.out || ""}</span>
                <span className="text-right font-semibold tabular-nums">{stockOf(ledger, r.articleId).qty}</span>
              </div>
            ))}
          </div>
        )}

        <SectionTitle>Comptages physiques</SectionTitle>
        <Button block variant="secondary" onClick={() => setCounting(true)}>
          <ClipboardCheck className="h-5 w-5" /> Compter le stock maintenant
        </Button>
        {db.counts.length > 0 && (
          <div className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {db.counts.slice(0, 20).map((c) => {
              const diffs = c.lines.filter((l) => l.counted !== l.expected);
              const value = sum(diffs, (l) => (l.counted - l.expected) * l.unitCost);
              return (
                <button key={c.id} type="button" onClick={() => setViewCount(c)} className="flex w-full items-center justify-between px-3 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60">
                  <span>
                    <span className="block font-semibold">Comptage {({ jour: "journalier", mois: "mensuel", annee: "annuel" } as const)[c.period]}</span>
                    <span className="block text-xs text-muted">
                      {fmtDate(c.date)} · {db.members.find((m) => m.id === c.memberId)?.name}
                    </span>
                  </span>
                  <span className={cn("text-right text-sm font-semibold", diffs.length ? (value < 0 ? "text-rose-600" : "text-amber-600") : "text-emerald-600")}>
                    {diffs.length ? `${diffs.length} écart${diffs.length > 1 ? "s" : ""} · ${money(value)}` : "Conforme"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Page>
      {counting && <CountSheet period={kind} onClose={() => setCounting(false)} />}
      {viewCount && <CountDetail count={viewCount} onClose={() => setViewCount(null)} />}
    </>
  );
}

function CountSheet({ period, onClose }: { period: PeriodKind; onClose: () => void }) {
  const db = useData();
  const ledger = useLedger();
  const me = useCurrentMember();
  const { toast, confirm } = useFeedback();
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const articles = useMemo(() => db.articles.filter((a) => !a.archived).sort((a, b) => a.name.localeCompare(b.name)), [db.articles]);
  const [counted, setCounted] = useState<Record<string, number>>(() => Object.fromEntries(articles.map((a) => [a.id, Math.max(0, stockOf(ledger, a.id).qty)])));
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const visible = articles.filter((a) => matches(q, a.name, a.imei, a.brand));
  const diffs = articles.filter((a) => counted[a.id] !== stockOf(ledger, a.id).qty);
  const diffValue = sum(diffs, (a) => (counted[a.id] - stockOf(ledger, a.id).qty) * stockOf(ledger, a.id).avgCost);
  const doneCount = Object.values(checked).filter(Boolean).length;

  async function save() {
    if (diffs.length && !(await confirm({ title: `Valider ${diffs.length} écart${diffs.length > 1 ? "s" : ""} ?`, text: `Le stock sera corrigé (${money(diffValue)}).`, confirm: "Valider" }))) return;
    const c: StockCount = {
      id: uid(),
      date: nowISO(),
      period,
      memberId: me?.id ?? "",
      note: note.trim() || undefined,
      createdAt: nowISO(),
      lines: articles.map((a) => {
        const s = stockOf(ledger, a.id);
        return { articleId: a.id, expected: s.qty, counted: counted[a.id], unitCost: s.avgCost };
      }),
    };
    upsert("counts", c);
    toast(diffs.length ? "Stock corrigé" : "Inventaire conforme");
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Comptage du stock"
      size="lg"
      footer={
        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span className="text-muted">
              Vérifiés {doneCount}/{articles.length}
            </span>
            <span className={cn("font-semibold", diffs.length ? "text-amber-600" : "text-emerald-600")}>{diffs.length ? `${diffs.length} écart(s) · ${money(diffValue)}` : "Aucun écart"}</span>
          </div>
          <Button block size="lg" onClick={save}>
            Valider l&apos;inventaire
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-muted">Comptez chaque article en boutique et ajustez la quantité réelle. Touchez la ligne pour la marquer comme vérifiée.</p>
      <SearchInput value={q} onChange={setQ} />
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {visible.map((a) => {
          const expected = stockOf(ledger, a.id).qty;
          const diff = counted[a.id] - expected;
          return (
            <div key={a.id} className={cn("flex items-center gap-3 px-3 py-2.5", checked[a.id] && "bg-emerald-50/60 dark:bg-emerald-900/10")}>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setChecked({ ...checked, [a.id]: !checked[a.id] })}>
                <span className="flex items-center gap-2">
                  <span className={cn("h-4 w-4 shrink-0 rounded-full border-2", checked[a.id] ? "border-emerald-600 bg-emerald-600" : "border-slate-300")} />
                  <span className="truncate font-semibold">{a.name}</span>
                </span>
                <span className="ml-6 block text-xs text-muted">
                  Théorique : {expected}
                  {diff !== 0 && <span className={cn("ml-2 font-semibold", diff < 0 ? "text-rose-600" : "text-amber-600")}>{diff > 0 ? `+${diff}` : diff}</span>}
                </span>
              </button>
              <QtyStepper value={counted[a.id]} min={0} onChange={(v) => { setCounted({ ...counted, [a.id]: v }); setChecked({ ...checked, [a.id]: true }); }} />
            </div>
          );
        })}
      </div>
      <div className="mt-4">
        <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Remarque (casse, vol, erreur de saisie…)" />
      </div>
    </Sheet>
  );
}

function CountDetail({ count, onClose }: { count: StockCount; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const { confirm, toast } = useFeedback();
  const name = new Map(db.articles.map((a) => [a.id, a.name]));
  const diffs = count.lines.filter((l) => l.counted !== l.expected);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Comptage du ${fmtDate(count.date)}`}
      footer={
        me?.role === "admin" && (
          <Button
            variant="danger"
            block
            onClick={async () => {
              if (await confirm({ title: "Annuler ce comptage ?", text: "Les corrections de stock seront annulées.", confirm: "Annuler le comptage", danger: true })) {
                remove("counts", count.id);
                toast("Comptage annulé");
                onClose();
              }
            }}
          >
            Annuler ce comptage
          </Button>
        )
      }
    >
      {count.note && <p className="mb-3 rounded-2xl bg-surface p-3 text-sm">{count.note}</p>}
      {diffs.length === 0 ? (
        <p className="text-center text-emerald-600">Aucun écart : stock conforme ({count.lines.length} articles vérifiés).</p>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {diffs.map((l) => (
            <div key={l.articleId} className="flex items-center justify-between px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{name.get(l.articleId) ?? "—"}</span>
              <span className="tabular-nums text-muted">
                {l.expected} → {l.counted}
              </span>
              <span className={cn("ml-3 w-24 text-right font-semibold tabular-nums", l.counted < l.expected ? "text-rose-600" : "text-amber-600")}>{money((l.counted - l.expected) * l.unitCost)}</span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
