// Espace agents : traitement des demandes reçues en ligne.
// Les droits sont contrôlés par la base (règles d'accès et fonctions serveur) ;
// cette page ne fait qu'afficher ce que le compte connecté a le droit de voir.
(function () {
  'use strict';
  var APP = window.CGTD_APP || {};
  var DOMAINE = 'agents.cgtd.invalid';
  var INACTIVITE = 30 * 60 * 1000;
  var sb = window.supabase.createClient(APP.supabase, APP.cle, { auth: { persistSession: true, storageKey: 'cgtd-agents' } });
  var moi = null;
  var zone = document.getElementById('contenu');

  var TYPES = { CC: 'Carte consulaire', AN: 'Acte de naissance', LP: 'Laissez-passer', VI: 'Visa' };
  var TYPES_EN = { CC: 'Consular card', AN: 'Birth certificate', LP: 'Emergency travel document', VI: 'Visa' };
  var STATUTS = { recue: 'Reçue en ligne', presentee: 'Présentée au guichet', traitement: 'En traitement', prete: 'Prête à retirer', retiree: 'Retirée', rejetee: 'Rejetée' };
  var TRANSITIONS = { recue: ['presentee', 'rejetee'], presentee: ['traitement', 'rejetee'], traitement: ['prete', 'rejetee'], prete: ['retiree'], retiree: [], rejetee: [] };
  var ROLES = { agent: 'Agent consulaire', chef_service: 'Chef de service', consul: 'Consul général', administrateur: 'Administrateur technique' };
  var DROITS = {
    voir_demandes: ['agent', 'chef_service', 'consul'], rejeter: ['chef_service', 'consul'], exporter: ['chef_service', 'consul'],
    voir_journal: ['chef_service', 'consul', 'administrateur'], gerer_comptes: ['consul', 'administrateur']
  };
  var ACTIONS = {
    connexion: 'Connexion', deconnexion: 'Déconnexion', depot_en_ligne: 'Demande reçue en ligne', consultation_dossier: 'Consultation d\'un dossier',
    changement_statut: 'Changement de statut', note: 'Note interne', telechargement_photo: 'Téléchargement de photo',
    telechargement_piece: 'Téléchargement de pièce', export_csv: 'Export CSV', compte_cree: 'Compte créé', compte_modifie: 'Compte modifié',
    mot_de_passe_change: 'Mot de passe changé'
  };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  if (APP.demo) document.getElementById('bandeau-demo').hidden = false;

  // ---------------------------------------------------------------- outils
  function e(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function peut(d) { return !!moi && DROITS[d].indexOf(moi.role) >= 0; }
  function dateFr(d, heure) {
    if (!d) return '';
    var x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    var j = x.toLocaleDateString('fr-FR', { timeZone: 'Africa/Douala' });
    return heure ? j + ' à ' + x.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Douala', hour: '2-digit', minute: '2-digit' }) : j;
  }
  function pastille(s) { return '<span class="statut s-' + e(s) + '">' + e(STATUTS[s] || s) + '</span>'; }
  function options(liste, choisi, vide) {
    var h = '<option value="">' + e(vide) + '</option>';
    Object.keys(liste).forEach(function (k) { h += '<option value="' + e(k) + '"' + (k === choisi ? ' selected' : '') + '>' + e(liste[k]) + '</option>'; });
    return h;
  }
  function message(texte, genre) {
    var m = document.createElement('div');
    m.className = genre === 'erreur' ? 'alerte' : 'info';
    m.textContent = texte;
    zone.insertBefore(m, zone.firstChild);
    window.scrollTo(0, 0);
  }
  function erreurLisible(err) {
    var m = (err && (err.message || err.erreur)) || '';
    if (/JWT|session|expired|401/i.test(m)) return 'Session expirée. Reconnectez-vous.';
    return m || 'Erreur de connexion. Réessayez.';
  }
  function params() {
    var h = location.hash.replace(/^#/, ''), i = h.indexOf('?');
    var p = {}, route = i < 0 ? h : h.slice(0, i);
    if (i >= 0) new URLSearchParams(h.slice(i + 1)).forEach(function (v, k) { p[k] = v; });
    return { route: route || 'accueil', p: p };
  }
  function aller(route, p) {
    var q = p ? new URLSearchParams(Object.keys(p).reduce(function (o, k) { if (p[k]) o[k] = p[k]; return o; }, {})).toString() : '';
    var h = '#' + route + (q ? '?' + q : '');
    if (location.hash === h) afficher(); else location.hash = h;
  }
  function appelFonction(action, corps) {
    return sb.auth.getSession().then(function (r) {
      var jeton = r.data.session ? r.data.session.access_token : '';
      return fetch(APP.supabase + '/functions/v1/agents?action=' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jeton }, body: JSON.stringify(corps)
      }).then(function (x) { return x.json(); }).then(function (j) { if (!j.ok) throw j; return j; });
    });
  }
  function journaliser(action, cible, detail) {
    return sb.rpc('journaliser', { p_action: action, p_cible: cible || null, p_detail: detail || null }).then(function () {});
  }

  // ---------------------------------------------------------------- session
  var minuteur = null;
  function activite() {
    clearTimeout(minuteur);
    if (moi) minuteur = setTimeout(function () { deconnecter('Session fermée après 30 minutes d\'inactivité. Reconnectez-vous.'); }, INACTIVITE);
  }
  ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, activite, true); });

  function chargerProfil() {
    return sb.auth.getUser().then(function (r) {
      if (!r.data.user) return null;
      return sb.from('profils').select('*').eq('id', r.data.user.id).maybeSingle().then(function (p) {
        if (!p.data || !p.data.actif) { return sb.auth.signOut().then(function () { return null; }); }
        return p.data;
      });
    });
  }
  function deconnecter(texte) {
    var fin = moi ? journaliser('deconnexion').catch(function () {}) : Promise.resolve();
    fin.then(function () { return sb.auth.signOut(); }).then(function () {
      moi = null; entete();
      ecranConnexion(texte);
    });
  }
  document.getElementById('deconnexion').addEventListener('click', function () { deconnecter('Vous êtes déconnecté.'); });

  function entete() {
    document.getElementById('qui').hidden = !moi;
    var menu = document.getElementById('menu');
    menu.hidden = !moi;
    if (!moi) { menu.innerHTML = ''; return; }
    document.getElementById('qui-nom').textContent = moi.nom + ' · ' + (ROLES[moi.role] || moi.role);
    var r = params().route, liens = [];
    if (peut('voir_demandes')) liens.push(['accueil', 'Tableau de bord'], ['demandes', 'Demandes']);
    if (peut('voir_journal')) liens.push(['journal', 'Journal']);
    if (peut('gerer_comptes')) liens.push(['comptes', 'Comptes']);
    liens.push(['mon-compte', 'Mon compte']);
    menu.innerHTML = liens.map(function (l) {
      var actif = r === l[0] || (r === 'dossier' && l[0] === 'demandes');
      return '<a href="#' + l[0] + '"' + (actif ? ' class="actif"' : '') + '>' + l[1] + '</a>';
    }).join('');
  }

  // ---------------------------------------------------------------- aiguillage
  function afficher() {
    if (!moi) return ecranConnexion();
    var x = params();
    entete();
    if (moi.doit_changer && x.route !== 'mon-compte') return aller('mon-compte');
    var ecrans = { accueil: ecranAccueil, demandes: ecranDemandes, dossier: ecranDossier, journal: ecranJournal, comptes: ecranComptes, 'mon-compte': ecranMonCompte };
    var f = ecrans[x.route];
    if (!f) { zone.innerHTML = '<div class="alerte">Cette page n\'existe pas.</div>'; return; }
    if ((x.route === 'accueil' || x.route === 'demandes' || x.route === 'dossier') && !peut('voir_demandes')) {
      return aller(peut('gerer_comptes') ? 'comptes' : 'mon-compte');
    }
    zone.innerHTML = '<p class="chargement">Chargement…</p>';
    Promise.resolve(f(x.p)).catch(function (err) {
      zone.innerHTML = '<div class="alerte">' + e(erreurLisible(err)) + '</div>';
    });
  }
  window.addEventListener('hashchange', afficher);

  // ---------------------------------------------------------------- connexion
  function ecranConnexion(texte) {
    zone.innerHTML = (texte ? '<div class="info">' + e(texte) + '</div>' : '') +
      '<section class="carte connexion"><h1>Connexion</h1>' +
      '<p class="note">Espace réservé aux agents du Consulat général. Chaque connexion et chaque consultation de dossier est enregistrée dans le journal.</p>' +
      '<div class="alerte" id="err" hidden></div>' +
      '<form id="f-connexion"><label for="identifiant">Identifiant</label><input id="identifiant" required autocomplete="username" autofocus>' +
      '<label for="mdp">Mot de passe</label><input id="mdp" type="password" required autocomplete="current-password">' +
      '<button class="btn">Se connecter</button></form></section>';
    var f = document.getElementById('f-connexion'), err = document.getElementById('err');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ident = f.identifiant.value.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,60}$/.test(ident)) { err.textContent = 'Identifiant ou mot de passe incorrect.'; err.hidden = false; return; }
      f.querySelector('button').disabled = true;
      sb.auth.signInWithPassword({ email: ident + '@' + DOMAINE, password: f.mdp.value }).then(function (r) {
        if (r.error) throw r.error;
        return chargerProfil();
      }).then(function (p) {
        if (!p) throw { message: 'Compte désactivé.' };
        moi = p; activite();
        return journaliser('connexion');
      }).then(function () {
        aller(peut('voir_demandes') ? 'accueil' : peut('gerer_comptes') ? 'comptes' : 'mon-compte');
      }).catch(function (x) {
        var m = x && x.message || '';
        err.textContent = /invalid|credentials/i.test(m) ? 'Identifiant ou mot de passe incorrect.' :
          /rate|many/i.test(m) ? 'Trop de tentatives. Patientez quelques minutes.' : /banned/i.test(m) ? 'Compte désactivé.' : (m || 'Erreur de connexion.');
        err.hidden = false;
        f.querySelector('button').disabled = false;
      });
    });
  }

  // ---------------------------------------------------------------- tableau de bord
  function ecranAccueil() {
    return Promise.all([
      sb.from('demandes').select('type, statut, cree_le').limit(10000),
      sb.from('demandes').select('*').order('cree_le', { ascending: false }).limit(8)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var toutes = r[0].data, parStatut = {}, parType = {}, mois = {};
      Object.keys(STATUTS).forEach(function (s) { parStatut[s] = 0; });
      Object.keys(TYPES).forEach(function (t) { parType[t] = 0; });
      var auj = new Date(), cles = [];
      for (var i = 11; i >= 0; i--) {
        var dm = new Date(auj.getFullYear(), auj.getMonth() - i, 1);
        var k = dm.getFullYear() + '-' + String(dm.getMonth() + 1).padStart(2, '0');
        cles.push(k); mois[k] = { CC: 0, AN: 0, LP: 0, VI: 0 };
      }
      toutes.forEach(function (d) {
        parStatut[d.statut]++; parType[d.type]++;
        var k = d.cree_le.slice(0, 7);
        if (mois[k]) mois[k][d.type]++;
      });
      var max = Math.max.apply(null, [1].concat(cles.map(function (k) { return mois[k].CC + mois[k].AN + mois[k].LP + mois[k].VI; })));
      var h = '<h1>Tableau de bord</h1><div class="tuiles">';
      Object.keys(STATUTS).forEach(function (s) {
        h += '<a class="tuile t-' + s + '" href="#demandes?statut=' + s + '"><b>' + parStatut[s] + '</b><span>' + STATUTS[s] + '</span></a>';
      });
      h += '</div><div class="deux-colonnes"><section class="carte"><h2>Demandes par mois et par démarche</h2><div class="legende">';
      Object.keys(TYPES).forEach(function (t) { h += '<span><i class="c-' + t + '"></i>' + TYPES[t] + '</span>'; });
      h += '</div><div class="histogramme" role="img" aria-label="Nombre de demandes reçues chaque mois, sur douze mois">';
      cles.forEach(function (k) {
        var n = mois[k], tot = n.CC + n.AN + n.LP + n.VI, nm = MOIS[+k.slice(5) - 1];
        h += '<div class="barre-mois" title="' + nm + ' ' + k.slice(0, 4) + ' : ' + tot + ' demande(s)"><span class="total">' + (tot || '') + '</span>' +
          '<div class="pile" style="--h:' + Math.round(tot / max * 100) + '%">' +
          Object.keys(TYPES).map(function (t) { return n[t] ? '<i class="c-' + t + '" style="flex:' + n[t] + '"></i>' : ''; }).join('') +
          '</div><small>' + nm + '</small></div>';
      });
      h += '</div></section><section class="carte"><h2>Total par démarche</h2><table class="simple">';
      Object.keys(TYPES).forEach(function (t) {
        h += '<tr><th><i class="puce c-' + t + '"></i>' + TYPES[t] + '</th><td><a href="#demandes?type=' + t + '">' + parType[t] + '</a></td></tr>';
      });
      h += '<tr class="somme"><th>Total</th><td>' + toutes.length + '</td></tr></table></section></div>';
      h += '<section class="carte"><h2>Dernières demandes reçues</h2>' + tableau(r[1].data) + '<p><a href="#demandes">Voir toutes les demandes →</a></p></section>';
      zone.innerHTML = h;
    });
  }

  function tableau(lignes) {
    if (!lignes || !lignes.length) return '<p class="note">Aucune demande.</p>';
    return '<div class="defile"><table class="liste"><thead><tr><th>Référence</th><th>Démarche</th><th>Nom et prénoms</th><th>Né(e) le</th><th>Téléphone</th><th>Reçue le</th><th>Statut</th></tr></thead><tbody>' +
      lignes.map(function (d) {
        return '<tr><td><a href="#dossier?id=' + d.id + '">' + e(d.reference) + '</a></td><td>' + e(TYPES[d.type]) + '</td>' +
          '<td>' + e(String(d.nom).toUpperCase() + ' ' + d.prenoms) + '</td><td>' + e(dateFr(d.date_naissance)) + '</td>' +
          '<td>' + e(d.telephone) + '</td><td>' + e(dateFr(d.cree_le, true)) + '</td><td>' + pastille(d.statut) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---------------------------------------------------------------- liste
  function requeteFiltree(p, colonnes, compter) {
    var q = sb.from('demandes').select(colonnes, compter ? { count: 'exact' } : undefined);
    if (TYPES[p.type]) q = q.eq('type', p.type);
    if (STATUTS[p.statut]) q = q.eq('statut', p.statut);
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.du || '')) q = q.gte('cree_le', p.du + 'T00:00:00+01:00');
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.au || '')) q = q.lte('cree_le', p.au + 'T23:59:59+01:00');
    // Chaque mot doit se retrouver dans le nom, les prénoms, la référence ou le téléphone
    (p.q || '').split(/\s+/).map(function (m) { return m.replace(/[^\p{L}\p{N}+\-]/gu, ''); }).filter(Boolean).slice(0, 5).forEach(function (m) {
      q = q.or(['nom', 'prenoms', 'reference', 'telephone'].map(function (c) { return c + '.ilike.*' + m + '*'; }).join(','));
    });
    return q.order('cree_le', { ascending: false });
  }

  function ecranDemandes(p) {
    var page = Math.max(1, parseInt(p.page, 10) || 1), parPage = 25;
    return requeteFiltree(p, '*', true).range((page - 1) * parPage, page * parPage - 1).then(function (r) {
      if (r.error) throw r.error;
      var total = r.count || 0, pages = Math.max(1, Math.ceil(total / parPage));
      var h = '<h1>Demandes</h1><form class="filtres carte" id="f-filtres">' +
        '<label>Recherche<input name="q" value="' + e(p.q) + '" placeholder="Nom, prénom, référence, téléphone"></label>' +
        '<label>Démarche<select name="type">' + options(TYPES, p.type, 'Toutes') + '</select></label>' +
        '<label>Statut<select name="statut">' + options(STATUTS, p.statut, 'Tous') + '</select></label>' +
        '<label>Reçue du<input type="date" name="du" value="' + e(p.du) + '"></label>' +
        '<label>au<input type="date" name="au" value="' + e(p.au) + '"></label>' +
        '<div class="boutons"><button class="btn">Filtrer</button> <a href="#demandes">Effacer</a></div></form>' +
        '<div class="entete-liste"><p><b>' + total + '</b> demande(s)</p>' +
        (peut('exporter') ? '<button type="button" class="btn btn-clair" id="exporter">Exporter cette liste (Excel / CSV)</button>' : '') + '</div>' +
        tableau(r.data);
      if (pages > 1) {
        h += '<nav class="pagination">';
        for (var i = 1; i <= pages; i++) {
          h += i === page ? '<b>' + i + '</b>' : '<a href="#demandes?' + new URLSearchParams(Object.assign({}, p, { page: i })).toString() + '">' + i + '</a>';
        }
        h += '</nav>';
      }
      zone.innerHTML = h;
      var f = document.getElementById('f-filtres');
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        aller('demandes', { q: f.q.value.trim(), type: f.type.value, statut: f.statut.value, du: f.du.value, au: f.au.value });
      });
      var b = document.getElementById('exporter');
      if (b) b.addEventListener('click', function () { exporter(p, b); });
    });
  }

  function exporter(p, bouton) {
    bouton.disabled = true;
    requeteFiltree(p, '*', false).range(0, 9999).then(function (r) {
      if (r.error) throw r.error;
      var cel = function (v) {
        v = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // empêche Excel d'interpréter une formule
        return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      };
      var lignes = [['Référence', 'Démarche', 'Statut', 'Nom', 'Prénoms', 'Date de naissance', 'Téléphone', 'Courriel', 'Reçue le', 'Mis à jour le', 'Motif du rejet']]
        .concat(r.data.slice().reverse().map(function (d) {
          return [d.reference, TYPES[d.type], STATUTS[d.statut], d.nom, d.prenoms, dateFr(d.date_naissance), d.telephone, d.email,
            dateFr(d.cree_le, true), dateFr(d.maj_le, true), d.motif_rejet];
        }));
      var csv = '\uFEFF' + lignes.map(function (l) { return l.map(cel).join(';'); }).join('\r\n');
      var u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      var a = document.createElement('a');
      a.href = u; a.download = 'demandes-consulat-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
      var filtres = new URLSearchParams(Object.keys(p).reduce(function (o, k) { if (p[k] && k !== 'page') o[k] = p[k]; return o; }, {})).toString();
      return journaliser('export_csv', null, (r.data.length + ' ligne(s) ' + (filtres || 'toutes les demandes')).slice(0, 255));
    }).catch(function (x) { message(erreurLisible(x), 'erreur'); }).then(function () { bouton.disabled = false; });
  }

  // ---------------------------------------------------------------- dossier
  function fiche(d, pieces) {
    var en = d.langue === 'en';
    var h = '<div class="fiche"><div class="fiche-entete"><img src="../img/armoiries-tchad.png" alt="">' +
      '<div><strong>' + (en ? 'Republic of Chad' : 'République du Tchad') + '</strong><br>' + (en ? 'Unity – Work – Progress' : 'Unité – Travail – Progrès') + '<br>' +
      (en ? 'Consulate General of Chad in Douala' : 'Consulat général du Tchad à Douala') + '</div>' +
      '<div class="fiche-photo">' + (d.photo ? '<img id="photo-fiche" alt="Photo 4x4">' : '<span>Photo<br>4 × 4</span>') + '</div></div>' +
      '<h2>' + e(en ? TYPES_EN[d.type] : TYPES[d.type]) + '</h2>' +
      '<p class="fiche-ref">' + (en ? 'Reference: ' : 'Référence : ') + '<b>' + e(d.reference) + '</b> · ' + (en ? 'Sent online on ' : 'Envoyée en ligne le ') + e(dateFr(d.cree_le)) + '</p>';
    (d.sections || []).forEach(function (s) {
      if (!s.champs || !s.champs.length) return;
      var cel = function (c) {
        return c ? '<th>' + e(c.libelle) + '</th><td>' + (c.valeur !== '' ? e(c.valeur) : '<span class="vide">—</span>') + '</td>' : '<th></th><td></td>';
      };
      h += '<h3>' + e(s.titre) + '</h3><table>';
      for (var k = 0; k < s.champs.length; k += 2) h += '<tr>' + cel(s.champs[k]) + cel(s.champs[k + 1]) + '</tr>';
      h += '</table>';
    });
    if (pieces.length) {
      h += '<h3>' + (en ? 'Attached documents (originals to be shown at the Consulate)' : 'Pièces jointes (originaux à présenter au Consulat)') + '</h3><ul class="fiche-pieces">' +
        pieces.map(function (p) { return '<li><b>' + e(p.libelle) + '</b> : ' + e(p.nom_original) + ' (' + e(taille(p.taille)) + ')</li>'; }).join('') + '</ul>';
    }
    h += '<div class="fiche-signatures"><div>' + (en ? 'Applicant\'s signature' : 'Signature du demandeur') + '</div><div><b>' +
      (en ? 'For official use – Consulate General' : 'Cadre réservé au Consulat général') + '</b><br>' +
      (en ? 'Received on: ______________ by: ______________' : 'Reçu le : ______________ par : ______________') + '<br>' +
      (en ? 'Registration no.: ______________' : 'N° d\'enregistrement : ______________') + '<br><br>' + (en ? 'Signature and stamp' : 'Signature et cachet') + '</div></div></div>';
    return h;
  }
  function taille(o) { return o < 1048576 ? Math.max(1, Math.round(o / 1024)) + ' Ko' : (o / 1048576).toFixed(1).replace('.', ',') + ' Mo'; }

  function ecranDossier(p) {
    var id = parseInt(p.id, 10);
    return Promise.all([
      sb.from('demandes').select('*').eq('id', id).maybeSingle(),
      sb.from('pieces').select('*').eq('demande_id', id).order('id'),
      sb.from('historique').select('*, profils(nom)').eq('demande_id', id).order('id'),
      sb.from('notes').select('*, profils(nom)').eq('demande_id', id).order('id', { ascending: false })
    ]).then(function (r) {
      r.forEach(function (x) { if (x.error) throw x.error; });
      var d = r[0].data, pieces = r[1].data, histo = r[2].data, notes = r[3].data;
      if (!d) { zone.innerHTML = '<div class="alerte">Ce dossier n\'existe pas.</div>'; return; }
      journaliser('consultation_dossier', d.reference).catch(function () {});
      var suivants = TRANSITIONS[d.statut].filter(function (s) { return s !== 'rejetee' || peut('rejeter'); });
      var h = '<p class="fil pas-imprime"><a href="#demandes">← Demandes</a></p><div class="dossier"><div class="colonne-fiche">' +
        '<div class="actions pas-imprime"><button type="button" class="btn" id="imprimer">Imprimer la fiche</button>' +
        (d.photo ? '<button type="button" class="btn btn-clair" id="dl-photo">Télécharger la photo 4x4</button>' : '') + '</div>' + fiche(d, pieces) + '</div>' +
        '<aside class="colonne-suivi pas-imprime"><section class="carte"><h2>Statut</h2><p>' + pastille(d.statut) + '</p>' +
        (d.statut === 'rejetee' && d.motif_rejet ? '<p><b>Motif :</b> ' + e(d.motif_rejet) + '</p>' : '');
      if (suivants.length) {
        h += '<form id="f-statut" class="form-statut"><label for="nouveau">Passer à</label><select id="nouveau" required><option value="">Choisir…</option>' +
          suivants.map(function (s) { return '<option value="' + s + '">' + STATUTS[s] + '</option>'; }).join('') + '</select>' +
          '<label for="commentaire">Commentaire <small>(facultatif)</small></label><textarea id="commentaire" rows="2" maxlength="1000"></textarea>' +
          '<div class="zone-motif" hidden><label for="motif">Motif du rejet <small>(communiqué au demandeur sur la page de suivi)</small></label><textarea id="motif" rows="2" maxlength="500"></textarea></div>' +
          '<button class="btn">Enregistrer</button></form>';
      } else {
        h += '<p class="note">Dossier clos.</p>';
      }
      h += '</section><section class="carte"><h2>Demandeur</h2><p>' + e(String(d.nom).toUpperCase() + ' ' + d.prenoms) + '<br>Né(e) le ' + e(dateFr(d.date_naissance)) + '<br>' +
        (d.telephone ? 'Tél. : <a href="tel:' + e(d.telephone.replace(/[^\d+]/g, '')) + '">' + e(d.telephone) + '</a><br>' : '') +
        (d.email ? '<a href="mailto:' + e(d.email) + '">' + e(d.email) + '</a><br>' : '') +
        'Fiche remplie en ' + (d.langue === 'en' ? 'anglais' : 'français') + '</p></section>' +
        '<section class="carte"><h2>Pièces jointes (' + pieces.length + ')</h2>' + (pieces.length ? '' : '<p class="note">Aucune pièce jointe.</p>') + '<ul class="pieces">' +
        pieces.map(function (x) {
          return '<li><button type="button" class="lien-bouton" data-piece="' + x.id + '">' + e(x.nom_original) + '</button><small>' + e(x.libelle) + ' · ' + e(taille(x.taille)) + '</small></li>';
        }).join('') + '</ul></section>' +
        '<section class="carte"><h2>Notes internes</h2><p class="note">Visibles des seuls agents.</p><form id="f-note"><textarea id="texte-note" rows="2" required maxlength="2000" aria-label="Nouvelle note"></textarea>' +
        '<button class="btn btn-clair">Ajouter la note</button></form>' +
        notes.map(function (n) {
          return '<div class="note-interne"><p>' + e(n.texte).replace(/\n/g, '<br>') + '</p><small>' + e(n.profils ? n.profils.nom : '') + ', ' + e(dateFr(n.cree_le, true)) + '</small></div>';
        }).join('') + '</section>' +
        '<section class="carte"><h2>Historique</h2><ol class="historique">' +
        histo.map(function (x) {
          return '<li>' + pastille(x.nouveau) + ' <small>' + e(dateFr(x.cree_le, true)) + ' · ' + e(x.profils ? x.profils.nom : 'Demandeur (en ligne)') + '</small>' +
            (x.commentaire ? '<p>' + e(x.commentaire) + '</p>' : '') + '</li>';
        }).join('') + '</ol></section></aside></div>';
      zone.innerHTML = h;

      if (d.photo) {
        appelFonction('fichier', { photo: d.id }).then(function (j) { document.getElementById('photo-fiche').src = j.url; }).catch(function () {});
        document.getElementById('dl-photo').addEventListener('click', function () { telecharger({ photo: d.id, telecharger: true }); });
      }
      document.getElementById('imprimer').addEventListener('click', function () { window.print(); });
      zone.querySelectorAll('[data-piece]').forEach(function (b) {
        b.addEventListener('click', function () { telecharger({ piece: +b.dataset.piece, telecharger: true }); });
      });
      var fs = document.getElementById('f-statut');
      if (fs) {
        var sel = fs.querySelector('#nouveau'), zm = fs.querySelector('.zone-motif'), motif = fs.querySelector('#motif');
        sel.addEventListener('change', function () { zm.hidden = sel.value !== 'rejetee'; motif.required = sel.value === 'rejetee'; });
        fs.addEventListener('submit', function (ev) {
          ev.preventDefault();
          if (sel.value === 'rejetee' && !confirm('Confirmer le rejet de cette demande ? Le motif sera visible par le demandeur.')) return;
          fs.querySelector('button').disabled = true;
          sb.rpc('changer_statut', { p_id: d.id, p_nouveau: sel.value, p_commentaire: fs.commentaire.value || null, p_motif: motif.value || null }).then(function (x) {
            if (x.error) throw x.error;
            return ecranDossier(p).then(function () { message('Statut enregistré : ' + STATUTS[sel.value] + '.'); });
          }).catch(function (x) { fs.querySelector('button').disabled = false; message(erreurLisible(x), 'erreur'); });
        });
      }
      var fn = document.getElementById('f-note');
      fn.addEventListener('submit', function (ev) {
        ev.preventDefault();
        sb.rpc('ajouter_note', { p_id: d.id, p_texte: fn.querySelector('textarea').value }).then(function (x) {
          if (x.error) throw x.error;
          return ecranDossier(p).then(function () { message('Note ajoutée.'); });
        }).catch(function (x) { message(erreurLisible(x), 'erreur'); });
      });
    });
  }
  function telecharger(corps) {
    appelFonction('fichier', corps).then(function (j) {
      var a = document.createElement('a'); a.href = j.url; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(function (x) { message(erreurLisible(x), 'erreur'); });
  }

  // ---------------------------------------------------------------- journal
  function ecranJournal(p) {
    if (!peut('voir_journal')) { zone.innerHTML = '<div class="alerte">Votre rôle ne permet pas de consulter le journal.</div>'; return; }
    var page = Math.max(1, parseInt(p.page, 10) || 1);
    var q = sb.from('journal').select('*, profils(nom)', { count: 'exact' }).order('id', { ascending: false }).range((page - 1) * 50, page * 50 - 1);
    if (ACTIONS[p.action]) q = q.eq('action', p.action);
    return q.then(function (r) {
      if (r.error) throw r.error;
      var pages = Math.max(1, Math.ceil((r.count || 0) / 50));
      var h = '<h1>Journal des opérations</h1><p class="note">Connexions, consultations, changements de statut, téléchargements, exports et gestion des comptes. Le journal ne peut pas être modifié depuis l\'application.</p>' +
        '<form class="filtres carte" id="f-journal"><label>Opération<select name="action">' + options(ACTIONS, p.action, 'Toutes') + '</select></label>' +
        '<div class="boutons"><button class="btn">Filtrer</button></div></form>' +
        '<div class="defile"><table class="liste"><thead><tr><th>Date</th><th>Utilisateur</th><th>Opération</th><th>Dossier / cible</th><th>Détail</th></tr></thead><tbody>' +
        r.data.map(function (l) {
          return '<tr><td>' + e(dateFr(l.cree_le, true)) + '</td><td>' + e(l.profils ? l.profils.nom : '—') + '</td><td>' + e(ACTIONS[l.action] || l.action) + '</td>' +
            '<td>' + e(l.cible) + '</td><td>' + e(l.detail) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      if (pages > 1) {
        h += '<nav class="pagination">' + (page > 1 ? '<a href="#journal?action=' + e(p.action || '') + '&page=' + (page - 1) + '">← Plus récent</a>' : '') +
          '<span>Page ' + page + ' / ' + pages + '</span>' + (page < pages ? '<a href="#journal?action=' + e(p.action || '') + '&page=' + (page + 1) + '">Plus ancien →</a>' : '') + '</nav>';
      }
      zone.innerHTML = h;
      var f = document.getElementById('f-journal');
      f.addEventListener('submit', function (ev) { ev.preventDefault(); aller('journal', { action: f.action.value }); });
    });
  }

  // ---------------------------------------------------------------- comptes
  function ecranComptes() {
    if (!peut('gerer_comptes')) { zone.innerHTML = '<div class="alerte">Votre rôle ne permet pas de gérer les comptes.</div>'; return; }
    return sb.from('profils').select('*').order('actif', { ascending: false }).order('nom').then(function (r) {
      if (r.error) throw r.error;
      var h = '<h1>Comptes des agents</h1><div id="mdp-provisoire"></div><div class="defile"><table class="liste"><thead><tr><th>Nom</th><th>Identifiant</th><th>Rôle</th><th>État</th><th></th></tr></thead><tbody>' +
        r.data.map(function (c) {
          return '<tr' + (c.actif ? '' : ' class="inactif"') + '><td>' + e(c.nom) + '</td><td>' + e(c.identifiant) + '</td><td>' + e(ROLES[c.role] || c.role) + '</td>' +
            '<td>' + (c.actif ? 'Actif' : 'Désactivé') + '</td><td class="actions-ligne">' +
            (c.id === moi.id ? '<small>vous</small>' :
              '<button type="button" class="lien-bouton" data-op="reinitialiser" data-id="' + c.id + '">Réinitialiser le mot de passe</button> ' +
              '<button type="button" class="lien-bouton" data-op="' + (c.actif ? 'desactiver' : 'activer') + '" data-id="' + c.id + '">' + (c.actif ? 'Désactiver' : 'Activer') + '</button>') +
            '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<section class="carte etroite"><h2>Créer un compte</h2><form id="f-compte"><label for="c-nom">Nom et prénoms</label><input id="c-nom" required maxlength="120">' +
        '<label for="c-ident">Identifiant de connexion</label><input id="c-ident" required pattern="[a-z0-9._\\-]{3,60}" placeholder="ex. : a.mahamat">' +
        '<label for="c-role">Rôle</label><select id="c-role" required>' + options(ROLES, '', 'Choisir…') + '</select><button class="btn">Créer le compte</button></form>' +
        '<h3>Ce que chaque rôle peut faire</h3><ul class="note">' +
        '<li><b>Agent consulaire</b> : consulter les demandes, changer leur statut (sauf rejet), ajouter des notes, télécharger photos et pièces.</li>' +
        '<li><b>Chef de service</b> : comme l\'agent, plus rejeter une demande, exporter les listes, consulter le journal.</li>' +
        '<li><b>Consul général</b> : comme le chef de service, plus gérer les comptes.</li>' +
        '<li><b>Administrateur technique</b> : gérer les comptes et consulter le journal, sans accès aux dossiers.</li></ul></section>';
      zone.innerHTML = h;
      var montrer = function (j) {
        document.getElementById('mdp-provisoire').innerHTML = '<div class="info"><b>Mot de passe provisoire pour « ' + e(j.identifiant) + ' » : <code>' + e(j.mot_de_passe) + '</code></b><br>' +
          'Communiquez-le à l\'agent en main propre. Il ne sera plus affiché. L\'agent devra le changer à sa première connexion.</div>';
        window.scrollTo(0, 0);
      };
      zone.querySelectorAll('[data-op]').forEach(function (b) {
        b.addEventListener('click', function () {
          var op = b.dataset.op;
          if (op === 'desactiver' && !confirm('Désactiver ce compte ? L\'agent ne pourra plus se connecter.')) return;
          if (op === 'reinitialiser' && !confirm('Réinitialiser le mot de passe de ce compte ?')) return;
          appelFonction('comptes', { op: op, id: b.dataset.id }).then(function (j) {
            return ecranComptes().then(function () { if (j.mot_de_passe) montrer(j); else message(op === 'activer' ? 'Compte activé.' : 'Compte désactivé.'); });
          }).catch(function (x) { message(erreurLisible(x), 'erreur'); });
        });
      });
      var f = document.getElementById('f-compte');
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        appelFonction('comptes', { op: 'creer', nom: f.querySelector('#c-nom').value, identifiant: f.querySelector('#c-ident').value, role: f.querySelector('#c-role').value })
          .then(function (j) { return ecranComptes().then(function () { montrer(j); }); })
          .catch(function (x) { message(erreurLisible(x), 'erreur'); });
      });
    });
  }

  // ---------------------------------------------------------------- mon compte
  function ecranMonCompte() {
    zone.innerHTML = (moi.doit_changer ? '<div class="info">Choisissez un nouveau mot de passe avant de continuer.</div>' : '') +
      '<h1>Mon compte</h1><section class="carte etroite"><p>' + e(moi.nom) + ' · ' + e(ROLES[moi.role]) + '<br><small>Identifiant : ' + e(moi.identifiant) + '</small></p>' +
      '<h2>Changer le mot de passe</h2><div class="alerte" id="err" hidden></div><form id="f-mdp">' +
      '<label for="actuel">Mot de passe actuel</label><input id="actuel" type="password" required autocomplete="current-password">' +
      '<label for="nouveau-mdp">Nouveau mot de passe <small>(10 caractères minimum, lettres et chiffres)</small></label><input id="nouveau-mdp" type="password" required minlength="10" autocomplete="new-password">' +
      '<label for="confirmation">Confirmer le nouveau mot de passe</label><input id="confirmation" type="password" required minlength="10" autocomplete="new-password">' +
      '<button class="btn">Enregistrer</button></form></section>';
    var f = document.getElementById('f-mdp'), err = document.getElementById('err');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var actuel = f.actuel.value, nouveau = f.querySelector('#nouveau-mdp').value;
      var pb = nouveau !== f.confirmation.value ? 'Les deux saisies du nouveau mot de passe sont différentes.' :
        nouveau === actuel ? 'Le nouveau mot de passe doit être différent de l\'actuel.' :
        nouveau.length < 10 || !/[A-Za-z]/.test(nouveau) || !/\d/.test(nouveau) ? 'Le mot de passe doit compter au moins 10 caractères, avec des lettres et des chiffres.' : null;
      if (pb) { err.textContent = pb; err.hidden = false; return; }
      // Vérifie d'abord le mot de passe actuel
      sb.auth.signInWithPassword({ email: moi.identifiant + '@' + DOMAINE, password: actuel }).then(function (r) {
        if (r.error) throw { message: 'Le mot de passe actuel est incorrect.' };
        return sb.auth.updateUser({ password: nouveau });
      }).then(function (r) {
        if (r.error) throw r.error;
        return sb.rpc('mot_de_passe_change');
      }).then(function () {
        moi.doit_changer = false;
        aller(peut('voir_demandes') ? 'accueil' : 'comptes');
        setTimeout(function () { message('Mot de passe changé.'); }, 300);
      }).catch(function (x) { err.textContent = erreurLisible(x); err.hidden = false; });
    });
  }

  // ---------------------------------------------------------------- démarrage
  chargerProfil().then(function (p) { moi = p; activite(); afficher(); }).catch(function () { ecranConnexion(); });
})();
