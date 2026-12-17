"""Génère les pages de démarches (_corps/*.html) à partir des descriptions ci-dessous.

Lancer : python3 formulaires.py puis python3 construire.py
"""
import pathlib

ICI = pathlib.Path(__file__).parent


def b(fr, en, tag="span"):
    return f'<{tag} data-l="fr">{fr}</{tag}><{tag} data-l="en" hidden>{en}</{tag}>'


def F(n, fr, en, t="text", req=True, opts=None, large=False, aide=None, val=None):
    return dict(n=n, fr=fr, en=en, t=t, req=req, opts=opts, large=large, aide=aide, val=val)


def douala(p, lieu_dit=True):
    """Arrondissement et quartier en listes déroulantes (liste dans quartiers.js), puis lieu-dit."""
    c = [F(p + "_arrondissement", "Arrondissement (commune)", "District (council)", "arr"),
         F(p + "_quartier", "Quartier", "Neighbourhood", "quart", val=p + "_arrondissement"),
         F(p + "_precision", "Précisez la ville ou le quartier", "Specify the town or neighbourhood", "precision",
           req=False, val=p + "_arrondissement")]
    if lieu_dit:
        c.append(F(p + "_lieu_dit", "Lieu-dit / point de repère", "Landmark", large=True,
                   aide=("Exemple : derrière la pharmacie X, face à l'école Y, carrefour Z.",
                         "Example: behind X pharmacy, opposite Y school, Z junction.")))
    return c


SEXE = [("M", "Masculin", "Male"), ("F", "Féminin", "Female")]
OUI_NON = [("oui", "Oui", "Yes"), ("non", "Non", "No")]


def champ(f):
    i = f["n"]
    req = " required" if f["req"] else ""
    etoile = '<span class="oblig" aria-hidden="true"> *</span>' if f["req"] else ""
    lab = f'<label for="{i}">{b(f["fr"], f["en"])}{etoile}</label>'
    t = f["t"]
    if t == "select":
        o = '<option value="" data-fr="Choisir…" data-en="Choose…">Choisir…</option>'
        for v, fr, en in f["opts"]:
            code = f' data-code="{v}"' if v.startswith(("visa-", "laissez-")) else ""
            o += f'<option value="{v}" data-fr="{fr}" data-en="{en}"{code}>{fr}</option>'
        el = f'<select id="{i}" name="{i}"{req}>{o}</select>'
    elif t == "arr":
        el = (f'<select id="{i}" name="{i}" data-arr{req}>'
              '<option value="" data-fr="Choisir…" data-en="Choose…">Choisir…</option></select>')
    elif t == "quart":
        el = (f'<select id="{i}" name="{i}" data-quartier-de="{f["val"]}"{req}>'
              '<option value="" data-fr="Choisir d\'abord l\'arrondissement" data-en="First choose the district">Choisir d\'abord l\'arrondissement</option></select>')
    elif t == "precision":
        el = f'<input type="text" id="{i}" name="{i}">'
    elif t == "textarea":
        el = f'<textarea id="{i}" name="{i}" rows="3"{req}></textarea>'
    elif t == "photo":
        el = (f'<input type="file" id="{i}" name="{i}" accept="image/jpeg,image/png" data-photo{req}>'
              '<img class="apercu-photo" alt="Aperçu de la photo" hidden>')
    elif t == "pieces":
        el = (f'<input type="file" id="{i}" name="{i}" accept="image/jpeg,image/png,application/pdf" multiple data-pieces{req}>'
              '<ul class="liste-pieces"></ul>')
    else:
        v = f' value="{f["val"]}"' if f["val"] else ""
        el = f'<input type="{t}" id="{i}" name="{i}"{v}{req}>'
    aide = f'<small class="aide">{b(*f["aide"])}</small>' if f["aide"] else ""
    cl = "champ large" if f["large"] or t in ("textarea", "photo", "pieces") else "champ"
    if t == "precision":
        return f'<div class="{cl}" data-precision-de="{f["val"]}" hidden>{lab}{el}{aide}</div>'
    return f'<div class="{cl}">{lab}{el}{aide}</div>'


