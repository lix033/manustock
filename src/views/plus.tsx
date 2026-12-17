"use client";

import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { logout, useCurrentMember } from "@/lib/store";
import { ROLES } from "@/lib/utils";
import { NAV, Page, PageHeader } from "@/components/app-shell";
import { Avatar } from "@/components/auth";

export function PlusView() {
  const me = useCurrentMember();
  const items = NAV.filter((n) => n.href !== "/");
  return (
    <>
      <PageHeader title="Menu" />
      <Page>
        {me && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
            <Avatar member={me} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{me.name}</p>
              <p className="text-xs text-muted">{ROLES[me.role]}</p>
            </div>
            <button type="button" onClick={logout} className="flex h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold">
              <Lock className="h-4 w-4" /> Verrouiller
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {items.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 font-semibold active:scale-[0.98]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-100">
                <n.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1 text-sm leading-tight">{n.label}</span>
              <ChevronRight className="hidden h-4 w-4 text-muted sm:block" />
            </Link>
          ))}
        </div>
      </Page>
    </>
  );
}
