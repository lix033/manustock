"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, Handshake, Receipt, ShoppingBag, ShoppingCart, Wrench } from "lucide-react";
import type { ActivityItem } from "@/lib/activity";
import { useData } from "@/lib/store";
import type { AccountId } from "@/lib/types";
import { ACCOUNTS, cn, fmtShort, money } from "@/lib/utils";
import { useOpenForm } from "./forms-provider";
import { Button } from "./ui";

const KIND_STYLE: Record<ActivityItem["kind"], { icon: typeof Receipt; cls: string }> = {
  vente: { icon: ShoppingCart, cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  achat: { icon: ShoppingBag, cls: "bg-brand-100 text-brand-700 dark:bg-brand-600/25 dark:text-brand-100" },
  reparation: { icon: Wrench, cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  deal: { icon: Handshake, cls: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" },
  argent: { icon: Receipt, cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" },
};

export function ActivityRow({ item, right, extra }: { item: ActivityItem; right?: ReactNode; extra?: ReactNode }) {
  const openForm = useOpenForm();
  const db = useData();
  const style = KIND_STYLE[item.kind];
  const Icon = item.kind === "argent" && item.subtitle === "Transfert" ? ArrowLeftRight : style.icon;
  const member = db.members.find((m) => m.id === item.memberId);
  return (
    <button type="button" onClick={() => openForm(item.req)} className="flex w-full items-center gap-3 px-3 py-3 text-left transition active:bg-slate-50 dark:active:bg-slate-800/60">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", style.cls)}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{item.title}</span>
        <span className="block truncate text-xs text-muted">
          {item.subtitle}
          {member && db.members.length > 1 ? ` · ${member.name}` : ""}
        </span>
        {extra}
      </span>
      <span className="shrink-0 text-right">
        {right ?? (
          <span className={cn("block font-bold tabular-nums", item.sign > 0 && "text-emerald-600 dark:text-emerald-400", item.sign < 0 && "text-rose-600 dark:text-rose-400")}>
            {item.sign > 0 ? "+" : item.sign < 0 ? "−" : ""}
            {money(item.amount)}
          </span>
        )}
        <span className="block text-xs text-muted">{fmtShort(item.date)}</span>
      </span>
    </button>
  );
}

/** Liste paginée (affiche 40 lignes, puis « voir plus ») */
export function ActivityList({ items, render, pageSize = 40 }: { items: ActivityItem[]; render?: (i: ActivityItem) => ReactNode; pageSize?: number }) {
  const [limit, setLimit] = useState(pageSize);
  const groups = useMemo(() => {
    const out: { day: string; items: ActivityItem[] }[] = [];
    const fmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    for (const it of items.slice(0, limit)) {
      const day = fmt.format(new Date(it.date));
      const last = out[out.length - 1];
      if (last?.day === day) last.items.push(it);
      else out.push({ day, items: [it] });
    }
    return out;
  }, [items, limit]);

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.day}>
          <p className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-muted first-letter:uppercase">{g.day}</p>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {g.items.map((it) => (render ? <div key={it.key}>{render(it)}</div> : <ActivityRow key={it.key} item={it} />))}
          </div>
        </div>
      ))}
      {items.length > limit && (
        <Button variant="secondary" block onClick={() => setLimit(limit + pageSize)}>
          Voir plus ({items.length - limit})
        </Button>
      )}
    </div>
  );
}

export function StatCard({ label, value, sub, tone, icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn"; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        {icon && <span className="text-muted">{icon}</span>}
      </div>
      <p
        className={cn(
          "mt-1 text-xl font-extrabold tabular-nums leading-tight md:text-2xl",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "bad" && "text-rose-600 dark:text-rose-400",
          tone === "warn" && "text-amber-600",
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

export function BalancesCard({ balances, onAccount }: { balances: Record<AccountId, number>; onAccount?: (a: AccountId) => void }) {
  const total = balances.poche + balances.flooz + balances.tmoney;
  return (
    <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 p-4 text-white shadow-lg shadow-brand-600/20">
      <p className="text-sm font-medium text-white/80">Trésorerie totale</p>
      <p className="mt-0.5 text-3xl font-extrabold tabular-nums">{money(total)}</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {ACCOUNTS.map((a) => (
          <button key={a.id} type="button" onClick={() => onAccount?.(a.id)} className="rounded-2xl bg-white/12 px-2.5 py-2 text-left backdrop-blur transition active:bg-white/20">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
              <span className="h-2 w-2 rounded-full" style={{ background: a.color }} />
              {a.short}
            </span>
            <span className={cn("mt-0.5 block truncate text-[15px] font-bold tabular-nums", balances[a.id] < 0 && "text-rose-200")}>{money(balances[a.id], false)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
