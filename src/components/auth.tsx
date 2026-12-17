"use client";

import { useState } from "react";
import { Delete, Lock, Store } from "lucide-react";
import { hashPin } from "@/lib/sha256";
import { login, updateDB, useData } from "@/lib/store";
import type { AccountId, Member } from "@/lib/types";
import { ACCOUNTS, MEMBER_COLORS, ROLES, cn, nowISO, uid } from "@/lib/utils";
import { Button, Field, Input, MoneyInput, useFeedback } from "./ui";

export function Avatar({ member, size = "md" }: { member: Pick<Member, "name" | "color">; size?: "sm" | "md" | "lg" }) {
  const initials = member.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white",
        size === "sm" && "h-8 w-8 text-xs",
        size === "md" && "h-11 w-11 text-sm",
        size === "lg" && "h-16 w-16 text-xl",
      )}
      style={{ background: member.color }}
    >
      {initials || "?"}
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30", className ?? "h-14 w-14")}>
      <Store className="h-1/2 w-1/2" />
    </span>
  );
}

// ---------------- Premier lancement ----------------

export function Onboarding() {
  const { toast } = useFeedback();
  const [step, setStep] = useState(0);
  const [shop, setShop] = useState("Manu Stock");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [bal, setBal] = useState<Record<AccountId, number>>({ poche: 0, flooz: 0, tmoney: 0 });

  function next() {
    if (step === 0) {
      if (!shop.trim() || !name.trim()) return toast("Remplissez le nom de la boutique et votre nom", "error");
      if (!/^\d{4}$/.test(pin)) return toast("Le code doit contenir 4 chiffres", "error");
      if (pin !== pin2) return toast("Les deux codes ne correspondent pas", "error");
      return setStep(1);
    }
    const id = uid();
    const admin: Member = { id, name: name.trim(), role: "admin", pinHash: hashPin(id, pin), color: MEMBER_COLORS[0], createdAt: nowISO(), active: true };
    updateDB((d) => ({ ...d, settings: { ...d.settings, shopName: shop.trim(), initialBalances: bal }, members: [admin] }));
    login(id);
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo className="mx-auto h-16 w-16" />
          <h1 className="mt-4 text-2xl font-extrabold">Bienvenue sur Manu Stock</h1>
          <p className="mt-1 text-sm text-muted">{step === 0 ? "Créons le compte du gérant." : "Combien d'argent avez-vous aujourd'hui ?"}</p>
        </div>
        {step === 0 ? (
          <div className="space-y-4">
            <Field label="Nom de la boutique">
              <Input value={shop} onChange={(e) => setShop(e.target.value)} />
            </Field>
            <Field label="Votre nom (gérant)">
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Emmanuel" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Code à 4 chiffres">
                <Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
              </Field>
              <Field label="Confirmer le code">
                <Input type="password" inputMode="numeric" maxLength={4} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} />
              </Field>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {ACCOUNTS.map((a) => (
              <Field key={a.id} label={`Solde actuel ${a.label}`}>
                <MoneyInput value={bal[a.id]} onChange={(v) => setBal({ ...bal, [a.id]: v })} />
              </Field>
            ))}
            <p className="text-xs text-muted">Modifiable plus tard dans Paramètres.</p>
          </div>
        )}
        <Button block size="lg" className="mt-6" onClick={next}>
          {step === 0 ? "Continuer" : "Commencer"}
        </Button>
        {step === 1 && (
          <Button block variant="ghost" className="mt-2" onClick={() => setStep(0)}>
            Retour
          </Button>
        )}
        <p className="mt-6 text-center text-xs text-muted">Les données restent sur ce téléphone. Pensez à faire des sauvegardes régulières.</p>
      </div>
    </div>
  );
}

// ---------------- Écran de verrouillage ----------------

export function LockScreen() {
  const db = useData();
  const members = db.members.filter((m) => m.active);
  const [selected, setSelected] = useState<Member | null>(members.length === 1 ? members[0] : null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [tries, setTries] = useState(0);
  const [blocked, setBlocked] = useState(false);

  function press(d: string) {
    if (!selected || pin.length >= 4) return;
    if (blocked) return;
    const next = pin + d;
    setError(false);
    setPin(next);
    if (next.length === 4) {
      if (hashPin(selected.id, next) === selected.pinHash) {
        login(selected.id);
      } else {
        const t = tries + 1;
        setTries(t);
        setError(true);
        navigator.vibrate?.([60, 40, 60]);
        if (t >= 5) {
          setBlocked(true);
          setTries(0);
          setTimeout(() => setBlocked(false), 30_000);
        }
        setTimeout(() => setPin(""), 350);
      }
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-between px-5 py-10">
      <div className="text-center">
        <Logo className="mx-auto h-14 w-14" />
        <h1 className="mt-3 text-xl font-extrabold">{db.settings.shopName}</h1>
      </div>

      {!selected ? (
        <div className="w-full max-w-sm">
          <p className="mb-4 text-center text-sm font-medium text-muted">Qui êtes-vous ?</p>
          <div className="space-y-2">
            {members.map((m) => (
              <button key={m.id} type="button" onClick={() => setSelected(m)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left active:scale-[0.99]">
                <Avatar member={m} />
                <span>
                  <span className="block font-semibold">{m.name}</span>
                  <span className="block text-xs text-muted">{ROLES[m.role]}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-xs">
          <div className="mb-6 flex flex-col items-center">
            <Avatar member={selected} size="lg" />
            <p className="mt-2 font-semibold">{selected.name}</p>
            <p className={cn("mt-1 h-5 text-sm", error ? "text-rose-600" : "text-muted")}>
              {blocked ? "Trop d'essais, patientez 30 s" : error ? "Code incorrect" : "Entrez votre code"}
            </p>
            <div className={cn("mt-4 flex gap-4", error && "animate-[pop-in_0.2s]")}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn("h-3.5 w-3.5 rounded-full border-2", i < pin.length ? (error ? "border-rose-600 bg-rose-600" : "border-brand-600 bg-brand-600") : "border-slate-300 dark:border-slate-600")} />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <PadKey key={d} onClick={() => press(d)}>
                {d}
              </PadKey>
            ))}
            <button type="button" className="h-16 text-sm font-medium text-muted" onClick={() => { setSelected(null); setPin(""); }} disabled={members.length === 1}>
              {members.length > 1 ? "Changer" : ""}
            </button>
            <PadKey onClick={() => press("0")}>0</PadKey>
            <button type="button" aria-label="Effacer" className="flex h-16 items-center justify-center text-muted" onClick={() => setPin(pin.slice(0, -1))}>
              <Delete className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Lock className="h-3.5 w-3.5" /> Données stockées uniquement sur cet appareil
      </p>
    </div>
  );
}

function PadKey({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-16 rounded-2xl bg-surface text-2xl font-semibold shadow-sm ring-1 ring-line transition active:scale-95 active:bg-slate-100 dark:active:bg-slate-800">
      {children}
    </button>
  );
}
