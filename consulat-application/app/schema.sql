-- Schéma de la base des demandes en ligne.
-- Compatible MySQL/MariaDB et SQLite : outils/installer.php adapte les types.
-- @AUTO@ devient AUTO_INCREMENT (MySQL) ou AUTOINCREMENT (SQLite).

CREATE TABLE utilisateurs (
  id            INTEGER PRIMARY KEY @AUTO@,
  identifiant   VARCHAR(60)  NOT NULL UNIQUE,
  nom           VARCHAR(120) NOT NULL,
  role          VARCHAR(20)  NOT NULL,
  mot_de_passe  VARCHAR(255) NOT NULL,
  actif         INTEGER      NOT NULL DEFAULT 1,
  doit_changer  INTEGER      NOT NULL DEFAULT 1,
  echecs        INTEGER      NOT NULL DEFAULT 0,
  bloque_jusqua VARCHAR(19)  NULL,
  derniere_connexion VARCHAR(19) NULL,
  cree_le       VARCHAR(19)  NOT NULL
);

CREATE TABLE demandes (
  id             INTEGER PRIMARY KEY @AUTO@,
  reference      VARCHAR(40)  NOT NULL UNIQUE,
  type           VARCHAR(4)   NOT NULL,
  statut         VARCHAR(20)  NOT NULL,
  nom            VARCHAR(120) NOT NULL DEFAULT '',
  prenoms        VARCHAR(160) NOT NULL DEFAULT '',
  date_naissance VARCHAR(10)  NOT NULL DEFAULT '',
  telephone      VARCHAR(40)  NOT NULL DEFAULT '',
  email          VARCHAR(160) NOT NULL DEFAULT '',
  langue         VARCHAR(2)   NOT NULL DEFAULT 'fr',
  donnees        TEXT         NOT NULL,
  sections       TEXT         NOT NULL,
  photo          VARCHAR(80)  NULL,
  motif_rejet    TEXT         NULL,
  ip_empreinte   VARCHAR(64)  NOT NULL DEFAULT '',
  cree_le        VARCHAR(19)  NOT NULL,
  maj_le         VARCHAR(19)  NOT NULL
);
CREATE INDEX demandes_statut ON demandes (statut);
CREATE INDEX demandes_type   ON demandes (type);
CREATE INDEX demandes_cree   ON demandes (cree_le);
CREATE INDEX demandes_nom    ON demandes (nom);

CREATE TABLE pieces (
  id           INTEGER PRIMARY KEY @AUTO@,
  demande_id   INTEGER      NOT NULL,
  libelle      VARCHAR(255) NOT NULL,
  nom_original VARCHAR(255) NOT NULL,
  fichier      VARCHAR(80)  NOT NULL,
  type_mime    VARCHAR(60)  NOT NULL,
  taille       INTEGER      NOT NULL
);
CREATE INDEX pieces_demande ON pieces (demande_id);

CREATE TABLE historique (
  id             INTEGER PRIMARY KEY @AUTO@,
  demande_id     INTEGER     NOT NULL,
  utilisateur_id INTEGER     NULL,
  ancien         VARCHAR(20) NULL,
  nouveau        VARCHAR(20) NOT NULL,
  commentaire    TEXT        NULL,
  cree_le        VARCHAR(19) NOT NULL
);
CREATE INDEX historique_demande ON historique (demande_id);

CREATE TABLE notes (
  id             INTEGER PRIMARY KEY @AUTO@,
  demande_id     INTEGER     NOT NULL,
  utilisateur_id INTEGER     NOT NULL,
  texte          TEXT        NOT NULL,
  cree_le        VARCHAR(19) NOT NULL
);
CREATE INDEX notes_demande ON notes (demande_id);

-- Journal des opérations (cahier des charges, art. 46)
CREATE TABLE journal (
  id             INTEGER PRIMARY KEY @AUTO@,
  utilisateur_id INTEGER      NULL,
  action         VARCHAR(40)  NOT NULL,
  cible          VARCHAR(60)  NULL,
  detail         VARCHAR(255) NULL,
  ip             VARCHAR(45)  NULL,
  cree_le        VARCHAR(19)  NOT NULL
);
CREATE INDEX journal_cree ON journal (cree_le);

-- Compteur des envois et consultations publics, pour limiter les abus
CREATE TABLE tentatives (
  id           INTEGER PRIMARY KEY @AUTO@,
  ip_empreinte VARCHAR(64) NOT NULL,
  genre        VARCHAR(20) NOT NULL,
  cree_le      VARCHAR(19) NOT NULL
);
CREATE INDEX tentatives_ip ON tentatives (ip_empreinte, genre, cree_le);
