// Calculs dérivés : le stock et les soldes ne sont jamais saisis, ils sont
// recalculés à partir des opérations. Supprimer ou corriger une opération
// remet donc automatiquement le stock et les comptes à jour.

import type { AccountId, Article, DB, Deal, Line, Payment, Purchase, Repair, Sale } from "./types";
import { inRange, sum } from "./utils";

export type MoveType = "initial" | "achat" | "vente" | "reparation" | "deal_in" | "deal_out" | "inventaire";

export interface StockMove {
  articleId: string;
  date: string;
  qty: number; // + entrée / - sortie
  unitCost: number;
  unitPrice?: number;
  type: MoveType;
  refId: string;
}

export interface AccountFlow {
  accountId: AccountId;
  date: string;
  amount: number; // + encaissement / - décaissement
  type: "initial" | "achat" | "vente" | "reparation" | "rep_depense" | "deal" | "depense" | "apport" | "retrait" | "transfert" | "frais";
  refId: string;
  label: string;
}

export interface ArticleState {
  qty: number;
  avgCost: number;
  value: number;
  in: number;
  out: number;
}

export interface Ledger {
  moves: StockMove[];
  flows: AccountFlow[];
  stock: Map<string, ArticleState>;
  balances: Record<AccountId, number>;
}

const cache = new WeakMap<DB, Ledger>();

export const lineTotal = (lines: Line[]) => sum(lines, (l) => l.qty * l.unitPrice);
export const lineCost = (lines: Line[]) => sum(lines, (l) => l.qty * (l.unitCost ?? 0));
export const paid = (p: Payment[]) => sum(p, (x) => x.amount);

export const purchaseTotal = (p: Purchase) => lineTotal(p.lines);
export const saleTotal = (s: Sale) => Math.max(0, lineTotal(s.lines) - (s.discount || 0));
export const saleMargin = (s: Sale) => saleTotal(s) - lineCost(s.lines);

export const repairCosts = (r: Repair) => sum(r.expenses, (e) => e.amount) + lineCost(r.parts);
export const repairProfit = (r: Repair) => (r.status === "annule" ? 0 : r.price - repairCosts(r));

export function dealValues(d: Deal) {
  const valueOut = lineTotal(d.linesOut);
  const valueIn = lineTotal(d.linesIn);
  const costOut = lineCost(d.linesOut);
  const soulte = valueOut - valueIn; // >0 : le client paie la différence
  const profit = d.type === "commission" ? d.commission : valueOut - costOut + (d.commission || 0);
  return { valueOut, valueIn, costOut, soulte, profit };
}

