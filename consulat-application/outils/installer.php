<?php
/*
 * Installation en ligne de commande : crée les tables et le premier compte (Consul général).
 *
 *   php outils/installer.php
 *
 * Sans accès SSH : utiliser public/installation.php (voir README.md).
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('À lancer en ligne de commande.');
}
require dirname(__DIR__) . '/app/amorce.php';
require APP_RACINE . '/installation.php';

echo creer_tables() ? "Tables créées.\n" : "Les tables existent déjà.\n";
if (config('sel') === 'A_REMPLACER' || strlen((string) config('sel')) < 32) {
    echo "ATTENTION : remplacez 'sel' dans app/config.php par une chaîne aléatoire de 32 caractères ou plus.\n";
}
if (($n = nombre_comptes()) > 0) {
    echo "Des comptes existent déjà ($n). Les autres comptes se créent dans l'application (menu Comptes).\n";
    exit(0);
}
echo "\nCréation du premier compte (rôle : Consul général).\n";
echo 'Nom et prénoms : ';
$nom = trim((string) fgets(STDIN));
echo 'Identifiant de connexion : ';
$ident = strtolower(trim((string) fgets(STDIN)));
if ($nom === '' || !preg_match('/^[a-z0-9._-]{3,60}$/', $ident)) {
    exit("Identifiant ou nom invalide.\n");
}
$mdp = getenv('CGTD_MDP') ?: '';
if ($mdp === '') {
    $a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for ($i = 0; $i < 12; $i++) {
        $mdp .= $a[random_int(0, strlen($a) - 1)];
    }
    $mdp .= random_int(10, 99);
    echo "Mot de passe provisoire : $mdp\n(à changer à la première connexion)\n";
}
creer_premier_compte($nom, $ident, $mdp);
echo "Compte créé.\n";
