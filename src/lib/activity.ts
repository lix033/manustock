import { dealValues, purchaseTotal, saleTotal } from "./ledger";
import type { DB } from "./types";
import type { FormReq } from "@/components/forms-provider";

export interface ActivityItem {
  key: string;
  req: FormReq;
  kind: "vente" | "achat" | "reparation" | "deal" | "argent";
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  /** +1 entrée d'argent, -1 sortie, 0 neutre */
  sign: 1 | -1 | 0;
  memberId: string;
}

export function activity(db: DB): ActivityItem[] {
  const art = new Map(db.articles.map((a) => [a.id, a.name]));
  const contact = new Map(db.contacts.map((c) => [c.id, c.name]));
  const linesTitle = (lines: { articleId: string; qty: number }[]) => {
    if (!lines.length) return "—";
    const first = `${lines[0].qty > 1 ? `${lines[0].qty} × ` : ""}${art.get(lines[0].articleId) ?? "Article"}`;
    return lines.length > 1 ? `${first} +${lines.length - 1}` : first;
  };
  const items: ActivityItem[] = [];
  for (const s of db.sales)
    items.push({ key: s.id, req: { kind: "sale", id: s.id }, kind: "vente", date: s.date, title: linesTitle(s.lines), subtitle: contact.get(s.contactId ?? "") ?? "Client de passage", amount: saleTotal(s), sign: 1, memberId: s.memberId });
  for (const p of db.purchases)
    items.push({ key: p.id, req: { kind: "purchase", id: p.id }, kind: "achat", date: p.date, title: linesTitle(p.lines), subtitle: contact.get(p.contactId ?? "") ?? "Fournisseur non précisé", amount: purchaseTotal(p), sign: -1, memberId: p.memberId });
  for (const r of db.repairs)
    items.push({ key: r.id, req: { kind: "repair", id: r.id }, kind: "reparation", date: r.date, title: r.device, subtitle: r.issue || r.service || "Réparation", amount: r.price, sign: r.status === "annule" ? 0 : 1, memberId: r.memberId });
  for (const d of db.deals) {
    const v = dealValues(d);
    items.push({
      key: d.id,
      req: { kind: "deal", id: d.id },
      kind: "deal",
      date: d.date,
      title: d.type === "commission" ? d.label || "Commission" : `${linesTitle(d.linesIn)} ⇄ ${linesTitle(d.linesOut)}`,
      subtitle: d.type === "commission" ? "Commission" : "Échange",
      amount: d.type === "commission" ? d.commission : Math.abs(v.soulte),
      sign: d.type === "commission" || v.soulte > 0 ? 1 : v.soulte < 0 ? -1 : 0,
      memberId: d.memberId,
    });
  }
  for (const c of db.cash)
    items.push({
      key: c.id,
      req: { kind: "cash", id: c.id },
      kind: "argent",
      date: c.date,
      title: c.label,
      subtitle: { depense: "Dépense", transfert: "Transfert", apport: "Apport", retrait: "Retrait" }[c.kind],
      amount: c.amount,
      sign: c.kind === "apport" ? 1 : c.kind === "transfert" ? 0 : -1,
      memberId: c.memberId,
    });
  return items.sort((a, b) => b.date.localeCompare(a.date));
}
