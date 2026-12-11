# Charte graphique RAHA TRANSPORT (site web)

Couleurs mesurées sur le logo fourni (`logos/logo-raha.png`), vague reprise de la facture (`reference-facture-raha.webp`).

## Couleurs

| Rôle | Couleur | Code | Usage |
|---|---|---|---|
| Vert RAHA | vert | `#379A4B` | Couleur principale : logo, icônes, vague, boutons verts |
| Vert profond | vert | `#2C7F3D` | Fonds avec du texte blanc (bandeau principal) |
| Orange RAHA | orange | `#F47821` | Boutons d'action (Appeler, Devis), soulignements |
| Jaune RAHA | jaune | `#FBED04` | Fine bande de la vague seulement. Jamais de texte en jaune ni sur jaune. |
| Vert foncé | vert foncé | `#123F32` | Texte principal, pied de page |
| Vert pâle | vert pâle | `#EEF6F0` | Fonds de sections alternées |
| Blanc | blanc | `#FFFFFF` | Fond principal |

Contrastes mesurés (norme WCAG AA : 4,5:1 pour le texte courant, 3:1 pour le grand texte, gras de 18,7 px et plus) :

| Texte sur fond | Contraste | Verdict |
|---|---|---|
| Vert foncé `#123F32` sur blanc | 13:1 | Excellent, pour tout le texte |
| Blanc sur vert profond `#2C7F3D` | 5:1 | Bon : à utiliser pour les grands bandeaux avec du texte |
| Blanc sur vert RAHA `#379A4B` | 3,6:1 | Titres et boutons en gras seulement, pas de paragraphes |
| Vert foncé `#123F32` sur orange `#F47821` | 4,2:1 | Boutons orange (texte gras, 18,7 px et plus) |
| Blanc sur orange `#F47821` | 2,8:1 | **À éviter** : illisible au soleil, sur un téléphone |
| Texte orange ou jaune sur blanc | — | Jamais pour du texte |

C'est pourquoi le site de départ utilise un vert un peu plus profond, `#2C7F3D`, pour le bandeau principal, et du texte vert foncé sur les boutons orange. Le vert et l'orange du logo restent intacts.

## Typographies (Google Fonts, gratuites)

- **Titres** : Montserrat, gras (700) ou extra-gras (800). Proche du côté robuste du logo.
- **Texte** : Inter, normal (400) et semi-gras (600). 17 px minimum sur téléphone, 18 px sur ordinateur.

## Logo

- `logo-raha.png` : version complète (897 × 652 px), sur fond blanc.
- `logo-raha-sm.png` : petite version pour l'en-tête (240 × 174 px).
- `logo-raha-filigrane.png` : version pâle, pour un fond discret.
- `favicon.png` : icône d'onglet (64 × 64 px).

Le logo est fourni en PNG à fond blanc. Pour un rendu net sur fond vert ou foncé, il faudra une **version vectorielle (SVG ou PDF) ou un PNG à fond transparent**. À demander à la personne qui a créé le logo (voir `05-a-completer.md`). D'ici là, le placer sur fond blanc.

## Élément signature : la vague

Trois bandes ondulées, de bas en haut : vert, jaune (fine), orange. On la retrouve dans le bas de la facture et le haut du logo. Sur le site, l'utiliser :

- en pied de page (comme la facture) ;
- éventuellement une fois en séparateur sous le bandeau principal.

Pas plus. Le code SVG de la vague est prêt dans `04-site-de-depart/index.html` (pied de page).

## Photos

Uniquement des photos réelles de RAHA : camions, chargements, équipe, port. Pas de photos d'images libres de droit avec des camions d'autres marques ou des paysages étrangers : le client le remarque, et ça fait perdre la confiance. Voir la liste de prises de vue dans `05-a-completer.md`.
