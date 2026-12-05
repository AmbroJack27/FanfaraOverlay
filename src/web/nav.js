/* Fanfara 0.7.0 — the navigation bar at the top of every screen (Home, Collection, History, Leaderboard, Profile (0.9.0),
   Settings, Guide, Feedback). Each page calls FanNav.mount('<key>') once; the bar takes the place of the
   page's old «Home» button and title, inside its sticky top bar. Theme and language travel in the link. */
(function(){
  var T={
    it:{home:'Home',coll:'Collezione',hist:'Cronologia',rank:'Classifica',act:'Attività',prof:'Profilo',set:'Impostazioni',guide:'Guida',fb:'Feedback'},
    en:{home:'Home',coll:'Collection',hist:'History',rank:'Leaderboard',act:'Activity',prof:'Profile',set:'Settings',guide:'Guide',fb:'Feedback'},
    fr:{home:'Accueil',coll:'Collection',hist:'Historique',rank:'Classement',act:'Activité',prof:'Profil',set:'Réglages',guide:'Guide',fb:'Avis'},
    de:{home:'Start',coll:'Sammlung',hist:'Verlauf',rank:'Rangliste',act:'Aktivität',prof:'Profil',set:'Einstellungen',guide:'Anleitung',fb:'Feedback'},
    es:{home:'Inicio',coll:'Colección',hist:'Historial',rank:'Clasificación',act:'Actividad',prof:'Perfil',set:'Ajustes',guide:'Guía',fb:'Opinión'}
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
  var PAGES={act:'attivita.html',home:'home.html',coll:'collection.html',hist:'history.html',rank:'classifica.html',prof:'profilo.html',set:'settings.html',guide:'guide.html',fb:'feedback.html'};
  var ORDER=['home','coll','hist','rank','act','prof','set','sep','guide','fb'];   // 0.9.0: + Attività, Profilo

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
    /* 0.9.1: the bar sits in the same place on every page (each page's header had its own width and padding,
       so the menu jumped when changing page) and the scroll bar always keeps its space */
    'html{scrollbar-gutter:stable}'+
    '.fnav-on{max-width:none!important; width:auto!important; margin-left:0!important; margin-right:0!important; padding:0 20px!important; height:60px!important; min-height:0!important; box-sizing:border-box!important; display:flex!important; align-items:center!important}'+
    '.app > .top.fnav-on{margin-left:-30px!important; margin-right:-30px!important}'+   /* the Home's page has 30 px of side padding */
    '.fnav{display:flex; align-items:center; gap:4px; min-width:0}'+
    '.fnav .fb{display:flex; align-items:center; gap:9px; margin-right:14px; font:800 18px var(--display,"Oxanium","Segoe UI",sans-serif); white-space:nowrap}'+
    '.fnav .fb svg{width:24px; height:24px; color:#F5C242; filter:drop-shadow(0 0 8px rgba(245,194,66,.35))}'+
    ':root:not([data-theme="dark"]) .fnav .fb svg{color:#c8912a}'+
    '.fnav a{display:flex; align-items:center; gap:8px; padding:8px 12px; border-radius:11px; border:1px solid transparent; cursor:pointer; text-decoration:none; color:inherit; opacity:.68; font:600 13.5px var(--body,"Archivo","Segoe UI",sans-serif); white-space:nowrap; transition:opacity .15s, background .15s}'+
    '.fnav a svg{width:17px; height:17px; flex:0 0 auto}'+
    '.fnav a:hover{opacity:1; background:rgba(128,128,128,.1)}'+
    '.fnav a.on{opacity:1; background:rgba(245,194,66,.13); border-color:rgba(245,194,66,.42)}'+
    '.fnav a.on svg{color:#F5C242} :root:not([data-theme="dark"]) .fnav a.on svg{color:#c8912a}'+
    '.fnav a .ncount{position:absolute; top:1px; right:1px; min-width:17px; height:17px; padding:0 4px; border-radius:9px; background:#ff5c6c; color:#fff; font:800 10.5px/17px var(--display,"Oxanium","Segoe UI",sans-serif); text-align:center; box-shadow:0 0 0 2px var(--bg,#0a0e17)}'+
    '.fnav a{position:relative} .fnav a .udot{position:absolute; top:3px; right:3px; width:8px; height:8px; border-radius:50%; background:#F5C242; box-shadow:0 0 8px #F5C242}'+
    '.fnav i.sp{width:1px; height:22px; background:currentColor; opacity:.15; margin:0 6px}'+
    '.fnav-on > #back, .fnav-on > .back, .fnav-on > .brand, .fnav-on > #homeBtn, .fnav-on > .badge, .fnav-on > .htitle{display:none!important}'+
    '@media (max-width:1240px){ .fnav a span{display:none} .fnav a{padding:9px} }'+   /* 0.9.1: only icons (the active one stays highlighted), so nothing moves between pages */
    '@media (max-width:900px){ .fnav a.on span{display:none} .fnav .fb b{display:none} }';

  window.FanNav={
    mount:function(active, host){
      host=host||document.querySelector('.top .wrap')||document.querySelector('.top')||document.querySelector('.head');
      if(!host || host.querySelector('.fnav')) return;
      if(!document.getElementById('fnav-css')){ var st=document.createElement('style'); st.id='fnav-css'; st.textContent=CSS; document.head.appendChild(st); }
      var t=T[lang()], nav=document.createElement('nav');
      nav.className='fnav'; nav.setAttribute('aria-label','Fanfara');
      nav.innerHTML='<div class="fb">'+TROPHY+'<b>Fanfara</b></div>'+ORDER.map(function(k){
        if(k==='sep') return '<i class="sp"></i>';
        return '<a role="link" tabindex="0" data-k="'+k+'"'+(k===active?' class="on" aria-current="page"':'')+' title="'+t[k]+'">'+P+IC[k]+'</svg><span>'+t[k]+'</span></a>';
      }).join('');
      nav.addEventListener('click',function(e){ var a=e.target.closest('a[data-k]'); if(!a) return; e.preventDefault(); if(a.dataset.k!==active || active==='coll') go(a.dataset.k); });
      nav.addEventListener('keydown',function(e){ var a=e.target.closest('a[data-k]'); if(a && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); go(a.dataset.k); } });
      host.classList.add('fnav-on');
      host.insertBefore(nav, host.firstChild);
      try{ if(localStorage.getItem('fan-upd')) window.FanNav.updDot(true); }catch(e){}
      window.FanNav.refreshCount(false);
      return nav;
    },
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
    relabel:function(l){ var t=T[l]||T.en; document.querySelectorAll('.fnav a[data-k]').forEach(function(a){ a.title=t[a.dataset.k]; a.querySelector('span').textContent=t[a.dataset.k]; }); }
  };
})();
