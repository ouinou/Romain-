<?php
/*
 * Point d'entrée public, appelé par les formulaires du site du Consulat.
 *   POST api.php?action=deposer  : enregistre une demande, renvoie sa référence
 *   POST api.php?action=suivre   : renvoie le statut d'une demande (référence + date de naissance)
 * Réponses en JSON.
 */
declare(strict_types=1);
require dirname(__DIR__) . '/app/amorce.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

// ---- Origine : seul le site du Consulat peut envoyer des demandes
$origine = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origine !== '') {
    if (!in_array($origine, (array) config('origines_autorisees'), true) && !meme_origine($origine)) {
        repondre(403, ['ok' => false, 'erreur' => 'Origine non autorisée.']);
    }
    header('Access-Control-Allow-Origin: ' . $origine);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    repondre(405, ['ok' => false, 'erreur' => 'Méthode non autorisée.']);
}

$taille = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($taille > (int) config('taille_max_depot')) {
    repondre(413, ['ok' => false, 'erreur' => 'Dossier trop volumineux.', 'error' => 'File too large.']);
}
$entree = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($entree)) {
    repondre(400, ['ok' => false, 'erreur' => 'Données illisibles.']);
}

try {
    switch ($_GET['action'] ?? '') {
        case 'deposer':
            deposer($entree);
            break;
        case 'suivre':
            suivre($entree);
            break;
        default:
            repondre(404, ['ok' => false, 'erreur' => 'Action inconnue.']);
    }
} catch (Throwable $ex) {
    error_log('api: ' . $ex->getMessage());
    repondre(500, ['ok' => false, 'erreur' => 'Erreur du serveur. Réessayez plus tard.', 'error' => 'Server error. Please try again later.']);
}

// =====================================================================

function repondre(int $code, array $corps): void
{
    http_response_code($code);
    echo json_encode($corps, JSON_UNESCAPED_UNICODE);
    exit;
}

function meme_origine(string $origine): bool
{
    $hote = $_SERVER['HTTP_HOST'] ?? '';
    return $hote !== '' && in_array($origine, ['https://' . $hote, 'http://' . $hote], true);
}

// Nettoie une chaîne reçue : texte brut, sans caractères de contrôle, longueur bornée
function texte($v, int $max = 2000): string
{
    if (!is_scalar($v)) {
        return '';
    }
    $v = (string) $v;
    if (!mb_check_encoding($v, 'UTF-8')) {
        return '';
    }
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
    return mb_substr(trim($v), 0, $max);
}

function date_iso($v): string
{
    $v = texte($v, 10);
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
        return '';
    }
    return $v;
}

// Décode une donnée « data:…;base64,… » et renvoie [type déclaré, octets]
function decoder_data_url($v): ?array
{
    if (!is_string($v) || !preg_match('#^data:([a-z0-9.+/-]+);base64,#i', substr($v, 0, 100), $m)) {
        return null;
    }
    $octets = base64_decode(substr($v, strpos($v, ',') + 1), true);
    return $octets === false ? null : [strtolower($m[1]), $octets];
}

