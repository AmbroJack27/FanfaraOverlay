/* Fanfara 0.7.0 — the navigation menu of every screen (a side bar on the left since 0.10.0) (Home, Collection, History, Leaderboard, Profile (0.9.0),
   Settings, Guide, Feedback). Each page calls FanNav.mount('<key>') once; the bar takes the place of the
   page's old «Home» button and title, inside its sticky top bar. Theme and language travel in the link. */
(function(){
  var T={
    it:{dc:'Discord',hunt:'Hunter',fan:'Fanfare',sup:'Super Fanfara',tem:'Temi',g1:'La tua raccolta',g2:'Insieme agli altri',back:'Indietro',home:'Home',coll:'Collezione',hist:'Cronologia',prog:'Progressi',rank:'Classifica',act:'Attività',prof:'Profilo',set:'Impostazioni',guide:'Guida',fb:'Feedback'},
    en:{dc:'Discord',hunt:'Hunter',fan:'Fanfares',sup:'Super Fanfara',tem:'Themes',g1:'Your collection',g2:'With others',back:'Back',home:'Home',coll:'Collection',hist:'History',prog:'Progress',rank:'Leaderboard',act:'Activity',prof:'Profile',set:'Settings',guide:'Guide',fb:'Feedback'},
    fr:{dc:'Discord',hunt:'Hunter',fan:'Fanfares',sup:'Super Fanfara',tem:'Thèmes',g1:'Ta collection',g2:'Avec les autres',back:'Retour',home:'Accueil',coll:'Collection',hist:'Historique',prog:'Progression',rank:'Classement',act:'Activité',prof:'Profil',set:'Réglages',guide:'Guide',fb:'Avis'},
    de:{dc:'Discord',hunt:'Hunter',fan:'Fanfaren',sup:'Super-Fanfara',tem:'Designs',g1:'Deine Sammlung',g2:'Mit anderen',back:'Zurück',home:'Start',coll:'Sammlung',hist:'Verlauf',prog:'Fortschritt',rank:'Rangliste',act:'Aktivität',prof:'Profil',set:'Einstellungen',guide:'Anleitung',fb:'Feedback'},
    es:{dc:'Discord',hunt:'Hunter',fan:'Fanfarrias',sup:'Super Fanfara',tem:'Temas',g1:'Tu colección',g2:'Con los demás',back:'Atrás',home:'Inicio',coll:'Colección',hist:'Historial',prog:'Progreso',rank:'Clasificación',act:'Actividad',prof:'Perfil',set:'Ajustes',guide:'Guía',fb:'Opinión'}
  };
  var P='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var IC={
    home:'<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    coll:'<rect x="3" y="4" width="13" height="16" rx="2"/><path d="M8 2.5l10 2.2a2 2 0 0 1 1.5 2.4l-2.3 10.6"/>',
    hist:'<path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4"/><path d="M12 8v4l3 2"/>',
    prog:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    hunt:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>',
    rank:'<circle cx="12" cy="8" r="5"/><path d="M8.5 12.5 7 22l5-3 5 3-1.5-9.5"/>',
    act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    fan:'<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    sup:'<path d="M12 2.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3.1-5.4 3.1 1.2-6L3.3 8.8l6.1-.7z"/>',
    tem:'<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2.3a1.7 1.7 0 0 0-1.2 2.9c.3.3.5.7.5 1.2 0 1-.9 1.9-3 1.9z"/><circle cx="7.5" cy="10.5" r="1.3"/><circle cx="11" cy="6.8" r="1.3"/><circle cx="16" cy="8" r="1.3"/>',
    set:'<path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h7M15 17h5"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
    guide:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>',
    fb:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    dc:'<path fill="currentColor" stroke="none" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1a15.7 15.7 0 0 0-5.8 0l-.5-1a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.2 2.6l1.1-1.8c-.6-.2-1.2-.5-1.8-.9l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-2.1-11.7zM8.5 14.7c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1z"/>'
  };
  var TROPHY=P+'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
  /* 0.10.0: «Nuovo» badges. When an update adds things (avatars, themes, fanfares…), the menu shows «Nuovo» next to
     the section, and the section shows it on the thing itself, until you have looked at it. To announce something in a
     future update, add a line here with a new key: page = the menu entry; auto = seen as soon as you open that page. */
  var NEWS=[
    {k:'v010-avatars',  page:'prof'},              // 7 more animated characters (seen: opening the avatar picker)
    {k:'v010-fan3d',    page:'fan'},               // Console, Upgrade, Scrigno, Alchimia (seen: opening «3D Cinematici»)
    {k:'v010-super',    page:'sup', auto:true},    // the Super Fanfara and its 4 styles (seen: opening its page, or touching the Home card)
    {k:'v010-seasons',  page:'rank', auto:true},   // seasons, medals (seen: opening the Leaderboard)
    {k:'v0101-chron',   page:'home'},              // 0.10.1: «Cronache» banner (seen: opening it)
    {k:'v0101-prog',    page:'prog', auto:true},   // 0.10.1: the new «Progressi» page (seen: opening it)
    {k:'v0101-temi',    page:'tem', auto:true},    // 0.10.1: 14 full themes, each with its own Collection book (seen: opening «Temi»)
    {k:'v011-hunter',   page:'hunt', auto:true}    // 0.11: «Hunter», tips and discussions for every achievement (seen: opening it)
  ];
  var NT={it:'Nuovo',en:'New',fr:'Nouveau',de:'Neu',es:'Nuevo'};
  function seenSet(){ try{ return JSON.parse(localStorage.getItem('fan-new-seen')||'{}')||{}; }catch(e){ return {}; } }
  function isNew(k){ var s=seenSet(); return !!NEWS.filter(function(n){ return n.k===k; }).length && !s[k] && !s.__all; }
  var PAGES={act:'attivita.html',home:'home.html',coll:'collection.html',hist:'history.html',prog:'progressi.html',rank:'classifica.html',prof:'profilo.html',hunt:'hunter.html',set:'settings.html',fan:'settings.html?view=fan',sup:'settings.html?view=sup',tem:'settings.html?view=tem',guide:'guide.html',fb:'feedback.html'};
  var ORDER=['home','g1','coll','hist','prog','g2','rank','act','hunt','prof','grow','fan','sup','tem','set','g3','guide','fb','dc'];   // 0.10.1: Fanfare · Super Fanfara · Temi have their own pages   // 0.10.0: side bar with groups

  /* 0.9.0: social calls go through the app, which adds the account's token (the page never sees it):
     FanSocial.call('GET','/s/profile?id=…').then(function(r){ … }). Outside the app a page may set FanSocialDemo. */
  var HOST=!!(window.chrome && window.chrome.webview), RID=0, WAIT={};
  window.fanfaraSocial=function(rid, res){ var w=WAIT[rid]; if(w){ delete WAIT[rid]; w(res||{ok:false,error:'network'}); } };
  window.FanSocial={
    call:function(method, path, body){
      if(!HOST) return Promise.resolve(window.FanSocialDemo ? window.FanSocialDemo(method, path, body) : {ok:false, error:'host'});
      return new Promise(function(res){
        var rid='r'+(++RID)+'_'+Date.now();
        WAIT[rid]=res; setTimeout(function(){ if(WAIT[rid]){ delete WAIT[rid]; res({ok:false, error:'network'}); } }, /^\/s\/h\/scan/.test(path||'') ? 150000 : 25000);   // 0.12: Hunter's game check can take a minute or more
        try{ window.chrome.webview.postMessage(JSON.stringify({action:'social', method:method||'GET', path:path, body:body||null, rid:rid})); }catch(e){ delete WAIT[rid]; res({ok:false, error:'host'}); }
      });
    }
  };

  /* 0.10.1: «Grandezza del testo» on the fly — Ctrl + / Ctrl − / Ctrl 0 and Ctrl + mouse wheel; the app keeps it */
  (function(){ var last=0;
    function step(d){ var T=window.FanTheme; if(!T || !T.setFs) return; var L=T.fsSteps, i=L.indexOf(T.fs); if(i<0) i=0;
      var v = d===0 ? 1 : L[Math.max(0,Math.min(L.length-1,i+d))]; if(v===T.fs) return; T.setFs(v);
      if(HOST){ try{ window.chrome.webview.postMessage(JSON.stringify({action:'textsize', textSize:v})); }catch(e){} } }
    document.addEventListener('keydown',function(e){ if(!(e.ctrlKey||e.metaKey) || e.altKey) return;
      if(e.key==='+'||e.key==='='||e.code==='NumpadAdd'){ e.preventDefault(); step(1); }
      else if(e.key==='-'||e.code==='NumpadSubtract'){ e.preventDefault(); step(-1); }
      else if(e.key==='0'||e.code==='Numpad0'){ e.preventDefault(); step(0); } });
    document.addEventListener('wheel',function(e){ if(!e.ctrlKey) return; e.preventDefault(); var t=Date.now(); if(t-last<250) return; last=t; step(e.deltaY<0?1:-1); },{passive:false});
  })();
  function lang(){ var m=location.search.match(/[?&]lang=([a-z]{2})/), l=(m&&m[1])||document.documentElement.lang||'it'; return T[l]?l:'en'; }
  function theme(){
    if(window.FanTheme) return window.FanTheme.id;                       // 0.9.0: the theme id (aurora, brace…)
    var app=document.getElementById('app'); if(app && app.dataset && app.dataset.mode) return app.dataset.mode==='light'?'light':'dark';
    return document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
  }
  /* 0.10.1: the shell (app.html) keeps the menu; the sections load inside it (see themes.js) */
  var INSHELL=!!window.FanInShell, UP=function(o){ try{ window.parent.postMessage(o,'*'); }catch(e){} };
  var ACTIVE=null;
  // 0.11.2: «Discord» opens Fanfara's server in the browser (or the Discord app), the page stays where it is
  function openDiscord(){ if(window.chrome && window.chrome.webview){ try{ window.chrome.webview.postMessage(JSON.stringify({action:'open-discord'})); }catch(e){} } else window.open('https://discord.gg/UmdBjkkBAM','_blank'); }
  function urlFor(key){ var b=PAGES[key], u=b+(b.indexOf('?')>=0?'&':'?')+'theme='+theme()+'&lang='+lang(); if(key==='home') u+='&home=1'; return u; }
  function go(key){ if(key==='dc'){ openDiscord(); return; } var u=urlFor(key);
    if(window.FanShell){ window.FanShell.go(u); return; }
    /* 0.10.1: a short fade towards the theme's scene, the next page fades in on the other side (themes.js) */
    var still=false; try{ still=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
    try{ sessionStorage.setItem('fan-nav', String(Date.now())); }catch(e){}
    // the menu answers at once (the entry you clicked lights up), then the next page loads straight away
    var nv=document.querySelector('.fnav'); if(nv){ nv.querySelectorAll('a.on').forEach(function(x){ x.classList.remove('on'); x.removeAttribute('aria-current'); }); var me=nv.querySelector('a[data-k="'+key+'"]'); if(me) me.classList.add('on'); }
    location.href=u; }
  // coming back with the mouse «back» button: a page restored from memory must not stay faded out
  window.addEventListener('pageshow', function(e){ if(!e.persisted) return; document.querySelectorAll('style').forEach(function(x){ if(/opacity:0!important;transition:opacity \.07s/.test(x.textContent)) x.remove(); }); });

  var CSS=
    /* 0.10.0: the menu is a side bar on the left (it was a bar at the top): every name is always readable,
       the pages keep their own top line only for what belongs to them (tabs, sync, search…) */
    'html{scrollbar-gutter:stable} body{padding-left:var(--fside,232px)!important}'+
    ':root{--fside:calc(232px + (var(--fs,1) - 1) * 180px)} @media (max-width:1100px){ :root{--fside:76px} }'+   /* 0.10.1: a bit wider with bigger text */
    '.fnav{position:fixed; left:0; top:0; bottom:0; width:var(--fside); z-index:35; display:flex; flex-direction:column; gap:3px; padding:16px 12px; box-sizing:border-box; overflow-y:auto; overflow-x:hidden;'+
      'background:color-mix(in srgb, var(--panel,#151b2a) 90%, transparent); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); border-right:1px solid var(--line,rgba(255,255,255,.1)); color:var(--fg,var(--text,#e8ebf3))}'+
    '.fnav .fb{display:flex; align-items:center; gap:10px; padding:4px 10px 14px; font:800 calc(20px*var(--fs,1)) var(--display,"Oxanium","Segoe UI",sans-serif); white-space:nowrap}'+
    '.fnav .fb svg{width:26px; height:26px; flex:0 0 auto; color:#F5C242; filter:drop-shadow(0 0 8px rgba(245,194,66,.35))}'+
    ':root:not([data-theme="dark"]) .fnav .fb svg{color:#c8912a}'+
    '.fnav small{display:block; padding:12px 12px 4px; font:800 calc(10.5px*var(--fs,1)) var(--display,"Oxanium",sans-serif); letter-spacing:.14em; text-transform:uppercase; opacity:.5; white-space:nowrap}'+
    '.fnav a{position:relative; display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:12px; border:1px solid transparent; cursor:pointer; text-decoration:none; color:inherit; opacity:.75; font:600 calc(15px*var(--fs,1)) var(--display,"Oxanium","Segoe UI",sans-serif); white-space:nowrap}'+
    '.fnav a svg{width:20px; height:20px; flex:0 0 auto}'+
    '.fnav a:hover{opacity:1; background:rgba(128,128,128,.12)}'+
    '.fnav a.on{opacity:1; background:rgba(245,194,66,.14); border-color:rgba(245,194,66,.45)}'+
    '.fnav a.on svg{color:#F5C242} :root:not([data-theme="dark"]) .fnav a.on svg{color:#c8912a}'+
    '.fnav a .ncount{margin-left:auto; min-width:20px; height:20px; padding:0 6px; border-radius:10px; background:#ff5c6c; color:#fff; font:800 calc(11px*var(--fs,1))/20px var(--display,"Oxanium",sans-serif); text-align:center; font-style:normal; box-sizing:border-box}'+
    '.fnav a .udot{margin-left:auto; width:9px; height:9px; border-radius:50%; background:#F5C242; box-shadow:0 0 8px #F5C242}'+
    '.fnav .grow{flex:1; min-height:12px}'+
    '.fnav a .fnew{margin-left:auto; padding:2px 7px; border-radius:999px; font:800 calc(10px*var(--fs,1))/1.4 var(--display,"Oxanium",sans-serif); letter-spacing:.04em; text-transform:uppercase; color:#1b1405; background:linear-gradient(145deg,#ffe58a,#F5C242); box-shadow:0 0 10px rgba(245,194,66,.45); font-style:normal}'+
    '.fnav a .ncount + .fnew{margin-left:6px}'+
    /* 0.11.2: when a long name and «Nuovo» don't fit side by side, the badge becomes a dot and the name stays readable */
    '.fnav a .fnew.fnew-dot{width:9px!important; height:9px!important; min-width:0!important; padding:0!important; font-size:0!important; line-height:0!important; border-radius:50%!important; margin-left:6px!important; flex:none!important}'+
    '.fnew-tag{display:inline-block; vertical-align:middle; margin-left:6px; padding:2px 7px; border-radius:999px; font:800 calc(10px*var(--fs,1))/1.4 var(--display,"Oxanium",sans-serif); letter-spacing:.04em; text-transform:uppercase; color:#1b1405; background:linear-gradient(145deg,#ffe58a,#F5C242); box-shadow:0 0 10px rgba(245,194,66,.45); font-style:normal; white-space:nowrap}'+
    '.fnav small.fsep{height:1px; padding:0; margin:8px 12px; background:var(--line,rgba(255,255,255,.1)); opacity:.7}'+
    '.fnav-gone{display:none!important}'+
    'html.fnav-tight .fnav a{padding-top:6px; padding-bottom:6px} html.fnav-tight .fnav small.fsep{margin-top:4px; margin-bottom:4px} html.fnav-tight .fnav .fb{padding-bottom:8px}'+
    'html.fnav-tighter .fnav a{padding-top:3px; padding-bottom:3px} html.fnav-tighter .fnav small.fsep{margin-top:2px; margin-bottom:2px} html.fnav-tighter .fnav{gap:1px}'+
    'html.fnav-tightest .fnav a{padding-top:2px; padding-bottom:2px; font-size:calc(13.5px*var(--fs,1))} html.fnav-tightest .fnav a svg{width:17px; height:17px} html.fnav-tightest .fnav small.fsep{margin-top:1px; margin-bottom:1px} html.fnav-tightest .fnav .fb{padding-bottom:4px}'+
    '.fnav a{flex-shrink:0}'+
    '@media (max-width:1100px){ .fnav{padding:14px 10px} .fnav .fb b,.fnav a span,.fnav small{display:none} .fnav .fb{justify-content:center; padding:4px 0 12px} .fnav a{justify-content:center; padding:12px}'+
      ' .fnav a .ncount{position:absolute; top:2px; right:2px; margin:0; min-width:17px; height:17px; line-height:17px; font-size:calc(12px*var(--fs,1)); padding:0 4px} .fnav a .udot{position:absolute; top:5px; right:5px; margin:0} .fnav small{height:10px; padding:0}'+
      ' .fnav a .fnew{position:absolute; bottom:4px; right:4px; width:9px; height:9px; padding:0; font-size:0; border-radius:50%} }'+
    /* the «back» link a page shows when you are inside something (a player's profile, a friend's collection) */
    '.fback{display:inline-flex; align-items:center; gap:8px; margin:14px 0 0; padding:8px 14px 8px 10px; border-radius:11px; border:1px solid var(--line,rgba(255,255,255,.12)); background:var(--panel,rgba(255,255,255,.04)); color:inherit; text-decoration:none; cursor:pointer; font:700 calc(13.5px*var(--fs,1)) var(--display,"Oxanium","Segoe UI",sans-serif)}'+
    '.fback:hover{border-color:rgba(245,194,66,.55)} .fback svg{width:17px; height:17px}';

  // 0.10.0: the mouse «back» button and Alt+← go back, like in a browser
  document.addEventListener('mouseup',function(e){ if(e.button===3 && history.length>1){ e.preventDefault(); history.back(); } });
  document.addEventListener('keydown',function(e){ if(e.altKey && e.key==='ArrowLeft' && history.length>1){ e.preventDefault(); history.back(); } });

  window.FanNav={
    mount:function(active, host){
      if(document.querySelector('.fnav')) return;
      if(!document.getElementById('fnav-css')){ var st=document.createElement('style'); st.id='fnav-css'; st.textContent=CSS; document.head.appendChild(st); }
      ACTIVE=active;
      if(INSHELL){   // a section inside the shell: the menu is the shell's, only the page's own bits are done here
        host=host||document.querySelector('.top .wrap')||document.querySelector('.top')||document.querySelector('.head');
        if(host){ host.querySelectorAll(':scope > #back, :scope > .back, :scope > .brand, :scope > #homeBtn, :scope > .badge, :scope > .htitle').forEach(function(x){ x.classList.add('fnav-gone'); });
          var left0=[].filter.call(host.children,function(c){ return !c.classList.contains('fnav-gone') && getComputedStyle(c).display!=='none' && (c.children.length || c.textContent.trim()); });
          if(!left0.length) (host.closest('.top')||host).classList.add('fnav-gone'); }
        try{ var here0=location.href.split('#')[0], tr0=JSON.parse(sessionStorage.getItem('fan-trail')||'[]');
          if(tr0.length>1 && tr0[tr0.length-2]===here0) tr0.pop(); else if(tr0[tr0.length-1]!==here0) tr0.push(here0);
          sessionStorage.setItem('fan-trail', JSON.stringify(tr0.slice(-30))); }catch(e){}
        NEWS.forEach(function(x){ if(x.auto && x.page===active) window.FanNav.seen(x.k); });
        UP({fanShell:'nav', fn:'drawNew', args:[]});
        return null; }
      var t=T[lang()], nav=document.createElement('nav');
      nav.className='fnav'; nav.setAttribute('aria-label','Fanfara');
      nav.innerHTML='<div class="fb">'+TROPHY+'<b>Fanfara</b></div>'+ORDER.map(function(k){
        if(k==='grow') return '<span class="grow"></span>';
        if(k==='g1'||k==='g2'||k==='g3') return '<small class="fsep" data-g="'+k+'" aria-hidden="true"></small>';   // 0.11: groups without a title, just a small gap
        return '<a role="link" tabindex="0" data-k="'+k+'"'+(k===active?' class="on" aria-current="page"':'')+' title="'+t[k]+'">'+P+IC[k]+'</svg><span>'+t[k]+'</span></a>';
      }).join('');
      nav.addEventListener('click',function(e){ var a=e.target.closest('a[data-k]'); if(!a) return; e.preventDefault(); if(a.dataset.k==='dc' || window.FanShell || a.dataset.k!==ACTIVE || ACTIVE==='coll' || location.search.indexOf('id=')>=0) go(a.dataset.k); });
      nav.addEventListener('keydown',function(e){ var a=e.target.closest('a[data-k]'); if(a && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); go(a.dataset.k); } });
      // 0.10.1: in the shell, resting the mouse on an entry starts loading that section, so the click shows it at once
      var hovT=0; nav.addEventListener('mouseover',function(e){ var a=e.target.closest('a[data-k]'); if(!a || !window.FanShell || a.dataset.k==='dc') return; clearTimeout(hovT);
        hovT=setTimeout(function(){ if(window.FanShell) window.FanShell.prefetch(urlFor(a.dataset.k)); }, 80); });
      nav.addEventListener('mouseout',function(e){ if(!nav.contains(e.relatedTarget)) clearTimeout(hovT); });
      document.body.insertBefore(nav, document.body.firstChild);
      if(!document.getElementById('fan-page-end')){ var pe=document.createElement('i'); pe.id='fan-page-end'; pe.hidden=true; document.body.appendChild(pe); }   // themes.js waits for this before the first picture of the page
      /* 0.10.1: on short windows the menu gets tighter so every entry stays inside its frame */
      (function(){ var R=document.documentElement, busy=0;
        function over(){ var L=nav.lastElementChild; if(!L) return false; var r=nav.getBoundingClientRect(), pb=parseFloat(getComputedStyle(nav).paddingBottom)||0;
          return nav.scrollHeight>nav.clientHeight+2 || L.getBoundingClientRect().bottom > r.bottom-pb+1; }
        function fit(){ if(busy) return; busy=1; R.classList.remove('fnav-tight','fnav-tighter','fnav-tightest');
          ['fnav-tight','fnav-tighter','fnav-tightest'].some(function(c){ if(!over()) return true; R.classList.add(c); return false; });
          busy=0; }
        fit(); setTimeout(fit,400); setTimeout(fit,1500); window.addEventListener('resize',fit);
        window.addEventListener('resize',function(){ window.FanNav.fitNew(); }); setTimeout(function(){ window.FanNav.fitNew(); },500); setTimeout(function(){ window.FanNav.fitNew(); },1600);
        if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ fit(); window.FanNav.fitNew(); });
        try{ new MutationObserver(fit).observe(R,{attributes:true,attributeFilter:['style']}); }catch(e){} })();
      // the page's old top bar: hide what the menu now does (old Home buttons, the brand); if nothing else is left, hide the bar
      host=host||document.querySelector('.top .wrap')||document.querySelector('.top')||document.querySelector('.head');
      if(host){
        host.querySelectorAll(':scope > #back, :scope > .back, :scope > .brand, :scope > #homeBtn, :scope > .badge, :scope > .htitle').forEach(function(x){ x.classList.add('fnav-gone'); });
        var left=[].filter.call(host.children,function(c){ return !c.classList.contains('fnav-gone') && getComputedStyle(c).display!=='none' && (c.children.length || c.textContent.trim()); });   // empty spacers don't count
        if(!left.length) (host.closest('.top')||host).classList.add('fnav-gone');
      }
      // the pages you went through (the app opens local files, which carry no «referrer»): forward adds, back removes
      if(!document.getElementById('fan-shell-stage')) try{ var here=location.href.split('#')[0], tr=JSON.parse(sessionStorage.getItem('fan-trail')||'[]');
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
    drawNew:function(){ if(INSHELL){ UP({fanShell:'nav', fn:'drawNew', args:[]}); return; } var t=NT[lang()]||NT.en;
      document.querySelectorAll('.fnav a[data-k]').forEach(function(a){
        var on=NEWS.some(function(x){ return x.page===a.dataset.k && isNew(x.k); }), b=a.querySelector('.fnew');
        if(on && !b){ b=document.createElement('i'); b.className='fnew'; b.textContent=t; a.appendChild(b); }
        if(!on && b) b.remove(); }); window.FanNav.fitNew(); },
    fitNew:function(){ document.querySelectorAll('.fnav a[data-k]').forEach(function(a){ var b=a.querySelector('.fnew'), sp=a.querySelector('span'); if(!b || !sp) return;
        b.classList.remove('fnew-dot'); if(!sp.offsetWidth) return;
        var rg=document.createRange(); rg.selectNodeContents(sp); var tw=rg.getBoundingClientRect().width, w=sp.getBoundingClientRect().width;
        if(sp.scrollWidth>sp.clientWidth || tw>w+0.5 || a.scrollWidth>a.clientWidth+1) b.classList.add('fnew-dot'); }); },
    // 0.8.1: a golden dot on «Home» while a new version is waiting there (the Home keeps this up to date)
    updDot:function(on){
      if(INSHELL){ UP({fanShell:'nav', fn:'updDot', args:[!!on]}); return; }
      var a=document.querySelector('.fnav a[data-k="home"]'); if(!a) return;
      var d=a.querySelector('.udot');
      if(on && !d){ d=document.createElement('i'); d.className='udot'; a.appendChild(d); }
      if(!on && d) d.remove();
    },
    // 0.9.0: the red number on «Attività» (new followers and likes), checked at most once a minute
    refreshCount:function(force){
      if(INSHELL){ UP({fanShell:'nav', fn:'refreshCount', args:[!!force]}); return; }
      if(!HOST) return;
      var c=null; try{ c=JSON.parse(sessionStorage.getItem('fan-notes')||'null'); }catch(e){}
      if(c && !force && Date.now()-c.t<60000){ window.FanNav.setCount(c.n); return; }
      window.FanSocial.call('GET','/s/notes?c=1').then(function(r){ var n=(r&&r.ok)?(r.unseen||0):0; try{ sessionStorage.setItem('fan-notes',JSON.stringify({t:Date.now(),n:n})); }catch(e){} window.FanNav.setCount(n); });
    },
    setCount:function(n){
      if(INSHELL){ UP({fanShell:'nav', fn:'setCount', args:[n]}); return; }
      var a=document.querySelector('.fnav a[data-k="act"]'); if(!a) return;
      var d=a.querySelector('.ncount');
      if(n>0){ if(!d){ d=document.createElement('i'); d.className='ncount'; a.appendChild(d); } d.textContent=n>99?'99+':String(n); }
      else if(d) d.remove();
      try{ sessionStorage.setItem('fan-notes',JSON.stringify({t:Date.now(),n:n||0})); }catch(e){}
    },
    // pages that change language without reloading can call this to relabel the bar
    relabel:function(l){ if(INSHELL){ UP({fanShell:'nav', fn:'relabel', args:[l]}); return; } var t=T[l]||T.en; document.querySelectorAll('.fnav a[data-k]').forEach(function(a){ a.title=t[a.dataset.k]; a.querySelector('span').textContent=t[a.dataset.k]; }); window.FanNav.fitNew(); },   // (the groups have no title since 0.11)
    // 0.10.1: the shell lights up the section that is showing
    setActive:function(k){ ACTIVE=k; document.querySelectorAll('.fnav a[data-k]').forEach(function(a){ var on=a.dataset.k===k; a.classList.toggle('on',on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
      NEWS.forEach(function(x){ if(x.auto && x.page===k) window.FanNav.seen(x.k); }); },
    keyOf:function(u){ var f=(u||'').split('?')[0].split('#')[0].split('/').pop(), v=((u||'').match(/[?&]view=(fan|sup|tem)/)||[])[1];
      if(f==='settings.html') return v||'set'; for(var k in PAGES){ if(PAGES[k]===f) return k; } return null; }
  };
})();
