<?php
/*
 * Espace agents : un seul point d'entrée, la page est choisie par ?r=…
 */
declare(strict_types=1);
require dirname(__DIR__) . '/app/amorce.php';
require APP_RACINE . '/session.php';
require APP_RACINE . '/vues.php';

demarrer_session();
$r = (string) ($_GET['r'] ?? 'accueil');

if ($r === 'connexion') {
    ecran_connexion();
    exit;
}
if (!utilisateur()) {
    rediriger('connexion');
}
// Premier passage ou mot de passe réinitialisé : changement obligatoire
if ((int) utilisateur()['doit_changer'] === 1 && !in_array($r, ['mon-compte', 'deconnexion'], true)) {
    flash('Choisissez un nouveau mot de passe avant de continuer.');
    rediriger('mon-compte');
}

$routes = [
    'accueil'     => 'ecran_accueil',
    'demandes'    => 'ecran_demandes',
    'dossier'     => 'ecran_dossier',
    'statut'      => 'action_statut',
    'note'        => 'action_note',
    'photo'       => 'action_photo',
    'piece'       => 'action_piece',
    'export'      => 'action_export',
    'journal'     => 'ecran_journal',
    'comptes'     => 'ecran_comptes',
    'mon-compte'  => 'ecran_mon_compte',
    'deconnexion' => 'action_deconnexion',
];
if (!isset($routes[$r])) {
    http_response_code(404);
    page('Page introuvable', '<div class="alerte">Cette page n\'existe pas.</div>');
    exit;
}
if (utilisateur()['role'] === 'administrateur' && $r === 'accueil') {
    rediriger('comptes');
}
$routes[$r]();

// =====================================================================

function ecran_connexion(): void
{
    $erreur = null;
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        verifier_csrf();
        $erreur = connecter(trim((string) ($_POST['identifiant'] ?? '')), (string) ($_POST['mot_de_passe'] ?? ''));
        if ($erreur === null) {
            rediriger('accueil');
        }
    }
    ob_start(); ?>
    <section class="carte connexion">
      <h1>Connexion</h1>
      <p class="note">Espace réservé aux agents du Consulat général. Chaque connexion et chaque consultation de dossier est enregistrée dans le journal.</p>
      <?php if ($erreur): ?><div class="alerte"><?= e($erreur) ?></div><?php endif; ?>
      <form method="post" action="index.php?r=connexion">
        <?= champ_csrf() ?>
        <label for="identifiant">Identifiant</label>
        <input id="identifiant" name="identifiant" required autocomplete="username" autofocus value="<?= e($_POST['identifiant'] ?? '') ?>">
        <label for="mot_de_passe">Mot de passe</label>
        <input id="mot_de_passe" name="mot_de_passe" type="password" required autocomplete="current-password">
        <button class="btn">Se connecter</button>
      </form>
    </section>
    <?php page('Connexion', (string) ob_get_clean(), false);
}

function action_deconnexion(): void
{
    verifier_csrf();
    journaliser('deconnexion');
    $_SESSION = [];
    session_regenerate_id(true);
    flash('Vous êtes déconnecté.');
    rediriger('connexion');
}

// ---------------------------------------------------------------- Tableau de bord

