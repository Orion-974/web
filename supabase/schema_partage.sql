-- ============================================================
--  Frigo & post-its — Schéma (étape 5 : partage de liste)
--  Inviter quelqu'un par email, avec un rôle : 'editor' ou 'viewer'.
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
-- ============================================================

-- ------------------------------------------------------------
--  Table « list_members » : qui a accès à quelle liste, et avec quel rôle.
--  On invite par EMAIL (pas par id) : pas besoin d'annuaire d'utilisateurs.
--    - 'editor' : peut modifier la liste (ajouter/cocher/supprimer)
--    - 'viewer' : peut seulement regarder (lecture seule)
--  Le propriétaire n'est PAS listé ici : il est déjà dans lists.owner_id.
-- ------------------------------------------------------------
create table if not exists public.list_members (
  list_id    uuid not null references public.lists (id) on delete cascade,
  email      text not null,
  role       text not null default 'editor' check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (list_id, email)
);

-- ============================================================
--  Fonctions d'aide (SECURITY DEFINER).
--  Elles regardent les tables en « passe-droit » (sans repasser par la RLS),
--  ce qui évite les boucles infinies entre les règles de lists et de
--  list_members. Chacune répond juste « oui / non ».
-- ============================================================

-- Suis-je le propriétaire de cette liste ?
create or replace function public.is_list_owner(lid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.lists l
    where l.id = lid and l.owner_id = auth.uid()
  );
$$;

-- Ai-je le droit de LIRE cette liste ? (propriétaire OU invité, tout rôle)
create or replace function public.can_read_list(lid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.lists l
    where l.id = lid and l.owner_id = auth.uid()
  ) or exists (
    select 1 from public.list_members m
    where m.list_id = lid and m.email = auth.email()
  );
$$;

-- Ai-je le droit d'ÉCRIRE dans cette liste ? (propriétaire OU invité 'editor')
create or replace function public.can_write_list(lid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.lists l
    where l.id = lid and l.owner_id = auth.uid()
  ) or exists (
    select 1 from public.list_members m
    where m.list_id = lid and m.email = auth.email() and m.role = 'editor'
  );
$$;

-- ============================================================
--  On remplace les anciennes règles « propriétaire seulement » des tables
--  lists et items par des règles qui tiennent compte du partage.
-- ============================================================

-- --- LISTS ---
drop policy if exists "lists_owner_all" on public.lists;

-- Lire : propriétaire ou invité.
drop policy if exists "lists_read" on public.lists;
create policy "lists_read" on public.lists
  for select using (can_read_list(id));

-- Créer : seulement pour soi-même.
drop policy if exists "lists_insert" on public.lists;
create policy "lists_insert" on public.lists
  for insert with check (owner_id = auth.uid());

-- Modifier (renommer, budget) : propriétaire ou invité 'editor'.
drop policy if exists "lists_update" on public.lists;
create policy "lists_update" on public.lists
  for update using (can_write_list(id)) with check (can_write_list(id));

-- Supprimer la liste entière : propriétaire uniquement.
drop policy if exists "lists_delete" on public.lists;
create policy "lists_delete" on public.lists
  for delete using (owner_id = auth.uid());

-- --- ITEMS ---
drop policy if exists "items_owner_via_list" on public.items;

drop policy if exists "items_read" on public.items;
create policy "items_read" on public.items
  for select using (can_read_list(list_id));

drop policy if exists "items_write" on public.items;
create policy "items_write" on public.items
  for all
  using (can_write_list(list_id))
  with check (can_write_list(list_id));

-- ============================================================
--  RLS sur list_members elle-même.
-- ============================================================
alter table public.list_members enable row level security;

-- Voir les membres : le propriétaire de la liste, et l'invité lui-même.
drop policy if exists "members_read" on public.list_members;
create policy "members_read" on public.list_members
  for select using (is_list_owner(list_id) or email = auth.email());

-- Inviter / changer le rôle / retirer : propriétaire de la liste seulement.
drop policy if exists "members_insert" on public.list_members;
create policy "members_insert" on public.list_members
  for insert with check (is_list_owner(list_id));

drop policy if exists "members_update" on public.list_members;
create policy "members_update" on public.list_members
  for update using (is_list_owner(list_id)) with check (is_list_owner(list_id));

drop policy if exists "members_delete" on public.list_members;
create policy "members_delete" on public.list_members
  for delete using (is_list_owner(list_id));
