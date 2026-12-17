# Application des demandes en ligne — Consulat général du Tchad à Douala

Prototype (phase 1). L'application reçoit les demandes envoyées depuis les formulaires du site du Consulat et permet aux agents de les traiter.

## Ce que fait l'application

**Côté demandeur (site public)**
- Après avoir rempli un formulaire (carte consulaire, acte de naissance, laissez-passer, visa), la personne peut cliquer sur « Envoyer ma demande au Consulat ». Les réponses, la photo 4x4 et les pièces jointes sont transmises au serveur.
- Le serveur attribue une référence (ex. `CGTD-CC-20261217-Q4H839`), qui s'inscrit sur la fiche à imprimer.
- La page `suivi.php` affiche l'état de la demande à partir de la référence et de la date de naissance (celle de l'enfant pour un acte de naissance), en français ou en anglais.
- L'envoi reste facultatif : la personne peut toujours imprimer la fiche ou l'enregistrer sur clé USB. Le passage au Consulat avec les originaux reste obligatoire.

**Côté agents (`index.php`)**
- Connexion par identifiant et mot de passe. Le mot de passe provisoire doit être changé à la première connexion.
- Tableau de bord : nombre de demandes par statut et par démarche, histogramme sur 12 mois.
- Liste des demandes avec recherche (nom, prénom, référence, téléphone) et filtres (démarche, statut, période).
- Dossier : fiche imprimable avec photo, téléchargement de la photo et des pièces, changement de statut, notes internes, historique.
- Statuts : Reçue en ligne → Présentée au guichet → En traitement → Prête à retirer → Retirée. Rejetée possible jusqu'à « Prête », avec un motif communiqué au demandeur.
- Export CSV lisible par Excel (point-virgule, accents conservés).
- Journal des opérations (cahier des charges, art. 46) : connexions, échecs, consultations de dossiers, changements de statut, téléchargements, exports, gestion des comptes.
- Gestion des comptes : création, désactivation, réinitialisation du mot de passe.

| Rôle | Droits |
|---|---|
| Agent consulaire | consulter, changer le statut (sauf rejet), notes, télécharger |
| Chef de service | + rejeter, exporter, consulter le journal |
| Consul général | + gérer les comptes |
| Administrateur technique | gérer les comptes, consulter le journal ; aucun accès aux dossiers |

Cette répartition est une proposition, à valider par le Consulat.

## Choix techniques

- PHP 8.1 ou plus, sans framework ni dépendance externe. L'application se dépose par FTP chez n'importe quel hébergeur PHP (LWS, Hostinger, etc.), sans terminal ni Composer sur le serveur.
- Base MySQL/MariaDB en production. SQLite peut servir pour un essai en local. Les deux ont été testés.
- Extensions PHP nécessaires : `pdo_mysql` (ou `pdo_sqlite`), `gd`, `fileinfo`, `mbstring`. Elles sont présentes par défaut chez la plupart des hébergeurs.

## Sécurité mise en place

- Mots de passe chiffrés (`password_hash`). Un compte est bloqué 15 minutes après 5 échecs. Un poste est bloqué 15 minutes après 10 échecs.
- Session : cookie `HttpOnly` et `SameSite=Strict`, déconnexion automatique après 30 minutes d'inactivité, jeton anti-falsification (CSRF) sur tous les formulaires.
- Les droits sont vérifiés côté serveur, pas seulement dans l'affichage. Un agent qui forge une demande de rejet reçoit un refus.
- Requêtes SQL préparées, affichages échappés, en-têtes de sécurité (CSP, X-Frame-Options, nosniff).
- Fichiers reçus :
  - la photo est vérifiée puis ré-enregistrée en JPEG, ce qui supprime les données cachées ;
  - les pièces jointes sont acceptées seulement en PDF, JPEG ou PNG, avec un contrôle sur le contenu réel du fichier et non sur son extension ;
  - chaque pièce est limitée à 5 Mo, et un envoi à 25 Mo en tout ;
  - les fichiers reçoivent un nom aléatoire et sont rangés hors du dossier public. Ils ne sont accessibles qu'après connexion, et chaque téléchargement est journalisé.
