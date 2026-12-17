<?php
/*
 * Session des agents : connexion, droits, protection CSRF.
 */
declare(strict_types=1);

function demarrer_session(): void
{
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_name('cgtd_agents');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    ini_set('session.use_strict_mode', '1');
    session_start();

    if (isset($_SESSION['uid'])) {
        $inactif = time() - (int) ($_SESSION['derniere_activite'] ?? 0);
        if ($inactif > (int) config('duree_session')) {
            journaliser('deconnexion_auto', null, 'Inactivité');
            $_SESSION = [];
            session_regenerate_id(true);
            $_SESSION['message'] = 'Session expirée après inactivité. Reconnectez-vous.';
        } else {
            $_SESSION['derniere_activite'] = time();
        }
    }
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

function utilisateur(): ?array
{
    static $u = false;
    if ($u === false) {
        $u = isset($_SESSION['uid'])
            ? (requete('SELECT * FROM utilisateurs WHERE id = ? AND actif = 1', [$_SESSION['uid']])->fetch() ?: null)
            : null;
    }
    return $u;
}

function peut(string $droit): bool
{
    $u = utilisateur();
    return $u !== null && in_array($u['role'], DROITS[$droit] ?? [], true);
}

function exiger(string $droit): void
{
    if (!peut($droit)) {
        http_response_code(403);
        page('Accès refusé', '<div class="alerte">Votre rôle ne permet pas cette opération.</div>');
        exit;
    }
}

function champ_csrf(): string
{
    return '<input type="hidden" name="csrf" value="' . e($_SESSION['csrf']) . '">';
}

function verifier_csrf(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !hash_equals($_SESSION['csrf'] ?? '', (string) ($_POST['csrf'] ?? ''))) {
        http_response_code(400);
        exit('Requête invalide (jeton de sécurité). Revenez en arrière et rechargez la page.');
    }
}

function flash(string $m): void
{
    $_SESSION['message'] = $m;
}

function rediriger(string $route, array $p = []): void
{
    header('Location: index.php?' . http_build_query(['r' => $route] + $p));
    exit;
}

function connecter(string $identifiant, string $mdp): ?string
{
    // Limite par adresse IP : 10 échecs en 15 minutes
    $n = (int) requete("SELECT COUNT(*) FROM journal WHERE action = 'echec_connexion' AND ip = ? AND cree_le > ?",
        [ip(), date('Y-m-d H:i:s', time() - 900)])->fetchColumn();
    if ($n >= 10) {
        return 'Trop de tentatives depuis ce poste. Patientez 15 minutes.';
    }
    $u = requete('SELECT * FROM utilisateurs WHERE identifiant = ?', [$identifiant])->fetch();
    if ($u && $u['bloque_jusqua'] && $u['bloque_jusqua'] > maintenant()) {
        journaliser('echec_connexion', $identifiant, 'Compte temporairement bloqué', (int) $u['id']);
        return 'Compte bloqué après plusieurs échecs. Réessayez après ' . date('H:i', strtotime($u['bloque_jusqua'])) . '.';
    }
    // password_verify est appelé même si le compte n'existe pas, pour ne pas révéler les identifiants valides par le temps de réponse
    $hash = $u['mot_de_passe'] ?? password_hash('leurre', PASSWORD_DEFAULT);
    $bon = password_verify($mdp, $hash);
    if (!$u || !$bon || !(int) $u['actif']) {
        if ($u) {
            $echecs = (int) $u['echecs'] + 1;
            $bloque = $echecs >= 5 ? date('Y-m-d H:i:s', time() + 900) : null;
            requete('UPDATE utilisateurs SET echecs = ?, bloque_jusqua = ? WHERE id = ?', [$bloque ? 0 : $echecs, $bloque, $u['id']]);
        }
        journaliser('echec_connexion', mb_substr($identifiant, 0, 60), null, $u ? (int) $u['id'] : null);
        return 'Identifiant ou mot de passe incorrect.';
    }
    if (password_needs_rehash($u['mot_de_passe'], PASSWORD_DEFAULT)) {
        requete('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [password_hash($mdp, PASSWORD_DEFAULT), $u['id']]);
    }
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $u['id'];
    $_SESSION['derniere_activite'] = time();
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    requete('UPDATE utilisateurs SET echecs = 0, bloque_jusqua = NULL, derniere_connexion = ? WHERE id = ?', [maintenant(), $u['id']]);
    journaliser('connexion', null, null, (int) $u['id']);
    return null;
}

function mot_de_passe_valable(string $m): ?string
{
    if (mb_strlen($m) < 10) {
        return 'Le mot de passe doit compter au moins 10 caractères.';
    }
    if (!preg_match('/[A-Za-z]/', $m) || !preg_match('/\d/', $m)) {
        return 'Le mot de passe doit contenir des lettres et des chiffres.';
    }
    return null;
}
