# Fanfara online service (Cloudflare Worker)

> 🇮🇹 Riassunto in italiano [in fondo alla pagina](#-in-breve-italiano).

A small Worker that gives Fanfara everything it needs online **without shipping a Steam Web API key
inside the public app**:

- a **read-only Steam proxy** to import a player's achievement history;
- the **100%-completion leaderboards** (Friends and World);
- **friends' collections**;
- **feedback** and the **showcase** (card posts on the Fanfara Discord).

The app only ever sends a **SteamID** (a public identifier). The Steam key and the Discord webhooks are
**Cloudflare secrets**, never in the code. Everything runs on Cloudflare's **free tier** (one Worker +
one D1 database, no cron job).

Live pop-ups are 100% local: they keep working even if the Worker is offline.

---

## One-time setup

### 1. Steam Web API key (personal, free)
Go to <https://steamcommunity.com/dev/apikey>, sign in with **your personal** Steam account and
register a key (any domain, e.g. `localhost`). Keep it private.

### 2. Cloudflare tool
```bash
npm install -g wrangler
wrangler login
```

### 3. Database (D1)
```bash
wrangler d1 create fanfara-lb
```
Copy the printed `database_id` into [`wrangler.toml`](wrangler.toml), then create the tables with
[`schema.sql`](schema.sql):
```bash
wrangler d1 execute fanfara-lb --file=schema.sql --remote
```
(The Worker also creates `collections`, `feedback` and `shares` by itself if they are missing.)

### 4. Deploy and add the secrets
```bash
wrangler deploy
wrangler secret put STEAM_KEY                  # the Steam Web API key
wrangler secret put DISCORD_WEBHOOK            # optional: feedback → a private Discord channel
wrangler secret put DISCORD_SHOWCASE_WEBHOOK   # optional: "Post to showcase" → the showcase channel
wrangler secret put ADMIN_KEY                  # 0.10.0: a long random key for the /admin/ tools (at least 16 characters)
wrangler secret put ANTICHEAT                  # 0.10.0: optional, the numbers of the anti-cheat checks as JSON
wrangler secret put GEMINI_KEY                 # 0.12: Google AI Studio key for Hunter «Ask the AI» (project account, never the work one)
```
Paste each value when asked — never in a file, never in chat.

The GitHub release announcement uses a separate **repository secret**, `DISCORD_RELEASE_WEBHOOK`
(Settings → Secrets and variables → Actions).

### 5. Point Fanfara at it
The Worker URL goes in Fanfara's `config.json` as `SyncProxyUrl`.

---

## Endpoints

All `steamid` values are 17-digit SteamID64s; anything else is refused.

### Steam proxy
| Endpoint | Returns |
|---|---|
| `GET /owned?steamid=` | `{ ok, private, count, games:[{ appid, name, playtime }] }` |
| `GET /ach?steamid=&appid=&l=` | `{ ok, appid, game, total, unlocked, achievements:[{ api, name, desc, unlock, percent, icon }] }` — or `private:true` when Steam hides the profile's achievements, or `nostats` / `why` when a game has none |

Good answers are cached for up to an hour; "private" answers are never cached, so a player who fixes their
privacy sees the change right away.

### Leaderboards
Scores (**games completed 100%**, with total achievements as tie-breaker) are **computed by each
player's own Fanfara** and registered here; names and avatars are refreshed from Steam.

| Endpoint | What it does |
|---|---|
| `GET /art?appids=1,2,3` | Picture addresses (hero, header, capsule) of up to 50 games, from Steam's public store service — newer games keep them in hashed folders (0.6.1, cached a week; no SteamID needed) |
| `GET /lb/submit?steamid=&perfect=&total=` | Registers / refreshes your score (used by the Friends board) |
| `POST /lb/submit?steamid=&perfect=&total=` | Same, with body `{ games:[[appid, name, lastUnlock], …] }`: the games at 100%, used for the «friends at 100%» notifications (0.6.0; stored in `scores.perf`, column added automatically) |
| `GET /lb/join?steamid=&perfect=&total=` | Also shows you on the public **World** board |
| `GET /lb/leave?steamid=` | Removes you from the World board (friends still see you) |
| `GET /lb/world?steamid=&limit=` | `{ ok, you:{ rank, perfect, total }, top:[…] }` |
| `GET /lb/friends?steamid=` | Your Steam friends who use Fanfara, ranked, with `steamid`, `cards` (shared collection size) and `perf` (their games at 100%, 0.6.0); `friendsPrivate:true` if your friends list is private |
| `GET /lb/friends-ach?steamid=&appid=` | Which of your Fanfara friends unlocked achievements in a game, and when (back of a card) |

### Friends' collections
| Endpoint | What it does |
|---|---|
| `POST /coll/put` `{ steamid, cards, data }` | Stores your collection: compact JSON → gzip → base64 (≈150 KB for 1,700 cards; max 3,000,000 characters; at most one upload a minute) |
| `POST /coll/del` `{ steamid }` | Deletes it (sharing turned off) |
| `GET /coll/get?steamid=&friend=` | A friend's collection with their name and avatar — **only if you are Steam friends**; otherwise `notfriend`, `friendsPrivate` or `none` |

