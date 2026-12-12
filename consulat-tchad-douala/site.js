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

// Animations : les blocs apparaissent en glissant quand ils entrent à l'écran.
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('anim');
  var cibles = document.querySelectorAll(
    'section h2, .chapeau, .carte, .carte-actu, .etapes li, .avis, .evenement > h3, .galerie figure, .consul, .infos li, .document > div, .sommaire'
  );
  var obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (e.isIntersecting) {
        var el = e.target;
        el.classList.add('visible'); obs.unobserve(el);
        // une fois apparu, l'élément réagit au survol sans délai
        setTimeout(function () { el.style.transitionDelay = ''; }, 1200);
      }
    });
  }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 });
  cibles.forEach(function (el, i) {
    el.classList.add('apparait');
    // léger décalage entre éléments voisins d'une même grille
    var rang = Array.prototype.indexOf.call(el.parentNode.children, el);
    el.style.transitionDelay = Math.min(rang, 5) * 70 + 'ms';
    obs.observe(el);
  });
})();