function ecran_accueil(): void
{
    exiger('voir_demandes');
    $par_statut = array_fill_keys(array_keys(STATUTS), 0);
    foreach (requete('SELECT statut, COUNT(*) n FROM demandes GROUP BY statut') as $l) {
        $par_statut[$l['statut']] = (int) $l['n'];
    }
    $par_type = array_fill_keys(array_keys(TYPES), 0);
    foreach (requete('SELECT type, COUNT(*) n FROM demandes GROUP BY type') as $l) {
        $par_type[$l['type']] = (int) $l['n'];
    }
    // Douze derniers mois
    $mois = [];
    for ($i = 11; $i >= 0; $i--) {
        $mois[date('Y-m', strtotime("first day of -$i month"))] = array_fill_keys(array_keys(TYPES), 0);
    }
    $debut = array_key_first($mois) . '-01 00:00:00';
    foreach (requete('SELECT SUBSTR(cree_le, 1, 7) m, type, COUNT(*) n FROM demandes WHERE cree_le >= ? GROUP BY m, type', [$debut]) as $l) {
        if (isset($mois[$l['m']][$l['type']])) {
            $mois[$l['m']][$l['type']] = (int) $l['n'];
        }
    }
    $max = max(1, ...array_values(array_map('array_sum', $mois)));
    $recentes = requete('SELECT * FROM demandes ORDER BY cree_le DESC LIMIT 8')->fetchAll();
    $noms_mois = ['01' => 'janv.', '02' => 'févr.', '03' => 'mars', '04' => 'avr.', '05' => 'mai', '06' => 'juin',
        '07' => 'juil.', '08' => 'août', '09' => 'sept.', '10' => 'oct.', '11' => 'nov.', '12' => 'déc.'];

    ob_start(); ?>
    <h1>Tableau de bord</h1>
    <div class="tuiles">
      <?php foreach (STATUTS as $s => $lib): ?>
        <a class="tuile t-<?= $s ?>" href="index.php?r=demandes&amp;statut=<?= $s ?>"><b><?= $par_statut[$s] ?></b><span><?= e($lib) ?></span></a>
      <?php endforeach; ?>
    </div>
    <div class="deux-colonnes">
      <section class="carte">
        <h2>Demandes par mois et par démarche</h2>
        <div class="legende">
          <?php foreach (TYPES as $t => $lib): ?><span><i class="c-<?= $t ?>"></i><?= e($lib['fr']) ?></span><?php endforeach; ?>
        </div>
        <div class="histogramme" role="img" aria-label="Nombre de demandes reçues chaque mois, sur douze mois">
          <?php foreach ($mois as $m => $n): $tot = array_sum($n); ?>
            <div class="barre-mois" title="<?= e($noms_mois[substr($m, 5)] . ' ' . substr($m, 0, 4)) ?> : <?= $tot ?> demande(s)">
              <span class="total"><?= $tot ?: '' ?></span>
              <div class="pile" style="--h:<?= round($tot / $max * 100) ?>%">
                <?php foreach ($n as $t => $v): if ($v): ?><i class="c-<?= $t ?>" style="flex:<?= $v ?>"></i><?php endif; endforeach; ?>
              </div>
              <small><?= e($noms_mois[substr($m, 5)]) ?></small>
            </div>
          <?php endforeach; ?>
        </div>
      </section>
      <section class="carte">
        <h2>Total par démarche</h2>
        <table class="simple">
          <?php foreach (TYPES as $t => $lib): ?>
            <tr><th><i class="puce c-<?= $t ?>"></i><?= e($lib['fr']) ?></th><td><a href="index.php?r=demandes&amp;type=<?= $t ?>"><?= $par_type[$t] ?></a></td></tr>
          <?php endforeach; ?>
          <tr class="somme"><th>Total</th><td><?= array_sum($par_type) ?></td></tr>
        </table>
      </section>
    </div>
    <section class="carte">
      <h2>Dernières demandes reçues</h2>
      <?= tableau_demandes($recentes) ?>
      <p><a href="index.php?r=demandes">Voir toutes les demandes →</a></p>
    </section>
    <?php page('Tableau de bord', (string) ob_get_clean());
}

function tableau_demandes(array $lignes): string
{
    if (!$lignes) {
        return '<p class="note">Aucune demande.</p>';
    }
    $h = '<div class="defile"><table class="liste"><thead><tr><th>Référence</th><th>Démarche</th><th>Nom et prénoms</th><th>Né(e) le</th><th>Téléphone</th><th>Reçue le</th><th>Statut</th></tr></thead><tbody>';
    foreach ($lignes as $d) {
        $h .= '<tr><td><a href="index.php?r=dossier&amp;id=' . (int) $d['id'] . '">' . e($d['reference']) . '</a></td>'
            . '<td>' . e(TYPES[$d['type']]['fr']) . '</td>'
            . '<td>' . e(mb_strtoupper($d['nom']) . ' ' . $d['prenoms']) . '</td>'
            . '<td>' . e(date_fr($d['date_naissance'], false)) . '</td>'
            . '<td>' . e($d['telephone']) . '</td>'
            . '<td>' . e(date_fr($d['cree_le'])) . '</td>'
            . '<td>' . pastille($d['statut']) . '</td></tr>';
    }
    return $h . '</tbody></table></div>';
}

// ---------------------------------------------------------------- Liste et filtres

