/* Fanfara 0.10.1 — the shell (app.html).
   The menu and the theme's scene are loaded once, here. Each section (Home, Collezione, Classifica…) loads in a frame
   on the right: when you move, the new section loads behind the one you are looking at and appears with a short
   dissolve only when it is ready — no blank page, no pieces popping in, and the menu never reloads.
   The app talks to this page only: what it sends for «the page» is passed on to the section that is showing (run),
   and what a section sends to the app comes through here (fanRelay). See themes.js (shell part) and nav.js. */
(function(){
  var stage=document.getElementById('fan-shell-stage');
  var HOST=!!(window.chrome && window.chrome.webview);
  var SECTIONS=['home','collection','history','progressi','classifica','attivita','profilo','settings','guide','feedback','hunter'];
  var cur=null, next=null, target=null, waitT=0, curPage='';
  /* sections you have seen stay ready, hidden (the last few): going back to one is immediate, and the app refreshes
     its data as it appears. Hovering a menu entry also starts loading that section ahead. */
  var KEEP=5, asker=null, askT=0;
  function framesAll(){ return [].slice.call(stage.querySelectorAll('iframe')); }
  function cachedFor(page){ var f=null; framesAll().forEach(function(x){ if(x.dataset.page===page && x!==cur) f=x; }); return f; }
  function trim(){ var hid=framesAll().filter(function(x){ return x!==cur && x!==next; });
    hid.sort(function(a,b){ return (+a.dataset.used||0)-(+b.dataset.used||0); });
    while(hid.length>KEEP){ hid.shift().remove(); } }

  function Q(k){ var m=location.search.match(new RegExp('[?&]'+k+'=([^&#]*)')); return m?decodeURIComponent(m[1]):null; }
  function fileOf(u){ return (u||'').split('#')[0].split('?')[0].split('/').pop(); }
  function th(){ return window.FanTheme ? window.FanTheme.id : (Q('theme')||''); }
  function ctx(){ var a=['theme='+encodeURIComponent(th())], l=Q('lang');
    if(l) a.push('lang='+encodeURIComponent(l));
    if(window.FanTheme){ a.push('fx='+window.FanTheme.fx); a.push('fs='+window.FanTheme.fs); }
    return a.join('&'); }
  // page.html?… → the same page, relative, without the shell's own parameters
  function plain(u){ var f=fileOf(u), q=(u.split('#')[0].split('?')[1]||'').split('&').filter(function(x){ return x && !/^(shell|host|theme|fx|fs|lang)=/.test(x); });
    return f+(q.length?'?'+q.join('&'):''); }
  function frameSrc(page){ return page+(page.indexOf('?')>=0?'&':'?')+ctx()+'&shell=1'+(HOST?'&host=1':''); }

  function go(u, how){ var stg0=document.getElementById('fan-shell-stage'); if(stg0) stg0.classList.remove('full'); document.body.classList.remove('fan-dim');
    var f=fileOf(u).replace(/\.html$/,'');
    if(SECTIONS.indexOf(f)<0){   // Cronache, the welcome pages…: they take the whole window
      location.href=u.indexOf('theme=')>=0 ? u : u+(u.indexOf('?')>=0?'&':'?')+ctx(); return; }
    var page=plain(u), key=window.FanNav && window.FanNav.keyOf(page);
    if(key) window.FanNav.setActive(key);
    if(how!=='pop'){ var url='app.html?'+ctx()+'&page='+encodeURIComponent(page);
      try{ if(how==='replace') history.replaceState({page:page},'',url); else history.pushState({page:page},'',url); }
      catch(e){ try{ if(how==='replace') history.replaceState({page:page},''); else history.pushState({page:page},''); }catch(x){} } }
    try{ sessionStorage.setItem('fan-shell-page', page); }catch(e){}
    load(page, how==='fresh' || (cur && cur.dataset.page===page));   // the same entry again = start it fresh (e.g. close an open album)
  }
  function make(page, hidden){
    var fr=document.createElement('iframe');
    fr.className=hidden?'entering cached':'entering'; fr.title='Fanfara'; fr.setAttribute('allow','autoplay; clipboard-write');
    fr.dataset.page=page; fr.dataset.used=String(Date.now());
    fr.src=frameSrc(page); stage.appendChild(fr); return fr;
  }
  function load(page, fresh){
    if(next && next.dataset.page!==page){ next.classList.add('cached'); next=null; }
    var fr=fresh ? null : cachedFor(page);
    if(fr && fresh!==true){
      next=fr; fr.dataset.used=String(Date.now()); fr.classList.add('entering'); fr.classList.remove('cached'); fr.classList.remove('leaving');
      if(fr.dataset.ready){ loaded(fr, fr.dataset.url); }   // already built: the app refreshes it, then it appears
      else { clearTimeout(waitT); waitT=setTimeout(function(){ reveal(fr); }, 2500); }
    } else {
      fr=make(page, false); next=fr;
      clearTimeout(waitT); waitT=setTimeout(function(){ reveal(fr); }, 2500);   // never wait longer than this
    }
    trim();
  }
  function prefetch(u){
    var f=fileOf(u).replace(/\.html$/,''); if(SECTIONS.indexOf(f)<0) return;
    var page=plain(u); if((cur && cur.dataset.page===page) || cachedFor(page)) return;
    make(page, true); trim();
  }
  function reveal(fr){
    if(fr!==next) return;
    clearTimeout(waitT); next=null;
    var old=cur; cur=fr; target=fr;
    requestAnimationFrame(function(){ fr.classList.remove('entering'); try{ fr.contentWindow.focus(); }catch(e){} });
    if(old){ old.classList.add('leaving'); setTimeout(function(){ if(old!==cur){ old.classList.remove('leaving'); old.classList.add('entering'); old.classList.add('cached'); trim(); } }, 260); }
    if(introOn) setTimeout(endIntro, Math.max(0, introUntil-Date.now()));
  }
  function loaded(fr, url){
    fr.dataset.ready='1'; fr.dataset.url=url;
    if(fr!==next && fr!==cur) return;   // loaded ahead (hover): the app is told when it is shown
    target=fr; curPage=url;
    if(fr===cur){ var k=window.FanNav && window.FanNav.keyOf(url); if(k) window.FanNav.setActive(k); }   // a section that moved by itself
    if(HOST){ try{ window.chrome.webview.postMessage(JSON.stringify({action:'shell-page', path:url})); }catch(e){} }
    if(fr===next){ clearTimeout(waitT); waitT=setTimeout(function(){ reveal(fr); }, HOST?160:60); }   // its data usually arrives first (see «data»)
  }

  window.addEventListener('message', function(e){
    var d=e.data; if(!d || typeof d!=='object') return;
    var fr=null; stage.querySelectorAll('iframe').forEach(function(x){ if(x.contentWindow===e.source) fr=x; });
    if(!fr) return;
    if(d.fanRelay!=null){   // a section talks to the app
      var m=String(d.fanRelay);
      try{ var o=JSON.parse(m); if(o && typeof o.x==='number' && typeof o.vw==='number'){   // a picture to cut out of the window: shell coordinates
        var r=fr.getBoundingClientRect(); o.x+=r.left; o.y=(o.y||0)+r.top; o.vw=innerWidth; m=JSON.stringify(o); } }catch(x){}
      asker=fr; askT=Date.now();   // the app's answer may be for this section, even if it is not the one showing yet
      try{ var lo=JSON.parse(m); if(lo && lo.action==='language') setTimeout(function(){ langChanged(lo.language); }, 0); }catch(x){}
      if(HOST){ try{ window.chrome.webview.postMessage(m); }catch(x){} }
      return; }
    switch(d.fanShell){
      case 'loaded': loaded(fr, String(d.url||'')); break;
      case 'data': if(fr===next) setTimeout(function(){ reveal(fr); }, 0); break;
      case 'go': if(fr===cur || fr===next) go(String(d.url||''), 'push'); break;
      case 'nav': if(window.FanNav && typeof window.FanNav[d.fn]==='function'){ try{ window.FanNav[d.fn].apply(window.FanNav, d.args||[]); }catch(x){} } break;
      case 'theme': if(window.FanTheme && d.id) window.FanTheme.set(String(d.id)); break;   // the shell reloads in the new theme (themes.js)
      case 'fx': if(window.FanTheme && d.v) window.FanTheme.setFx(String(d.v)); break;
      case 'full': if(fr===cur){ var stg=document.getElementById('fan-shell-stage'); if(stg) stg.classList.toggle('full',!!d.on); document.body.classList.toggle('fan-dim',!!d.on); } break;   // 0.11.2: the pack opens over the whole window, menu included
      case 'fs': if(window.FanTheme && d.v){ window.FanTheme.setFs(d.v, true); framesAll().forEach(function(x){ if(x!==fr){ try{ x.contentWindow.postMessage({fanSet:'fs', v:d.v}, '*'); }catch(e){} } }); } break;
    }
  });
  /* a new language from Settings: the menu changes now, the sections kept ready are dropped (they would show the old one) */
  function langChanged(v){
    var L=['it','en','fr','de','es'], eff=(L.indexOf(v)>=0) ? v : String((navigator.language||'en')).slice(0,2).toLowerCase();
    if(L.indexOf(eff)<0) eff='en';
    if(window.FanNav && window.FanNav.relabel) window.FanNav.relabel(eff);
    document.documentElement.lang=eff;
    framesAll().forEach(function(x){ if(x!==cur && x!==next) x.remove(); });
    var st=history.state||{}, url=location.search.replace(/([?&])lang=[^&]*/,'$1lang='+eff);
    if(!/[?&]lang=/.test(url)) url+=(url?'&':'?')+'lang='+eff;
    try{ history.replaceState(st,'','app.html'+url); }catch(e){}
  }
  window.addEventListener('popstate', function(e){ var p=e.state && e.state.page; if(p) go(p, 'pop'); });

  window.FanShell={
    go:function(u){ go(String(u||''), 'push'); },
    /** a script from the app for «the page»: here (menu) and in the section that is showing */
    run:function(code){ try{ (0,eval)(code); }catch(e){}
      code=String(code); var to=[];
      if(/fanfaraSocial\(/.test(code)) to=framesAll();   // an answer with its own ticket: whoever asked takes it
      else { var t=target||cur||next; if(t) to.push(t); if(asker && asker!==t && Date.now()-askT<4000 && asker.parentNode) to.push(asker); }
      to.forEach(function(f){ try{ f.contentWindow.postMessage({fanEval:code}, '*'); }catch(e){} }); return 1; },
    toFrames:function(o){ framesAll().forEach(function(f){ try{ f.contentWindow.postMessage(o, '*'); }catch(e){} }); },
    prefetch:function(u){ prefetch(String(u||'')); },
    page:function(){ return curPage; }
  };

  /* the start: the section asked for (or Home); the very first Home opens with the Fanfara intro over everything */
  var start=Q('page') || 'home.html', introOn=false, introUntil=0;
  if(fileOf(start)==='home.html' && !/[?&]home=1/.test(start)){
    var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
    start+=(start.indexOf('?')>=0?'&':'?')+'home=1';
    var iv=document.getElementById('fan-shell-intro');
    if(iv && !still){ introOn=true; introUntil=Date.now()+1700; iv.hidden=false;
      var w=iv.querySelector('.word'); 'Fanfara'.split('').forEach(function(ch,i){ var s=document.createElement('span'); s.textContent=ch; s.style.animationDelay=(0.35+i*0.06)+'s'; w.appendChild(s); });
      var TAG={it:'I tuoi achievement, in grande',en:'Your achievements, writ large',fr:'Tes succès, en grand',de:'Deine Erfolge, ganz groß',es:'Tus logros, a lo grande'};
      iv.querySelector('.tag').textContent=TAG[Q('lang')]||TAG.it;
      setTimeout(endIntro, 4000); }
  }
  function endIntro(){ if(!introOn) return; introOn=false; var iv=document.getElementById('fan-shell-intro'); if(iv){ iv.classList.add('gone'); setTimeout(function(){ iv.remove(); }, 700); } }

  if(window.FanNav) window.FanNav.mount(window.FanNav.keyOf(start)||'home');
  go(start, 'replace');
})();
