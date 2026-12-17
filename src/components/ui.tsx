"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Search, X } from "lucide-react";
import { cn, num, parseAmount, uid } from "@/lib/utils";

// ---------------- Boutons ----------------

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white active:bg-brand-700 hover:bg-brand-700 disabled:bg-brand-600/50",
  secondary:
    "bg-surface text-foreground border border-line active:bg-slate-100 hover:bg-slate-50 dark:active:bg-slate-800 dark:hover:bg-slate-800/60",
  ghost: "text-foreground active:bg-slate-200/70 hover:bg-slate-100 dark:hover:bg-slate-800 dark:active:bg-slate-700",
  danger: "bg-rose-600 text-white active:bg-rose-700 hover:bg-rose-700",
  success: "bg-emerald-600 text-white active:bg-emerald-700 hover:bg-emerald-700",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  block,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; block?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-[15px]",
        size === "lg" && "h-13 px-5 text-base",
        block && "w-full",
        variants[variant],
        className,
      )}
    />
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-slate-100 active:bg-slate-200 dark:hover:bg-slate-800 dark:active:bg-slate-700",
        className,
      )}
    >
      {children}
    </button>
  );
}

// ---------------- Champs ----------------

const fieldCls =
  "w-full rounded-xl border border-line bg-surface px-3.5 h-12 text-[16px] text-foreground outline-none transition placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";

export function Field({ label, hint, children, className }: { label?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldCls, className)} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cn(fieldCls, "h-auto py-3", className)} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn(fieldCls, "appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
      {children}
    </select>
  );
}

/** Saisie d'un montant en FCFA, avec séparateur de milliers et clavier numérique */
export function MoneyInput({
  value,
  onChange,
  className,
  placeholder = "0",
  autoFocus,
  id,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  const [text, setText] = useState(value ? num(value) : "");
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // valeur modifiée de l'extérieur (bouton « tout payer », calcul…)
    setPrev(value);
    if (parseAmount(text) !== value) setText(value ? num(value) : "");
  }
  return (
    <div className={cn("relative", className)}>
      <input
        id={id}
        inputMode="numeric"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          const n = digits ? parseInt(digits, 10) : 0;
          setText(digits ? num(n) : "");
          setPrev(n);
          onChange(n);
        }}
        className={cn(fieldCls, "pr-10 text-right font-semibold tabular-nums")}
      />
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">F</span>
    </div>
  );
}

export function QtyStepper({ value, onChange, min = 1, max }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="inline-flex h-10 items-center rounded-xl border border-line bg-surface">
      <button type="button" aria-label="Diminuer" className="h-full w-10 text-lg font-bold text-muted active:bg-slate-100 dark:active:bg-slate-800 rounded-l-xl" onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
          onChange(Number.isFinite(n) ? Math.max(min, max != null ? Math.min(max, n) : n) : min);
        }}
        className="h-full w-11 bg-transparent text-center font-semibold tabular-nums outline-none"
      />
      <button type="button" aria-label="Augmenter" className="h-full w-10 text-lg font-bold text-muted active:bg-slate-100 dark:active:bg-slate-800 rounded-r-xl" onClick={() => onChange(max != null ? Math.min(max, value + 1) : value + 1)}>
        +
      </button>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Rechercher…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(fieldCls, "h-11 pl-10")}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn("flex rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition",
            value === o.value ? "bg-surface text-foreground shadow-sm" : "text-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
            value === o.value ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------- Affichage ----------------

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn("block w-full rounded-2xl border border-line bg-surface text-left", onClick && "transition active:scale-[0.99] active:bg-slate-50 dark:active:bg-slate-800/60", className)}
    >
      {children}
    </Comp>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", className ?? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200")}>{children}</span>;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between">
      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-1.5 text-[15px]", className)}>
      <span className={cn("text-muted", strong && "font-semibold text-foreground")}>{label}</span>
      <span className={cn("text-right tabular-nums", strong && "font-bold")}>{value}</span>
    </div>
  );
}