function filtres(): array
{
    $f = [
        'type'   => isset(TYPES[$_GET['type'] ?? '']) ? $_GET['type'] : '',
        'statut' => isset(STATUTS[$_GET['statut'] ?? '']) ? $_GET['statut'] : '',
        'q'      => mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 80),
        'du'     => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($_GET['du'] ?? '')) ? $_GET['du'] : '',
        'au'     => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($_GET['au'] ?? '')) ? $_GET['au'] : '',
    ];
    $where = [];
    $p = [];
    if ($f['type']) { $where[] = 'type = ?'; $p[] = $f['type']; }
    if ($f['statut']) { $where[] = 'statut = ?'; $p[] = $f['statut']; }
    if ($f['du']) { $where[] = 'cree_le >= ?'; $p[] = $f['du'] . ' 00:00:00'; }
    if ($f['au']) { $where[] = 'cree_le <= ?'; $p[] = $f['au'] . ' 23:59:59'; }
    // Chaque mot doit se retrouver dans le nom, les prénoms, la référence ou le téléphone
    foreach (array_slice(preg_split('/\s+/u', $f['q'], -1, PREG_SPLIT_NO_EMPTY), 0, 5) as $mot) {
        $like = '%' . str_replace(['%', '_'], ['', ''], mb_strtolower($mot)) . '%';
        $where[] = '(LOWER(nom) LIKE ? OR LOWER(prenoms) LIKE ? OR LOWER(reference) LIKE ? OR telephone LIKE ?)';
        array_push($p, $like, $like, $like, $like);
    }
    return [$f, $where ? 'WHERE ' . implode(' AND ', $where) : '', $p];
}

function ecran_demandes(): void
{
    exiger('voir_demandes');
    [$f, $where, $p] = filtres();
    $total = (int) requete("SELECT COUNT(*) FROM demandes $where", $p)->fetchColumn();
    $par_page = 25;
    $pages = max(1, (int) ceil($total / $par_page));
    $n = min($pages, max(1, (int) ($_GET['page'] ?? 1)));
    $lignes = requete("SELECT * FROM demandes $where ORDER BY cree_le DESC LIMIT $par_page OFFSET " . (($n - 1) * $par_page), $p)->fetchAll();
    $types = array_map(fn ($t) => $t['fr'], TYPES);
    $qs = http_build_query(array_filter($f));

    ob_start(); ?>
    <h1>Demandes</h1>
    <form class="filtres carte" method="get" action="index.php">
      <input type="hidden" name="r" value="demandes">
      <label>Recherche<input name="q" value="<?= e($f['q']) ?>" placeholder="Nom, prénom, référence, téléphone"></label>
      <label>Démarche<select name="type"><?= options($types, $f['type'], 'Toutes') ?></select></label>
      <label>Statut<select name="statut"><?= options(STATUTS, $f['statut']) ?></select></label>
      <label>Reçue du<input type="date" name="du" value="<?= e($f['du']) ?>"></label>
      <label>au<input type="date" name="au" value="<?= e($f['au']) ?>"></label>
      <div class="boutons"><button class="btn">Filtrer</button> <a href="index.php?r=demandes">Effacer</a></div>
    </form>
    <div class="entete-liste">
      <p><b><?= $total ?></b> demande(s)</p>
      <?php if (peut('exporter')): ?>
        <a class="btn btn-clair" href="index.php?r=export&amp;<?= e($qs) ?>">Exporter cette liste (Excel / CSV)</a>
      <?php endif; ?>
    </div>
    <?= tableau_demandes($lignes) ?>
    <?php if ($pages > 1): ?>
      <nav class="pagination">
        <?php for ($i = 1; $i <= $pages; $i++): ?>
          <?= $i === $n ? '<b>' . $i . '</b>' : '<a href="index.php?r=demandes&amp;' . e($qs) . '&amp;page=' . $i . '">' . $i . '</a>' ?>
        <?php endfor; ?>
      </nav>
    <?php endif; ?>
    <?php page('Demandes', (string) ob_get_clean());
}

// ---------------------------------------------------------------- Dossier

function charger_demande(): array
{
    $d = requete('SELECT * FROM demandes WHERE id = ?', [(int) ($_GET['id'] ?? $_POST['id'] ?? 0)])->fetch();
    if (!$d) {
        http_response_code(404);
        page('Dossier introuvable', '<div class="alerte">Ce dossier n\'existe pas.</div>');
        exit;
    }
    return $d;
}

