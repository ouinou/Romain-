"""Ajoute à l'admin l'envoi de fichiers (vidéo, image, PDF, Word...) dans les articles,
et leur affichage (carte de téléchargement, image) sur la page article.
Usage : python3 -I outils/medias-articles.py site-en-ligne"""
import sys, os, re, hashlib, glob
site = sys.argv[1]
assets = os.path.join(site, 'assets')
[bundle] = [f for f in glob.glob(assets + '/index-iti*.js')]
s = open(bundle, encoding='utf-8').read()
assert 'function ItiJoindre' not in s, 'déjà appliqué'

COMPOSANT = r'''function ItiJoindre({onAjout}){const f=_.useRef(onAjout);f.current=onAjout;const[e,t]=_.useState("");const[o,p]=_.useState(!1);const i=_.useRef(null);
async function choisir(ev){const x=ev.target.files&&ev.target.files[0];ev.target.value="";if(!x)return;
if(x.size>50*1048576){t("Fichier trop lourd ("+Math.round(x.size/1048576)+" Mo). Maximum 50 Mo. Pour une vidéo plus lourde, mets-la sur YouTube et colle son lien juste au-dessus.");return}
p(!0);t("Envoi de « "+x.name+" » en cours, ne ferme pas la fenêtre…");const u=await lS(x);p(!1);
if(!u){t("L'envoi a échoué. Vérifie ta connexion internet et réessaie.");return}
const n=x.name.replace(/[|\r\n]/g," ").trim(),ty=x.type||"";let a;
if(ty.startsWith("video/"))a="\n\nVIDEO:"+u+"\n\n";else if(ty.startsWith("image/"))a="\n\nIMAGE:"+u+"|"+n+"\n\n";else a="\n\nFICHIER:"+n+"|"+u+"\n\n";
f.current(a);t("« "+x.name+" » a été ajouté à la fin de l'article. Clique sur Enregistrer pour le publier.")}
return l.jsxs("div",{className:"mb-2",children:[l.jsx("input",{ref:i,type:"file",accept:"video/*,image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip",style:{display:"none"},onChange:choisir}),l.jsx("button",{type:"button",disabled:o,onClick:()=>i.current&&i.current.click(),className:"bg-primary text-white px-3 py-1.5 rounded text-sm font-semibold whitespace-nowrap",children:o?"Envoi en cours…":"Joindre un fichier : vidéo, image, PDF, Word…"}),e?l.jsx("p",{className:"text-xs text-gray-600 mt-1",children:e}):null]})}
'''
s = s.replace('function i6(', COMPOSANT + 'function i6(', 1)

a = 'children:"▶ Insérer vidéo"})]}),l.jsx("textarea"'
assert s.count(a) == 1
s = s.replace(a, 'children:"▶ Insérer vidéo"})]}),l.jsx(ItiJoindre,{onAjout:A=>r({...s,content:(s.content||"")+A})}),l.jsx("textarea"')

b = 'if(c.startsWith("BTN:"))'
assert s.count(b) == 1
RENDU = r'''if(c.startsWith("FICHIER:")){const f=c.slice(8).split("|"),h=(f[0]||"Document").trim(),m=f.slice(1).join("|").trim();if(!/^https:\/\//i.test(m))return null;const x=(h.includes(".")?h.split(".").pop():"").toUpperCase().slice(0,4)||"DOC";return l.jsxs("a",{href:m+(m.includes("?")?"&":"?")+"download="+encodeURIComponent(h),rel:"noopener",className:"iti-fichier",children:[l.jsx("span",{className:"iti-fichier-type",children:x}),l.jsxs("span",{className:"iti-fichier-nom",children:[h,l.jsx("small",{children:"Télécharger le fichier"})]})]},d)}if(c.startsWith("IMAGE:")){const f=c.slice(6).split("|"),m=(f[0]||"").trim();if(!/^https:\/\//i.test(m))return null;return l.jsx("figure",{className:"my-8",children:l.jsx("img",{src:m,alt:(f[1]||"").trim(),loading:"lazy",className:"w-full rounded-xl shadow-lg"})},d)}'''
s = s.replace(b, RENDU + b)

# Astuce sous le champ
s = s.replace("children:'Astuce : colle ton lien YouTube ci-dessus et clique \"Insérer vidéo\"'",
              "children:'Astuce : colle un lien YouTube et clique « Insérer vidéo », ou envoie directement un fichier depuis ton ordinateur ou ton téléphone (50 Mo maximum).'")

h = hashlib.sha1(s.encode()).hexdigest()[:8]
nouveau = os.path.join(assets, 'index-iti%s.js' % h)
open(nouveau, 'w', encoding='utf-8').write(s)
os.remove(bundle)
ancien, neuf = os.path.basename(bundle), os.path.basename(nouveau)
for f in ['index.html', '404.html', 'admin/index.html']:
    p = os.path.join(site, f)
    if os.path.exists(p):
        t = open(p, encoding='utf-8').read()
        if ancien in t:
            open(p, 'w', encoding='utf-8').write(t.replace(ancien, neuf))
print(ancien, '->', neuf)
