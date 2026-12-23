"""L'envoi de fichiers passe par la fonction iti-upload (mot de passe admin vérifié côté serveur)."""
import sys, os, glob, hashlib
site = sys.argv[1]; assets = os.path.join(site, 'assets')
[bundle] = glob.glob(assets + '/index-iti*.js')
s = open(bundle, encoding='utf-8').read()
i = s.index('async function lS(t){'); j = s.index('const ki=Object.freeze', i)
ancien = s[i:j]
assert 'uploadToSignedUrl' not in ancien
nouveau = ('async function lS(t){try{const e=await fetch(GM+"/functions/v1/iti-upload",{method:"POST",'
  'headers:{"Content-Type":"application/json",apikey:KM},body:JSON.stringify({password:sessionStorage.getItem("iti_admin_pwd")||"",filename:t.name})});'
  'if(!e.ok){if(e.status===401)alert("Session admin expirée : déconnecte-toi puis reconnecte-toi avec ton mot de passe, et recommence l\'envoi.");'
  'else if(e.status===400)alert("Ce type de fichier n\'est pas accepté.");return null}'
  'const s=await e.json(),{error:r}=await Ei.storage.from("iti-images").uploadToSignedUrl(s.path,s.token,t,{contentType:t.type||void 0});'
  'return r?null:s.publicUrl}catch{return null}}')
s = s.replace(ancien, nouveau)
h = hashlib.sha1(s.encode()).hexdigest()[:8]
out = os.path.join(assets, 'index-iti%s.js' % h); open(out, 'w', encoding='utf-8').write(s); os.remove(bundle)
a, n = os.path.basename(bundle), os.path.basename(out)
for f in ['index.html', '404.html', 'admin/index.html']:
    p = os.path.join(site, f)
    if os.path.exists(p):
        t = open(p, encoding='utf-8').read()
        if a in t: open(p, 'w', encoding='utf-8').write(t.replace(a, n))
print(a, '->', n)
