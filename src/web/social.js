/* Fanfara 0.9.0 — shared pieces of the social pages (profilo.html, attivita.html):
   strings in 5 languages, avatars (Fanfara glyphs f:N or a 100% game g:appid), people rows, unlock rows with
   «mi piace», time ago, rarity. The data comes from FanSocial.call (nav.js), through the app. */
(function(){
  var SS={
    it:{blockedOk:'{n} è bloccato.',asinoT:'Ha barato con gli obiettivi: l’asino lo mette lo staff di Fanfara dopo un controllo',medal1:'Oro',medal2:'Argento',medal3:'Bronzo',seaName:'Stagione {n} · {a}–{b} {y}',digest1:'e un’altra persona hanno messo mi piace a «{x}»',follow:'Segui',following:'Segui già',followBack:'Segui anche tu',followers:'follower',followingN:'seguiti',likesN:'mi piace ricevuti',worldN:'nel mondo',
      mutual:'Vi seguite a vicenda · Amici',followsYou:'Ti segue',private:'Profilo privato',privT:'Questo profilo è privato',privS:'{n} ha scelto di non mostrare il suo profilo.',
      friOnlyT:'Visibile solo agli amici',friOnlyS:'{n} mostra il profilo solo agli amici di Steam e a chi vi seguite a vicenda.',
      tAct:'Attività recente',tLast:'Ultimi sblocchi',tSeg:'Seguiti',tFol:'Follower',tColl:'Collezione',
      st100:'Giochi al 100%',stAch:'Obiettivi',stRare:'Il più raro',stRank:'Classifica',rankS:'nel mondo',noRank:'fuori dalla classifica mondiale',stCommon:'In comune',commonS:'giochi al 100% in comune con te',
      you:'tu: {n}',recent:'tra gli sblocchi recenti',
      vet:'Vetrina',vetS:'Fino a 4 giochi al 100% o obiettivi rari',vetEdit:'Modifica vetrina',vetEmpty:'La vetrina è vuota.',vetAdd:'Aggiungi',vetDone:'Fatto',vetPickG:'Giochi al 100%',vetPickA:'I tuoi obiettivi',vetSearch:'Cerca un obiettivo o un gioco',vetAllG:'Tutti i giochi',vetShown:'{n} obiettivi · i più rari per primi',vetMore:'Mostro i primi {n}: cerca per trovarne altri.',vetLoad:'Carico i tuoi obiettivi…',vetFull:'La vetrina ha già 4 posti occupati.',
      completed:'Completato il {d}',ofPlayers:'{p} dei giocatori',
      prefs:'Le mie preferenze',prefsO:'Le sue preferenze',prefFan:'Fanfara: {n}',prefTheme:'Tema: {n}',
      badges:'Badge',pioneer:'Pioniere',bPerf:'{n} giochi al 100%',bLikes:'{n} mi piace',seasons:'Stagioni (presto)',
      whoSees:'Chi ti vede',vProf:'Profilo',vWorld:'Classifica mondiale',vColl:'Collezione',yes:'Sì',no:'No',visible:'Visibile',hidden:'Nascosta',privacyLink:'Privacy e account →',
      pub:'Pubblico',fri:'Solo amici',pri:'Privato',
      noAct:'Nessuno sblocco negli ultimi 14 giorni.',actHidden:'Gli sblocchi di questo profilo non sono visibili.',
      noPeople:'Ancora nessuno qui.',likeT:'Mi piace',likers1:'Piace a {a}',likersN:'Piace a {a} e altri {n}',
      ach:'ha sbloccato un obiettivo',perfect:'ha completato un gioco al 100%',milestone:'ha raggiunto {n} giochi al 100%',nth:'Il suo {n}° gioco al 100%',
      followedYou:'ha iniziato a seguirti',likedA:'ha messo mi piace a «{a}»',likedP:'ha messo mi piace al tuo 100% in {g}',likedM:'ha messo mi piace al tuo traguardo dei {n} giochi al 100%',
      steamOpen:'Apri profilo Steam',report:'Segnala profilo',block:'Blocca {n}',unblock:'Sblocca',blockQ:'Bloccare {n}? Non vedrà più il tuo profilo, non potrà seguirti né metterti mi piace, e smetterete di seguirvi. Non riceve nessun avviso.',blockGo:'Blocca',
      reportT:'Perché segnali {n}?',rName:'Nome offensivo',rAvatar:'Avatar inadatto',rSpam:'Spam o abuso',rOther:'Altro',reportGo:'Invia segnalazione',reportOk:'Grazie: la segnalazione è arrivata a chi gestisce Fanfara.',
      browse:'Sfoglia l’album',browseO:'Sfoglia l’album di {n}',compare:'Confronta con il mio',browseS:'L’album completo con i libri e tutte le carte: è lo stesso del menu Collezione.',browseSO:'Sfoglia i suoi libri carta per carta, o mettili a confronto con i tuoi.',
      lvlN:'livello collezione',lvlShort:'Liv.',collLvl:'collezionista di livello {n}',collCards:'{n} carte',collSync:'aggiornata il {d}',collNone:'La collezione non è ancora stata caricata: si carica da sola dopo la sincronizzazione, se «Condividi la mia collezione» è acceso nelle Impostazioni.',collHidden:'La collezione di questo profilo non è visibile.',
      cmpT:'Confronto con te',cmpBoth:'giochi al 100% in comune',cmpTheirs:'suoi giochi al 100% che tu non hai',cmpMine:'tuoi giochi al 100% che non ha',shelfT:'Giochi al 100%',shelfMore:'+{n} altri',rareT:'I suoi sblocchi più rari di recente',rareTMine:'I tuoi sblocchi più rari di recente',
      edit:'Modifica profilo',privacy:'Privacy e account',back:'Indietro',toMe:'Il tuo profilo',
      err:'Non riesco a caricare. Controlla la connessione e riprova.',retry:'Riprova',notFound:'Profilo non trovato: forse è stato eliminato, oppure non puoi vederlo.',limit:'Troppe azioni per oggi: riprova domani.',
      now:'adesso',min:'{n} min fa',h1:'1 ora fa',h:'{n} ore fa',y:'ieri',d:'{n} giorni fa',
      actT:'Attività',actS:'Gli sblocchi delle persone che segui.',fAll:'Tutto',fFri:'Solo amici',fPerf:'Solo 100%',
      notesT:'Notifiche',notesNone:'Nessuna notifica per ora.',notesSet:'Scegli quali notifiche ricevere →',
      sugT:'Persone da seguire',sugS:'Amici di Steam che usano Fanfara e i primi della classifica.',whySteam:'Amico di Steam',whyTop:'Tra i primi della classifica',
      findT:'Cerca un giocatore',findPh:'Nome oppure Nome#1234',findNone:'Nessun giocatore con questo nome.',findGo:'Cerca',
      feedEmptyT:'Ancora niente qui',feedEmptyS:'Segui qualcuno per vedere i suoi sblocchi: trovi chi seguire qui a destra o nella Classifica.',more:'Mostra altri',
      needT:'L’Attività è per chi ha un profilo Fanfara',needS:'Crea il profilo con «Accedi con Steam»: è gratis e facoltativo. La password la inserisci solo sul sito di Steam.',needBtn:'Crea il profilo',
      nT:'Notifiche',nS:'Arrivano nell’Attività: il numero rosso sulla voce «Attività» ti dice quante sono nuove.',nFol:'Nuovi follower',nFolS:'«Mirtillo#7781 ha iniziato a seguirti»',nLike:'Mi piace',nLikeS:'«NovaQueen#5512 ha messo mi piace al tuo obiettivo»',nDig:'Riassunto',nDigS:'Raggruppa i mi piace: «5 persone hanno messo mi piace…»',
      blT:'Utenti bloccati',blS:'Chi blocchi non vede il tuo profilo, non può seguirti e non può metterti mi piace. Non riceve nessun avviso.',blNone:'Nessun utente bloccato.',
      digest:'{a} e altri {n} hanno messo mi piace a «{x}»',vetOf:'Vetrina'},
    en:{blockedOk:'{n} is blocked.',asinoT:'Cheated with achievements: the donkey is set by the Fanfara staff after a check',medal1:'Gold',medal2:'Silver',medal3:'Bronze',seaName:'Season {n} · {a}–{b} {y}',digest1:'and 1 other liked «{x}»',follow:'Follow',following:'Following',followBack:'Follow back',followers:'followers',followingN:'following',likesN:'likes received',worldN:'in the world',
      mutual:'You follow each other · Friends',followsYou:'Follows you',private:'Private profile',privT:'This profile is private',privS:'{n} chose not to show their profile.',
      friOnlyT:'Visible to friends only',friOnlyS:'{n} shows the profile only to Steam friends and people who follow each other.',
      tAct:'Recent activity',tLast:'Latest unlocks',tSeg:'Following',tFol:'Followers',tColl:'Collection',
      st100:'Games at 100%',stAch:'Achievements',stRare:'Rarest',stRank:'Leaderboard',rankS:'in the world',noRank:'not on the world board',stCommon:'In common',commonS:'games at 100% in common with you',
      you:'you: {n}',recent:'among recent unlocks',
      vet:'Showcase',vetS:'Up to 4 games at 100% or rare achievements',vetEdit:'Edit showcase',vetEmpty:'The showcase is empty.',vetAdd:'Add',vetDone:'Done',vetPickG:'Games at 100%',vetPickA:'Your achievements',vetSearch:'Search an achievement or a game',vetAllG:'All games',vetShown:'{n} achievements · rarest first',vetMore:'Showing the first {n}: search to find others.',vetLoad:'Loading your achievements…',vetFull:'The showcase already has 4 items.',
      completed:'Completed on {d}',ofPlayers:'{p} of players',
      prefs:'My preferences',prefsO:'Their preferences',prefFan:'Fanfare: {n}',prefTheme:'Theme: {n}',
      badges:'Badges',pioneer:'Pioneer',bPerf:'{n} games at 100%',bLikes:'{n} likes',seasons:'Seasons (soon)',
      whoSees:'Who sees you',vProf:'Profile',vWorld:'World leaderboard',vColl:'Collection',yes:'Yes',no:'No',visible:'Visible',hidden:'Hidden',privacyLink:'Privacy and account →',
      pub:'Public',fri:'Friends only',pri:'Private',
      noAct:'No unlocks in the last 14 days.',actHidden:'This profile’s unlocks are not visible.',
      noPeople:'Nobody here yet.',likeT:'Like',likers1:'Liked by {a}',likersN:'Liked by {a} and {n} others',
      ach:'unlocked an achievement',perfect:'completed a game at 100%',milestone:'reached {n} games at 100%',nth:'Their game no. {n} at 100%',
      followedYou:'started following you',likedA:'liked «{a}»',likedP:'liked your 100% in {g}',likedM:'liked your milestone of {n} games at 100%',
      steamOpen:'Open Steam profile',report:'Report profile',block:'Block {n}',unblock:'Unblock',blockQ:'Block {n}? They won’t see your profile, can’t follow you or like your unlocks, and you’ll stop following each other. They get no notice.',blockGo:'Block',
      reportT:'Why are you reporting {n}?',rName:'Offensive name',rAvatar:'Inappropriate avatar',rSpam:'Spam or abuse',rOther:'Other',reportGo:'Send report',reportOk:'Thanks: the report reached the people who run Fanfara.',
      browse:'Browse the album',browseO:'Browse {n}’s album',compare:'Compare with mine',browseS:'The full album with the books and every card: the same as the Collection menu.',browseSO:'Browse their books card by card, or compare them with yours.',
      lvlN:'collection level',lvlShort:'Lv',collLvl:'level {n} collector',collCards:'{n} cards',collSync:'updated {d}',collNone:'The collection hasn’t been uploaded yet: it uploads by itself after syncing, if «Share my collection» is on in Settings.',collHidden:'This profile’s collection is not visible.',
      cmpT:'Compared with you',cmpBoth:'games at 100% in common',cmpTheirs:'of their 100% games you don’t have',cmpMine:'of your 100% games they don’t have',shelfT:'Games at 100%',shelfMore:'+{n} more',rareT:'Their rarest recent unlocks',rareTMine:'Your rarest recent unlocks',
      edit:'Edit profile',privacy:'Privacy and account',back:'Back',toMe:'Your profile',
      err:'Couldn’t load. Check your connection and try again.',retry:'Try again',notFound:'Profile not found: it may have been deleted, or you can’t see it.',limit:'Too many actions today: try again tomorrow.',
      now:'just now',min:'{n} min ago',h1:'1 hour ago',h:'{n} hours ago',y:'yesterday',d:'{n} days ago',
      actT:'Activity',actS:'Unlocks of the people you follow.',fAll:'All',fFri:'Friends only',fPerf:'100% only',
      notesT:'Notifications',notesNone:'No notifications yet.',notesSet:'Choose which notifications you get →',
      sugT:'People to follow',sugS:'Steam friends who use Fanfara and the top of the leaderboard.',whySteam:'Steam friend',whyTop:'Top of the leaderboard',
      findT:'Find a player',findPh:'Name or Name#1234',findNone:'No player with this name.',findGo:'Search',
      feedEmptyT:'Nothing here yet',feedEmptyS:'Follow someone to see their unlocks: you’ll find people to follow on the right or in the Leaderboard.',more:'Show more',
      needT:'Activity is for players with a Fanfara profile',needS:'Create your profile with «Sign in with Steam»: it’s free and optional. You type your password only on Steam’s website.',needBtn:'Create profile',
      nT:'Notifications',nS:'They arrive in Activity: the red number on «Activity» tells you how many are new.',nFol:'New followers',nFolS:'«Mirtillo#7781 started following you»',nLike:'Likes',nLikeS:'«NovaQueen#5512 liked your achievement»',nDig:'Summary',nDigS:'Groups likes: «5 people liked…»',
      blT:'Blocked players',blS:'Players you block can’t see your profile, follow you or like your unlocks. They get no notice.',blNone:'No blocked players.',
      digest:'{a} and {n} others liked «{x}»',vetOf:'Showcase'},
    fr:{blockedOk:'{n} est bloqué.',asinoT:'A triché avec les succès : l’âne est mis par l’équipe Fanfara après vérification',medal1:'Or',medal2:'Argent',medal3:'Bronze',seaName:'Saison {n} · {a}–{b} {y}',digest1:'et 1 autre personne ont aimé « {x} »',follow:'Suivre',following:'Abonné',followBack:'Suivre en retour',followers:'abonnés',followingN:'abonnements',likesN:'j’aime reçus',worldN:'dans le monde',
      mutual:'Vous vous suivez · Amis',followsYou:'Te suit',private:'Profil privé',privT:'Ce profil est privé',privS:'{n} a choisi de ne pas montrer son profil.',
      friOnlyT:'Visible seulement par les amis',friOnlyS:'{n} montre son profil seulement aux amis Steam et à ceux qui se suivent mutuellement.',
      tAct:'Activité récente',tLast:'Derniers succès',tSeg:'Abonnements',tFol:'Abonnés',tColl:'Collection',
      st100:'Jeux à 100 %',stAch:'Succès',stRare:'Le plus rare',stRank:'Classement',rankS:'dans le monde',noRank:'hors du classement mondial',stCommon:'En commun',commonS:'jeux à 100 % en commun avec toi',
      you:'toi : {n}',recent:'parmi les succès récents',
      vet:'Vitrine',vetS:'Jusqu’à 4 jeux à 100 % ou succès rares',vetEdit:'Modifier la vitrine',vetEmpty:'La vitrine est vide.',vetAdd:'Ajouter',vetDone:'Terminé',vetPickG:'Jeux à 100 %',vetPickA:'Tes succès',vetSearch:'Cherche un succès ou un jeu',vetAllG:'Tous les jeux',vetShown:'{n} succès · les plus rares d’abord',vetMore:'Les {n} premiers sont affichés : cherche pour en trouver d’autres.',vetLoad:'Chargement de tes succès…',vetFull:'La vitrine a déjà 4 éléments.',
      completed:'Terminé le {d}',ofPlayers:'{p} des joueurs',
      prefs:'Mes préférences',prefsO:'Ses préférences',prefFan:'Fanfare : {n}',prefTheme:'Thème : {n}',
      badges:'Badges',pioneer:'Pionnier',bPerf:'{n} jeux à 100 %',bLikes:'{n} j’aime',seasons:'Saisons (bientôt)',
      whoSees:'Qui te voit',vProf:'Profil',vWorld:'Classement mondial',vColl:'Collection',yes:'Oui',no:'Non',visible:'Visible',hidden:'Cachée',privacyLink:'Confidentialité et compte →',
      pub:'Public',fri:'Amis seulement',pri:'Privé',
      noAct:'Aucun succès ces 14 derniers jours.',actHidden:'Les succès de ce profil ne sont pas visibles.',
      noPeople:'Personne ici pour l’instant.',likeT:'J’aime',likers1:'{a} aime',likersN:'{a} et {n} autres aiment',
      ach:'a débloqué un succès',perfect:'a terminé un jeu à 100 %',milestone:'a atteint {n} jeux à 100 %',nth:'Son {n}e jeu à 100 %',
      followedYou:'a commencé à te suivre',likedA:'a aimé « {a} »',likedP:'a aimé ton 100 % dans {g}',likedM:'a aimé ton palier de {n} jeux à 100 %',
      steamOpen:'Ouvrir le profil Steam',report:'Signaler le profil',block:'Bloquer {n}',unblock:'Débloquer',blockQ:'Bloquer {n} ? Il ne verra plus ton profil, ne pourra ni te suivre ni aimer tes succès, et vous ne vous suivrez plus. Il ne reçoit aucun avis.',blockGo:'Bloquer',
      reportT:'Pourquoi signales-tu {n} ?',rName:'Nom offensant',rAvatar:'Avatar inapproprié',rSpam:'Spam ou abus',rOther:'Autre',reportGo:'Envoyer le signalement',reportOk:'Merci : le signalement est arrivé à l’équipe de Fanfara.',
      browse:'Feuilleter l’album',browseO:'Feuilleter l’album de {n}',compare:'Comparer avec le mien',browseS:'L’album complet avec les livres et toutes les cartes : le même que le menu Collection.',browseSO:'Feuillette ses livres carte par carte, ou compare-les avec les tiens.',
      lvlN:'niveau de collection',lvlShort:'Niv.',collLvl:'collectionneur niveau {n}',collCards:'{n} cartes',collSync:'mise à jour le {d}',collNone:'La collection n’est pas encore envoyée : elle s’envoie toute seule après la synchronisation, si « Partager ma collection » est activé dans les Réglages.',collHidden:'La collection de ce profil n’est pas visible.',
      cmpT:'Comparé à toi',cmpBoth:'jeux à 100 % en commun',cmpTheirs:'de ses jeux à 100 % que tu n’as pas',cmpMine:'de tes jeux à 100 % qu’il n’a pas',shelfT:'Jeux à 100 %',shelfMore:'+{n} autres',rareT:'Ses succès récents les plus rares',rareTMine:'Tes succès récents les plus rares',
      edit:'Modifier le profil',privacy:'Confidentialité et compte',back:'Retour',toMe:'Ton profil',
      err:'Chargement impossible. Vérifie ta connexion et réessaie.',retry:'Réessayer',notFound:'Profil introuvable : il a peut-être été supprimé, ou tu ne peux pas le voir.',limit:'Trop d’actions aujourd’hui : réessaie demain.',
      now:'à l’instant',min:'il y a {n} min',h1:'il y a 1 heure',h:'il y a {n} heures',y:'hier',d:'il y a {n} jours',
      actT:'Activité',actS:'Les succès des personnes que tu suis.',fAll:'Tout',fFri:'Amis seulement',fPerf:'100 % seulement',
      notesT:'Notifications',notesNone:'Aucune notification pour l’instant.',notesSet:'Choisis les notifications à recevoir →',
      sugT:'Personnes à suivre',sugS:'Amis Steam qui utilisent Fanfara et le haut du classement.',whySteam:'Ami Steam',whyTop:'En tête du classement',
      findT:'Chercher un joueur',findPh:'Nom ou Nom#1234',findNone:'Aucun joueur avec ce nom.',findGo:'Chercher',
      feedEmptyT:'Rien ici pour l’instant',feedEmptyS:'Suis quelqu’un pour voir ses succès : tu trouveras qui suivre à droite ou dans le Classement.',more:'Afficher plus',
      needT:'L’Activité est pour ceux qui ont un profil Fanfara',needS:'Crée ton profil avec « Se connecter avec Steam » : c’est gratuit et facultatif. Tu tapes ton mot de passe seulement sur le site de Steam.',needBtn:'Créer le profil',
      nT:'Notifications',nS:'Elles arrivent dans l’Activité : le nombre rouge sur « Activité » indique combien sont nouvelles.',nFol:'Nouveaux abonnés',nFolS:'« Mirtillo#7781 a commencé à te suivre »',nLike:'J’aime',nLikeS:'« NovaQueen#5512 a aimé ton succès »',nDig:'Résumé',nDigS:'Regroupe les j’aime : « 5 personnes ont aimé… »',
      blT:'Joueurs bloqués',blS:'Les joueurs bloqués ne voient pas ton profil, ne peuvent pas te suivre ni aimer tes succès. Ils ne reçoivent aucun avis.',blNone:'Aucun joueur bloqué.',
      digest:'{a} et {n} autres ont aimé « {x} »',vetOf:'Vitrine'},
    de:{blockedOk:'{n} ist blockiert.',asinoT:'Hat bei Erfolgen geschummelt: den Esel vergibt das Fanfara-Team nach einer Prüfung',medal1:'Gold',medal2:'Silber',medal3:'Bronze',seaName:'Saison {n} · {a}–{b} {y}',digest1:'und 1 weiteren Person gefällt «{x}»',follow:'Folgen',following:'Gefolgt',followBack:'Zurückfolgen',followers:'Follower',followingN:'folgt',likesN:'erhaltene Likes',worldN:'weltweit',
      mutual:'Ihr folgt euch gegenseitig · Freunde',followsYou:'Folgt dir',private:'Privates Profil',privT:'Dieses Profil ist privat',privS:'{n} zeigt das Profil nicht.',
      friOnlyT:'Nur für Freunde sichtbar',friOnlyS:'{n} zeigt das Profil nur Steam-Freunden und Leuten, die sich gegenseitig folgen.',
      tAct:'Letzte Aktivität',tLast:'Letzte Erfolge',tSeg:'Folgt',tFol:'Follower',tColl:'Sammlung',
      st100:'Spiele auf 100 %',stAch:'Erfolge',stRare:'Am seltensten',stRank:'Rangliste',rankS:'weltweit',noRank:'nicht in der Weltrangliste',stCommon:'Gemeinsam',commonS:'gemeinsame Spiele auf 100 %',
      you:'du: {n}',recent:'unter den letzten Erfolgen',
      vet:'Vitrine',vetS:'Bis zu 4 Spiele auf 100 % oder seltene Erfolge',vetEdit:'Vitrine bearbeiten',vetEmpty:'Die Vitrine ist leer.',vetAdd:'Hinzufügen',vetDone:'Fertig',vetPickG:'Spiele auf 100 %',vetPickA:'Deine Erfolge',vetSearch:'Erfolg oder Spiel suchen',vetAllG:'Alle Spiele',vetShown:'{n} Erfolge · die seltensten zuerst',vetMore:'Die ersten {n} werden gezeigt: Suche, um weitere zu finden.',vetLoad:'Deine Erfolge werden geladen…',vetFull:'Die Vitrine hat schon 4 Plätze belegt.',
      completed:'Abgeschlossen am {d}',ofPlayers:'{p} der Spieler',
      prefs:'Meine Vorlieben',prefsO:'Vorlieben',prefFan:'Fanfare: {n}',prefTheme:'Design: {n}',
      badges:'Abzeichen',pioneer:'Pionier',bPerf:'{n} Spiele auf 100 %',bLikes:'{n} Likes',seasons:'Saisons (bald)',
      whoSees:'Wer dich sieht',vProf:'Profil',vWorld:'Weltrangliste',vColl:'Sammlung',yes:'Ja',no:'Nein',visible:'Sichtbar',hidden:'Verborgen',privacyLink:'Privatsphäre und Konto →',
      pub:'Öffentlich',fri:'Nur Freunde',pri:'Privat',
      noAct:'Keine Erfolge in den letzten 14 Tagen.',actHidden:'Die Erfolge dieses Profils sind nicht sichtbar.',
      noPeople:'Noch niemand hier.',likeT:'Gefällt mir',likers1:'{a} gefällt das',likersN:'{a} und {n} weiteren gefällt das',
      ach:'hat einen Erfolg freigeschaltet',perfect:'hat ein Spiel auf 100 % abgeschlossen',milestone:'hat {n} Spiele auf 100 % erreicht',nth:'Das {n}. Spiel auf 100 %',
      followedYou:'folgt dir jetzt',likedA:'gefällt «{a}»',likedP:'gefällt deine 100 % in {g}',likedM:'gefällt dein Meilenstein von {n} Spielen auf 100 %',
      steamOpen:'Steam-Profil öffnen',report:'Profil melden',block:'{n} blockieren',unblock:'Entsperren',blockQ:'{n} blockieren? Die Person sieht dein Profil nicht mehr, kann dir nicht folgen und nichts liken, und ihr folgt euch nicht mehr. Sie wird nicht benachrichtigt.',blockGo:'Blockieren',
      reportT:'Warum meldest du {n}?',rName:'Beleidigender Name',rAvatar:'Unpassender Avatar',rSpam:'Spam oder Missbrauch',rOther:'Anderes',reportGo:'Meldung senden',reportOk:'Danke: Die Meldung ist beim Fanfara-Team angekommen.',
      browse:'Album durchblättern',browseO:'Album von {n} durchblättern',compare:'Mit meinem vergleichen',browseS:'Das ganze Album mit den Büchern und allen Karten: dasselbe wie im Menü Sammlung.',browseSO:'Blättere die Bücher Karte für Karte durch oder vergleiche sie mit deinen.',
      lvlN:'Sammlerstufe',lvlShort:'Stufe',collLvl:'Sammler Stufe {n}',collCards:'{n} Karten',collSync:'aktualisiert am {d}',collNone:'Die Sammlung wurde noch nicht hochgeladen: Das passiert von selbst nach der Synchronisierung, wenn «Meine Sammlung teilen» in den Einstellungen an ist.',collHidden:'Die Sammlung dieses Profils ist nicht sichtbar.',
      cmpT:'Im Vergleich mit dir',cmpBoth:'gemeinsame Spiele auf 100 %',cmpTheirs:'Spiele auf 100 %, die du nicht hast',cmpMine:'deiner Spiele auf 100 %, die die Person nicht hat',shelfT:'Spiele auf 100 %',shelfMore:'+{n} weitere',rareT:'Die seltensten Erfolge der letzten Zeit',rareTMine:'Deine seltensten Erfolge der letzten Zeit',
      edit:'Profil bearbeiten',privacy:'Privatsphäre und Konto',back:'Zurück',toMe:'Dein Profil',
      err:'Laden nicht möglich. Prüfe deine Verbindung und versuche es erneut.',retry:'Erneut versuchen',notFound:'Profil nicht gefunden: Vielleicht wurde es gelöscht, oder du kannst es nicht sehen.',limit:'Zu viele Aktionen heute: Versuch es morgen erneut.',
      now:'gerade eben',min:'vor {n} Min.',h1:'vor 1 Stunde',h:'vor {n} Stunden',y:'gestern',d:'vor {n} Tagen',
      actT:'Aktivität',actS:'Die Erfolge der Leute, denen du folgst.',fAll:'Alles',fFri:'Nur Freunde',fPerf:'Nur 100 %',
      notesT:'Benachrichtigungen',notesNone:'Noch keine Benachrichtigungen.',notesSet:'Wähle, welche Benachrichtigungen du bekommst →',
      sugT:'Leute zum Folgen',sugS:'Steam-Freunde, die Fanfara nutzen, und die Spitze der Rangliste.',whySteam:'Steam-Freund',whyTop:'Spitze der Rangliste',
      findT:'Spieler suchen',findPh:'Name oder Name#1234',findNone:'Kein Spieler mit diesem Namen.',findGo:'Suchen',
      feedEmptyT:'Noch nichts hier',feedEmptyS:'Folge jemandem, um seine Erfolge zu sehen: Leute zum Folgen findest du rechts oder in der Rangliste.',more:'Mehr anzeigen',
      needT:'Die Aktivität ist für Spieler mit einem Fanfara-Profil',needS:'Erstelle dein Profil mit «Mit Steam anmelden»: Es ist kostenlos und freiwillig. Dein Passwort gibst du nur auf der Steam-Website ein.',needBtn:'Profil erstellen',
      nT:'Benachrichtigungen',nS:'Sie erscheinen in der Aktivität: Die rote Zahl bei «Aktivität» zeigt, wie viele neu sind.',nFol:'Neue Follower',nFolS:'«Mirtillo#7781 folgt dir jetzt»',nLike:'Likes',nLikeS:'«NovaQueen#5512 gefällt dein Erfolg»',nDig:'Zusammenfassung',nDigS:'Fasst Likes zusammen: «5 Leuten gefällt…»',
      blT:'Blockierte Spieler',blS:'Blockierte Spieler sehen dein Profil nicht, können dir nicht folgen und nichts liken. Sie werden nicht benachrichtigt.',blNone:'Keine blockierten Spieler.',
      digest:'{a} und {n} weiteren gefällt «{x}»',vetOf:'Vitrine'},
    es:{blockedOk:'{n} está bloqueado.',asinoT:'Hizo trampa con los logros: el burro lo pone el equipo de Fanfara tras una revisión',medal1:'Oro',medal2:'Plata',medal3:'Bronce',seaName:'Temporada {n} · {a}–{b} {y}',digest1:'y otra persona dieron me gusta a «{x}»',follow:'Seguir',following:'Siguiendo',followBack:'Seguir también',followers:'seguidores',followingN:'siguiendo',likesN:'me gusta recibidos',worldN:'en el mundo',
      mutual:'Os seguís mutuamente · Amigos',followsYou:'Te sigue',private:'Perfil privado',privT:'Este perfil es privado',privS:'{n} eligió no mostrar su perfil.',
      friOnlyT:'Visible solo para amigos',friOnlyS:'{n} muestra el perfil solo a amigos de Steam y a quienes se siguen mutuamente.',
      tAct:'Actividad reciente',tLast:'Últimos logros',tSeg:'Siguiendo',tFol:'Seguidores',tColl:'Colección',
      st100:'Juegos al 100 %',stAch:'Logros',stRare:'El más raro',stRank:'Clasificación',rankS:'en el mundo',noRank:'fuera de la clasificación mundial',stCommon:'En común',commonS:'juegos al 100 % en común contigo',
      you:'tú: {n}',recent:'entre los logros recientes',
      vet:'Vitrina',vetS:'Hasta 4 juegos al 100 % o logros raros',vetEdit:'Editar vitrina',vetEmpty:'La vitrina está vacía.',vetAdd:'Añadir',vetDone:'Listo',vetPickG:'Juegos al 100 %',vetPickA:'Tus logros',vetSearch:'Busca un logro o un juego',vetAllG:'Todos los juegos',vetShown:'{n} logros · los más raros primero',vetMore:'Se muestran los primeros {n}: busca para encontrar otros.',vetLoad:'Cargando tus logros…',vetFull:'La vitrina ya tiene 4 elementos.',
      completed:'Completado el {d}',ofPlayers:'{p} de los jugadores',
      prefs:'Mis preferencias',prefsO:'Sus preferencias',prefFan:'Fanfarria: {n}',prefTheme:'Tema: {n}',
      badges:'Insignias',pioneer:'Pionero',bPerf:'{n} juegos al 100 %',bLikes:'{n} me gusta',seasons:'Temporadas (pronto)',
      whoSees:'Quién te ve',vProf:'Perfil',vWorld:'Clasificación mundial',vColl:'Colección',yes:'Sí',no:'No',visible:'Visible',hidden:'Oculta',privacyLink:'Privacidad y cuenta →',
      pub:'Público',fri:'Solo amigos',pri:'Privado',
      noAct:'Ningún logro en los últimos 14 días.',actHidden:'Los logros de este perfil no son visibles.',
      noPeople:'Todavía no hay nadie.',likeT:'Me gusta',likers1:'Le gusta a {a}',likersN:'Les gusta a {a} y {n} más',
      ach:'desbloqueó un logro',perfect:'completó un juego al 100 %',milestone:'alcanzó {n} juegos al 100 %',nth:'Su juego n.º {n} al 100 %',
      followedYou:'empezó a seguirte',likedA:'dio me gusta a «{a}»',likedP:'dio me gusta a tu 100 % en {g}',likedM:'dio me gusta a tu hito de {n} juegos al 100 %',
      steamOpen:'Abrir perfil de Steam',report:'Denunciar perfil',block:'Bloquear a {n}',unblock:'Desbloquear',blockQ:'¿Bloquear a {n}? No verá tu perfil, no podrá seguirte ni darte me gusta, y dejaréis de seguiros. No recibe ningún aviso.',blockGo:'Bloquear',
      reportT:'¿Por qué denuncias a {n}?',rName:'Nombre ofensivo',rAvatar:'Avatar inapropiado',rSpam:'Spam o abuso',rOther:'Otro',reportGo:'Enviar denuncia',reportOk:'Gracias: la denuncia ha llegado al equipo de Fanfara.',
      browse:'Hojear el álbum',browseO:'Hojear el álbum de {n}',compare:'Comparar con el mío',browseS:'El álbum completo con los libros y todas las cartas: el mismo del menú Colección.',browseSO:'Hojea sus libros carta por carta, o compáralos con los tuyos.',
      lvlN:'nivel de colección',lvlShort:'Nv.',collLvl:'coleccionista de nivel {n}',collCards:'{n} cartas',collSync:'actualizada el {d}',collNone:'La colección aún no se ha subido: se sube sola tras la sincronización, si «Compartir mi colección» está activado en Ajustes.',collHidden:'La colección de este perfil no es visible.',
      cmpT:'Comparado contigo',cmpBoth:'juegos al 100 % en común',cmpTheirs:'de sus juegos al 100 % que tú no tienes',cmpMine:'de tus juegos al 100 % que no tiene',shelfT:'Juegos al 100 %',shelfMore:'+{n} más',rareT:'Sus logros recientes más raros',rareTMine:'Tus logros recientes más raros',
      edit:'Editar perfil',privacy:'Privacidad y cuenta',back:'Atrás',toMe:'Tu perfil',
      err:'No se pudo cargar. Revisa tu conexión e inténtalo de nuevo.',retry:'Reintentar',notFound:'Perfil no encontrado: quizá se eliminó, o no puedes verlo.',limit:'Demasiadas acciones hoy: inténtalo mañana.',
      now:'ahora',min:'hace {n} min',h1:'hace 1 hora',h:'hace {n} horas',y:'ayer',d:'hace {n} días',
      actT:'Actividad',actS:'Los logros de las personas que sigues.',fAll:'Todo',fFri:'Solo amigos',fPerf:'Solo 100 %',
      notesT:'Notificaciones',notesNone:'Todavía no hay notificaciones.',notesSet:'Elige qué notificaciones recibir →',
      sugT:'Personas para seguir',sugS:'Amigos de Steam que usan Fanfara y los primeros de la clasificación.',whySteam:'Amigo de Steam',whyTop:'Entre los primeros',
      findT:'Buscar un jugador',findPh:'Nombre o Nombre#1234',findNone:'Ningún jugador con este nombre.',findGo:'Buscar',
      feedEmptyT:'Todavía nada por aquí',feedEmptyS:'Sigue a alguien para ver sus logros: encontrarás a quién seguir a la derecha o en la Clasificación.',more:'Mostrar más',
      needT:'La Actividad es para quien tiene un perfil Fanfara',needS:'Crea tu perfil con «Iniciar sesión con Steam»: es gratis y opcional. La contraseña la escribes solo en la web de Steam.',needBtn:'Crear perfil',
      nT:'Notificaciones',nS:'Llegan a la Actividad: el número rojo en «Actividad» te dice cuántas son nuevas.',nFol:'Nuevos seguidores',nFolS:'«Mirtillo#7781 empezó a seguirte»',nLike:'Me gusta',nLikeS:'«NovaQueen#5512 dio me gusta a tu logro»',nDig:'Resumen',nDigS:'Agrupa los me gusta: «5 personas dieron me gusta…»',
      blT:'Jugadores bloqueados',blS:'Los jugadores bloqueados no ven tu perfil, no pueden seguirte ni darte me gusta. No reciben ningún aviso.',blNone:'Ningún jugador bloqueado.',
      digest:'{a} y {n} más dieron me gusta a «{x}»',vetOf:'Vitrina'}
  };

  var P='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var I={
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    userplus:'<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
    check:'<path d="M20 6 9 17l-5-5"/>', plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M18 6 6 18M6 6l12 12"/>',
    dots:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    ban:'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    steam:'<circle cx="12" cy="12" r="10"/><circle cx="15.5" cy="9.5" r="2.5"/><path d="m2.5 14 6 2.5M8.5 16.5a2.5 2.5 0 1 0 4.5-1.8l2.5-2.7"/>',
    book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    cmp:'<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
    trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    eye:'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    spark:'<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
    back:'<path d="M15 18l-6-6 6-6"/>', search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    medal:'<circle cx="12" cy="15" r="6"/><path d="M8.5 9.5 6 2h4l2 5 2-5h4l-2.5 7.5"/>', palette:'<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2.3a1.7 1.7 0 0 0-1.2 2.9c.3.3.5.7.5 1.2 0 1-.9 1.9-3 1.9z"/><circle cx="7.5" cy="10.5" r="1.3"/><circle cx="11" cy="6.8" r="1.3"/><circle cx="16" cy="8" r="1.3"/>'
  };
  function ic(n){ return P+(I[n]||'')+'</svg>'; }

  // the temporary Fanfara avatars f:0…f:11 (same drawing as profilo.html)
  var GL=['<path d="M6 30h10l14-9v22l-14-9H6z"/><path d="M30 26c4 0 6 2 6 6s-2 6-6 6M16 34l3 9h5l-2-9"/>','<path d="m24 6 5.5 11.2 12.3 1.8-8.9 8.7 2.1 12.3L24 34.2 13 40l2.1-12.3-8.9-8.7 12.3-1.8z"/>','<path d="M24 6c6 8 12 12 12 22a12 12 0 0 1-24 0c0-6 3-9 5-12 1 4 3 6 5 6-1-6 0-11 2-16z"/>','<path d="M8 36h32l3-20-10 8-9-14-9 14-10-8z"/><path d="M8 42h32"/>','<path d="M24 6 39 11v12c0 10-7 16-15 19-8-3-15-9-15-19V11z"/><path d="m17 24 5 5 9-10"/>','<path d="M24 5c7 5 10 13 10 22l-5 7H19l-5-7c0-9 3-17 10-22z"/><circle cx="24" cy="20" r="4"/><path d="M19 34l-6 8M29 34l6 8M24 34v9"/>','<path d="M24 42V22M24 30c-9 0-14-6-14-16 10 0 14 6 14 16zM24 24c0-9 5-14 14-14 0 9-5 14-14 14z"/>','<path d="M14 8h20l8 12-18 22L6 20z"/><path d="M6 20h36M18 8l6 34 6-34M14 8l4 12M34 8l-4 12"/>','<rect x="6" y="16" width="36" height="20" rx="10"/><path d="M15 22v8M11 26h8"/><circle cx="31" cy="24" r="1.6"/><circle cx="35" cy="28" r="1.6"/>','<path d="M27 4 10 28h13l-3 16 18-26H25z"/>','<path d="M36 30A15 15 0 1 1 22 8a12 12 0 0 0 14 22z"/><path d="m34 8 1.2 2.8L38 12l-2.8 1.2L34 16l-1.2-2.8L30 12l2.8-1.2z"/>','<path d="M4 28c5 0 5-5 10-5s5 5 10 5 5-5 10-5 5 5 10 5M4 37c5 0 5-5 10-5s5 5 10 5 5-5 10-5 5 5 10 5"/><circle cx="33" cy="12" r="5"/>'];
  var GC=[['#ffb24a','#e2541f'],['#7a5cff','#2b1f7a'],['#ff6a3d','#8a1a1a'],['#ffd34d','#c27a00'],['#3fa9ff','#173d8a'],['#9a7bff','#3a1f6e'],['#6ee07a','#1e7a3a'],['#4fe3d6','#13706a'],['#ff6fb0','#7a1f55'],['#ffe14d','#b06b00'],['#8aa4ff','#252e66'],['#35c7ff','#0b4f77']];
  var gid=0;
  function fanSvg(i){ var c=GC[i%GC.length], id='sg'+(gid++);
    return '<svg viewBox="0 0 48 48"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient></defs><rect width="48" height="48" fill="url(#'+id+')"/><circle cx="40" cy="6" r="16" fill="rgba(255,255,255,.12)"/><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity=".95">'+GL[i%GL.length]+'</g></svg>'; }
  function cap(appid){ var fa=window.FAN_ART&&window.FAN_ART[appid]; return (fa&&fa.cap)||'https://cdn.cloudflare.steamstatic.com/steam/apps/'+appid+'/library_600x900.jpg'; }
  function hdr(appid){ var fa=window.FAN_ART&&window.FAN_ART[appid]; return (fa&&fa.header)||'https://cdn.cloudflare.steamstatic.com/steam/apps/'+appid+'/header.jpg'; }
  // 0.9.0: the character avatars a:1…a:9 (picture + short looping video). Order = code number; new ones go at the end.
  var CHARS=[
    ['cavaliera',{it:'Cavaliera',en:'Knight',fr:'Chevalière',de:'Ritterin',es:'Caballera'}],
    ['draghetto',{it:'Draghetto',en:'Little dragon',fr:'Petit dragon',de:'Drächlein',es:'Dragoncito'}],
    ['robot',{it:'Robot',en:'Robot',fr:'Robot',de:'Roboter',es:'Robot'}],
    ['ninja',{it:'Ninja',en:'Ninja',fr:'Ninja',de:'Ninja',es:'Ninja'}],
    ['maga',{it:'Maga',en:'Mage',fr:'Magicienne',de:'Magierin',es:'Maga'}],
    ['astronauta',{it:'Astronauta',en:'Astronaut',fr:'Astronaute',de:'Astronautin',es:'Astronauta'}],
    ['volpespirito',{it:'Volpe spirito',en:'Spirit fox',fr:'Renard esprit',de:'Geisterfuchs',es:'Zorro espíritu'}],
    ['slime',{it:'Slime',en:'Slime',fr:'Slime',de:'Schleimi',es:'Slime'}],
    ['gattocyber',{it:'Gatto cyber',en:'Cyber cat',fr:'Chat cyber',de:'Cyberkatze',es:'Gato cíber'}],
    // 0.10.0: seven more (always add at the end: a:N is the position in this list)
    ['piratadeicieli',{it:'Pirata dei cieli',en:'Sky pirate',fr:'Pirate du ciel',de:'Himmelspirat',es:'Pirata del cielo'}],
    ['monacodelvento',{it:'Monaco del vento',en:'Wind monk',fr:'Moine du vent',de:'Windmönch',es:'Monje del viento'}],
    ['mercantegoblin',{it:'Mercante goblin',en:'Goblin merchant',fr:'Marchand gobelin',de:'Goblin-Händler',es:'Mercader goblin'}],
    ['cavalieredellaluna',{it:'Cavaliere lunare',en:'Lunar knight',fr:'Chevalier lunaire',de:'Mondritter',es:'Caballero lunar'}],
    ['bardoelettrico',{it:'Bardo elettrico',en:'Electric bard',fr:'Barde électrique',de:'E-Barde',es:'Bardo eléctrico'}],
    ['pistoleradeldeserto',{it:'Pistolera del deserto',en:'Desert gunslinger',fr:'Pistolera du désert',de:'Wüstenschützin',es:'Pistolera del desierto'}],
    ['samurai',{it:'Samurai',en:'Samurai',fr:'Samouraï',de:'Samurai',es:'Samurái'}]
  ];
  function charOf(code){ var m=/^a:(\d{1,2})$/.exec(code||''); return m && CHARS[+m[1]-1] ? CHARS[+m[1]-1][0] : ''; }
  // live: the video plays by itself in a loop (profile header); otherwise it plays while the mouse is over it
  function charHtml(k, live){
    if(live && canMove()) return '<video src="vid/avatar/'+k+'.webm" poster="img/avatar/'+k+'.webp" autoplay loop muted playsinline></video>';
    return '<img src="img/avatar/'+k+'.webp" alt="" loading="lazy" data-vid="'+k+'">';
  }
  function canMove(){ try{ if(matchMedia('(prefers-reduced-motion: reduce)').matches) return false; }catch(e){} return !(window.FanTheme && FanTheme.fx==='off'); }
  function avInner(code, live){ var ch=charOf(code); if(ch) return charHtml(ch, live);
    var m=/^g:(\d+)$/.exec(code||''); if(m) return '<img src="'+cap(m[1])+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\''+hdr(m[1])+'\'">';
    var f=/^f:(\d+)$/.exec(code||''); return fanSvg(f? +f[1] : 0); }
  function av(code, cls){ return '<span class="sav '+(cls||'')+'">'+avInner(code)+'</span>'; }
  // mouse over a character picture: its video plays on top of it; mouse away: back to the picture
  document.addEventListener('mouseover', function(e){ var im=e.target.closest && e.target.closest('img[data-vid]'); if(!im || im.dataset.on || !canMove()) return;
    var box=im.parentNode, v=document.createElement('video'); v.src='vid/avatar/'+im.dataset.vid+'.webm'; v.muted=true; v.loop=true; v.playsInline=true; v.className='fan-avv';
    im.dataset.on='1'; if(getComputedStyle(box).position==='static') box.style.position='relative'; box.appendChild(v);
    var p=v.play(); if(p && p.catch) p.catch(function(){});
    function off(ev){ if(ev && box.contains(ev.relatedTarget)) return; box.removeEventListener('mouseout', off); v.remove(); delete im.dataset.on; }
    box.addEventListener('mouseout', off); }, true);

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function fmt(s,o){ return String(s).replace(/\{(\w+)\}/g,function(_,k){ return o[k]!=null?o[k]:''; }); }
  function lang(){ var m=location.search.match(/[?&]lang=([a-z]{2})/), l=(m&&m[1])||document.documentElement.lang||'it'; return SS[l]?l:'en'; }
  function T(){ return SS[FanUI.lang]||SS.en; }
  function ago(ts){ var s=T(), d=Math.max(0, Date.now()/1000-ts);
    if(d<90) return s.now; if(d<3600) return fmt(s.min,{n:Math.round(d/60)}); if(d<5400) return s.h1; if(d<86400) return fmt(s.h,{n:Math.round(d/3600)});
    if(d<172800) return s.y; if(d<86400*30) return fmt(s.d,{n:Math.floor(d/86400)});
    try{ return new Date(ts*1000).toLocaleDateString(FanUI.lang,{day:'numeric',month:'short',year:'numeric'}); }catch(e){ return ''; } }
  function date(ts){ try{ return new Date(ts*1000).toLocaleDateString(FanUI.lang,{day:'numeric',month:'long',year:'numeric'}); }catch(e){ return ''; } }
  var RN={it:['Comune','Non comune','Raro','Epico','Leggendario'],en:['Common','Uncommon','Rare','Epic','Legendary'],fr:['Commun','Peu commun','Rare','Épique','Légendaire'],de:['Gewöhnlich','Ungewöhnlich','Selten','Episch','Legendär'],es:['Común','Poco común','Raro','Épico','Legendario']};
  var RC=['var(--common,#8A93A6)','var(--uncommon,#4ac46a)','var(--rare,#4C8DFF)','var(--epic,#B078FF)','var(--legendary,#F5C242)'];
  function tier(p){ if(p==null) return 0; return p<=1?4: p<=5?3: p<=10?2: p<=40?1: 0; }
  function rar(p){ var t=tier(p); return { t:t, c:RC[t], n:(RN[FanUI.lang]||RN.en)[t] }; }
  function pct(p){ if(p==null) return ''; var v=p<1? p.toFixed(1): p<10? p.toFixed(1): Math.round(p); return String(v).replace('.', FanUI.lang==='en'?'.':',')+'%'; }
  function achIcon(e){ var r=rar(e.pct);
    if(e.icon) return '<span class="sai" style="--r:'+r.c+'"><img src="https://shared.fastly.steamstatic.com/community_assets/images/apps/'+(+e.appid)+'/'+esc(e.icon)+'" alt="" loading="lazy" onerror="this.remove()"></span>';
    return '<span class="sai" style="--r:'+r.c+'">'+ic('trophy')+'</span>'; }
  function tag(p){ return esc(p.name)+'<span class="scode">#'+esc(p.code)+'</span>'+asino(p); }
  // 0.10.0: the donkey next to the name of a confirmed cheater, and the season medals
  function asino(p){ return p && p.asino ? '<img class="sasino" src="img/asino/asino-32.png" alt="" title="'+esc(T().asinoT)+'">' : ''; }
  var MEDF={1:'oro',2:'argento',3:'bronzo'};
  function medal(place, big){ return MEDF[place] ? '<img class="smed'+(big?' big':'')+'" src="img/medaglie/'+MEDF[place]+'-'+(big?128:48)+'.png" alt="">' : ''; }
  // Season n: January–June (odd) or July–December (even), from 2027
  function seasonInfo(id){ var y=2027+Math.floor((id-1)/2), h=((id-1)%2)+1, m=function(i){ try{ var s=new Date(2027,i,15).toLocaleDateString(FanUI.lang,{month:'long'}); return s.charAt(0).toUpperCase()+s.slice(1); }catch(e){ return String(i+1); } };
    return { id:id, year:y, half:h, from:m(h===1?0:6), to:m(h===1?5:11) }; }
  function seasonName(id){ var i=seasonInfo(id); return fmt(T().seaName,{n:id,a:i.from,b:i.to,y:i.year}); }
  function medals(list){ return (list||[]).slice(-3).map(function(m){ return '<span title="'+esc(T()['medal'+m.place]+' · '+seasonName(m.season))+'">'+medal(m.place)+'</span>'; }).join(''); }

  /* ---- reusable rows ---- */
  // a person with a «Segui» button (own row: no button)
  function person(p, opts){ opts=opts||{}; var s=T();
    var sub=opts.sub!=null? opts.sub : (p.perfect!=null? fmt(s.bPerf,{n:p.perfect}) : '');
    var btn = p.self ? '' : '<button class="sbtn sm '+(p.following?'on':'pri')+'" data-follow="'+esc(p.id)+'" data-on="'+(p.following?0:1)+'">'+(p.following? ic('check')+s.following : ic('plus')+s.follow)+'</button>';
    return '<div class="sperson" data-open="'+esc(p.id)+'">'+av(p.avatar)+'<div class="spt"><b>'+tag(p)+'</b><small>'+esc(sub)+'</small></div>'+(opts.noBtn?'':btn)+'</div>'; }
  // the «mi piace» button and the faces of who liked it
  function likeBox(e, own){ var s=T(), lk=e.likers||[];
    var b= own ? '<span class="slike static" title="'+esc(s.likeT)+'">'+ic('heart')+'<span>'+(e.likes||0)+'</span></span>'
               : '<button class="slike'+(e.liked?' on':'')+'" data-like="'+e.ev+'" title="'+esc(s.likeT)+'">'+ic('heart')+'<span>'+(e.likes||0)+'</span></button>';
    var who = lk.length ? '<span class="slikers"><span class="sst">'+lk.map(function(x){ return av(x.avatar); }).join('')+'</span>'+esc(fmt((e.likes>lk.length?s.likersN:s.likers1),{a:lk.map(function(x){return x.name;}).slice(0,2).join(', '),n:Math.max(0,(e.likes||0)-Math.min(2,lk.length))}))+'</span>' : '';
    return b+who; }
  // one unlock in a list (profile tab)
  function eventRow(e, own){ var s=T(), r=rar(e.pct);
    if(e.k==='perfect') return '<div class="sun perfect"><span class="spg" style="background-image:url(\''+hdr(e.appid)+'\')"><i>100%</i></span><div class="sut"><b>'+esc(e.game)+'</b><small>'+esc(s.perfect.charAt(0).toUpperCase()+s.perfect.slice(1))+(e.n?' · '+fmt(s.nth,{n:e.n}):'')+'</small><small class="sfaint">'+ago(e.ts)+'</small></div><div class="slk">'+likeBox(e,own)+'</div></div>';
    if(e.k==='milestone') return '<div class="sun"><span class="sai" style="--r:var(--legendary,#F5C242)">'+ic('medal')+'</span><div class="sut"><b>'+esc(fmt(s.milestone,{n:e.n}))+'</b><small class="sfaint">'+ago(e.ts)+'</small></div><div class="slk">'+likeBox(e,own)+'</div></div>';
    return '<div class="sun" style="--r:'+r.c+'">'+achIcon(e)+'<div class="sut"><b>'+esc(e.name)+'</b><small>'+esc(e.desc||'')+'</small><small class="sfaint">'+esc(e.game)+(e.game?' · ':'')+ago(e.ts)+'</small></div>'+
      (e.pct!=null?'<div class="srar" style="color:'+r.c+'">'+pct(e.pct)+'<small>'+esc(r.n)+'</small></div>':'')+'<div class="slk">'+likeBox(e,own)+'</div></div>'; }

  var CSS=
    '.sav{display:block;flex:0 0 auto;width:44px;height:44px;border-radius:12px;overflow:hidden;background:var(--panel-2)} .sav svg,.sav img,.sav video{width:100%;height:100%;display:block;object-fit:cover}'+
    'video.fan-avv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;border-radius:inherit}'+
    '.scode{color:var(--faint);font-weight:600}'+
    '.sasino{width:20px;height:20px;vertical-align:-4px;margin-left:6px;border-radius:50%;cursor:help} .smed{width:20px;height:20px;vertical-align:-4px;margin-left:3px} .smed.big{width:64px;height:64px;margin:0}'+
    '.sbtn{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--line);background:var(--panel-2);color:var(--fg);border-radius:11px;padding:9px 14px;font:700 calc(13px*var(--fs,1)) var(--display);white-space:nowrap;transition:.15s}'+
    '.sbtn svg{width:15px;height:15px} .sbtn.sm{padding:7px 11px;font-size:calc(12px*var(--fs,1));border-radius:10px} .sbtn.pri{background:var(--acc);color:var(--on-acc,#1a1205);border-color:transparent} .sbtn.on{color:var(--ok,#4ac46a);border-color:color-mix(in srgb,var(--ok,#4ac46a) 45%,var(--line))}'+
    '.sbtn:hover{filter:brightness(1.06)} .sbtn[disabled]{opacity:.5;cursor:default}'+
    '.sperson{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:13px;background:var(--panel-2);border:1px solid var(--line);cursor:pointer;min-width:0;transition:border-color .15s} .sperson:hover{border-color:color-mix(in srgb,var(--acc) 45%,var(--line))}'+
    '.sperson .spt{flex:1;min-width:0} .sperson b{display:block;font:700 calc(14px*var(--fs,1)) var(--display);white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .sperson small{display:block;color:var(--muted);font-size:calc(12px*var(--fs,1));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.speople{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:9px}'+
    '.sun{display:flex;align-items:center;gap:13px;padding:11px 12px;border-radius:13px;background:var(--panel-2);border:1px solid var(--line);margin-bottom:8px;border-left:3px solid var(--r,var(--line))}'+
    '.sai{width:46px;height:46px;flex:0 0 auto;border-radius:11px;display:grid;place-items:center;overflow:hidden;background:color-mix(in srgb,var(--r) 18%,var(--panel));color:var(--r);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--r) 55%,transparent)} .sai img{width:100%;height:100%;object-fit:cover} .sai svg{width:24px;height:24px}'+
    '.sut{flex:1;min-width:0} .sut b{display:block;font:700 calc(14.5px*var(--fs,1)) var(--display)} .sut small{display:block;color:var(--muted);font-size:calc(12.5px*var(--fs,1));line-height:1.35} .sfaint{color:var(--faint)!important}'+
    '.srar{text-align:right;font:800 calc(16px*var(--fs,1)) var(--display);flex:0 0 auto} .srar small{display:block;font:700 calc(10px*var(--fs,1)) var(--display);letter-spacing:.08em;text-transform:uppercase}'+
    '.slk{display:flex;align-items:center;gap:8px;flex:0 0 auto}'+
    '.slike{cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:99px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font:700 calc(12.5px*var(--fs,1)) var(--display);transition:.15s} .slike svg{width:16px;height:16px} .slike:hover{color:#ff5c8f;border-color:color-mix(in srgb,#ff5c8f 50%,var(--line))}'+
    '.slike.on{color:#ff5c8f;border-color:color-mix(in srgb,#ff5c8f 55%,var(--line));background:color-mix(in srgb,#ff5c8f 10%,var(--panel))} .slike.on svg{fill:#ff5c8f} .slike.static{cursor:default} .slike.pop svg{animation:spop .35s}'+
    '@keyframes spop{50%{transform:scale(1.35)}}'+
    '.slikers{display:inline-flex;align-items:center;gap:7px;font-size:calc(12px*var(--fs,1));color:var(--muted)} .sst{display:inline-flex} .sst .sav{width:22px;height:22px;border-radius:7px;margin-left:-6px;box-shadow:0 0 0 2px var(--panel)} .sst .sav:first-child{margin-left:0}'+
    '.spg{width:92px;height:43px;flex:0 0 auto;border-radius:9px;background:#000 center/cover;position:relative} .spg i{position:absolute;right:-5px;top:-6px;font:800 calc(9.5px*var(--fs,1)) var(--display);font-style:normal;padding:2px 6px;border-radius:6px;background:linear-gradient(135deg,#ffe28a,#f0b72f);color:#2a1d00}'+
    '.sun.perfect{--r:var(--legendary,#F5C242)}'+
    '.sempty{padding:26px 18px;text-align:center;color:var(--muted);font-size:calc(13.5px*var(--fs,1))}'+
    '.serr{padding:16px 18px;border-radius:13px;background:color-mix(in srgb,var(--bad,#ff6b6b) 10%,var(--panel-2));border:1px solid color-mix(in srgb,var(--bad,#ff6b6b) 35%,var(--line));color:var(--fg);font-size:calc(13.5px*var(--fs,1));display:flex;gap:12px;align-items:center}'+
    '.serr svg{width:22px;height:22px;flex:none;color:var(--bad,#ff6b6b)}'+   /* 1/1/2027: the error icon was drawn huge on the Profile */
    '.sload{display:grid;gap:8px} .sload i{display:block;height:64px;border-radius:13px;background:linear-gradient(90deg,var(--panel-2),color-mix(in srgb,var(--panel-2) 60%,var(--panel)),var(--panel-2));background-size:200% 100%;animation:sshim 1.2s linear infinite} @keyframes sshim{to{background-position:-200% 0}}'+
    '.stoast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:999;padding:11px 16px;border-radius:12px;background:var(--panel);border:1px solid var(--line);box-shadow:0 16px 40px -12px rgba(0,0,0,.6);font:600 calc(13.5px*var(--fs,1)) var(--body);color:var(--fg);animation:fade .25s}';

  var FanUI={ SS:SS, lang:lang(), T:T, ic:ic, av:av, avInner:avInner, CHARS:CHARS, charOf:charOf, canMove:canMove, tag:tag, esc:esc, fmt:fmt, ago:ago, date:date, rar:rar, pct:pct, achIcon:achIcon, cap:cap, hdr:hdr,
    person:person, likeBox:likeBox, eventRow:eventRow, asino:asino, medal:medal, medals:medals, seasonName:seasonName, seasonInfo:seasonInfo,
    setLang:function(l){ if(SS[l]) FanUI.lang=l; },
    toast:function(msg){ var d=document.createElement('div'); d.className='stoast'; d.textContent=msg; document.body.appendChild(d); setTimeout(function(){ d.remove(); },2600); },
    // open a profile (mine when id is empty)
    openProfile:function(id){ location.href='profilo.html?'+(id?'id='+encodeURIComponent(id)+'&':'')+'lang='+FanUI.lang+(window.FanTheme?'&theme='+FanTheme.id:''); },
    // follow / unfollow: updates every button for that person on the page
    follow:function(id, on){
      return FanSocial.call('POST','/s/follow',{id:id,on:!!on}).then(function(r){
        if(r && r.ok){ document.querySelectorAll('[data-follow="'+id+'"]').forEach(function(b){ var f=!!r.following, s=T(); b.dataset.on=f?0:1; b.className=b.className.replace(/\b(on|pri)\b/g,'').trim()+' '+(f?'on':'pri'); b.innerHTML=f? ic('check')+s.following : ic('plus')+s.follow; }); }
        else if(r && r.error==='limit') FanUI.toast(T().limit);
        return r; });
    },
    like:function(btn){
      var ev=+btn.dataset.like, on=!btn.classList.contains('on');
      btn.classList.toggle('on',on); btn.classList.add('pop'); setTimeout(function(){ btn.classList.remove('pop'); },400);
      var n=btn.querySelector('span'); n.textContent=Math.max(0,(+n.textContent||0)+(on?1:-1));
      return FanSocial.call('POST','/s/like',{ev:ev,on:on}).then(function(r){
        if(r && r.ok){ n.textContent=r.likes; btn.classList.toggle('on',!!r.liked); }
        else { btn.classList.toggle('on',!on); n.textContent=Math.max(0,(+n.textContent||0)+(on?-1:1)); if(r && r.error==='limit') FanUI.toast(T().limit); }
        return r; });
    }
  };
  window.FanUI=FanUI;
  var st=document.createElement('style'); st.id='fan-social-css'; st.textContent=CSS; (document.head||document.documentElement).appendChild(st);
})();
