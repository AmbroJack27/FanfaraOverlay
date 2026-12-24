/* Fanfara 0.11 — skin «Foresta elfica»: the grove behind the page (moonbeam, fireflies, a few falling
   leaves) and a cloud of glowing fireflies and leaves when you press a moonstone button. */
(function(){
  var root=document.documentElement; root.classList.add('skin-foresta');
  var SRC=(document.currentScript&&document.currentScript.src)||'';
  function strip(){ var all=root.className.split(/\s+/).filter(Boolean), c=all.filter(function(x){ return x.indexOf('fan-t-')!==0; });
    if(c.length!==all.length) root.className=c.join(' '); if(!root.classList.contains('skin-foresta')) root.classList.add('skin-foresta'); }
  strip(); try{ new MutationObserver(strip).observe(root,{attributes:true,attributeFilter:['class']}); }catch(e){}
  var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}

  function leafPath(cx,s){ cx.beginPath(); cx.moveTo(0,-s); cx.quadraticCurveTo(s*.8,0,0,s); cx.quadraticCurveTo(-s*.8,0,0,-s); cx.fill(); }
  function grove(){
    if(document.getElementById('fobg')) return;
    var b=document.createElement('div'); b.id='fobg'; b.innerHTML='<div class="moon"></div><canvas></canvas>';
    document.body.insertBefore(b, document.body.firstChild);
    var base=SRC.replace(/[^\/]*$/,''), pics=['sfondo.webp','sfondo.png'], k=0;
    (function tryPic(){ if(k>=pics.length) return; var im=new Image(); im.onload=function(){ b.classList.add('pic'); b.style.setProperty('--fopic','url("'+im.src+'")'); }; im.onerror=function(){ k++; tryPic(); }; im.src=base+pics[k]; })();
    var cv=b.querySelector('canvas'), cx=cv.getContext('2d'), F=[], L=[];
    function rs(){ cv.width=innerWidth*devicePixelRatio; cv.height=innerHeight*devicePixelRatio; } rs(); addEventListener('resize',rs);
    for(var i=0;i<46;i++) F.push({x:Math.random(),y:Math.random(),vx:(Math.random()-.5)*.0006,vy:(Math.random()-.5)*.0004,ph:Math.random()*6.28,s:1+Math.random()*1.6});
    for(var j=0;j<7;j++) L.push({x:Math.random(),y:Math.random(),r:Math.random()*6.28,vr:(Math.random()-.5)*.02,v:.0006+Math.random()*.0008,s:5+Math.random()*4});
    (function loop(){
      if(!document.hidden){ cx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); cx.clearRect(0,0,innerWidth,innerHeight);
        F.forEach(function(f){ if(!still){ f.ph+=.03; f.x+=f.vx+Math.sin(f.ph*.7)*.0003; f.y+=f.vy+Math.cos(f.ph*.5)*.0003; if(f.x<0)f.x=1; if(f.x>1)f.x=0; if(f.y<0)f.y=1; if(f.y>1)f.y=0; }
          var a=.35+.65*Math.max(0,Math.sin(f.ph)), x=f.x*innerWidth, y=f.y*innerHeight;
          var g=cx.createRadialGradient(x,y,0,x,y,f.s*6); g.addColorStop(0,'rgba(255,230,140,'+(.55*a)+')'); g.addColorStop(1,'rgba(255,230,140,0)');
          cx.globalAlpha=1; cx.fillStyle=g; cx.beginPath(); cx.arc(x,y,f.s*6,0,7); cx.fill();
          cx.fillStyle='rgba(255,246,200,'+a+')'; cx.beginPath(); cx.arc(x,y,f.s*.8,0,7); cx.fill(); });
        L.forEach(function(l){ if(!still){ l.y+=l.v; l.x+=Math.sin(l.y*12)*.0008; l.r+=l.vr; if(l.y>1.05){ l.y=-.05; l.x=Math.random(); } }
          cx.save(); cx.globalAlpha=.55; cx.translate(l.x*innerWidth,l.y*innerHeight); cx.rotate(l.r); cx.fillStyle='#5f9e78'; leafPath(cx,l.s); cx.restore(); }); }
      requestAnimationFrame(loop); })();
  }
  // a burst of fireflies and little leaves from a moonstone button
  var fx=null, fcx=null, C=[];
  function burst(x,y){
    if(still) return;
    if(!fx){ fx=document.createElement('canvas'); fx.id='fofx'; document.body.appendChild(fx); fcx=fx.getContext('2d');
      var rs=function(){ fx.width=innerWidth*devicePixelRatio; fx.height=innerHeight*devicePixelRatio; }; rs(); addEventListener('resize',rs); tick(); }
    for(var i=0;i<30;i++){ var a=Math.random()*6.28, v=1+Math.random()*3.5;
      C.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.2,l:1,leaf:i%3===0,r:Math.random()*6.28,s:i%3===0?4+Math.random()*3:1.2+Math.random()*1.5}); }
  }
  function tick(){
    fcx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); fcx.clearRect(0,0,innerWidth,innerHeight);
    C=C.filter(function(p){ p.x+=p.vx; p.y+=p.vy; p.vx*=.96; p.vy=p.vy*.96+(p.leaf?.05:-.02); p.r+=.08; p.l-=.011; if(p.l<=0) return false;
      fcx.save(); fcx.globalAlpha=p.l; fcx.translate(p.x,p.y);
      if(p.leaf){ fcx.rotate(p.r); fcx.fillStyle='#7fc79a'; leafPath(fcx,p.s); }
      else { fcx.shadowColor='#ffe48a'; fcx.shadowBlur=12; fcx.fillStyle='#fff3c0'; fcx.beginPath(); fcx.arc(0,0,p.s,0,7); fcx.fill(); }
      fcx.restore(); return true; });
    requestAnimationFrame(tick);
  }
  document.addEventListener('click',function(e){
    var t=e.target.closest && e.target.closest('.cta,.chronb,.btn.primary,.btn.pri,.startbtn'); if(t) burst(e.clientX,e.clientY);
  },true);
  function moon(){ var n=document.querySelector('.fnav'); if(!n || n.querySelector('.fomoon')) return !!n; n.insertAdjacentHTML('afterbegin','<span class="fomoon" aria-hidden="true"></span>'); return true; }
  function boot(){ grove(); var tries=0, iv=setInterval(function(){ if(moon() || ++tries>40) clearInterval(iv); },150); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
