"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { computeLedger, lineCost, paid, stockOf } from "@/lib/ledger";
import { getDB, remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { AccountId, Repair, RepairStatus } from "@/lib/types";
import { ACCOUNTS, REPAIR_STATUS, cn, fmtDate, money, nowISO, sum, uid } from "@/lib/utils";
import { ContactField, LinesEditor, PaymentEditor, initPay, reservedFrom, resolvePay, type PayState } from "../fields";
import { PhotoPicker } from "../photos";
import { Button, Field, Input, MoneyInput, Row, Select, Sheet, TextArea, useFeedback } from "../ui";
import { DateField, HeaderActions, SaveFooter, canEdit, shareText } from "./common";

export function RepairForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const original = useMemo(() => (id ? db.repairs.find((s) => s.id === id) : undefined), [id, db.repairs]);
  const { toast, confirm } = useFeedback();
  const [r, setR] = useState<Repair>(
    () =>
      original ?? {
        id: "",
        date: nowISO(),
        memberId: me?.id ?? "",
        technicianId: me?.role === "technicien" ? me.id : undefined,
        photoIds: [],
        createdAt: "",
        device: "",
        issue: "",
        service: "",
        price: 0,
        status: "recu",
        expenses: [],
        parts: [],
        payments: [],
      },
  );
  const [pay, setPay] = useState<PayState>(() => (original ? initPay(original.payments, original.price) : { mode: "custom", amounts: { poche: 0, flooz: 0, tmoney: 0 } }));
  const reserved = useMemo(() => reservedFrom(original?.status === "annule" ? [] : original?.parts), [original]);
  const editable = canEdit(me, original) || (me?.role === "technicien" && !!original);

  const expensesTotal = sum(r.expenses, (e) => e.amount);
  const partsCost = sum(r.parts, (l) => l.qty * l.unitPrice);
  const profit = r.price - expensesTotal - partsCost;
  const members = db.members.filter((m) => m.active);

  function save() {
    if (!r.device.trim()) return toast("Indiquez l'appareil", "error");
    const ledger = computeLedger(getDB());
    if (r.status !== "annule") {
      for (const l of r.parts) {
        if (l.qty > stockOf(ledger, l.articleId).qty + (reserved[l.articleId] ?? 0)) return toast("Stock insuffisant pour une pièce", "error");
      }
    }
    const out: Repair = {
      ...r,
      device: r.device.trim(),
      id: r.id || uid(),
      createdAt: r.createdAt || nowISO(),
      expenses: r.expenses.filter((e) => e.amount > 0),
      // la valeur saisie pour une pièce est son coût de revient
      parts: r.parts.map((l) => ({ ...l, unitCost: l.unitPrice })),
      payments: resolvePay(pay, r.price),
    };
    try {
      upsert("repairs", out);
      toast(original ? "Réparation mise à jour" : "Réparation enregistrée");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function del() {
    if (!original) return;
    if (await confirm({ title: "Supprimer cette réparation ?", text: "Les pièces reviennent en stock, paiements et dépenses sont annulés.", confirm: "Supprimer", danger: true })) {
      remove("repairs", original.id);
      toast("Réparation supprimée");
      onClose();
    }
  }

  function share() {
    if (!original) return;
    const client = db.contacts.find((c) => c.id === original.contactId);
    const due = original.price - paid(original.payments);
    const text = [
      `*${db.settings.shopName}* — Fiche réparation`,
      `N° ${original.id.slice(0, 6).toUpperCase()} · ${fmtDate(original.date)}`,
      client ? `Client : ${client.name}` : "",
      `Appareil : ${original.device}${original.imei ? ` (IMEI ${original.imei})` : ""}`,
      `Panne : ${original.issue || "-"}`,
      original.service ? `Travaux : ${original.service}` : "",
      `Statut : ${REPAIR_STATUS[original.status].label}`,
      `*Prix : ${money(original.price)}*`,
      `Payé : ${money(paid(original.payments))}`,
      due > 0 ? `Reste à payer : ${money(due)}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    shareText(text, client?.phone);
  }

  const setExp = (i: number, patch: Partial<Repair["expenses"][number]>) => setR({ ...r, expenses: r.expenses.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  return (
    <Sheet
      open
      onClose={onClose}
      title={original ? `Réparation · ${original.device}` : "Nouvelle réparation"}
      size="lg"
      headerRight={original && <HeaderActions onShare={share} onDelete={canEdit(me, original) ? del : undefined} />}
      footer={editable && <SaveFooter onSave={save} />}
    >
      <fieldset disabled={!editable} className="min-w-0 space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Statut</span>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {(Object.keys(REPAIR_STATUS) as RepairStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setR({ ...r, status: st })}
                className={cn("shrink-0 rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold", r.status === st ? cn(REPAIR_STATUS[st].cls, "border-current") : "border-line bg-surface text-muted")}
              >
                {REPAIR_STATUS[st].label}
              </button>
            ))}
          </div>
        </div>
        <ContactField kind="client" value={r.contactId} onChange={(contactId) => setR({ ...r, contactId })} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Appareil *">
            <Input value={r.device} onChange={(e) => setR({ ...r, device: e.target.value })} placeholder="Ex : Tecno Camon 20" />
          </Field>
          <Field label="IMEI">
            <Input inputMode="numeric" value={r.imei ?? ""} onChange={(e) => setR({ ...r, imei: e.target.value })} />
          </Field>
        </div>
        <Field label="Panne constatée">
          <TextArea rows={2} value={r.issue} onChange={(e) => setR({ ...r, issue: e.target.value })} placeholder="Écran cassé, ne charge plus…" />
        </Field>
        <Field label="Service réalisé">
          <TextArea rows={2} value={r.service} onChange={(e) => setR({ ...r, service: e.target.value })} placeholder="Remplacement écran, changement connecteur…" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix du service">
            <MoneyInput value={r.price} onChange={(price) => setR({ ...r, price })} />
          </Field>
          <Field label="Technicien">
            <Select value={r.technicianId ?? ""} onChange={(e) => setR({ ...r, technicianId: e.target.value || undefined })}>
              <option value="">—</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Dépenses du service</span>
          <div className="space-y-2">
            {r.expenses.map((e, i) => (
              <div key={e.id} className="rounded-2xl border border-line bg-surface p-3">
                <div className="flex gap-2">
                  <Input className="h-10 flex-1" value={e.label} onChange={(ev) => setExp(i, { label: ev.target.value })} placeholder="Pièce achetée, transport…" />
                  <button type="button" aria-label="Retirer" className="flex h-10 w-10 items-center justify-center rounded-full text-muted" onClick={() => setR({ ...r, expenses: r.expenses.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <MoneyInput className="[&_input]:h-10" value={e.amount} onChange={(amount) => setExp(i, { amount })} />
                  <Select className="h-10" value={e.accountId} onChange={(ev) => setExp(i, { accountId: ev.target.value as AccountId })}>
                    {ACCOUNTS.map((a) => (
                      <option key={a.id} value={a.id}>
                        Payé {a.short}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            ))}
          </div>
          <Button variant="secondary" block className="mt-2 border-dashed" onClick={() => setR({ ...r, expenses: [...r.expenses, { id: uid(), label: "", amount: 0, accountId: "poche" }] })}>
            <Plus className="h-5 w-5" /> Ajouter une dépense
          </Button>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Pièces prises dans le stock</span>
          <LinesEditor lines={r.parts} onChange={(parts) => setR({ ...r, parts })} mode="out" priceLabel="Coût de la pièce" reserved={reserved} defaultPrice="cost" addLabel="Utiliser une pièce du stock" />
        </div>

        <div className="rounded-2xl border border-line bg-surface p-3">
          <Row label="Prix du service" value={money(r.price)} />
          <Row label="Dépenses" value={`- ${money(expensesTotal)}`} />
          <Row label="Pièces du stock" value={`- ${money(partsCost || lineCost(r.parts))}`} />
          <Row label="Bénéfice" value={money(profit)} strong className={cn("border-t border-line pt-2 text-lg", profit < 0 && "text-rose-600")} />
        </div>

        <PaymentEditor value={pay} onChange={setPay} total={r.price} label="Paiement du client" creditLabel="Reste à payer par le client" />
        <DateField value={r.date} onChange={(date) => setR({ ...r, date })} label="Date de dépôt" />
        <PhotoPicker value={r.photoIds} onChange={(photoIds) => setR({ ...r, photoIds })} label="Photos (état à la réception, après réparation…)" />
        <Field label="Note">
          <TextArea value={r.note ?? ""} onChange={(e) => setR({ ...r, note: e.target.value })} placeholder="Accessoires laissés (chargeur, coque, carte SIM…)" />
        </Field>
      </fieldset>
    </Sheet>
  );
}
