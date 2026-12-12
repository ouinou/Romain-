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

// Formulaire de contact : le service choisi décide de la destination.
// Envoi direct par Formspree (un formulaire par service, voir js/formspree.js).
// Sans identifiant Formspree, ou si l'envoi échoue, la messagerie du visiteur s'ouvre
// avec le message prêt, adressé au bon service : aucune demande n'est perdue.
const form = document.getElementById('contact');
if (form) {
  const domaine = form.dataset.domaine;
  const erreur = form.querySelector('.erreur');
  const confirmation = form.querySelector('.confirmation');
  const bouton = form.querySelector('.btn-envoyer');
  const ids = window.RAHA_FORMSPREE || {};
  const message = (lignes, lien, adresse) => {
    confirmation.hidden = false;
    confirmation.innerHTML = '';
    lignes.forEach((t) => { const p = document.createElement('p'); p.textContent = t; confirmation.appendChild(p); });
    if (lien) {
      const p = document.createElement('p'); p.textContent = 'Vous pouvez aussi écrire directement à : ';
      const a = document.createElement('a'); a.href = lien; a.textContent = adresse; p.appendChild(a); confirmation.appendChild(p);
    }
  };
  form.addEventListener('submit', async (e) => {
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
    if (form.elements._gotcha && form.elements._gotcha.value) return; // robot : on n'envoie rien
    const v = (n) => form.elements[n].value.trim();
    const service = form.elements.service;
    const adresse = `${service.value}@${domaine}`;
    const libelle = service.options[service.selectedIndex].text;
    const corps = [`Service : ${libelle}`, '', v('message'), '', '---', `${v('nom')}${v('societe') ? ` · ${v('societe')}` : ''}`, `Tél. : ${v('telephone')}`, `E-mail : ${v('email')}`].join('\n');
    const lien = `mailto:${adresse}?subject=${encodeURIComponent(`[Site web] ${v('objet')}`)}&body=${encodeURIComponent(corps)}`;
    const ouvrirMessagerie = (avant) => {
      message([...(avant || []), `Votre messagerie s'ouvre avec le message adressé à : ${libelle} (${adresse}). Vérifiez-le, puis envoyez-le.`], lien, adresse);
      window.location.href = lien;
    };
    const id = (ids[service.value] || '').trim();
    if (!id) { ouvrirMessagerie(); return; }
    bouton.disabled = true; bouton.textContent = 'Envoi en cours…';
    try {
      const r = await fetch(`https://formspree.io/f/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: libelle, nom: v('nom'), societe: v('societe'), telephone: v('telephone'),
          email: v('email'), objet: v('objet'), message: v('message'),
          _replyto: v('email'), _subject: `[Site web] ${v('objet')} – ${libelle}`,
        }),
      });
      if (!r.ok) throw new Error(String(r.status));
      form.reset();
      champs.forEach((c) => c.removeAttribute('aria-invalid'));
      message([`Merci, votre message a bien été transmis au service : ${libelle}.`, 'Nos équipes vous répondront à l’adresse e-mail indiquée.']);
    } catch {
      ouvrirMessagerie(['L’envoi direct n’a pas abouti.']);
    } finally {
      bouton.disabled = false; bouton.textContent = 'Envoyer le message';
    }
  });
}
