/* Fanfara — illustrated guide: the tours (scenes = one screenshot each, steps = what to look at / press).
   tools/guide-shots/make.js opens each page with sample data (theme Fanfara, 5 languages), takes the screenshot,
   measures where each step's element is and writes src/web/guide/tours.js + src/web/guide/img/<lang>/<scene>.webp.
   sel = CSS selector of the element to point at (the first visible match). */
module.exports = {
  home: [
    { shot: 'home', url: 'home.html?noshell=1&home=1', steps: [
      { sel: '.fnav', t: { it: 'Il menu: da qui passi a ogni sezione di Fanfara, da qualunque pagina.', en: 'The menu: from here you reach every section of Fanfara, from any page.', fr: 'Le menu : d’ici tu vas dans chaque section de Fanfara, depuis n’importe quelle page.', de: 'Das Menü: von hier erreichst du jeden Bereich von Fanfara, von jeder Seite aus.', es: 'El menú: desde aquí vas a cada sección de Fanfara, desde cualquier página.' } },
      { sel: '#cambia', t: { it: '«Cambia fanfara»: scegli come appare la notifica quando sblocchi un obiettivo.', en: '«Change fanfare»: choose how the notification looks when you unlock an achievement.', fr: '«Changer de fanfare» : choisis l’apparence de la notification quand tu débloques un succès.', de: '«Fanfare ändern»: wähle, wie die Benachrichtigung beim Freischalten aussieht.', es: '«Cambiar fanfarria»: elige cómo se ve la notificación al desbloquear un logro.' } },
      { sel: '#prova', t: { it: '«Prova»: la vedi subito sullo schermo.', en: '«Test»: see it on screen right away.', fr: '«Essayer» : tu la vois tout de suite à l’écran.', de: '«Testen»: du siehst sie sofort auf dem Bildschirm.', es: '«Probar»: la ves enseguida en la pantalla.' } },
      { sel: '#ths', t: { it: 'Il tema: cambia l’aspetto di tutta l’app con un clic.', en: 'The theme: change the look of the whole app with one click.', fr: 'Le thème : change l’apparence de toute l’appli en un clic.', de: 'Das Design: ändere das Aussehen der ganzen App mit einem Klick.', es: 'El tema: cambia el aspecto de toda la app con un clic.' } },
      { sel: '#bell', t: { it: 'La campanella: amici al 100%, nuove versioni e novità.', en: 'The bell: friends at 100%, new versions and what’s new.', fr: 'La cloche : amis à 100 %, nouvelles versions et nouveautés.', de: 'Die Glocke: Freunde mit 100 %, neue Versionen und Neuigkeiten.', es: 'La campana: amigos al 100 %, nuevas versiones y novedades.' } }
    ] }
  ],
  style: [
    { shot: 'fanfare', url: 'settings.html?noshell=1&view=fan', steps: [
      { sel: '.styles .st', t: { it: 'Clicca uno stile per sceglierlo: l’anteprima a destra si aggiorna.', en: 'Click a style to pick it: the preview on the right updates.', fr: 'Clique sur un style pour le choisir : l’aperçu à droite se met à jour.', de: 'Klick auf einen Stil, um ihn zu wählen: die Vorschau rechts ändert sich.', es: 'Haz clic en un estilo para elegirlo: la vista previa de la derecha se actualiza.' } },
      { sel: '#q', t: { it: 'Cerca uno stile per nome, o scegli una categoria.', en: 'Search a style by name, or pick a category.', fr: 'Cherche un style par son nom, ou choisis une catégorie.', de: 'Such einen Stil nach Namen oder wähle eine Kategorie.', es: 'Busca un estilo por nombre o elige una categoría.' } },
      { sel: '#screen', t: { it: 'Dove compare sullo schermo.', en: 'Where it appears on screen.', fr: 'Où elle apparaît à l’écran.', de: 'Wo sie auf dem Bildschirm erscheint.', es: 'Dónde aparece en la pantalla.' } },
      { sel: '#nszSeg', t: { it: 'Quanto è grande, e sotto quanto dura e il volume.', en: 'How big it is, and below how long it lasts and the volume.', fr: 'Sa taille, et en dessous sa durée et le volume.', de: 'Wie groß sie ist, darunter Dauer und Lautstärke.', es: 'Su tamaño y, debajo, cuánto dura y el volumen.' } },
      { sel: '#pvScreen', t: { it: '«Prova sullo schermo»: la vedi dal vero. Tutto si salva da solo.', en: '«Try on screen»: see it for real. Everything saves by itself.', fr: '«Essayer à l’écran» : tu la vois en vrai. Tout s’enregistre tout seul.', de: '«Auf dem Bildschirm testen»: du siehst sie echt. Alles speichert sich selbst.', es: '«Probar en pantalla»: la ves de verdad. Todo se guarda solo.' } }
    ] }
  ],
  theme: [
    { shot: 'temi', url: 'settings.html?noshell=1&view=tem', steps: [
      { sel: '.thc', t: { it: 'Clicca un tema: cambiano l’app e il libro della Collezione.', en: 'Click a theme: the app and the Collection book change.', fr: 'Clique sur un thème : l’appli et le livre de la Collection changent.', de: 'Klick auf ein Design: App und Sammlungsbuch ändern sich.', es: 'Haz clic en un tema: cambian la app y el libro de la Colección.' } },
      { sel: '#thFx', t: { it: 'Sfondo animato: Pieno, Leggero o Spento.', en: 'Animated background: Full, Light or Off.', fr: 'Fond animé : Plein, Léger ou Éteint.', de: 'Animierter Hintergrund: Voll, Leicht oder Aus.', es: 'Fondo animado: Completo, Ligero o Apagado.' } },
      { sel: '#szSeg', t: { it: 'Quanto sono grandi i libri nella Collezione.', en: 'How big the books are in the Collection.', fr: 'La taille des livres dans la Collection.', de: 'Wie groß die Bücher in der Sammlung sind.', es: 'Qué tamaño tienen los libros en la Colección.' } }
    ] }
  ],
  hunter: [
    { shot: 'hunter', url: 'hunter.html?noshell=1', game: true, steps: [
      { sel: '.fnav a[data-k="hunt"]', t: { it: 'Apri Hunter dal menu.', en: 'Open Hunter from the menu.', fr: 'Ouvre Hunter depuis le menu.', de: 'Öffne Hunter im Menü.', es: 'Abre Hunter desde el menú.' } },
      { sel: '#alist .ach', t: { it: 'Scegli un obiettivo: in cima quelli che ti mancano.', en: 'Pick an achievement: the ones you are missing come first.', fr: 'Choisis un succès : ceux qui te manquent sont en haut.', de: 'Wähle einen Erfolg: die fehlenden stehen oben.', es: 'Elige un logro: arriba los que te faltan.' } },
      { sel: '#det .tabs', t: { it: '«Consigli» di chi l’ha sbloccato, o «Discussione» con chi ha il gioco.', en: '«Tips» from people who unlocked it, or «Discussion» with people who own the game.', fr: '«Conseils» de ceux qui l’ont débloqué, ou «Discussion» avec ceux qui ont le jeu.', de: '«Tipps» von denen, die ihn haben, oder «Diskussion» mit allen, die das Spiel haben.', es: '«Consejos» de quien lo desbloqueó, o «Debate» con quien tiene el juego.' } },
      { sel: '#det .msg.best', t: { it: 'Il consiglio più utile sta in cima.', en: 'The most useful tip is on top.', fr: 'Le conseil le plus utile est en haut.', de: 'Der hilfreichste Tipp steht oben.', es: 'El consejo más útil está arriba.' } },
      { sel: '#det [data-vote]', t: { it: '«Utile»: vota i consigli che ti hanno aiutato.', en: '«Useful»: vote for the tips that helped you.', fr: '«Utile» : vote pour les conseils qui t’ont aidé.', de: '«Hilfreich»: stimme für Tipps, die dir geholfen haben.', es: '«Útil»: vota los consejos que te ayudaron.' } }
    ] },
    { shot: 'hunter-gruppo', url: 'hunter.html?noshell=1', game: true, talk: true, steps: [
      { sel: '#det [data-cm="msg"]', t: { it: 'Scrivi un messaggio per chiedere aiuto.', en: 'Write a message to ask for help.', fr: 'Écris un message pour demander de l’aide.', de: 'Schreib eine Nachricht, um um Hilfe zu bitten.', es: 'Escribe un mensaje para pedir ayuda.' } },
      { sel: '#det [data-cm="grp"]', t: { it: '«Cerco gruppo»: per gli obiettivi online, adesso o in un giorno e un’ora.', en: '«Looking for group»: for online achievements, now or on a day and time.', fr: '«Cherche groupe» : pour les succès en ligne, maintenant ou à un jour et une heure.', de: '«Suche Gruppe»: für Online-Erfolge, jetzt oder an Tag und Uhrzeit.', es: '«Busco grupo»: para los logros online, ahora o en un día y una hora.' } },
      { sel: '#det .grpc', t: { it: 'La richiesta: quando, quante persone servono, chi c’è già.', en: 'The request: when, how many people are needed, who is in.', fr: 'La demande : quand, combien de personnes, qui est déjà là.', de: 'Die Anfrage: wann, wie viele gebraucht werden, wer dabei ist.', es: 'La petición: cuándo, cuántas personas hacen falta, quién está.' } },
      { sel: '#det [data-seat]', t: { it: '«Ci sto»: prendi un posto. Chi ha scritto lo vede in Attività.', en: '«Count me in»: take a seat. The author sees it in Activity.', fr: '«Je viens» : prends une place. L’auteur le voit dans son Activité.', de: '«Bin dabei»: nimm einen Platz. Der Autor sieht es in seiner Aktivität.', es: '«Me apunto»: coge un sitio. Quien la escribió lo ve en Actividad.' } }
    ] },
    { shot: 'hunter-pannello', url: 'hunter.html?noshell=1&panel=1', game: true, panel: true, steps: [
      { sel: '#pKey', t: { it: 'Mentre giochi premi Ctrl+F1: il pannello si apre sopra il gioco.', en: 'While you play press Ctrl+F1: the panel opens over the game.', fr: 'Pendant que tu joues, appuie sur Ctrl+F1 : le panneau s’ouvre par-dessus le jeu.', de: 'Drück beim Spielen Strg+F1: das Panel öffnet sich über dem Spiel.', es: 'Mientras juegas pulsa Ctrl+F1: el panel se abre sobre el juego.' } },
      { sel: '#alist .ach', t: { it: 'Clicca un obiettivo (o ↑ ↓ e Invio) per leggere i consigli.', en: 'Click an achievement (or ↑ ↓ and Enter) to read the tips.', fr: 'Clique sur un succès (ou ↑ ↓ et Entrée) pour lire les conseils.', de: 'Klick auf einen Erfolg (oder ↑ ↓ und Enter), um die Tipps zu lesen.', es: 'Haz clic en un logro (o ↑ ↓ e Intro) para leer los consejos.' } },
      { sel: '#pX', t: { it: '✕ o Esc (o di nuovo Ctrl+F1) e torni a giocare.', en: '✕ or Esc (or Ctrl+F1 again) and you are back in the game.', fr: '✕ ou Échap (ou Ctrl+F1 à nouveau) et tu reprends le jeu.', de: '✕ oder Esc (oder wieder Strg+F1) und du spielst weiter.', es: '✕ o Esc (o Ctrl+F1 otra vez) y vuelves a jugar.' } }
    ] }
  ]
};
