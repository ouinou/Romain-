// RAHA TRANSPORT : menu sur téléphone et formulaire de devis envoyé par WhatsApp.
// Numéro WhatsApp : à confirmer avec RAHA (voir 05-a-completer.md).
const WHATSAPP = '237695188887';

// Menu sur téléphone
const bouton = document.querySelector('.bouton-menu');
const menu = document.getElementById('menu');
if (bouton && menu) {
  bouton.addEventListener('click', () => {
    const ouvert = menu.classList.toggle('ouvert');
    bouton.setAttribute('aria-expanded', String(ouvert));
  });
}

// Formulaire de devis : rien n'est envoyé à un serveur, WhatsApp s'ouvre avec la demande rédigée
const form = document.getElementById('devis');
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const erreur = form.querySelector('.erreur');
    if (!form.checkValidity()) {
      erreur.hidden = false;
      erreur.textContent = 'Indiquez au moins votre nom, votre téléphone et le service.';
      form.reportValidity();
      return;
    }
    erreur.hidden = true;
    const v = (name) => (form.elements[name].value || '').trim();
    const lignes = [
      'Bonjour RAHA TRANSPORT, je souhaite un devis.',
      '',
      `Nom : ${v('nom')}`,
      v('entreprise') && `Entreprise : ${v('entreprise')}`,
      `Téléphone : ${v('telephone')}`,
      `Service : ${v('service')}`,
      v('depart') && `Départ : ${v('depart')}`,
      v('arrivee') && `Arrivée : ${v('arrivee')}`,
      v('marchandise') && `Marchandise : ${v('marchandise')}`,
      v('date') && `Date souhaitée : ${new Date(v('date')).toLocaleDateString('fr-FR')}`,
      v('message') && `Message : ${v('message')}`,
    ].filter((l) => l !== false && l !== '');
    const texte = lignes.join('\n').replace('je souhaite un devis.\n', 'je souhaite un devis.\n\n');
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texte)}`, '_blank', 'noopener');
  });
}

// Année du pied de page
document.querySelectorAll('[data-annee]').forEach((el) => { el.textContent = new Date().getFullYear(); });
