-- ============================================================
--  Frigo & post-its — Schéma (étape 4 : personnalisation du frigo)
--  Photos, stickers, thème/couleur — par compte, en base + Storage.
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
-- ============================================================

-- ------------------------------------------------------------
--  Table « photos » : les polaroïds aimantés sur le frigo.
--  L'IMAGE elle-même n'est PAS ici : elle est dans Supabase Storage
--  (espace fichiers). Ici on garde juste son « chemin » + sa mise en place.
-- ------------------------------------------------------------
create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path       text not null,                 -- chemin du fichier dans le bucket
  zone       text not null default 'left',  -- 'left' ou 'right'
  size       text not null default 'M',     -- 'S' | 'M' | 'L'
  caption    text not null default '',       -- légende sous le polaroïd
  position   int  not null default 0,        -- ordre d'affichage
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
--  Table « stickers » : les magnets emoji posés librement.
-- ------------------------------------------------------------
create table if not exists public.stickers (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji      text not null,
  x          numeric not null default 0,
  y          numeric not null default 0,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
--  Table « settings » : les réglages du frigo (une ligne par utilisateur).
-- ------------------------------------------------------------
create table if not exists public.settings (
  owner_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  theme        text not null default 'acier',
  custom_color text not null default '#cdd2d8',
  updated_at   timestamptz not null default now()
);

-- ============================================================
--  Sécurité RLS : chacun ne voit/modifie que ses propres lignes.
-- ============================================================
alter table public.photos   enable row level security;
alter table public.stickers enable row level security;
alter table public.settings enable row level security;

drop policy if exists "photos_owner_all" on public.photos;
create policy "photos_owner_all" on public.photos
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "stickers_owner_all" on public.stickers;
create policy "stickers_owner_all" on public.stickers
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "settings_owner_all" on public.settings;
create policy "settings_owner_all" on public.settings
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ============================================================
--  Storage : un « bucket » (espace fichiers) privé pour les photos.
--  Les fichiers sont rangés dans un dossier au nom de l'utilisateur :
--    <uid>/<id-photo>   → la règle ci-dessous vérifie ce dossier.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('fridge-photos', 'fridge-photos', false)
on conflict (id) do nothing;

-- Accès aux fichiers : seulement les siens (dossier = son propre uid).
drop policy if exists "fridge_photos_owner" on storage.objects;
create policy "fridge_photos_owner" on storage.objects
  for all
  using (
    bucket_id = 'fridge-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'fridge-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
