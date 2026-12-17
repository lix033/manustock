"use client";

import { useMemo, useState } from "react";
import { computeLedger, lineTotal, paid, saleTotal, stockOf } from "@/lib/ledger";
import { getDB, remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { accountLabel, fmtDate, money, nowISO, uid } from "@/lib/utils";
import { ContactField, LinesEditor, PaymentEditor, initPay, reservedFrom, resolvePay, type PayState } from "../fields";
import { PhotoPicker } from "../photos";
import { Field, MoneyInput, Row, Sheet, TextArea, useFeedback } from "../ui";
import { DateField, HeaderActions, SaveFooter, canEdit, shareText } from "./common";

export function SaleForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const original = useMemo(() => (id ? db.sales.find((s) => s.id === id) : undefined), [id, db.sales]);
  const { toast, confirm } = useFeedback();
  const [s, setS] = useState<Sale>(
    () =>
      original ?? {
        id: "",
        date: nowISO(),
        memberId: me?.id ?? "",
        photoIds: [],
        createdAt: "",
        lines: [],
        discount: 0,
        payments: [],
      },
  );
  const total = Math.max(0, lineTotal(s.lines) - (s.discount || 0));
  const [pay, setPay] = useState<PayState>(() => initPay(original?.payments, original ? saleTotal(original) : 0));
  const reserved = useMemo(() => reservedFrom(original?.lines), [original]);
  const editable = canEdit(me, original);

  function save() {
    if (!s.lines.length) return toast("Ajoutez au moins un article", "error");
    const ledger = computeLedger(getDB());
    for (const l of s.lines) {
      const avail = stockOf(ledger, l.articleId).qty + (reserved[l.articleId] ?? 0);
      if (l.qty > avail) return toast("Stock insuffisant pour un des articles", "error");
    }
    const prevCost = new Map(original?.lines.map((l) => [l.articleId, l.unitCost]));
    const out: Sale = {
      ...s,
      id: s.id || uid(),
      createdAt: s.createdAt || nowISO(),
      lines: s.lines.map((l) => ({ ...l, unitCost: prevCost.get(l.articleId) ?? stockOf(ledger, l.articleId).avgCost })),
      payments: resolvePay(pay, total),
    };
    try {
      upsert("sales", out);
      toast(original ? "Vente modifiée" : `Vente enregistrée · ${money(total)}`);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function del() {
    if (!original) return;
    if (await confirm({ title: "Supprimer cette vente ?", text: "Les articles reviennent en stock et l'encaissement est annulé.", confirm: "Supprimer", danger: true })) {
      remove("sales", original.id);
      toast("Vente supprimée");
      onClose();
    }
  }

  function share() {
    if (!original) return;
    const client = db.contacts.find((c) => c.id === original.contactId);
    const names = new Map(db.articles.map((a) => [a.id, a]));
    const text = [
      `*${db.settings.shopName}* — Reçu de vente`,
      fmtDate(original.date),
      client ? `Client : ${client.name}` : "",
      "",
      ...original.lines.map((l) => {
        const a = names.get(l.articleId);
        return `• ${l.qty} × ${a?.name ?? "Article"}${a?.imei ? ` (IMEI ${a.imei})` : ""} : ${money(l.qty * l.unitPrice)}`;
      }),
      original.discount ? `Remise : -${money(original.discount)}` : "",
      `*Total : ${money(saleTotal(original))}*`,
      `Payé : ${money(paid(original.payments))} ${original.payments.map((p) => `(${accountLabel(p.accountId)})`).join(" ")}`,
      saleTotal(original) - paid(original.payments) > 0 ? `Reste à payer : ${money(saleTotal(original) - paid(original.payments))}` : "",
      "",
      "Merci pour votre confiance !",
    ]
      .filter((x, i, arr) => x !== "" || arr[i - 1] !== "")
      .join("\n");
    shareText(text, client?.phone);
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={original ? "Vente" : "Nouvelle vente"}
      size="lg"
      headerRight={original && <HeaderActions onShare={share} onDelete={editable ? del : undefined} />}
      footer={editable && <SaveFooter onSave={save} label={original ? "Enregistrer" : `Encaisser ${money(total)}`} />}
    >
      <fieldset disabled={!editable} className="min-w-0 space-y-4">
        <LinesEditor lines={s.lines} onChange={(lines) => setS({ ...s, lines })} mode="out" priceLabel="Prix de vente unitaire" reserved={reserved} />
        <ContactField kind="client" value={s.contactId} onChange={(contactId) => setS({ ...s, contactId })} />
        <div className="rounded-2xl border border-line bg-surface p-3">
          <Row label="Sous-total" value={money(lineTotal(s.lines))} />
          <div className="flex items-center justify-between gap-3 py-1">
            <span className="text-[15px] text-muted">Remise</span>
            <MoneyInput className="w-36 [&_input]:h-10" value={s.discount} onChange={(discount) => setS({ ...s, discount })} />
          </div>
          <Row label="Total" value={money(total)} strong className="border-t border-line pt-2 text-lg" />
        </div>
        <PaymentEditor value={pay} onChange={setPay} total={total} label="Encaissé sur" creditLabel="Reste à payer par le client" />
        <DateField value={s.date} onChange={(date) => setS({ ...s, date })} />
        <PhotoPicker value={s.photoIds} onChange={(photoIds) => setS({ ...s, photoIds })} label="Photos (article, reçu…)" />
        <Field label="Note">
          <TextArea value={s.note ?? ""} onChange={(e) => setS({ ...s, note: e.target.value })} placeholder="Garantie, accessoires fournis…" />
        </Field>
      </fieldset>
    </Sheet>
  );
}