function ecran_dossier(): void
{
    exiger('voir_demandes');
    $d = charger_demande();
    $pieces = requete('SELECT * FROM pieces WHERE demande_id = ? ORDER BY id', [$d['id']])->fetchAll();
    $histo = requete('SELECT h.*, u.nom AS agent FROM historique h LEFT JOIN utilisateurs u ON u.id = h.utilisateur_id WHERE h.demande_id = ? ORDER BY h.id', [$d['id']])->fetchAll();
    $notes = requete('SELECT n.*, u.nom AS agent FROM notes n JOIN utilisateurs u ON u.id = n.utilisateur_id WHERE n.demande_id = ? ORDER BY n.id DESC', [$d['id']])->fetchAll();
    journaliser('consultation_dossier', $d['reference']);
    $suivants = array_filter(TRANSITIONS[$d['statut']], fn ($s) => $s !== 'rejetee' || peut('rejeter'));

    ob_start(); ?>
    <p class="fil pas-imprime"><a href="index.php?r=demandes">← Demandes</a></p>
    <div class="dossier">
      <div class="colonne-fiche">
        <div class="actions pas-imprime">
          <button type="button" class="btn" data-imprimer>Imprimer la fiche</button>
          <?php if ($d['photo']): ?><a class="btn btn-clair" href="index.php?r=photo&amp;id=<?= (int) $d['id'] ?>&amp;telecharger=1">Télécharger la photo 4x4</a><?php endif; ?>
        </div>
        <?= fiche($d, $pieces) ?>
      </div>
      <aside class="colonne-suivi pas-imprime">
        <section class="carte">
          <h2>Statut</h2>
          <p><?= pastille($d['statut']) ?></p>
          <?php if ($d['statut'] === 'rejetee' && $d['motif_rejet']): ?><p><b>Motif :</b> <?= e($d['motif_rejet']) ?></p><?php endif; ?>
          <?php if (peut('changer_statut') && $suivants): ?>
            <form method="post" action="index.php?r=statut" class="form-statut">
              <?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int) $d['id'] ?>">
              <label for="nouveau">Passer à</label>
              <select id="nouveau" name="nouveau" required data-motif>
                <option value="">Choisir…</option>
                <?php foreach ($suivants as $s): ?><option value="<?= $s ?>"><?= e(STATUTS[$s]) ?></option><?php endforeach; ?>
              </select>
              <label for="commentaire">Commentaire <small>(facultatif)</small></label>
              <textarea id="commentaire" name="commentaire" rows="2" maxlength="1000"></textarea>
              <div class="zone-motif" hidden>
                <label for="motif">Motif du rejet <small>(communiqué au demandeur sur la page de suivi)</small></label>
                <textarea id="motif" name="motif" rows="2" maxlength="500"></textarea>
              </div>
              <button class="btn">Enregistrer</button>
            </form>
          <?php elseif (!$suivants): ?>
            <p class="note">Dossier clos.</p>
          <?php endif; ?>
        </section>
        <section class="carte">
          <h2>Demandeur</h2>
          <p><?= e(mb_strtoupper($d['nom']) . ' ' . $d['prenoms']) ?><br>
          Né(e) le <?= e(date_fr($d['date_naissance'], false)) ?><br>
          <?php if ($d['telephone']): ?>Tél. : <a href="tel:<?= e(preg_replace('/[^\d+]/', '', $d['telephone'])) ?>"><?= e($d['telephone']) ?></a><br><?php endif; ?>
          <?php if ($d['email']): ?><a href="mailto:<?= e($d['email']) ?>"><?= e($d['email']) ?></a><br><?php endif; ?>
          Fiche remplie en <?= $d['langue'] === 'en' ? 'anglais' : 'français' ?></p>
        </section>
        <section class="carte">
          <h2>Pièces jointes (<?= count($pieces) ?>)</h2>
          <?php if (!$pieces): ?><p class="note">Aucune pièce jointe.</p><?php endif; ?>
          <ul class="pieces">
            <?php foreach ($pieces as $p): ?>
              <li><a href="index.php?r=piece&amp;id=<?= (int) $p['id'] ?>"><?= e($p['nom_original']) ?></a><small><?= e($p['libelle']) ?> · <?= e(taille_lisible((int) $p['taille'])) ?></small></li>
            <?php endforeach; ?>
          </ul>
        </section>
        <section class="carte">
          <h2>Notes internes</h2>
          <p class="note">Visibles des seuls agents.</p>
          <form method="post" action="index.php?r=note">
            <?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int) $d['id'] ?>">
            <textarea name="texte" rows="2" required maxlength="2000" aria-label="Nouvelle note"></textarea>
            <button class="btn btn-clair">Ajouter la note</button>
          </form>
          <?php foreach ($notes as $n): ?>
            <div class="note-interne"><p><?= nl2br(e($n['texte'])) ?></p><small><?= e($n['agent']) ?>, <?= e(date_fr($n['cree_le'])) ?></small></div>
          <?php endforeach; ?>
        </section>
        <section class="carte">
          <h2>Historique</h2>
          <ol class="historique">
            <?php foreach ($histo as $h): ?>
              <li><?= pastille($h['nouveau']) ?> <small><?= e(date_fr($h['cree_le'])) ?> · <?= e($h['agent'] ?? 'Demandeur (en ligne)') ?></small>
                <?php if ($h['commentaire']): ?><p><?= e($h['commentaire']) ?></p><?php endif; ?></li>
            <?php endforeach; ?>
          </ol>
        </section>
      </aside>
    </div>
    <?php page($d['reference'], (string) ob_get_clean());
}

