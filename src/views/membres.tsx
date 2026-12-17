"use client";

import { useState } from "react";
import { KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { hashPin } from "@/lib/sha256";
import { upsert, useCurrentMember, useData } from "@/lib/store";
import type { Member, Role } from "@/lib/types";
import { MAX_MEMBERS, MEMBER_COLORS, ROLES, cn, nowISO, uid } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { Avatar } from "@/components/auth";
import { Badge, Button, Field, Input, Segmented, Sheet, useFeedback } from "@/components/ui";

export function MembresView() {
  const db = useData();
  const me = useCurrentMember();
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  const isAdmin = me?.role === "admin";
  const active = db.members.filter((m) => m.active);

  return (
    <>
      <PageHeader title="Membres" subtitle={`${active.length} / ${MAX_MEMBERS} personnes`} />
      <Page>
        <div className="space-y-2">
          {db.members.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={!isAdmin && m.id !== me?.id}
              onClick={() => setEditing(m)}
              className={cn("flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left active:scale-[0.99] disabled:active:scale-100", !m.active && "opacity-50")}
            >
              <Avatar member={m} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {m.name} {m.id === me?.id && <span className="text-xs font-normal text-muted">(vous)</span>}
                </span>
                <span className="block text-xs text-muted">{m.active ? ROLES[m.role] : "Désactivé"}</span>
              </span>
              {m.role === "admin" && (
                <Badge className="bg-brand-100 text-brand-700 dark:bg-brand-600/25 dark:text-brand-100">
                  <ShieldCheck className="mr-1 h-3 w-3" /> Gérant
                </Badge>
              )}
            </button>
          ))}
        </div>
        {isAdmin && active.length < MAX_MEMBERS && (
          <Button block className="mt-4" onClick={() => setEditing("new")}>
            <UserPlus className="h-5 w-5" /> Ajouter un membre
          </Button>
        )}
        <div className="mt-6 rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
          <p className="mb-1 font-semibold text-foreground">Droits</p>
          <p>
            <b>Gérant</b> : tout, y compris membres, paramètres, suppression de n&apos;importe quelle opération et annulation des comptages.
          </p>
          <p className="mt-1">
            <b>Vendeur / Technicien</b> : enregistrent toutes les opérations et ne modifient ou suppriment que les leurs. Le technicien peut mettre à jour toutes les réparations.
          </p>
          <p className="mt-2">Chaque opération garde le nom de la personne qui l&apos;a saisie.</p>
        </div>
      </Page>
      {editing && <MemberEdit member={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function MemberEdit({ member, onClose }: { member?: Member; onClose: () => void }) {
  const db = useData();
  const me = useCurrentMember();
  const { toast, confirm } = useFeedback();
  const isAdmin = me?.role === "admin";
  const isSelf = member?.id === me?.id;
  const usedColors = new Set(db.members.map((m) => m.color));
  const [name, setName] = useState(member?.name ?? "");
  const [role, setRole] = useState<Role>(member?.role ?? "vendeur");
  const [color, setColor] = useState(member?.color ?? MEMBER_COLORS.find((c) => !usedColors.has(c)) ?? MEMBER_COLORS[1]);
  const [pin, setPin] = useState("");
  const admins = db.members.filter((m) => m.active && m.role === "admin");

  function save() {
    if (!name.trim()) return toast("Indiquez un nom", "error");
    if (!member && !/^\d{4}$/.test(pin)) return toast("Le code doit contenir 4 chiffres", "error");
    if (member && pin && !/^\d{4}$/.test(pin)) return toast("Le code doit contenir 4 chiffres", "error");
    if (member?.role === "admin" && role !== "admin" && admins.length <= 1) return toast("Il faut au moins un gérant", "error");
    const id = member?.id ?? uid();
    const out: Member = {
      id,
      name: name.trim(),
      role: isAdmin ? role : member!.role,
      color,
      active: member?.active ?? true,
      createdAt: member?.createdAt ?? nowISO(),
      pinHash: pin ? hashPin(id, pin) : member!.pinHash,
    };
    upsert("members", out);
    toast(member ? "Membre modifié" : "Membre ajouté");
    onClose();
  }

  async function toggleActive() {
    if (!member) return;
    if (member.active) {
      if (isSelf) return toast("Vous ne pouvez pas vous désactiver", "error");
      if (member.role === "admin" && admins.length <= 1) return toast("Il faut au moins un gérant", "error");
      if (!(await confirm({ title: `Désactiver ${member.name} ?`, text: "Il ne pourra plus se connecter. Son historique est conservé.", confirm: "Désactiver", danger: true }))) return;
    } else if (db.members.filter((m) => m.active).length >= MAX_MEMBERS) {
      return toast(`Maximum ${MAX_MEMBERS} membres actifs`, "error");
    }
    upsert("members", { ...member, active: !member.active });
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={member ? member.name : "Nouveau membre"}
      footer={
        <div className="flex gap-2">
          {member && isAdmin && !isSelf && (
            <Button variant="secondary" onClick={toggleActive}>
              {member.active ? "Désactiver" : "Réactiver"}
            </Button>
          )}
          <Button block size="lg" className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-center">
          <Avatar member={{ name: name || "?", color }} size="lg" />
        </div>
        <Field label="Nom">
          <Input autoFocus={!member} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {isAdmin && (
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-muted">Rôle</span>
            <Segmented value={role} onChange={setRole} options={(Object.keys(ROLES) as Role[]).map((r) => ({ value: r, label: ROLES[r] }))} />
          </div>
        )}
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Couleur</span>
          <div className="flex gap-3">
            {MEMBER_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Couleur ${c}`} onClick={() => setColor(c)} className={cn("h-10 w-10 rounded-full ring-offset-2 ring-offset-background", color === c && "ring-2 ring-foreground")} style={{ background: c }} />
            ))}
          </div>
        </div>
        <Field label={member ? "Nouveau code (laisser vide pour garder l'actuel)" : "Code à 4 chiffres"} hint={<span className="inline-flex items-center gap-1"><KeyRound className="h-3 w-3" /> Code personnel pour ouvrir l&apos;application</span>}>
          <Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        </Field>
      </div>
    </Sheet>
  );
}
