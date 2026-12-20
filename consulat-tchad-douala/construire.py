"""Construit les pages secondaires à partir de l'en-tête et du pied de index.html.

Chaque fichier de _corps/ contient le <main> d'une page. Son nom donne le chemin
de la page, avec « -- » pour un sous-dossier (communiques--0037.html devient
communiques/0037.html). Lancer : python3 construire.py
"""
import pathlib, re

ICI = pathlib.Path(__file__).parent
TITRES = {
    "urgences.html": "Urgences consulaires",
    "actualites.html": "Actualités",
    "demarches.html": "Démarches en ligne",
    "carte-consulaire.html": "Demande de carte consulaire",
    "acte-naissance.html": "Demande d'acte de naissance",
    "laissez-passer.html": "Demande de laissez-passer",
    "visas.html": "Visas pour le Tchad",
    "agents.html": "Espace agents",
    "suivi.html": "Suivre ma demande",
    "mentions-legales.html": "Mentions légales",
    "confidentialite.html": "Politique de confidentialité",
    "communiques/0037-cgtd-2026.html": "Communiqué N° 0037/CGTD/2026 – Retrait des passeports biométriques",
}
accueil = (ICI / "index.html").read_text(encoding="utf-8")
haut = accueil[: accueil.index("<main>")]
bas = accueil[accueil.index("</main>") + len("</main>"):]

for corps in sorted((ICI / "_corps").glob("*.html")):
    chemin = corps.name.replace("--", "/")
    prof = chemin.count("/")
    pre = "../" * prof

    def ajuste(t):
        t = t.replace('href="#', 'href="index.html#')
        if prof:
            t = re.sub(r'(href|src)="(?!https?:|mailto:|tel:|#|\.\./)([^"]+)"', lambda m: f'{m[1]}="{pre}{m[2]}"', t)
        return t

    titre = TITRES.get(chemin, "Consulat général du Tchad à Douala")
    h = ajuste(haut).replace(
        "<title>Consulat général de la République du Tchad à Douala</title>",
        f"<title>{titre} – Consulat général du Tchad à Douala</title>")
    texte = corps.read_text(encoding="utf-8")
    sortie = ICI / chemin
    sortie.parent.mkdir(parents=True, exist_ok=True)
    sortie.write_text(h + texte + ajuste(bas), encoding="utf-8")
    print("écrit", chemin)