function action_statut(): void
{
    verifier_csrf();
    exiger('changer_statut');
    $d = charger_demande();
    $nouveau = (string) ($_POST['nouveau'] ?? '');
    if (!in_array($nouveau, TRANSITIONS[$d['statut']], true)) {
        flash('Ce changement de statut n\'est pas possible.');
        rediriger('dossier', ['id' => $d['id']]);
    }
    $motif = null;
    if ($nouveau === 'rejetee') {
        exiger('rejeter');
        $motif = mb_substr(trim((string) ($_POST['motif'] ?? '')), 0, 500);
        if ($motif === '') {
            flash('Indiquez le motif du rejet.');
            rediriger('dossier', ['id' => $d['id']]);
        }
    }
    $commentaire = mb_substr(trim((string) ($_POST['commentaire'] ?? '')), 0, 1000);
    $t = maintenant();
    db()->beginTransaction();
    // La condition sur l'ancien statut évite qu'un second agent écrase un changement simultané
    $n = requete('UPDATE demandes SET statut = ?, motif_rejet = COALESCE(?, motif_rejet), maj_le = ? WHERE id = ? AND statut = ?',
        [$nouveau, $motif, $t, $d['id'], $d['statut']])->rowCount();
    if ($n === 1) {
        requete('INSERT INTO historique (demande_id, utilisateur_id, ancien, nouveau, commentaire, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
            [$d['id'], utilisateur()['id'], $d['statut'], $nouveau, trim($commentaire . ($motif ? "\nMotif : " . $motif : '')) ?: null, $t]);
        journaliser('changement_statut', $d['reference'], $d['statut'] . ' → ' . $nouveau);
    }
    db()->commit();
    flash($n === 1 ? 'Statut enregistré : ' . STATUTS[$nouveau] . '.' : 'Le dossier a été modifié entre-temps par un autre agent. Vérifiez son statut.');
    rediriger('dossier', ['id' => $d['id']]);
}

function action_note(): void
{
    verifier_csrf();
    exiger('voir_demandes');
    $d = charger_demande();
    $texte = mb_substr(trim((string) ($_POST['texte'] ?? '')), 0, 2000);
    if ($texte !== '') {
        requete('INSERT INTO notes (demande_id, utilisateur_id, texte, cree_le) VALUES (?, ?, ?, ?)', [$d['id'], utilisateur()['id'], $texte, maintenant()]);
        journaliser('note', $d['reference']);
        flash('Note ajoutée.');
    }
    rediriger('dossier', ['id' => $d['id']]);
}

function envoyer_fichier(string $chemin, string $mime, string $nom, bool $attache): void
{
    if (!is_file($chemin)) {
        http_response_code(404);
        exit('Fichier introuvable.');
    }
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($chemin));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; plugin-types application/pdf");
    $sur = preg_replace('/[^A-Za-z0-9._-]+/', '_', $nom);
    header('Content-Disposition: ' . ($attache ? 'attachment' : 'inline') . '; filename="' . $sur . '"; filename*=UTF-8\'\'' . rawurlencode($nom));
    readfile($chemin);
    exit;
}

function action_photo(): void
{
    exiger('voir_demandes');
    $d = charger_demande();
    if (!$d['photo']) {
        http_response_code(404);
        exit;
    }
    $telecharger = !empty($_GET['telecharger']);
    if ($telecharger) {
        journaliser('telechargement_photo', $d['reference']);
    }
    envoyer_fichier(chemin_stockage('dossiers/' . $d['photo']), 'image/jpeg', $d['reference'] . '_' . $d['nom'] . '_photo-4x4.jpg', $telecharger);
}

function action_piece(): void
{
    exiger('voir_demandes');
    $p = requete('SELECT p.*, d.reference FROM pieces p JOIN demandes d ON d.id = p.demande_id WHERE p.id = ?', [(int) ($_GET['id'] ?? 0)])->fetch();
    if (!$p) {
        http_response_code(404);
        exit('Pièce introuvable.');
    }
    journaliser('telechargement_piece', $p['reference'], $p['nom_original']);
    envoyer_fichier(chemin_stockage('dossiers/' . $p['fichier']), $p['type_mime'], $p['reference'] . '_' . $p['nom_original'], true);
}

