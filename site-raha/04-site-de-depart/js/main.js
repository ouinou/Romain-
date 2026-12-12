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

// Formulaire de contact : le service choisi décide de l'adresse destinataire.
// Le site n'a pas de serveur : la messagerie du visiteur s'ouvre avec le message prêt à partir.
const form = document.getElementById('contact');
if (form) {
  const domaine = form.dataset.domaine;
  const erreur = form.querySelector('.erreur');
  const confirmation = form.querySelector('.confirmation');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    confirmation.hidden = true;
    const champs = [...form.querySelectorAll('[required]')];
    champs.forEach((c) => c.setAttribute('aria-invalid', String(!c.checkValidity())));
    const invalide = champs.find((c) => !c.checkValidity());
    if (invalide) {
      erreur.hidden = false;
      erreur.textContent = invalide.id === 'service'
        ? 'Choisissez le service concerné par votre demande.'
        : 'Merci de remplir les champs obligatoires (adresse e-mail valide).';
      invalide.focus();
      return;
    }
    erreur.hidden = true;
    const v = (n) => form.elements[n].value.trim();
    const service = form.elements.service;
    const adresse = `${service.value}@${domaine}`;
    const libelle = service.options[service.selectedIndex].text;
    const corps = [
      `Service : ${libelle}`, '',
      v('message'), '',
      '---',
      `${v('nom')}${v('societe') ? ` · ${v('societe')}` : ''}`,
      `Tél. : ${v('telephone')}`,
      `E-mail : ${v('email')}`,
    ].join('\n');
    const lien = `mailto:${adresse}?subject=${encodeURIComponent(`[Site web] ${v('objet')}`)}&body=${encodeURIComponent(corps)}`;
    confirmation.hidden = false;
    confirmation.innerHTML = '';
    const p1 = document.createElement('p'); p1.textContent = `Votre messagerie s'ouvre avec le message adressé à : ${libelle} (${adresse}). Vérifiez-le, puis envoyez-le.`;
    const p2 = document.createElement('p'); p2.textContent = 'Si rien ne s’ouvre, écrivez directement à cette adresse : ';
    const a = document.createElement('a'); a.href = lien; a.textContent = adresse; p2.appendChild(a);
    confirmation.append(p1, p2);
    window.location.href = lien;
  });
}
