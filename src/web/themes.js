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
(function(){
  var L5=function(it,en,fr,de,es){ return {it:it,en:en,fr:fr,de:de,es:es}; };
  var T={
    biblioteca:{ is3d:true, sparkle:true, fx:'arcane', vid:true, dim:.62, blur:'1.6px', font:"'Cinzel',Georgia,serif",
      n:L5('Biblioteca arcana','Arcane Library','Bibliothèque arcane','Arkane Bibliothek','Biblioteca arcana'),
      d:L5('Biblioteca magica di notte: candele, libri che fluttuano e rune turchesi.','A magic library at night: candles, floating books and teal runes.','Une bibliothèque magique la nuit : bougies, livres qui flottent et runes turquoise.','Eine magische Bibliothek bei Nacht: Kerzen, schwebende Bücher und türkise Runen.','Una biblioteca mágica de noche: velas, libros que flotan y runas turquesa.'),
      c:{bg:'#0b0806',bg2:'#120d09',panel:'#1c140e',panel2:'#251b13',fg:'#f3e6cf',muted:'#b9a588',faint:'#7a6a55',line:'rgba(214,170,98,.22)',acc:'#e7b955',acc2:'#46e3cf',onacc:'#2a1a05',g1:'rgba(231,185,85,.10)',g2:'rgba(70,227,207,.06)'} },
    classico:{ fx:'gold', dim:.85,
      n:L5('Classico','Classic','Classique','Klassisch','Clásico'),
      d:L5('L’aspetto di sempre di Fanfara: blu notte, luci e scie d’oro.','The classic Fanfara look: night blue with golden lights and trails.','Le look de toujours de Fanfara : bleu nuit, lumières et traînées dorées.','Der klassische Fanfara-Look: Nachtblau mit goldenen Lichtern und Spuren.','El aspecto de siempre de Fanfara: azul noche, luces y estelas doradas.'),
      c:{bg:'#0a0e17',bg2:'#0d1220',panel:'#161c2b',panel2:'#1d2437',fg:'#E8EBF3',muted:'#8b93a7',faint:'#5b6478',line:'rgba(255,255,255,.10)',acc:'#ff9f45',acc2:'#F5C242',onacc:'#1a1205',g1:'rgba(255,159,69,.14)',g2:'rgba(76,141,255,.10)'} },
    chiaro:{ fx:'gold', light:true, dim:1,
      n:L5('Classico chiaro','Classic Light','Classique clair','Klassisch hell','Clásico claro'),
      d:L5('Il Classico in versione chiara: luce del mattino e riflessi d’oro.','The Classic in light: morning light and golden glints.','Le Classique en clair : lumière du matin et reflets dorés.','Der Klassiker in hell: Morgenlicht und goldene Glanzlichter.','El Clásico en claro: luz de la mañana y reflejos dorados.'),
      c:{bg:'#eef1f7',bg2:'#ffffff',panel:'#ffffff',panel2:'#f3f6fb',fg:'#161c2b',muted:'#5b6478',faint:'#9aa3b5',line:'rgba(16,24,40,.12)',acc:'#E08A1E',acc2:'#c8912a',onacc:'#1a1205',g1:'rgba(255,159,69,.12)',g2:'rgba(76,141,255,.08)'} },
    aurora:{ fx:'snowdark', dim:.72,
      n:L5('Aurora','Aurora','Aurore','Polarlicht','Aurora'),
      d:L5('Lago ghiacciato sotto l’aurora boreale, con la neve che scende piano.','A frozen lake under the northern lights, with gently falling snow.','Un lac gelé sous l’aurore boréale, avec la neige qui tombe doucement.','Ein gefrorener See unter dem Nordlicht, mit leise fallendem Schnee.','Un lago helado bajo la aurora boreal, con nieve que cae despacio.'),
      c:{bg:'#04111a',bg2:'#061722',panel:'#0b2230',panel2:'#102c3c',fg:'#e2f6f6',muted:'#86aab2',faint:'#4c6e78',line:'rgba(140,255,235,.12)',acc:'#2fe0d2',acc2:'#b08cff',onacc:'#04211f',g1:'rgba(47,224,210,.20)',g2:'rgba(176,140,255,.18)'} },
    brace:{ fx:'embers', dim:.75,
      n:L5('Brace','Embers','Braises','Glut','Brasas'),
      d:L5('Terra di vulcani e fiumi di lava, con le braci che salgono.','A land of volcanoes and lava rivers, with rising embers.','Une terre de volcans et de rivières de lave, avec des braises qui montent.','Ein Land aus Vulkanen und Lavaflüssen, mit aufsteigender Glut.','Tierra de volcanes y ríos de lava, con brasas que suben.'),
      c:{bg:'#1a0604',bg2:'#200806',panel:'#2c0d09',panel2:'#38120c',fg:'#ffece4',muted:'#c99c8c',faint:'#7f5045',line:'rgba(255,120,80,.16)',acc:'#ff5a1f',acc2:'#ffc24a',onacc:'#2a0c00',g1:'rgba(255,60,20,.30)',g2:'rgba(255,170,60,.14)'} },
    bosco:{ fx:'leaves', dim:.7, font:"'Nunito','Segoe UI',sans-serif",
      n:L5('Bosco','Forest','Forêt','Wald','Bosque'),
      d:L5('Foresta incantata al tramonto, con le foglie che cadono lente.','An enchanted forest at dusk, with slowly falling leaves.','Une forêt enchantée au crépuscule, avec des feuilles qui tombent lentement.','Ein verzauberter Wald in der Dämmerung, mit langsam fallenden Blättern.','Un bosque encantado al atardecer, con hojas que caen despacio.'),
      c:{bg:'#07170b',bg2:'#0a1d0e',panel:'#0f2a15',panel2:'#15361b',fg:'#e9f6e4',muted:'#9cbc93',faint:'#5b7a52',line:'rgba(150,230,120,.14)',acc:'#7be35f',acc2:'#f0cf5c',onacc:'#0d2207',g1:'rgba(90,220,70,.22)',g2:'rgba(240,207,92,.10)'} },
    pixel:{ fx:'pixels', dim:.82, crisp:true, scan:true, font:"ui-monospace,'Cascadia Mono','Consolas',monospace",
      n:L5('Pixel','Pixel','Pixel','Pixel','Píxel'),
      d:L5('Notte a pixel con luna e orizzonte al neon, righe da vecchio schermo.','A pixel night with a moon and neon horizon, old-screen scanlines.','Une nuit en pixels avec lune et horizon néon, lignes de vieil écran.','Eine Pixelnacht mit Mond und Neonhorizont, Zeilen wie auf alten Bildschirmen.','Una noche de píxeles con luna y horizonte de neón, líneas de pantalla antigua.'),
      c:{bg:'#0b0625',bg2:'#0e0830',panel:'#160e40',panel2:'#1e1452',fg:'#efe9ff',muted:'#9d92d6',faint:'#5d5494',line:'rgba(150,120,255,.22)',acc:'#2de2e6',acc2:'#ff3cac',onacc:'#03161a',g1:'rgba(255,60,172,.20)',g2:'rgba(45,226,230,.16)'} },
    nebulosa:{ fx:'stars', dim:.85, font:"'Exo 2','Segoe UI',sans-serif",
      n:L5('Nebulosa','Nebula','Nébuleuse','Sternennebel','Nebulosa'),
      d:L5('Spazio profondo, nebulose viola e turchesi, stelle che brillano.','Deep space, violet and teal nebulae, twinkling stars.','L’espace profond, nébuleuses violettes et turquoise, étoiles scintillantes.','Tiefer Weltraum, violette und türkise Nebel, funkelnde Sterne.','Espacio profundo, nebulosas violetas y turquesa, estrellas que brillan.'),
      c:{bg:'#07061a',bg2:'#0a0822',panel:'#141133',panel2:'#1c1842',fg:'#efeaff',muted:'#a49ccf',faint:'#625a8f',line:'rgba(190,150,255,.18)',acc:'#d65cff',acc2:'#3fd8e8',onacc:'#20052b',g1:'rgba(214,92,255,.14)',g2:'rgba(63,216,232,.10)'} },
    salagiochi:{ fx:'neon', dim:.7, gaming:true, font:"'Orbitron','Segoe UI',sans-serif",
      n:L5('Sala giochi','Arcade','Salle d’arcade','Spielhalle','Salón recreativo'),
      d:L5('Sala giochi retrò di notte: cabinati, neon rosa e ciano.','A retro arcade at night: cabinets, pink and cyan neon.','Une salle d’arcade rétro la nuit : bornes, néons rose et cyan.','Eine Retro-Spielhalle bei Nacht: Automaten, Neon in Pink und Cyan.','Un salón recreativo retro de noche: máquinas, neón rosa y cian.'),
      c:{bg:'#0a0614',bg2:'#0e0a1c',panel:'#160f26',panel2:'#1f1533',fg:'#f4ecff',muted:'#a596c7',faint:'#5f5180',line:'rgba(255,80,200,.22)',acc:'#ff3fb4',acc2:'#22e6ff',onacc:'#2a0019',g1:'rgba(255,63,180,.14)',g2:'rgba(34,230,255,.12)'} },
    dungeon:{ fx:'torch', dim:.7, gaming:true, font:"'Cinzel Decorative','Cinzel',Georgia,serif",
      n:L5('Dungeon','Dungeon','Donjon','Verlies','Mazmorra'),
      d:L5('La sala del tesoro: torce, forzieri d’oro e gemme.','The treasure room: torches, chests of gold and gems.','La salle au trésor : torches, coffres d’or et gemmes.','Die Schatzkammer: Fackeln, Truhen voller Gold und Edelsteine.','La sala del tesoro: antorchas, cofres de oro y gemas.'),
      c:{bg:'#0e0b08',bg2:'#14100c',panel:'#1d1712',panel2:'#272019',fg:'#f1e6d4',muted:'#b3a388',faint:'#6f6350',line:'rgba(255,170,80,.18)',acc:'#ff9a2e',acc2:'#4fb7ff',onacc:'#2a1400',g1:'rgba(255,154,46,.14)',g2:'rgba(79,183,255,.08)'} },
    piattaforme:{ fx:'gems', light:true, dim:1, gaming:true, font:"'Fredoka','Segoe UI',sans-serif",
      n:L5('Mondo a piattaforme','Platform World','Monde de plateformes','Plattformwelt','Mundo de plataformas'),
      d:L5('Isole volanti, cascate e cristalli in un cielo pastello.','Floating islands, waterfalls and crystals in a pastel sky.','Îles flottantes, cascades et cristaux dans un ciel pastel.','Schwebende Inseln, Wasserfälle und Kristalle an einem Pastellhimmel.','Islas flotantes, cascadas y cristales en un cielo pastel.'),
      c:{bg:'#e8f4ff',bg2:'#f7fbff',panel:'#ffffff',panel2:'#f0f7ff',fg:'#1d2b4a',muted:'#566a8e',faint:'#9eb0cc',line:'rgba(40,80,150,.14)',acc:'#7a4dff',acc2:'#22c07a',onacc:'#ffffff',g1:'rgba(122,77,255,.12)',g2:'rgba(34,192,122,.10)'} }
  };
  var ORDER=['biblioteca','classico','chiaro','aurora','brace','bosco','pixel','nebulosa','salagiochi','dungeon','piattaforme'];
  var FXS=['full','low','off'];

  var root=document.documentElement;
  function ls(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){} return null; }
  function qp(k){ var m=location.search.match(new RegExp('[?&]'+k+'=([A-Za-z0-9_-]+)')); return m?m[1]:null; }
  function resolve(x){
    if(x && T[x]) return x;
    var s=ls('fan-theme-id'); if(s && T[s]) return s;                 // links between pages still say dark/light
    var old=x || ls('fanfara-theme'); return old==='light' ? 'chiaro' : 'classico';
  }
  function hexA(h,a){ var n=parseInt(h.slice(1),16); return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'; }
  function alpha(c,a){ return c.charAt(0)==='#' ? hexA(c,a) : c; }
  function mix(a,b,p){ var x=parseInt(a.slice(1),16), y=parseInt(b.slice(1),16), f=function(s){ return Math.round(((x>>s)&255)*(1-p)+((y>>s)&255)*p); };
    return '#'+((1<<24)+(f(16)<<16)+(f(8)<<8)+f(0)).toString(16).slice(1); }

  var S={ id:resolve(qp('theme')), fx:qp('fx') || ls('fan-theme-fx') || 'full' };
  if(FXS.indexOf(S.fx)<0) S.fx='full';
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
    if(th.font) V['--display']=th.font;
    // Classico and Classico chiaro: the pages keep their own accent (gold) — only the picture and the glass change
    if(S.id==='classico'||S.id==='chiaro'){ delete V['--acc']; delete V['--accent']; delete V['--accent-2']; delete V['--ink']; }
    var body=Object.keys(V).map(function(k){ return k+':'+V[k]+'!important'; }).join(';');
    return ':root,#app{'+body+'}';
  }

  function hasImg(){ return S.fx!=='off'; }
  function apply(){
    var th=T[S.id], img=hasImg();
    styleVars.textContent=vars(th, img);
    root.setAttribute('data-theme', th.light?'light':'dark');
    var app=document.getElementById('app'); if(app && app.dataset && app.dataset.mode) app.dataset.mode=th.light?'light':'dark';
    var cls=(root.className||'').split(/\s+/).filter(function(x){ return x && x.indexOf('fan-')!==0; });
    cls.push('fan-on','fan-t-'+S.id); if(th.light) cls.push('fan-light'); if(img) cls.push('fan-img'); if(th.is3d) cls.push('fan-3d'); if(th.scan && img) cls.push('fan-scan');
    root.className=cls.join(' ');
    setBg(th); startFx();
    try{ window.dispatchEvent(new CustomEvent('fantheme',{detail:{id:S.id, fx:S.fx, light:!!th.light}})); }catch(e){}
  }

  /* ---------- background picture / video ---------- */
  var bg=null, bgImg=null, bgVid=null, cv=null, cx=null;
  function layers(){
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
    if(!hasImg()){ bg.className=''; bgVid.pause(); return; }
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
    list:function(lang){ lang=lang||'it'; return ORDER.map(function(id){ var t=T[id]; return {id:id, name:t.n[lang]||t.n.en, desc:t.d[lang]||t.d.en, is3d:!!t.is3d, gaming:!!t.gaming, light:!!t.light, font:t.font||'', thumb:'themes/'+id+'/thumb.webp', c:t.c}; }); },
    /** switch theme; «dark»/«light» from old messages are ignored when a theme is already known */
    set:function(id){ if(!id) return; var r=resolve(id); if(r===S.id && root.classList.contains('fan-on')) return; S.id=r; remember(); apply(); },
    setFx:function(fx){ if(FXS.indexOf(fx)<0 || fx===S.fx) return; S.fx=fx; remember(); apply(); }
  };

  remember(); apply();
  // once the page is loaded: our styles go after the page's own ones, and the layers go into the body
  document.addEventListener('DOMContentLoaded', function(){ document.head.appendChild(styleStatic); document.head.appendChild(styleVars); apply(); });
})();
