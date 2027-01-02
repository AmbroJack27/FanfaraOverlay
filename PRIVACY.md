# Fanfara — Privacy policy

*Last updated: December 2026 (Fanfara 0.11.0)* · [Italiano](PRIVACY.it.md)

Fanfara is a free, open-source hobby project. This page explains, in plain words, which data Fanfara
uses, where it goes and how you control it. The code of everything described here is public in this
repository (the app in `src/`, the online service in `proxy/worker.js`).

## In short
- **Fanfara works without an account.** Notifications, History and Collection stay on your PC.
- The **Fanfara profile is optional.** You create it with «Sign in with Steam» on Steam's own page:
  Fanfara never sees your Steam password, it only receives your **public SteamID**.
- Nothing is sold, there is no advertising and no tracking.
- You can **download** everything the online service keeps about you and **delete** it at any time.

## What stays only on your PC
In `%AppData%\Fanfara` and next to the app:
- your achievement history and collection (`history.json`, `games.json`);
- your settings (`config.json`), the bell's notifications (`notifications.json`, `friends-perf.json`);
- if you have a profile: the sign-in token, **encrypted by Windows** for your user only (`account.dat`),
  a copy of your public profile (`account.json`) and the backup state (`backup-state.json`);
- **Hunter counters** (0.13): Fanfara *reads* Steam's own statistics files on your PC (`Steam\appcache\stats`) to show
  how far you are in an achievement; it never changes them and sends nothing. Your pinned achievements, bells and
  manual counters are kept in `config.json`.

## What goes online, and why
Fanfara's online part is a small service on **Cloudflare** (Workers and a D1 database). It keeps the
Steam Web API key secret, so you never need one.