def bloc(fr, en, champs):
    return ("<fieldset>" + f'<legend>{b(fr, en)}</legend><div class="champs">'
            + "".join(champ(c) for c in champs) + "</div></fieldset>")


def personne(p, nat=True, naiss=True):
    c = [F(p + "_nom", "Nom", "Surname"), F(p + "_prenoms", "Prénoms", "Given names")]
    if naiss:
        c += [F(p + "_date_naissance", "Date de naissance", "Date of birth", "date"),
              F(p + "_lieu_naissance", "Lieu de naissance", "Place of birth")]
    if nat:
        c += [F(p + "_nationalite", "Nationalité", "Nationality")]
    c += [F(p + "_profession", "Profession", "Occupation"),
          F(p + "_domicile", "Domicile", "Address"),
          F(p + "_piece", "N° de la pièce d'identité", "ID document number")]
    return c


PRESENCE = f'''<div class="avis presence">
  <h3>{b("Présence obligatoire au Consulat général", "In-person visit required")}</h3>
  <p data-l="fr">Toute démarche commencée en ligne doit être validée en personne. Après avoir rempli ce formulaire, présentez-vous au Consulat général avec les pièces originales, que vous habitiez Douala ou une autre ville. Le dossier n'est enregistré et traité qu'après ce passage.</p>
  <p data-l="en" hidden>Any procedure started online must be completed in person. Once you have filled in this form, come to the Consulate General with the original documents, whether you live in Douala or elsewhere. Your application is registered and processed only after this visit.</p>
  <div class="sans-envoi">
  <p class="note" data-l="fr">Dans cette version du site, vos informations ne sont pas transmises par internet : elles restent sur votre appareil. Vous imprimez la fiche et l'apportez au Consulat. <a href="confidentialite.html">Politique de confidentialité</a></p>
  <p class="note" data-l="en" hidden>In this version of the site, your information is not sent over the internet: it stays on your device. You print the form and bring it to the Consulate. <a href="confidentialite.html">Privacy policy</a></p>
  </div>
  <div class="avec-envoi" hidden>
  <p class="note" data-l="fr">Après avoir rempli le formulaire, vous pouvez envoyer votre demande au Consulat général. Elle n'est transmise que si vous cliquez sur « Envoyer ma demande au Consulat ». Vous pouvez aussi vous contenter d'imprimer la fiche. <a href="confidentialite.html">Politique de confidentialité</a></p>
  <p class="note" data-l="en" hidden>Once you have filled in the form, you can send your application to the Consulate General. It is sent only if you click "Send my application to the Consulate". You may also simply print the form. <a href="confidentialite.html">Privacy policy</a></p>
  </div>
</div>'''

ZONE_FICHE = f'''<section class="zone-fiche" id="zone-fiche" hidden>
  <div class="conteneur">
    <div class="actions-fiche pas-imprime">
      <p>{b("Votre fiche est prête. Imprimez-la, signez-la et apportez-la au Consulat général avec les pièces originales.", "Your form is ready. Print it, sign it and bring it to the Consulate General with the original documents.")}</p>
      <button type="button" class="btn btn-rouge" data-action="envoyer" hidden>{b("Envoyer ma demande au Consulat", "Send my application to the Consulate")}</button>
      <button type="button" class="btn btn-bleu" data-action="imprimer">{b("Imprimer la fiche", "Print the form")}</button>
      <button type="button" class="btn btn-clair" data-action="photo">{b("Télécharger la photo 4x4", "Download the 4x4 photo")}</button>
      <button type="button" class="btn btn-clair" data-action="dossier">{b("Enregistrer le dossier (clé USB)", "Save the file (USB key)")}</button>
      <button type="button" class="btn btn-clair" data-action="modifier">{b("Modifier", "Edit")}</button>
      <div class="etat-envoi" aria-live="polite" hidden></div>
      <p class="note">{b("Le fichier du dossier (.json) contient vos réponses, votre photo et vos pièces jointes. Vous pouvez le copier sur une clé USB et le remettre à l'agent consulaire, qui l'importe dans son registre.", "The file (.json) contains your answers, photo and attachments. You can copy it to a USB key and hand it to the consular officer, who imports it into the register.")}</p>
    </div>
    <div class="contenu-fiche"></div>
  </div>
</section>'''


