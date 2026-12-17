// Petits comportements de l'espace agents (aucune donnée n'est envoyée ailleurs)
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-imprimer]').forEach(function (b) {
    b.addEventListener('click', function () { window.print(); });
  });

  // Le motif n'est demandé que pour un rejet
  document.querySelectorAll('select[data-motif]').forEach(function (sel) {
    var zone = sel.form.querySelector('.zone-motif');
    var motif = zone.querySelector('textarea');
    sel.addEventListener('change', function () {
      var rejet = sel.value === 'rejetee';
      zone.hidden = !rejet;
      motif.required = rejet;
    });
    sel.form.addEventListener('submit', function (e) {
      if (sel.value === 'rejetee' && !confirm('Confirmer le rejet de cette demande ? Le motif sera visible par le demandeur.')) e.preventDefault();
    });
  });

  document.querySelectorAll('button[value="desactiver"], button[value="reinitialiser"]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      var q = b.value === 'desactiver' ? 'Désactiver ce compte ? L\'agent ne pourra plus se connecter.' : 'Réinitialiser le mot de passe de ce compte ?';
      if (!confirm(q)) e.preventDefault();
    });
  });

  // Page publique de suivi
  var f = document.getElementById('form-suivi');
  if (f) {
    var res = document.getElementById('resultat');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var en = document.documentElement.lang === 'en';
      res.innerHTML = '<p class="note">' + (en ? 'Searching…' : 'Recherche…') + '</p>';
      fetch('api.php?action=suivre', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: f.reference.value.trim(), naissance: f.naissance.value, langue: en ? 'en' : 'fr' })
      }).then(function (r) { return r.json(); }).then(function (j) {
        res.textContent = '';
        if (!j.ok) {
          var a = document.createElement('div'); a.className = 'alerte'; a.textContent = en ? (j.error || j.erreur) : j.erreur;
          res.appendChild(a); return;
        }
        var c = document.createElement('div'); c.className = 'carte';
        var t = document.createElement('p'); t.textContent = j.type + ' · ';
        var s = document.createElement('span'); s.className = 'statut s-' + j.statut; s.textContent = j.libelle; t.appendChild(s);
        var m = document.createElement('p'); m.textContent = j.message;
        var d = document.createElement('p'); d.className = 'note'; d.textContent = (en ? 'Last update: ' : 'Dernière mise à jour : ') + j.maj_le;
        c.appendChild(t); c.appendChild(m); c.appendChild(d); res.appendChild(c);
      }).catch(function () {
        res.innerHTML = '<div class="alerte">' + (en ? 'Connection error. Please try again.' : 'Erreur de connexion. Réessayez.') + '</div>';
      });
    });
  }
});
