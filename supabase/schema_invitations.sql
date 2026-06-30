-- ============================================================
--  Frigo & post-its — Schéma (étape 5b : accepter/refuser une invitation)
--  Une liste partagée n'apparaît chez l'invité QU'APRÈS acceptation.
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
-- ============================================================

-- ------------------------------------------------------------
--  On enrichit list_members :
--    accepted    : false = invitation en attente, true = acceptée
--    list_name   : nom de la liste au moment de l'invitation (pour la pop-up,
--                  car l'invité n'a pas encore le droit de lire la liste)
--    invited_by  : email de la personne qui invite (pour la pop-up)
-- ------------------------------------------------------------
alter table public.list_members
  add column if not exists accepted   boolean not null default false,
  add column if not exists list_name  text,
  add column if not exists invited_by text;

-- Les partages déjà créés (avant cette mise à jour) : on les considère
-- acceptés pour ne pas les faire disparaître.
update public.list_members set accepted = true where accepted = false;

-- ------------------------------------------------------------
--  Les fonctions d'accès ne donnent la liste QUE si l'invitation est acceptée.
-- ------------------------------------------------------------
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
    where m.list_id = lid and m.email = auth.email() and m.accepted
  );
$$;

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
    where m.list_id = lid and m.email = auth.email()
      and m.accepted and m.role = 'editor'
  );
$$;

-- ------------------------------------------------------------
--  Répondre à une invitation (accepter ou refuser).
--  SECURITY DEFINER : ne touche QUE la ligne de l'invité connecté
--  (email = auth.email()), donc il ne peut pas changer son propre rôle
--  ni toucher aux invitations des autres.
-- ------------------------------------------------------------
create or replace function public.respond_to_invitation(p_list_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_accept then
    update public.list_members set accepted = true
      where list_id = p_list_id and email = auth.email();
  else
    delete from public.list_members
      where list_id = p_list_id and email = auth.email();
  end if;
end;
$$;
