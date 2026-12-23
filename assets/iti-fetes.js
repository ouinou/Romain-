/* Calendrier des fêtes ITI : se répète tout seul chaque année. */
(function(){
  function J(y,m,d){return new Date(y,m-1,d)}
  function paques(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=(h+l-7*m+114)%31+1;return J(y,mo,da)}
  function plus(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
  function dimanche(y,m,rang){ /* rang>0 : n-ième dimanche ; -1 : dernier */
    if(rang>0){var d=J(y,m,1);while(d.getDay())d=plus(d,1);return plus(d,7*(rang-1))}
    var d=J(y,m+1,0);while(d.getDay())d=plus(d,-1);return d}
  function fetesMeres(y){var d=dimanche(y,5,-1),pent=plus(paques(y),49);return d.getTime()===pent.getTime()?plus(d,7):d}

  /* Le thème de l'année. Pour une année sans thème, le texte général s'affiche. */
  var THEMES={
    2027:{sous:'2027, l\'année de la Compétence+',
      noel:'En 2027, ITI mise sur la Compétence+ : chaque apprenant repartira avec une attestation, mais surtout avec une compétence qu\'il pourra valoriser au Cameroun, dans la région et à l\'international.',
      an:'L\'année de la réussite, du savoir-faire et du savoir-être. Nos apprenants ne repartiront pas seulement avec une attestation, mais avec une compétence reconnue ici, dans la région et à l\'international. Avec ITI, nous construisons l\'avenir de l\'Afrique en répondant aux besoins réels de nos sociétés.'}
  };

  /* Chaque fête : quand elle commence, quand elle finit (inclus), et son message. */
  var FETES=[
    {id:'noel',debut:function(y){return J(y,12,15)},fin:function(y){return J(y,12,31)},bonnet:true,neige:true,couleur:'#e8b860',
      titre:'Joyeux Noël',sous:function(y){return 'et bonne année '+(y+1)},
      texte:function(y){var t=THEMES[y+1];return 'Merci à nos apprenants, à nos partenaires et à nos clients pour la confiance accordée cette année.'+(t?' '+t.noel:' Nous vous souhaitons de belles fêtes, en famille et en paix.')}},
    {id:'nouvel-an',debut:function(y){return J(y,1,1)},fin:function(y){return J(y,1,15)},bonnet:true,neige:true,couleur:'#e8b860',
      titre:function(y){return 'Bonne année '+y},sous:function(y){var t=THEMES[y];return t?t.sous:'Meilleurs vœux de toute l\'équipe ITI'},
      texte:function(y){var t=THEMES[y];return t?t.an:'Que cette nouvelle année vous apporte la santé, la réussite dans vos projets et de nouvelles compétences. Nous serons là pour vous accompagner.'}},
    {id:'jeunesse',debut:function(y){return J(y,2,9)},fin:function(y){return J(y,2,11)},couleur:'#3fb36b',
      titre:'Bonne fête de la Jeunesse',sous:'11 février',
      texte:'La jeunesse est au cœur de ce que nous faisons à ITI. À tous les jeunes qui apprennent, créent et osent entreprendre : bonne fête.'},
    {id:'8-mars',debut:function(y){return J(y,3,6)},fin:function(y){return J(y,3,8)},couleur:'#c86bd6',
      titre:'Bonne fête du 8 mars',sous:'Journée internationale des droits des femmes',
      texte:'À toutes les femmes, et en particulier aux apprenantes, formatrices et partenaires d\'ITI : merci pour la place que vous prenez dans la technologie et l\'innovation.'},
    {id:'paques',debut:function(y){return plus(paques(y),-2)},fin:function(y){return plus(paques(y),1)},couleur:'#f2c94c',
      titre:'Joyeuses Pâques',sous:'',
      texte:'Toute l\'équipe ITI vous souhaite de joyeuses fêtes de Pâques, dans la joie et la paix, entourés de ceux que vous aimez.'},
    {id:'travail',debut:function(y){return J(y,4,29)},fin:function(y){return J(y,5,1)},couleur:'#e8501f',
      titre:'Bonne fête du Travail',sous:'1er mai',
      texte:'À tous les travailleurs, techniciens, artisans et entrepreneurs : c\'est votre travail qui fait avancer le pays. Bonne fête du 1er mai.'},
    {id:'20-mai',debut:function(y){return J(y,5,18)},fin:function(y){return J(y,5,20)},couleur:'#2fa84f',
      titre:'Bonne fête de l\'Unité',sous:'20 mai, fête nationale du Cameroun',
      texte:'Toute l\'équipe ITI souhaite une belle fête de l\'Unité à tous les Camerounais, au pays comme ailleurs.'},
    {id:'meres',debut:function(y){return plus(fetesMeres(y),-2)},fin:function(y){return fetesMeres(y)},couleur:'#e86b8a',
      titre:'Bonne fête des mères',sous:'',
      texte:'À toutes les mamans : merci pour votre force, votre patience et tout ce que vous transmettez. Bonne fête !'},
    {id:'peres',debut:function(y){return plus(dimanche(y,6,3),-2)},fin:function(y){return dimanche(y,6,3)},couleur:'#4a90d9',
      titre:'Bonne fête des pères',sous:'',
      texte:'À tous les papas : merci pour votre présence, vos conseils et vos sacrifices. Bonne fête !'}
  ];
  function val(v,y){return typeof v==='function'?v(y):v}

  var now=new Date(),y=now.getFullYear(),auj=J(y,now.getMonth()+1,now.getDate());
  var m=location.search.match(/[?&]fetes=([\w-]+)/),fete=null;
  if(m){for(var i=0;i<FETES.length;i++)if(FETES[i].id===m[1])fete=FETES[i];if(!fete)fete=FETES[0]}
  else for(var i=0;i<FETES.length;i++){var f=FETES[i];if(auj>=f.debut(y)&&auj<=f.fin(y)){fete=f;break}}
  if(!fete)return;
  var forcer=!!m;
  if(forcer&&fete.id==='nouvel-an'&&now.getMonth()===11)y++; /* aperçu de janvier prochain */

  var BONNET='<svg class="iti-bonnet" viewBox="0 0 130 100" aria-hidden="true"><defs>'+
   '<radialGradient id="ibR" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#f0342f"/><stop offset=".5" stop-color="#c8161c"/><stop offset="1" stop-color="#7a0a10"/></radialGradient>'+
   '<linearGradient id="ibT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d81f22"/><stop offset="1" stop-color="#8e0c12"/></linearGradient>'+
   '<radialGradient id="ibB" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef1f4"/><stop offset="1" stop-color="#bcc4cd"/></radialGradient>'+
   '<linearGradient id="ibF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eceff2"/><stop offset="1" stop-color="#c3cad2"/></linearGradient></defs>'+
   '<path d="M14 64 C14 36 34 16 62 12 C82 10 96 18 104 32 C110 42 112 54 112 66 L104 66 C102 52 96 42 90 38 C92 48 92 56 90 64 Z" fill="url(#ibR)"/>'+
   '<path d="M90 38 C98 44 104 56 106 70 L112 70 C112 56 108 44 100 34 Z" fill="url(#ibT)"/>'+
   '<path d="M30 40 C40 26 54 20 70 19" stroke="#fff" stroke-opacity=".22" stroke-width="6" fill="none" stroke-linecap="round"/>'+
   '<path d="M6 70 C6 60 14 58 22 58 C46 56 70 56 94 59 C102 60 104 66 104 72 C104 82 98 88 90 88 C66 86 40 86 18 88 C10 89 6 82 6 70 Z" fill="url(#ibF)"/>'+
   '<path d="M14 66 C40 63 70 63 96 66" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9" fill="none"/>'+
   '<circle cx="112" cy="78" r="13" fill="url(#ibB)"/></svg>';
  function coiffer(){
    if(!fete.bonnet)return;
    var imgs=document.querySelectorAll('img[src="/iti-logo.webp"]');
    for(var i=0;i<imgs.length;i++){var im=imgs[i],p=im.parentNode;
      if(!p||p.querySelector('.iti-bonnet'))continue;
      if(!im.complete||!im.offsetWidth){im.addEventListener('load',coiffer,{once:true});continue;}
      p.classList.add('iti-bonnet-hote');p.insertAdjacentHTML('beforeend',BONNET);
      var b=p.lastChild;b.style.left=(im.offsetLeft+im.offsetWidth*.24)+'px';b.style.top=(im.offsetTop-im.offsetHeight*.36)+'px';b.style.width=(im.offsetWidth*.42)+'px';}
  }
  function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function voeux(){
    var cle=fete.id+'-'+auj.toDateString();
    if(!forcer&&lsGet('iti-voeux')===cle)return;
    if(/\/admin/.test(location.pathname))return;
    lsSet('iti-voeux',cle);
    var sous=val(fete.sous,y);
    var d=document.createElement('div');d.className='iti-voeux';d.setAttribute('role','dialog');d.setAttribute('aria-label',val(fete.titre,y));
    d.style.setProperty('--iti-accent',fete.couleur);
    d.innerHTML='<canvas></canvas><div class="iti-carte-voeux"><button class="x" aria-label="Fermer">×</button>'+
     '<div class="logo"><img src="/iti-logo.webp" alt="ITI"></div>'+
     '<h2>'+val(fete.titre,y)+'</h2>'+(sous?'<h3>'+sous+'</h3>':'')+
     '<p>'+val(fete.texte,y)+'</p>'+
     '<div class="sig">Ouinou Ngassala Romain<span>Fondateur d\'ITI</span></div><button class="ok">Découvrir le site</button><div class="barre"></div></div>';
    document.body.appendChild(d);
    if(fete.bonnet){var logo=d.querySelector('.logo');logo.insertAdjacentHTML('beforeend',BONNET);
      var bb=logo.lastChild;bb.style.left='44px';bb.style.top='-24px';bb.style.width='56px';}
    requestAnimationFrame(function(){requestAnimationFrame(function(){d.classList.add('ouvert')})});
    var c=d.querySelector('canvas'),x=c.getContext('2d'),fl=[],run=true,red=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function taille(){c.width=innerWidth;c.height=innerHeight}taille();addEventListener('resize',taille);
    var n=fete.neige?70:38;
    for(var i=0;i<n;i++)fl.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.6,v:.35+Math.random()*1,o:Math.random()*6});
    function anim(){if(!run)return;x.clearRect(0,0,c.width,c.height);
      for(var i=0;i<fl.length;i++){var f=fl[i];f.y+=f.v;f.o+=.01;f.x+=Math.sin(f.o)*.4;if(f.y>c.height+5){f.y=-5;f.x=Math.random()*c.width}
        x.beginPath();x.globalAlpha=.35+f.r/6;x.fillStyle=fete.neige?'#fff':fete.couleur;
        if(fete.neige)x.arc(f.x,f.y,f.r,0,6.283);else x.ellipse(f.x,f.y,f.r*1.4,f.r*.8,f.o,0,6.283);x.fill()}
      x.globalAlpha=1;requestAnimationFrame(anim)}
    if(!red)anim();
    function fermer(){if(!run)return;run=false;d.classList.remove('ouvert');setTimeout(function(){d.remove()},600)}
    d.querySelector('.ok').onclick=fermer;d.querySelector('.x').onclick=fermer;
    d.addEventListener('click',function(e){if(e.target===d||e.target===c)fermer()});
    addEventListener('keydown',function(e){if(e.key==='Escape')fermer()});
    setTimeout(fermer,12000);
  }
  function go(){coiffer();if(fete.bonnet){new MutationObserver(coiffer).observe(document.body,{childList:true,subtree:true});addEventListener('resize',function(){document.querySelectorAll('.iti-bonnet-hote > .iti-bonnet').forEach(function(b){b.remove()});coiffer()})}setTimeout(voeux,900)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
