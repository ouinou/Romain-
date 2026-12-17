<?php
/*
 * Gabarit commun des pages de l'espace agents et fragments réutilisés.
 */
declare(strict_types=1);

function page(string $titre, string $contenu, bool $avec_menu = true): void
{
    en_tetes_securite();
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
    header('Cache-Control: no-store');
    $u = utilisateur();
    $message = $_SESSION['message'] ?? null;
    unset($_SESSION['message']);
    $r = $_GET['r'] ?? 'accueil';
    $lien = function (string $route, string $texte) use ($r): string {
        $actif = $r === $route ? ' class="actif"' : '';
        return '<a href="index.php?r=' . $route . '"' . $actif . '>' . $texte . '</a>';
    };
    ?><!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($titre) ?> · Demandes en ligne · Consulat général du Tchad à Douala</title>
<link rel="icon" href="assets/favicon.png">
<link rel="stylesheet" href="assets/app.css">
<script src="assets/app.js" defer></script>
</head>
<body>
<?php if (config('demonstration')): ?><div class="bandeau-demo">Démonstration · toutes les données affichées sont fictives</div><?php endif; ?>
<div class="drapeau"></div>
<header class="barre">
  <div class="marque">
    <img src="assets/armoiries-tchad.png" alt="">
    <div><strong>Consulat général du Tchad à Douala</strong><span>Demandes en ligne · espace agents</span></div>
  </div>
  <?php if ($u && $avec_menu): ?>
  <div class="qui">
    <span><?= e($u['nom']) ?> · <?= e(ROLES[$u['role']] ?? $u['role']) ?></span>
    <form method="post" action="index.php?r=deconnexion"><?= champ_csrf() ?><button class="lien-bouton">Se déconnecter</button></form>
  </div>
  <?php endif; ?>
</header>
<?php if ($u && $avec_menu): ?>
<nav class="menu">
  <?php if (peut('voir_demandes')): ?>
    <?= $lien('accueil', 'Tableau de bord') ?>
    <?= $lien('demandes', 'Demandes') ?>
  <?php endif; ?>
  <?php if (peut('voir_journal')) echo $lien('journal', 'Journal'); ?>
  <?php if (peut('gerer_comptes')) echo $lien('comptes', 'Comptes'); ?>
  <?= $lien('mon-compte', 'Mon compte') ?>
</nav>
<?php endif; ?>
<main class="contenu">
  <?php if ($message): ?><div class="info"><?= e($message) ?></div><?php endif; ?>
  <?= $contenu ?>
</main>
<footer class="pied">Consulat général de la République du Tchad à Douala · Douala-Bonapriso, avenue Charles de Gaulle, carrefour Armée de l'air · Tél. : +237 658 57 22 30</footer>
</body>
</html>
<?php
}

function pastille(string $statut): string
{
    return '<span class="statut s-' . e($statut) . '">' . e(STATUTS[$statut] ?? $statut) . '</span>';
}

function options(array $liste, ?string $choisi, string $vide = 'Tous'): string
{
    $h = '<option value="">' . e($vide) . '</option>';
    foreach ($liste as $v => $t) {
        $h .= '<option value="' . e($v) . '"' . ((string) $choisi === (string) $v ? ' selected' : '') . '>' . e($t) . '</option>';
    }
    return $h;
}

// Fiche imprimable : même présentation que celle du site public
function fiche(array $d, array $pieces): string
{
    $en = $d['langue'] === 'en';
    $sections = json_decode($d['sections'], true) ?: [];
    $titre = TYPES[$d['type']][$en ? 'en' : 'fr'];
    $h = '<div class="fiche">';
    $h .= '<div class="fiche-entete"><img src="assets/armoiries-tchad.png" alt="">'
        . '<div><strong>' . ($en ? 'Republic of Chad' : 'République du Tchad') . '</strong><br>'
        . ($en ? 'Unity – Work – Progress' : 'Unité – Travail – Progrès') . '<br>'
        . ($en ? 'Consulate General of Chad in Douala' : 'Consulat général du Tchad à Douala') . '</div>'
        . '<div class="fiche-photo">' . ($d['photo'] ? '<img src="index.php?r=photo&amp;id=' . (int) $d['id'] . '" alt="Photo 4x4">' : '<span>Photo<br>4 × 4</span>') . '</div></div>';
    $h .= '<h2>' . e($titre) . '</h2>';
    $h .= '<p class="fiche-ref">' . ($en ? 'Reference: ' : 'Référence : ') . '<b>' . e($d['reference']) . '</b> · '
        . ($en ? 'Sent online on ' : 'Envoyée en ligne le ') . e(date_fr($d['cree_le'], false)) . '</p>';
    foreach ($sections as $s) {
        if (empty($s['champs'])) {
            continue;
        }
        $h .= '<h3>' . e($s['titre']) . '</h3><table>';
        $cel = function ($c) {
            return $c ? '<th>' . e($c['libelle']) . '</th><td>' . ($c['valeur'] !== '' ? e($c['valeur']) : '<span class="vide">—</span>') . '</td>' : '<th></th><td></td>';
        };
        for ($k = 0; $k < count($s['champs']); $k += 2) {
            $h .= '<tr>' . $cel($s['champs'][$k]) . $cel($s['champs'][$k + 1] ?? null) . '</tr>';
        }
        $h .= '</table>';
    }
    if ($pieces) {
        $h .= '<h3>' . ($en ? 'Attached documents (originals to be shown at the Consulate)' : 'Pièces jointes (originaux à présenter au Consulat)') . '</h3><ul class="fiche-pieces">';
        foreach ($pieces as $p) {
            $h .= '<li><b>' . e($p['libelle']) . '</b> : ' . e($p['nom_original']) . ' (' . e(taille_lisible((int) $p['taille'])) . ')</li>';
        }
        $h .= '</ul>';
    }
    $h .= '<div class="fiche-signatures"><div>' . ($en ? 'Applicant\'s signature' : 'Signature du demandeur') . '</div><div><b>'
        . ($en ? 'For official use – Consulate General' : 'Cadre réservé au Consulat général') . '</b><br>'
        . ($en ? 'Received on: ______________ by: ______________' : 'Reçu le : ______________ par : ______________') . '<br>'
        . ($en ? 'Registration no.: ______________' : 'N° d\'enregistrement : ______________') . '<br><br>'
        . ($en ? 'Signature and stamp' : 'Signature et cachet') . '</div></div>';
    return $h . '</div>';
}
