"use client";

import { useMemo, useState } from "react";
import { computeLedger, lineTotal, purchaseTotal, stockOf } from "@/lib/ledger";
import { getDB, remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { Purchase } from "@/lib/types";
import { money, nowISO, uid } from "@/lib/utils";
import { ContactField, LinesEditor, PaymentEditor, initPay, resolvePay, type PayState } from "../fields";
import { PhotoPicker } from "../photos";
import { Field, Row, Sheet, TextArea, useFeedback } from "../ui";
import { DateField, HeaderActions, SaveFooter, canEdit } from "./common";

export function PurchaseForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const original = useMemo(() => (id ? db.purchases.find((s) => s.id === id) : undefined), [id, db.purchases]);
  const { toast, confirm } = useFeedback();
  const [p, setP] = useState<Purchase>(
    () => original ?? { id: "", date: nowISO(), memberId: me?.id ?? "", photoIds: [], createdAt: "", lines: [], payments: [] },
  );
  const total = lineTotal(p.lines);
  const [pay, setPay] = useState<PayState>(() => initPay(original?.payments, original ? purchaseTotal(original) : 0));
  const editable = canEdit(me, original);

  function save() {
    if (!p.lines.length) return toast("Ajoutez au moins un article", "error");
    const out: Purchase = { ...p, id: p.id || uid(), createdAt: p.createdAt || nowISO(), payments: resolvePay(pay, total) };
    try {
      upsert("purchases", out);
      toast(original ? "Achat modifié" : `Achat enregistré · ${money(total)}`);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function del() {
    if (!original) return;
    const ledger = computeLedger(getDB());
    const negative = original.lines.some((l) => stockOf(ledger, l.articleId).qty - l.qty < 0);
    if (
      await confirm({
        title: "Supprimer cet achat ?",
        text: negative
          ? "Attention : une partie de ces articles a déjà été vendue, le stock deviendra négatif."
          : "Les articles sortent du stock et le paiement est annulé.",
        confirm: "Supprimer",
        danger: true,
      })
    ) {
      remove("purchases", original.id);
      toast("Achat supprimé");
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={original ? "Achat" : "Nouvel achat"}
      size="lg"
      headerRight={original && editable && <HeaderActions onDelete={del} />}
      footer={editable && <SaveFooter onSave={save} label={original ? "Enregistrer" : `Valider l'achat · ${money(total)}`} />}
    >
      <fieldset disabled={!editable} className="min-w-0 space-y-4">
        <ContactField kind="fournisseur" value={p.contactId} onChange={(contactId) => setP({ ...p, contactId })} />
        <LinesEditor lines={p.lines} onChange={(lines) => setP({ ...p, lines })} mode="in" priceLabel="Prix d'achat unitaire" />
        <div className="rounded-2xl border border-line bg-surface p-3">
          <Row label="Total de l'achat" value={money(total)} strong className="text-lg" />
        </div>
        <PaymentEditor value={pay} onChange={setPay} total={total} label="Payé depuis" creditLabel="Reste dû au fournisseur" />
        <DateField value={p.date} onChange={(date) => setP({ ...p, date })} />
        <PhotoPicker value={p.photoIds} onChange={(photoIds) => setP({ ...p, photoIds })} label="Photos (articles, facture…)" />
        <Field label="Note">
          <TextArea value={p.note ?? ""} onChange={(e) => setP({ ...p, note: e.target.value })} />
        </Field>
      </fieldset>
    </Sheet>
  );
}
