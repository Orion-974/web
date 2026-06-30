-- ============================================================
--  Frigo & post-its — Schéma : POST-ITS texte (notes libres)
--  Des petites notes qu'on écrit et qu'on colle sur le frigo.
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
--  (À lancer APRÈS schema_visite.sql, car on réutilise can_visit_fridge.)
-- ============================================================

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text       text not null default '',
  x          numeric not null default 0,
  y          numeric not null default 0,
  color      text not null default 'jaune',  -- jaune | menthe | bleu | rose | vert
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;

-- Le propriétaire fait tout sur ses notes.
drop policy if exists "notes_owner_all" on public.notes;
create policy "notes_owner_all" on public.notes
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Un visiteur accepté peut LIRE les notes du frigo qu'il visite.
drop policy if exists "notes_visit_read" on public.notes;
create policy "notes_visit_read" on public.notes
  for select using (can_visit_fridge(owner_id));
