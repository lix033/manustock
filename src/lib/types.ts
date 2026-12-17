// Modèle de données de Manu Stock.
// Toutes les valeurs monétaires sont en FCFA (entiers).

export type ID = string;

export type AccountId = "poche" | "flooz" | "tmoney";

export type Role = "admin" | "vendeur" | "technicien";

export interface Member {
  id: ID;
  name: string;
  role: Role;
  pinHash: string;
  color: string;
  createdAt: string;
  active: boolean;
}

export type ArticleCategory = "telephone" | "accessoire" | "piece" | "autre";
export type ArticleCondition = "neuf" | "occasion" | "reconditionne";

export interface Article {
  id: ID;
  name: string;
  category: ArticleCategory;
  brand?: string;
  model?: string;
  imei?: string;
  condition: ArticleCondition;
  /** Prix de vente conseillé */
  sellPrice: number;
  /** Quantité de départ (stock initial à la création) */
  initialQty: number;
  /** Coût unitaire du stock initial */
  initialCost: number;
  /** Seuil d'alerte stock bas */
  minStock: number;
  photoIds: ID[];
  note?: string;
  archived?: boolean;
  createdAt: string;
  memberId?: ID;
}

export interface Contact {
  id: ID;
  kind: "client" | "fournisseur";
  name: string;
  phone?: string;
  note?: string;
  createdAt: string;
}

export interface Line {
  articleId: ID;
  qty: number;
  /** Prix unitaire (achat ou vente selon le contexte) */
  unitPrice: number;
  /** Coût de revient unitaire figé au moment de la sortie (ventes, deals, pièces) */
  unitCost?: number;
}

/** Règlement : un paiement peut être réparti sur plusieurs comptes */
export interface Payment {
  accountId: AccountId;
  amount: number;
}

interface BaseOp {
  id: ID;
  date: string; // ISO
  memberId: ID;
  note?: string;
  photoIds: ID[];
  createdAt: string;
}

export interface Purchase extends BaseOp {
  contactId?: ID; // fournisseur
  lines: Line[];
  payments: Payment[];
}

export interface Sale extends BaseOp {
  contactId?: ID; // client
  lines: Line[];
  discount: number;
  payments: Payment[];
}

export type RepairStatus = "recu" | "en_cours" | "termine" | "livre" | "annule";

export interface RepairExpense {
  id: ID;
  label: string;
  amount: number;
  accountId: AccountId;
}

export interface Repair extends BaseOp {
  contactId?: ID; // client
  device: string;
  imei?: string;
  issue: string;
  /** Description du service réalisé */
  service: string;
  /** Prix facturé au client */
  price: number;
  status: RepairStatus;
  /** Dépenses du service (pièce achetée dehors, sous-traitance, transport…) */
  expenses: RepairExpense[];
  /** Pièces prises dans le stock */
  parts: Line[];
  payments: Payment[];
  technicianId?: ID;
}

export type DealType = "echange" | "commission";

export interface Deal extends BaseOp {
  type: DealType;
  contactId?: ID;
  /** Échange : articles repris au client (entrent en stock, unitPrice = valeur de reprise) */
  linesIn: Line[];
  /** Échange : articles donnés au client (sortent du stock, unitPrice = prix de cession) */
  linesOut: Line[];
  /** Commission : libellé de l'affaire */
  label?: string;
  /** Commission : montant gagné */
  commission: number;
  /** Encaissements (soulte reçue / commission) positifs, décaissements négatifs */
  payments: Payment[];
}

export type CashKind = "depense" | "apport" | "retrait" | "transfert";

export interface CashMove {
  id: ID;
  date: string;
  kind: CashKind;
  /** Compte débité (dépense, retrait, transfert) */
  from?: AccountId;
  /** Compte crédité (apport, transfert) */
  to?: AccountId;
  amount: number;
  /** Frais de transfert (ex : frais Flooz / TMoney) */
  fee?: number;
  label: string;
  category?: string;
  memberId: ID;
  createdAt: string;
}

export interface StockCountLine {
  articleId: ID;
  expected: number;
  counted: number;
  unitCost: number;
}

export interface StockCount {
  id: ID;
  date: string;
  period: "jour" | "mois" | "annee";
  lines: StockCountLine[];
  memberId: ID;
  note?: string;
  createdAt: string;
}

export interface Settings {
  shopName: string;
  currency: string;
  initialBalances: Record<AccountId, number>;
  autoLockMinutes: number;
}

export interface DB {
  version: 1;
  settings: Settings;
  members: Member[];
  articles: Article[];
  contacts: Contact[];
  purchases: Purchase[];
  sales: Sale[];
  repairs: Repair[];
  deals: Deal[];
  cash: CashMove[];
  counts: StockCount[];
}
