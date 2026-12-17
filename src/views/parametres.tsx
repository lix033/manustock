"use client";

import { useEffect, useRef, useState } from "react";
import { Download, HardDrive, Lock, ShieldAlert, Upload } from "lucide-react";
import { exportBackup, importBackup, requestPersistence, storageEstimate } from "@/lib/backup";
import { emptyDB, logout, replaceDB, updateDB, useCurrentMember, useData } from "@/lib/store";
import type { AccountId } from "@/lib/types";
import { setTheme, useTheme, type Theme } from "@/lib/theme";
import { ACCOUNTS, num } from "@/lib/utils";
import { Page, PageHeader } from "@/components/app-shell";
import { Button, Field, Input, MoneyInput, Row, SectionTitle, Segmented, Select, useFeedback } from "@/components/ui";

function size(bytes: number) {
  if (bytes > 1e9) return `${(bytes / 1e9).toFixed(1)} Go`;
  if (bytes > 1e6) return `${(bytes / 1e6).toFixed(1)} Mo`;
  return `${Math.round(bytes / 1e3)} Ko`;
}

export function ParametresView() {
  const db = useData();
  const me = useCurrentMember();
  const isAdmin = me?.role === "admin";
  const { toast, confirm } = useFeedback();
  const theme = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const [shop, setShop] = useState(db.settings.shopName);
  const [bal, setBal] = useState(db.settings.initialBalances);
  const [busy, setBusy] = useState(false);
  const [lastBackup, setLastBackup] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("manustock:lastBackup") : null));
  const [info, setInfo] = useState<Awaited<ReturnType<typeof storageEstimate>> | null>(null);

  useEffect(() => {
    storageEstimate().then(setInfo).catch(() => {});
  }, [db]);

  function saveGeneral() {
    updateDB((d) => ({ ...d, settings: { ...d.settings, shopName: shop.trim() || "Manu Stock", initialBalances: bal } }));
    toast("Paramètres enregistrés");
  }

  async function doExport(withPhotos: boolean) {
    setBusy(true);
    try {
      await exportBackup(withPhotos);
      const at = new Date().toISOString();
      localStorage.setItem("manustock:lastBackup", at);
      setLastBackup(at);
    } catch {
      toast("Échec de la sauvegarde", "error");
    } finally {
      setBusy(false);
    }
  }

  async function doImport(file?: File) {
    if (!file) return;
    if (!(await confirm({ title: "Restaurer cette sauvegarde ?", text: "Toutes les données actuelles de ce téléphone seront remplacées.", confirm: "Restaurer", danger: true }))) return;
    setBusy(true);
    try {
      await importBackup(file);
      toast("Sauvegarde restaurée");
      logout();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function resetAll() {
    if (!(await confirm({ title: "Effacer toutes les données ?", text: "Articles, opérations, membres… tout sera supprimé de ce téléphone. Faites une sauvegarde avant.", confirm: "Tout effacer", danger: true }))) return;
    if (!(await confirm({ title: "Êtes-vous vraiment sûr ?", text: "Cette action est irréversible.", confirm: "Oui, effacer", danger: true }))) return;
    replaceDB(emptyDB());
    logout();
  }


  return (
    <>
      <PageHeader title="Paramètres" />
      <Page className="max-w-2xl">
        {isAdmin && (
          <>
            <SectionTitle>Boutique</SectionTitle>
            <div className="space-y-4 rounded-2xl border border-line bg-surface p-4">
              <Field label="Nom de la boutique">
                <Input value={shop} onChange={(e) => setShop(e.target.value)} />
              </Field>
              <p className="text-[13px] font-medium text-muted">Soldes de départ (avant la première opération)</p>
              {ACCOUNTS.map((a) => (
                <Field key={a.id} label={a.label}>
                  <MoneyInput value={bal[a.id]} onChange={(v) => setBal({ ...bal, [a.id as AccountId]: v })} />
                </Field>
              ))}
              <Button block onClick={saveGeneral}>
                Enregistrer
              </Button>
            </div>

            <SectionTitle>Sécurité</SectionTitle>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <Field label="Verrouillage automatique après inactivité">
                <Select value={db.settings.autoLockMinutes} onChange={(e) => updateDB((d) => ({ ...d, settings: { ...d.settings, autoLockMinutes: Number(e.target.value) } }))}>
                  <option value={5}>5 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={60}>1 heure</option>
                  <option value={240}>4 heures</option>
                  <option value={0}>Jamais</option>
                </Select>
              </Field>
            </div>
          </>
        )}

        <SectionTitle>Apparence</SectionTitle>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <Segmented<Theme>
            value={theme}
            onChange={setTheme}
            options={[
              { value: "clair", label: "Clair" },
              { value: "sombre", label: "Sombre" },
              { value: "systeme", label: "Auto" },
            ]}
          />
          <p className="mt-2 text-xs text-muted">« Auto » suit le réglage du téléphone.</p>
        </div>

        <SectionTitle>Sauvegarde</SectionTitle>
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm text-muted">
            Les données sont uniquement sur ce téléphone. Si le téléphone est perdu, cassé ou si le navigateur est vidé, elles sont perdues. Faites une sauvegarde chaque semaine et envoyez-la sur WhatsApp, Drive ou par e-mail.
          </p>
          {lastBackup && <p className="text-xs text-muted">Dernière sauvegarde : {new Date(lastBackup).toLocaleString("fr-FR")}</p>}
          <Button block onClick={() => doExport(true)} disabled={busy}>
            <Download className="h-5 w-5" /> Sauvegarder (avec photos)
          </Button>
          <Button block variant="secondary" onClick={() => doExport(false)} disabled={busy}>
            <Download className="h-5 w-5" /> Sauvegarde légère (sans photos)
          </Button>
          {isAdmin && (
            <>
              <Button block variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
                <Upload className="h-5 w-5" /> Restaurer une sauvegarde
              </Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
            </>
          )}
        </div>

        <SectionTitle>Stockage sur le téléphone</SectionTitle>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <Row label="Données (opérations, articles…)" value={info ? size(info.local) : "…"} />
          <Row label="Photos enregistrées" value={info ? num(info.photos) : "…"} />
          {info && info.quota > 0 && <Row label="Espace utilisé / disponible" value={`${size(info.used)} / ${size(info.quota)}`} />}
          <Row label="Stockage protégé" value={info?.persisted ? "Oui" : "Non"} className={info?.persisted ? "text-emerald-600" : "text-amber-600"} />
          {info && !info.persisted && (
            <Button
              variant="secondary"
              block
              className="mt-2"
              onClick={async () => {
                const ok = await requestPersistence();
                toast(ok ? "Stockage protégé activé" : "Installez l'application sur l'écran d'accueil pour protéger le stockage", ok ? "ok" : "error");
                storageEstimate().then(setInfo);
              }}
            >
              <HardDrive className="h-5 w-5" /> Protéger le stockage
            </Button>
          )}
          <p className="mt-2 text-xs text-muted">Astuce : ajoutez Manu Stock à l&apos;écran d&apos;accueil (menu du navigateur → « Ajouter à l&apos;écran d&apos;accueil ») pour l&apos;ouvrir comme une application, même sans Internet.</p>
        </div>

        <SectionTitle>Session</SectionTitle>
        <Button block variant="secondary" onClick={logout}>
          <Lock className="h-5 w-5" /> Verrouiller l&apos;application
        </Button>

        {isAdmin && (
          <>
            <SectionTitle>Zone dangereuse</SectionTitle>
            <Button block variant="danger" onClick={resetAll}>
              <ShieldAlert className="h-5 w-5" /> Effacer toutes les données
            </Button>
          </>
        )}
        <p className="mt-8 text-center text-xs text-muted">Manu Stock · version 1.0</p>
      </Page>
    </>
  );
}
