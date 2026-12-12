// Bascule français / anglais : chaque texte existe en deux versions,
// marquées lang="fr" et lang="en" ; on masque celle qui n'est pas choisie.
(function () {
  var CLE = 'cgtd-langue';
  function appliquer(langue) {
    document.documentElement.lang = langue;
    document.querySelectorAll('[data-l]').forEach(function (el) {
      el.hidden = el.getAttribute('data-l') !== langue;
    });
    document.querySelectorAll('.langues button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.langue === langue ? 'true' : 'false');
    });
    try { localStorage.setItem(CLE, langue); } catch (e) {}
  }
  var choisie = 'fr';
  try { choisie = localStorage.getItem(CLE) || 'fr'; } catch (e) {}
  appliquer(choisie);
  document.querySelectorAll('.langues button').forEach(function (b) {
    b.addEventListener('click', function () { appliquer(b.dataset.langue); });
  });

  var bouton = document.querySelector('.menu-bouton');
  var nav = document.querySelector('.nav');
  if (bouton && nav) {
    bouton.addEventListener('click', function () {
      var ouvert = nav.classList.toggle('ouvert');
      bouton.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { nav.classList.remove('ouvert'); });
    });
  }
})();
