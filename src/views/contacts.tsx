"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Pencil, Phone, Trash2, UserPlus, Users } from "lucide-react";
import { activity } from "@/lib/activity";
import { paid, purchaseTotal, saleTotal } from "@/lib/ledger";
import { remove, upsert, useCurrentMember, useData } from "@/lib/store";
import type { Contact, DB } from "@/lib/types";
import { cn, matches, money, nowISO, sum, uid } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { ActivityRow } from "@/components/lists";
import { Button, Empty, Field, Input, Row, SearchInput, SectionTitle, Segmented, Sheet, TextArea, useFeedback } from "@/components/ui";

/** Solde d'un contact : > 0 il nous doit, < 0 nous lui devons */
function balanceOf(db: DB, id: string) {
  let due = 0;
  for (const s of db.sales) if (s.contactId === id) due += saleTotal(s) - paid(s.payments);
  for (const r of db.repairs) if (r.contactId === id && r.status === "livre") due += r.price - paid(r.payments);
  for (const p of db.purchases) if (p.contactId === id) due -= purchaseTotal(p) - paid(p.payments);
  return due;
}

export function ContactsView() {
  const db = useData();
  const [kind, setKind] = useState<Contact["kind"]>("client");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Contact | "new" | null>(null);

  const rows = useMemo(
    () =>
      db.contacts
        .filter((c) => c.kind === kind && matches(q, c.name, c.phone))
        .map((c) => ({ c, bal: balanceOf(db, c.id) }))
        .sort((a, b) => Math.abs(b.bal) - Math.abs(a.bal) || a.c.name.localeCompare(b.c.name)),
    [db, kind, q],
  );
  const totalDue = sum(rows, (r) => r.bal);

  return (
    <>
      <PageHeader title="Clients & fournisseurs" subtitle={totalDue ? (totalDue > 0 ? `On vous doit ${money(totalDue)}` : `Vous devez ${money(-totalDue)}`) : undefined} />
      <Page>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "client", label: `Clients (${db.contacts.filter((c) => c.kind === "client").length})` },
            { value: "fournisseur", label: `Fournisseurs (${db.contacts.filter((c) => c.kind === "fournisseur").length})` },
          ]}
        />
        <div className="mt-3">
          <SearchInput value={q} onChange={setQ} placeholder="Nom ou téléphone…" />
        </div>
        <div className="mt-4">
          {rows.length === 0 ? (
            <Empty icon={<Users className="h-8 w-8" />} title={`Aucun ${kind}`} text="Ils sont aussi créés directement depuis une vente, un achat ou une réparation." />
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {rows.map(({ c, bal }) => (
                <button key={c.id} type="button" onClick={() => setOpen(c.id)} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-muted dark:bg-slate-800">{c.name[0]?.toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="block text-xs text-muted">{c.phone || "Pas de numéro"}</span>
                  </span>
                  {bal !== 0 && (
                    <span className={cn("text-right text-sm font-bold tabular-nums", bal > 0 ? "text-amber-600" : "text-rose-600")}>
                      <span className="block text-[10px] font-semibold uppercase text-muted">{bal > 0 ? "Doit" : "À payer"}</span>
                      {money(Math.abs(bal))}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <Button block className="mt-4" onClick={() => setEditing("new")}>
          <UserPlus className="h-5 w-5" /> Nouveau {kind}
        </Button>
      </Page>
      {open && <ContactDetail id={open} onClose={() => setOpen(null)} onEdit={(c) => setEditing(c)} />}
      {editing && <ContactEdit contact={editing === "new" ? undefined : editing} kind={kind} onClose={() => setEditing(null)} />}
    </>
  );
}

function ContactDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (c: Contact) => void }) {
  const db = useData();
  const c = db.contacts.find((x) => x.id === id);
  const ops = useMemo(() => {
    const ids = new Set([...db.sales, ...db.purchases, ...db.repairs, ...db.deals].filter((o) => o.contactId === id).map((o) => o.id));
    return activity(db).filter((a) => ids.has(a.key));
  }, [db, id]);
  if (!c) return null;
  const bal = balanceOf(db, c.id);
  const phoneDigits = c.phone?.replace(/\D/g, "") ?? "";
  const wa = phoneDigits.length === 8 ? `228${phoneDigits}` : phoneDigits;

  return (
    <Sheet
      open
      onClose={onClose}
      title={c.name}
      size="lg"
      footer={
        <Button block variant="secondary" onClick={() => onEdit(c)}>
          <Pencil className="h-4 w-4" /> Modifier
        </Button>
      }
    >
      <div className="space-y-4">
        {c.phone && (
          <div className="grid grid-cols-2 gap-2">
            <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface font-semibold">
              <Phone className="h-5 w-5 text-brand-600" /> Appeler
            </a>
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface font-semibold">
              <MessageCircle className="h-5 w-5 text-emerald-600" /> WhatsApp
            </a>
          </div>
        )}
        <div className="rounded-2xl border border-line bg-surface p-3">
          <Row label="Téléphone" value={c.phone || "—"} />
          <Row label="Opérations" value={ops.length} />
          <Row label={bal >= 0 ? "Nous doit" : "Nous lui devons"} value={money(Math.abs(bal))} strong className={bal > 0 ? "text-amber-600" : bal < 0 ? "text-rose-600" : ""} />
        </div>
        {c.note && <p className="whitespace-pre-wrap rounded-2xl bg-surface p-3 text-sm">{c.note}</p>}
        {bal !== 0 && <p className="text-xs text-muted">Pour solder, ouvrez l&apos;opération concernée et complétez le paiement (mode « Partiel »).</p>}
        <SectionTitle>Historique</SectionTitle>
        {ops.length ? (
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {ops.map((o) => (
              <ActivityRow key={o.key} item={o} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Aucune opération.</p>
        )}
      </div>
    </Sheet>
  );
}

function ContactEdit({ contact, kind, onClose }: { contact?: Contact; kind: Contact["kind"]; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const { toast, confirm } = useFeedback();
  const [c, setC] = useState<Contact>(() => contact ?? { id: "", kind, name: "", createdAt: "" });
  const used = contact && [...db.sales, ...db.purchases, ...db.repairs, ...db.deals].some((o) => o.contactId === contact.id);

  function save() {
    if (!c.name.trim()) return toast("Indiquez un nom", "error");
    upsert("contacts", { ...c, name: c.name.trim(), phone: c.phone?.trim() || undefined, id: c.id || uid(), createdAt: c.createdAt || nowISO() });
    toast("Enregistré");
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={contact ? "Modifier" : `Nouveau ${kind}`}
      headerRight={
        contact &&
        !used &&
        me?.role === "admin" && (
          <button
            type="button"
            aria-label="Supprimer"
            className="flex h-11 w-11 items-center justify-center rounded-full text-rose-600"
            onClick={async () => {
              if (await confirm({ title: "Supprimer ce contact ?", confirm: "Supprimer", danger: true })) {
                remove("contacts", contact.id);
                onClose();
              }
            }}
          >
            <Trash2 className="h-5 w-5" />
          </button>
        )
      }
      footer={
        <Button block size="lg" onClick={save}>
          Enregistrer
        </Button>
      }
    >
      <div className="space-y-4">
        <Segmented
          value={c.kind}
          onChange={(k) => setC({ ...c, kind: k })}
          options={[
            { value: "client", label: "Client" },
            { value: "fournisseur", label: "Fournisseur" },
          ]}
        />
        <Field label="Nom">
          <Input autoFocus={!contact} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
        </Field>
        <Field label="Téléphone">
          <Input inputMode="tel" value={c.phone ?? ""} onChange={(e) => setC({ ...c, phone: e.target.value })} placeholder="90 00 00 00" />
        </Field>
        <Field label="Note">
          <TextArea value={c.note ?? ""} onChange={(e) => setC({ ...c, note: e.target.value })} placeholder="Quartier, habitudes…" />
        </Field>
      </div>
    </Sheet>
  );
}