// ---------------- Feuille (bottom sheet / dialogue) ----------------

// Le bouton « retour » d'Android ferme la feuille au lieu de quitter la page.
const sheetStack: { id: string; close: () => void }[] = [];
let ignorePops = 0;
let popBound = false;
function bindPop() {
  if (popBound || typeof window === "undefined") return;
  popBound = true;
  window.addEventListener("popstate", () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    const top = sheetStack.pop();
    top?.close();
  });
}

function useBackToClose(open: boolean, onClose: () => void) {
  const ref = useRef(onClose);
  useEffect(() => {
    ref.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    bindPop();
    const id = uid();
    const entry = { id, close: () => ref.current() };
    window.history.pushState({ msSheet: id }, "");
    sheetStack.push(entry);
    return () => {
      const idx = sheetStack.indexOf(entry);
      if (idx >= 0) {
        sheetStack.splice(idx, 1);
        if (window.history.state?.msSheet === id) {
          ignorePops++;
          window.history.back();
        }
      }
    };
  }, [open]);
}

let lockCount = 0;
function useScrollLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    lockCount++;
    document.documentElement.style.overflow = "hidden";
    return () => {
      lockCount--;
      if (lockCount === 0) document.documentElement.style.overflow = "";
    };
  }, [open]);
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  headerRight,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "full";
  headerRight?: ReactNode;
}) {
  useBackToClose(open, onClose);
  useScrollLock(open);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="animate-fade absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn(
          "animate-sheet relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-background shadow-2xl md:max-h-[88dvh] md:rounded-3xl",
          size === "md" && "md:max-w-lg",
          size === "lg" && "md:max-w-2xl",
          size === "full" && "h-[94dvh] md:h-auto md:max-w-3xl",
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300 md:hidden dark:bg-slate-700" />
        <div className="flex items-center gap-2 border-b border-line px-2 py-1.5 pl-4">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-[17px] font-bold">
            {title}
          </h2>
          {headerRight}
          <IconButton label="Fermer" onClick={onClose}>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
        {footer && <div className="pb-safe border-t border-line bg-surface px-4 pt-3 [&]:pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------- Confirmations & notifications ----------------

interface ConfirmOpts {
  title: string;
  text?: string;
  confirm?: string;
  danger?: boolean;
}

interface Toast {
  id: string;
  text: string;
  kind: "ok" | "error";
}

const FeedbackCtx = createContext<{
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  toast: (text: string, kind?: "ok" | "error") => void;
} | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })), []);
  const toast = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = uid();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
    if (kind === "ok" && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(12);
  }, []);

  const close = (v: boolean) => {
    pending?.resolve(v);
    setPending(null);
  };

  return (
    <FeedbackCtx.Provider value={{ confirm, toast }}>
      {children}
      {pending &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 md:items-center">
            <div className="animate-fade absolute inset-0 bg-slate-950/50" onClick={() => close(false)} />
            <div className="animate-pop relative w-full max-w-sm rounded-3xl bg-surface p-5 shadow-2xl" role="alertdialog" aria-modal="true">
              <div className="flex gap-3">
                {pending.danger && (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900/40">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <p className="text-[17px] font-bold">{pending.title}</p>
                  {pending.text && <p className="mt-1 text-sm text-muted">{pending.text}</p>}
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => close(false)}>
                  Annuler
                </Button>
                <Button variant={pending.danger ? "danger" : "primary"} onClick={() => close(true)} autoFocus>
                  {pending.confirm ?? "Confirmer"}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {typeof document !== "undefined" &&
        toasts.length > 0 &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex flex-col items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "animate-pop flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg",
                  t.kind === "ok" ? "bg-slate-900 dark:bg-slate-700" : "bg-rose-600",
                )}
              >
                {t.kind === "ok" ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertTriangle className="h-4 w-4" />}
                {t.text}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </FeedbackCtx.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackCtx);
  if (!ctx) throw new Error("FeedbackProvider manquant");
  return ctx;
}
