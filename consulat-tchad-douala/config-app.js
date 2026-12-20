// Adresse de l'application qui reçoit les demandes (Supabase).
// Pour revenir au fonctionnement sans envoi : mettre api: '' (la fiche reste imprimable).
window.CGTD_APP = {
  api: 'https://ounzumqfsngqfjskgjax.supabase.co/functions/v1/demandes-public',
  suivi: 'suivi.html',
  supabase: 'https://ounzumqfsngqfjskgjax.supabase.co',
  cle: 'sb_publishable_YOeGlXUrsoR8UwAWYprD2A_sJvLgYIB', // clé publique : sans droit sur les données (règles d'accès de la base)
  demo: true // site de démonstration : avertit de ne pas envoyer de vraies informations
};
