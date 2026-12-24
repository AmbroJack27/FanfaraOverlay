/* Fanfara 0.11 — skin «Regno dell'abisso»: the scene behind the page and the effect when you press a main button. */
(function(){
  var ID='abisso', root=document.documentElement; root.classList.add('skin-'+ID);
  var SRC=(document.currentScript&&document.currentScript.src)||'';
  function strip(){ var all=root.className.split(/\s+/).filter(Boolean), c=all.filter(function(x){ return x.indexOf('fan-t-')!==0; });
    if(c.length!==all.length) root.className=c.join(' '); if(!root.classList.contains('skin-'+ID)) root.classList.add('skin-'+ID); }
  strip(); try{ new MutationObserver(strip).observe(root,{attributes:true,attributeFilter:['class']}); }catch(e){}
  var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
  var AMB={"n": 36, "dir": -1, "s": [2, 6], "v": [0.0006, 0.0016], "sway": 0.0007, "c": ["rgba(200,245,250,.8)", "rgba(160,230,240,.7)"], "alpha": 0.7, "tw": false, "glow": false, "kind": "bubble"}, BURST={"n": 20, "up": true, "v": [1.5, 4], "s": [3, 8], "c": ["rgba(220,250,255,.9)", "rgba(160,235,240,.9)"], "drag": 0.97, "g": -0.05, "fade": 0.012, "kind": "bubble"};
  function scene(){
    if(document.getElementById('skbg')) return;
    var b=document.createElement('div'); b.id='skbg'; b.innerHTML='<div class="rays"></div><canvas></canvas>'; document.body.insertBefore(b, document.body.firstChild);
    var base=SRC.replace(/[^\/]*$/,''), pics=['sfondo.webp','sfondo.png'], k=0;
    (function tryPic(){ if(k>=pics.length) return; var im=new Image(); im.onload=function(){ b.classList.add('pic'); b.style.setProperty('--skpic','url("'+im.src+'")'); }; im.onerror=function(){ k++; tryPic(); }; im.src=base+pics[k]; })();
    var cv=b.querySelector('canvas'), cx=cv.getContext('2d'), P=[];
    function rs(){ cv.width=innerWidth*devicePixelRatio; cv.height=innerHeight*devicePixelRatio; } rs(); addEventListener('resize',rs);
    var fxl=root.getAttribute('data-fx'); var N=fxl==='low'?Math.round(AMB.n/2):AMB.n;
    for(var i=0;i<N;i++) P.push(newP(true));
    function newP(any){ return {x:Math.random(), y:any?Math.random():(AMB.dir<0?1.05:-.05), s:AMB.s[0]+Math.random()*(AMB.s[1]-AMB.s[0]), v:AMB.v[0]+Math.random()*(AMB.v[1]-AMB.v[0]), ph:Math.random()*6.28, c:AMB.c[Math.floor(Math.random()*AMB.c.length)]}; }
    (function loop(){
      if(!document.hidden && root.getAttribute('data-fx')!=='off'){ cx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); cx.clearRect(0,0,innerWidth,innerHeight);
        P.forEach(function(p,idx){ if(!still){ p.y+=AMB.dir*p.v; p.ph+=.03; p.x+=Math.sin(p.ph)*AMB.sway; if(p.y<-.06||p.y>1.06) P[idx]=newP(false); }
          var x=p.x*innerWidth, y=p.y*innerHeight, a=AMB.tw?(.35+.65*Math.abs(Math.sin(p.ph*1.3))):.8;
          cx.globalAlpha=a*AMB.alpha;
          if(AMB.kind==='bubble'){ cx.strokeStyle=p.c; cx.lineWidth=1; cx.beginPath(); cx.arc(x,y,p.s,0,7); cx.stroke(); cx.fillStyle='rgba(255,255,255,.35)'; cx.beginPath(); cx.arc(x-p.s*.35,y-p.s*.35,p.s*.25,0,7); cx.fill(); }
          else if(AMB.kind==='rain'){ cx.strokeStyle=p.c; cx.lineWidth=1; cx.beginPath(); cx.moveTo(x,y); cx.lineTo(x-2,y+p.s*8); cx.stroke(); }
          else if(AMB.kind==='cloud'){ var g=cx.createRadialGradient(x,y,0,x,y,p.s); g.addColorStop(0,p.c); g.addColorStop(1,'rgba(255,255,255,0)'); cx.fillStyle=g; cx.beginPath(); cx.arc(x,y,p.s,0,7); cx.fill(); }
          else { if(AMB.glow){ cx.shadowColor=p.c; cx.shadowBlur=8; } cx.fillStyle=p.c; cx.beginPath(); cx.arc(x,y,p.s,0,7); cx.fill(); cx.shadowBlur=0; } }); }
      requestAnimationFrame(loop); })();
  }
  var fx=null, fcx=null, C=[];
  function burst(x,y){
    if(still || root.getAttribute('data-fx')==='off') return;
    if(!fx){ fx=document.createElement('canvas'); fx.id='skfx'; document.body.appendChild(fx); fcx=fx.getContext('2d');
      var rs=function(){ fx.width=innerWidth*devicePixelRatio; fx.height=innerHeight*devicePixelRatio; }; rs(); addEventListener('resize',rs); tick(); }
    for(var i=0;i<BURST.n;i++){ var a=BURST.up?(-Math.PI/2+(Math.random()-.5)*2):Math.random()*6.28, v=BURST.v[0]+Math.random()*(BURST.v[1]-BURST.v[0]);
      C.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,s:BURST.s[0]+Math.random()*(BURST.s[1]-BURST.s[0]),c:BURST.c[i%BURST.c.length],r:Math.random()*6.28}); }
  }
  function tick(){
    fcx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); fcx.clearRect(0,0,innerWidth,innerHeight);
    C=C.filter(function(p){ p.x+=p.vx; p.y+=p.vy; p.vx*=BURST.drag; p.vy=p.vy*BURST.drag+BURST.g; p.r+=.1; p.l-=BURST.fade; if(p.l<=0) return false;
      fcx.save(); fcx.globalAlpha=p.l; fcx.translate(p.x,p.y);
      if(BURST.kind==='streak'){ fcx.strokeStyle=p.c; fcx.lineWidth=p.s; fcx.shadowColor=p.c; fcx.shadowBlur=10; fcx.beginPath(); fcx.moveTo(0,0); fcx.lineTo(-p.vx*3,-p.vy*3); fcx.stroke(); }
      else if(BURST.kind==='bubble'){ fcx.strokeStyle=p.c; fcx.lineWidth=1.2; fcx.beginPath(); fcx.arc(0,0,p.s,0,7); fcx.stroke(); }
      else if(BURST.kind==='feather'){ fcx.rotate(p.r); fcx.fillStyle=p.c; fcx.beginPath(); fcx.ellipse(0,0,p.s,p.s*.35,0,0,7); fcx.fill(); }
      else { fcx.shadowColor=p.c; fcx.shadowBlur=10; fcx.fillStyle=p.c; fcx.beginPath(); fcx.arc(0,0,p.s,0,7); fcx.fill(); }
      fcx.restore(); return true; });
    requestAnimationFrame(tick);
  }
  document.addEventListener('click',function(e){ var t=e.target.closest && e.target.closest('.cta,.chronb,.btn.primary,.btn.pri,.btn.gold,.startbtn'); if(t) burst(e.clientX,e.clientY); },true);
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',scene); else scene();
})();