// Export pour Excel : point-virgule et BOM UTF-8, comme le registre du site
function action_export(): void
{
    exiger('exporter');
    [$f, $where, $p] = filtres();
    $lignes = requete("SELECT * FROM demandes $where ORDER BY cree_le", $p);
    journaliser('export_csv', null, http_build_query(array_filter($f)) ?: 'toutes les demandes');
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="demandes-consulat-' . date('Y-m-d') . '.csv"');
    header('Cache-Control: no-store');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF");
    $cellule = function ($v) {
        $v = (string) $v;
        // Empêche Excel d'interpréter une cellule comme une formule
        return preg_match('/^[=+\-@\t\r]/', $v) ? "'" . $v : $v;
    };
    fputcsv($out, ['Référence', 'Démarche', 'Statut', 'Nom', 'Prénoms', 'Date de naissance', 'Téléphone', 'Courriel', 'Reçue le', 'Mis à jour le', 'Motif du rejet'], ';');
    foreach ($lignes as $d) {
        fputcsv($out, array_map($cellule, [$d['reference'], TYPES[$d['type']]['fr'], STATUTS[$d['statut']], $d['nom'], $d['prenoms'],
            date_fr($d['date_naissance'], false), $d['telephone'], $d['email'], date_fr($d['cree_le']), date_fr($d['maj_le']), $d['motif_rejet']]), ';');
    }
    fclose($out);
    exit;
}

// ---------------------------------------------------------------- Journal

function ecran_journal(): void
{
    exiger('voir_journal');
    $libelles = [
        'connexion' => 'Connexion', 'deconnexion' => 'Déconnexion', 'deconnexion_auto' => 'Déconnexion automatique',
        'echec_connexion' => 'Échec de connexion', 'depot_en_ligne' => 'Demande reçue en ligne',
        'consultation_dossier' => 'Consultation d\'un dossier', 'changement_statut' => 'Changement de statut', 'note' => 'Note interne',
        'telechargement_photo' => 'Téléchargement de photo', 'telechargement_piece' => 'Téléchargement de pièce',
        'export_csv' => 'Export CSV', 'compte_cree' => 'Compte créé', 'compte_modifie' => 'Compte modifié',
        'mot_de_passe_change' => 'Mot de passe changé', 'installation' => 'Installation',
    ];
    $action = isset($libelles[$_GET['action'] ?? '']) ? $_GET['action'] : '';
    $where = $action ? 'WHERE j.action = ?' : '';
    $p = $action ? [$action] : [];
    $total = (int) requete("SELECT COUNT(*) FROM journal j $where", $p)->fetchColumn();
    $pages = max(1, (int) ceil($total / 50));
    $n = min($pages, max(1, (int) ($_GET['page'] ?? 1)));
    $lignes = requete("SELECT j.*, u.nom FROM journal j LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id $where ORDER BY j.id DESC LIMIT 50 OFFSET " . (($n - 1) * 50), $p)->fetchAll();

    ob_start(); ?>
    <h1>Journal des opérations</h1>
    <p class="note">Toutes les connexions, consultations, changements de statut, téléchargements et exports sont enregistrés ici. Le journal ne peut pas être modifié depuis l'application.</p>
    <form class="filtres carte" method="get" action="index.php">
      <input type="hidden" name="r" value="journal">
      <label>Opération<select name="action"><?= options($libelles, $action, 'Toutes') ?></select></label>
      <div class="boutons"><button class="btn">Filtrer</button></div>
    </form>
    <div class="defile"><table class="liste">
      <thead><tr><th>Date</th><th>Utilisateur</th><th>Opération</th><th>Dossier / cible</th><th>Détail</th><th>Adresse IP</th></tr></thead>
      <tbody>
      <?php foreach ($lignes as $l): ?>
        <tr><td><?= e(date_fr($l['cree_le'])) ?></td><td><?= e($l['nom'] ?? '—') ?></td><td><?= e($libelles[$l['action']] ?? $l['action']) ?></td>
          <td><?= e($l['cible']) ?></td><td><?= e($l['detail']) ?></td><td><?= $l['action'] === 'depot_en_ligne' ? '<small>non conservée</small>' : e($l['ip']) ?></td></tr>
      <?php endforeach; ?>
      </tbody>
    </table></div>
    <?php if ($pages > 1): ?>
      <nav class="pagination">
        <?php if ($n > 1): ?><a href="index.php?r=journal&amp;action=<?= e($action) ?>&amp;page=<?= $n - 1 ?>">← Plus récent</a><?php endif; ?>
        <span>Page <?= $n ?> / <?= $pages ?></span>
        <?php if ($n < $pages): ?><a href="index.php?r=journal&amp;action=<?= e($action) ?>&amp;page=<?= $n + 1 ?>">Plus ancien →</a><?php endif; ?>
      </nav>
    <?php endif; ?>
    <?php page('Journal', (string) ob_get_clean());
}

