# Demandes en ligne — version GitHub Pages + Supabase

Cette version remplace l'hébergeur PHP par deux services :

- **GitHub Pages** héberge le site, les formulaires, la page « Suivre ma demande » (`suivi.html`) et l'espace agents (`gestion/`).
- **Supabase** (projet `consulat-tchad-douala`, région Paris `eu-west-3`) contient la base de données, les photos et pièces jointes, les comptes des agents et deux fonctions serveur.

La version PHP (`consulat-application/`) reste utilisable si le Consulat choisit plus tard un hébergeur classique.

## Comment les éléments sont reliés

```
Formulaire (site)  ──POST──►  fonction demandes-public  ──►  base + stockage privé
suivi.html         ──POST──►  fonction demandes-public  (référence + date de naissance)
gestion/ (agents)  ──connexion──►  Supabase Auth
                   ──lecture──►  tables (règles d'accès par rôle)
                   ──actions──►  fonctions SQL changer_statut, ajouter_note, journaliser
                   ──fichiers, comptes──►  fonction agents
```

Le site connaît l'adresse du projet et sa clé publique (`config-app.js`). Cette clé ne donne **aucun** droit sur les données :
- un visiteur anonyme ne peut lire ni modifier aucune table, ni aucun fichier. Cela a été vérifié par des appels directs ;
- seules les deux fonctions serveur écrivent les demandes reçues.

## Sécurité

- **Règles d'accès (RLS) sur toutes les tables.**
  - Les agents lisent les demandes.
  - Seuls le chef de service et le Consul général peuvent rejeter une demande. Le contrôle est fait par la base, pas seulement par l'affichage.
  - L'administrateur technique ne voit aucun dossier.
  - Aucune écriture directe dans les tables n'est possible depuis le navigateur.
- **Fichiers.**
  - Ils sont stockés dans un espace privé, sous un nom aléatoire.
  - Les agents les ouvrent par un lien valable 2 minutes, délivré après vérification du rôle.
  - Chaque téléchargement est inscrit au journal.
- **Contrôle des envois.**
  - Le type réel de chaque fichier est contrôlé : PDF, JPEG ou PNG.
  - Chaque pièce est limitée à 5 Mo, la photo à 3 Mo, et un envoi complet à 20 Mo.
  - Une même connexion peut faire au plus 10 envois et 30 consultations du suivi par heure.
  - L'adresse IP n'est pas conservée, seulement une empreinte non réversible.
- **Origine des appels.** Les fonctions n'acceptent que les appels venant de `https://ouinou.github.io`. L'adresse `http://127.0.0.1:8200` sert aux essais et sera retirée à la mise en service.
- **Comptes.**
  - Identifiant et mot de passe, avec changement obligatoire du mot de passe provisoire.
  - Déconnexion après 30 minutes d'inactivité.
  - Un compte désactivé ne peut plus se connecter.
- **Journal.** Il enregistre les connexions, les consultations de dossiers, les changements de statut, les notes, les téléchargements, les exports et la gestion des comptes. Il est lisible par le chef de service, le Consul général et l'administrateur.

## Différences avec la version PHP

- La photo est vérifiée mais n'est pas ré-encodée : il n'existe pas d'outil d'image dans la fonction serveur.
- Les échecs de connexion sont limités par Supabase. Ils apparaissent dans les journaux de Supabase, pas dans le journal de l'application.
- La consultation d'un dossier et l'export sont inscrits au journal par la page elle-même. Un agent qui interrogerait la base par un autre moyen ne laisserait pas cette trace. Les changements de statut, les notes et les téléchargements sont, eux, toujours inscrits par le serveur.

## Fichiers

- `sql/01-schema.sql` : tables, règles d'accès, fonctions, espace de stockage.
- `sql/02-comptes-demo.sql` : comptes de démonstration. Remplacer le mot de passe avant de lancer le fichier.
- `sql/03-vider-la-demo.sql` : supprime les données et les comptes fictifs avant la mise en service.
- `fonctions/demandes-public/index.ts` : réception des demandes et suivi.
- `fonctions/agents/index.ts` : liens vers les fichiers, gestion des comptes.

## Limites de l'offre gratuite

- Le projet se met en **pause après environ une semaine sans activité**. Il se relance depuis le tableau de bord Supabase. Pendant la pause, l'envoi et l'espace agents ne fonctionnent pas.
- Il n'y a **pas de sauvegarde automatique restaurable** sur l'offre gratuite.
- Le stockage est limité à 500 Mo pour la base et 1 Go pour les fichiers.
- Pour un service réel, il faut l'offre payante (environ 25 $ par mois). Les chiffres sont à vérifier sur la page des tarifs de Supabase au moment du choix.

## Avant la mise en service réelle

1. Faire valider par le Consulat le stockage des données chez Supabase, à Paris.
2. Réécrire la politique de confidentialité :
   - données reçues et finalité ;
   - personnes qui y ont accès ;
   - durée de conservation ;
   - hébergeur et pays ;
   - droits d'accès et de rectification.
3. Lancer `sql/03-vider-la-demo.sql`, créer le compte du Consul général, et mettre `demo: false` dans `config-app.js`.
4. Retirer l'adresse d'essai des origines autorisées. Si le site change d'adresse (nom de domaine du Consulat), indiquer la nouvelle.
5. Activer dans Supabase la protection contre les mots de passe divulgués, si l'offre la propose.
