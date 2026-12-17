"use client";

import { useState } from "react";
import { useCurrentMember, upsert } from "@/lib/store";
import type { Article, ArticleCategory, ArticleCondition } from "@/lib/types";
import { CATEGORIES, CONDITIONS, nowISO, uid } from "@/lib/utils";
import { Button, Field, Input, MoneyInput, Segmented, Select, Sheet, TextArea, useFeedback } from "../ui";
import { PhotoPicker } from "../photos";

function blank(name = ""): Article {
  return {
    id: "",
    name,
    category: "telephone",
    condition: "neuf",
    sellPrice: 0,
    initialQty: 0,
    initialCost: 0,
    minStock: 1,
    photoIds: [],
    createdAt: "",
  };
}

export function ArticleForm({
  open,
  onClose,
  article,
  initialName,
  hideInitialStock,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  article?: Article;
  initialName?: string;
  /** Création depuis un achat/deal : la quantité vient de l'opération */
  hideInitialStock?: boolean;
  onSaved?: (a: Article) => void;
}) {
  return open ? <Inner key={article?.id ?? "new"} {...{ onClose, article, initialName, hideInitialStock, onSaved }} /> : null;
}

function Inner({
  onClose,
  article,
  initialName,
  hideInitialStock,
  onSaved,
}: {
  onClose: () => void;
  article?: Article;
  initialName?: string;
  hideInitialStock?: boolean;
  onSaved?: (a: Article) => void;
}) {
  const me = useCurrentMember();
  const { toast } = useFeedback();
  const [a, setA] = useState<Article>(() => article ?? blank(initialName));
  const set = <K extends keyof Article>(k: K, v: Article[K]) => setA((x) => ({ ...x, [k]: v }));
  const isNew = !article;

  function save() {
    if (!a.name.trim()) return toast("Le nom de l'article est obligatoire", "error");
    const out: Article = {
      ...a,
      name: a.name.trim(),
      brand: a.brand?.trim() || undefined,
      model: a.model?.trim() || undefined,
      imei: a.imei?.trim() || undefined,
      id: a.id || uid(),
      createdAt: a.createdAt || nowISO(),
      memberId: a.memberId ?? me?.id,
    };
    try {
      upsert("articles", out);
      toast(isNew ? "Article créé" : "Article modifié");
      onSaved?.(out);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Nouvel article" : "Modifier l'article"}
      footer={
        <Button block size="lg" onClick={save}>
          Enregistrer
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Désignation *">
          <Input autoFocus={isNew} value={a.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex : iPhone 12 128 Go noir" />
        </Field>
        <Field label="Catégorie">
          <Select value={a.category} onChange={(e) => set("category", e.target.value as ArticleCategory)}>
            {Object.entries(CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marque">
            <Input value={a.brand ?? ""} onChange={(e) => set("brand", e.target.value)} placeholder="Samsung, Tecno…" />
          </Field>
          <Field label="Modèle">
            <Input value={a.model ?? ""} onChange={(e) => set("model", e.target.value)} placeholder="A14, Spark 10…" />
          </Field>
        </div>
        {a.category === "telephone" && (
          <Field label="IMEI / N° de série" hint="Conseillé pour les téléphones : retrouve l'appareil en cas de litige.">
            <Input inputMode="numeric" value={a.imei ?? ""} onChange={(e) => set("imei", e.target.value)} placeholder="35xxxxxxxxxxxxx" />
          </Field>
        )}
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">État</span>
          <Segmented value={a.condition} onChange={(v) => set("condition", v as ArticleCondition)} options={Object.entries(CONDITIONS).map(([value, label]) => ({ value: value as ArticleCondition, label }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix de vente">
            <MoneyInput value={a.sellPrice} onChange={(v) => set("sellPrice", v)} />
          </Field>
          <Field label="Alerte stock bas">
            <Input inputMode="numeric" value={a.minStock} onChange={(e) => set("minStock", parseInt(e.target.value.replace(/\D/g, "") || "0", 10))} />
          </Field>
        </div>
        {isNew && !hideInitialStock && (
          <div className="rounded-2xl border border-line bg-surface p-3">
            <p className="mb-2 text-sm font-semibold">Stock déjà en boutique</p>
            <p className="mb-3 text-xs text-muted">Pour un article déjà présent avant l&apos;utilisation de l&apos;app. Sinon, passez par un Achat.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantité">
                <Input inputMode="numeric" value={a.initialQty || ""} placeholder="0" onChange={(e) => set("initialQty", parseInt(e.target.value.replace(/\D/g, "") || "0", 10))} />
              </Field>
              <Field label="Coût unitaire">
                <MoneyInput value={a.initialCost} onChange={(v) => set("initialCost", v)} />
              </Field>
            </div>
          </div>
        )}
        <PhotoPicker value={a.photoIds} onChange={(v) => set("photoIds", v)} />
        <Field label="Note">
          <TextArea value={a.note ?? ""} onChange={(e) => set("note", e.target.value)} placeholder="Couleur, capacité, défauts…" />
        </Field>
      </div>
    </Sheet>
  );
}
