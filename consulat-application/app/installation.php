<?php
/*
 * Création des tables, commune à outils/installer.php (terminal)
 * et à public/installation.php (navigateur, pour les hébergements sans SSH).
 */
declare(strict_types=1);

function creer_tables(): bool
{
    $pdo = db();
    try {
        $pdo->query('SELECT 1 FROM utilisateurs LIMIT 1');
        return false; // déjà installées
    } catch (PDOException $e) {
    }
    $mysql = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    $sql = preg_replace('/^--.*$/m', '', (string) file_get_contents(APP_RACINE . '/schema.sql'));
    $sql = str_replace('@AUTO@', $mysql ? 'AUTO_INCREMENT' : 'AUTOINCREMENT', $sql);
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $ordre) {
        if ($mysql && str_starts_with($ordre, 'CREATE TABLE')) {
            $ordre .= ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
        }
        $pdo->exec($ordre);
    }
    if (!is_dir(chemin_stockage('dossiers'))) {
        mkdir(chemin_stockage('dossiers'), 0750, true);
    }
    return true;
}

function nombre_comptes(): int
{
    return (int) db()->query('SELECT COUNT(*) FROM utilisateurs')->fetchColumn();
}

function creer_premier_compte(string $nom, string $identifiant, string $mdp): void
{
    requete('INSERT INTO utilisateurs (identifiant, nom, role, mot_de_passe, actif, doit_changer, cree_le) VALUES (?, ?, ?, ?, 1, 1, ?)',
        [$identifiant, $nom, 'consul', password_hash($mdp, PASSWORD_DEFAULT), maintenant()]);
    journaliser('installation', $identifiant, 'Premier compte créé');
}
