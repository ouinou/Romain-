# Formulaire de contact : envoi direct avec Formspree

Le formulaire de la page Contact envoie chaque message directement au service choisi dans la liste. Le visiteur n'a pas besoin d'ouvrir sa messagerie.

Le code est prêt. Il ne manque que les **identifiants des formulaires Formspree**, à créer sur le compte de RAHA.

## Fonctionnement

| Service choisi | Formulaire Formspree | Arrive dans la boîte |
|---|---|---|
| Direction générale | formulaire « direction » | direction@rahatransportt.com |
| Informations générales | formulaire « info » | info@rahatransportt.com |
| Administration, finances et gestion commerciale | formulaire « daf » | daf@rahatransportt.com |
| Logistique, transport et suivi des opérations | formulaire « logistique » | logistique@rahatransportt.com |

Chaque message reçu contient :

- l'objet « [Site web] objet saisi – service » ;
- le nom, la société, le téléphone, l'e-mail et le message ;
- l'adresse du visiteur pour répondre : il suffit de cliquer sur « Répondre ».

**Sécurités prévues :**

- Tant qu'un identifiant n'est pas renseigné, ou si Formspree ne répond pas, le site ouvre la messagerie du visiteur avec le message prêt, adressé au bon service. Aucune demande n'est perdue.
- Un champ invisible piège les robots de spam : s'il est rempli, rien n'est envoyé.
- Le message « bien transmis » ne s'affiche que si Formspree a réellement accepté l'envoi.

## Mise en place (environ 15 minutes)

1. Créer un compte sur **formspree.io** avec une adresse de RAHA, par exemple info@rahatransportt.com.
2. Créer un nouveau formulaire nommé « Site – Direction générale », avec **direction@rahatransportt.com** comme adresse de réception.
3. Formspree envoie un e-mail de confirmation à cette adresse. **Ouvrir la boîte direction@ et cliquer sur le lien.** Sans cette confirmation, les messages n'arrivent pas.
4. Copier l'identifiant du formulaire : les caractères après `https://formspree.io/f/` (par exemple `xwpkabcd`).
5. Recommencer les étapes 2 à 4 pour les trois autres services (info@, daf@, logistique@).
6. Ouvrir le fichier `04-site-de-depart/js/formspree.js` avec le Bloc-notes et coller chaque identifiant entre les guillemets :
   ```js
   window.RAHA_FORMSPREE = {
     direction: 'xwpkabcd',
     info: 'xyzabcde',
     daf: '…',
     logistique: '…',
   };
   ```
7. Republier le site (Manus ou l'hébergeur de rahatransportt.com).
8. Envoyer un message de test pour chacun des quatre services, et vérifier qu'il arrive dans la bonne boîte (regarder aussi dans les spams la première fois).

Recommandé dans les réglages de chaque formulaire Formspree : limiter les envois au domaine **rahatransportt.com**. Cela empêche un autre site d'utiliser vos formulaires.

## À vérifier

- **Les limites de l'offre gratuite** de Formspree : nombre de messages par mois, nombre de formulaires et d'adresses de réception. Elles changent avec le temps et sont à vérifier sur la page des tarifs au moment de l'inscription.
- Si l'offre gratuite ne permet pas quatre adresses, il y a deux solutions :
  - prendre l'offre payante ;
  - ou créer **un seul formulaire** relié à info@ et mettre le même identifiant dans les quatre lignes. Le service choisi reste indiqué dans l'objet et dans le message, et info@ fait suivre aux autres services.
- Formspree est un service américain. Les messages transitent par ses serveurs.

**Sur la page de test** (lien claude.ai), l'envoi vers Formspree est bloqué par l'environnement de test. C'est donc toujours la messagerie qui s'ouvre. L'envoi direct ne fonctionne que sur le vrai site, une fois les identifiants renseignés.