### Feedback and showcase
| Endpoint | What it does |
|---|---|
| `POST /feedback` | Stores a feedback and forwards it to `DISCORD_WEBHOOK`; max 10 a day per player |
| `POST /share` | Checks on Steam that the achievement is really yours, then posts the card to `DISCORD_SHOWCASE_WEBHOOK`; max 10 a day, no duplicates |

### Seasons (0.10.0)
Two seasons a year, January–June and July–December (Italian time); Season 1 = January–June 2027. A season's
score is the number of games completed 100% inside it, with **at least 10 achievements**, each one
**checked by the Worker with Steam** (not taken from the app). Games unlocked in a burst or finished with
almost no time played are set aside; two of them make the account «suspected» (out of the World board and
the seasons). Only Giacomo can confirm a cheater by hand (`cheat=2`, shown with a donkey). The thresholds
are in the secret `ANTICHEAT`, not in the code.

| Endpoint | What it does |
|---|---|
| `GET /s/season[?id=]` (signed in) | The season, players, top 50 with medals, collector level (`lvl`, if the collection is visible) and weekly move (`mv`), my place and weekly change, my rival and how many games I need, the player chasing me when I lead (`chaser`), friends in the race (`friends`: people I follow and Steam friends, no blocked ones) and the news of the week (`news`: biggest climb, latest 100%, leader) |
| `GET /s/h/lbls?apps=1.2.3` (signed in) | 0.13 «Progressi»: Hunter labels (`lbl`: ⚠️ `mis`, 🌐 `onl`, 👥 `coop`, ⏳ `lng` → `ok` confirmed by 3 players or `ai` proposed) and difficulty (`dif`: average and votes, from 3 votes) of up to 30 games at once; no new AI checks |
| `GET /s/hof` (signed in) | Closed seasons with their podium, and my medals |
| `GET /admin/flags`, `GET /admin/podium?season=`, `POST /admin/cheat`, `POST /admin/game` | Header `x-admin-key` = the secret `ADMIN_KEY`: suspected accounts, the top 10 to check before the medals, set or remove the donkey, let a set-aside game count |

### 0.12 Hunter «Ask the AI» (Google Gemini)
| Endpoint | What it does |
|---|---|
| `POST /s/h/ask` {appid, api, lang} (signed in) | The AI answer for that achievement in that language: saved one (instant) or asked to Gemini. English base first (with Google search if allowed), other languages translated from it. 10 new questions per player per day; `busy` + `retry` seconds when Gemini is at its per-minute limit |
| `POST /s/h/aivote` {appid, api, lang, v \| rep} (signed in) | 👍 1 / 👎 -1 / 0, or a report. 3 reports, or ≥4 👎 and twice the 👍, throw the answer away (the English one takes every language with it) |
| `GET /s/h/aistat` (moderators) | Searches this month and the cap, plain calls and translations today, answers saved and served |

Variables (Settings → Variables and secrets): `GEMINI_KEY` (secret, required); `GEMINI_GROUND=1` only with a paid
(prepaid) Gemini account, to use «Grounding with Google Search»; `GEMINI_CAP` searches per month (default 4500, under
Google's 5,000 free ones); `GEMINI_MODEL` / `GEMINI_MODEL2` to change the models (default `gemini-flash-latest`,
then `gemini-flash-lite-latest`). Tables `h_ai`, `h_ai_votes`, `h_ai_reps`, `h_ai_use` are created by themselves.
Gemini receives only the English game and achievement name from Steam, never player data.