def page(fichier, type_, titre_fr, titre_en, intro, blocs, encadre=""):
    fil = (f'<div class="conteneur"><p class="fil"><a href="index.html">{b("Accueil", "Home")}</a> › '
           f'<a href="demarches.html">{b("Démarches en ligne", "Online services")}</a> › {b(titre_fr, titre_en)}</p></div>')
    h = f'''<main>
{fil}
<section class="cache-apres-envoi">
  <div class="conteneur document">
    {b(titre_fr, titre_en, "h2")}
    {intro}
    {PRESENCE}
    {encadre}
  </div>
</section>
<section class="fond-gris formulaire-section">
  <div class="conteneur">
    <form class="demarche" data-type="{type_}" data-titre-fr="{titre_fr}" data-titre-en="{titre_en}">
      <p class="note">{b("Les champs marqués d'un astérisque (*) sont obligatoires.", "Fields marked with an asterisk (*) are required.")}</p>
      {"".join(blocs)}
      <button type="submit" class="btn btn-bleu">{b("Préparer la fiche à imprimer", "Prepare the printable form")}</button>
    </form>
  </div>
</section>
{ZONE_FICHE}
<script src="config-app.js"></script>
<script src="codes.js"></script>
<script src="quartiers.js"></script>
<script src="formulaires.js" defer></script>
</main>
'''
    for l in ("fr", "en"):
        h = h.replace(f'<h2 data-l="{l}"', f'<h2 class="titre-filet" data-l="{l}"', 1)
    (ICI / "_corps" / fichier).write_text(h, encoding="utf-8")
    print("généré", fichier)


def p(fr, en):
    return f'<p data-l="fr">{fr}</p><p data-l="en" hidden>{en}</p>'


