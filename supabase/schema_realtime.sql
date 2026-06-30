-- ============================================================
--  Frigo & post-its — Activer le TEMPS RÉEL (étape « Plus tard »)
--  On dit à Supabase de diffuser les changements de ces tables, pour que
--  l'app reçoive les modifications des autres en direct.
--  À copier-coller dans Supabase → SQL Editor → New query → Run.
--  (Sans danger, et relançable : si une table est déjà activée, on ignore.)
-- ============================================================

do $$
begin
  alter publication supabase_realtime add table public.items;
exception when others then null;  -- déjà activée : on ignore
end $$;

do $$
begin
  alter publication supabase_realtime add table public.lists;
exception when others then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.list_members;
exception when others then null;
end $$;
