-- À lancer avant la mise en service réelle : supprime les demandes fictives et les comptes de démonstration.
delete from public.demandes where demo = true;
delete from public.journal;
delete from public.tentatives;
delete from auth.users where email in ('agent@agents.cgtd.invalid','chef@agents.cgtd.invalid','consul@agents.cgtd.invalid','admin@agents.cgtd.invalid');
-- Les fichiers de démonstration se suppriment depuis le tableau de bord Supabase (Storage › dossiers).
