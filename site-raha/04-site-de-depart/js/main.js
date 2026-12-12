// RAHA TRANSPORT : menu sur téléphone et année du pied de page.
const bouton = document.querySelector('.bouton-menu');
const menu = document.getElementById('menu');
if (bouton && menu) {
  bouton.addEventListener('click', () => {
    const ouvert = menu.classList.toggle('ouvert');
    bouton.setAttribute('aria-expanded', String(ouvert));
    bouton.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
  });
}
document.querySelectorAll('[data-annee]').forEach((el) => { el.textContent = new Date().getFullYear(); });