# ---------------------------------------------------------------- Carte consulaire
page("carte-consulaire.html", "CC", "Demande de carte consulaire", "Consular card application",
     p("La carte consulaire atteste votre immatriculation auprès du Consulat général. Remplissez la fiche, joignez votre photo 4x4 et les copies de vos pièces, puis apportez la fiche imprimée au Consulat.",
       "The consular card certifies your registration with the Consulate General. Fill in the form, add your 4x4 photo and copies of your documents, then bring the printed form to the Consulate."),
     [bloc("Identité", "Identity", [
         F("nom", "Nom", "Surname"), F("prenoms", "Prénoms", "Given names"),
         F("sexe", "Sexe", "Sex", "select", opts=SEXE),
         F("date_naissance", "Date de naissance", "Date of birth", "date"),
         F("lieu_naissance", "Lieu de naissance", "Place of birth"),
         F("nationalite", "Nationalité", "Nationality", val="Tchadienne"),
         F("nom_pere", "Nom et prénoms du père", "Father's full name"),
         F("nom_mere", "Nom et prénoms de la mère", "Mother's full name"),
         F("situation", "Situation matrimoniale", "Marital status", "select", opts=[
             ("celibataire", "Célibataire", "Single"), ("marie", "Marié(e)", "Married"),
             ("divorce", "Divorcé(e)", "Divorced"), ("veuf", "Veuf / veuve", "Widowed")]),
         F("profession", "Profession", "Occupation")]),
      bloc("Pièce d'identité tchadienne", "Chadian identity document", [
         F("type_piece", "Type de pièce", "Document type", "select", opts=[
             ("passeport", "Passeport", "Passport"), ("cni", "Carte nationale d'identité", "National identity card"),
             ("acte", "Acte de naissance", "Birth certificate"), ("autre", "Autre", "Other")]),
         F("numero_piece", "Numéro", "Number"),
         F("date_piece", "Délivrée le", "Issued on", "date", req=False),
         F("lieu_piece", "Délivrée à", "Issued at", req=False)]),
      bloc("Résidence au Cameroun", "Residence in Cameroon", [
         *douala("residence"),
         F("date_arrivee", "Date d'arrivée au Cameroun", "Date of arrival in Cameroon", "date", req=False),
         F("telephone", "Téléphone", "Phone", "tel"),
         F("email", "Adresse électronique", "Email", "email", req=False)]),
      bloc("Personnes à prévenir", "Emergency contacts", [
         F("contact_cm_nom", "Au Cameroun : nom et prénoms", "In Cameroon: full name"),
         F("contact_cm_tel", "Au Cameroun : téléphone", "In Cameroon: phone", "tel"),
         F("contact_td_nom", "Au Tchad : nom et prénoms", "In Chad: full name", req=False),
         F("contact_td_tel", "Au Tchad : téléphone", "In Chad: phone", "tel", req=False)]),
      bloc("Photo et pièces jointes", "Photo and attachments", [
         F("photo", "Photo d'identité 4x4", "4x4 identity photo", "photo",
           aide=("Photo récente, de face, sur fond clair. Elle sera recadrée au format carré.", "Recent, front-facing photo on a light background. It will be cropped to a square.")),
         F("pieces_identite", "Copie de la pièce d'identité tchadienne", "Copy of the Chadian identity document", "pieces", req=False,
           aide=("Images JPEG ou PNG, ou PDF, 5 Mo maximum par fichier.", "JPEG or PNG images, or PDF, 5 MB maximum per file.")),
         F("pieces_autres", "Autres pièces (acte de naissance, justificatif de domicile…)", "Other documents (birth certificate, proof of address…)", "pieces", req=False)])])

# ---------------------------------------------------------------- Acte de naissance
page("acte-naissance.html", "AN", "Demande d'acte de naissance (enfant)", "Birth certificate application (child)",
     p("Pour déclarer la naissance d'un enfant de parents tchadiens né au Cameroun et obtenir son acte de naissance auprès du service d'état civil du Consulat général. Deux témoins majeurs sont demandés.",
       "To register the birth of a child of Chadian parents born in Cameroon and obtain a birth certificate from the Consulate General's civil status office. Two adult witnesses are required."),
     [bloc("L'enfant", "The child", [
         F("enfant_nom", "Nom", "Surname"), F("enfant_prenoms", "Prénoms", "Given names"),
         F("enfant_sexe", "Sexe", "Sex", "select", opts=SEXE),
         F("enfant_date", "Date de naissance", "Date of birth", "date"),
         F("enfant_heure", "Heure de naissance", "Time of birth", "time", req=False),
         *douala("naissance", lieu_dit=False),
         F("enfant_etablissement", "Formation sanitaire", "Hospital or health centre", req=False)]),
      bloc("Le père", "The father", personne("pere")),
      bloc("La mère", "The mother", personne("mere")),
      bloc("Mariage des parents", "Parents' marriage", [
         F("parents_maries", "Les parents sont-ils mariés ?", "Are the parents married?", "select", opts=OUI_NON),
         F("mariage_date", "Date du mariage", "Date of marriage", "date", req=False),
         F("mariage_lieu", "Lieu du mariage", "Place of marriage", req=False)]),
      bloc("Le déclarant", "The person registering the birth", [
         F("declarant_qualite", "Qui déclare la naissance ?", "Who is registering the birth?", "select", opts=[
             ("pere", "Le père", "The father"), ("mere", "La mère", "The mother"), ("autre", "Une autre personne", "Another person")]),
         F("declarant_nom", "Nom et prénoms (si autre personne)", "Full name (if another person)", req=False),
         F("declarant_tel", "Téléphone", "Phone", "tel"),
         F("declarant_email", "Adresse électronique", "Email", "email", req=False)]),
      bloc("Premier témoin", "First witness", personne("temoin1", nat=False, naiss=False) + [F("temoin1_tel", "Téléphone", "Phone", "tel", req=False)]),
      bloc("Second témoin", "Second witness", personne("temoin2", nat=False, naiss=False) + [F("temoin2_tel", "Téléphone", "Phone", "tel", req=False)]),
      bloc("Pièces jointes", "Attachments", [
         F("piece_accouchement", "Certificat d'accouchement ou de naissance délivré par la formation sanitaire", "Delivery or birth certificate from the hospital", "pieces", req=False,
           aide=("Images JPEG ou PNG, ou PDF, 5 Mo maximum par fichier. Les originaux seront demandés au Consulat.", "JPEG or PNG images, or PDF, 5 MB maximum per file. Originals will be requested at the Consulate.")),
         F("pieces_parents", "Pièces d'identité du père et de la mère", "Identity documents of the father and mother", "pieces", req=False),
         F("pieces_temoins", "Pièces d'identité des deux témoins", "Identity documents of both witnesses", "pieces", req=False),
         F("pieces_autres", "Autres pièces (acte de mariage, cartes consulaires…)", "Other documents (marriage certificate, consular cards…)", "pieces", req=False)])])

