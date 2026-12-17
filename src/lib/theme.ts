"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "clair" | "sombre" | "systeme";

const KEY = THEME_KEY;
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "sombre" || t === "systeme" ? t : "clair";
  } catch {
    return "clair";
  }
}

export function applyTheme(t: Theme) {
  const dark = t === "sombre" || (t === "systeme" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b0f17" : "#f4f5f7");
}

export function setTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  applyTheme(t);
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      // un autre onglet a changé le thème
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          applyTheme(read());
          cb();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => "clair",
  );
}
