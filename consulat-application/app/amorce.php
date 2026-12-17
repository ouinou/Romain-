<?php
/*
 * Chargé par chaque page : configuration, base de données, fonctions communes.
 */
declare(strict_types=1);

const APP_RACINE = __DIR__;

if (!is_file(__DIR__ . '/config.php')) {
    http_response_code(500);
    exit('Application non configurée : copier app/config.exemple.php en app/config.php.');
}
$GLOBALS['CONFIG'] = require __DIR__ . '/config.php';

function config(string $cle)
{
    return $GLOBALS['CONFIG'][$cle] ?? null;
}

if (config('environnement') === 'dev') {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
    ini_set('error_log', rtrim((string) config('stockage'), '/') . '/erreurs.log');
}
date_default_timezone_set('Africa/Douala');
mb_internal_encoding('UTF-8');

// ---------------------------------------------------------------- Référentiels

const TYPES = [
    'CC' => ['fr' => 'Carte consulaire', 'en' => 'Consular card'],
    'AN' => ['fr' => 'Acte de naissance', 'en' => 'Birth certificate'],
    'LP' => ['fr' => 'Laissez-passer', 'en' => 'Emergency travel document'],
    'VI' => ['fr' => 'Visa', 'en' => 'Visa'],
];

const STATUTS = [
    'recue'      => 'Reçue en ligne',
    'presentee'  => 'Présentée au guichet',
    'traitement' => 'En traitement',
    'prete'      => 'Prête à retirer',
    'retiree'    => 'Retirée',
    'rejetee'    => 'Rejetée',
];

// Étapes suivantes possibles pour chaque statut
const TRANSITIONS = [
    'recue'      => ['presentee', 'rejetee'],
    'presentee'  => ['traitement', 'rejetee'],
    'traitement' => ['prete', 'rejetee'],
    'prete'      => ['retiree'],
    'retiree'    => [],
    'rejetee'    => [],
];

// Message affiché au demandeur sur la page de suivi
const MESSAGES_SUIVI = [
    'recue' => [
        'fr' => 'Votre demande a été reçue. Elle ne sera enregistrée qu\'après votre passage au Consulat général avec la fiche imprimée et les pièces originales.',
        'en' => 'Your application has been received. It will only be registered once you come to the Consulate General with the printed form and the original documents.',
    ],
    'presentee' => [
        'fr' => 'Votre dossier a été enregistré au guichet du Consulat général.',
        'en' => 'Your file has been registered at the Consulate General.',
    ],
    'traitement' => [
        'fr' => 'Votre dossier est en cours de traitement.',
        'en' => 'Your file is being processed.',
    ],
    'prete' => [
        'fr' => 'Votre document est prêt. Vous pouvez venir le retirer au Consulat général, muni de votre pièce d\'identité et de la fiche.',
        'en' => 'Your document is ready. You may collect it at the Consulate General with your ID and the form.',
    ],
    'retiree' => [
        'fr' => 'Votre document a été retiré. Le dossier est clos.',
        'en' => 'Your document has been collected. The file is closed.',
    ],
    'rejetee' => [
        'fr' => 'Votre demande n\'a pas pu aboutir.',
        'en' => 'Your application could not be completed.',
    ],
];

const ROLES = [
    'agent'          => 'Agent consulaire',
    'chef_service'   => 'Chef de service',
    'consul'         => 'Consul général',
    'administrateur' => 'Administrateur technique',
];

// Ce que chaque rôle peut faire
const DROITS = [
    'voir_demandes'  => ['agent', 'chef_service', 'consul'],
    'changer_statut' => ['agent', 'chef_service', 'consul'],
    'rejeter'        => ['chef_service', 'consul'],
    'exporter'       => ['chef_service', 'consul'],
    'voir_journal'   => ['chef_service', 'consul', 'administrateur'],
    'gerer_comptes'  => ['consul', 'administrateur'],
];

// ---------------------------------------------------------------- Outils

function maintenant(): string
{
    return date('Y-m-d H:i:s');
}

function e($t): string
{
    return htmlspecialchars((string) $t, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $b = config('base');
        $pdo = new PDO($b['dsn'], $b['utilisateur'], $b['mot_de_passe'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        if (str_starts_with($b['dsn'], 'sqlite:')) {
            $pdo->exec('PRAGMA foreign_keys = ON');
            $pdo->exec('PRAGMA busy_timeout = 5000');
        }
    }
    return $pdo;
}

function requete(string $sql, array $p = []): PDOStatement
{
    $s = db()->prepare($sql);
    $s->execute($p);
    return $s;
}

function ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

// Empreinte non réversible de l'IP : sert seulement à limiter les abus
function empreinte_ip(): string
{
    return hash_hmac('sha256', ip(), (string) config('sel'));
}

function chemin_stockage(string $sous = ''): string
{
    $d = rtrim((string) config('stockage'), '/');
    return $sous === '' ? $d : $d . '/' . $sous;
}

function journaliser(string $action, ?string $cible = null, ?string $detail = null, ?int $utilisateur = null): void
{
    if ($utilisateur === null && isset($_SESSION['uid'])) {
        $utilisateur = (int) $_SESSION['uid'];
    }
    requete(
        'INSERT INTO journal (utilisateur_id, action, cible, detail, ip, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
        [$utilisateur, $action, $cible, $detail !== null ? mb_substr($detail, 0, 255) : null, ip(), maintenant()]
    );
}

// Limite le nombre d'opérations publiques par adresse IP et par heure
function limite_atteinte(string $genre, int $max): bool
{
    $depuis = date('Y-m-d H:i:s', time() - 3600);
    $n = (int) requete(
        'SELECT COUNT(*) FROM tentatives WHERE ip_empreinte = ? AND genre = ? AND cree_le > ?',
        [empreinte_ip(), $genre, $depuis]
    )->fetchColumn();
    return $n >= $max;
}

function compter_tentative(string $genre): void
{
    requete('INSERT INTO tentatives (ip_empreinte, genre, cree_le) VALUES (?, ?, ?)', [empreinte_ip(), $genre, maintenant()]);
    // Nettoyage des compteurs de plus de deux jours
    if (random_int(1, 50) === 1) {
        requete('DELETE FROM tentatives WHERE cree_le < ?', [date('Y-m-d H:i:s', time() - 172800)]);
    }
}

function nouvelle_reference(string $type): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0, O, 1, I
    do {
        $s = '';
        for ($i = 0; $i < 6; $i++) {
            $s .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        $ref = 'CGTD-' . $type . '-' . date('Ymd') . '-' . $s;
        $existe = requete('SELECT 1 FROM demandes WHERE reference = ?', [$ref])->fetchColumn();
    } while ($existe);
    return $ref;
}

function date_fr(?string $d, bool $heure = true): string
{
    if (!$d) {
        return '';
    }
    $t = strtotime($d);
    return $heure ? date('d/m/Y à H:i', $t) : date('d/m/Y', $t);
}

function taille_lisible(int $o): string
{
    return $o < 1024 * 1024 ? max(1, (int) round($o / 1024)) . ' Ko' : number_format($o / 1048576, 1, ',', ' ') . ' Mo';
}

function en_tetes_securite(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        header('Strict-Transport-Security: max-age=31536000');
    }
}