# ---------------------------------------------------------------- Laissez-passer
LP_CODE = f'''<div class="encadre-code">
  <p>{b("Code d'attribution du laissez-passer :", "Emergency travel document code:")} <b class="code" data-code="laissez-passer"></b></p>
  <p>{b("Service compétent :", "Responsible office:")} <span class="code" data-code="laissez-passer" data-champ="service"></span></p>
</div>'''
page("laissez-passer.html", "LP", "Demande de laissez-passer", "Emergency travel document application",
     p("Le laissez-passer permet à un ressortissant tchadien de rentrer au Tchad lorsqu'il n'a plus de document de voyage valide : passeport perdu, volé ou expiré, rapatriement.",
       "The emergency travel document allows a Chadian national to return to Chad when they no longer hold a valid travel document: lost, stolen or expired passport, repatriation."),
     [bloc("Identité", "Identity", [
         F("nom", "Nom", "Surname"), F("prenoms", "Prénoms", "Given names"),
         F("sexe", "Sexe", "Sex", "select", opts=SEXE),
         F("date_naissance", "Date de naissance", "Date of birth", "date"),
         F("lieu_naissance", "Lieu de naissance", "Place of birth"),
         F("nom_pere", "Nom et prénoms du père", "Father's full name"),
         F("nom_mere", "Nom et prénoms de la mère", "Mother's full name"),
         F("profession", "Profession", "Occupation", req=False)]),
      bloc("Motif de la demande", "Reason for the application", [
         F("motif", "Motif", "Reason", "select", opts=[
             ("perte", "Perte du passeport", "Lost passport"), ("vol", "Vol du passeport", "Stolen passport"),
             ("expire", "Passeport expiré", "Expired passport"), ("aucun", "Aucun document de voyage", "No travel document"),
             ("rapatriement", "Rapatriement", "Repatriation"), ("autre", "Autre", "Other")]),
         F("motif_precisions", "Précisions", "Details", "textarea", req=False)]),
      bloc("Voyage", "Journey", [
         F("date_depart", "Date de départ prévue", "Planned departure date", "date"),
         F("moyen", "Moyen de transport", "Means of transport", "select", opts=[
             ("avion", "Avion", "Air"), ("route", "Route", "Road")]),
         F("destination", "Ville de destination au Tchad", "Destination city in Chad"),
         F("adresse_tchad", "Adresse au Tchad", "Address in Chad", req=False)]),
      bloc("Coordonnées", "Contact details", [
         F("ville", "Ville de résidence au Cameroun", "City of residence in Cameroon"),
         F("telephone", "Téléphone", "Phone", "tel"),
         F("email", "Adresse électronique", "Email", "email", req=False),
         F("contact_td_nom", "Personne à prévenir au Tchad", "Contact person in Chad", req=False),
         F("contact_td_tel", "Son téléphone", "Their phone", "tel", req=False)]),
      bloc("Photo et pièces jointes", "Photo and attachments", [
         F("photo", "Photo d'identité 4x4", "4x4 identity photo", "photo",
           aide=("Photo récente, de face, sur fond clair.", "Recent, front-facing photo on a light background.")),
         F("pieces_nationalite", "Preuve de nationalité (acte de naissance, carte d'identité, carte consulaire, ancien passeport)", "Proof of nationality (birth certificate, ID card, consular card, old passport)", "pieces", req=False,
           aide=("Images JPEG ou PNG, ou PDF, 5 Mo maximum par fichier.", "JPEG or PNG images, or PDF, 5 MB maximum per file.")),
         F("pieces_declaration", "Déclaration de perte ou de vol", "Loss or theft report", "pieces", req=False),
         F("pieces_billet", "Billet ou réservation de voyage", "Ticket or travel booking", "pieces", req=False)])],
     encadre=LP_CODE)

