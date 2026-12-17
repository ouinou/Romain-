<?php
/*
 * Page publique : le demandeur consulte l'état de sa demande
 * avec sa référence et sa date de naissance (celle de l'enfant pour un acte de naissance).
 */
declare(strict_types=1);
require dirname(__DIR__) . '/app/amorce.php';

en_tetes_securite();
header("Content-Security-Policy: default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
$en = ($_GET['lang'] ?? '') === 'en';
$t = fn (string $fr, string $anglais) => $en ? $anglais : $fr;
$ref = preg_replace('/[^A-Z0-9-]/', '', strtoupper((string) ($_GET['ref'] ?? '')));
?><!DOCTYPE html>
<html lang="<?= $en ? 'en' : 'fr' ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= $t('Suivre ma demande', 'Track my application') ?> · <?= $t('Consulat général du Tchad à Douala', 'Consulate General of Chad in Douala') ?></title>
<link rel="icon" href="assets/favicon.png">
<link rel="stylesheet" href="assets/app.css">
<script src="assets/app.js" defer></script>
</head>
<body>
<?php if (config('demonstration')): ?><div class="bandeau-demo"><?= $t('Démonstration · données fictives', 'Demonstration · fictitious data') ?></div><?php endif; ?>
<div class="drapeau"></div>
<header class="barre">
  <div class="marque">
    <img src="assets/armoiries-tchad.png" alt="">
    <div><strong><?= $t('Consulat général du Tchad à Douala', 'Consulate General of Chad in Douala') ?></strong><span><?= $t('République du Tchad · Unité – Travail – Progrès', 'Republic of Chad · Unity – Work – Progress') ?></span></div>
  </div>
  <a href="suivi.php?<?= e(http_build_query(['lang' => $en ? 'fr' : 'en', 'ref' => $ref])) ?>"><?= $en ? 'Français' : 'English' ?></a>
</header>
<main class="contenu">
  <section class="carte suivi">
    <h1><?= $t('Suivre ma demande', 'Track my application') ?></h1>
    <p class="note"><?= $t(
        'Saisissez la référence inscrite sur votre fiche et la date de naissance indiquée dans la demande (pour un acte de naissance : celle de l\'enfant).',
        'Enter the reference shown on your form and the date of birth given in the application (for a birth certificate: the child\'s).'
    ) ?></p>
    <form id="form-suivi">
      <label for="reference"><?= $t('Référence', 'Reference') ?></label>
      <input id="reference" name="reference" required placeholder="CGTD-CC-20261217-ABC123" value="<?= e($ref) ?>" autocomplete="off">
      <label for="naissance"><?= $t('Date de naissance', 'Date of birth') ?></label>
      <input id="naissance" name="naissance" type="date" required>
      <button class="btn"><?= $t('Consulter', 'Check') ?></button>
    </form>
    <div id="resultat" class="resultat" aria-live="polite"></div>
    <p class="note"><?= $t(
        'Toute démarche commencée en ligne doit être validée en personne au Consulat général, avec les pièces originales.',
        'Any procedure started online must be completed in person at the Consulate General, with the original documents.'
    ) ?></p>
  </section>
</main>
<footer class="pied">Douala-Bonapriso, avenue Charles de Gaulle, carrefour Armée de l'air · <?= $t('Tél.', 'Tel.') ?> : +237 658 57 22 30 · directionconsulaire@gmail.com</footer>
</body>
</html>