export function computeLedger(db: DB): Ledger {
  const hit = cache.get(db);
  if (hit) return hit;

  const moves: StockMove[] = [];
  const flows: AccountFlow[] = [];

  for (const a of db.articles) {
    if (a.initialQty) {
      moves.push({ articleId: a.id, date: a.createdAt, qty: a.initialQty, unitCost: a.initialCost, type: "initial", refId: a.id });
    }
  }
  for (const p of db.purchases) {
    for (const l of p.lines) moves.push({ articleId: l.articleId, date: p.date, qty: l.qty, unitCost: l.unitPrice, unitPrice: l.unitPrice, type: "achat", refId: p.id });
    for (const pay of p.payments) flows.push({ accountId: pay.accountId, date: p.date, amount: -pay.amount, type: "achat", refId: p.id, label: "Achat" });
  }
  for (const s of db.sales) {
    for (const l of s.lines) moves.push({ articleId: l.articleId, date: s.date, qty: -l.qty, unitCost: l.unitCost ?? 0, unitPrice: l.unitPrice, type: "vente", refId: s.id });
    for (const pay of s.payments) flows.push({ accountId: pay.accountId, date: s.date, amount: pay.amount, type: "vente", refId: s.id, label: "Vente" });
  }
  for (const r of db.repairs) {
    if (r.status !== "annule") {
      for (const l of r.parts) moves.push({ articleId: l.articleId, date: r.date, qty: -l.qty, unitCost: l.unitCost ?? 0, type: "reparation", refId: r.id });
    }
    for (const pay of r.payments) flows.push({ accountId: pay.accountId, date: r.date, amount: pay.amount, type: "reparation", refId: r.id, label: `Réparation ${r.device}` });
    for (const e of r.expenses) flows.push({ accountId: e.accountId, date: r.date, amount: -e.amount, type: "rep_depense", refId: r.id, label: `Dépense réparation : ${e.label}` });
  }
  for (const d of db.deals) {
    for (const l of d.linesIn) moves.push({ articleId: l.articleId, date: d.date, qty: l.qty, unitCost: l.unitPrice, unitPrice: l.unitPrice, type: "deal_in", refId: d.id });
    for (const l of d.linesOut) moves.push({ articleId: l.articleId, date: d.date, qty: -l.qty, unitCost: l.unitCost ?? 0, unitPrice: l.unitPrice, type: "deal_out", refId: d.id });
    for (const pay of d.payments) flows.push({ accountId: pay.accountId, date: d.date, amount: pay.amount, type: "deal", refId: d.id, label: d.type === "commission" ? `Commission ${d.label ?? ""}` : "Deal échange" });
  }
  for (const c of db.counts) {
    for (const l of c.lines) {
      const diff = l.counted - l.expected;
      if (diff) moves.push({ articleId: l.articleId, date: c.date, qty: diff, unitCost: l.unitCost, type: "inventaire", refId: c.id });
    }
  }
  for (const m of db.cash) {
    if (m.kind === "depense" && m.from) flows.push({ accountId: m.from, date: m.date, amount: -m.amount, type: "depense", refId: m.id, label: m.label });
    if (m.kind === "retrait" && m.from) flows.push({ accountId: m.from, date: m.date, amount: -m.amount, type: "retrait", refId: m.id, label: m.label });
    if (m.kind === "apport" && m.to) flows.push({ accountId: m.to, date: m.date, amount: m.amount, type: "apport", refId: m.id, label: m.label });
    if (m.kind === "transfert" && m.from && m.to) {
      flows.push({ accountId: m.from, date: m.date, amount: -m.amount, type: "transfert", refId: m.id, label: m.label });
      flows.push({ accountId: m.to, date: m.date, amount: m.amount, type: "transfert", refId: m.id, label: m.label });
      if (m.fee) flows.push({ accountId: m.from, date: m.date, amount: -m.fee, type: "frais", refId: m.id, label: `Frais : ${m.label}` });
    }
  }

  moves.sort((a, b) => a.date.localeCompare(b.date));
  flows.sort((a, b) => b.date.localeCompare(a.date));

  // Coût moyen pondéré (CUMP) recalculé à chaque entrée
  const stock = new Map<string, ArticleState>();
  for (const a of db.articles) stock.set(a.id, { qty: 0, avgCost: a.initialCost || 0, value: 0, in: 0, out: 0 });
  for (const m of moves) {
    const s = stock.get(m.articleId);
    if (!s) continue;
    if (m.qty > 0 && m.type !== "inventaire") {
      const base = Math.max(0, s.qty);
      const newQty = base + m.qty;
      s.avgCost = newQty > 0 ? (base * s.avgCost + m.qty * m.unitCost) / newQty : m.unitCost;
      s.in += m.qty;
    } else if (m.qty < 0) {
      s.out += -m.qty;
    }
    s.qty += m.qty;
  }
  for (const s of stock.values()) {
    s.avgCost = Math.round(s.avgCost);
    s.value = Math.max(0, s.qty) * s.avgCost;
  }

  const balances: Record<AccountId, number> = { ...db.settings.initialBalances };
  for (const f of flows) balances[f.accountId] = (balances[f.accountId] ?? 0) + f.amount;

  const ledger = { moves, flows, stock, balances };
  cache.set(db, ledger);
  return ledger;
}

export function stockOf(l: Ledger, articleId: string): ArticleState {
  return l.stock.get(articleId) ?? { qty: 0, avgCost: 0, value: 0, in: 0, out: 0 };
}

export function articleLabel(a?: Article) {
  if (!a) return "Article supprimé";
  return a.name;
}

/** Valeur du stock à une date (quantités reconstituées, au coût moyen actuel) */
export function stockAt(db: DB, l: Ledger, at: Date) {
  const qty = new Map<string, number>();
  for (const m of l.moves) {
    if (new Date(m.date).getTime() >= at.getTime()) break;
    qty.set(m.articleId, (qty.get(m.articleId) ?? 0) + m.qty);
  }
  let value = 0;
  let units = 0;
  for (const a of db.articles) {
    const q = Math.max(0, qty.get(a.id) ?? 0);
    units += q;
    value += q * stockOf(l, a.id).avgCost;
  }
  return { value, units, qty };
}

export interface PeriodReport {
  sales: { count: number; revenue: number; cost: number; margin: number; units: number };
  purchases: { count: number; total: number; units: number };
  repairs: { count: number; revenue: number; costs: number; profit: number; delivered: number };
  deals: { count: number; profit: number; commissions: number; exchanges: number };
  expenses: { total: number; byCategory: Record<string, number> };
  inventoryLoss: number;
  netProfit: number;
  cashIn: number;
  cashOut: number;
  byAccount: Record<AccountId, { in: number; out: number }>;
  articles: { articleId: string; in: number; out: number; revenue: number }[];
  byMember: Record<string, { sales: number; repairs: number; ops: number }>;
}

