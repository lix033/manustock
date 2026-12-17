# Manu Stock

Application de gestion de stock pour une boutique de téléphones : achats, ventes, réparations, deals (échanges et commissions), caisse Poche / Flooz / T-Money, inventaires et 3 membres.

Pensée d'abord pour le téléphone (navigation en bas, formulaires en feuilles coulissantes, appareil photo, partage WhatsApp) et utilisable sur PC (barre latérale).

> **Phase actuelle : 100 % front.** Rien n'est envoyé sur un serveur. Les données sont dans le `localStorage` du téléphone et les photos dans `IndexedDB` (même appareil).

## Démarrer

Depuis la racine du dépôt : `cd frontend`, puis :

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start   # version de production (active le mode hors ligne)
```

Pour tester sur un téléphone du même Wi-Fi : `npm run dev -- -H 0.0.0.0`, puis ouvrir `http://<IP-du-PC>:3000` sur le téléphone.
La caméra et l'installation sur l'écran d'accueil demandent HTTPS hors `localhost` (`next dev --experimental-https`, ou un déploiement).

Stack : Next.js 16.5.3 (App Router, Turbopack), React 19.3, Tailwind CSS 4.3, TypeScript, lucide-react.

## Ce que fait l'application (d'après le cahier du client)

| Note du client | Dans l'app |
| --- | --- |
| **Achats** : fournisseur, article, photo | Achat avec fournisseur, plusieurs articles, prix d'achat, photos (facture, articles), paiement total, réparti ou à crédit (dette fournisseur). Les articles entrent en stock. |
| **Ventes** : client, article, photo | Vente avec client (ou client de passage), remise, contrôle du stock, alerte si le prix est sous le coût, paiement total ou partiel (créance client), reçu partagé par WhatsApp. |
| **Réparation** : service, dépense du service, photo | Fiche avec appareil, IMEI, panne, service réalisé, technicien, statut (Reçu → En cours → Terminé → Livré / Annulé), prix, **dépenses du service** (payées depuis un compte), pièces prises dans le stock, bénéfice calculé, photos à la réception. |
| **Compte** : Poche, Flooz, T-Money | 3 comptes avec soldes calculés en temps réel. Dépenses par catégorie, transferts entre comptes (avec frais), apports, retraits. Historique filtrable. |
| **Inventaire** : journalier, mensuel, annuel | Rapport par jour, mois ou année : compte de résultat (marge ventes, bénéfice réparations, deals, dépenses, bénéfice net), trésorerie par compte, stock début → fin, mouvements par article, résultats par membre. Comptage physique avec correction des écarts. Partage du rapport, export CSV du stock. |
| **Membre** : 3 personnes | Jusqu'à 3 membres actifs avec code PIN à 4 chiffres, rôle Gérant / Vendeur / Technicien, verrouillage automatique. Chaque opération garde l'auteur. |
| **Deal** : échange (téléphone…), commission | **Échange (troc)** : article repris (entre en stock à sa valeur de reprise) contre article donné, avec calcul de la différence à payer ou à rendre et du bénéfice. **Commission** : affaire d'intermédiaire avec le montant gagné. |

En plus :
- Tableau de bord : trésorerie, chiffres du jour, stock bas, créances et dettes, réparations en atelier, activité récente.
- Clients et fournisseurs avec solde (« doit » / « à payer »), appel et WhatsApp en un geste.
- Sauvegarde et restauration (fichier JSON, avec ou sans photos), partageable via WhatsApp ou Drive.
- Thème clair par défaut ; thème sombre ou automatique au choix dans Paramètres → Apparence.
- PWA installable, fonctionne hors ligne une fois installée (build de production).

## Principes de gestion

- **Stock et soldes jamais saisis à la main** : ils sont recalculés à partir des opérations (`src/lib/ledger.ts`). Modifier ou supprimer une opération remet automatiquement le stock et les comptes à jour.
- **Valorisation au CUMP** (coût unitaire moyen pondéré). Le coût de revient est figé sur chaque vente, deal ou pièce au moment de l'opération, pour que les marges passées ne bougent plus.
- **Bénéfice net** = marge sur ventes + bénéfice réparations + bénéfice deals − dépenses générales − écarts d'inventaire.
- Les transferts entre comptes ne comptent ni en entrée ni en sortie (seuls les frais sont une dépense).
- Un article déjà utilisé dans une opération est **archivé** et non supprimé, pour garder l'historique.

## Organisation du code

```
src/
  app/                 routes (une page = une vue), manifest PWA, icônes
  views/               écrans : tableau de bord, opérations, stock, comptes, inventaire…
  components/
    app-shell.tsx      navigation mobile/PC, verrouillage, actions rapides
    auth.tsx           premier lancement, écran PIN
    forms/             formulaires vente, achat, réparation, deal, mouvement d'argent, article
    fields.tsx         sélecteur d'articles, lignes, règlement, client/fournisseur
    ui.tsx             boutons, champs, feuilles, confirmations, notifications
    photos.tsx         prise de photo, galerie, visionneuse
  lib/
    types.ts           modèle de données
    store.ts           base locale (localStorage) + session
    ledger.ts          calculs : stock, CUMP, soldes, rapports
    photos.ts          photos compressées dans IndexedDB
    backup.ts          sauvegarde / restauration
public/sw.js           service worker (cache de l'application, pas des données)
```

## Limites à connaître (phase locale)

- **Un seul appareil** : les 3 membres doivent utiliser le même téléphone. La synchronisation entre plusieurs téléphones demandera le backend (phase suivante : `store.ts` est le seul endroit à remplacer par des appels API).
- **Le code PIN sert à identifier qui saisit**, pas à protéger contre quelqu'un qui a accès au navigateur : les données locales ne sont pas chiffrées.
- **Perte du téléphone ou nettoyage du navigateur = perte des données** sans sauvegarde. D'où le rappel de sauvegarde dans Paramètres et l'option « Protéger le stockage ».
- Si le gérant oublie son code, il n'y a pas de récupération : il faut restaurer une sauvegarde ou tout réinitialiser.
