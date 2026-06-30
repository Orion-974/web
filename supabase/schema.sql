-- ============================================================
--  Frigo & post-its — Schéma base de données (étape 3 : listes + articles)
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
--  Sans danger : tout est créé proprement, avec la sécurité (RLS) activée.
-- ============================================================

-- ------------------------------------------------------------
--  Table « lists » : une liste de courses appartient à un utilisateur.
-- ------------------------------------------------------------
create table if not exists public.lists (
  id         uuid primary key default gen_random_uuid(),
  -- owner_id : à qui appartient la liste. auth.uid() = l'utilisateur connecté.
  -- On le remplit automatiquement à l'insertion (default), pas besoin de
  -- l'envoyer depuis le front.
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null default 'Ma liste',
  -- position : pour ranger les listes dans l'ordre voulu (0, 1, 2, …).
  position   int  not null default 0,
  -- budget maximal optionnel (en €). null = pas de budget.
  budget     numeric,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
--  Table « items » : un article appartient à une liste.
--  Si on supprime la liste, ses articles disparaissent (on delete cascade).
-- ------------------------------------------------------------
create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  list_id    uuid not null references public.lists (id) on delete cascade,
  name       text not null,
  quantity   numeric not null default 1,
  unit       text not null default '',
  category   text not null default 'Autre',
  checked    boolean not null default false,
  -- position : ordre d'affichage des articles dans la liste.
  position   int not null default 0,
  created_at timestamptz not null default now()
);

-- Index : accélère « tous les articles d'une liste ».
create index if not exists items_list_id_idx on public.items (list_id);

-- ============================================================
--  Sécurité — RLS (Row-Level Security)
--  Sans ça, n'importe qui pourrait lire les données de tout le monde.
--  Règle : un utilisateur ne voit/modifie QUE ses propres lignes.
-- ============================================================

alter table public.lists enable row level security;
alter table public.items enable row level security;

-- --- Listes : accès réservé au propriétaire ---
-- (on supprime d'abord une éventuelle ancienne version de la règle, pour
--  pouvoir relancer ce script sans erreur)
drop policy if exists "lists_owner_all" on public.lists;
create policy "lists_owner_all" on public.lists
  for all
  using (owner_id = auth.uid())          -- ce qu'on a le droit de LIRE
  with check (owner_id = auth.uid());    -- ce qu'on a le droit d'ÉCRIRE

-- --- Articles : accès si l'article appartient à une liste qui est à nous ---
drop policy if exists "items_owner_via_list" on public.items;
create policy "items_owner_via_list" on public.items
  for all
  using (
    exists (
      select 1 from public.lists
      where lists.id = items.list_id
        and lists.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.lists
      where lists.id = items.list_id
        and lists.owner_id = auth.uid()
    )
  );
