# Fanfara — Informativa sulla privacy

*Ultimo aggiornamento: dicembre 2026 (Fanfara 0.11.0)* · [English](PRIVACY.md)

Fanfara è un progetto amatoriale, gratuito e open source. Questa pagina spiega, in parole semplici,
quali dati usa Fanfara, dove vanno e come li controlli. Il codice di tutto quello che è descritto qui è
pubblico in questo repository (l'app in `src/`, il servizio online in `proxy/worker.js`).

## In breve
- **Fanfara funziona anche senza account.** Notifiche, Cronologia e Collezione restano sul tuo PC.
- Il **profilo Fanfara è facoltativo.** Lo crei con «Accedi con Steam» sulla pagina di Steam: Fanfara
  non vede mai la tua password di Steam, riceve soltanto il tuo **SteamID pubblico**.
- Niente viene venduto, non ci sono pubblicità né tracciamenti.
- Puoi **scaricare** tutto quello che il servizio online conserva su di te e **cancellarlo** quando vuoi.

## Cosa resta solo sul tuo PC
In `%AppData%\Fanfara` e accanto all'app:
- la cronologia degli obiettivi e la collezione (`history.json`, `games.json`);
- le impostazioni (`config.json`), le notifiche della campanella (`notifications.json`, `friends-perf.json`);
- se hai un profilo: il token di accesso, **cifrato da Windows** solo per il tuo utente (`account.dat`),
  una copia del tuo profilo pubblico (`account.json`) e lo stato del backup (`backup-state.json`);
- **contatori di Hunter** (0.13): Fanfara *legge* i file delle statistiche di Steam sul tuo PC (`Steam\appcache\stats`)
  per mostrarti a che punto sei in un obiettivo; non li modifica mai e non manda niente. Gli obiettivi fissati, le
  campanelle e i contatori manuali restano in `config.json`.

## Cosa va online, e perché
La parte online di Fanfara è un piccolo servizio su **Cloudflare** (Workers e un database D1). Tiene
segreta la chiave della Steam Web API, così tu non ne hai mai bisogno.

| Dati | Quando | Perché | Chi li vede |
|---|---|---|---|
| Il tuo **SteamID** (pubblico) | Sempre, per leggere i tuoi obiettivi | Per leggere i tuoi dati Steam **pubblici** (obiettivi, giochi, rarità). Le risposte di Steam restano in una cache al massimo un'ora, nient'altro | Nessuno |
| Punteggio: giochi al 100%, obiettivi totali, quali giochi sono al 100% | Quando viene inviato il punteggio | Classifiche e notifiche «amici al 100%» | Secondo il tuo profilo e le tue scelte di privacy |
| Una copia leggera della tua **collezione** | Dopo una sincronizzazione, se «Condividi la mia collezione» è acceso | Collezioni degli amici e album nel profilo | Secondo la tua privacy; cancellata se spegni la condivisione |
| **Profilo Fanfara**: SteamID, nome#codice, avatar, scelte di privacy, vetrina, preferenze mostrate nel profilo (fanfara, tema), data di creazione, badge «Pioniere» | Se crei il profilo | Il tuo profilo, le classifiche, le funzioni social | Gli altri vedono solo quello che la tua privacy permette (Pubblico / Solo amici / Privato) |
| **Social**: chi segui, chi blocchi, i tuoi mi piace, i tuoi sblocchi e 100% degli **ultimi 14 giorni** (al massimo 300), le tue notifiche | Se li usi | Segui, mi piace, Attività | Seguiti e sblocchi secondo la tua privacy; blocchi e notifiche solo tu |
| **Stagioni** (dal 1° gennaio 2027): per ogni gioco che completi al 100% durante una stagione, il servizio chiede a Steam i suoi obiettivi (con gli orari di sblocco) e il tuo tempo di gioco, e conserva quando è arrivato il 100%, quanti obiettivi ha il gioco e se conta (o perché è stato messo da parte); una fotografia settimanale della tua posizione; le medaglie vinte; il segno di «sospetto» o di «asino» messo dai controlli o dallo staff | Quando viene inviato il punteggio, con il profilo | La gara della stagione e i controlli contro i programmi che sbloccano gli obiettivi | Classifiche della stagione, medaglie e asino sono pubblici come la classifica mondiale; i giochi messi da parte e i motivi li vedi solo tu e lo staff |
| **Backup delle impostazioni**: solo le preferenze dell'app (fanfara, tema, album, suoni, lingua, posizione, durata, volume) | Con il profilo | Ripristinare le impostazioni e tenere allineati due PC | Solo tu |
| **Hunter** (0.11): i tuoi consigli, messaggi, richieste «Cerco gruppo», voti, «Ci sto» e segnalazioni, con il gioco e l'obiettivo; se hai il gioco e quali suoi obiettivi hai sbloccato (letto da Steam, tenuto circa 6 ore) | Se usi Hunter | Consigli e discussioni, controllare chi può scrivere, moderazione | Consigli e messaggi: tutti i profili Fanfara; voti, segnalazioni e quello che dice Steam: nessuno (le segnalazioni: i moderatori) |
| **Hunter, «✨ Chiedi all'IA»** (0.12): le risposte dell'IA per ogni obiettivo e lingua (testo, fonti, data), i tuoi 👍/👎 e le tue segnalazioni, quante domande nuove fai al giorno | Solo quando tocchi «Chiedi all'IA» | Mostrare la risposta a tutti senza richiederla ogni volta, rifare le risposte sbagliate, limitare l'uso | Le risposte: tutti i profili Fanfara; voti, segnalazioni e contatori: nessuno |
| **Hunter, etichette** (0.12): le etichette proposte dall'IA per ogni gioco, i tuoi voti Sì/No sulle etichette e i tuoi voti di difficoltà | Quando apri un gioco in Hunter (il controllo dell'IA, una volta per gioco) e quando voti | Mostrare etichette, filtri e l'avviso degli obiettivi mancabili | Etichette e totali: tutti i profili Fanfara; i tuoi voti: nessuno |
| **In gioco ora** (0.13, **spento** finché non accendi «Mostra a cosa sto giocando» in Privacy e account): numero e nome del gioco a cui stai giocando e da quando. Mandato ogni 3 minuti solo mentre un gioco è aperto; tolto quando lo chiudi o spegni l'interruttore; nessuno storico | Mentre giochi, solo con l'interruttore acceso | Mostrare «In gioco ora» in Hunter e «Sta giocando a …» nel profilo a chi può vedere il tuo profilo (pubblico o amici); mai con il profilo privato né a chi è bloccato | Nessuno |
| **Hunter, Community** (0.13): le liste sono totali anonimi della settimana (quanti giocatori, sblocchi, messaggi), mai chi. Per «Ce l'hai e non l'hai mai aperto» l'app manda i numeri dei tuoi giochi mai giocati solo per contarne i consigli; non vengono salvati | Quando apri Hunter | Mostrare le liste | Nessuno |
| **Hunter, obiettivi fissati** (0.13): quali obiettivi hai fissato (gioco, obiettivo e il suo nome nella tua lingua) | Quando fissi o togli un obiettivo in Hunter | Avvisarti in Attività quando qualcuno ci scrive un consiglio nuovo | Nessuno |
| Sessioni di accesso: un'impronta SHA-256 del token, date | Con il profilo | Riconoscere la tua app | Nessuno |
| **Feedback**, post nella **bacheca** e **segnalazioni** | Solo quando li invii | Migliorare Fanfara, la bacheca su Discord, la moderazione | Chi gestisce Fanfara (su Discord); per il feedback lo SteamID solo come codice anonimo |

