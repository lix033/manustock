"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  ClipboardList,
  Handshake,
  Home,
  LayoutGrid,
  Lock,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  UserCog,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { logout, sessionExpired, touchSession, useCurrentMember, useDB, useSessionMemberId } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { FeedbackProvider, Sheet } from "./ui";
import { Avatar, LockScreen, Logo, Onboarding } from "./auth";
import { FormsProvider, useOpenForm, type FormReq } from "./forms-provider";
import { ServiceWorker } from "./sw";

export const NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/ventes", label: "Ventes", icon: ShoppingCart },
  { href: "/achats", label: "Achats", icon: ShoppingBag },
  { href: "/reparations", label: "Réparations", icon: Wrench },
  { href: "/deals", label: "Deals", icon: Handshake },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/comptes", label: "Comptes", icon: Wallet },
  { href: "/inventaire", label: "Inventaire", icon: ClipboardList },
  { href: "/contacts", label: "Clients & fournisseurs", icon: Users },
  { href: "/membres", label: "Membres", icon: UserCog },
  { href: "/parametres", label: "Paramètres", icon: Settings },
] as const;

const MOBILE_NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/stock", label: "Stock", icon: Package },
  null,
  { href: "/ventes", label: "Ventes", icon: ShoppingCart },
  { href: "/plus", label: "Menu", icon: LayoutGrid },
] as const;

export const QUICK_ACTIONS: { label: string; icon: typeof Plus; req: FormReq; color: string }[] = [
  { label: "Vente", icon: ShoppingCart, req: { kind: "sale" }, color: "bg-emerald-600" },
  { label: "Achat", icon: ShoppingBag, req: { kind: "purchase" }, color: "bg-brand-600" },
  { label: "Réparation", icon: Wrench, req: { kind: "repair" }, color: "bg-amber-500" },
  { label: "Deal", icon: Handshake, req: { kind: "deal" }, color: "bg-violet-600" },
  { label: "Dépense", icon: Receipt, req: { kind: "cash", cashKind: "depense" }, color: "bg-rose-600" },
  { label: "Transfert", icon: ArrowLeftRight, req: { kind: "cash", cashKind: "transfert" }, color: "bg-sky-600" },
  { label: "Article", icon: PackagePlus, req: { kind: "article" }, color: "bg-slate-700" },
];

export function AppShell({ children }: { children: ReactNode }) {
  useTheme(); // garde le thème synchronisé entre onglets
  return (
    <FeedbackProvider>
      <Gate>{children}</Gate>
      <ServiceWorker />
    </FeedbackProvider>
  );
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Logo className="h-14 w-14 animate-pulse" />
    </div>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const db = useDB();
  const sessionId = useSessionMemberId();
  const me = useCurrentMember();

  // Verrouillage automatique après inactivité
  useEffect(() => {
    if (!db) return;
    const minutes = db.settings.autoLockMinutes;
    const check = () => {
      if (document.visibilityState === "visible" && sessionExpired(minutes)) logout();
    };
    const onActivity = () => touchSession();
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pointerdown", onActivity, { passive: true });
    const t = setInterval(check, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pointerdown", onActivity);
      clearInterval(t);
    };
  }, [db]);

  if (!db || sessionId === null) return <Splash />;
  if (db.members.length === 0) return <Onboarding />;
  if (!me) return <LockScreen />;
  return (
    <FormsProvider>
      <Layout>{children}</Layout>
    </FormsProvider>
  );
}

function Layout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useCurrentMember();
  const db = useDB();
  const openForm = useOpenForm();
  const [quick, setQuick] = useState(false);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-dvh md:flex">
      {/* Barre latérale (tablette / PC) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <Logo className="h-10 w-10" />
          <div className="min-w-0">
            <p className="truncate font-extrabold">{db?.settings.shopName}</p>
            <p className="text-xs text-muted">Gestion de stock</p>
          </div>
        </div>
        <div className="px-3">
          <button type="button" onClick={() => setQuick(true)} className="mb-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 font-semibold text-white hover:bg-brand-700">
            <Plus className="h-5 w-5" /> Nouvelle opération
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition",
                isActive(n.href) ? "bg-brand-50 text-brand-700 dark:bg-brand-600/15 dark:text-brand-100" : "text-foreground hover:bg-slate-100 dark:hover:bg-slate-800",
              )}
            >
              <n.icon className="h-5 w-5" />
              {n.label}
            </Link>
          ))}
        </nav>
        {me && (
          <div className="flex items-center gap-3 border-t border-line p-3">
            <Avatar member={me} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{me.name}</span>
            <button type="button" onClick={logout} title="Verrouiller" aria-label="Verrouiller" className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-slate-100 dark:hover:bg-slate-800">
              <Lock className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>

      <main className="min-w-0 flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10">{children}</main>

      {/* Barre de navigation du bas (téléphone) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden">
        <div className="pb-safe grid grid-cols-5">
          {MOBILE_NAV.map((n) =>
            n === null ? (
              <div key="fab" className="flex items-start justify-center">
                <button
                  type="button"
                  aria-label="Nouvelle opération"
                  onClick={() => setQuick(true)}
                  className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/40 ring-4 ring-background transition active:scale-95"
                >
                  <Plus className="h-7 w-7" />
                </button>
              </div>
            ) : (
              <Link key={n.href} href={n.href} className={cn("flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", isActive(n.href) ? "text-brand-600" : "text-muted")}>
                <n.icon className="h-6 w-6" strokeWidth={isActive(n.href) ? 2.4 : 2} />
                {n.label}
              </Link>
            ),
          )}
        </div>
      </nav>

      <Sheet open={quick} onClose={() => setQuick(false)} title="Nouvelle opération">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setQuick(false);
                // laisse la feuille se fermer (et l'historique se rétablir) avant d'ouvrir le formulaire
                setTimeout(() => openForm(a.req), 60);
              }}
              className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-3 pt-4 text-sm font-semibold transition active:scale-95"
            >
              <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl text-white", a.color)}>
                <a.icon className="h-6 w-6" />
              </span>
              {a.label}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const me = useCurrentMember();
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-line bg-background/90 backdrop-blur md:static md:border-0 md:bg-transparent md:backdrop-blur-none">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 md:px-8 md:pt-8">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] font-extrabold leading-tight md:text-3xl">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        </div>
        {actions}
        {me && (
          <button type="button" onClick={logout} aria-label="Verrouiller" className="md:hidden">
            <Avatar member={me} size="sm" />
          </button>
        )}
      </div>
    </header>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto max-w-5xl px-4 py-4 md:px-8", className)}>{children}</div>;
}
