# TODO — Liste de courses (frigo & post-its)

Suivi des idées et fonctionnalités du projet.

## ✅ Fait
- Base Vite + React + TypeScript
- Ajout / cochage / suppression d'articles
- Sauvegarde automatique (localStorage)
- Regroupement par rayon (couleur par rayon)
- DA « frigo & post-its » : fond métal, post-its, magnets
- Police manuscrite (Patrick Hand)
- Animations (apparition des post-its, trait au feutre au cochage)
- Confettis quand la liste est entièrement cochée
- Quantité + unité (case unité vide par défaut)
- Plusieurs listes nommées, classables manuellement
- Mode « Éditer » des listes (créer / renommer / supprimer / réordonner)
- Boîte de confirmation maison dans la DA (Oui rouge / Non vert)

## ✅ Fait (suite)
- Modifier un article (nom / quantité / unité / rayon) + boutons +/−
- Personnaliser le frigo (5 thèmes, dont mode Nuit)
- Budget maximal par liste + calculatrice aimantée sur le frigo
- Importer des photos et les placer dans les zones gauche/droite du frigo
- Photos : glisser-déposer, tailles S/M/L, légende sous le polaroïd
- Décoration : couleur de fond perso + stickers (emoji) déplaçables sur le frigo

## 🛰️ Comptes & partage — PLAN DÉTAILLÉ (à reprendre)