### 0.12 Hunter labels (⚠️ missable · 🌐 online · 👥 co-op · ⏳ long + difficulty 1–5)
| Endpoint | What it does |
|---|---|
| `GET /s/h/game` | Now also `lbl` {api: {k: 'ok' \| 'ai'}}, `dif` {api: [average, votes]}, `scan` ('' \| wip \| ok \| none \| err), `scanDue` and `scanWhy` (why the last check failed) |
| `POST /s/h/scan` {appid} | **The one AI check per game** (Gemini + Google search on the whole achievement list), asked by the page when `scanDue` and run inside this request: it can take a minute or more, longer than the ~30 s Cloudflare gives to background work (the app waits up to 150 s). Returns the new `lbl`/`dif`/`scan` |
| `GET /s/h/ach` | Now also `lbl` {k: {mis: {y, n, my, ai, st}…}, dif: {avg, n, my}} for «Com'è questo obiettivo?» |
| `POST /s/h/lbl` {appid, api, k, v} | Yes 1 / No -1 / 0 on a label (anyone signed in). A label shows after 3 Yes and more Yes than No; an AI one shows dashed until then and goes away with 3 No (more No than Yes) |
| `POST /s/h/dif` {appid, api, v} | Difficulty 1–5 (0 = remove), only if the player unlocked it (checked on Steam). Shown after 3 votes |
| `POST /s/h/pins` {appid, game, items:[{api, name}]} | 0.13: the player's pinned achievements of one game (whole list, up to 5; table `h_pins`). A **new** tip (not an edit) on a pinned achievement creates an `h_tip` note for whoever pinned it (not the author, not who blocked them), ref {appid, api, name, game} |
| `GET /s/h/guides` | 0.13 «Guida»: top 5 tip writers by 👍 received on visible tips (positive part only; list remembered 10 min) and the viewer's rank. The profile gets `guide` and tip authors get `who.guide` |
| `GET /s/h/community?shelf=` | 0.13 Community: weekly anonymous totals, remembered 10 min: `play` (events `ach` in 7 days by appid: hunters, unlocks, `now` = unlocks in the last 45 min), `talk` (tips + messages in 7 days), `hard` (lowest average completion from `h_own`, ≥2 players, totals from the Steam schema), `tips` = tip counts for the appids in `shelf` (not saved) |
| `POST /s/live` {appid, game} | 0.13 «In gioco ora»: heartbeat every 3 min while playing, only if `show.live` (off by default); appid 0 or switch off = row deleted. Table `h_live` (one row per account, fresh for 330 s, no history). Visible in `/s/h/community` (`live`), `/s/h/game` (`live`, `liveN` without you) and the profile (`playing`) to whoever sees the full profile (public / friends), never private or blocked |
| `GET /s/h/miss?appid=` | For the app at game start: `total` missable achievements known and `left` (the ones this player still has to do). Runs the game check first if it is due |

The game check sends the list in pieces of 40 achievements, all at the same time (one long call made Gemini think
for over 100 s and was cut with a 524), each with a small thinking budget and 60 s per model before trying the lighter one.
Each piece counts as a Google search (`g:` month, under `GEMINI_CAP`) and has its own daily cap `SCAN_DAY`
(default 150); it needs `GEMINI_GROUND=1`. A failed check is tried again after 15 minutes (3 times), then after 7 days;
the hourly Cron Trigger also finishes up to 3 checks per hour that were cut off.
An «Ask the AI» answer whose «! » line says missable / online / co-op also proposes that label. Tables `h_lbl`,
`h_dif`, `h_scan` are created by themselves.

**Cron Trigger:** in Cloudflare → the Worker → Settings → Triggers → Cron Triggers, add `0 * * * *`
(every hour). It saves the weekly positions (for the ▲▼ arrows) and, after the last day of a season,
checks the top 10 again with Steam and gives gold, silver and bronze.

### Health
`GET /health` → `{ ok:true, service:"fanfara-steam", leaderboard:true }`

## Privacy
- Only **public** Steam data is read. The profile's **Game details** must be Public for Steam to
  return achievements (a Steam rule, independent of the key).
- The **World** board shows a player only after an explicit join; leaving removes them from it.
- The **Friends** board and **collections** are returned only to the player's Steam friends; this
  needs the requester's friends list to be public.
- Feedback and showcase rate limits use an anonymous hash, not the SteamID itself.

## Notes
- Rotate the key: `wrangler secret put STEAM_KEY` again.
- Look inside the database:
  `wrangler d1 execute fanfara-lb --remote --command "SELECT COUNT(*) FROM collections"`.

---

## 🇮🇹 In breve (italiano)

- È il piccolo servizio online di Fanfara su **Cloudflare** (piano gratuito, un Worker e un database
  D1): legge da Steam i dati **pubblici** con una chiave che resta segreta, tiene le classifiche
  Amici e Mondiale, le collezioni degli amici, i feedback e la bacheca su Discord.
- L'app invia solo lo **SteamID** (pubblico). Chiave Steam e webhook di Discord sono **segreti di
  Cloudflare** (`STEAM_KEY`, `DISCORD_WEBHOOK`, `DISCORD_SHOWCASE_WEBHOOK`); l'annuncio delle
  versioni usa il segreto di GitHub `DISCORD_RELEASE_WEBHOOK`. Mai nel codice, mai in chat.
- I punteggi sono **calcolati da ogni Fanfara sul proprio PC** e registrati qui. Dalla 0.10.0 i giochi
  delle **stagioni** li controlla invece il Worker direttamente con Steam, e un **Cron** ogni ora salva le
  posizioni della settimana e chiude le stagioni (vedi «Seasons» sopra). Segreti nuovi: `ADMIN_KEY` e,
  se vuoi, `ANTICHEAT`.
- La collezione di un giocatore si legge **solo se siete amici su Steam**; spegnendo la condivisione
  viene cancellata. La classifica Mondiale mostra solo chi entra.
- Le notifiche dal vivo sono tutte locali: funzionano anche se il servizio è spento.

**0.13 leagues:** when a season closes every player on the board gets a row in `leagues (account, season, league, score)` — league 0 Bronze (0–2 games at 100%), 1 Silver (3–6), 2 Gold (7–11), 3 Platinum (12–17), 4 Diamond (18–29), 5 Mythic (30+). `GET /s/profile` returns them as `leagues` (badges); deleting the account deletes them.
