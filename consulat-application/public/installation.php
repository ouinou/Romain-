<?php
/*
 * Installation depuis le navigateur, pour les hébergements sans accès SSH.
 * Fonctionne une seule fois : refuse dès qu'un compte existe.
 * Exige le « jeton_installation » défini dans app/config.php.
 * SUPPRIMER CE FICHIER DU SERVEUR APRÈS L'INSTALLATION.
 */
declare(strict_types=1);
require dirname(__DIR__) . '/app/amorce.php';
require APP_RACINE . '/installation.php';
en_tetes_securite();
header('Cache-Control: no-store');

$jeton = (string) config('jeton_installation');
$message = '';
$fini = false;
if (strlen($jeton) < 20) {
    $message = 'Installation fermée : définir « jeton_installation » (20 caractères ou plus) dans app/config.php.';
    $fini = true;
} else {
    creer_tables();
    if (nombre_comptes() > 0) {
        $message = 'L\'application est déjà installée. Supprimez ce fichier (public/installation.php) du serveur.';
        $fini = true;
    } elseif (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $nom = trim((string) ($_POST['nom'] ?? ''));
        $ident = strtolower(trim((string) ($_POST['identifiant'] ?? '')));
        $mdp = (string) ($_POST['mot_de_passe'] ?? '');
        if (!hash_equals($jeton, (string) ($_POST['jeton'] ?? ''))) {
            $message = 'Jeton d\'installation incorrect.';
        } elseif ($nom === '' || !preg_match('/^[a-z0-9._-]{3,60}$/', $ident)) {
            $message = 'Nom ou identifiant invalide.';
        } elseif (mb_strlen($mdp) < 10 || !preg_match('/[A-Za-z]/', $mdp) || !preg_match('/\d/', $mdp)) {
            $message = 'Mot de passe : 10 caractères minimum, avec des lettres et des chiffres.';
        } else {
            creer_premier_compte($nom, $ident, $mdp);
            $message = 'Installation terminée. Supprimez maintenant ce fichier (public/installation.php), puis connectez-vous.';
            $fini = true;
        }
    }
}
?><!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Installation</title><link rel="stylesheet" href="assets/app.css"></head>
<body><div class="drapeau"></div><main class="contenu"><section class="carte connexion">
<h1>Installation</h1>
<?php if ($message): ?><div class="<?= $fini ? 'info' : 'alerte' ?>"><?= e($message) ?></div><?php endif; ?>
<?php if (!$fini): ?>
<p class="note">Création du premier compte (Consul général). Les autres comptes se créent ensuite dans l'application.</p>
<form method="post">
  <label for="jeton">Jeton d'installation (app/config.php)</label><input id="jeton" name="jeton" type="password" required>
  <label for="nom">Nom et prénoms</label><input id="nom" name="nom" required>
  <label for="identifiant">Identifiant de connexion</label><input id="identifiant" name="identifiant" required>
  <label for="mot_de_passe">Mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required minlength="10">
  <button class="btn">Installer</button>
</form>
<?php else: ?><p><a href="index.php">Aller à la connexion</a></p><?php endif; ?>
</section></main></body></html>