// ---------------------------------------------------------------- Comptes

function ecran_comptes(): void
{
    exiger('gerer_comptes');
    $moi = utilisateur();
    $erreur = null;
    $mdp_temporaire = null;
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        verifier_csrf();
        $op = $_POST['op'] ?? '';
        if ($op === 'creer') {
            $ident = strtolower(trim((string) ($_POST['identifiant'] ?? '')));
            $nom = mb_substr(trim((string) ($_POST['nom'] ?? '')), 0, 120);
            $role = (string) ($_POST['role'] ?? '');
            if (!preg_match('/^[a-z0-9._-]{3,60}$/', $ident)) {
                $erreur = 'Identifiant : 3 à 60 caractères, lettres minuscules, chiffres, point, tiret.';
            } elseif ($nom === '' || !isset(ROLES[$role])) {
                $erreur = 'Indiquez le nom et le rôle.';
            } elseif (requete('SELECT 1 FROM utilisateurs WHERE identifiant = ?', [$ident])->fetchColumn()) {
                $erreur = 'Cet identifiant existe déjà.';
            } else {
                $mdp_temporaire = mot_de_passe_temporaire();
                requete('INSERT INTO utilisateurs (identifiant, nom, role, mot_de_passe, actif, doit_changer, cree_le) VALUES (?, ?, ?, ?, 1, 1, ?)',
                    [$ident, $nom, $role, password_hash($mdp_temporaire, PASSWORD_DEFAULT), maintenant()]);
                journaliser('compte_cree', $ident, ROLES[$role]);
                $mdp_temporaire = [$ident, $mdp_temporaire];
            }
        } elseif (in_array($op, ['activer', 'desactiver', 'reinitialiser'], true)) {
            $c = requete('SELECT * FROM utilisateurs WHERE id = ?', [(int) ($_POST['id'] ?? 0)])->fetch();
            if (!$c || (int) $c['id'] === (int) $moi['id']) {
                $erreur = 'Opération impossible sur ce compte.';
            } elseif ($op === 'reinitialiser') {
                $m = mot_de_passe_temporaire();
                requete('UPDATE utilisateurs SET mot_de_passe = ?, doit_changer = 1, echecs = 0, bloque_jusqua = NULL WHERE id = ?', [password_hash($m, PASSWORD_DEFAULT), $c['id']]);
                journaliser('compte_modifie', $c['identifiant'], 'Mot de passe réinitialisé');
                $mdp_temporaire = [$c['identifiant'], $m];
            } else {
                requete('UPDATE utilisateurs SET actif = ? WHERE id = ?', [$op === 'activer' ? 1 : 0, $c['id']]);
                journaliser('compte_modifie', $c['identifiant'], $op === 'activer' ? 'Activé' : 'Désactivé');
                flash('Compte ' . ($op === 'activer' ? 'activé' : 'désactivé') . '.');
                rediriger('comptes');
            }
        }
    }
    $comptes = requete('SELECT * FROM utilisateurs ORDER BY actif DESC, nom')->fetchAll();

    ob_start(); ?>
    <h1>Comptes des agents</h1>
    <?php if ($erreur): ?><div class="alerte"><?= e($erreur) ?></div><?php endif; ?>
    <?php if ($mdp_temporaire): ?>
      <div class="info"><b>Mot de passe provisoire pour « <?= e($mdp_temporaire[0]) ?> » : <code><?= e($mdp_temporaire[1]) ?></code></b><br>
      Communiquez-le à l'agent en main propre. Il ne sera plus affiché. L'agent devra le changer à sa première connexion.</div>
    <?php endif; ?>
    <div class="defile"><table class="liste">
      <thead><tr><th>Nom</th><th>Identifiant</th><th>Rôle</th><th>Dernière connexion</th><th>État</th><th></th></tr></thead>
      <tbody>
      <?php foreach ($comptes as $c): ?>
        <tr<?= (int) $c['actif'] ? '' : ' class="inactif"' ?>>
          <td><?= e($c['nom']) ?></td><td><?= e($c['identifiant']) ?></td><td><?= e(ROLES[$c['role']] ?? $c['role']) ?></td>
          <td><?= e(date_fr($c['derniere_connexion']) ?: 'jamais') ?></td><td><?= (int) $c['actif'] ? 'Actif' : 'Désactivé' ?></td>
          <td class="actions-ligne">
            <?php if ((int) $c['id'] !== (int) $moi['id']): ?>
              <form method="post" action="index.php?r=comptes"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int) $c['id'] ?>">
                <button class="lien-bouton" name="op" value="reinitialiser">Réinitialiser le mot de passe</button>
                <button class="lien-bouton" name="op" value="<?= (int) $c['actif'] ? 'desactiver' : 'activer' ?>"><?= (int) $c['actif'] ? 'Désactiver' : 'Activer' ?></button>
              </form>
            <?php else: ?><small>vous</small><?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table></div>
    <section class="carte etroite">
      <h2>Créer un compte</h2>
      <form method="post" action="index.php?r=comptes">
        <?= champ_csrf() ?><input type="hidden" name="op" value="creer">
        <label for="nom">Nom et prénoms</label><input id="nom" name="nom" required maxlength="120">
        <label for="identifiant">Identifiant de connexion</label><input id="identifiant" name="identifiant" required pattern="[a-z0-9._\-]{3,60}" placeholder="ex. : a.mahamat">
        <label for="role">Rôle</label><select id="role" name="role" required><?= options(ROLES, null, 'Choisir…') ?></select>
        <button class="btn">Créer le compte</button>
      </form>
      <h3>Ce que chaque rôle peut faire</h3>
      <ul class="note">
        <li><b>Agent consulaire</b> : consulter les demandes, changer leur statut (sauf rejet), ajouter des notes, télécharger photos et pièces.</li>
        <li><b>Chef de service</b> : comme l'agent, plus rejeter une demande, exporter les listes, consulter le journal.</li>
        <li><b>Consul général</b> : comme le chef de service, plus gérer les comptes.</li>
        <li><b>Administrateur technique</b> : gérer les comptes et consulter le journal, sans accès aux dossiers.</li>
      </ul>
    </section>
    <?php page('Comptes', (string) ob_get_clean());
}

