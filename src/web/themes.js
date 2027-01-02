/* Fanfara 0.9.0 — the themes of the whole app.
   Loaded at the top of every page (<script src="themes.js"></script> in the <head>), it:
     • picks the theme: ?theme=<id> from the app, else the last one used (localStorage), else Classico;
       the old «dark»/«light» become Classico / Classico chiaro;
     • gives each page the theme colours (the pages keep their own variable names: --bg, --panel, --acc, --accent…);
     • puts the picture of the theme behind the page (the video too for 3D themes), with light particles on top;
     • adds the small «skin» of the theme (buttons, titles) and its font, stored in web/fonts;
     • hides the old light/dark switch: a theme has one fixed look.
   The overlay notification (notify.html) does NOT load this file: the notifications keep the chosen fanfare.
   «Sfondo animato»: full = picture + video (3D) + particles · low = picture + few particles · off = colours only.
   Everything stops while the window is hidden or not in front, so it does not weigh on games. */
/* ---------- 0.10.1: the «shell» ----------
   The app opens app.html: the menu and the theme's scene are loaded ONCE there, and each section (Home, Collezione…)
   loads inside it (an <iframe>, page.html?shell=1). Moving between sections changes only that part: the old one stays
   on screen until the new one is ready, then a short dissolve. Opened on its own, a section page moves into the shell. */
