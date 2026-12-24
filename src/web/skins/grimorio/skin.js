/* Fanfara 0.11 — skin «Grimorio»: the candle-lit study behind the page, brass corners and runes on the
   spell-book menu, and teal magic sparks rising from the wax seals when you press them. */
(function(){
  var root=document.documentElement; root.classList.add('skin-grimorio');
  // the skin owns the whole look: the per-theme rules of the old themes (fan-t-…) must not paint on top of it
  function strip(){ var c=root.className.split(/\s+/).filter(function(x){ return x && x.indexOf('fan-t-')!==0; }); if(c.length!==root.className.split(/\s+/).filter(Boolean).length) root.className=c.join(' '); if(!root.classList.contains('skin-grimorio')) root.classList.add('skin-grimorio'); }
  strip(); try{ new MutationObserver(strip).observe(root,{attributes:true,attributeFilter:['class']}); }catch(e){}
  var SRC=(document.currentScript&&document.currentScript.src)||'';
  var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
  var CORNER='<svg viewBox="0 0 30 30"><defs><linearGradient id="grg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".55" stop-color="#c9a24a"/><stop offset="1" stop-color="#7a5a1c"/></linearGradient></defs>'+
    '<path d="M2 2h26l-6 6H8v14l-6 6z" fill="url(#grg)" stroke="#5a3d10" stroke-width=".8"/><circle cx="6.5" cy="6.5" r="2.2" fill="#fff3c8" stroke="#7a5a1c" stroke-width=".6"/></svg>';
  var RUNES='ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛋᛏᛒᛖᛗᛚᛜᛞᛟ';
  function study(){
    if(document.getElementById('grbg')) return;
    var b=document.createElement('div'); b.id='grbg';
    b.innerHTML='<div class="glow g1"></div><div class="glow g2"></div><div class="vig"></div><canvas></canvas>';
    document.body.insertBefore(b, document.body.firstChild);
    var base=SRC.replace(/[^\/]*$/,''), pics=['sfondo.webp','sfondo.png'], k=0;
    (function tryPic(){ if(k>=pics.length) return; var im=new Image(); im.onload=function(){ b.classList.add('pic'); b.style.setProperty('--grpic','url("'+im.src+'")'); }; im.onerror=function(){ k++; tryPic(); }; im.src=base+pics[k]; })();
    var cv=b.querySelector('canvas'), cx=cv.getContext('2d'), P=[];
    function rs(){ cv.width=innerWidth*devicePixelRatio; cv.height=innerHeight*devicePixelRatio; } rs(); addEventListener('resize',rs);
    for(var i=0;i<60;i++) P.push({x:Math.random(),y:Math.random(),s:.5+Math.random()*1.4,v:.00005+Math.random()*.00018,w:Math.random()*6.28,a:.15+Math.random()*.4});
    (function loop(){
      if(!document.hidden){ cx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); cx.clearRect(0,0,innerWidth,innerHeight);
        P.forEach(function(p){ if(!still){ p.y-=p.v; p.w+=.012; if(p.y<-.02){ p.y=1.02; p.x=Math.random(); } }
          cx.globalAlpha=p.a*(.7+.3*Math.sin(p.w*3)); cx.fillStyle='#ffd9a0'; cx.beginPath(); cx.arc((p.x+Math.sin(p.w)*.006)*innerWidth,p.y*innerHeight,p.s,0,7); cx.fill(); }); }
      requestAnimationFrame(loop); })();
  }
  function book(){
    var n=document.querySelector('.fnav'); if(!n || n.querySelector('.grc')) return;
    n.insertAdjacentHTML('afterbegin','<span class="grc" hidden></span>');   // marker: the painted cover has its own brass corners
    n.querySelectorAll('a').forEach(function(a,i){ if(!a.querySelector('.grr')) a.insertAdjacentHTML('beforeend','<i class="grr">'+RUNES.charAt((i*7)%RUNES.length)+'</i>'); });
  }
  // teal sparks and little runes rising from a pressed wax seal
  var fx=null, fcx=null, C=[];
  function sparks(x,y){
    if(still) return;
    if(!fx){ fx=document.createElement('canvas'); fx.id='grfx'; document.body.appendChild(fx); fcx=fx.getContext('2d');
      var rs=function(){ fx.width=innerWidth*devicePixelRatio; fx.height=innerHeight*devicePixelRatio; }; rs(); addEventListener('resize',rs); tick(); }
    for(var i=0;i<22;i++){ var a=-Math.PI/2+(Math.random()-.5)*1.6, v=1.5+Math.random()*3.2;
      C.push({x:x+(Math.random()-.5)*30,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,r:i%4===0?RUNES.charAt(Math.floor(Math.random()*RUNES.length)):'',s:1+Math.random()*2}); }
  }
  function tick(){
    fcx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); fcx.clearRect(0,0,innerWidth,innerHeight);
    C=C.filter(function(p){ p.x+=p.vx; p.y+=p.vy; p.vy*=.97; p.vx*=.97; p.vy-=.02; p.l-=.012; if(p.l<=0) return false;
      fcx.globalAlpha=p.l; fcx.shadowColor='#46e3cf'; fcx.shadowBlur=10; fcx.fillStyle='#8ff5e8';
      if(p.r){ fcx.font='16px Georgia,serif'; fcx.fillText(p.r,p.x-5,p.y); } else { fcx.beginPath(); fcx.arc(p.x,p.y,p.s,0,7); fcx.fill(); }
      fcx.shadowBlur=0; return true; });
    requestAnimationFrame(tick);
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest && e.target.closest('.cta,.chronb,.btn.primary,.btn.pri,.startbtn'); if(t) sparks(e.clientX,e.clientY);
  },true);
  function boot(){ study(); book(); var tries=0, iv=setInterval(function(){ book(); if(document.querySelector('.fnav .grc')||++tries>40) clearInterval(iv); },150); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
