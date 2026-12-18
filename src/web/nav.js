/* Fanfara 0.7.0 — the navigation menu of every screen (a side bar on the left since 0.10.0) (Home, Collection, History, Leaderboard, Profile (0.9.0),
   Settings, Guide, Feedback). Each page calls FanNav.mount('<key>') once; the bar takes the place of the
   page's old «Home» button and title, inside its sticky top bar. Theme and language travel in the link. */
(function(){
  var T={
    it:{g1:'La tua raccolta',g2:'Insieme agli altri',back:'Indietro',home:'Home',coll:'Collezione',hist:'Cronologia',rank:'Classifica',act:'Attività',prof:'Profilo',set:'Impostazioni',guide:'Guida',fb:'Feedback'},
    en:{g1:'Your collection',g2:'With others',back:'Back',home:'Home',coll:'Collection',hist:'History',rank:'Leaderboard',act:'Activity',prof:'Profile',set:'Settings',guide:'Guide',fb:'Feedback'},
    fr:{g1:'Ta collection',g2:'Avec les autres',back:'Retour',home:'Accueil',coll:'Collection',hist:'Historique',rank:'Classement',act:'Activité',prof:'Profil',set:'Réglages',guide:'Guide',fb:'Avis'},
    de:{g1:'Deine Sammlung',g2:'Mit anderen',back:'Zurück',home:'Start',coll:'Sammlung',hist:'Verlauf',rank:'Rangliste',act:'Aktivität',prof:'Profil',set:'Einstellungen',guide:'Anleitung',fb:'Feedback'},
    es:{g1:'Tu colección',g2:'Con los demás',back:'Atrás',home:'Inicio',coll:'Colección',hist:'Historial',rank:'Clasificación',act:'Actividad',prof:'Perfil',set:'Ajustes',guide:'Guía',fb:'Opinión'}
  };
  var P='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var IC={
    home:'<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    coll:'<rect x="3" y="4" width="13" height="16" rx="2"/><path d="M8 2.5l10 2.2a2 2 0 0 1 1.5 2.4l-2.3 10.6"/>',
    hist:'<path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4"/><path d="M12 8v4l3 2"/>',
    rank:'<circle cx="12" cy="8" r="5"/><path d="M8.5 12.5 7 22l5-3 5 3-1.5-9.5"/>',
    act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    set:'<path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h7M15 17h5"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
    guide:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>',
    fb:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'
  };
  var TROPHY=P+'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
  /* 0.10.0: «Nuovo» badges. When an update adds things (avatars, themes, fanfares…), the menu shows «Nuovo» next to
     the section, and the section shows it on the thing itself, until you have looked at it. To announce something in a
     future update, add a line here with a new key: page = the menu entry; auto = seen as soon as you open that page. */
  var NEWS=[
    {k:'v010-avatars',  page:'prof'},              // 7 more animated characters (seen: opening the avatar picker)
    {k:'v010-fan3d',    page:'set'},               // Console, Upgrade, Scrigno, Alchimia (seen: opening «3D Cinematici»)
    {k:'v010-super',    page:'home'},              // the Super Fanfara card and its 4 styles (seen: touching the card)
    {k:'v010-seasons',  page:'rank', auto:true}    // seasons, medals (seen: opening the Leaderboard)
  ];
  var NT={it:'Nuovo',en:'New',fr:'Nouveau',de:'Neu',es:'Nuevo'};
  function seenSet(){ try{ return JSON.parse(localStorage.getItem('fan-new-seen')||'{}')||{}; }catch(e){ return {}; } }
  function isNew(k){ var s=seenSet(); return !!NEWS.filter(function(n){ return n.k===k; }).length && !s[k] && !s.__all; }
  var PAGES={act:'attivita.html',home:'home.html',coll:'collection.html',hist:'history.html',rank:'classifica.html',prof:'profilo.html',set:'settings.html',guide:'guide.html',fb:'feedback.html'};
  var ORDER=['home','g1','coll','hist','g2','rank','act','prof','grow','set','guide','fb'];   // 0.10.0: side bar with groups

  /* 0.9.0: social calls go through the app, which adds the account's token (the page never sees it):
     FanSocial.call('GET','/s/profile?id=…').then(function(r){ … }). Outside the app a page may set FanSocialDemo. */
  var HOST=!!(window.chrome && window.chrome.webview), RID=0, WAIT={};
  window.fanfaraSocial=function(rid, res){ var w=WAIT[rid]; if(w){ delete WAIT[rid]; w(res||{ok:false,error:'network'}); } };
  window.FanSocial={
    call:function(method, path, body){
      if(!HOST) return Promise.resolve(window.FanSocialDemo ? window.FanSocialDemo(method, path, body) : {ok:false, error:'host'});
      return new Promise(function(res){
        var rid='r'+(++RID)+'_'+Date.now();
        WAIT[rid]=res; setTimeout(function(){ if(WAIT[rid]){ delete WAIT[rid]; res({ok:false, error:'network'}); } }, 25000);
        try{ window.chrome.webview.postMessage(JSON.stringify({action:'social', method:method||'GET', path:path, body:body||null, rid:rid})); }catch(e){ delete WAIT[rid]; res({ok:false, error:'host'}); }
      });
    }
  };

  function lang(){ var m=location.search.match(/[?&]lang=([a-z]{2})/), l=(m&&m[1])||document.documentElement.lang||'it'; return T[l]?l:'en'; }
  function theme(){
    if(window.FanTheme) return window.FanTheme.id;                       // 0.9.0: the theme id (aurora, brace…)
    var app=document.getElementById('app'); if(app && app.dataset && app.dataset.mode) return app.dataset.mode==='light'?'light':'dark';
    return document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
  }
  function go(key){ var u=PAGES[key]+'?theme='+theme()+'&lang='+lang(); if(key==='home') u+='&home=1'; location.href=u; }

  var CSS=
    /* 0.10.0: the menu is a side bar on the left (it was a bar at the top): every name is always readable,
       the pages keep their own top line only for what belongs to them (tabs, sync, search…) */
    'html{scrollbar-gutter:stable} body{padding-left:var(--fside,232px)!important}'+
    ':root{--fside:232px} @media (max-width:1100px){ :root{--fside:76px} }'+
    '.fnav{position:fixed; left:0; top:0; bottom:0; width:var(--fside); z-index:35; display:flex; flex-direction:column; gap:3px; padding:16px 12px; box-sizing:border-box; overflow-y:auto; overflow-x:hidden;'+
      'background:color-mix(in srgb, var(--panel,#151b2a) 90%, transparent); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); border-right:1px solid var(--line,rgba(255,255,255,.1)); color:var(--fg,var(--text,#e8ebf3))}'+
    '.fnav .fb{display:flex; align-items:center; gap:10px; padding:4px 10px 14px; font:800 20px var(--display,"Oxanium","Segoe UI",sans-serif); white-space:nowrap}'+
    '.fnav .fb svg{width:26px; height:26px; flex:0 0 auto; color:#F5C242; filter:drop-shadow(0 0 8px rgba(245,194,66,.35))}'+
    ':root:not([data-theme="dark"]) .fnav .fb svg{color:#c8912a}'+
    '.fnav small{display:block; padding:12px 12px 4px; font:800 10.5px var(--display,"Oxanium",sans-serif); letter-spacing:.14em; text-transform:uppercase; opacity:.5; white-space:nowrap}'+
    '.fnav a{position:relative; display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:12px; border:1px solid transparent; cursor:pointer; text-decoration:none; color:inherit; opacity:.75; font:600 15px var(--display,"Oxanium","Segoe UI",sans-serif); white-space:nowrap}'+
    '.fnav a svg{width:20px; height:20px; flex:0 0 auto}'+
    '.fnav a:hover{opacity:1; background:rgba(128,128,128,.12)}'+
    '.fnav a.on{opacity:1; background:rgba(245,194,66,.14); border-color:rgba(245,194,66,.45)}'+
    '.fnav a.on svg{color:#F5C242} :root:not([data-theme="dark"]) .fnav a.on svg{color:#c8912a}'+
    '.fnav a .ncount{margin-left:auto; min-width:20px; height:20px; padding:0 6px; border-radius:10px; background:#ff5c6c; color:#fff; font:800 11px/20px var(--display,"Oxanium",sans-serif); text-align:center; font-style:normal; box-sizing:border-box}'+
    '.fnav a .udot{margin-left:auto; width:9px; height:9px; border-radius:50%; background:#F5C242; box-shadow:0 0 8px #F5C242}'+
    '.fnav .grow{flex:1; min-height:12px}'+
    '.fnav a .fnew{margin-left:auto; padding:2px 7px; border-radius:999px; font:800 10px/1.4 var(--display,"Oxanium",sans-serif); letter-spacing:.04em; text-transform:uppercase; color:#1b1405; background:linear-gradient(145deg,#ffe58a,#F5C242); box-shadow:0 0 10px rgba(245,194,66,.45); font-style:normal}'+
    '.fnav a .ncount + .fnew{margin-left:6px}'+
    '.fnew-tag{display:inline-block; vertical-align:middle; margin-left:6px; padding:2px 7px; border-radius:999px; font:800 10px/1.4 var(--display,"Oxanium",sans-serif); letter-spacing:.04em; text-transform:uppercase; color:#1b1405; background:linear-gradient(145deg,#ffe58a,#F5C242); box-shadow:0 0 10px rgba(245,194,66,.45); font-style:normal; white-space:nowrap}'+
    '.fnav-gone{display:none!important}'+
    '@media (max-width:1100px){ .fnav{padding:14px 10px} .fnav .fb b,.fnav a span,.fnav small{display:none} .fnav .fb{justify-content:center; padding:4px 0 12px} .fnav a{justify-content:center; padding:12px}'+
      ' .fnav a .ncount{position:absolute; top:2px; right:2px; margin:0; min-width:17px; height:17px; line-height:17px; font-size:10px; padding:0 4px} .fnav a .udot{position:absolute; top:5px; right:5px; margin:0} .fnav small{height:10px; padding:0}'+
      ' .fnav a .fnew{position:absolute; bottom:4px; right:4px; width:9px; height:9px; padding:0; font-size:0; border-radius:50%} }'+
    /* the «back» link a page shows when you are inside something (a player's profile, a friend's collection) */
    '.fback{display:inline-flex; align-items:center; gap:8px; margin:14px 0 0; padding:8px 14px 8px 10px; border-radius:11px; border:1px solid var(--line,rgba(255,255,255,.12)); background:var(--panel,rgba(255,255,255,.04)); color:inherit; text-decoration:none; cursor:pointer; font:700 13.5px var(--display,"Oxanium","Segoe UI",sans-serif)}'+
    '.fback:hover{border-color:rgba(245,194,66,.55)} .fback svg{width:17px; height:17px}';

  // 0.10.0: the mouse «back» button and Alt+← go back, like in a browser
  document.addEventListener('mouseup',function(e){ if(e.button===3 && history.length>1){ e.preventDefault(); history.back(); } });
  document.addEventListener('keydown',function(e){ if(e.altKey && e.key==='ArrowLeft' && history.length>1){ e.preventDefault(); history.back(); } });

  window.FanNav={
    mount:function(active, host){
      if(document.querySelector('.fnav')) return;
      if(!document.getElementById('fnav-css')){ var st=document.createElement('style'); st.id='fnav-css'; st.textContent=CSS; document.head.appendChild(st); }
      var t=T[lang()], nav=document.createElement('nav');
      nav.className='fnav'; nav.setAttribute('aria-label','Fanfara');
      nav.innerHTML='<div class="fb">'+TROPHY+'<b>Fanfara</b></div>'+ORDER.map(function(k){
        if(k==='grow') return '<span class="grow"></span>';
        if(k==='g1'||k==='g2') return '<small data-g="'+k+'">'+t[k]+'</small>';
        return '<a role="link" tabindex="0" data-k="'+k+'"'+(k===active?' class="on" aria-current="page"':'')+' title="'+t[k]+'">'+P+IC[k]+'</svg><span>'+t[k]+'</span></a>';
      }).join('');
      nav.addEventListener('click',function(e){ var a=e.target.closest('a[data-k]'); if(!a) return; e.preventDefault(); if(a.dataset.k!==active || active==='coll' || location.search.indexOf('id=')>=0) go(a.dataset.k); });
      nav.addEventListener('keydown',function(e){ var a=e.target.closest('a[data-k]'); if(a && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); go(a.dataset.k); } });
      document.body.insertBefore(nav, document.body.firstChild);
      // the page's old top bar: hide what the menu now does (old Home buttons, the brand); if nothing else is left, hide the bar
      host=host||document.querySelector('.top .wrap')||document.querySelector('.top')||document.querySelector('.head');
      if(host){
        host.querySelectorAll(':scope > #back, :scope > .back, :scope > .brand, :scope > #homeBtn, :scope > .badge, :scope > .htitle').forEach(function(x){ x.classList.add('fnav-gone'); });
        var left=[].filter.call(host.children,function(c){ return !c.classList.contains('fnav-gone') && getComputedStyle(c).display!=='none' && (c.children.length || c.textContent.trim()); });   // empty spacers don't count
        if(!left.length) (host.closest('.top')||host).classList.add('fnav-gone');
      }
      // the pages you went through (the app opens local files, which carry no «referrer»): forward adds, back removes
      try{ var here=location.href.split('#')[0], tr=JSON.parse(sessionStorage.getItem('fan-trail')||'[]');
        if(tr.length>1 && tr[tr.length-2]===here) tr.pop(); else if(tr[tr.length-1]!==here) tr.push(here);
        sessionStorage.setItem('fan-trail', JSON.stringify(tr.slice(-30))); }catch(e){}
      try{ if(localStorage.getItem('fan-upd')) window.FanNav.updDot(true); }catch(e){}
      try{ if(localStorage.getItem('fan-new-fresh')){ localStorage.removeItem('fan-new-fresh'); window.FanNav.seenAll(); } }catch(e){}
      NEWS.forEach(function(x){ if(x.auto && x.page===active) window.FanNav.seen(x.k); });
      window.FanNav.drawNew();
      window.FanNav.refreshCount(false);
      return nav;
    },
    // 0.10.0: where «back» goes, in words: «Classifica», «Profilo»… (from the page you came from), or just «Indietro»
    backLabel:function(){
      var t=T[lang()], r='';
      try{ var tr=JSON.parse(sessionStorage.getItem('fan-trail')||'[]'); if(tr.length>1) r=tr[tr.length-2]; }catch(e){}
      if(!r){ try{ r=document.referrer||''; }catch(e){} }
      var f=(r.split('?')[0].split('#')[0].split('/').pop()||'');
      for(var k in PAGES){ if(PAGES[k]===f && k!=='home') return t[k]; }
      if(f==='home.html') return t.home;
      return t.back;
    },
    // a «‹ Classifica» link for pages that are «inside» something; it goes back where you came from
    backLink:function(fallback){
      var b=document.createElement('a'); b.className='fback'; b.href='#';
      b.innerHTML=P+'<path d="M15 18l-6-6 6-6"/></svg><span>'+window.FanNav.backLabel()+'</span>';
      b.addEventListener('click',function(e){ e.preventDefault(); if(history.length>1) history.back(); else if(fallback) location.href=fallback; else go('home'); });
      return b;
    },
    // 0.10.0: «Nuovo» — isNew(key), tag(key) = the little label to put next to the new thing, seen(key) when it has been looked at
    isNew:isNew,
    tag:function(k){ return isNew(k) ? '<i class="fnew-tag" data-new="'+k+'">'+(NT[lang()]||NT.en)+'</i>' : ''; },
    seen:function(k){ var s=seenSet(); if(s[k]) return; s[k]=1; try{ localStorage.setItem('fan-new-seen', JSON.stringify(s)); }catch(e){}
      document.querySelectorAll('.fnew-tag[data-new="'+k+'"]').forEach(function(t){ t.remove(); }); window.FanNav.drawNew(); },
    // a brand-new install: nothing is «new» (the welcome page calls this at the end)
    seenAll:function(){ var s=seenSet(); NEWS.forEach(function(x){ s[x.k]=1; }); try{ localStorage.setItem('fan-new-seen', JSON.stringify(s)); }catch(e){} },
    drawNew:function(){ var t=NT[lang()]||NT.en;
      document.querySelectorAll('.fnav a[data-k]').forEach(function(a){
        var on=NEWS.some(function(x){ return x.page===a.dataset.k && isNew(x.k); }), b=a.querySelector('.fnew');
        if(on && !b){ b=document.createElement('i'); b.className='fnew'; b.textContent=t; a.appendChild(b); }
        if(!on && b) b.remove(); }); },
    // 0.8.1: a golden dot on «Home» while a new version is waiting there (the Home keeps this up to date)
    updDot:function(on){
      var a=document.querySelector('.fnav a[data-k="home"]'); if(!a) return;
      var d=a.querySelector('.udot');
      if(on && !d){ d=document.createElement('i'); d.className='udot'; a.appendChild(d); }
      if(!on && d) d.remove();
    },
    // 0.9.0: the red number on «Attività» (new followers and likes), checked at most once a minute
    refreshCount:function(force){
      if(!HOST) return;
      var c=null; try{ c=JSON.parse(sessionStorage.getItem('fan-notes')||'null'); }catch(e){}
      if(c && !force && Date.now()-c.t<60000){ window.FanNav.setCount(c.n); return; }
      window.FanSocial.call('GET','/s/notes?c=1').then(function(r){ var n=(r&&r.ok)?(r.unseen||0):0; try{ sessionStorage.setItem('fan-notes',JSON.stringify({t:Date.now(),n:n})); }catch(e){} window.FanNav.setCount(n); });
    },
    setCount:function(n){
      var a=document.querySelector('.fnav a[data-k="act"]'); if(!a) return;
      var d=a.querySelector('.ncount');
      if(n>0){ if(!d){ d=document.createElement('i'); d.className='ncount'; a.appendChild(d); } d.textContent=n>99?'99+':String(n); }
      else if(d) d.remove();
      try{ sessionStorage.setItem('fan-notes',JSON.stringify({t:Date.now(),n:n||0})); }catch(e){}
    },
    // pages that change language without reloading can call this to relabel the bar
    relabel:function(l){ var t=T[l]||T.en; document.querySelectorAll('.fnav a[data-k]').forEach(function(a){ a.title=t[a.dataset.k]; a.querySelector('span').textContent=t[a.dataset.k]; });
      document.querySelectorAll('.fnav small[data-g]').forEach(function(g){ g.textContent=t[g.dataset.g]; }); }
  };
})();
