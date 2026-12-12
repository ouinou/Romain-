// RAHA TRANSPORT : menu sur téléphone, ombre de l'en-tête, apparition des sections au défilement.
document.documentElement.classList.add('js');

const bouton = document.querySelector('.bouton-menu');
const menu = document.getElementById('menu');
if (bouton && menu) {
  bouton.addEventListener('click', () => {
    const ouvert = menu.classList.toggle('ouvert');
    bouton.setAttribute('aria-expanded', String(ouvert));
    bouton.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
  });
}

const entete = document.querySelector('.entete');
const surDefilement = () => entete && entete.classList.toggle('defile', window.scrollY > 10);
window.addEventListener('scroll', surDefilement, { passive: true });
surDefilement();

// Éléments qui apparaissent quand ils entrent à l'écran
const cibles = document.querySelectorAll('.entete-section, .metier, .deux-colonnes > *, .engagement, .region, .metier-detail, .bloc, .bandeau-image .conteneur, .titre-couverture, .encadre');
cibles.forEach((el, i) => { el.classList.add('apparait'); el.style.transitionDelay = `${(i % 4) * 80}ms`; });
if ('IntersectionObserver' in window) {
  const obs = new IntersectionObserver((entrees) => {
    entrees.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  cibles.forEach((el) => obs.observe(el));
} else {
  cibles.forEach((el) => el.classList.add('visible'));
}

document.querySelectorAll('[data-annee]').forEach((el) => { el.textContent = new Date().getFullYear(); });
