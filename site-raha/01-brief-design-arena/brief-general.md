# Brief général : site de RAHA TRANSPORT

## Consigne à copier dans Design Arena

```
Conçois le site vitrine d'une entreprise camerounaise de transport de marchandises, de transit et d'import-export basée à Douala : RAHA TRANSPORT.

Objectif du site : qu'un chargeur, un importateur ou une entreprise qui a des marchandises à déplacer comprenne en 10 secondes ce que fait RAHA, lui fasse confiance et l'appelle ou lui écrive sur WhatsApp pour un devis. Le site n'est pas une boutique en ligne.

Public : responsables logistiques et dirigeants de PME et d'industries au Cameroun, importateurs qui passent par le port de Douala. Beaucoup consultent le site sur téléphone, avec une connexion parfois lente.

Identité visuelle (à respecter strictement) :
- Logo fourni : mot « Raha » en blanc sur fond vert, avec une vague orange au-dessus et le mot TRANSPORT en dessous.
- Couleurs : vert #379A4B (principal), vert profond #2C7F3D (fonds qui portent du texte blanc), orange #F47821 (boutons d'appel, avec texte vert foncé #123F32 et non blanc), jaune #FBED04 (petite touche seulement, jamais pour du texte), vert foncé #123F32 (texte, pied de page), blanc.
- Élément signature : la vague verte, jaune et orange du bas de leur facture (image fournie). L'utiliser en séparateur de sections ou en pied de page, pas partout.
- Ton : sérieux, solide, proche. Une entreprise de terrain, pas une start-up. Pas de dégradés violets, pas d'effet « tech », pas de glassmorphism.
- Typographies : titres en Montserrat (gras), texte en Inter. Taille de texte confortable (17 px minimum sur téléphone).

Pages : Accueil, Services, À propos, Contact, Mentions légales.

Accueil, dans cet ordre :
1. En-tête : logo à gauche, menu (Accueil, Services, À propos, Contact), bouton orange « Demander un devis ».
2. Bandeau principal : titre « Transport, transit et import-export depuis Douala », une phrase d'explication, deux boutons : « Appeler » (orange) et « WhatsApp » (vert). Place pour une vraie photo de camion RAHA (prévoir un emplacement, ne pas mettre de photo d'illustration avec des camions d'une autre marque).
3. Trois services en cartes : Transport routier, Transit et dédouanement, Import / Export.
4. « Comment ça se passe » : 4 étapes numérotées (demande de devis, prise en charge, transport suivi, livraison et facture).
5. Pourquoi RAHA : 4 engagements courts.
6. Bandeau d'appel : « Une marchandise à déplacer ? » avec les numéros de téléphone en grand.
7. Pied de page vert foncé avec la vague, l'adresse, les téléphones, le RCCM.

Contraintes :
- Mobile d'abord. Le bouton d'appel et WhatsApp doivent rester accessibles en bas d'écran sur téléphone.
- Contraste suffisant (WCAG AA) : pas de texte blanc sur l'orange ni sur le jaune (illisible), pas de paragraphe blanc sur le vert clair #379A4B (utiliser #2C7F3D), pas de texte orange sur blanc.
- N'invente aucun chiffre (années d'expérience, nombre de camions, de clients, de tonnes). Utilise uniquement les textes fournis ; là où une information manque, mets [À COMPLÉTER].
- Code : HTML/CSS (et Tailwind si tu veux), sans framework lourd, pages légères.
```

## Textes à fournir avec la consigne

Coller ensuite le contenu de `02-textes/01-accueil.md`. Pour les autres pages, utiliser les consignes de `pages/`.

## Éléments à joindre

- `03-charte/logos/logo-raha.png` (logo complet, 897 × 652 px)
- `03-charte/reference-facture-raha.webp` (pour la vague et les couleurs)

## Comment juger les propositions

| Critère | Question à se poser |
|---|---|
| Identité | Est-ce qu'on reconnaît RAHA (logo net, bonnes couleurs, vague) ? |
| Clarté | Comprend-on l'activité sans faire défiler ? |
| Contact | Le bouton d'appel et WhatsApp se trouvent-ils en moins de 2 secondes sur téléphone ? |
| Vérité | Y a-t-il des chiffres ou des témoignages inventés ? Si oui, les retirer. |
| Poids | Les images sont-elles légères ? (connexion mobile) |
