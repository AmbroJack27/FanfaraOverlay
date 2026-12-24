/* Fanfara 0.11 — skin «Fanfara»: the stage behind the page (spotlights, curtains, falling gold dust),
   the brass stars on the menu rod, and a burst of gold confetti on the gold buttons. */
(function(){
  var root=document.documentElement; root.classList.add('skin-fanfara');
  // the skin owns the whole look: the per-theme rules of the old themes (fan-t-…) must not paint on top of it
  function strip(){ var c=root.className.split(/\s+/).filter(function(x){ return x && x.indexOf('fan-t-')!==0; }); if(c.length!==root.className.split(/\s+/).filter(Boolean).length) root.className=c.join(' '); if(!root.classList.contains('skin-fanfara')) root.classList.add('skin-fanfara'); }
  strip(); try{ new MutationObserver(strip).observe(root,{attributes:true,attributeFilter:['class']}); }catch(e){}
  var SRC=(document.currentScript&&document.currentScript.src)||'';
  var STAR='<svg viewBox="0 0 24 24"><defs><linearGradient id="skg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1bf"/><stop offset=".5" stop-color="#f5c242"/><stop offset="1" stop-color="#a8721c"/></linearGradient></defs><path d="M12 1.5l2.6 6.9 7.4.4-5.7 4.7 1.9 7.2L12 16.6l-6.2 4.1 1.9-7.2-5.7-4.7 7.4-.4z" fill="url(#skg)"/></svg>';
  var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
  function stage(){
    if(document.getElementById('skbg')) return;
    var b=document.createElement('div'); b.id='skbg';
    b.innerHTML='<div class="beam b1"></div><div class="beam b2"></div><div class="floor"></div><div class="cur l"></div><div class="cur r"></div><div class="val"></div><canvas></canvas>';
    document.body.insertBefore(b, document.body.firstChild);
    // the stage picture (Gemini + Upscayl): if it is there, it replaces the drawn curtains and beams; the gold dust stays on top
    var here=(document.currentScript&&document.currentScript.src)||SRC, base=here.replace(/[^\/]*$/,'');
    var pics=['sfondo.webp','sfondo.png'], k=0;
    (function tryPic(){ if(k>=pics.length) return; var im=new Image(); im.onload=function(){ b.classList.add('pic'); b.style.setProperty('--skpic','url("'+im.src+'")'); }; im.onerror=function(){ k++; tryPic(); }; im.src=base+pics[k]; })();
    var cv=b.querySelector('canvas'), cx=cv.getContext('2d'), P=[];
    function rs(){ cv.width=innerWidth*devicePixelRatio; cv.height=innerHeight*devicePixelRatio; } rs(); addEventListener('resize',rs);
    for(var i=0;i<90;i++) P.push({x:Math.random(),y:Math.random(),s:.6+Math.random()*1.8,v:.00012+Math.random()*.00035,w:Math.random()*6.28,a:.25+Math.random()*.6});
    (function loop(){
      if(!document.hidden){ cx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); cx.clearRect(0,0,innerWidth,innerHeight);
        P.forEach(function(p){ if(!still){ p.y+=p.v; p.w+=.02; if(p.y>1.02){ p.y=-.02; p.x=Math.random(); } }
          var x=(p.x+Math.sin(p.w)*.004)*innerWidth, y=p.y*innerHeight;
          cx.globalAlpha=p.a*(.6+.4*Math.sin(p.w*2)); cx.fillStyle=p.s>1.8?'#ffe9a3':'#f5c242'; cx.beginPath(); cx.arc(x,y,p.s,0,7); cx.fill(); }); }
      requestAnimationFrame(loop); })();
  }
  function menu(){
    var n=document.querySelector('.fnav'); if(!n || n.querySelector('.skstar')) return;
    n.insertAdjacentHTML('afterbegin','<span class="skstar l">'+STAR+'</span><span class="skstar r">'+STAR+'</span>');
  }
  // gold confetti from the gold buttons
  var fx=null, fcx=null, C=[];
  function confetti(x,y){
    if(still) return;
    if(!fx){ fx=document.createElement('canvas'); fx.id='skfx'; document.body.appendChild(fx); fcx=fx.getContext('2d');
      var rs=function(){ fx.width=innerWidth*devicePixelRatio; fx.height=innerHeight*devicePixelRatio; }; rs(); addEventListener('resize',rs); tick(); }
    for(var i=0;i<34;i++){ var a=Math.random()*6.28, v=2+Math.random()*5;
      C.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3,r:Math.random()*6.28,vr:(Math.random()-.5)*.4,w:4+Math.random()*5,h:2+Math.random()*3,l:1,c:['#ffe9a3','#f5c242','#c9902b','#ffffff'][i%4],star:i%5===0}); }
  }
  function tick(){
    fcx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); fcx.clearRect(0,0,innerWidth,innerHeight);
    C=C.filter(function(p){ p.x+=p.vx; p.y+=p.vy; p.vy+=.18; p.vx*=.98; p.r+=p.vr; p.l-=.014; if(p.l<=0) return false;
      fcx.save(); fcx.globalAlpha=p.l; fcx.translate(p.x,p.y); fcx.rotate(p.r); fcx.fillStyle=p.c;
      if(p.star){ fcx.font='12px serif'; fcx.fillText('✦',-5,5); } else fcx.fillRect(-p.w/2,-p.h/2,p.w,p.h); fcx.restore(); return true; });
    requestAnimationFrame(tick);
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest && e.target.closest('.cta,.chronb,.btn.primary,.startbtn,[data-sk-confetti]'); if(t) confetti(e.clientX,e.clientY);
  },true);
  function boot(){ stage(); var tries=0, iv=setInterval(function(){ menu(); if(document.querySelector('.fnav .skstar')||++tries>40) clearInterval(iv); },150); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