- Envois publics :
  - seule l'adresse du site du Consulat est acceptée comme origine (réglage `origines_autorisees`) ;
  - une même connexion est limitée à 10 envois et 30 consultations du suivi par heure ;
  - l'adresse IP des demandeurs n'est pas conservée, seulement une empreinte non réversible.
- Le suivi ne dit pas si une référence existe quand la date de naissance est fausse.

## Organisation des fichiers

```
app/        code, configuration, schéma de base     → HORS du dossier public
outils/     installation et données de démonstration → HORS du dossier public
stockage/   base SQLite éventuelle, photos, pièces   → HORS du dossier public
public/     seul dossier exposé sur internet (index.php, api.php, suivi.php, assets/)
docs/       captures d'écran
```

## Installation chez l'hébergeur

1. **Créer la base** MySQL dans le panneau de l'hébergeur (hPanel chez Hostinger, panneau LWS). Noter son nom, l'utilisateur et le mot de passe.
2. **Déposer les fichiers** par FTP ou par le gestionnaire de fichiers :
   - `public/` dans le dossier web du sous-domaine, par exemple `demandes.<domaine-du-consulat>` ;
   - `app/`, `outils/` et `stockage/` **un niveau au-dessus**, hors du dossier web.
   - Si l'hébergeur ne permet pas de les placer hors du dossier web, les fichiers `.htaccess` fournis en bloquent l'accès. C'est une protection de secours, à vérifier en ouvrant leur adresse dans un navigateur, qui doit renvoyer une erreur 403.
3. **Configurer** : copier `app/config.exemple.php` en `app/config.php` et renseigner :
   - `base` : `mysql:host=localhost;dbname=…;charset=utf8mb4`, avec l'utilisateur et le mot de passe ;
   - `origines_autorisees` : l'adresse exacte du site du Consulat ;
   - `sel` : une chaîne aléatoire de 48 caractères.
4. **Installer** :
   - avec un accès SSH : `php outils/installer.php` ;
   - sans SSH : définir `jeton_installation` dans `config.php`, ouvrir `https://…/installation.php`, créer le compte du Consul général, puis **supprimer `installation.php`** du serveur et vider le jeton.
5. **Activer HTTPS** (certificat gratuit proposé par l'hébergeur), puis retirer les `#` des trois lignes de redirection dans `public/.htaccess`.
6. **Relier le site** : dans `config-app.js` du site public, renseigner l'adresse de l'application :
   ```js
   window.CGTD_APP = { api: 'https://demandes.…/api.php', suivi: 'https://demandes.…/suivi.php' };
   ```
   Tant que ce fichier est vide, le site fonctionne comme avant et rien n'est envoyé.
7. **Sauvegardes** : programmer la sauvegarde de la base et du dossier `stockage/` (outil de l'hébergeur) et vérifier qu'une restauration fonctionne.

## Essai en local

```bash
cp app/config.exemple.php app/config.php   # mettre 'environnement' => 'dev', 'demonstration' => true
php outils/installer.php
php outils/demo.php                         # 46 demandes fictives, comptes agent / chef / consul / admin
php -S 127.0.0.1:8100 -t public
```

`outils/demo.php` refuse de s'exécuter si `demonstration` n'est pas activé. Ne jamais le lancer sur la base réelle.

## À faire avant la mise en service

- Mettre à jour la **politique de confidentialité** du site. Elle indique aujourd'hui que rien n'est transmis, ce qui ne sera plus vrai. Il faut y ajouter les données reçues, leur finalité, qui y accède, la durée de conservation, le lieu d'hébergement et le droit d'accès et de rectification.
- Décider de la **durée de conservation** des dossiers et des pièces (aucune suppression automatique n'est programmée).
- Valider la **répartition des rôles** et le **circuit des statuts**.
- Choisir l'hébergeur et le sous-domaine, puis faire un essai complet sur le serveur réel.

## Prévu en phase 2

Notification par SMS ou courriel au changement de statut, prise de rendez-vous, paiement en ligne, suppression programmée des dossiers anciens, double authentification des agents.