# ---------------------------------------------------------------- Visas
CATS = [("visa-visiteur", "Visa visiteur", "Visitor visa", "Visite familiale ou privée.", "Family or private visit."),
        ("visa-voyage", "Visa voyage", "Travel visa", "Objet à préciser par le Consulat.", "Purpose to be specified by the Consulate."),
        ("visa-touriste", "Visa touriste", "Tourist visa", "Séjour touristique.", "Tourism."),
        ("visa-professionnel", "Visa professionnel", "Business visa", "Mission, affaires, conférence, travail temporaire.", "Assignment, business, conference, temporary work."),
        ("visa-residence", "Visa de résidence", "Residence visa", "Installation durable au Tchad (travail, famille).", "Long-term stay in Chad (work, family).")]
lignes = "".join(
    f'<tr><td><b>{b(fr, en)}</b></td><td>{b(dfr, den)}</td><td><b class="code" data-code="{c}"></b></td>'
    f'<td><span class="code" data-code="{c}" data-champ="service"></span></td></tr>'
    for c, fr, en, dfr, den in CATS)
VISA_INTRO = f'''{p("Vous êtes ressortissant d'un pays non africain – Chine, Inde, Liban, France, États-Unis, autres pays européens – et vous partez pour le Tchad depuis Douala ? Cette page présente les catégories de visa, leurs codes et la marche à suivre.",
       "Are you a national of a non-African country – China, India, Lebanon, France, the United States or another European country – travelling to Chad from Douala? This page sets out the visa categories, their codes and the procedure.")}
<div class="avis" style="margin:20px 0">
  <h3>{b("Visa électronique (e-Visa)", "Electronic visa (e-Visa)")}</h3>
  {p("Le Tchad a mis en place un visa électronique. Avant toute démarche, demandez au Consulat général si votre demande doit être déposée sur le portail national e-Visa ou au Consulat.",
     "Chad has introduced an electronic visa. Before applying, ask the Consulate General whether your application should be submitted on the national e-Visa portal or at the Consulate.")}
  {p("La suppression du visa pour les ressortissants des pays africains a été annoncée à compter du 1<sup>er</sup> janvier 2027. Le Consulat général en confirmera les modalités.",
     "Visa requirements for nationals of African countries have been announced to end on 1 January 2027. The Consulate General will confirm the arrangements.")}
</div>
{b("Catégories de visa", "Visa categories", "h3")}
<div class="tableau-defile"><table class="tableau">
  <thead><tr><th>{b("Catégorie", "Category")}</th><th>{b("Pour qui", "For")}</th><th>Code</th><th>{b("Où s'adresser", "Where to apply")}</th></tr></thead>
  <tbody>{lignes}</tbody>
</table></div>
{b("Marche à suivre", "Procedure", "h3")}
<ol class="etapes-simples">
  <li>{b("Choisissez la catégorie de visa et notez son code.", "Choose the visa category and note its code.")}</li>
  <li>{b("Remplissez la fiche ci-dessous et imprimez-la.", "Fill in the form below and print it.")}</li>
  <li>{b("Réunissez les pièces : passeport valide, invitation ou réservation, billet, certificat de vaccination contre la fièvre jaune.", "Gather your documents: valid passport, invitation or booking, ticket, yellow fever vaccination certificate.")}</li>
  <li>{b("Présentez-vous au Consulat général avec la fiche signée et les originaux. Les frais vous seront indiqués sur place.", "Come to the Consulate General with the signed form and the originals. Fees will be confirmed on site.")}</li>
</ol>'''
page("visas.html", "VI", "Demande de visa pour le Tchad", "Visa application for Chad", VISA_INTRO,
     [bloc("Visa demandé", "Visa requested", [
         F("categorie", "Catégorie de visa", "Visa category", "select", opts=[(c, fr, en) for c, fr, en, _, _ in CATS]),
         F("entrees", "Nombre d'entrées", "Number of entries", "select", opts=[("unique", "Une entrée", "Single entry"), ("multiple", "Entrées multiples", "Multiple entries")]),
         F("objet", "Objet du voyage", "Purpose of the trip", "textarea")]),
      bloc("Identité", "Identity", [
         F("nom", "Nom", "Surname"), F("prenoms", "Prénoms", "Given names"),
         F("sexe", "Sexe", "Sex", "select", opts=SEXE),
         F("date_naissance", "Date de naissance", "Date of birth", "date"),
         F("lieu_naissance", "Lieu de naissance", "Place of birth"),
         F("nationalite", "Nationalité", "Nationality"),
         F("profession", "Profession", "Occupation"),
         F("employeur", "Employeur ou entreprise", "Employer or company", req=False)]),
      bloc("Passeport", "Passport", [
         F("passeport_numero", "Numéro du passeport", "Passport number"),
         F("passeport_delivrance", "Date de délivrance", "Date of issue", "date"),
         F("passeport_expiration", "Date d'expiration", "Expiry date", "date"),
         F("passeport_lieu", "Lieu de délivrance", "Place of issue", req=False)]),
      bloc("Séjour au Tchad", "Stay in Chad", [
         F("date_arrivee", "Date d'arrivée prévue", "Planned arrival date", "date"),
         F("duree", "Durée du séjour (jours)", "Length of stay (days)", "number"),
         F("hote_nom", "Personne ou organisme qui vous reçoit", "Host person or organisation"),
         F("hote_adresse", "Adresse au Tchad", "Address in Chad"),
         F("hote_tel", "Téléphone de l'hôte", "Host's phone", "tel", req=False)]),
      bloc("Coordonnées", "Contact details", [
         F("adresse", "Adresse actuelle (ville, pays)", "Current address (city, country)"),
         F("telephone", "Téléphone", "Phone", "tel"),
         F("email", "Adresse électronique", "Email", "email")]),
      bloc("Photo et pièces jointes", "Photo and attachments", [
         F("photo", "Photo d'identité 4x4", "4x4 identity photo", "photo",
           aide=("Photo récente, de face, sur fond clair.", "Recent, front-facing photo on a light background.")),
         F("pieces_passeport", "Page d'identité du passeport", "Passport identity page", "pieces", req=False,
           aide=("Images JPEG ou PNG, ou PDF, 5 Mo maximum par fichier.", "JPEG or PNG images, or PDF, 5 MB maximum per file.")),
         F("pieces_invitation", "Invitation, ordre de mission ou réservation d'hôtel", "Invitation, assignment letter or hotel booking", "pieces", req=False),
         F("pieces_autres", "Billet, certificat de vaccination, autres pièces", "Ticket, vaccination certificate, other documents", "pieces", req=False)])])
