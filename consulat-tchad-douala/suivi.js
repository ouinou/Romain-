// Page « Suivre ma demande » : interroge l'application des demandes (référence + date de naissance)
(function () {
  var APP = window.CGTD_APP || {};
  var f = document.getElementById('form-suivi'), res = document.getElementById('resultat-suivi');
  if (!f) return;
  var en = function () { return document.documentElement.lang === 'en'; };
  var ref = new URLSearchParams(location.search).get('ref');
  if (ref) f.reference.value = ref.replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
  function boite(cls, texte) {
    var d = document.createElement('div'); d.className = 'etat-envoi ' + cls; d.textContent = texte; return d;
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    res.textContent = '';
    if (!APP.api) { res.appendChild(boite('echec', en() ? 'Online tracking is not available yet.' : 'Le suivi en ligne n\'est pas encore disponible.')); return; }
    res.appendChild(boite('', en() ? 'Searching…' : 'Recherche…'));
    fetch(APP.api + '?action=suivre', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: f.reference.value.trim(), naissance: f.naissance.value, langue: en() ? 'en' : 'fr' })
    }).then(function (r) { return r.json(); }).then(function (j) {
      res.textContent = '';
      if (!j.ok) { res.appendChild(boite('echec', en() ? (j.error || j.erreur) : j.erreur)); return; }
      var b = boite('reussi', '');
      var t = document.createElement('b'); t.textContent = j.type + ' · ' + j.libelle;
      var m = document.createElement('p'); m.textContent = j.message; m.style.margin = '6px 0';
      var d = document.createElement('small'); d.textContent = (en() ? 'Last update: ' : 'Dernière mise à jour : ') + j.maj_le;
      b.appendChild(t); b.appendChild(m); b.appendChild(d); res.appendChild(b);
    }).catch(function () {
      res.textContent = '';
      res.appendChild(boite('echec', en() ? 'Connection error. Please try again.' : 'Erreur de connexion. Réessayez.'));
    });
  });
})();