Fanfara **non** conserva mai la tua password di Steam, la chiave della Steam Web API del servizio, dati
di pagamento, né le cose legate a un solo PC (avvio con Windows, correzioni per i giochi, schermi).

## Altri servizi coinvolti
- **Steam (Valve)**: l'accesso (OpenID) e la fonte dei dati degli obiettivi, secondo i
  [Termini d'uso della Steam Web API](https://steamcommunity.com/dev/apiterms).
- **Cloudflare**: ospita il servizio online e il suo database.
- **Google (Gemini API)**: quando tocchi «✨ Chiedi all'IA» in Hunter, il servizio di Fanfara (non la tua app) manda a Gemini solo il **nome del gioco e dell'obiettivo** (presi da Steam, in inglese), per sapere come si sblocca; e, una volta per gioco, l'**elenco degli obiettivi** del gioco (nomi e descrizioni), per proporre le etichette (mancabile, online, co-op, lungo). Niente nome, SteamID o altri tuoi dati. Senza la ricerca Google si usa il livello gratuito di Gemini, dove Google può usare queste domande per migliorare i suoi prodotti; con la ricerca Google, Gemini cerca sul web e la risposta mostra le fonti. Vedi i [Termini dell'API di Gemini](https://ai.google.dev/gemini-api/terms).
- **Discord**: riceve feedback, post nella bacheca e segnalazioni che scegli di inviare.
- **GitHub**: Fanfara controlla su GitHub Releases le nuove versioni e scarica da lì gli aggiornamenti.

## Per quanto tempo
- Profilo, dati social, backup e copia della collezione: finché non li cambi o li cancelli, o elimini l'account.
- Attività: si aggiungono solo gli sblocchi degli ultimi 14 giorni; se ne tengono al massimo 300 per giocatore.
- Stagioni: giochi, posizioni settimanali, medaglie e segni restano come storia delle stagioni, finché non elimini l'account.
- Hunter: consigli e messaggi finché non li cancelli tu o elimini l'account; quello che dice Steam sui tuoi giochi si aggiorna ogni 6 ore. Le risposte dell'IA restano finché servono (vengono rifatte se ricevono tanti 👎 o segnalazioni); i tuoi voti e segnalazioni si cancellano con l'account.
- Notifiche: tolte dopo circa 60 giorni. Contatori anti-spam giornalieri: circa 2 giorni.
- Accessi non completati: 10 minuti. Sessioni di accesso: finché non esci da quel PC o elimini l'account.
- Feedback, post nella bacheca e segnalazioni: finché servono a risolvere problemi e a moderare.

## Le tue scelte e i tuoi diritti
- **Privacy**: Profilo → Privacy e account: Pubblico, Solo amici o Privato; cosa mostrare (collezione,
  statistiche, attività recente, link a Steam); se comparire nella classifica mondiale; quali notifiche
  ricevere; utenti bloccati.
- **Scarica i miei dati**: Profilo → Privacy e account → «I tuoi dati» salva un file con tutto quello
  che il servizio conserva su di te.
- **Elimina il mio account**: nella stessa pagina. Cancella profilo, backup, seguiti, mi piace, attività,
  notifiche, blocchi, posto in classifica e copia della collezione. Fanfara continua a funzionare sul tuo
  PC senza account.
- **Esci da questo PC** scollega solo quel computer.
- Spegnere «Condividi la mia collezione» cancella la copia online della collezione.

## Minori
Fanfara segue le regole di Steam: usa Fanfara solo se hai l'età per avere un tuo account Steam.

## Modifiche
Se questa informativa cambia, la nuova versione viene pubblicata qui e indicata nelle note di rilascio.

## Contatti
Apri una issue in questo repository GitHub, oppure usa **Invia feedback** dentro Fanfara.