| Data | When | Why | Who can see it |
|---|---|---|---|
| Your **SteamID** (public) | Always, to read your achievements | To read your **public** Steam data (achievements, games, rarity). Steam's answers are kept in a cache for up to one hour, nothing else | Nobody |
| Score: games at 100%, total achievements, which games are at 100% | When your score is sent | Leaderboards and «friends at 100%» notifications | According to your profile and privacy choices |
| A light copy of your **collection** | After a sync, if «Share my collection» is on | Friends' collections and the album on your profile | According to your privacy; deleted when you turn sharing off |
| **Fanfara profile**: SteamID, name#code, avatar, privacy choices, showcase, preferences shown on the profile (fanfare, theme), creation date, «Pioneer» badge | If you create a profile | Your profile, leaderboards, social features | Others see only what your privacy allows (Public / Friends only / Private) |
| **Social**: who you follow, your blocks, your likes, your unlocks and 100%s of the **last 14 days** (at most 300), your notifications | If you use them | Follow, likes, Activity | Your follows and unlocks are visible according to your privacy; blocks and notifications only to you |
| **Seasons** (from 1 January 2027): for each game you complete 100% during a season, the service asks Steam for its achievements (with their unlock times) and your play time, and keeps when the 100% happened, how many achievements the game has and whether it counts (or why it was set aside); a weekly snapshot of your season rank; medals won; a «suspected» or «donkey» mark set by the checks or by the staff | When your score is sent, with a profile | The season race and its checks against achievement unlockers | The season boards, medals and the donkey are public like the world leaderboard; set-aside games and the reasons are seen only by you and the staff |
| **Settings backup**: app preferences only (fanfare, theme, albums, sounds, language, position, duration, volume) | With a profile | Restore your settings and keep two PCs in step | Only you |
| **Hunter** (0.11): your tips, messages, «Looking for group» requests, votes, «Count me in» and reports, with the game and achievement; whether you own the game and which of its achievements you unlocked (read from Steam, kept about 6 hours) | If you use Hunter | Tips and discussions, checking who may write, moderation | Tips and messages: everyone with a Fanfara profile; votes, reports and what Steam says: nobody (reports: the moderators) |
| **Hunter, «✨ Ask the AI»** (0.12): the AI answers for each achievement and language (text, sources, date), your 👍/👎 and your reports, how many new questions you ask per day | Only when you tap «Ask the AI» | Show the answer to everyone without asking again each time, redo wrong answers, limit use | Answers: every Fanfara profile; votes, reports and counters: no one |
| **Hunter, labels** (0.12): the labels proposed by the AI for each game, your Yes/No votes on each label and your difficulty votes | When you open a game in Hunter (the AI check, once per game) and when you vote | Show labels, filters and the warning about missable achievements | Labels and totals: every Fanfara profile; your votes: no one |
| **Playing now** (0.13, **off** until you turn on «Show what I'm playing» in Privacy and account): the number and name of the game you are playing and since when. Sent every 3 minutes only while a game is running; removed when you close it or turn the switch off; no history | While you play, only with the switch on | Show «Playing now» in Hunter and «Playing …» on your profile to people who can see your profile (public, or friends); never with a private profile or to blocked people | Nobody |
| **Hunter, Community** (0.13): the lists are anonymous weekly totals (how many players, unlocks, messages), never who. For «You own it and never opened it» the app sends the ids of your never-played games only to count their tips; they are not saved | When you open Hunter | Show the lists | Nobody |
| **Hunter, pinned achievements** (0.13): which achievements you pinned (game, achievement and its name in your language) | When you pin or unpin in Hunter | Tell you in Activity when someone writes a new tip there | Nobody |
| Sign-in sessions: a SHA-256 fingerprint of the token, dates | With a profile | To recognise your app | Nobody |
| **Feedback**, **showcase** posts and **reports** | Only when you send them | To improve Fanfara, the Discord showcase, moderation | The Fanfara team (on Discord); your SteamID only as an anonymous hash for feedback |

Fanfara **never** stores your Steam password, the Steam Web API key of the service, payment data, or
things tied to one PC (start with Windows, game fixes, screens).

## Other services involved
- **Steam (Valve)**: sign-in (OpenID) and the source of achievement data, under the
  [Steam Web API Terms of Use](https://steamcommunity.com/dev/apiterms).
- **Cloudflare**: hosts the online service and its database.
- **Google (Gemini API)**: when you tap «✨ Ask the AI» in Hunter, Fanfara's service (not your app) sends Gemini only the **game and achievement name** (taken from Steam, in English), to learn how it is unlocked; and, once per game, the game's **list of achievements** (names and descriptions), to propose the labels (missable, online, co-op, long). No name, SteamID or other data of yours. Without Google search Gemini's free tier is used, where Google may use these questions to improve its products; with Google search, Gemini searches the web and the answer shows its sources. See the [Gemini API Terms](https://ai.google.dev/gemini-api/terms).
- **Discord**: receives feedback, showcase posts and reports you choose to send.
- **GitHub**: Fanfara checks GitHub Releases for new versions and downloads updates from there.

## How long data is kept
- Profile, social data, backup and collection copy: until you change or delete them, or delete your account.
- Activity: only unlocks of the last 14 days are added; at most 300 per player are kept.
- Seasons: games, weekly ranks, medals and marks are kept as the history of the seasons, until you delete your account.
- Hunter: tips and messages until you delete them or your account; what Steam says about your games is refreshed every 6 hours. AI answers stay as long as they are useful (they are redone after many 👎 or reports); your votes and reports are deleted with your account.
- Notifications: removed after about 60 days. Daily anti-spam counters: about 2 days.
- Unfinished sign-ins: 10 minutes. Sign-in sessions: until you sign out of that PC or delete the account.
- Feedback, showcase posts and reports: as long as they are useful to fix problems and moderate.

## Your choices and rights
- **Privacy**: Profile → Privacy and account: Public, Friends only or Private; what to show
  (collection, stats, recent activity, Steam link); whether to appear on the world leaderboard; which
  notifications to receive; blocked players.
- **Download my data**: Profile → Privacy and account → «Your data» saves a file with everything the
  service keeps about you.
- **Delete my account**: same page. It deletes profile, backup, follows, likes, activity, notifications,
  blocks, leaderboard place and collection copy. Fanfara keeps working on your PC without an account.
- **Sign out of this PC** only unlinks that computer.
- Turning off «Share my collection» deletes the online copy of your collection.

## Children
Fanfara follows Steam's rules: use Fanfara only if you are old enough to have your own Steam account.

## Changes
If this policy changes, the new version is published here and mentioned in the release notes.

## Contact
Open an issue on this GitHub repository, or use **Send feedback** inside Fanfara.
