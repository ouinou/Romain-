-- Comptes de DÉMONSTRATION. Remplacer MOT_DE_PASSE_DEMO avant de lancer.
-- Pour la mise en service réelle : ne pas lancer ce fichier ; créer un seul compte Consul général
-- (même méthode, rôle 'consul', doit_changer = true), puis les autres comptes depuis l'espace agents.
do $$
declare c record; uid uuid;
begin
  for c in select * from (values ('agent','Agent de démonstration','agent'),('chef','Chef de service (démo)','chef_service'),
      ('consul','Consul général (démo)','consul'),('admin','Administrateur (démo)','administrateur')) v(ident, nom, role) loop
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', c.ident || '@agents.cgtd.invalid',
      extensions.crypt('MOT_DE_PASSE_DEMO', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}',
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', c.ident || '@agents.cgtd.invalid', 'email_verified', true),
      'email', now(), now(), now());
    insert into public.profils (id, identifiant, nom, role, doit_changer) values (uid, c.ident, c.nom, c.role, false);
  end loop;
end $$;