> Objectif : chacun son frigo (connexion depuis n'importe quel appareil),
> partager une liste de courses, et plus tard « visiter un frigo ».
> Ça nécessite un back-end (serveur + base de données), car le localStorage
> est isolé à un seul navigateur.

### Décisions
- **Connexion : email + mot de passe** ✅ (choisi)
- **Back-end : Supabase** ✅ (choisi & branché)
- **Objectif final clarifié (Louis)** : 2 fonctionnalités distinctes
  1. 🛒 **Partager une liste de courses** — rôle choisi à l'invitation :
     « peut modifier » (editor) **ou** « lecture seule » (viewer).
  2. 🏠 **Visiter le frigo de quelqu'un** (façon Animal Crossing) — voir la
     personnalisation (photos/stickers/thème/déco) d'un autre, **sur
     invitation seulement** (privé, pas de lien public pour l'instant).
- **Conséquence d'ordre** : « visiter un frigo » exige que la perso du frigo
  soit EN BASE → faire l'étape 4 (photos/stickers/réglages en base) AVANT
  l'étape 6. Ordre cible : 3 → 4 → 5 (partage liste) → 6 (visite frigo).

### Pré-requis (à faire par Louis avant de coder l'étape 1)
- [ ] Créer un compte **Supabase** (gratuit) + un projet
- [ ] Récupérer 2 infos du projet : **URL** + **clé anon** (publiques, OK
      dans le front) → les mettre dans un fichier `.env` (jamais la clé
      *service_role* secrète dans le front !)

### Modèle de données (tables à créer dans Supabase)
```
users        ( id, email )                         ← géré par Supabase Auth
lists        ( id, owner_id → users, name, position, budget )
items        ( id, list_id → lists, name, quantity, unit, category, checked )
photos       ( id, owner_id, src, zone, size, caption )
stickers     ( id, owner_id, emoji, x, y )
settings     ( owner_id, theme, custom_color )
list_members ( list_id → lists, user_id → users, role )
               role = 'owner' | 'editor' | 'viewer'   ← pour le partage
```

### Sécurité — RLS (Row-Level Security)
- [ ] Activer la RLS sur toutes les tables
- [ ] Règle de base : un user ne voit/modifie que ses lignes (`owner_id = auth.uid()`)
- [ ] Règle de partage : accès à une liste si propriétaire **OU** présent dans
      `list_members` (lecture si `viewer`, écriture si `editor`/`owner`)

### Étapes de mise en œuvre (dans l'ordre, sans tout casser)
1. [x] **Brancher Supabase** ✅ : `@supabase/supabase-js` installé, client
       (`src/supabase.ts`), `.env` rempli (URL + clé publishable), `.gitignore`.
       Connexion testée (auth/v1/health → 200). Frigo encore en localStorage.
2. [x] **Écran connexion / inscription** ✅ (email + mot de passe) :
       `useAuth` (suit la session), `AuthScreen` (signUp/signIn + erreurs FR),
       `Root` (porte d'entrée : auth si déconnecté, frigo si connecté),
       bouton déconnexion. Session gardée par Supabase. Mode local préservé
       si `.env` absent. Reste à régler côté Supabase : confirmation email.
3. [x] **Migrer listes + articles** vers la base ✅ : tables `lists`+`items` +
       RLS (`supabase/schema.sql`), hook `useCloudLists` (CRUD optimiste), App
       branché sur le cloud, bandeau d'erreur + bouton « importer mon frigo
       local ». Testé OK par Louis (création, cochage, budget, persistance
       après reconnexion, isolation multi-compte). Bug import null corrigé.
4. [x] **Migrer photos / stickers / réglages** ✅ : tables `photos`/`stickers`/
       `settings` + RLS + bucket Storage privé `fridge-photos` + policy
       (`supabase/schema_perso.sql`), hook `useCloudFridge` (photos via Storage
       + URLs signées, stickers, thème/couleur en base), App branché. Testé OK
       par Louis (ajout/déplacement/taille/suppression photo, stickers, thème,
       persistance après reconnexion).
5. [~] **Partage de liste** ✅ (testé à 2 comptes) : `list_members` + fonctions
       SECURITY DEFINER + RLS partage (`schema_partage.sql`), `ShareDialog`,
       listes partagées 🔗, lecture seule pour 'viewer'.
   5b. [~] **Acceptation d'invitation** (anti-spam, demandé par Louis) : colonne
       `accepted` + `list_name`/`invited_by`, RPC `respond_to_invitation`,
       `can_read/write_list` exigent `accepted` (`schema_invitations.sql`) ✅.
       Code : `pendingInvitations` + `InvitationDialog` (pop-up DA vert/rouge),
       statut « en attente » dans `ShareDialog` ✅. **Reste : Louis lance
       `schema_invitations.sql` puis teste accepter/refuser.** (Même mécanique
       à réutiliser pour la visite de frigo, étape 6.)
6. [x] **Visiter un frigo** ✅ (testé à 2 comptes) : table `fridge_visitors` +
       `can_visit_fridge` + lecture visiteur sur photos/stickers/settings +
       Storage + RPC `respond_to_visit` (`supabase/schema_visite.sql`). Code :
       hook `useFridgeVisits`, `FridgeVisitDialog` (bouton « 🏠 Frigos »),
       pop-up d'acceptation réutilisée (liste OU visite), mode visite dans App,
       `FridgeSide`/`StickerLayer` en `readOnly`. Sur invitation seulement.

## 🧩 Retouches
- [x] Stickers **fixes au scroll** : `.sticker` passé en `position: fixed`
      (ne défilent plus avec la page).
- [x] Renommage **« Frigloo »** (écran connexion, titre onglet, manifeste PWA).
      Déployé sur https://frigloo.netlify.app/ (push à refaire quand prêt).
- [x] **Rangement de la barre d'outils** : écran principal = `Calculatrice` +
      `👤 Mon profil`. Le menu profil (`ProfileMenu`) regroupe : Ajouter une
      photo, Personnaliser, Partage de frigo, Déconnexion.
- [x] Intégrer le **logo Frigloo** : écran de connexion (logo à gauche + nom),
      favicon `logo.svg`, icônes PWA 192/512 régénérées depuis `logo.png`.
- [~] **Post-its texte** ✅ (codé) : bouton « 📝 Post-it » (écran principal)
      pose une note déplaçable (texte modifiable, 5 couleurs, punaise),
      sauvegardée en base (`notes`), visible en visite. Table+RLS+lecture
      visiteur dans `supabase/schema_notes.sql`. Composant `NotesLayer`
      (position fixed, glisser par la barre du haut). **Reste : Louis lance
      `schema_notes.sql` puis teste.**

### Conséquences / points d'attention
- L'app devient « en ligne » (internet requis) → le mode hors-ligne viendra
  avec la PWA (voir « Plus tard »).
- Bien séparer ce qui est par-utilisateur (photos, stickers, réglages) de ce
  qui est partageable (listes).
- Prévoir les états de chargement / erreurs réseau (spinners, messages).

### Prochaine session — par quoi commencer
1. Confirmer le back-end (Supabase ?).
2. Louis crée le projet Supabase et fournit URL + clé anon.
3. Coder l'étape 1 (brancher Supabase) puis l'étape 2 (écran de connexion).

## 🔜 Plus tard
- [x] **Partage en temps réel** ✅ (testé OK) : abonnement Supabase Realtime
      sur `lists`/`items`/`list_members` → rechargement silencieux RLS-safe.
      Anti-clignotement : période de calme ~1 s (`QUIET_MS`,
      `lastLocalMutation`) + abandon du rechargement si action pendant.
      SQL `supabase/schema_realtime.sql` lancé.
- [x] **App installable (PWA)** ✅ : `vite-plugin-pwa` (manifest + service
      worker autoUpdate), icônes `public/pwa-192/512.png`, métas iOS. Build +
      preview OK, tous les fichiers PWA servis (manifest/sw/registerSW/icônes).
      Installable sur ordi depuis `localhost:4173`. Hors-ligne = coquille en
      cache ; données en ligne (Supabase). SW non minifié (souci `crypto`
      Node 18 worker — sans impact).
- [ ] **Déployer en HTTPS** (Vercel/Netlify/Cloudflare Pages) pour : URL
      partageable + installation PWA sur téléphone (impossible en HTTP via IP
      locale). Penser à mettre les variables `VITE_SUPABASE_*` dans l'hébergeur.
- [ ] Prix par article + total dépensé (en plus du budget max)
- [ ] Poignée de frigo (déco)
- [ ] Réordonner les post-its par glisser-déposer
- [ ] Recherche / filtre quand la liste est longue
- [ ] Auto-complétion des articles déjà tapés
- [ ] Listes modèles / récurrentes (dupliquer une liste)
- [ ] Exporter / importer une liste (fichier ou texte)
- [ ] Partage par lien / QR code
