<?php
/*
 * Remplit la base avec des comptes et des demandes FICTIVES, pour une démonstration.
 * Ne jamais lancer sur la base réelle du Consulat.
 *
 *   php outils/demo.php
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}
require dirname(__DIR__) . '/app/amorce.php';
if (!config('demonstration')) {
    exit("Refusé : mettre 'demonstration' => true dans app/config.php (installation de démonstration seulement).\n");
}

mt_srand(2026);
$mdp = getenv('CGTD_MDP_DEMO') ?: 'Demo-Consulat-2026';
$comptes = [
    ['agent', 'Agent de démonstration', 'agent'],
    ['chef', 'Chef de service (démo)', 'chef_service'],
    ['consul', 'Consul général (démo)', 'consul'],
    ['admin', 'Administrateur (démo)', 'administrateur'],
];
foreach ($comptes as [$i, $n, $r]) {
    if (!requete('SELECT 1 FROM utilisateurs WHERE identifiant = ?', [$i])->fetchColumn()) {
        requete('INSERT INTO utilisateurs (identifiant, nom, role, mot_de_passe, actif, doit_changer, cree_le) VALUES (?, ?, ?, ?, 1, 0, ?)',
            [$i, $n, $r, password_hash($mdp, PASSWORD_DEFAULT), maintenant()]);
    }
}
$agents = requete("SELECT id FROM utilisateurs WHERE role IN ('agent','chef_service')")->fetchAll(PDO::FETCH_COLUMN);

$noms = ['MAHAMAT', 'ABAKAR', 'DJIMADOUM', 'NGARADOUM', 'HISSEIN', 'MOUSSA', 'NADJI', 'OUMAR', 'KODBAYE', 'ADOUM', 'BRAHIM', 'NDOUBA'];
$prenoms_h = ['Ali', 'Idriss', 'Saleh', 'Youssouf', 'Djibrine', 'Ousmane', 'Béchir', 'Jonas'];
$prenoms_f = ['Achta', 'Fatimé', 'Halimé', 'Mariam', 'Zara', 'Esther', 'Khadidja', 'Rosine'];
$quartiers = ['Akwa', 'Bonapriso', 'Deïdo', 'New-Bell', 'Bonabéri', 'Makèpè', 'Logbaba', 'Ndokoti', 'Kotto', 'Bépanda'];
$arr = ['Akwa' => 'Douala Ier', 'Bonapriso' => 'Douala Ier', 'Deïdo' => 'Douala Ier', 'New-Bell' => 'Douala IIe', 'Bonabéri' => 'Douala IVe',
    'Makèpè' => 'Douala Ve', 'Logbaba' => 'Douala IIIe', 'Ndokoti' => 'Douala IIIe', 'Kotto' => 'Douala Ve', 'Bépanda' => 'Douala Ve'];
$villes = ['N\'Djamena', 'Moundou', 'Sarh', 'Abéché', 'Bongor', 'Doba', 'Mongo', 'Pala'];
$metiers = ['Commerçant', 'Étudiant', 'Chauffeur', 'Couturière', 'Mécanicien', 'Enseignant', 'Ménagère', 'Transitaire'];
$titres = ['CC' => 'Demande de carte consulaire', 'AN' => 'Demande d\'acte de naissance (enfant)', 'LP' => 'Demande de laissez-passer', 'VI' => 'Demande de visa pour le Tchad'];
$choix = fn (array $a) => $a[mt_rand(0, count($a) - 1)];

$dossier = chemin_stockage('dossiers/demo');
@mkdir($dossier, 0750, true);
$pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 66>>stream\nBT /F1 24 Tf 120 700 Td (Piece fictive - demonstration) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
file_put_contents("$dossier/piece-fictive.pdf", $pdf);

$total = 0;
for ($k = 0; $k < 46; $k++) {
    $type = $choix(['CC', 'CC', 'CC', 'CC', 'AN', 'AN', 'LP', 'VI']);
    $f = mt_rand(0, 1) === 1;
    $nom = $choix($noms);
    $pre = $choix($f ? $prenoms_f : $prenoms_h);
    $quart = $choix($quartiers);
    $tel = '+237 6' . mt_rand(50, 99) . ' ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99) . ' ' . mt_rand(10, 99);
    $age_jours = mt_rand(1, 10) <= 6 ? mt_rand(0, 45) : mt_rand(46, 330);
    $cree = date('Y-m-d H:i:s', strtotime("-$age_jours days") - mt_rand(0, 36000));
    $naiss = $type === 'AN' ? date('Y-m-d', strtotime($cree) - mt_rand(5, 80) * 86400) : date('Y-m-d', mktime(0, 0, 0, mt_rand(1, 12), mt_rand(1, 28), mt_rand(1965, 2004)));
    $naiss_fr = date('d/m/Y', strtotime($naiss));

    if ($type === 'AN') {
        $donnees = ['enfant_nom' => $nom, 'enfant_prenoms' => $pre, 'enfant_date' => $naiss_fr, 'declarant_tel' => $tel];
        $sections = [
            ['titre' => 'L\'enfant', 'champs' => [['libelle' => 'Nom', 'valeur' => $nom], ['libelle' => 'Prénoms', 'valeur' => $pre],
                ['libelle' => 'Sexe', 'valeur' => $f ? 'Féminin' : 'Masculin'], ['libelle' => 'Date de naissance', 'valeur' => $naiss_fr],
                ['libelle' => 'Arrondissement (commune)', 'valeur' => $arr[$quart]], ['libelle' => 'Quartier', 'valeur' => $quart],
                ['libelle' => 'Formation sanitaire', 'valeur' => $choix(['Hôpital Laquintinie', 'Hôpital de district de Deïdo', 'Hôpital général de Douala'])]]],
            ['titre' => 'Le père', 'champs' => [['libelle' => 'Nom', 'valeur' => $nom], ['libelle' => 'Prénoms', 'valeur' => $choix($prenoms_h)],
                ['libelle' => 'Nationalité', 'valeur' => 'Tchadienne'], ['libelle' => 'Profession', 'valeur' => $choix($metiers)]]],
            ['titre' => 'La mère', 'champs' => [['libelle' => 'Nom', 'valeur' => $choix($noms)], ['libelle' => 'Prénoms', 'valeur' => $choix($prenoms_f)],
                ['libelle' => 'Nationalité', 'valeur' => 'Tchadienne'], ['libelle' => 'Profession', 'valeur' => $choix($metiers)]]],
            ['titre' => 'Déclarant', 'champs' => [['libelle' => 'Qui déclare la naissance ?', 'valeur' => 'Le père'], ['libelle' => 'Téléphone', 'valeur' => $tel]]],
        ];
    } else {
        $donnees = ['nom' => $nom, 'prenoms' => $pre, 'date_naissance' => $naiss_fr, 'telephone' => $tel];
        $sections = [
            ['titre' => 'Identité', 'champs' => [['libelle' => 'Nom', 'valeur' => $nom], ['libelle' => 'Prénoms', 'valeur' => $pre],
                ['libelle' => 'Sexe', 'valeur' => $f ? 'Féminin' : 'Masculin'], ['libelle' => 'Date de naissance', 'valeur' => $naiss_fr],
                ['libelle' => 'Lieu de naissance', 'valeur' => $choix($villes)], ['libelle' => 'Profession', 'valeur' => $choix($metiers)]]],
            ['titre' => 'Résidence au Cameroun', 'champs' => [['libelle' => 'Arrondissement (commune)', 'valeur' => $arr[$quart]],
                ['libelle' => 'Quartier', 'valeur' => $quart], ['libelle' => 'Lieu-dit / point de repère', 'valeur' => 'Près du carrefour ' . $quart]]],
            ['titre' => 'Contact', 'champs' => [['libelle' => 'Téléphone', 'valeur' => $tel], ['libelle' => 'Adresse électronique', 'valeur' => '']]],
        ];
    }

    // Photo fictive : silhouette dessinée, pas une vraie personne
    $photo = null;
    if ($type === 'CC') {
        $im = imagecreatetruecolor(472, 472);
        imagefill($im, 0, 0, imagecolorallocate($im, 225, 232, 242));
        $c = imagecolorallocate($im, 120, 134, 160);
        imagefilledellipse($im, 236, 185, 170, 200, $c);
        imagefilledellipse($im, 236, 470, 360, 300, $c);
        imagestring($im, 5, 160, 20, 'PHOTO FICTIVE', imagecolorallocate($im, 0, 38, 100));
        $photo = 'demo/photo-' . $k . '.jpg';
        imagejpeg($im, chemin_stockage('dossiers/' . $photo), 85);
        imagedestroy($im);
    }

    // Statut selon l'ancienneté
    $parcours = ['recue'];
    if ($age_jours > 3) $parcours[] = 'presentee';
    if ($age_jours > 10) $parcours[] = 'traitement';
    if ($age_jours > 25) $parcours[] = 'prete';
    if ($age_jours > 40) $parcours[] = 'retiree';
    $motif = null;
    if ($age_jours > 15 && mt_rand(1, 9) === 1) {
        $parcours = ['recue', 'presentee', 'rejetee'];
        $motif = 'Preuve de nationalité non présentée au guichet.';
    }
    $statut = end($parcours);

    requete('INSERT INTO demandes (reference, type, statut, nom, prenoms, date_naissance, telephone, email, langue, donnees, sections, photo, motif_rejet, ip_empreinte, cree_le, maj_le)
             VALUES (?, ?, ?, ?, ?, ?, ?, \'\', \'fr\', ?, ?, ?, ?, \'demo\', ?, ?)',
        ['CGTD-' . $type . '-' . date('Ymd', strtotime($cree)) . '-D' . str_pad((string) $k, 5, '0', STR_PAD_LEFT), $type, $statut, $nom, $pre, $naiss, $tel,
            json_encode($donnees, JSON_UNESCAPED_UNICODE), json_encode($sections, JSON_UNESCAPED_UNICODE), $photo, $motif, $cree, $cree]);
    $id = (int) db()->lastInsertId();
    requete('INSERT INTO pieces (demande_id, libelle, nom_original, fichier, type_mime, taille) VALUES (?, ?, ?, ?, ?, ?)',
        [$id, $type === 'AN' ? 'Certificat d\'accouchement' : 'Preuve de nationalité', 'piece-fictive.pdf', 'demo/piece-fictive.pdf', 'application/pdf', strlen($pdf)]);
    $t = strtotime($cree);
    foreach ($parcours as $i => $s) {
        $t += $i ? mt_rand(1, 9) * 86400 : 0;
        requete('INSERT INTO historique (demande_id, utilisateur_id, ancien, nouveau, commentaire, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
            [$id, $i ? $choix($agents) : null, $i ? $parcours[$i - 1] : null, $s, $i ? ($s === 'rejetee' ? 'Motif : ' . $motif : null) : 'Demande envoyée en ligne', date('Y-m-d H:i:s', min($t, time()))]);
    }
    requete('UPDATE demandes SET maj_le = ? WHERE id = ?', [date('Y-m-d H:i:s', min($t, time())), $id]);
    $total++;
}
echo "$total demandes fictives créées.\nComptes : agent, chef, consul, admin — mot de passe : $mdp\n";
