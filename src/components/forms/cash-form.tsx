"use client";

import { useMemo, useState } from "react";
import { remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { AccountId, CashKind, CashMove } from "@/lib/types";
import { ACCOUNTS, EXPENSE_CATEGORIES, cn, nowISO, uid } from "@/lib/utils";
import { Field, Input, MoneyInput, Segmented, Sheet, useFeedback } from "../ui";
import { DateField, HeaderActions, SaveFooter, canEdit } from "./common";

const KINDS: { value: CashKind; label: string }[] = [
  { value: "depense", label: "Dépense" },
  { value: "transfert", label: "Transfert" },
  { value: "apport", label: "Apport" },
  { value: "retrait", label: "Retrait" },
];

function AccountPick({ value, onChange, label, exclude }: { value?: AccountId; onChange: (a: AccountId) => void; label: string; exclude?: AccountId }) {
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      <div className="grid grid-cols-3 gap-2">
        {ACCOUNTS.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={a.id === exclude}
            onClick={() => onChange(a.id)}
            className={cn(
              "flex h-12 items-center justify-center gap-2 rounded-xl border-2 text-sm font-semibold transition disabled:opacity-30",
              value === a.id ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-100" : "border-line bg-surface",
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
            {a.short}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CashForm({ id, kind, onClose }: { id?: string; kind?: CashKind; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const original = useMemo(() => (id ? db.cash.find((s) => s.id === id) : undefined), [id, db.cash]);
  const { toast, confirm } = useFeedback();
  const [m, setM] = useState<CashMove>(
    () =>
      original ?? {
        id: "",
        date: nowISO(),
        kind: kind ?? "depense",
        from: "poche",
        to: kind === "transfert" ? "flooz" : "poche",
        amount: 0,
        fee: 0,
        label: "",
        category: "Autre",
        memberId: me?.id ?? "",
        createdAt: "",
      },
  );
  const editable = canEdit(me, original);
  const needsFrom = m.kind !== "apport";
  const needsTo = m.kind === "apport" || m.kind === "transfert";

  function save() {
    if (m.amount <= 0) return toast("Indiquez un montant", "error");
    if (m.kind === "transfert" && m.from === m.to) return toast("Choisissez deux comptes différents", "error");
    const label =
      m.label.trim() ||
      (m.kind === "depense" ? m.category ?? "Dépense" : m.kind === "transfert" ? "Transfert" : m.kind === "apport" ? "Apport en caisse" : "Retrait");
    const out: CashMove = {
      ...m,
      label,
      id: m.id || uid(),
      createdAt: m.createdAt || nowISO(),
      from: needsFrom ? m.from : undefined,
      to: needsTo ? m.to : undefined,
      fee: m.kind === "transfert" ? m.fee : 0,
      category: m.kind === "depense" ? m.category : undefined,
    };
    try {
      upsert("cash", out);
      toast("Mouvement enregistré");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  async function del() {
    if (!original) return;
    if (await confirm({ title: "Supprimer ce mouvement ?", confirm: "Supprimer", danger: true })) {
      remove("cash", original.id);
      toast("Mouvement supprimé");
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={original ? "Mouvement d'argent" : "Nouveau mouvement"}
      headerRight={original && editable && <HeaderActions onDelete={del} />}
      footer={editable && <SaveFooter onSave={save} />}
    >
      <fieldset disabled={!editable} className="min-w-0 space-y-4">
        <Segmented value={m.kind} onChange={(k) => setM({ ...m, kind: k, to: k === "transfert" && m.to === m.from ? ACCOUNTS.find((a) => a.id !== m.from)?.id : m.to })} options={KINDS} />
        <p className="text-xs text-muted">
          {m.kind === "depense" && "Frais de la boutique : loyer, électricité, transport, crédit…"}
          {m.kind === "transfert" && "Déplacer de l'argent entre Poche, Flooz et T-Money (dépôt, retrait chez un agent…)."}
          {m.kind === "apport" && "Argent ajouté dans la caisse par le gérant ou un associé."}
          {m.kind === "retrait" && "Argent sorti de la caisse pour usage personnel du gérant."}
        </p>
        <Field label="Montant">
          <MoneyInput autoFocus={!original} value={m.amount} onChange={(amount) => setM({ ...m, amount })} />
        </Field>
        {needsFrom && <AccountPick label={m.kind === "transfert" ? "Depuis" : "Payé depuis"} value={m.from} onChange={(from) => setM({ ...m, from })} />}
        {needsTo && <AccountPick label={m.kind === "transfert" ? "Vers" : "Sur le compte"} value={m.to} onChange={(to) => setM({ ...m, to })} exclude={m.kind === "transfert" ? m.from : undefined} />}
        {m.kind === "transfert" && (
          <Field label="Frais de transfert" hint="Frais prélevés par l'opérateur ou l'agent, comptés en dépense.">
            <MoneyInput value={m.fee ?? 0} onChange={(fee) => setM({ ...m, fee })} />
          </Field>
        )}
        {m.kind === "depense" && (
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-muted">Catégorie</span>
            <div className="flex flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setM({ ...m, category: c })}
                  className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", m.category === c ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface")}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label="Libellé">
          <Input value={m.label} onChange={(e) => setM({ ...m, label: e.target.value })} placeholder="Description (facultatif)" />
        </Field>
        <DateField value={m.date} onChange={(date) => setM({ ...m, date })} />
      </fieldset>
    </Sheet>
  );
}