function deposer(array $d): void
{
    // Champ piège invisible : rempli seulement par les robots
    if (texte($d['site_web'] ?? '') !== '') {
        repondre(400, ['ok' => false, 'erreur' => 'Demande refusée.']);
    }
    if (limite_atteinte('depot', (int) config('depots_par_heure'))) {
        repondre(429, ['ok' => false,
            'erreur' => 'Trop de demandes envoyées depuis cette connexion. Réessayez dans une heure.',
            'error'  => 'Too many applications sent from this connection. Please try again in an hour.']);
    }

    $type = texte($d['type'] ?? '', 4);
    if (!isset(TYPES[$type])) {
        repondre(422, ['ok' => false, 'erreur' => 'Type de démarche inconnu.']);
    }
    $langue = ($d['langue'] ?? '') === 'en' ? 'en' : 'fr';

    // Réponses brutes (clé technique → valeur affichée)
    $donnees = [];
    foreach ((array) ($d['donnees'] ?? []) as $k => $v) {
        if (count($donnees) >= 150 || !is_string($k) || !preg_match('/^[a-z0-9_]{1,60}$/', $k)) {
            continue;
        }
        $donnees[$k] = texte($v);
    }

    // Sections de la fiche (libellés et valeurs, dans la langue du demandeur)
    $sections = [];
    foreach (array_slice((array) ($d['sections'] ?? []), 0, 20) as $s) {
        if (!is_array($s)) {
            continue;
        }
        $champs = [];
        foreach (array_slice((array) ($s['champs'] ?? []), 0, 80) as $c) {
            if (is_array($c)) {
                $champs[] = ['libelle' => texte($c['libelle'] ?? '', 300), 'valeur' => texte($c['valeur'] ?? '')];
            }
        }
        $sections[] = ['titre' => texte($s['titre'] ?? '', 300), 'champs' => $champs];
    }

    $nom = $donnees['nom'] ?? $donnees['enfant_nom'] ?? '';
    $prenoms = $donnees['prenoms'] ?? $donnees['enfant_prenoms'] ?? '';
    if ($nom === '') {
        repondre(422, ['ok' => false, 'erreur' => 'Le nom est obligatoire.', 'error' => 'Surname is required.']);
    }
    $brut = (array) ($d['brut'] ?? []);
    $naissance = date_iso($brut['date_naissance'] ?? $brut['enfant_date'] ?? '');
    if ($naissance === '') {
        repondre(422, ['ok' => false, 'erreur' => 'La date de naissance est obligatoire.', 'error' => 'Date of birth is required.']);
    }
    $telephone = texte($donnees['telephone'] ?? $donnees['declarant_tel'] ?? '', 40);
    $email = texte($donnees['email'] ?? $donnees['declarant_email'] ?? '', 160);

    // Photo 4x4 : vérifiée puis réenregistrée en JPEG (supprime toute donnée cachée)
    $photo = null;
    if (!empty($d['photo'])) {
        $p = decoder_data_url($d['photo']);
        if (!$p || !in_array($p[0], ['image/jpeg', 'image/png'], true) || strlen($p[1]) > 3 * 1024 * 1024
            || @getimagesizefromstring($p[1]) === false || !($img = @imagecreatefromstring($p[1]))) {
            repondre(422, ['ok' => false, 'erreur' => 'La photo n\'est pas une image valide.', 'error' => 'The photo is not a valid image.']);
        }
        $photo = $img;
    } elseif (in_array($type, ['CC', 'LP', 'VI'], true)) { // photo obligatoire sur ces trois formulaires
        repondre(422, ['ok' => false, 'erreur' => 'La photo 4x4 est obligatoire.', 'error' => 'The 4x4 photo is required.']);
    }

    // Pièces jointes : PDF, JPEG ou PNG, type vérifié sur le contenu réel
    $pieces = [];
    $total = 0;
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    foreach (array_slice((array) ($d['pieces'] ?? []), 0, 15) as $pj) {
        $x = is_array($pj) ? decoder_data_url($pj['data'] ?? null) : null;
        if (!$x) {
            continue;
        }
        $mime = $finfo->buffer($x[1]);
        if (!in_array($mime, ['application/pdf', 'image/jpeg', 'image/png'], true)) {
            repondre(422, ['ok' => false, 'erreur' => 'Pièce jointe refusée : seuls les fichiers PDF, JPEG et PNG sont acceptés.',
                'error' => 'Attachment refused: only PDF, JPEG and PNG files are accepted.']);
        }
        if (strlen($x[1]) > (int) config('taille_max_piece')) {
            repondre(422, ['ok' => false, 'erreur' => 'Une pièce jointe dépasse 5 Mo.', 'error' => 'An attachment exceeds 5 MB.']);
        }
        $total += strlen($x[1]);
        $pieces[] = [
            'libelle' => texte($pj['libelle'] ?? '', 255),
            'nom'     => texte(basename((string) ($pj['nom'] ?? 'piece')), 200) ?: 'piece',
            'mime'    => $mime,
            'octets'  => $x[1],
        ];
    }

    // Enregistrement : fichiers d'abord, puis base de données en une transaction
    $ref = nouvelle_reference($type);
    $dossier = chemin_stockage('dossiers/' . date('Y/m'));
    if (!is_dir($dossier) && !mkdir($dossier, 0750, true)) {
        throw new RuntimeException('Impossible de créer ' . $dossier);
    }
    $relatif = date('Y/m') . '/';
    $ecrits = [];
    $fichier_photo = null;
    if ($photo) {
        $fichier_photo = $relatif . bin2hex(random_bytes(16)) . '.jpg';
        imagejpeg($photo, chemin_stockage('dossiers/' . $fichier_photo), 90);
        imagedestroy($photo);
        $ecrits[] = chemin_stockage('dossiers/' . $fichier_photo);
    }
    foreach ($pieces as &$pj) {
        $ext = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png'][$pj['mime']];
        $pj['fichier'] = $relatif . bin2hex(random_bytes(16)) . '.' . $ext;
        file_put_contents(chemin_stockage('dossiers/' . $pj['fichier']), $pj['octets']);
        $ecrits[] = chemin_stockage('dossiers/' . $pj['fichier']);
    }
    unset($pj);

    $pdo = db();
    try {
        $pdo->beginTransaction();
        $t = maintenant();
        requete(
            'INSERT INTO demandes (reference, type, statut, nom, prenoms, date_naissance, telephone, email, langue,
                donnees, sections, photo, ip_empreinte, cree_le, maj_le)
             VALUES (?, ?, \'recue\', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$ref, $type, mb_substr($nom, 0, 120), mb_substr($prenoms, 0, 160), $naissance, $telephone, $email, $langue,
                json_encode($donnees, JSON_UNESCAPED_UNICODE), json_encode($sections, JSON_UNESCAPED_UNICODE),
                $fichier_photo, empreinte_ip(), $t, $t]
        );
        $id = (int) $pdo->lastInsertId();
        foreach ($pieces as $pj) {
            requete(
                'INSERT INTO pieces (demande_id, libelle, nom_original, fichier, type_mime, taille) VALUES (?, ?, ?, ?, ?, ?)',
                [$id, $pj['libelle'], $pj['nom'], $pj['fichier'], $pj['mime'], strlen($pj['octets'])]
            );
        }
        requete('INSERT INTO historique (demande_id, utilisateur_id, ancien, nouveau, commentaire, cree_le) VALUES (?, NULL, NULL, \'recue\', ?, ?)',
            [$id, 'Demande envoyée en ligne', $t]);
        $pdo->commit();
    } catch (Throwable $ex) {
        $pdo->rollBack();
        foreach ($ecrits as $f) {
            @unlink($f);
        }
        throw $ex;
    }
    compter_tentative('depot');
    journaliser('depot_en_ligne', $ref, TYPES[$type]['fr'] . ', ' . count($pieces) . ' pièce(s)');

    repondre(201, ['ok' => true, 'reference' => $ref]);
}