(function(){
  var SHELL_PAGES=['home','collection','history','progressi','classifica','attivita','profilo','settings','guide','feedback','hunter'];
  var FILE=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
  var IN_SHELL=window.parent!==window && /[?&]shell=1(&|$)/.test(location.search);
  var IN_PANEL=window.parent===window && /[?&]panel=1(&|$)/.test(location.search);   // 0.11: Hunter's panel over the game (its own window)
  window.FanInPanel=IN_PANEL;
  if(IN_PANEL){   // see-through: no scene, no menu; the page draws its own half-transparent panel
    var RP=document.documentElement; RP.classList.add('in-panel');
    var stp=document.createElement('style'); stp.id='fan-in-panel';
    stp.textContent='html:root.in-panel.in-panel,html:root.in-panel.in-panel body{background:transparent!important;background-image:none!important}'
      +'html.in-panel{--fside:0px!important} html.in-panel body{padding-left:0!important}'
      +'html.in-panel #skbg,html.in-panel #fobg,html.in-panel #grbg,html.in-panel #fan-bg,html.in-panel #fan-fx{display:none!important}';
    (document.head||RP).appendChild(stp);
    ['skbg','fobg','grbg'].forEach(function(id){ var php=document.createElement('div'); php.id=id; php.hidden=true; RP.appendChild(php); });
  }
  if(window.parent===window && !IN_PANEL && SHELL_PAGES.indexOf(FILE)>=0 && !/[?&]noshell=1/.test(location.search)){
    var keep=[], page=FILE+'.html', rest=location.search.replace(/^\?/,'');
    ['theme','fx','lang','fs'].forEach(function(k){ var m=location.search.match(new RegExp('[?&]'+k+'=([^&]*)')); if(m) keep.push(k+'='+m[1]); });
    location.replace('app.html?'+keep.join('&')+'&page='+encodeURIComponent(page+(rest?'?'+rest:''))+location.hash);
    document.documentElement.style.visibility='hidden';
  }
  window.FanInShell=IN_SHELL;
  if(IN_SHELL){
    var R0=document.documentElement; R0.classList.add('in-shell');
    var st0=document.createElement('style'); st0.id='fan-in-shell';
    st0.textContent='html:root.in-shell.in-shell,html:root.in-shell.in-shell body{background:transparent!important;background-image:none!important}'
      +'html.in-shell{--fside:0px!important} html.in-shell body{padding-left:0!important}'
      +'html.in-shell #skbg,html.in-shell #fobg,html.in-shell #grbg,html.in-shell #fan-bg,html.in-shell #fan-fx{display:none!important}';
    (document.head||R0).appendChild(st0);
    // the theme's scene lives in the shell: a placeholder stops the skin from drawing a second one in here
    // (Foresta and Grimorio name their scene #fobg / #grbg: they get a placeholder too, or the page showed a second, misaligned grove)
    ['skbg','fobg','grbg'].forEach(function(id){ var ph=document.createElement('div'); ph.id=id; ph.hidden=true; R0.appendChild(ph); });
    var up=function(o){ try{ window.parent.postMessage(o,'*'); }catch(e){} };
    // messages for the app go through the shell (only the main page can talk to the app)
    // (WebView2 gives frames their own chrome.webview, but the app only listens to the main page: replace it, always)
    if(/[?&]host=1(&|$)/.test(location.search)){
      var relay=function(m){ up({fanRelay: typeof m==='string'?m:JSON.stringify(m)}); };
      var shim={ postMessage:relay, addEventListener:function(){}, removeEventListener:function(){} };
      try{ window.chrome=window.chrome||{}; }catch(e){}
      try{ Object.defineProperty(window.chrome,'webview',{value:shim, configurable:true, writable:true}); }catch(e){}
      try{ if(window.chrome.webview!==shim) window.chrome.webview=shim; }catch(e){}
      try{ if(window.chrome.webview!==shim) window.chrome.webview.postMessage=relay; }catch(e){}
    }
    // what the app sends to «the page» arrives from the shell
    window.addEventListener('message',function(e){ if(e.source!==window.parent) return; var d=e.data; if(!d||typeof d!=='object') return;
      if(typeof d.fanEval==='string'){ try{ (0,eval)(d.fanEval); }catch(x){}
        requestAnimationFrame(function(){ requestAnimationFrame(function(){ up({fanShell:'data'}); }); }); }
      if(d.fanSet==='fs' && window.FanTheme){ window.FanTheme.setFs(d.v, true); }
    });
    var told=false; function tell(){ if(told) return; told=true; up({fanShell:'loaded', url:location.href}); }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(tell,0); }); else setTimeout(tell,0);
    // every way of leaving the page (menu, links, buttons) becomes a request to the shell
    try{ if(window.navigation && navigation.addEventListener) navigation.addEventListener('navigate',function(e){
      if(!e.cancelable || e.hashChange || e.downloadRequest || e.navigationType==='traverse' || e.navigationType==='reload' || (e.destination && e.destination.sameDocument)) return;   // history.replaceState & co. stay in the page
      var u=e.destination && e.destination.url; if(!u || u===location.href) return;
      e.preventDefault(); up({fanShell:'go', url:u}); }); }catch(e){}
    window.FanShellUp=up;
  }
})();
(function(){
  var L5=function(it,en,fr,de,es){ return {it:it,en:en,fr:fr,de:de,es:es}; };
  var T={
    // 0.11: «Fanfara» — the house theme and the first «full» theme: besides the colours it brings its own skin
    // (skins/fanfara: painted menu banner, brass frames, buttons, ribbons, the stage behind everything)
    grimorio:{ skin:'grimorio', full:true, light:true, dim:.8, font:"'Cinzel',Georgia,serif",
      n:L5('Grimorio','Grimoire','Grimoire','Grimoire','Grimorio'),
      d:L5('Lo studio di un mago a lume di candela: pergamena, cuoio, ceralacca e rune.','A wizard’s study by candlelight: parchment, leather, sealing wax and runes.','Le bureau d’un mage à la bougie : parchemin, cuir, cire et runes.','Das Studierzimmer eines Magiers bei Kerzenlicht: Pergament, Leder, Siegelwachs und Runen.','El estudio de un mago a la luz de las velas: pergamino, cuero, lacre y runas.'),
      c:{bg:'#140c07',bg2:'#1c110a',panel:'#efe1bf',panel2:'#e6d3a8',fg:'#2b1c0f',muted:'#5b4426',faint:'#7d6545',line:'rgba(91,68,38,.28)',acc:'#8e1c17',acc2:'#c9a24a',onacc:'#fff3da',g1:'rgba(201,162,74,.14)',g2:'rgba(142,28,23,.10)'} },
    fanfara:{ skin:'fanfara', full:true, dim:.8, font:"'Cinzel',Georgia,serif",
      n:L5('Fanfara','Fanfara','Fanfara','Fanfara','Fanfara'),
      d:L5('La serata di gala dei tuoi trofei: un palco, velluto blu, ottone e stelle d’oro.','A gala night for your trophies: a stage, blue velvet, brass and golden stars.','Une soirée de gala pour tes trophées : une scène, du velours bleu, du laiton et des étoiles d’or.','Ein Galaabend für deine Trophäen: eine Bühne, blauer Samt, Messing und goldene Sterne.','Una noche de gala para tus trofeos: un escenario, terciopelo azul, latón y estrellas doradas.'),
      c:{bg:'#070b1d',bg2:'#0b1130',panel:'#0f1630',panel2:'#172046',fg:'#eef0fa',muted:'#aab1c9',faint:'#727b98',line:'rgba(245,194,66,.28)',acc:'#f5c242',acc2:'#ffe9a3',onacc:'#1b1405',g1:'rgba(245,194,66,.14)',g2:'rgba(255,190,90,.10)'} },
    // 0.11: the other «full» themes (skins/<id>: painted menu, frames, buttons and ribbons made with Gemini + effects in code)
    foresta:{ skin:'foresta', full:true, dim:.8, font:"'Cinzel',Georgia,serif",
      n:L5('Foresta elfica','Elven Forest','Forêt elfique','Elfenwald','Bosque élfico'),
      d:L5('Un bosco antico al chiaro di luna: legno vivo, lucciole e una luna d’argento.','An ancient grove by moonlight: living wood, fireflies and a silver moon.','Un bois ancien au clair de lune : bois vivant, lucioles et une lune d’argent.','Ein uralter Hain im Mondlicht: lebendiges Holz, Glühwürmchen und ein silberner Mond.','Un bosque antiguo a la luz de la luna: madera viva, luciérnagas y una luna de plata.'),
      c:{bg:'#06120e',bg2:'#0a1a15',panel:'#0a201c',panel2:'#102c26',fg:'#e6f2ea',muted:'#a9c4b5',faint:'#6f8f80',line:'rgba(159,227,195,.22)',acc:'#9fe3c3',acc2:'#cfe3dc',onacc:'#0d2a20',g1:'rgba(159,227,195,.14)',g2:'rgba(255,217,121,.10)'} },
    forgia:{ skin:'forgia', full:true, dim:.8, font:"'Metamorphous','Cinzel',Georgia,serif",
      n:L5('Forgia dei nani','Dwarven Forge','Forge des nains','Zwergenschmiede','Forja enana'),
      d:L5('Una fucina nella montagna: ferro chiodato, rame e braci che salgono.','A forge inside the mountain: riveted iron, copper and rising embers.','Une forge dans la montagne : fer riveté, cuivre et braises qui montent.','Eine Schmiede im Berg: genietetes Eisen, Kupfer und aufsteigende Glut.','Una fragua en la montaña: hierro remachado, cobre y brasas que suben.'),
      c:{bg:'#100b08',bg2:'#18110c',panel:'#1a130f',panel2:'#241a14',fg:'#f4e8da',muted:'#c8ab90',faint:'#8d7461',line:'rgba(255,150,70,.22)',acc:'#ff8a2a',acc2:'#ffc070',onacc:'#2a1204',g1:'rgba(255,120,40,.14)',g2:'rgba(255,190,90,.08)'} },
    nuvole:{ skin:'nuvole', full:true, light:true, dim:.8, font:"'Marcellus SC',Georgia,serif",
      n:L5('Città tra le nuvole','City in the Clouds','Cité dans les nuages','Stadt über den Wolken','Ciudad entre las nubes'),
      d:L5('Palazzi di marmo e oro sopra le nuvole all’alba, con il sole alato.','Marble and gold palaces above the clouds at dawn, with the winged sun.','Des palais de marbre et d’or au-dessus des nuages à l’aube, avec le soleil ailé.','Paläste aus Marmor und Gold über den Wolken im Morgengrauen, mit der geflügelten Sonne.','Palacios de mármol y oro sobre las nubes al amanecer, con el sol alado.'),
      c:{bg:'#f3ede1',bg2:'#ece4d4',panel:'#fffcf6',panel2:'#faf6ee',fg:'#2b2a3d',muted:'#5e5b72',faint:'#8f8ba0',line:'rgba(176,140,70,.32)',acc:'#3b7fc0',acc2:'#b8892f',onacc:'#ffffff',g1:'rgba(59,127,192,.10)',g2:'rgba(232,190,100,.12)'} },
    abisso:{ skin:'abisso', full:true, dim:.8, font:"'Philosopher',Georgia,serif",
      n:L5('Regno dell’abisso','Abyssal Kingdom','Royaume des abysses','Reich der Tiefe','Reino del abismo'),
      d:L5('Una grotta sottomarina: madreperla, perle, coralli e bolle che salgono.','An undersea cave: mother-of-pearl, pearls, coral and rising bubbles.','Une grotte sous-marine : nacre, perles, coraux et bulles qui montent.','Eine Unterwasserhöhle: Perlmutt, Perlen, Korallen und aufsteigende Blasen.','Una gruta submarina: nácar, perlas, corales y burbujas que suben.'),
      c:{bg:'#04121c',bg2:'#071b28',panel:'#061a28',panel2:'#0a2436',fg:'#e4f4f6',muted:'#9fc3cc',faint:'#6a8f9a',line:'rgba(120,220,220,.22)',acc:'#5fe0d4',acc2:'#f6b8c8',onacc:'#062028',g1:'rgba(95,224,212,.12)',g2:'rgba(246,184,200,.08)'} },
    ponte:{ skin:'ponte', full:true, num:"'Rajdhani','Segoe UI',sans-serif", dim:.8, font:"'Orbitron','Segoe UI',sans-serif",
      n:L5('Ponte di comando','Command Bridge','Passerelle','Kommandobrücke','Puente de mando'),
      d:L5('La plancia di un’astronave davanti alle stelle: metallo, ologrammi e luci di stato.','A starship bridge facing the stars: metal, holograms and status lights.','La passerelle d’un vaisseau face aux étoiles : métal, hologrammes et voyants.','Die Brücke eines Raumschiffs vor den Sternen: Metall, Hologramme und Statuslichter.','El puente de una nave frente a las estrellas: metal, hologramas y luces de estado.'),
      c:{bg:'#060b12',bg2:'#0a121c',panel:'#0a1420',panel2:'#0e1c2c',fg:'#e2f3ff',muted:'#9bb8cc',faint:'#64808f',line:'rgba(63,216,255,.22)',acc:'#3fd8ff',acc2:'#ffb347',onacc:'#04202a',g1:'rgba(63,216,255,.12)',g2:'rgba(255,179,71,.07)'} },
    neon:{ skin:'neon', full:true, dim:.8, font:"'Tilt Neon','Segoe UI',sans-serif",
      n:L5('Città al neon','Neon City','Ville néon','Neonstadt','Ciudad de neón'),
      d:L5('Una strada bagnata di notte tra insegne rosa e azzurre. E piove.','A wet street at night among pink and blue signs. And it rains.','Une rue mouillée la nuit entre enseignes roses et bleues. Et il pleut.','Eine nasse Straße bei Nacht zwischen rosa und blauen Schildern. Und es regnet.','Una calle mojada de noche entre letreros rosas y azules. Y llueve.'),
      c:{bg:'#0b0710',bg2:'#120b18',panel:'#120c18',panel2:'#1a1022',fg:'#f6eaff',muted:'#c2acd0',faint:'#866f96',line:'rgba(255,95,210,.25)',acc:'#ff5fd2',acc2:'#4ff2ff',onacc:'#2a0420',g1:'rgba(255,95,210,.12)',g2:'rgba(79,242,255,.08)'} },
    stazione:{ skin:'stazione', full:true, num:"'Exo 2','Segoe UI',sans-serif", light:true, dim:.8, font:"'Michroma','Segoe UI',sans-serif",
      n:L5('Stazione orbitale','Orbital Station','Station orbitale','Orbitalstation','Estación orbital'),
      d:L5('Un corridoio bianco e luminoso sopra la Terra: oblò, pannelli e arancione.','A bright white corridor above the Earth: portholes, panels and orange.','Un couloir blanc et lumineux au-dessus de la Terre : hublots, panneaux et orange.','Ein heller, weißer Gang über der Erde: Bullaugen, Paneele und Orange.','Un pasillo blanco y luminoso sobre la Tierra: ojos de buey, paneles y naranja.'),
      c:{bg:'#eceae4',bg2:'#e4e1d9',panel:'#faf9f5',panel2:'#f4f2ec',fg:'#23272f',muted:'#59606c',faint:'#8a909a',line:'rgba(240,120,42,.3)',acc:'#f0782a',acc2:'#3a8fd0',onacc:'#ffffff',g1:'rgba(240,120,42,.10)',g2:'rgba(58,143,208,.08)'} },
    alieno:{ skin:'alieno', full:true, num:"'Outfit','Segoe UI',sans-serif", dim:.8, font:"'Syne','Segoe UI',sans-serif",
      n:L5('Pianeta alieno','Alien Planet','Planète extraterrestre','Fremder Planet','Planeta alienígena'),
      d:L5('Una notte viola su un pianeta sconosciuto, con piante che brillano e spore.','A violet night on an unknown planet, with glowing plants and spores.','Une nuit violette sur une planète inconnue, avec des plantes lumineuses et des spores.','Eine violette Nacht auf einem fremden Planeten, mit leuchtenden Pflanzen und Sporen.','Una noche violeta en un planeta desconocido, con plantas que brillan y esporas.'),
      c:{bg:'#0d0818',bg2:'#140c22',panel:'#160e24',panel2:'#1e1330',fg:'#efe6ff',muted:'#b8a6d2',faint:'#7d6c98',line:'rgba(141,255,122,.2)',acc:'#8dff7a',acc2:'#b38cff',onacc:'#0e2a10',g1:'rgba(141,255,122,.10)',g2:'rgba(179,140,255,.10)'} },
    pixel:{ skin:'pixel', full:true, num:"'Nunito','Segoe UI',sans-serif", dim:.8, font:"'Pixelify Sans','Segoe UI',sans-serif",
      n:L5('Pixel 8-bit','Pixel 8-bit','Pixel 8 bits','Pixel 8-Bit','Píxel 8 bits'),
      d:L5('Un mondo a pixel con castelli, cascate e colline, come nei giochi di una volta.','A pixel world of castles, waterfalls and hills, like the games of old.','Un monde en pixels avec châteaux, cascades et collines, comme dans les jeux d’antan.','Eine Pixelwelt mit Burgen, Wasserfällen und Hügeln wie in alten Spielen.','Un mundo de píxeles con castillos, cascadas y colinas, como en los juegos de antes.'),
      c:{bg:'#16204a',bg2:'#1c2858',panel:'#0e142e',panel2:'#141c3c',fg:'#f6f3e8',muted:'#bcc6e2',faint:'#808aa8',line:'rgba(246,196,49,.28)',acc:'#f6c431',acc2:'#e8394a',onacc:'#2a1a00',g1:'rgba(246,196,49,.12)',g2:'rgba(232,57,74,.08)'} },
    salagiochi:{ skin:'salagiochi', full:true, num:"'Rajdhani','Segoe UI',sans-serif", dim:.8, font:"'Bungee','Segoe UI',sans-serif",
      n:L5('Sala giochi ’80','80s Arcade','Salle d’arcade 80','80er-Spielhalle','Salón recreativo 80'),
      d:L5('Una sala giochi al buio tra file di cabinati accesi e moquette colorata.','A dark arcade between rows of glowing cabinets and colourful carpet.','Une salle d’arcade dans le noir, entre des bornes allumées et une moquette colorée.','Eine dunkle Spielhalle zwischen leuchtenden Automaten und buntem Teppich.','Un salón recreativo a oscuras entre filas de máquinas encendidas y moqueta de colores.'),
      c:{bg:'#0b0a12',bg2:'#121019',panel:'#0e0c16',panel2:'#14111e',fg:'#f2eef8',muted:'#b6acc8',faint:'#7b7292',line:'rgba(63,184,255,.24)',acc:'#ff3b4a',acc2:'#3fb8ff',onacc:'#ffffff',g1:'rgba(255,59,74,.10)',g2:'rgba(63,184,255,.08)'} },
    lcd:{ skin:'lcd', full:true, light:true, num:"'Quicksand','Segoe UI',sans-serif", dim:.8, font:"'Quicksand','Segoe UI',sans-serif",
      n:L5('Portatile LCD','LCD Handheld','Console LCD','LCD-Handheld','Portátil LCD'),
      d:L5('Una scrivania color crema con vecchie console portatili dai colori pastello.','A cream desk with old pastel handheld consoles.','Un bureau crème avec de vieilles consoles portables aux couleurs pastel.','Ein cremefarbener Schreibtisch mit alten Handhelds in Pastellfarben.','Un escritorio color crema con viejas consolas portátiles en tonos pastel.'),
      c:{bg:'#efe9dc',bg2:'#e7e0d1',panel:'#faf7f0',panel2:'#f4f0e7',fg:'#2e3a36',muted:'#5b6964',faint:'#8a9690',line:'rgba(94,154,158,.32)',acc:'#4f8f93',acc2:'#ec8f7a',onacc:'#ffffff',g1:'rgba(94,154,158,.10)',g2:'rgba(240,154,134,.08)'} },
    synthwave:{ skin:'synthwave', full:true, num:"'Exo 2','Segoe UI',sans-serif", dim:.8, font:"'Audiowide','Segoe UI',sans-serif",
      n:L5('Synthwave','Synthwave','Synthwave','Synthwave','Synthwave'),
      d:L5('Un tramonto anni ’80 su una griglia al neon, tra palme e montagne viola.','An 80s sunset over a neon grid, between palm trees and purple mountains.','Un coucher de soleil années 80 sur une grille néon, entre palmiers et montagnes violettes.','Ein 80er-Sonnenuntergang über einem Neonraster zwischen Palmen und lila Bergen.','Un atardecer ochentero sobre una cuadrícula de neón, entre palmeras y montañas violetas.'),
      c:{bg:'#120a24',bg2:'#180e2e',panel:'#160c28',panel2:'#1e1034',fg:'#f6e9ff',muted:'#c9b4e2',faint:'#8a76a6',line:'rgba(255,90,180,.26)',acc:'#ff5ab4',acc2:'#38e8ff',onacc:'#2a0626',g1:'rgba(255,90,180,.12)',g2:'rgba(56,232,255,.08)'} },
  };
  var ORDER=['fanfara','grimorio','foresta','forgia','nuvole','abisso','ponte','neon','stazione','alieno','pixel','salagiochi','lcd','synthwave'];
  var FXS=['full','low','off'];

  var root=document.documentElement;
  function ls(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){} return null; }
  function qp(k){ var m=location.search.match(new RegExp('[?&]'+k+'=([A-Za-z0-9_-]+)')); return m?m[1]:null; }
  function resolve(x){
    if(x && T[x]) return x;
    var s=ls('fan-theme-id'); if(s && T[s]) return s;                 // links between pages still say dark/light
    var old=ls('fanfara-theme'), LT=['light','chiaro','piattaforme']; return (LT.indexOf(x)>=0 || (!x && (LT.indexOf(s)>=0 || old==='light'))) ? 'nuvole' : 'fanfara';   // 0.10.1: the old themes are gone: light ones → Città tra le nuvole, the rest → Fanfara
  }
  function hexA(h,a){ var n=parseInt(h.slice(1),16); return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'; }
  function alpha(c,a){ return c.charAt(0)==='#' ? hexA(c,a) : c; }
  function mix(a,b,p){ var x=parseInt(a.slice(1),16), y=parseInt(b.slice(1),16), f=function(s){ return Math.round(((x>>s)&255)*(1-p)+((y>>s)&255)*p); };
    return '#'+((1<<24)+(f(16)<<16)+(f(8)<<8)+f(0)).toString(16).slice(1); }

  var S={ id:resolve(qp('theme')), fx:qp('fx') || ls('fan-theme-fx') || 'full' };
  if(FXS.indexOf(S.fx)<0) S.fx='full';
  // 0.10.1: «Grandezza del testo» — every font size of the pages is calc(Npx * var(--fs)); the app sends ?fs=1.15 (also kept here)
  var FSV=[1,1.15,1.3,1.45];
  function cleanFs(v){ v=parseFloat(v); if(!(v>0)) return 1; var b=1,d=9; FSV.forEach(function(x){ if(Math.abs(x-v)<d){ d=Math.abs(x-v); b=x; } }); return b; }
  var FS=(function(){ var m=location.search.match(/[?&]fs=([0-9.]+)/); if(m){ var v=cleanFs(m[1]); ls('fan-fs',String(v)); return v; } return cleanFs(ls('fan-fs')||1); })();
  function applyFs(){ root.style.setProperty('--fs', String(FS)); root.setAttribute('data-fs', String(FS)); }
  applyFs();
  var reduce=false; try{ reduce=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}

  /* ---------- static CSS: fonts, background layer, glass, skins ---------- */
  var F=function(fam,file,w){ return "@font-face{font-family:'"+fam+"';src:url('fonts/"+file+"-"+w+".woff2') format('woff2');font-weight:"+w+";font-style:normal;font-display:swap}"; };
  var CSS=[
    F('Cinzel','cinzel',600),F('Cinzel','cinzel',700),F('Cinzel','cinzel',800),F('Cinzel Decorative','cinzel-decorative',700),
    F('Orbitron','orbitron',600),F('Orbitron','orbitron',800),F('Fredoka','fredoka',500),F('Fredoka','fredoka',600),F('Fredoka','fredoka',700),
    F('Exo 2','exo-2',600),F('Exo 2','exo-2',700),F('Nunito','nunito',600),F('Nunito','nunito',800),
    /* the old light/dark switch: a theme has one fixed look */
    '#theme{display:none!important}',
    /* the picture/video and the particles, behind everything */
    '#fan-bg{position:fixed;inset:0;z-index:-2;pointer-events:none;overflow:hidden;background:var(--fan-bg);display:none}',
    'html.fan-img #fan-bg{display:block}',
    '#fan-bg img,#fan-bg video{position:absolute;left:-14px;top:-14px;width:calc(100% + 28px);height:calc(100% + 28px);object-fit:cover;filter:blur(var(--fan-blur,1px)) brightness(var(--fan-dim,.75)) saturate(1.05)}',
    '#fan-bg video{opacity:0;transition:opacity .8s} #fan-bg.vid video{opacity:1}',
    '#fan-bg .vign{position:absolute;inset:0;background:radial-gradient(62% 58% at 50% 58%,rgba(0,0,0,.42),transparent 78%),linear-gradient(180deg,rgba(0,0,0,.40),transparent 26%,transparent 72%,rgba(0,0,0,.55))}',
    'html.fan-light #fan-bg .vign{background:radial-gradient(60% 55% at 50% 55%,rgba(255,255,255,.55),rgba(255,255,255,.15) 70%,transparent 90%)}',
    '#fan-bg .scan{position:absolute;inset:0;display:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 1px,transparent 1px 3px);mix-blend-mode:multiply;opacity:.55}',
    'html.fan-scan #fan-bg .scan{display:block}',
    '#fan-fx{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}',
    /* with a picture: the page backgrounds give way to it, panels become glass */
    'html.fan-img{background:var(--fan-bg)!important}',
    'html.fan-img body,html.fan-img #app{background:transparent!important}',
    'html.fan-img .aurora{display:none!important}',
    'html.fan-img .top{backdrop-filter:blur(10px) saturate(1.1)}',
    'html.fan-img .intro p,html.fan-img .hero p,html.fan-img .head small,html.fan-img .coll-hd .sub{text-shadow:0 1px 8px var(--fan-bg)}',
    /* navigation bar follows the theme colour */
    'html.fan-on .fnav a.on{background:color-mix(in srgb,var(--fan-acc) 16%,transparent)!important;border-color:color-mix(in srgb,var(--fan-acc) 50%,transparent)!important}',
    'html.fan-on .fnav a.on svg,html.fan-on .fnav .fb svg{color:var(--fan-acc)!important;filter:none!important}',
    'html.fan-on .fnav a .udot{background:var(--fan-acc2);box-shadow:0 0 8px var(--fan-acc2)}',
    /* primary buttons in the theme colour (Classico keeps its gold) */
    'html.fan-on:not(.fan-t-classico):not(.fan-t-chiaro) :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(145deg,var(--fan-acc),color-mix(in srgb,var(--fan-acc) 70%,var(--fan-acc2)))!important;color:var(--fan-onacc)!important;border-color:transparent!important;box-shadow:0 10px 24px -14px var(--fan-acc)!important}',
    'html.fan-on :is(.switch input:checked + .slider){background:var(--fan-acc)}',
    /* click sparkles (3D themes) */
    '.fan-spk{position:fixed;z-index:9999;pointer-events:none;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;animation:fanspk .7s ease-out forwards}',
    '.fan-spk.r{width:9px;height:9px;margin:-4px 0 0 -4px;border-radius:0;background:none!important;border:1.5px solid currentColor;transform:rotate(45deg)}',
    '@keyframes fanspk{to{transform:translate(var(--x),var(--y)) scale(.2) rotate(180deg);opacity:0}}',

    /* ----- skins of the base themes ----- */
    'html.fan-t-aurora :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){background:linear-gradient(90deg,#9ffff3,#c8b4ff);-webkit-background-clip:text;background-clip:text;color:transparent}',
    'html.fan-t-aurora :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(90deg,#2fe0d2,#8f7bff)!important;color:#04211f!important;box-shadow:0 0 20px -6px #2fe0d2!important}',
    'html.fan-t-brace :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){background:linear-gradient(180deg,#ffd08a,#ff5a1f);-webkit-background-clip:text;background-clip:text;color:transparent}',
    'html.fan-t-brace :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(180deg,#ffb347,#ff5a1f 55%,#c22f08)!important;color:#2a0c00!important;box-shadow:0 0 22px -6px #ff5a1f!important}',
    'html.fan-t-bosco :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(180deg,#9df07f,#4fbf36)!important;color:#0d2207!important}',
    'html.fan-t-pixel :is(.btn,.btn.primary,.btn.pri,.cta,.card,.tbtn,.chip){border-radius:4px!important}',
    'html.fan-t-pixel :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){box-shadow:4px 4px 0 color-mix(in srgb,var(--fan-acc2) 55%,transparent)!important}',
    'html.fan-t-nebulosa :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){background:linear-gradient(90deg,#f3b6ff,#9ff4ff);-webkit-background-clip:text;background-clip:text;color:transparent}',
    'html.fan-t-nebulosa :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(90deg,#d65cff,#7b5cff,#3fd8e8)!important;color:#fff!important;box-shadow:0 0 24px -6px #d65cff!important}',
    'html.fan-t-salagiochi :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){color:#fff;text-shadow:0 0 6px #ff3fb4,0 0 18px #ff3fb4,0 0 36px rgba(255,63,180,.6);letter-spacing:.05em}',
    'html.fan-t-salagiochi :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:rgba(255,63,180,.16)!important;color:#fff!important;border:1.5px solid #ff3fb4!important;box-shadow:0 0 14px -2px #ff3fb4,inset 0 0 12px -4px #ff3fb4!important;text-shadow:0 0 8px #ff3fb4}',
    'html.fan-t-dungeon :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){background:linear-gradient(180deg,#ffe2a8,#ff9a2e 60%,#b3560f);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}',
    'html.fan-t-dungeon :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(180deg,#ffcf7a,#ff9a2e 55%,#c0620f)!important;color:#2a1400!important;border-color:#7a3d06!important;box-shadow:0 0 22px -6px #ff9a2e!important}',
    'html.fan-t-piattaforme :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){color:#5a32e0}',
    'html.fan-t-piattaforme :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){background:linear-gradient(180deg,#9b7bff,#7a4dff)!important;color:#fff!important;border-color:#6a3ff0!important;box-shadow:0 4px 0 #4f25c9,0 10px 20px -10px #7a4dff!important}',

    /* ----- full skin: Biblioteca arcana ----- */
    'html.fan-t-biblioteca .top{background:linear-gradient(180deg,rgba(14,9,6,.86),rgba(14,9,6,.70))!important;border-bottom:1px solid rgba(214,170,98,.35)!important}',
    'html.fan-t-biblioteca :is(.intro h1,.hero h1,.coll-hd h1,h1.ptitle){font-family:"Cinzel",Georgia,serif;letter-spacing:.04em;background:linear-gradient(180deg,#fff1c7,#e7b955 55%,#a9741f);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 8px rgba(0,0,0,.6))}',
    'html.fan-t-biblioteca :is(h2,h3){color:#f1d996}',
    'html.fan-t-biblioteca .card{border-color:rgba(214,170,98,.32)!important;background-image:var(--orn-tl),var(--orn-tr),var(--orn-bl),var(--orn-br),var(--leather),linear-gradient(180deg,rgba(34,24,16,.82),rgba(16,11,7,.88))!important;background-position:top left,top right,bottom left,bottom right,0 0,0 0!important;background-size:46px,46px,46px,46px,auto,auto!important;background-repeat:no-repeat,no-repeat,no-repeat,no-repeat,repeat,no-repeat!important;box-shadow:inset 0 0 0 1px rgba(0,0,0,.55),inset 0 0 40px rgba(0,0,0,.45),0 24px 50px -22px rgba(0,0,0,.9)!important}',
    'html.fan-t-biblioteca :is(.btn,.tbtn,.themebtn,.back):not(.primary):not(.pri):not(.save){background:linear-gradient(180deg,#2e2117,#191009);border-color:#8a6326;color:#f3e2bf}',
    'html.fan-t-biblioteca :is(.btn.primary,.btn.pri,.cta,.btn.save,.btn.gold,button.send){position:relative;overflow:hidden;color:#2a1805!important;border:1px solid #5e3c0c!important;text-shadow:0 1px 0 rgba(255,240,200,.55);background:linear-gradient(180deg,#fbe7a6 0%,#e0b257 40%,#b07a26 72%,#8a5a17 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -2px 0 rgba(0,0,0,.25),0 8px 18px -8px rgba(231,185,85,.8)!important}',
    'html.fan-t-biblioteca .chip{border-color:rgba(214,170,98,.4)}',
    /* 0.9.0: every theme has its own scroll bar (thumb in the theme colours, clear track) */
    'html.fan-on ::-webkit-scrollbar{width:12px;height:12px} html.fan-on ::-webkit-scrollbar-track,html.fan-on ::-webkit-scrollbar-corner{background:transparent}',
    'html.fan-on ::-webkit-scrollbar-thumb{border-radius:8px;border:3px solid transparent;background-clip:padding-box;background-color:color-mix(in srgb,var(--fan-acc) 62%,transparent);background-image:linear-gradient(180deg,color-mix(in srgb,var(--fan-acc) 70%,transparent),color-mix(in srgb,var(--fan-acc2) 70%,transparent))}',
    'html.fan-on ::-webkit-scrollbar-thumb:hover{background-image:linear-gradient(180deg,var(--fan-acc),var(--fan-acc2))} html.fan-on ::-webkit-scrollbar-thumb:active{background-image:none;background-color:var(--fan-acc)}',
    'html.fan-light ::-webkit-scrollbar-thumb{background-image:linear-gradient(180deg,color-mix(in srgb,var(--fan-acc) 75%,transparent),color-mix(in srgb,var(--fan-acc2) 75%,transparent))}',
    'html.fan-t-classico ::-webkit-scrollbar-thumb,html.fan-t-chiaro ::-webkit-scrollbar-thumb{background-image:linear-gradient(90deg,#9c6a1c,#f5c242 50%,#9c6a1c)}',
    'html.fan-t-aurora ::-webkit-scrollbar-thumb,html.fan-t-nebulosa ::-webkit-scrollbar-thumb{background-image:linear-gradient(180deg,var(--fan-acc),var(--fan-acc2))}',
    'html.fan-t-brace ::-webkit-scrollbar-thumb{background-image:linear-gradient(180deg,#ffc24a,#ff5a1f 55%,#8f2208)}',
    'html.fan-t-bosco ::-webkit-scrollbar-thumb{border-radius:10px 3px 10px 3px;background-image:linear-gradient(180deg,#9be86f,#3e8a2c)}',
    'html.fan-t-pixel ::-webkit-scrollbar{width:14px;height:14px} html.fan-t-pixel ::-webkit-scrollbar-thumb{border-radius:0;border:3px solid transparent;background-image:none;background-color:#2de2e6;box-shadow:inset -3px -3px 0 #148a8d,inset 3px 3px 0 #b4fbfc}',
    'html.fan-t-salagiochi ::-webkit-scrollbar-thumb{background-image:none;background-color:#ff3fb4;box-shadow:inset 0 0 0 1px #ffd1ee,inset 0 0 8px #ff9ad8}',
    'html.fan-t-dungeon ::-webkit-scrollbar-thumb{border-radius:3px;background-image:linear-gradient(90deg,#5a3510,#ff9a2e 50%,#5a3510)}',
    'html.fan-t-piattaforme ::-webkit-scrollbar-thumb{border-radius:10px;background-image:linear-gradient(180deg,#9b7bff,#7a4dff)}',
    'html.fan-t-biblioteca ::-webkit-scrollbar{width:11px} html.fan-t-biblioteca ::-webkit-scrollbar-track{background:#0c0805}',
    'html.fan-t-biblioteca ::-webkit-scrollbar-thumb{background:linear-gradient(90deg,#8a5a17,#e0b257,#8a5a17);border-radius:6px;border:2px solid #0c0805}',
    'html.fan-t-biblioteca .switch input:checked + .slider{background:linear-gradient(180deg,#120b07,#21160e);box-shadow:inset 0 0 0 1px #8a6326}',
    'html.fan-t-biblioteca .switch input:checked + .slider:before{background:radial-gradient(circle at 35% 30%,#e6fffb,#46e3cf 45%,#0f6f63);box-shadow:0 0 12px #46e3cf}'
  ].join('\n');


  /* 0.12: everything you can click must look clickable, in every page and theme. Text-only links become boxes:
     «back» links are a tinted pill with the arrow, small actions (Segnala, Modifica, Apri →…) an outlined pill,
     names that open a profile get a dotted underline. Selectors start with «html body» to beat the pages' own rules;
     no «display» here, so the pages still decide when something is hidden. */
  CSS += '\n' + [
    'html body .crumb a,html body .pback,html body .back2{cursor:pointer;padding:7px 15px 7px 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 60%,var(--line,rgba(255,255,255,.2)));background:color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 14%,var(--panel-2,var(--panel,#1a1f3a)));color:var(--fg,var(--text,#fff));text-decoration:none;box-shadow:0 3px 10px -5px rgba(0,0,0,.55);transition:background .15s,border-color .15s}',
    'html body .crumb a:hover,html body .pback:hover,html body .back2:hover{background:color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 26%,var(--panel-2,var(--panel,#1a1f3a)));border-color:var(--acc,var(--accent,#f5c242))}',
    'html body .pback{margin:0 0 10px;align-self:flex-start}',
    'html body .crumb a{font-size:calc(13.5px*var(--fs,1));font-weight:700}',
    'html body .link:not(.card),html body .linkb:not(.card),html body .lnk:not(.card),html body .lnk2:not(.card),html body .skip,html body .ct .go,html body .np .nh button,html body .mwarn .mh button{cursor:pointer;padding:4px 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 38%,var(--line,rgba(255,255,255,.2)));background:color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 8%,transparent);text-decoration:none;line-height:1.35;transition:background .15s,border-color .15s,color .15s}',
    'html body .link:not(.card):hover,html body .linkb:not(.card):hover,html body .lnk:not(.card):hover,html body .lnk2:not(.card):hover,html body .skip:hover,html body .ct .go:hover,html body .np .nh button:hover,html body .mwarn .mh button:hover{border-color:var(--acc,var(--accent,#f5c242));background:color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 18%,transparent);color:var(--fg,var(--text,#fff))}',
    'html body .link:not(.card):disabled,html body .np .nh button:disabled{opacity:.5;cursor:default}',
    'html body b[data-prof],html body b[data-open]{text-decoration:underline dotted color-mix(in srgb,var(--acc,var(--accent,#f5c242)) 70%,transparent);text-decoration-thickness:1.5px;text-underline-offset:3px}',
    'html body b[data-prof]:hover,html body b[data-open]:hover{color:var(--acc,var(--accent,#f5c242))}'
  ].join('\n');
  var styleStatic=document.createElement('style'); styleStatic.id='fan-theme-css'; styleStatic.textContent=CSS;
  var styleVars=document.createElement('style'); styleVars.id='fan-theme-vars';
  (document.head||root).appendChild(styleStatic); (document.head||root).appendChild(styleVars);

  /* the brass corners and the leather grain of the Biblioteca panels, drawn as SVG (sharp at any size) */
  (function(){
    var g="<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fbe7a6'/><stop offset='.5' stop-color='#c9973c'/><stop offset='1' stop-color='#7d5418'/></linearGradient></defs>";
    var art="<path d='M3 43V13Q3 3 13 3H43' fill='none' stroke='url(#g)' stroke-width='2.2'/><path d='M8.5 32V15Q8.5 8.5 15 8.5H32' fill='none' stroke='url(#g)' stroke-width='1' opacity='.75'/><path d='M15 15q7 0 7 7q-6 0-7-7z' fill='url(#g)' opacity='.9'/><circle cx='8.5' cy='8.5' r='3.4' fill='#46e3cf' stroke='url(#g)' stroke-width='1.5'/><circle cx='7.6' cy='7.6' r='1' fill='#e6fffb'/>";
    var M={tl:'',tr:"transform='matrix(-1 0 0 1 46 0)'",bl:"transform='matrix(1 0 0 -1 0 46)'",br:"transform='matrix(-1 0 0 -1 46 46)'"};
    Object.keys(M).forEach(function(k){ var svg="<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46' viewBox='0 0 46 46'>"+g+"<g "+M[k]+">"+art+"</g></svg>"; root.style.setProperty('--orn-'+k,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'); });
    var lea="<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .62  0 0 0 0 .44  0 0 0 0 .24  0 0 0 .10 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>";
    root.style.setProperty('--leather','url("data:image/svg+xml,'+encodeURIComponent(lea)+'")');
  })();

  /* ---------- colours: every page keeps its own variable names, so each name gets the theme value ---------- */
  function vars(th, img){
    var c=th.c, gp=th.light? .86 : .88, g2=th.light? .9 : .92;
    var V={
      '--bg':c.bg, '--bg-2':img?alpha(c.bg2,.80):c.bg2,
      '--panel':img?alpha(c.panel,gp):c.panel, '--panel-2':img?alpha(c.panel2,g2):c.panel2, '--panel-3':img?alpha(mix(c.panel2,c.fg,.07),g2):mix(c.panel2,c.fg,.07),
      '--fg':c.fg, '--muted':c.muted, '--faint':c.faint, '--line':c.line,
      '--acc':c.acc, '--accent':c.acc, '--accent-2':c.acc2, '--ink':c.onacc, '--on-acc':c.onacc,
      '--glow1':c.g1, '--glow2':c.g2,
      '--tileA':alpha(c.panel,img?.80:.9), '--tileB':alpha(c.bg2,img?.86:.94), '--chip':alpha(c.panel,.74), '--bar':img?alpha(c.bg2,.80):c.bg2,
      '--fan-bg':c.bg, '--fan-acc':c.acc, '--fan-acc2':c.acc2, '--fan-onacc':c.onacc, '--fan-dim':String(th.dim!=null?th.dim:.75),
      '--fan-blur':th.is3d?'1.6px':(th.crisp?'0px':'1px'), 'color-scheme':th.light?'light':'dark'
    };
    if(th.font) V['--display']=th.font; V['--num']=th.num||th.font||'inherit';
    // Classico and Classico chiaro: the pages keep their own accent (gold) — only the picture and the glass change
    if(S.id==='classico'||S.id==='chiaro'){ delete V['--acc']; delete V['--accent']; delete V['--accent-2']; delete V['--ink']; }
    var body=Object.keys(V).map(function(k){ return k+':'+V[k]+'!important'; }).join(';');
    return ':root,#app{'+body+'}';
  }

  function hasImg(){ return S.fx!=='off'; }
  function apply(){
    var th=T[S.id], img=hasImg();
    root.setAttribute('data-fx', S.fx);   // 0.10.1: the skins read it (Spento = no particles, Leggero = fewer)
    styleVars.textContent=vars(th, img);
    root.setAttribute('data-theme', th.light?'light':'dark');
    var app=document.getElementById('app'); if(app && app.dataset && app.dataset.mode) app.dataset.mode=th.light?'light':'dark';
    var cls=(root.className||'').split(/\s+/).filter(function(x){ return x && x.indexOf('fan-')!==0; });
    cls.push('fan-on','fan-t-'+S.id); if(th.light) cls.push('fan-light'); if(img) cls.push('fan-img'); if(th.is3d) cls.push('fan-3d'); if(th.scan && img) cls.push('fan-scan');
    root.className=cls.join(' ');
    loadSkin(th); setBg(th); startFx();
    try{ window.dispatchEvent(new CustomEvent('fantheme',{detail:{id:S.id, fx:S.fx, light:!!th.light}})); }catch(e){}
  }

  /* ---------- 0.11: «full» themes bring a skin (skins/<id>/skin.css + skin.js) ---------- */
  var SKIN=null;   // the skin loaded in this page (a page keeps one skin: changing it reloads the page)
  function loadSkin(th){
    var want=th.skin||'';
    if(SKIN===null){ SKIN=want; if(!want) return;
      /* 0.10.1: the skin is there from the first frame — its class right away, its styles block the first paint,
         and the scene is painted behind everything while the page builds (no more flash of the plain page) */
      document.documentElement.classList.add('skin-'+want);
      var c=th.c||{}, bs=document.createElement('style'); bs.id='fan-skin-bg';
      bs.textContent='html.skin-'+want+'.skin-'+want+'{background:'+(want==='fanfara'?'linear-gradient(rgba(5,7,15,.25),rgba(5,7,15,.25)),':'')+'url("skins/'+want+'/sfondo.webp") '+(want==='fanfara'?'center top':'center')+'/cover no-repeat fixed,'+(c.bg||'#000')+'!important}';   /* beats html.fan-img{background:…!important} */
      if(!window.FanInShell && !window.FanInPanel) document.head.appendChild(bs);   // inside the app's window the scene is the shell's: painting it here too showed a second, misaligned picture
      var f=document.createElement('link'); f.rel='stylesheet'; f.id='fan-fonts'; f.href='fonts/fonts.css'; f.setAttribute('blocking','render'); document.head.appendChild(f);   // 0.10.1: the themes' fonts are inside the app
      var l=document.createElement('link'); l.rel='stylesheet'; l.id='fan-skin-css'; l.href='skins/'+want+'/skin.css'; l.setAttribute('blocking','render'); document.head.appendChild(l);
      var sc=document.createElement('script'); sc.id='fan-skin-js'; sc.src='skins/'+want+'/skin.js'; document.head.appendChild(sc);
      return; }
    if(want!==SKIN && window.FanInShell){ window.FanShellUp({fanShell:'theme', id:S.id}); return; }   // 0.10.1: the shell reloads with the new theme
    if(want!==SKIN){   // the page reloads with the new theme: dissolve into the new scene, then out of it on the other side
      var u=location.pathname+location.search.replace(/([?&])theme=[^&]*/,'$1theme='+S.id);
      if(!/[?&]theme=/.test(u)) u+=(u.indexOf('?')<0?'?':'&')+'theme='+S.id;
      if(/home\.html/.test(u) && !/[?&]home=1/.test(u)) u+='&home=1';
      var go=function(){ location.replace(u+location.hash); };
      xfadeOut(S.id, function(){ setTimeout(go, 20); });   // ≥ 160 ms, so the page has told the app first
    }
  }

  /* ---------- 0.10.1: cross-fade when the theme changes ----------
     Changing a full theme reloads the page. Instead of a hard cut, a veil with the NEW theme's scene fades in over
     the old page; the new page starts under the same veil and dissolves it once its skin and picture are ready. */
  var XF='fan-xfade', XDUR=reduceMotion()?0:340;
  function reduceMotion(){ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }
  function veil(id, on){
    var th=T[id]||{}, c=th.c||{}, v=document.getElementById('fan-xfade');
    if(!v){ v=document.createElement('div'); v.id='fan-xfade'; v.setAttribute('aria-hidden','true');
      v.style.cssText='position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:'+(c.bg||'#000')+' center/cover no-repeat;transition:opacity '+XDUR+'ms ease;opacity:'+(on?1:0);
      (document.body||document.documentElement).appendChild(v); }
    if(th.skin) v.style.backgroundImage='radial-gradient(ellipse at 50% 40%,transparent 30%,'+alpha(c.bg||'#000000',.55)+'),url("skins/'+th.skin+'/sfondo.webp")';
    return v;
  }
  function xfadeOut(id, done){
    try{ sessionStorage.setItem(XF, JSON.stringify({id:id, t:Date.now()})); }catch(e){}
    var v=veil(id,false), fired=false, fire=function(){ if(fired) return; fired=true; done(); };
    var im=new Image(), start=function(){ requestAnimationFrame(function(){ v.style.opacity='1'; setTimeout(fire, Math.max(XDUR,160)); }); };
    im.onload=start; im.onerror=start; im.src='skins/'+((T[id]||{}).skin||'')+'/sfondo.webp';
    setTimeout(function(){ if(v.style.opacity!=='1') start(); }, 220);   // don't wait forever for the picture
    setTimeout(fire, 1500);
  }
  function xfadeIn(){
    var x=null; try{ x=JSON.parse(sessionStorage.getItem(XF)||'null'); sessionStorage.removeItem(XF); }catch(e){}
    if(!x || x.id!==S.id || Date.now()-x.t>4000) return;
    var v=veil(S.id,true), gone=false;
    var hide=function(){ if(gone) return; gone=true; v.style.opacity='0'; setTimeout(function(){ if(v.parentNode) v.parentNode.removeChild(v); }, XDUR+60); };
    window.addEventListener('load', function(){ setTimeout(hide, 60); });
    setTimeout(hide, 1600);   // never keep the veil up longer than this
  }

  /* ---------- background picture / video ---------- */
  var bg=null, bgImg=null, bgVid=null, cv=null, cx=null;
  function layers(){
    if(window.FanInShell || window.FanInPanel) return false;   // 0.10.1: the scene is the shell's (0.11: the panel has none)
    if(bg || !document.body) return !!bg;
    bg=document.createElement('div'); bg.id='fan-bg'; bg.setAttribute('aria-hidden','true');
    bg.innerHTML='<img alt="" decoding="async"><video muted loop playsinline preload="auto"></video><i class="vign"></i><i class="scan"></i>';
    bgImg=bg.querySelector('img'); bgVid=bg.querySelector('video');
    cv=document.createElement('canvas'); cv.id='fan-fx'; cv.setAttribute('aria-hidden','true'); cx=cv.getContext('2d');
    document.body.insertBefore(cv, document.body.firstChild); document.body.insertBefore(bg, cv);
    size(); return true;
  }
  function setBg(th){
    if(!layers()) return;
    if(!hasImg() || th.skin){ bg.className=''; bgVid.pause(); return; }   // a skin draws its own stage
    var src='themes/'+S.id+'/bg.webp';
    if(bgImg.getAttribute('src')!==src) bgImg.src=src;
    bgImg.style.imageRendering=th.crisp?'pixelated':'';
    if(th.vid && S.fx==='full'){
      var v='themes/'+S.id+'/bg.webm';
      if(bgVid.getAttribute('src')!==v) bgVid.src=v;
      bg.className='vid'; if(awake()) bgVid.play().catch(function(){});
    } else { bgVid.pause(); if(bgVid.getAttribute('src')){ bgVid.removeAttribute('src'); bgVid.load(); } bg.className=''; }
  }

  /* ---------- particles ---------- */
  var W=0,H=0,DPR=1,parts=[],raf=0,last=0,focused=true;
  function awake(){ return !document.hidden && focused; }
  function size(){ if(!cv) return; DPR=Math.min(2,window.devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=W*DPR; cv.height=H*DPR; cx.setTransform(DPR,0,0,DPR,0,0); }
  addEventListener('resize', size);
  function rnd(a,b){ return a+Math.random()*(b-a); }
  var FX={
    embers:{ n:70, make:function(i,init){ return {x:rnd(0,W), y:init?rnd(0,H):H+10, v:rnd(18,55), r:rnd(1,2.8), w:rnd(.5,2), ph:rnd(0,6), life:rnd(.5,1)}; },
      draw:function(p,t,c,dt){ p.y-=p.v*dt*(S.fx==='low'?.6:1); p.x+=Math.sin(t*p.w+p.ph)*.4; if(p.y<-10) Object.assign(p,this.make(0,false));
        var a=Math.max(0,Math.min(1,p.y/H))*p.life*(0.6+0.4*Math.sin(t*6+p.ph)); cx.beginPath(); cx.fillStyle=hexA(p.r>2?c.acc2:c.acc, a*(c.light?.55:.85)); cx.shadowColor=c.acc; cx.shadowBlur=c.light?4:10; cx.arc(p.x,p.y,p.r,0,7); cx.fill(); cx.shadowBlur=0; } },
    leaves:{ n:26, make:function(i,init){ return {x:rnd(0,W), y:init?rnd(-H,H):-20, v:rnd(14,32), r:rnd(5,10), rot:rnd(0,6), vr:rnd(-1,1), sw:rnd(.4,1), ph:rnd(0,6), c:Math.random()<.25}; },
      draw:function(p,t,c,dt){ p.y+=p.v*dt; p.x+=Math.sin(t*p.sw+p.ph)*.6; p.rot+=p.vr*dt; if(p.y>H+20) Object.assign(p,this.make(0,false));
        cx.save(); cx.translate(p.x,p.y); cx.rotate(p.rot+Math.sin(t+p.ph)*.4); cx.fillStyle=hexA(p.c?c.acc2:c.acc, c.light?.35:.42);
        cx.beginPath(); cx.moveTo(0,-p.r); cx.quadraticCurveTo(p.r*.8,0,0,p.r); cx.quadraticCurveTo(-p.r*.8,0,0,-p.r); cx.fill();
        cx.strokeStyle=hexA(c.fg,.15); cx.lineWidth=.8; cx.beginPath(); cx.moveTo(0,-p.r); cx.lineTo(0,p.r); cx.stroke(); cx.restore(); } },
    pixels:{ n:90, make:function(i,init){ var z=Math.random(); return {x:Math.floor(rnd(0,W)/4)*4, y:init?rnd(0,H):-6, z:z, c:Math.random()}; },
      draw:function(p,t,c,dt){ p.y+=(15+p.z*70)*dt; if(p.y>H+6) Object.assign(p,this.make(0,false)); var s=p.z>.8?4:p.z>.45?3:2;
        cx.fillStyle = p.c<.15? hexA(c.acc2,.85) : p.c<.35? hexA(c.acc,.8) : 'rgba(255,255,255,'+(.25+p.z*.6)+')'; cx.fillRect(Math.round(p.x),Math.round(p.y),s,s); } },
    gold:{ n:45, make:function(i,init){ return {x:rnd(0,W), y:rnd(0,H), r:rnd(1.5,4.5), ph:rnd(0,6), sp:rnd(.4,1.1), dy:rnd(-6,-2)}; },
      draw:function(p,t,c,dt){ p.y+=p.dy*dt; if(p.y<-10){ p.y=H+10; p.x=rnd(0,W); } var a=Math.max(0,Math.sin(t*p.sp+p.ph)); a=a*a*a;
        cx.save(); cx.translate(p.x,p.y); cx.fillStyle=hexA(c.acc2, a*(c.light?.7:.9)); cx.shadowColor=c.acc; cx.shadowBlur=8*a; var r=p.r*(.6+a*.6);
        cx.beginPath(); cx.moveTo(0,-r*2); cx.quadraticCurveTo(0,0,r*2,0); cx.quadraticCurveTo(0,0,0,r*2); cx.quadraticCurveTo(0,0,-r*2,0); cx.quadraticCurveTo(0,0,0,-r*2); cx.fill(); cx.restore(); } },
    snowdark:{ n:60, make:function(i,init){ var z=Math.random(); return {x:rnd(0,W), y:init?rnd(0,H):-10, z:z, r:.8+z*2.2, v:10+z*26, ph:rnd(0,6), w:rnd(.3,.9)}; },
      draw:function(p,t,c,dt){ p.y+=p.v*dt; p.x+=Math.sin(t*p.w+p.ph)*(.25+p.z*.4); if(p.y>H+10) Object.assign(p,this.make(0,false));
        cx.beginPath(); cx.fillStyle='rgba(235,248,255,'+(.35+p.z*.5)+')'; cx.arc(p.x,p.y,p.r,0,7); cx.fill(); } },
    stars:{ n:70, make:function(){ return {x:rnd(0,W), y:rnd(0,H), r:rnd(.6,1.8), ph:rnd(0,6), sp:rnd(.6,2), c:Math.random()}; },
      draw:function(p,t,c){ var a=.25+.75*Math.pow(Math.max(0,Math.sin(t*p.sp+p.ph)),3);
        cx.beginPath(); cx.fillStyle= p.c<.2? hexA(c.acc,a) : p.c<.35? hexA(c.acc2,a) : 'rgba(255,255,255,'+a+')'; cx.arc(p.x,p.y,p.r*(.7+a*.5),0,7); cx.fill();
        if(p.r>1.5 && a>.9){ cx.strokeStyle='rgba(255,255,255,'+(a*.5)+')'; cx.lineWidth=.6; cx.beginPath(); cx.moveTo(p.x-p.r*4,p.y); cx.lineTo(p.x+p.r*4,p.y); cx.moveTo(p.x,p.y-p.r*4); cx.lineTo(p.x,p.y+p.r*4); cx.stroke(); }
        if(p===parts[0]){ var k=(t*.12)%1; if(k<.08){ var q=k/.08, sx=W*.15+q*W*.5, sy=H*.12+q*H*.25; var g=cx.createLinearGradient(sx-120,sy-60,sx,sy); g.addColorStop(0,'rgba(255,255,255,0)'); g.addColorStop(1,'rgba(255,255,255,'+(1-q)*.9+')'); cx.strokeStyle=g; cx.lineWidth=1.6; cx.beginPath(); cx.moveTo(sx-120,sy-60); cx.lineTo(sx,sy); cx.stroke(); } } } },
    neon:{ n:26, make:function(i,init){ return {x:rnd(0,W), y:init?rnd(0,H):H+40, v:rnd(6,16), r:rnd(10,34), ph:rnd(0,6), pink:Math.random()<.5}; },
      draw:function(p,t,c,dt){ p.y-=p.v*dt; p.x+=Math.sin(t*.4+p.ph)*.3; if(p.y<-50) Object.assign(p,this.make(0,false));
        var a=(.10+.10*Math.sin(t*1.5+p.ph)); var g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r); g.addColorStop(0,hexA(p.pink?c.acc:c.acc2,a*1.6)); g.addColorStop(1,'rgba(0,0,0,0)'); cx.fillStyle=g; cx.beginPath(); cx.arc(p.x,p.y,p.r,0,7); cx.fill();
        cx.fillStyle=hexA(p.pink?c.acc:c.acc2,.55); cx.fillRect(p.x-1,p.y-1,2,2); } },
    torch:{ n:46, make:function(i,init){ var left=Math.random()<.5; return {x:left?rnd(0,W*.25):rnd(W*.75,W), y:init?rnd(0,H):H+10, v:rnd(20,50), r:rnd(.8,2.2), w:rnd(.8,2.2), ph:rnd(0,6), life:rnd(.5,1)}; },
      draw:function(p,t,c,dt){ p.y-=p.v*dt; p.x+=Math.sin(t*p.w+p.ph)*.6; if(p.y<H*.15) Object.assign(p,this.make(0,false));
        var a=Math.max(0,Math.min(1,(p.y-H*.15)/(H*.4)))*p.life*(.6+.4*Math.sin(t*9+p.ph)); cx.beginPath(); cx.fillStyle='rgba(255,'+Math.round(150+80*p.life)+',70,'+a+')'; cx.shadowColor='#ff9a2e'; cx.shadowBlur=8; cx.arc(p.x,p.y,p.r,0,7); cx.fill(); cx.shadowBlur=0; } },
    gems:{ n:28, make:function(i){ var cols=['#7a4dff','#22c07a','#ff5fa8','#2ab6ff','#ffb21f']; return {x:rnd(0,W), y:rnd(0,H), r:rnd(3,6), ph:rnd(0,6), sp:rnd(.5,1.2), col:cols[i%5], dy:rnd(-8,-3), rot:rnd(0,6)}; },
      draw:function(p,t,c,dt){ p.y+=p.dy*dt; p.rot+=dt*.5; if(p.y<-10){ p.y=H+10; p.x=rnd(0,W); } var a=.35+.65*Math.max(0,Math.sin(t*p.sp+p.ph));
        cx.save(); cx.translate(p.x,p.y); cx.rotate(Math.sin(p.rot)*.4); cx.globalAlpha=a*.85; cx.fillStyle=p.col; cx.shadowColor=p.col; cx.shadowBlur=10; var r=p.r;
        cx.beginPath(); cx.moveTo(0,-r*1.4); cx.lineTo(r,0); cx.lineTo(0,r*1.4); cx.lineTo(-r,0); cx.closePath(); cx.fill();
        cx.fillStyle='rgba(255,255,255,.8)'; cx.beginPath(); cx.moveTo(0,-r*1.4); cx.lineTo(r*.35,-r*.2); cx.lineTo(-r*.2,-r*.2); cx.fill(); cx.restore(); } },
    arcane:{ n:45, make:function(i,init){ var rune=Math.random()<.3; return {x:rnd(0,W), y:init?rnd(0,H):H+10, v:rnd(6,18), r:rune?rnd(4,7):rnd(.8,2.2), rune:rune, ph:rnd(0,6), w:rnd(.3,.8), g:Math.floor(rnd(0,4)), rot:rnd(0,6)}; },
      draw:function(p,t,c,dt){ p.y-=p.v*dt; p.x+=Math.sin(t*p.w+p.ph)*.35; p.rot+=dt*.3; if(p.y<-12) Object.assign(p,this.make(0,false));
        var a=(.35+.65*Math.max(0,Math.sin(t*1.3+p.ph)))*Math.min(1,Math.max(0,p.y/(H*.25)));
        if(!p.rune){ cx.beginPath(); cx.fillStyle='rgba(255,214,130,'+(a*.85)+')'; cx.shadowColor='#e7b955'; cx.shadowBlur=8; cx.arc(p.x,p.y,p.r,0,7); cx.fill(); cx.shadowBlur=0; return; }
        cx.save(); cx.translate(p.x,p.y); cx.rotate(p.rot); cx.strokeStyle='rgba(70,227,207,'+(a*.75)+')'; cx.shadowColor='#46e3cf'; cx.shadowBlur=10; cx.lineWidth=1.3; cx.beginPath(); var r=p.r;
        if(p.g===0){ cx.moveTo(-r,r); cx.lineTo(0,-r); cx.lineTo(r,r); cx.moveTo(-r*.5,0); cx.lineTo(r*.5,0); }
        else if(p.g===1){ cx.moveTo(0,-r); cx.lineTo(0,r); cx.moveTo(0,-r*.3); cx.lineTo(r*.8,-r); cx.moveTo(0,r*.2); cx.lineTo(-r*.8,-r*.4); }
        else if(p.g===2){ cx.arc(0,0,r*.8,0,6.283); cx.moveTo(-r,0); cx.lineTo(r,0); }
        else { cx.moveTo(-r,-r); cx.lineTo(r,r); cx.moveTo(r,-r); cx.lineTo(-r,r); cx.moveTo(0,-r); cx.lineTo(0,-r*.2); }
        cx.stroke(); cx.restore(); } }
  };
  function startFx(){
    cancelAnimationFrame(raf); raf=0; parts=[];
    if(!cv) return; cx.clearRect(0,0,W,H);
    var th=T[S.id], fx=FX[th.fx]; if(!fx || !hasImg() || reduce) return;
    // the video already moves on 3D themes: fewer particles on «full», more on «low»
    var n = th.fx==='arcane' ? (S.fx==='full'?16:45) : (S.fx==='low'? Math.round(fx.n*.35) : fx.n);
    for(var i=0;i<n;i++) parts.push(fx.make(i,true));
    var c=Object.assign({light:!!th.light}, th.c);
    last=performance.now();
    (function loop(now){ raf=requestAnimationFrame(loop);
      if(!awake()){ last=now; return; }                              // paused while hidden or not in front
      var dt=Math.min(.05,(now-last)/1000); last=now; var t=now/1000*(S.fx==='low'?.6:1);
      cx.clearRect(0,0,W,H); for(var i=0;i<parts.length;i++) fx.draw(parts[i],t,c,dt);
    })(last);
  }
  function wake(){ if(!bgVid) return; if(awake() && bg.classList.contains('vid')) bgVid.play().catch(function(){}); else bgVid.pause(); }
  document.addEventListener('visibilitychange', wake);
  addEventListener('blur', function(){ focused=false; wake(); });
  addEventListener('focus', function(){ focused=true; wake(); });

  /* sparkles where you click (3D themes that want them) */
  document.addEventListener('pointerdown', function(e){
    var th=T[S.id]; if(!th.sparkle || !hasImg() || reduce) return;
    for(var i=0;i<12;i++){ var d=document.createElement('i'), a=Math.random()*6.283, r=18+Math.random()*34, rune=i%4===0;
      d.className='fan-spk'+(rune?' r':''); d.style.left=e.clientX+'px'; d.style.top=e.clientY+'px';
      var col=Math.random()<.55?'#f4d27a':'#46e3cf'; d.style.background=col; d.style.color=col; d.style.boxShadow='0 0 8px '+col;
      d.style.setProperty('--x',Math.cos(a)*r+'px'); d.style.setProperty('--y',(Math.sin(a)*r-10)+'px'); d.style.animationDuration=(.5+Math.random()*.4)+'s';
      document.body.appendChild(d); setTimeout(function(x){ return function(){ x.remove(); }; }(d), 1000); }
  }, true);

  function remember(){ ls('fan-theme-id', S.id); ls('fan-theme-fx', S.fx); ls('fanfara-theme', T[S.id].light?'light':'dark'); }

  window.FanTheme={
    get id(){ return S.id; }, get fx(){ return S.fx; }, get light(){ return !!T[S.id].light; },
    ids:ORDER.slice(),
    /** [{id,name,desc,is3d,gaming,light,thumb,c}] in the given language */
    list:function(lang){ lang=lang||'it'; return ORDER.map(function(id){ var t=T[id]; return {id:id, name:t.n[lang]||t.n.en, desc:t.d[lang]||t.d.en, is3d:!!t.is3d, full:!!t.full, gaming:!!t.gaming, light:!!t.light, font:t.font||'', thumb:'themes/'+id+'/thumb.webp', c:t.c}; }); },
    /** switch theme; «dark»/«light» from old messages are ignored when a theme is already known */
    set:function(id){ if(!id) return; var r=resolve(id); if(r===S.id && root.classList.contains('fan-on')) return; S.id=r; remember(); apply(); },
    setFx:function(fx){ if(FXS.indexOf(fx)<0 || fx===S.fx) return; S.fx=fx; remember(); apply(); if(window.FanInShell) window.FanShellUp({fanShell:'fx', v:fx}); },
    get fs(){ return FS; }, fsSteps:FSV.slice(),
    /** 0.10.1: text size (1, 1.15, 1.3, 1.45) */
    setFs:function(v, quiet){ FS=cleanFs(v); ls('fan-fs',String(FS)); applyFs(); try{ window.dispatchEvent(new CustomEvent('fanfs',{detail:FS})); }catch(e){}
      if(!quiet){ if(window.FanInShell) window.FanShellUp({fanShell:'fs', v:FS}); else if(window.FanShell) window.FanShell.toFrames({fanSet:'fs', v:FS}); } }
  };

  remember(); apply(); xfadeIn();
  window.FanPageFx={vt:function(){ return VT; }, content:function(){ return CONTENT; }};

  /* 0.10.1: moving between pages. The menu and the theme's scene never move: only the page's content dissolves.
     With page-to-page view transitions (WebView2 / Chromium 126+) the old content fades into the new page;
     the new content then fades in once it is built, instead of appearing piece by piece. */
  // the browser holds the old page until the new one is ready, then a very short dissolve (no blank, no pieces popping in)
  var VT = false;   // 0.10.1: the shell dissolves between sections itself
  (function(){
    var vt=document.createElement('style'); vt.id='fan-vt';
    vt.textContent= (VT ? '@view-transition{navigation:auto}' : '')
      + '.fnav{view-transition-name:fan-nav}'   /* the scene stays in the page picture: as a separate layer it would cover the content */
      + '::view-transition-old(fan-nav){animation:none;opacity:0} ::view-transition-new(fan-nav){animation:none}'   /* the menu just stays put */
      + '::view-transition-group(*){animation-duration:.12s; animation-timing-function:ease}'
      + '::view-transition-old(root){animation:fanVtOut .07s ease-in both} ::view-transition-new(root){animation:fanVtIn .12s ease-out both}'
      + '@keyframes fanVtOut{to{opacity:0}} @keyframes fanVtIn{from{opacity:0}}'
      + '@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}';
    (document.head||root).appendChild(vt);
    // the first picture of a page waits until the whole page is read, so the menu (added at the end) is already in it
    if(VT){ var ex=document.createElement('link'); ex.rel='expect'; ex.href='#fan-page-end'; ex.setAttribute('blocking','render'); (document.head||root).appendChild(ex); }
  })();
  var CONTENT='body > :not(.fnav):not(#skbg):not(#fan-bg):not(#fan-xfade):not(script):not(style)';
  (function(){
    var k=0; try{ k=+sessionStorage.getItem('fan-nav')||0; sessionStorage.removeItem('fan-nav'); }catch(e){}
    // with view transitions the browser already dissolves old into new: nothing more to wait for, the page shows at once
    if(!k || Date.now()-k>4000 || !XDUR || VT || window.FanInShell || document.getElementById('fan-xfade')) return;
    // no waiting: the content just eases in over a few frames while the page shows (menu and scene stay still)
    var st=document.createElement('style'); st.id='fan-navfade'; st.textContent=CONTENT+'{animation:fanPgIn .16s ease-out both} @keyframes fanPgIn{from{opacity:0}}'; document.head.appendChild(st);
    setTimeout(function(){ if(st.parentNode) st.parentNode.removeChild(st); }, 400);
  })();
  // once the page is loaded: our styles go after the page's own ones, and the layers go into the body
  document.addEventListener('DOMContentLoaded', function(){ document.head.appendChild(styleStatic); document.head.appendChild(styleVars); apply(); });
})();
