"use client";

import type { ReactNode } from "react";
import { Share2, Trash2 } from "lucide-react";
import type { Member } from "@/lib/types";
import { fromLocalInput, toLocalInput } from "@/lib/utils";
import { Button, Field, IconButton, Input } from "../ui";

export function DateField({ value, onChange, label = "Date" }: { value: string; onChange: (iso: string) => void; label?: string }) {
  return (
    <Field label={label}>
      <Input type="datetime-local" value={toLocalInput(value)} onChange={(e) => onChange(fromLocalInput(e.target.value))} />
    </Field>
  );
}

export function canEdit(me: Member | null, op?: { memberId?: string }) {
  if (!me) return false;
  if (!op) return true;
  return me.role === "admin" || op.memberId === me.id;
}

export function SaveFooter({ onSave, label = "Enregistrer", disabled, extra }: { onSave: () => void; label?: string; disabled?: boolean; extra?: ReactNode }) {
  return (
    <div className="flex gap-2">
      {extra}
      <Button block size="lg" onClick={onSave} disabled={disabled} className="flex-1">
        {label}
      </Button>
    </div>
  );
}

export function HeaderActions({ onDelete, onShare }: { onDelete?: () => void; onShare?: () => void }) {
  return (
    <>
      {onShare && (
        <IconButton label="Partager" onClick={onShare}>
          <Share2 className="h-5 w-5" />
        </IconButton>
      )}
      {onDelete && (
        <IconButton label="Supprimer" onClick={onDelete} className="text-rose-600">
          <Trash2 className="h-5 w-5" />
        </IconButton>
      )}
    </>
  );
}

/** Partage d'un reçu : feuille de partage du téléphone, sinon WhatsApp */
export async function shareText(text: string, phone?: string) {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const digits = phone?.replace(/\D/g, "") ?? "";
  const intl = digits.length === 8 ? `228${digits}` : digits; // numéros togolais à 8 chiffres
  window.open(`https://wa.me/${intl}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