function suivre(array $d): void
{
    if (limite_atteinte('suivi', (int) config('suivis_par_heure'))) {
        repondre(429, ['ok' => false, 'erreur' => 'Trop de consultations. Réessayez dans une heure.',
            'error' => 'Too many attempts. Please try again in an hour.']);
    }
    compter_tentative('suivi');
    $ref = strtoupper(texte($d['reference'] ?? '', 40));
    $naissance = date_iso($d['naissance'] ?? '');
    $langue = ($d['langue'] ?? '') === 'en' ? 'en' : 'fr';
    $dem = $ref !== '' && $naissance !== ''
        ? requete('SELECT id, type, statut, motif_rejet, maj_le FROM demandes WHERE reference = ? AND date_naissance = ?', [$ref, $naissance])->fetch()
        : false;
    if (!$dem) {
        // Même message dans les deux cas : on ne révèle pas si la référence existe
        repondre(404, ['ok' => false,
            'erreur' => 'Aucune demande ne correspond à cette référence et à cette date de naissance.',
            'error'  => 'No application matches this reference and date of birth.']);
    }
    $msg = MESSAGES_SUIVI[$dem['statut']][$langue];
    if ($dem['statut'] === 'rejetee' && $dem['motif_rejet']) {
        $msg .= ($langue === 'en' ? ' Reason: ' : ' Motif : ') . $dem['motif_rejet'];
    }
    $libelles_en = ['recue' => 'Received online', 'presentee' => 'Registered at the counter', 'traitement' => 'Being processed',
        'prete' => 'Ready for collection', 'retiree' => 'Collected', 'rejetee' => 'Rejected'];
    repondre(200, [
        'ok'      => true,
        'type'    => TYPES[$dem['type']][$langue],
        'statut'  => $dem['statut'],
        'libelle' => $langue === 'en' ? $libelles_en[$dem['statut']] : STATUTS[$dem['statut']],
        'message' => $msg,
        'maj_le'  => date('d/m/Y', strtotime($dem['maj_le'])),
    ]);
}