function mot_de_passe_temporaire(): string
{
    $a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $m = '';
    for ($i = 0; $i < 12; $i++) {
        $m .= $a[random_int(0, strlen($a) - 1)];
    }
    return $m . random_int(10, 99);
}

function ecran_mon_compte(): void
{
    $u = utilisateur();
    $erreur = null;
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        verifier_csrf();
        $actuel = (string) ($_POST['actuel'] ?? '');
        $nouveau = (string) ($_POST['nouveau'] ?? '');
        if (!password_verify($actuel, $u['mot_de_passe'])) {
            $erreur = 'Le mot de passe actuel est incorrect.';
        } elseif ($nouveau !== (string) ($_POST['confirmation'] ?? '')) {
            $erreur = 'Les deux saisies du nouveau mot de passe sont différentes.';
        } elseif ($nouveau === $actuel) {
            $erreur = 'Le nouveau mot de passe doit être différent de l\'actuel.';
        } elseif ($m = mot_de_passe_valable($nouveau)) {
            $erreur = $m;
        } else {
            requete('UPDATE utilisateurs SET mot_de_passe = ?, doit_changer = 0 WHERE id = ?', [password_hash($nouveau, PASSWORD_DEFAULT), $u['id']]);
            journaliser('mot_de_passe_change');
            session_regenerate_id(true);
            flash('Mot de passe changé.');
            rediriger($u['role'] === 'administrateur' ? 'comptes' : 'accueil');
        }
    }
    ob_start(); ?>
    <h1>Mon compte</h1>
    <section class="carte etroite">
      <p><?= e($u['nom']) ?> · <?= e(ROLES[$u['role']]) ?><br><small>Identifiant : <?= e($u['identifiant']) ?></small></p>
      <h2>Changer le mot de passe</h2>
      <?php if ($erreur): ?><div class="alerte"><?= e($erreur) ?></div><?php endif; ?>
      <form method="post" action="index.php?r=mon-compte">
        <?= champ_csrf() ?>
        <label for="actuel">Mot de passe actuel</label><input id="actuel" name="actuel" type="password" required autocomplete="current-password">
        <label for="nouveau">Nouveau mot de passe <small>(10 caractères minimum, lettres et chiffres)</small></label>
        <input id="nouveau" name="nouveau" type="password" required minlength="10" autocomplete="new-password">
        <label for="confirmation">Confirmer le nouveau mot de passe</label>
        <input id="confirmation" name="confirmation" type="password" required minlength="10" autocomplete="new-password">
        <button class="btn">Enregistrer</button>
      </form>
    </section>
    <?php page('Mon compte', (string) ob_get_clean());
}
