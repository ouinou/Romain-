// Formulaires du Consulat général : fiche imprimable, photo 4x4, pièces jointes,
// export du dossier (.json) et registre des agents.
// Rien n'est envoyé par internet, sauf si l'application des demandes est configurée
// (config-app.js) et que la personne clique sur « Envoyer ma demande au Consulat ».
(function () {
  var MAX_FICHIER = 5 * 1024 * 1024; // 5 Mo par pièce jointe
  var PHOTO_PX = 472;                // 4 cm à 300 ppp

  function L() { return document.documentElement.lang === 'en' ? 'en' : 'fr'; }
  function T(fr, en) { return L() === 'en' ? en : fr; }
  function visible(el) {
    if (!el) return '';
    var s = el.querySelector('[data-l="' + L() + '"]');
    return (s || el).textContent.replace(/\s+/g, ' ').replace(/\s*\*$/, '').trim();
  }
  function echap(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function nomFichier(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '');
  }
  function telecharger(nom, url) {
    var a = document.createElement('a');
    a.href = url; a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function taille(o) {
    return o < 1024 * 1024 ? Math.round(o / 1024) + ' Ko' : (o / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  }

  // ---- Codes de visa et options bilingues -------------------------------
  function infoCode(cle) {
    var c = (window.CGTD_CODES || {})[cle] || {};
    return {
      code: c.code || T('à compléter', 'to be confirmed'),
      service: c['service_' + L()] || T('à compléter', 'to be confirmed'),
      manque: !c.code
    };
  }
  function majTextes() {
    document.querySelectorAll('option[data-fr]').forEach(function (o) {
      var t = o.dataset[L()] || o.dataset.fr;
      if (o.dataset.code) t += ' – code ' + infoCode(o.dataset.code).code;
      o.textContent = t;
    });
    document.querySelectorAll('[data-code]:not(option)').forEach(function (el) {
      var i = infoCode(el.dataset.code);
      el.textContent = el.dataset.champ === 'service' ? i.service : i.code;
      el.classList.toggle('a-completer', i.manque || (el.dataset.champ === 'service' && i.service === T('à compléter', 'to be confirmed')));
    });
  }
  new MutationObserver(majTextes).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  majTextes();

  // ---- Arrondissements et quartiers de Douala : listes déroulantes liées ----
  var AUTRE = '__autre';
  function option(sel, val, fr, en) {
    var o = document.createElement('option');
    o.value = val;
    if (en) { o.dataset.fr = fr; o.dataset.en = en; }
    o.textContent = fr;
    sel.appendChild(o);
  }
  document.querySelectorAll('select[data-arr]').forEach(function (arr) {
    var liste = window.CGTD_DOUALA || {};
    var q = document.querySelector('select[data-quartier-de="' + arr.id + '"]');
    var prec = document.querySelector('[data-precision-de="' + arr.id + '"]');
    var precIn = prec.querySelector('input');
    Object.keys(liste).forEach(function (k) { option(arr, k, k); });
    option(arr, AUTRE, 'Autre ville (préciser)', 'Other town (specify)');
    function majPrecision() {
      var besoin = arr.value === AUTRE || q.value === AUTRE;
      prec.hidden = !besoin;
      precIn.required = besoin;
      if (!besoin) precIn.value = '';
    }
    arr.addEventListener('change', function () {
      q.innerHTML = '';
      if (!arr.value) option(q, '', "Choisir d'abord l'arrondissement", 'First choose the district');
      else if (arr.value === AUTRE) option(q, '', 'Sans objet', 'Not applicable');
      else {
        option(q, '', 'Choisir…', 'Choose…');
        (liste[arr.value] || []).slice().sort(function (a, b) { return a.localeCompare(b, 'fr'); })
          .forEach(function (n) { option(q, n, n); });
        option(q, AUTRE, 'Autre quartier (préciser)', 'Other neighbourhood (specify)');
      }
      q.disabled = arr.value === AUTRE;
      q.required = arr.value !== AUTRE;
      majTextes();
      majPrecision();
    });
    q.addEventListener('change', majPrecision);
  });
  majTextes();

  // ---- Photo 4x4 : recadrage carré, 472 x 472 px --------------------------
  function preparerPhoto(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = function () {
        var c = Math.min(img.width, img.height);
        var sx = (img.width - c) / 2, sy = (img.height - c) * 0.3; // garde le haut du visage
        var cv = document.createElement('canvas');
        cv.width = cv.height = PHOTO_PX;
        var g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, PHOTO_PX, PHOTO_PX);
        g.drawImage(img, sx, sy, c, c, 0, 0, PHOTO_PX, PHOTO_PX);
        URL.revokeObjectURL(url);
        ok(cv.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(); };
      img.src = url;
    });
  }
  function lireFichier(f) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok({ nom: f.name, type: f.type, taille: f.size, data: r.result }); };
      r.onerror = ko;
      r.readAsDataURL(f);
    });
  }

  // ---- Fiche imprimable (utilisée par les demandeurs et par les agents) ----
  function rendreFiche(d, zone, pourAgent) {
    var titre = d.titre[d.langue] || d.titre.fr;
    var h = '<div class="fiche">';
    h += '<div class="fiche-entete"><img src="img/armoiries-tchad.png" alt="">' +
      '<div><strong>' + (d.langue === 'en' ? 'Republic of Chad' : 'République du Tchad') + '</strong><br>' +
      (d.langue === 'en' ? 'Unity – Work – Progress' : 'Unité – Travail – Progrès') + '<br>' +
      (d.langue === 'en' ? 'Consulate General of Chad in Douala' : 'Consulat général du Tchad à Douala') + '</div>' +
      '<div class="fiche-photo">' + (d.photo ? '<img src="' + d.photo + '" alt="Photo 4x4">' :
        '<span>' + (d.langue === 'en' ? 'Photo<br>4 × 4' : 'Photo<br>4 × 4') + '</span>') + '</div></div>';
    h += '<h2>' + echap(titre) + '</h2>';
    h += '<p class="fiche-ref">' + (d.langue === 'en' ? 'Reference: ' : 'Référence : ') + '<b>' + echap(d.reference) + '</b> · ' +
      (d.langue === 'en' ? 'Filled in on ' : 'Remplie le ') + new Date(d.date).toLocaleDateString(d.langue === 'en' ? 'en-GB' : 'fr-FR') + '</p>';
    h += '<p class="fiche-avis">' + (d.langue === 'en'
      ? 'This form is not valid until the applicant has appeared in person at the Consulate General with the original documents. The application is registered only after this visit.'
      : 'Cette fiche n\'a de valeur qu\'après le passage en personne du demandeur au Consulat général, avec les pièces originales. Le dossier n\'est enregistré qu\'après ce passage.') + '</p>';
    d.sections.forEach(function (s) {
      if (!s.champs.length) return;
      h += '<h3>' + echap(s.titre) + '</h3><table>';
      var cel = function (c) { return c ? '<th>' + echap(c.libelle) + '</th><td>' + (c.valeur ? echap(c.valeur) : '<span class="vide">—</span>') + '</td>' : '<th></th><td></td>'; };
      for (var k = 0; k < s.champs.length; k += 2) h += '<tr>' + cel(s.champs[k]) + cel(s.champs[k + 1]) + '</tr>';
      h += '</table>';
    });
    if (d.pieces.length) {
      h += '<h3>' + (d.langue === 'en' ? 'Attached documents (originals to be shown at the Consulate)' : 'Pièces jointes (originaux à présenter au Consulat)') + '</h3><ul class="fiche-pieces">';
      d.pieces.forEach(function (p, i) {
        h += '<li><b>' + echap(p.libelle) + '</b> : ' + echap(p.nom) + ' (' + taille(p.taille) + ')' +
          (pourAgent ? ' <button type="button" class="lien-bouton pas-imprime" data-piece="' + i + '">' + T('Télécharger', 'Download') + '</button>' : '') + '</li>';
      });
      h += '</ul>';
    }
    h += '<div class="fiche-signatures"><div>' + (d.langue === 'en' ? 'Applicant\'s signature' : 'Signature du demandeur') +
      '</div><div><b>' + (d.langue === 'en' ? 'For official use – Consulate General' : 'Cadre réservé au Consulat général') + '</b><br>' +
      (d.langue === 'en' ? 'Received on: ______________ by: ______________' : 'Reçu le : ______________ par : ______________') + '<br>' +
      (d.langue === 'en' ? 'Registration no.: ______________' : 'N° d\'enregistrement : ______________') + '<br><br>' +
      (d.langue === 'en' ? 'Signature and stamp' : 'Signature et cachet') + '</div></div>';
    h += '</div>';
    zone.querySelector('.contenu-fiche').innerHTML = h;
    zone.querySelectorAll('[data-piece]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = d.pieces[+b.dataset.piece];
        telecharger(nomFichier(d.reference) + '_' + p.nom, p.data);
      });
    });
  }
  function imprimer() {
    document.body.classList.add('impression');
    window.print();
    setTimeout(function () { document.body.classList.remove('impression'); }, 500);
  }
  function baseNom(d) {
    var n = d.donnees.nom || d.donnees.enfant_nom || '', p = d.donnees.prenoms || d.donnees.enfant_prenoms || '';
    return nomFichier([d.reference, n, p].filter(Boolean).join('_'));
  }

  // ---- Formulaires des demandeurs ----------------------------------------
  document.querySelectorAll('form.demarche').forEach(function (form) {
    var zone = document.getElementById('zone-fiche');
    var photo = null, pieces = {}, dossier = null, envoye = null;
    var APP = window.CGTD_APP || {};
    var envoi = zone && APP.api ? zone.querySelector('[data-action="envoyer"]') : null;
    var etat = zone ? zone.querySelector('.etat-envoi') : null;
    if (APP.api && APP.demo && envoi) {
      var avis = document.createElement('p'); avis.className = 'avis-demo';
      avis.innerHTML = '<span data-l="fr"' + (L() === 'en' ? ' hidden' : '') + '>Site de démonstration : n\'envoyez pas de vraies informations personnelles.</span>' +
        '<span data-l="en"' + (L() === 'en' ? '' : ' hidden') + '>Demonstration site: do not send real personal information.</span>';
      envoi.parentNode.insertBefore(avis, envoi);
    }
    if (APP.api) {
      document.querySelectorAll('.sans-envoi').forEach(function (x) { x.hidden = true; });
      document.querySelectorAll('.avec-envoi').forEach(function (x) { x.hidden = false; });
    }

    form.querySelectorAll('input[data-photo]').forEach(function (inp) {
      var apercu = form.querySelector('.apercu-photo');
      inp.addEventListener('change', function () {
        photo = null; apercu.hidden = true;
        var f = inp.files[0];
        if (!f) return;
        preparerPhoto(f).then(function (url) {
          photo = url; apercu.src = url; apercu.hidden = false;
        }).catch(function () {
          inp.value = '';
          alert(T('Cette image ne peut pas être lue. Choisissez une photo JPEG ou PNG.', 'This image cannot be read. Please choose a JPEG or PNG photo.'));
        });
      });
    });

    form.querySelectorAll('input[data-pieces]').forEach(function (inp) {
      var liste = inp.parentNode.querySelector('.liste-pieces');
      inp.addEventListener('change', function () {
        var trop = [].filter.call(inp.files, function (f) { return f.size > MAX_FICHIER; });
        if (trop.length) {
          alert(T('Chaque fichier doit peser moins de 5 Mo. Fichier trop lourd : ', 'Each file must be under 5 MB. File too large: ') + trop.map(function (f) { return f.name; }).join(', '));
          inp.value = ''; liste.innerHTML = ''; delete pieces[inp.name]; return;
        }
        Promise.all([].map.call(inp.files, lireFichier)).then(function (r) {
          pieces[inp.name] = r;
          liste.innerHTML = r.map(function (p) { return '<li>' + echap(p.nom) + ' · ' + taille(p.taille) + '</li>'; }).join('');
        });
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('input[data-photo][required]') && !photo) {
        alert(T('Ajoutez votre photo 4x4.', 'Please add your 4x4 photo.')); return;
      }
      var j = new Date(), aa = j.toISOString().slice(0, 10).replace(/-/g, '');
      var alea = Math.random().toString(36).slice(2, 6).toUpperCase();
      dossier = {
        format: 'cgtd-demarche-1',
        type: form.dataset.type,
        titre: { fr: form.dataset.titreFr, en: form.dataset.titreEn },
        reference: 'CGTD-' + form.dataset.type + '-' + aa + '-' + alea,
        date: j.toISOString(),
        langue: L(),
        sections: [], donnees: {}, brut: {}, photo: photo, pieces: []
      };
      form.querySelectorAll('fieldset').forEach(function (fs) {
        var s = { titre: visible(fs.querySelector('legend')), champs: [] };
        fs.querySelectorAll('.champ').forEach(function (ch) {
          if (ch.hidden) return;
          var el = ch.querySelector('input,select,textarea');
          if (!el || el.type === 'file') return;
          var v = el.tagName === 'SELECT' ? (el.value ? el.options[el.selectedIndex].textContent : '') : el.value.trim();
          if (el.type === 'date') dossier.brut[el.name] = el.value;
          if (el.type === 'date' && v) v = new Date(v + 'T12:00').toLocaleDateString(L() === 'en' ? 'en-GB' : 'fr-FR');
          dossier.donnees[el.name] = v;
          s.champs.push({ libelle: visible(ch.querySelector('label')), valeur: v });
        });
        fs.querySelectorAll('input[data-pieces]').forEach(function (inp) {
          (pieces[inp.name] || []).forEach(function (p) {
            dossier.pieces.push({ libelle: visible(inp.closest('.champ').querySelector('label')), nom: p.nom, type: p.type, taille: p.taille, data: p.data });
          });
        });
        dossier.sections.push(s);
      });
      rendreFiche(dossier, zone, false);
      zone.querySelector('[data-action="photo"]').hidden = !photo;
      if (envoi) { envoi.hidden = false; envoi.disabled = false; etat.hidden = true; etat.innerHTML = ''; }
      envoye = null;
      form.hidden = true;
      document.querySelectorAll('.cache-apres-envoi').forEach(function (x) { x.hidden = true; });
      zone.hidden = false;
      zone.scrollIntoView({ behavior: 'smooth' });
    });

    if (!zone) return;
    zone.querySelector('[data-action="imprimer"]').addEventListener('click', imprimer);
    zone.querySelector('[data-action="photo"]').addEventListener('click', function () {
      if (dossier && dossier.photo) telecharger(baseNom(dossier) + '_photo-4x4.jpg', dossier.photo);
    });
    zone.querySelector('[data-action="dossier"]').addEventListener('click', function () {
      var b = new Blob([JSON.stringify(dossier)], { type: 'application/json' });
      var u = URL.createObjectURL(b);
      telecharger(baseNom(dossier) + '.json', u);
      setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    });
    if (envoi) envoi.addEventListener('click', function () {
      if (!dossier || envoye) return;
      envoi.disabled = true;
      etat.hidden = false;
      etat.className = 'etat-envoi';
      etat.textContent = T('Envoi en cours… Ne fermez pas la page.', 'Sending… Do not close the page.');
      var corps = Object.assign({}, dossier, { site_web: '' });
      fetch(APP.api + '?action=deposer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps)
      }).then(function (r) {
        return r.json().catch(function () { return { ok: false }; });
      }).then(function (j) {
        if (!j.ok) throw j;
        envoye = j.reference;
        dossier.reference = j.reference;
        rendreFiche(dossier, zone, false);
        envoi.hidden = true;
        etat.className = 'etat-envoi reussi';
        var lien = APP.suivi ? APP.suivi + '?ref=' + encodeURIComponent(j.reference) + (L() === 'en' ? '&lang=en' : '') : '';
        etat.innerHTML = '<b>' + T('Demande envoyée. Votre référence : ', 'Application sent. Your reference: ') + echap(j.reference) + '</b><br>' +
          T('La référence figure maintenant sur la fiche. Imprimez-la et apportez-la au Consulat général avec les pièces originales : la demande n\'est enregistrée qu\'après ce passage.',
            'The reference now appears on the form. Print it and bring it to the Consulate General with the original documents: the application is registered only after this visit.') +
          (lien ? '<br><a href="' + echap(lien) + '" target="_blank" rel="noopener">' + T('Suivre ma demande', 'Track my application') + '</a>' : '');
      }).catch(function (j) {
        envoi.disabled = false;
        etat.className = 'etat-envoi echec';
        var m = j && (L() === 'en' ? (j.error || j.erreur) : j.erreur);
        etat.textContent = m || T('La demande n\'a pas pu être envoyée (connexion ou serveur). Réessayez, ou imprimez la fiche et apportez-la au Consulat.',
          'The application could not be sent (connection or server). Try again, or print the form and bring it to the Consulate.');
      });
    });
    zone.querySelector('[data-action="modifier"]').addEventListener('click', function () {
      if (envoye && !confirm(T('Cette demande a déjà été envoyée (référence ' + envoye + '). Si vous la modifiez et l\'envoyez de nouveau, une seconde demande sera créée. Continuer ?',
        'This application has already been sent (reference ' + envoye + '). If you edit and send it again, a second application will be created. Continue?'))) return;
      zone.hidden = true; form.hidden = false;
      document.querySelectorAll('.cache-apres-envoi').forEach(function (x) { x.hidden = false; });
      form.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // ---- Registre des agents (prototype) ----------------------------------
  var registre = document.getElementById('registre');
  if (registre) {
    var dossiers = [];
    var corps = registre.querySelector('tbody');
    var zoneA = document.getElementById('zone-fiche');
    function dessiner() {
      registre.querySelector('.vide-registre').hidden = dossiers.length > 0;
      registre.querySelector('table').hidden = !dossiers.length;
      registre.querySelector('[data-action="csv"]').disabled = !dossiers.length;
      registre.querySelector('[data-action="photos"]').disabled = !dossiers.some(function (d) { return d.photo; });
      corps.innerHTML = dossiers.map(function (d, i) {
        var n = d.donnees.nom || d.donnees.enfant_nom || '', p = d.donnees.prenoms || d.donnees.enfant_prenoms || '';
        return '<tr><td>' + echap(d.reference) + '</td><td>' + echap(d.titre[L()] || d.titre.fr) + '</td><td>' +
          new Date(d.date).toLocaleDateString(L() === 'en' ? 'en-GB' : 'fr-FR') + '</td><td>' + echap(n + ' ' + p) + '</td><td>' +
          echap(d.donnees.telephone || d.donnees.declarant_tel || '') + '</td><td>' + d.pieces.length + '</td>' +
          '<td><button type="button" class="lien-bouton" data-voir="' + i + '">' + T('Voir la fiche', 'View form') + '</button>' +
          (d.photo ? ' <button type="button" class="lien-bouton" data-photo="' + i + '">' + T('Photo', 'Photo') + '</button>' : '') + '</td></tr>';
      }).join('');
      corps.querySelectorAll('[data-voir]').forEach(function (b) {
        b.addEventListener('click', function () {
          rendreFiche(dossiers[+b.dataset.voir], zoneA, true);
          zoneA.hidden = false; zoneA.scrollIntoView({ behavior: 'smooth' });
        });
      });
      corps.querySelectorAll('[data-photo]').forEach(function (b) {
        b.addEventListener('click', function () {
          var d = dossiers[+b.dataset.photo];
          telecharger(baseNom(d) + '_photo-4x4.jpg', d.photo);
        });
      });
    }
    registre.querySelector('input[type=file]').addEventListener('change', function (e) {
      Promise.all([].map.call(e.target.files, function (f) {
        return f.text().then(function (t) {
          try {
            var d = JSON.parse(t);
            if (d.format !== 'cgtd-demarche-1') throw 0;
            return d;
          } catch (x) { alert(T('Fichier non reconnu : ', 'File not recognised: ') + f.name); return null; }
        });
      })).then(function (r) {
        r.forEach(function (d) {
          if (d && !dossiers.some(function (x) { return x.reference === d.reference; })) dossiers.push(d);
        });
        e.target.value = '';
        dessiner();
      });
    });
    registre.querySelector('[data-action="csv"]').addEventListener('click', function () {
      var cles = ['reference', 'type', 'date'];
      dossiers.forEach(function (d) { Object.keys(d.donnees).forEach(function (k) { if (cles.indexOf(k) < 0) cles.push(k); }); });
      var cel = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      var lignes = [cles.map(cel).join(';')].concat(dossiers.map(function (d) {
        return cles.map(function (k) { return cel(k === 'reference' || k === 'type' || k === 'date' ? d[k] : d.donnees[k]); }).join(';');
      }));
      var u = URL.createObjectURL(new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv' }));
      telecharger('registre-demarches-' + new Date().toISOString().slice(0, 10) + '.csv', u);
      setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    });
    registre.querySelector('[data-action="photos"]').addEventListener('click', function () {
      dossiers.filter(function (d) { return d.photo; }).forEach(function (d, i) {
        setTimeout(function () { telecharger(baseNom(d) + '_photo-4x4.jpg', d.photo); }, i * 400);
      });
    });
    if (zoneA) zoneA.querySelector('[data-action="imprimer"]').addEventListener('click', imprimer);
    dessiner();
  }
})();
