<?php
/*
 * Configuration de l'application des demandes en ligne.
 * Copier ce fichier en « config.php » (même dossier) et l'adapter.
 * Ne jamais publier config.php : il contient le mot de passe de la base.
 */
return [
    // 'dev' affiche les erreurs ; 'prod' les cache et les écrit dans stockage/erreurs.log
    'environnement' => 'prod',

    // true seulement pour une installation de démonstration (bandeau « données fictives », outils/demo.php autorisé)
    'demonstration' => false,

    // Base de données. En production (LWS, Hostinger) : MySQL ou MariaDB.
    //   'dsn' => 'mysql:host=localhost;dbname=NOM_BASE;charset=utf8mb4',
    // Pour un essai en local : SQLite, un simple fichier.
    'base' => [
        'dsn'          => 'sqlite:' . __DIR__ . '/../stockage/demandes.sqlite',
        'utilisateur'  => null,
        'mot_de_passe' => null,
    ],

    // Dossier des photos et pièces jointes. Il doit être HORS du dossier public.
    'stockage' => __DIR__ . '/../stockage',

    // Adresses autorisées à envoyer des demandes (le site public du Consulat).
    // Mettre l'adresse exacte, sans barre oblique finale.
    'origines_autorisees' => [
        'https://ouinou.github.io',
    ],

    // Chaîne aléatoire d'au moins 32 caractères, propre à chaque installation.
    // Sert à rendre illisibles les adresses IP des demandeurs dans la base.
    // Générer avec : php -r "echo bin2hex(random_bytes(24));"
    'sel' => 'A_REMPLACER',

    // Limites contre les abus
    'depots_par_heure'   => 10,  // demandes envoyées par une même adresse IP (cybercafé : plusieurs personnes)
    'suivis_par_heure'   => 30,  // consultations du suivi par une même adresse IP
    'taille_max_piece'   => 5 * 1024 * 1024,
    'taille_max_depot'   => 25 * 1024 * 1024,

    // Pour l'installation par le navigateur (public/installation.php) : chaîne de 20 caractères ou plus.
    // Vider après l'installation, et supprimer public/installation.php du serveur.
    'jeton_installation' => '',

    // Déconnexion automatique des agents après inactivité (secondes)
    'duree_session' => 30 * 60,
];
