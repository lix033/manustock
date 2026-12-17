"use client";

import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { computeLedger, dealValues, stockOf } from "@/lib/ledger";
import { getDB, remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { Deal, DealType } from "@/lib/types";
import { cn, money, nowISO, uid } from "@/lib/utils";
import { ContactField, LinesEditor, useLedger, PaymentEditor, initPay, reservedFrom, resolvePay, type PayState } from "../fields";
import { PhotoPicker } from "../photos";
import { Field, Input, MoneyInput, Row, Segmented, Sheet, TextArea, useFeedback } from "../ui";
import { DateField, HeaderActions, SaveFooter, canEdit } from "./common";

export function DealForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const original = useMemo(() => (id ? db.deals.find((s) => s.id === id) : undefined), [id, db.deals]);
  const { toast, confirm } = useFeedback();
  const [d, setD] = useState<Deal>(
    () =>
      original ?? {
        id: "",
        type: "echange",
        date: nowISO(),
        memberId: me?.id ?? "",
        photoIds: [],
        createdAt: "",
        linesIn: [],
        linesOut: [],
        commission: 0,
        payments: [],
      },
  );
  const ledger = useLedger();
  const prevCost = useMemo(() => new Map(original?.linesOut.map((l) => [l.articleId, l.unitCost])), [original]);
  // Coût de revient des articles cédés : figé si déjà enregistré, sinon coût moyen actuel
  const withCost = (lines: Deal["linesOut"]) => lines.map((l) => ({ ...l, unitCost: prevCost.get(l.articleId) ?? stockOf(ledger, l.articleId).avgCost }));
  const v = dealValues({ ...d, linesOut: withCost(d.linesOut) });
  // Montant d'argent qui circule : soulte (échange) ou commission
  const cashAmount = d.type === "commission" ? d.commission : Math.abs(v.soulte);
  const sign = d.type === "commission" || v.soulte >= 0 ? 1 : -1;
  const [pay, setPay] = useState<PayState>(() => {
    if (!original) return { mode: "full", account: "poche" };
    const ov = dealValues(original);
    return initPay(original.payments, original.type === "commission" ? original.commission : Math.abs(ov.soulte));
  });
  const reserved = useMemo(() => reservedFrom(original?.linesOut), [original]);
  const editable = canEdit(me, original);

  function save() {
    if (d.type === "echange" && (!d.linesIn.length || !d.linesOut.length)) return toast("Un échange a besoin d'un article reçu et d'un article donné", "error");
    if (d.type === "commission" && !d.label?.trim()) return toast("Décrivez l'affaire", "error");
    const fresh = computeLedger(getDB());
    for (const l of d.linesOut) {
      if (l.qty > stockOf(fresh, l.articleId).qty + (reserved[l.articleId] ?? 0)) return toast("Stock insuffisant", "error");
    }
    const out: Deal = {
      ...d,
      id: d.id || uid(),
      createdAt: d.createdAt || nowISO(),
      linesIn: d.type === "echange" ? d.linesIn : [],
      linesOut: d.type === "echange" ? withCost(d.linesOut) : [],
      commission: d.commission || 0,
      payments: resolvePay(pay, cashAmount, sign),
    };
    try {
      upsert("deals", out);
      toast(original ? "Deal modifié" : "Deal enregistré");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function del() {
    if (!original) return;
    if (await confirm({ title: "Supprimer ce deal ?", text: "Les mouvements de stock et d'argent liés sont annulés.", confirm: "Supprimer", danger: true })) {
      remove("deals", original.id);
      toast("Deal supprimé");
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={original ? "Deal" : "Nouveau deal"}
      size="lg"
      headerRight={original && editable && <HeaderActions onDelete={del} />}
      footer={editable && <SaveFooter onSave={save} />}
    >
      <fieldset disabled={!editable} className="min-w-0 space-y-4">
        <Segmented<DealType>
          value={d.type}
          onChange={(type) => setD({ ...d, type })}
          options={[
            { value: "echange", label: "Échange (troc)" },
            { value: "commission", label: "Commission" },
          ]}
        />
        <ContactField kind="client" value={d.contactId} onChange={(contactId) => setD({ ...d, contactId })} label="Client / partenaire" />

        {d.type === "echange" ? (
          <>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <ArrowDownToLine className="h-4 w-4" /> Le client nous donne
              </p>
              <LinesEditor lines={d.linesIn} onChange={(linesIn) => setD({ ...d, linesIn })} mode="in" priceLabel="Valeur de reprise" addLabel="Ajouter l'article repris" />
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-200">
                <ArrowUpFromLine className="h-4 w-4" /> Nous donnons au client
              </p>
              <LinesEditor lines={d.linesOut} onChange={(linesOut) => setD({ ...d, linesOut })} mode="out" priceLabel="Prix de cession" reserved={reserved} addLabel="Ajouter l'article donné" />
            </div>
            <div className="rounded-2xl border border-line bg-surface p-3">
              <Row label="Valeur donnée" value={money(v.valueOut)} />
              <Row label="Valeur reprise" value={`- ${money(v.valueIn)}`} />
              <Row
                label={v.soulte >= 0 ? "Le client nous paie" : "Nous payons au client"}
                value={money(Math.abs(v.soulte))}
                strong
                className={cn("border-t border-line pt-2 text-lg", v.soulte < 0 && "text-rose-600")}
              />
              <Row label="Bénéfice estimé" value={money(v.profit)} className={v.profit < 0 ? "text-rose-600" : "text-emerald-700 dark:text-emerald-400"} />
            </div>
          </>
        ) : (
          <>
            <Field label="Affaire">
              <Input value={d.label ?? ""} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder="Ex : Vente iPhone de Koffi à un client" />
            </Field>
            <Field label="Commission gagnée">
              <MoneyInput value={d.commission} onChange={(commission) => setD({ ...d, commission })} />
            </Field>
          </>
        )}

        {cashAmount > 0 && (
          <PaymentEditor
            value={pay}
            onChange={setPay}
            total={cashAmount}
            label={sign > 0 ? "Encaissé sur" : "Payé depuis"}
            creditLabel={sign > 0 ? "Reste à recevoir" : "Reste à payer"}
          />
        )}
        <DateField value={d.date} onChange={(date) => setD({ ...d, date })} />
        <PhotoPicker value={d.photoIds} onChange={(photoIds) => setD({ ...d, photoIds })} />
        <Field label="Note">
          <TextArea value={d.note ?? ""} onChange={(e) => setD({ ...d, note: e.target.value })} />
        </Field>
      </fieldset>
    </Sheet>
  );
}
