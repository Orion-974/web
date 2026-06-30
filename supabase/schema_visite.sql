-- ============================================================
--  Frigo & post-its — Schéma (étape 6 : visiter un frigo)
--  Inviter quelqu'un à VISITER son frigo (voir photos/stickers/thème),
--  en lecture seule, sur invitation à accepter (façon Animal Crossing).
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
-- ============================================================

-- ------------------------------------------------------------
--  Table « fridge_visitors » : qui a le droit de visiter quel frigo.
--    owner_id    : à qui est le frigo
--    email       : la personne invitée à visiter
--    accepted    : false = invitation en attente, true = acceptée
--    owner_email : email du propriétaire (pour la pop-up côté invité)
-- ------------------------------------------------------------
create table if not exists public.fridge_visitors (
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email       text not null,
  accepted    boolean not null default false,
  owner_email text,
  created_at  timestamptz not null default now(),
  primary key (owner_id, email)
);

alter table public.fridge_visitors enable row level security;

-- Voir : le propriétaire du frigo, et l'invité lui-même.
drop policy if exists "visitors_read" on public.fridge_visitors;
create policy "visitors_read" on public.fridge_visitors
  for select using (owner_id = auth.uid() or email = auth.email());

-- Inviter / modifier / retirer : le propriétaire du frigo seulement.
drop policy if exists "visitors_insert" on public.fridge_visitors;
create policy "visitors_insert" on public.fridge_visitors
  for insert with check (owner_id = auth.uid());

drop policy if exists "visitors_update" on public.fridge_visitors;
create policy "visitors_update" on public.fridge_visitors
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "visitors_delete" on public.fridge_visitors;
create policy "visitors_delete" on public.fridge_visitors
  for delete using (owner_id = auth.uid());

-- ------------------------------------------------------------
--  Ai-je le droit de voir le frigo de « owner » ?
--  (moi-même OU visiteur accepté de ce frigo)
-- ------------------------------------------------------------
create or replace function public.can_visit_fridge(owner uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select owner = auth.uid() or exists (
    select 1 from public.fridge_visitors v
    where v.owner_id = owner and v.email = auth.email() and v.accepted
  );
$$;

-- ------------------------------------------------------------
--  On AJOUTE un droit de LECTURE aux visiteurs sur la perso du frigo.
--  (les règles « propriétaire » existantes restent pour l'écriture)
-- ------------------------------------------------------------
drop policy if exists "photos_visit_read" on public.photos;
create policy "photos_visit_read" on public.photos
  for select using (can_visit_fridge(owner_id));

drop policy if exists "stickers_visit_read" on public.stickers;
create policy "stickers_visit_read" on public.stickers
  for select using (can_visit_fridge(owner_id));

drop policy if exists "settings_visit_read" on public.settings;
create policy "settings_visit_read" on public.settings
  for select using (can_visit_fridge(owner_id));

-- ------------------------------------------------------------
--  Storage : un visiteur accepté peut LIRE les fichiers photo du frigo
--  visité. Les fichiers sont rangés sous « <uid-du-proprietaire>/… ».
-- ------------------------------------------------------------
drop policy if exists "fridge_photos_visitor_read" on storage.objects;
create policy "fridge_photos_visitor_read" on storage.objects
  for select
  using (
    bucket_id = 'fridge-photos'
    and exists (
      select 1 from public.fridge_visitors v
      where v.owner_id::text = (storage.foldername(name))[1]
        and v.email = auth.email()
        and v.accepted
    )
  );

-- ------------------------------------------------------------
--  Répondre à une invitation de visite (accepter / refuser).
--  Ne touche QUE la ligne de l'invité connecté.
-- ------------------------------------------------------------
create or replace function public.respond_to_visit(p_owner uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_accept then
    update public.fridge_visitors set accepted = true
      where owner_id = p_owner and email = auth.email();
  else
    delete from public.fridge_visitors
      where owner_id = p_owner and email = auth.email();
  end if;
end;
$$;
