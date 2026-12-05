/* Fanfara 0.9.0 — the backup of the settings with the Fanfara account, on the page side.
   The app calls window.fanfaraBackup({signedIn, synced, lastOk, pending, offer}). When this PC still has to choose
   (offer = what the account has saved), a window asks «Bentornato! Usare le impostazioni salvate?».
   Pages can read FanBackup.state, listen to the «fanbackup» event, and use FanBackup.T() for the texts. */
(function(){
  var T={
    it:{t:'Bentornato!',s:'Il tuo profilo Fanfara ha delle impostazioni salvate il {d}. Vuoi usarle anche su questo PC?',theme:'Tema',fan:'Fanfara',lang:'Lingua',auto:'come Windows',
      use:'Usa le impostazioni salvate',keep:'Tieni quelle di questo PC',note:'Da qui in poi le modifiche si salvano da sole e passano anche da un PC all’altro.',wait:'Un attimo…',
      bkT:'I tuoi dati',bkOn:'Backup automatico attivo',bkLast:'Ultimo salvataggio: {a}',bkWait:'In attesa: si salva appena c’è la connessione.',bkNever:'Non ancora salvato.',
      bkWhat:'Si salvano le impostazioni dell’app: fanfara, tema, album, suoni, lingua. La cronologia degli obiettivi si ricostruisce da Steam. Non si salvano la chiave di Steam né le cose legate a questo PC.',
      bkPol:'Informativa sulla privacy',bkNow:'Salva ora',bkDl:'Scarica i miei dati',bkDlOk:'Dati salvati in {p}',bkDlErr:'Non sono riuscito a scaricare i dati.',chip:'Backup: {a}',chipWait:'Backup in attesa',now:'adesso'},
    en:{t:'Welcome back!',s:'Your Fanfara profile has settings saved on {d}. Do you want to use them on this PC too?',theme:'Theme',fan:'Fanfare',lang:'Language',auto:'same as Windows',
      use:'Use the saved settings',keep:'Keep this PC’s settings',note:'From now on changes are saved by themselves and also travel from one PC to another.',wait:'One moment…',
      bkT:'Your data',bkOn:'Automatic backup on',bkLast:'Last saved: {a}',bkWait:'Waiting: it will be saved as soon as there is a connection.',bkNever:'Not saved yet.',
      bkWhat:'The app’s settings are saved: fanfare, theme, albums, sounds, language. The achievement history comes back from Steam. The Steam key and things tied to this PC are not saved.',
      bkPol:'Privacy policy',bkNow:'Save now',bkDl:'Download my data',bkDlOk:'Data saved in {p}',bkDlErr:'Couldn’t download the data.',chip:'Backup: {a}',chipWait:'Backup pending',now:'just now'},
    fr:{t:'Bon retour !',s:'Ton profil Fanfara a des réglages enregistrés le {d}. Veux-tu les utiliser aussi sur ce PC ?',theme:'Thème',fan:'Fanfare',lang:'Langue',auto:'comme Windows',
      use:'Utiliser les réglages enregistrés',keep:'Garder ceux de ce PC',note:'Désormais les changements s’enregistrent tout seuls et passent aussi d’un PC à l’autre.',wait:'Un instant…',
      bkT:'Tes données',bkOn:'Sauvegarde automatique activée',bkLast:'Dernier enregistrement : {a}',bkWait:'En attente : ce sera enregistré dès qu’il y aura une connexion.',bkNever:'Pas encore enregistré.',
      bkWhat:'Les réglages de l’app sont enregistrés : fanfare, thème, albums, sons, langue. L’historique des succès revient depuis Steam. La clé Steam et ce qui est lié à ce PC ne sont pas enregistrés.',
      bkPol:'Politique de confidentialité',bkNow:'Enregistrer maintenant',bkDl:'Télécharger mes données',bkDlOk:'Données enregistrées dans {p}',bkDlErr:'Impossible de télécharger les données.',chip:'Sauvegarde : {a}',chipWait:'Sauvegarde en attente',now:'à l’instant'},
    de:{t:'Willkommen zurück!',s:'Dein Fanfara-Profil hat Einstellungen, gespeichert am {d}. Möchtest du sie auch auf diesem PC verwenden?',theme:'Design',fan:'Fanfare',lang:'Sprache',auto:'wie Windows',
      use:'Gespeicherte Einstellungen verwenden',keep:'Die dieses PCs behalten',note:'Ab jetzt werden Änderungen von selbst gespeichert und wandern auch von einem PC zum anderen.',wait:'Einen Moment…',
      bkT:'Deine Daten',bkOn:'Automatische Sicherung aktiv',bkLast:'Zuletzt gespeichert: {a}',bkWait:'Wartet: wird gespeichert, sobald eine Verbindung besteht.',bkNever:'Noch nicht gespeichert.',
      bkWhat:'Gespeichert werden die Einstellungen der App: Fanfare, Design, Alben, Töne, Sprache. Der Erfolgsverlauf kommt von Steam zurück. Der Steam-Schlüssel und alles, was zu diesem PC gehört, werden nicht gespeichert.',
      bkPol:'Datenschutzerklärung',bkNow:'Jetzt speichern',bkDl:'Meine Daten herunterladen',bkDlOk:'Daten gespeichert in {p}',bkDlErr:'Die Daten konnten nicht heruntergeladen werden.',chip:'Sicherung: {a}',chipWait:'Sicherung ausstehend',now:'gerade eben'},
    es:{t:'¡Bienvenido de nuevo!',s:'Tu perfil Fanfara tiene ajustes guardados el {d}. ¿Quieres usarlos también en este PC?',theme:'Tema',fan:'Fanfarria',lang:'Idioma',auto:'como Windows',
      use:'Usar los ajustes guardados',keep:'Mantener los de este PC',note:'A partir de ahora los cambios se guardan solos y pasan también de un PC a otro.',wait:'Un momento…',
      bkT:'Tus datos',bkOn:'Copia de seguridad automática activa',bkLast:'Último guardado: {a}',bkWait:'En espera: se guardará en cuanto haya conexión.',bkNever:'Todavía no guardado.',
      bkWhat:'Se guardan los ajustes de la app: fanfarria, tema, álbumes, sonidos, idioma. El historial de logros vuelve desde Steam. No se guardan la clave de Steam ni lo que está ligado a este PC.',
      bkPol:'Política de privacidad',bkNow:'Guardar ahora',bkDl:'Descargar mis datos',bkDlOk:'Datos guardados en {p}',bkDlErr:'No se pudieron descargar los datos.',chip:'Copia: {a}',chipWait:'Copia pendiente',now:'ahora'}
  };
  var LN={it:'Italiano',en:'English',fr:'Français',de:'Deutsch',es:'Español'};
  function lang(){ var m=location.search.match(/[?&]lang=([a-z]{2})/), l=(m&&m[1])||document.documentElement.lang||'it'; return T[l]?l:'en'; }
  function S(){ return T[lang()]||T.en; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function fmt(s,o){ return String(s).replace(/\{(\w+)\}/g,function(_,k){ return o[k]!=null?o[k]:''; }); }
  function post(o){ try{ window.chrome.webview.postMessage(JSON.stringify(o)); }catch(e){} }
  function themeName(id){ var t=window.FanTheme && FanTheme.list(lang()).find(function(x){ return x.id===id; }); return t? t.name : id; }
  function styleName(k){ var st=(window.FAN_STYLES||[]).find(function(x){ return x[0]===k; }); return st? st[1] : (k? k.charAt(0).toUpperCase()+k.slice(1) : ''); }
  function date(ts){ try{ return new Date(ts*1000).toLocaleDateString(lang(),{day:'numeric',month:'long',year:'numeric'}); }catch(e){ return ''; } }

  var CSS='.fbk{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);animation:fbkin .25s}'+
    '@keyframes fbkin{from{opacity:0}}'+
    '.fbk .c{width:min(480px,calc(100vw - 32px));padding:26px 26px 22px;border-radius:20px;background:var(--panel,#161c2b);color:var(--fg,#E8EBF3);border:1px solid var(--line,rgba(255,255,255,.1));box-shadow:0 30px 70px -20px rgba(0,0,0,.75);font-family:var(--body,"Segoe UI",sans-serif)}'+
    '.fbk .i{width:56px;height:56px;border-radius:16px;display:grid;place-items:center;margin-bottom:12px;background:color-mix(in srgb,var(--acc,#ff9f45) 16%,transparent);color:var(--acc,#ff9f45)} .fbk .i svg{width:28px;height:28px}'+
    '.fbk h3{margin:0 0 6px;font:800 22px var(--display,"Segoe UI",sans-serif)} .fbk p{margin:0 0 14px;color:var(--muted,#8b93a7);font-size:14px;line-height:1.5}'+
    '.fbk ul{list-style:none;margin:0 0 14px;padding:12px 14px;border-radius:13px;background:var(--panel-2,#1d2437);border:1px solid var(--line,rgba(255,255,255,.1));font-size:13.5px} .fbk li{display:flex;justify-content:space-between;gap:12px;padding:3px 0} .fbk li span{color:var(--muted,#8b93a7)} .fbk li b{font-weight:700}'+
    '.fbk .n{font-size:12.5px;color:var(--faint,#5b6478);margin:0 0 16px}'+
    '.fbk .a{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end} .fbk button{cursor:pointer;border:1px solid var(--line,rgba(255,255,255,.12));background:var(--panel-2,#1d2437);color:var(--fg,#E8EBF3);border-radius:12px;padding:11px 16px;font:700 13.5px var(--display,"Segoe UI",sans-serif)}'+
    '.fbk button.p{background:var(--acc,#ff9f45);color:var(--on-acc,#1a1205);border-color:transparent} .fbk button[disabled]{opacity:.55;cursor:default}';
  var st=document.createElement('style'); st.textContent=CSS; (document.head||document.documentElement).appendChild(st);

  var box=null;
  function hide(){ if(box){ box.remove(); box=null; } }
  function show(o){
    var s=S(); hide();
    var rows=[[s.theme, themeName(o.theme)], [s.fan, styleName(o.style)], [s.lang, o.lang==='auto'? s.auto : (LN[o.lang]||o.lang)]].filter(function(r){ return r[1]; });
    box=document.createElement('div'); box.className='fbk';
    box.innerHTML='<div class="c" role="dialog" aria-modal="true"><div class="i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.3A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><path d="m9 15 3-3 3 3M12 12v7"/></svg></div>'+
      '<h3>'+esc(s.t)+'</h3><p>'+esc(fmt(s.s,{d:date(o.ts)}))+'</p>'+
      (rows.length?'<ul>'+rows.map(function(r){ return '<li><span>'+esc(r[0])+'</span><b>'+esc(r[1])+'</b></li>'; }).join('')+'</ul>':'')+
      '<div class="n">'+esc(s.note)+'</div><div class="a"><button data-k="keep">'+esc(s.keep)+'</button><button class="p" data-k="use">'+esc(s.use)+'</button></div></div>';
    box.addEventListener('click', function(e){ var b=e.target.closest('button[data-k]'); if(!b) return;
      box.querySelectorAll('button').forEach(function(x){ x.disabled=true; }); b.textContent=s.wait;
      post({action: b.dataset.k==='use' ? 'backup-restore' : 'backup-keep'}); });
    document.body.appendChild(box);
  }

  window.FanBackup={ state:null, T:S, fmt:fmt };
  window.fanfaraBackup=function(state){
    FanBackup.state=state||null;
    try{ window.dispatchEvent(new CustomEvent('fanbackup',{detail:state})); }catch(e){}
    if(state && state.signedIn && state.offer) show(state.offer); else hide();
  };
})();
