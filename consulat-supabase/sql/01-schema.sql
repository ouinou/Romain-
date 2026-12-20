-- Profils des agents (liés aux comptes Supabase Auth)
create table public.profils (
  id uuid primary key references auth.users(id) on delete cascade,
  identifiant text not null unique,
  nom text not null,
  role text not null check (role in ('agent','chef_service','consul','administrateur')),
  actif boolean not null default true,
  doit_changer boolean not null default true,
  cree_le timestamptz not null default now()
);

create table public.demandes (
  id bigint generated always as identity primary key,
  reference text not null unique,
  type text not null check (type in ('CC','AN','LP','VI')),
  statut text not null default 'recue' check (statut in ('recue','presentee','traitement','prete','retiree','rejetee')),
  nom text not null default '',
  prenoms text not null default '',
  date_naissance date not null,
  telephone text not null default '',
  email text not null default '',
  langue text not null default 'fr',
  donnees jsonb not null default '{}',
  sections jsonb not null default '[]',
  photo text,
  motif_rejet text,
  demo boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index on public.demandes (statut);
create index on public.demandes (type);
create index on public.demandes (cree_le desc);

create table public.pieces (
  id bigint generated always as identity primary key,
  demande_id bigint not null references public.demandes(id) on delete cascade,
  libelle text not null,
  nom_original text not null,
  fichier text not null,
  type_mime text not null,
  taille integer not null
);
create index on public.pieces (demande_id);

create table public.historique (
  id bigint generated always as identity primary key,
  demande_id bigint not null references public.demandes(id) on delete cascade,
  utilisateur_id uuid references public.profils(id),
  ancien text,
  nouveau text not null,
  commentaire text,
  cree_le timestamptz not null default now()
);
create index on public.historique (demande_id);

create table public.notes (
  id bigint generated always as identity primary key,
  demande_id bigint not null references public.demandes(id) on delete cascade,
  utilisateur_id uuid not null references public.profils(id),
  texte text not null check (char_length(texte) between 1 and 2000),
  cree_le timestamptz not null default now()
);
create index on public.notes (demande_id);

create table public.journal (
  id bigint generated always as identity primary key,
  utilisateur_id uuid references public.profils(id),
  action text not null,
  cible text,
  detail text,
  cree_le timestamptz not null default now()
);
create index on public.journal (cree_le desc);

create table public.tentatives (
  id bigint generated always as identity primary key,
  empreinte text not null,
  genre text not null,
  cree_le timestamptz not null default now()
);
create index on public.tentatives (empreinte, genre, cree_le);

-- Rôle de l'utilisateur connecté (null si compte inconnu ou désactivé)
create function public.role_courant() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profils where id = auth.uid() and actif
$$;

create function public.peut(droit text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.role_courant() = any (case droit
    when 'voir_demandes' then array['agent','chef_service','consul']
    when 'rejeter' then array['chef_service','consul']
    when 'exporter' then array['chef_service','consul']
    when 'voir_journal' then array['chef_service','consul','administrateur']
    when 'gerer_comptes' then array['consul','administrateur']
    else array[]::text[] end), false)
$$;

-- Accès : RLS partout ; aucune écriture directe, tout passe par des fonctions contrôlées
alter table public.profils enable row level security;
alter table public.demandes enable row level security;
alter table public.pieces enable row level security;
alter table public.historique enable row level security;
alter table public.notes enable row level security;
alter table public.journal enable row level security;
alter table public.tentatives enable row level security;

create policy "profil personnel ou gestion" on public.profils for select to authenticated
  using (id = auth.uid() or public.peut('gerer_comptes') or public.peut('voir_demandes'));
create policy "agents lisent les demandes" on public.demandes for select to authenticated using (public.peut('voir_demandes'));
create policy "agents lisent les pieces" on public.pieces for select to authenticated using (public.peut('voir_demandes'));
create policy "agents lisent l historique" on public.historique for select to authenticated using (public.peut('voir_demandes'));
create policy "agents lisent les notes" on public.notes for select to authenticated using (public.peut('voir_demandes'));
create policy "journal" on public.journal for select to authenticated using (public.peut('voir_journal'));

revoke all on public.tentatives from anon, authenticated;
revoke insert, update, delete on public.profils, public.demandes, public.pieces, public.historique, public.notes, public.journal from anon, authenticated;
revoke select on public.profils, public.demandes, public.pieces, public.historique, public.notes, public.journal from anon;

create function public.journaliser(p_action text, p_cible text default null, p_detail text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.role_courant() is null then raise exception 'non autorisé'; end if;
  if p_action not in ('connexion','deconnexion','consultation_dossier','export_csv') then raise exception 'action inconnue'; end if;
  insert into public.journal (utilisateur_id, action, cible, detail) values (auth.uid(), p_action, left(p_cible, 60), left(p_detail, 255));
end $$;

create function public.changer_statut(p_id bigint, p_nouveau text, p_commentaire text default null, p_motif text default null) returns text
language plpgsql security definer set search_path = public as $$
declare d public.demandes; permis text[];
begin
  if not public.peut('voir_demandes') then raise exception 'non autorisé'; end if;
  select * into d from public.demandes where id = p_id for update;
  if not found then raise exception 'dossier introuvable'; end if;
  permis := case d.statut when 'recue' then array['presentee','rejetee'] when 'presentee' then array['traitement','rejetee']
    when 'traitement' then array['prete','rejetee'] when 'prete' then array['retiree'] else array[]::text[] end;
  if not (p_nouveau = any(permis)) then raise exception 'changement de statut impossible'; end if;
  if p_nouveau = 'rejetee' then
    if not public.peut('rejeter') then raise exception 'seul un chef de service ou le Consul général peut rejeter'; end if;
    if coalesce(trim(p_motif), '') = '' then raise exception 'motif du rejet obligatoire'; end if;
  end if;
  update public.demandes set statut = p_nouveau, maj_le = now(),
    motif_rejet = case when p_nouveau = 'rejetee' then left(trim(p_motif), 500) else motif_rejet end where id = p_id;
  insert into public.historique (demande_id, utilisateur_id, ancien, nouveau, commentaire)
    values (p_id, auth.uid(), d.statut, p_nouveau,
      nullif(trim(concat_ws(E'\n', nullif(left(trim(p_commentaire), 1000), ''), case when p_nouveau = 'rejetee' then 'Motif : ' || left(trim(p_motif), 500) end)), ''));
  insert into public.journal (utilisateur_id, action, cible, detail) values (auth.uid(), 'changement_statut', d.reference, d.statut || ' → ' || p_nouveau);
  return p_nouveau;
end $$;

create function public.ajouter_note(p_id bigint, p_texte text) returns void
language plpgsql security definer set search_path = public as $$
declare ref text;
begin
  if not public.peut('voir_demandes') then raise exception 'non autorisé'; end if;
  select reference into ref from public.demandes where id = p_id;
  if ref is null then raise exception 'dossier introuvable'; end if;
  insert into public.notes (demande_id, utilisateur_id, texte) values (p_id, auth.uid(), left(trim(p_texte), 2000));
  insert into public.journal (utilisateur_id, action, cible) values (auth.uid(), 'note', ref);
end $$;

create function public.mot_de_passe_change() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profils set doit_changer = false where id = auth.uid();
  insert into public.journal (utilisateur_id, action) values (auth.uid(), 'mot_de_passe_change');
end $$;

-- Suivi public : référence + date de naissance ; ne révèle rien d'autre
create function public.suivre_demande(p_reference text, p_naissance date) returns table (type text, statut text, motif text, maj_le date)
language sql stable security definer set search_path = public as $$
  select d.type, d.statut, case when d.statut = 'rejetee' then d.motif_rejet end, d.maj_le::date
  from public.demandes d where d.reference = upper(trim(p_reference)) and d.date_naissance = p_naissance
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.suivre_demande(text, date) to anon, authenticated;
grant execute on function public.role_courant(), public.peut(text), public.journaliser(text, text, text),
  public.changer_statut(bigint, text, text, text), public.ajouter_note(bigint, text), public.mot_de_passe_change() to authenticated;

-- Stockage privé des photos et pièces : aucun accès direct, seulement via les fonctions serveur
insert into storage.buckets (id, name, public, file_size_limit) values ('dossiers', 'dossiers', false, 5242880);


-- Le suivi public passe par la fonction serveur demandes-public, pas par un appel direct
revoke execute on function public.suivre_demande(text, date) from anon, authenticated;
