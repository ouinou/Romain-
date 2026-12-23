(function(){
  var now=new Date(), debut=new Date(2026,11,1), fin=new Date(2027,0,16);
  var forcer=/[?&]fetes=1/.test(location.search);
  if(!forcer&&(now<debut||now>=fin))return;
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
    var jour=now.toISOString().slice(0,10);
    if(!forcer&&lsGet('iti-voeux')===jour)return;
    if(/\/admin/.test(location.pathname))return;
    lsSet('iti-voeux',jour);
    var annee=now.getMonth()===0?now.getFullYear():now.getFullYear()+1;
    var d=document.createElement('div');d.className='iti-voeux';d.setAttribute('role','dialog');d.setAttribute('aria-label','Vœux de fin d\'année');
    d.innerHTML='<canvas></canvas><div class="iti-carte-voeux"><button class="x" aria-label="Fermer">×</button>'+
     '<div class="logo"><img src="/iti-logo.webp" alt="ITI"></div>'+
     '<h2>Joyeux Noël</h2><h3>et bonne année '+annee+'</h3>'+
     '<p>Merci à nos apprenants, à nos partenaires et à nos clients pour la confiance accordée cette année. Nous vous souhaitons de belles fêtes, en famille et en paix.</p>'+
     '<div class="sig">L\'équipe ITI</div><button class="ok">Découvrir le site</button><div class="barre"></div></div>';
    document.body.appendChild(d);
    var logo=d.querySelector('.logo');logo.insertAdjacentHTML('beforeend',BONNET);
    var bb=logo.lastChild;bb.style.left='44px';bb.style.top='-24px';bb.style.width='56px';
    requestAnimationFrame(function(){requestAnimationFrame(function(){d.classList.add('ouvert')})});
    var c=d.querySelector('canvas'),x=c.getContext('2d'),fl=[],run=true,red=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function taille(){c.width=innerWidth;c.height=innerHeight}taille();addEventListener('resize',taille);
    for(var i=0;i<70;i++)fl.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.6,v:.4+Math.random()*1.1,o:Math.random()*6});
    function anim(){if(!run)return;x.clearRect(0,0,c.width,c.height);
      for(var i=0;i<fl.length;i++){var f=fl[i];f.y+=f.v;f.o+=.01;f.x+=Math.sin(f.o)*.4;if(f.y>c.height+5){f.y=-5;f.x=Math.random()*c.width}
        x.beginPath();x.arc(f.x,f.y,f.r,0,6.283);x.fillStyle='rgba(255,255,255,'+(.35+f.r/6)+')';x.fill()}
      requestAnimationFrame(anim)}
    if(!red)anim();
    function fermer(){if(!run)return;run=false;d.classList.remove('ouvert');setTimeout(function(){d.remove()},600)}
    d.querySelector('.ok').onclick=fermer;d.querySelector('.x').onclick=fermer;
    d.addEventListener('click',function(e){if(e.target===d||e.target===c)fermer()});
    addEventListener('keydown',function(e){if(e.key==='Escape')fermer()});
    setTimeout(fermer,12000);
  }
  function go(){coiffer();new MutationObserver(coiffer).observe(document.body,{childList:true,subtree:true});addEventListener('resize',function(){document.querySelectorAll('.iti-bonnet-hote > .iti-bonnet').forEach(function(b){b.remove()});coiffer()});setTimeout(voeux,900)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
