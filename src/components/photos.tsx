"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { compressImage, photoURL, putPhoto } from "@/lib/photos";
import { cn } from "@/lib/utils";
import { useFeedback } from "./ui";

export function Thumb({ id, className, onClick }: { id: string; className?: string; onClick?: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    photoURL(id).then((u) => alive && setUrl(u)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  return (
    <button type="button" onClick={onClick} className={cn("relative overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- blob: local, next/image n'apporte rien ici
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0 animate-pulse" />
      )}
    </button>
  );
}

export function PhotoViewer({ ids, index, onClose }: { ids: string[]; index: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    photoURL(ids[i]).then(setUrl).catch(() => setUrl(null));
  }, [ids, i]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="animate-fade fixed inset-0 z-[90] flex flex-col bg-black" onClick={onClose}>
      <div className="pt-safe flex items-center justify-between p-2 text-white">
        <span className="px-3 text-sm">
          {i + 1} / {ids.length}
        </span>
        <button type="button" aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt="" className="max-h-full max-w-full object-contain" />}
      </div>
      {ids.length > 1 && (
        <div className="pb-safe flex justify-center gap-6 p-4" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="rounded-full bg-white/15 px-5 py-2 text-white" onClick={() => setI((i - 1 + ids.length) % ids.length)}>
            ‹ Préc.
          </button>
          <button type="button" className="rounded-full bg-white/15 px-5 py-2 text-white" onClick={() => setI((i + 1) % ids.length)}>
            Suiv. ›
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}

export function PhotoStrip({ ids, size = "h-16 w-16" }: { ids: string[]; size?: string }) {
  const [view, setView] = useState<number | null>(null);
  if (!ids.length) return null;
  return (
    <>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {ids.map((id, i) => (
          <Thumb key={id} id={id} className={cn("shrink-0", size)} onClick={() => setView(i)} />
        ))}
      </div>
      {view !== null && <PhotoViewer ids={ids} index={view} onClose={() => setView(null)} />}
    </>
  );
}

/**
 * Ajout de photos : « Appareil photo » ouvre directement la caméra arrière du téléphone,
 * « Galerie » permet de choisir des images existantes.
 */
export function PhotoPicker({ value, onChange, max = 6, label = "Photos" }: { value: string[]; onChange: (ids: string[]) => void; max?: number; label?: string }) {
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<number | null>(null);
  const { toast } = useFeedback();

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of Array.from(files).slice(0, max - value.length)) {
        if (!f.type.startsWith("image/")) continue;
        const blob = await compressImage(f);
        ids.push(await putPhoto(blob));
      }
      onChange([...value, ...ids]);
    } catch {
      toast("Impossible d'enregistrer la photo", "error");
    } finally {
      setBusy(false);
      if (cam.current) cam.current.value = "";
      if (gal.current) gal.current.value = "";
    }
  }

  const full = value.length >= max;

  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium text-muted">
        {label} {value.length > 0 && `(${value.length}/${max})`}
      </span>
      <div className="flex flex-wrap gap-2">
        {value.map((id, i) => (
          <div key={id} className="relative">
            <Thumb id={id} className="h-20 w-20" onClick={() => setView(i)} />
            <button
              type="button"
              aria-label="Retirer la photo"
              onClick={() => onChange(value.filter((x) => x !== id))}
              className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white shadow ring-2 ring-background"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {!full && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => cam.current?.click()}
              className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-xs font-medium text-muted active:bg-slate-100 dark:active:bg-slate-800"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
              Photo
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => gal.current?.click()}
              className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-xs font-medium text-muted active:bg-slate-100 dark:active:bg-slate-800"
            >
              <ImagePlus className="h-5 w-5" />
              Galerie
            </button>
          </>
        )}
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handle(e.target.files)} />
      <input ref={gal} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handle(e.target.files)} />
      {view !== null && <PhotoViewer ids={value} index={view} onClose={() => setView(null)} />}
    </div>
  );
}
