"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { CashKind } from "@/lib/types";
import { useData } from "@/lib/store";
import { SaleForm } from "./forms/sale-form";
import { PurchaseForm } from "./forms/purchase-form";
import { RepairForm } from "./forms/repair-form";
import { DealForm } from "./forms/deal-form";
import { CashForm } from "./forms/cash-form";
import { ArticleForm } from "./forms/article-form";

export type FormKind = "sale" | "purchase" | "repair" | "deal" | "cash" | "article";
export interface FormReq {
  kind: FormKind;
  id?: string;
  cashKind?: CashKind;
}

const Ctx = createContext<(req: FormReq) => void>(() => {});

export function FormsProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<(FormReq & { key: number }) | null>(null);
  const open = useCallback((r: FormReq) => setReq({ ...r, key: Date.now() }), []);
  const close = useCallback(() => setReq(null), []);
  const db = useData();

  return (
    <Ctx.Provider value={open}>
      {children}
      {req?.kind === "sale" && <SaleForm key={req.key} id={req.id} onClose={close} />}
      {req?.kind === "purchase" && <PurchaseForm key={req.key} id={req.id} onClose={close} />}
      {req?.kind === "repair" && <RepairForm key={req.key} id={req.id} onClose={close} />}
      {req?.kind === "deal" && <DealForm key={req.key} id={req.id} onClose={close} />}
      {req?.kind === "cash" && <CashForm key={req.key} id={req.id} kind={req.cashKind} onClose={close} />}
      {req?.kind === "article" && <ArticleForm open article={req.id ? db.articles.find((a) => a.id === req.id) : undefined} onClose={close} />}
    </Ctx.Provider>
  );
}

export function useOpenForm() {
  return useContext(Ctx);
}