export function periodReport(db: DB, l: Ledger, start: Date, end: Date): PeriodReport {
  const sales = db.sales.filter((s) => inRange(s.date, start, end));
  const purchases = db.purchases.filter((p) => inRange(p.date, start, end));
  const repairs = db.repairs.filter((r) => inRange(r.date, start, end) && r.status !== "annule");
  const deals = db.deals.filter((d) => inRange(d.date, start, end));
  const cash = db.cash.filter((c) => inRange(c.date, start, end));
  const counts = db.counts.filter((c) => inRange(c.date, start, end));

  const revenue = sum(sales, saleTotal);
  const cost = sum(sales, (s) => lineCost(s.lines));

  const byCategory: Record<string, number> = {};
  for (const c of cash) {
    if (c.kind === "depense") byCategory[c.category || "Autre"] = (byCategory[c.category || "Autre"] ?? 0) + c.amount;
    if (c.kind === "transfert" && c.fee) byCategory["Frais de transfert"] = (byCategory["Frais de transfert"] ?? 0) + c.fee;
  }
  const expensesTotal = sum(Object.values(byCategory), (x) => x);

  const inventoryLoss = -sum(counts, (c) => sum(c.lines, (x) => (x.counted - x.expected) * x.unitCost));

  const repRevenue = sum(repairs, (r) => r.price);
  const repCosts = sum(repairs, repairCosts);
  const dealProfit = sum(deals, (d) => dealValues(d).profit);

  const byAccount = { poche: { in: 0, out: 0 }, flooz: { in: 0, out: 0 }, tmoney: { in: 0, out: 0 } } as Record<AccountId, { in: number; out: number }>;
  let cashIn = 0;
  let cashOut = 0;
  for (const f of l.flows) {
    if (f.type === "initial" || f.type === "transfert") continue;
    if (!inRange(f.date, start, end)) continue;
    if (f.amount > 0) {
      byAccount[f.accountId].in += f.amount;
      cashIn += f.amount;
    } else {
      byAccount[f.accountId].out += -f.amount;
      cashOut += -f.amount;
    }
  }

  const art = new Map<string, { in: number; out: number; revenue: number }>();
  for (const m of l.moves) {
    if (m.type === "initial" || !inRange(m.date, start, end)) continue;
    const e = art.get(m.articleId) ?? { in: 0, out: 0, revenue: 0 };
    if (m.qty > 0) e.in += m.qty;
    else {
      e.out += -m.qty;
      if (m.type === "vente" || m.type === "deal_out") e.revenue += -m.qty * (m.unitPrice ?? 0);
    }
    art.set(m.articleId, e);
  }

  const byMember: PeriodReport["byMember"] = {};
  const bump = (id: string, k: "sales" | "repairs", v: number) => {
    byMember[id] ??= { sales: 0, repairs: 0, ops: 0 };
    byMember[id][k] += v;
    byMember[id].ops += 1;
  };
  for (const s of sales) bump(s.memberId, "sales", saleTotal(s));
  for (const r of repairs) bump(r.technicianId || r.memberId, "repairs", r.price);

  const margin = revenue - cost;
  return {
    sales: { count: sales.length, revenue, cost, margin, units: sum(sales, (s) => sum(s.lines, (x) => x.qty)) },
    purchases: { count: purchases.length, total: sum(purchases, purchaseTotal), units: sum(purchases, (p) => sum(p.lines, (x) => x.qty)) },
    repairs: { count: repairs.length, revenue: repRevenue, costs: repCosts, profit: repRevenue - repCosts, delivered: repairs.filter((r) => r.status === "livre").length },
    deals: {
      count: deals.length,
      profit: dealProfit,
      commissions: sum(deals.filter((d) => d.type === "commission"), (d) => d.commission),
      exchanges: deals.filter((d) => d.type === "echange").length,
    },
    expenses: { total: expensesTotal, byCategory },
    inventoryLoss,
    netProfit: margin + repRevenue - repCosts + dealProfit - expensesTotal - inventoryLoss,
    cashIn,
    cashOut,
    byAccount,
    articles: [...art.entries()].map(([articleId, v]) => ({ articleId, ...v })).sort((a, b) => b.out - a.out || b.in - a.in),
    byMember,
  };
}

/** Créances clients (ventes et réparations non soldées) */
export function receivables(db: DB) {
  const items: { kind: "vente" | "reparation"; id: string; date: string; contactId?: string; due: number }[] = [];
  for (const s of db.sales) {
    const due = saleTotal(s) - paid(s.payments);
    if (due > 0) items.push({ kind: "vente", id: s.id, date: s.date, contactId: s.contactId, due });
  }
  for (const r of db.repairs) {
    if (r.status === "annule") continue;
    const due = r.price - paid(r.payments);
    if (due > 0 && r.status === "livre") items.push({ kind: "reparation", id: r.id, date: r.date, contactId: r.contactId, due });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

/** Dettes fournisseurs (achats non soldés) */
export function payables(db: DB) {
  return db.purchases
    .map((p) => ({ id: p.id, date: p.date, contactId: p.contactId, due: purchaseTotal(p) - paid(p.payments) }))
    .filter((x) => x.due > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}
