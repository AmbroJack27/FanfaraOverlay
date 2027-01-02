// Fanfara Steam proxy + 100%-completion leaderboard (friends who use Fanfara + public world board).
//
// Two jobs:
//
// 1) PROXY: let the Fanfara desktop app rebuild a user's unlocked-achievement history WITHOUT
//    shipping a Steam Web API key inside the (public) app. The key lives here as a server-side
//    secret (STEAM_KEY). Read-only public Steam data only.
//      GET /owned?steamid=                 -> the user's owned games
//      GET /ach?steamid=&appid=&l=         -> unlocked achievements for one game (+ total/unlocked); &all=1 adds `locked` (0.10.1)
//
// 2) LEADERBOARD (ranking by number of games completed 100%). Each Fanfara user computes their OWN
//    score locally (the app already scans all their games) and registers it here — so there is NO
//    per-game server computation and NO Steam rate-limit problem.
//      GET /art?appids=1,2,3                       -> picture addresses of up to 50 games (newer games use hashed folders, 0.6.1)
//      GET /names?appid=&l=                         -> every achievement's name and description in one language (0.7.0: the live
//                                                     notification uses Fanfara's language, not the game's)
//      GET /lb/submit?steamid=&perfect=&total=   -> register/refresh my score (so friends can see me)
//      POST /lb/submit (same query) + body {games:[[appid,name,ts],...]} -> also store my games at 100% (scores.perf, 0.6.0)
//      GET /lb/join?steamid=&perfect=&total=     -> also appear in the PUBLIC world board (opt-in)
//      GET /lb/leave?steamid=                     -> leave the public world board (stay visible to friends)
//      GET /lb/world?steamid=&limit=              -> the public world ranking (+ my rank)
//      GET /lb/friends?steamid=                    -> my Steam friends who use Fanfara, ranked (private to me), with their perf list
//      GET /lb/friends-ach?steamid=&appid=         -> which of those friends unlocked what in ONE game, and when
//
// 3) FEEDBACK from the app's «Send feedback» form.
//      POST /feedback  {kind, text, contact, version, lang, os, log, steamid}
//      Stored in the D1 table `feedback` (created automatically). The SteamID is NOT stored: only a
//      one-way hash of it, used to stop accidental floods (max 10 messages a day per person).
//      Read them in Cloudflare → D1 → your database → Console:  SELECT * FROM feedback ORDER BY id DESC;
//      If the secret DISCORD_WEBHOOK is set, every message is ALSO posted to that (private) Discord
//      channel, with the technical log attached as a .txt file.
//
// 4) SHOWCASE: «Post to the showcase» on a Collection card.
//      POST /share  multipart: meta (JSON: steamid, appid, api, side, lang…) + image (PNG of the card)
//      The achievement is checked on Steam (it must really be unlocked on that profile), then the card
//      is posted to #bacheca-trofei through the secret DISCORD_SHOWCASE_WEBHOOK. Each card can be
//      posted once, max 10 cards a day per person (D1 table `shares`, created automatically; only a
//      one-way hash of the SteamID is stored).
//
// 5) FRIENDS' COLLECTIONS: see a Steam friend's Collection (and compare it with yours).
//      POST /coll/put  {steamid, cards, data}   -> store my collection (data = base64 of the gzipped compact
//                                                 collection, built and compressed by the app; stored as-is)
//      POST /coll/del  {steamid}                -> stop sharing: delete my stored collection
//      GET  /coll/get?steamid=&friend=          -> a friend's collection, ONLY if we are Steam friends
//      D1 table `collections` (created automatically). /lb/friends also tells how many cards each friend has.
//
// 6) ACCOUNTS (0.9.0): «Accedi con Steam» and the Fanfara profile — see the ACCOUNTS section at the end.
//
// A player's score is their number of games completed 100%, with total unlocked achievements as the
// tie-breaker. Names/avatars are public Steam data, fetched here when a score is registered.
//
// Privacy: the world board is public and opt-in only (member=1). The friends board shows a user's
// score only to their own Steam friends who also use Fanfara, and only for users who have registered.

const STEAM = 'https://api.steampowered.com';
const WORLD_DEFAULT = 100;
const WORLD_MAX = 200;

export default {
  // 0.10.0: Cron Trigger (set «0 * * * *» in Cloudflare → Settings → Triggers): weekly positions and season closing
  async scheduled(event, env, ctx) {
    if (!env.DB) return;
    ctx.waitUntil(seasonCron(env).catch(() => {}));
    ctx.waitUntil(lblCron(env).catch(() => {}));   // 0.12: Hunter labels — game checks that were cut off
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/auth/') || url.pathname === '/me' || url.pathname.startsWith('/me/')) {
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      try { return await accountRoute(url, request, env); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname.startsWith('/admin/')) {   // 0.10.0: Giacomo's own tools (key in the secret ADMIN_KEY)
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      try { return await adminRoute(url, request, env, ctx); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname.startsWith('/s/')) {   // 0.9.0: social (follow, likes, activity…)
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      try { return await socialRoute(url, request, env, ctx); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname === '/feedback') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      try { return await feedback(request, env, ctx); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname === '/share/chron') {   // 0.10.1: the «Cronache» of a year, once per year
      if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      if (!env.DISCORD_SHOWCASE_WEBHOOK) return json({ ok: false, error: 'noshowcase' }, 503);
      try { return await shareChron(request, env); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname === '/share') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      if (!env.DISCORD_SHOWCASE_WEBHOOK) return json({ ok: false, error: 'noshowcase' }, 503);
      try { return await share(request, env); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (url.pathname === '/coll/put' || url.pathname === '/coll/del') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
      if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
      try { return url.pathname === '/coll/put' ? await collPut(request, env) : await collDel(request, env); }
      catch (e) { return json({ ok: false, error: 'server' }, 500); }
    }
    if (request.method !== 'GET' && !(request.method === 'POST' && url.pathname === '/lb/submit')) return json({ ok: false, error: 'method' }, 405);

    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ ok: true, service: 'fanfara-steam', leaderboard: !!env.DB }, 200);
    }

    // 0.6.1: where Steam keeps the pictures of newer games (they are no longer at the classic address)
    if (url.pathname === '/art') {
      const ids = [...new Set((url.searchParams.get('appids') || '').split(',').map(x => parseInt(x, 10)).filter(n => n > 0 && n < 100000000))].slice(0, 50);
      if (!ids.length) return json({ ok: false, error: 'appids' }, 400);
      try { return await withCache(request, ctx, () => art(ids)); }
      catch (e) { return json({ ok: false, error: 'steam' }, 502); }
    }

    if (url.pathname === '/names') {
      const appid = url.searchParams.get('appid') || '';
      if (!/^\d{1,8}$/.test(appid)) return json({ ok: false, error: 'appid' }, 400);
      const nl = (url.searchParams.get('l') || 'english').replace(/[^a-z]/gi, '').slice(0, 20) || 'english';
      try { return await withCache(request, ctx, () => names(appid, nl, env)); }
      catch (e) { return json({ ok: false, error: 'steam' }, 502); }
    }

    const steamid = url.searchParams.get('steamid') || '';
    if (!isId(steamid)) return json({ ok: false, error: 'steamid' }, 400);

    const lang = (url.searchParams.get('l') || 'italian').replace(/[^a-z]/gi, '').slice(0, 20) || 'italian';

    try {
      // ---- proxy (history / collection) ----
      if (url.pathname === '/owned') {
        return await withCache(request, ctx, () => owned(steamid, env));
      }
      if (url.pathname === '/ach') {
        const appid = url.searchParams.get('appid') || '';
        if (!/^\d{1,8}$/.test(appid)) return json({ ok: false, error: 'appid' }, 400);
        return await withCache(request, ctx, () => ach(steamid, appid, lang, env, url.searchParams.get('all') === '1'));   // 0.10.1: all=1 → also the locked ones («Progressi › Quasi fatti»)
      }

      if (url.pathname === '/coll/get' || url.pathname.startsWith('/lb/')) {
        const who = (url.pathname === '/lb/world') ? '' : await ownerProblem(request, env, steamid);
        if (who) return json({ ok: false, error: who }, who === 'auth' ? 401 : 403);
      }
      if (url.pathname === '/coll/get') {
        if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
        const friend = url.searchParams.get('friend') || '';
        if (!isId(friend)) return json({ ok: false, error: 'friend' }, 400);
        return await collGet(steamid, friend, env);
      }

      // ---- leaderboard ----
      if (url.pathname.startsWith('/lb/')) {
        if (!env.DB) return json({ ok: false, error: 'nodb' }, 503);
        if (url.pathname === '/lb/submit')  return await lbSubmit(steamid, url, env, request, ctx);
        if (url.pathname === '/lb/join')    return await lbJoin(steamid, url, env);
        if (url.pathname === '/lb/leave')   return await lbLeave(steamid, env);
        if (url.pathname === '/lb/world')   return await lbWorld(steamid, url, env);
        if (url.pathname === '/lb/friends') return await lbFriends(steamid, env, request);
        if (url.pathname === '/lb/friends-ach') {
          const appid = url.searchParams.get('appid') || '';
          if (!/^\d{1,8}$/.test(appid)) return json({ ok: false, error: 'appid' }, 400);
          return await lbFriendsAch(steamid, appid, env);
        }
      }

      return json({ ok: false, error: 'not_found' }, 404);
    } catch (e) {
      return json({ ok: false, error: 'upstream' }, 502);
    }
  }
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function isId(s) { return /^\d{17}$/.test(s); }
function now() { return Math.floor(Date.now() / 1000); }
function clampInt(v, lo, hi) { const n = parseInt(v, 10); if (!Number.isFinite(n)) return 0; return Math.max(lo, Math.min(hi, n)); }

function json(obj, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? ('public, max-age=' + maxAge) : 'no-store'
    }
  });
}

async function withCache(request, ctx, producer) {
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await producer();
  // Only answers marked cacheable (max-age) are stored: a "profile is private" answer must never stick.
  if (res.status === 200 && /max-age=\d+/.test(res.headers.get('cache-control') || '')) ctx.waitUntil(cache.put(request, res.clone()));
  return res;
}

// Picture addresses of up to 50 games, from Steam's public store service (no key needed). Newer games keep their
// artwork under a hashed folder, so the classic .../steam/apps/<appid>/library_hero.jpg answers 404 for them.
// Answer: { ok, art: { <appid>: { hero, header, cap } } } — cached for a week.
async function art(ids) {
  const input = { ids: ids.map(a => ({ appid: a })), context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } };
  const r = await fetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=' + encodeURIComponent(JSON.stringify(input)));
  if (!r.ok) return json({ ok: false, error: 'steam' }, 502);
  const j = await r.json().catch(() => ({}));
  const out = {};
  for (const it of (j && j.response && j.response.store_items) || []) {
    const a = it && it.assets;
    if (!it.appid || !a || !a.asset_url_format) continue;
    const u = f => f ? 'https://shared.akamai.steamstatic.com/store_item_assets/' + a.asset_url_format.replace('${FILENAME}', f) : '';
    out[it.appid] = { hero: u(a.library_hero), header: u(a.header), cap: u(a.library_capsule) };
  }
  return json({ ok: true, art: out }, 200, 604800);
}

// Public persona name + avatar for up to 100 SteamIDs. Returns a map steamid -> {name, avatar}.
async function summaries(ids, env) {
  const map = {};
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100).join(',');
    const u = `${STEAM}/ISteamUser/GetPlayerSummaries/v2/?key=${env.STEAM_KEY}&steamids=${batch}&format=json`;
    const j = await fetch(u).then(r => r.json()).catch(() => ({}));
    const arr = j && j.response && j.response.players;
    if (Array.isArray(arr)) for (const p of arr) map[p.steamid] = { name: p.personaname || '', avatar: p.avatarfull || p.avatarmedium || '' };
  }
  return map;
}

// Public friend list (needs the user's friends list to be public). Returns [] otherwise.
// ---------------------------------------------------------------------------
// feedback
// ---------------------------------------------------------------------------

const FEEDBACK_PER_DAY = 10;
async function sha16(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}
function clip(v, n) { return String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n); }

async function feedback(request, env, ctx) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 64000) return json({ ok: false, error: 'big' }, 413);
  let b;
  try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'json' }, 400); }
  if (!b || typeof b !== 'object') return json({ ok: false, error: 'json' }, 400);

  const kind = ['bug', 'idea', 'other'].includes(b.kind) ? b.kind : 'other';
  const text = clip(b.text, 4000);
  if (text.length < 3) return json({ ok: false, error: 'empty' }, 400);

  // who = anonymous hash (SteamID if known, else the connecting IP) — only for the daily limit
  const raw = isId(String(b.steamid || '')) ? 'sid:' + b.steamid : 'ip:' + (request.headers.get('cf-connecting-ip') || '');
  const who = await sha16(raw + ':fanfara-feedback');

  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, kind TEXT, text TEXT, contact TEXT,
      version TEXT, lang TEXT, os TEXT, log TEXT, who TEXT)`).run();

  const t = now();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE who = ? AND ts > ?').bind(who, t - 86400).first();
  if (c && c.n >= FEEDBACK_PER_DAY) return json({ ok: false, error: 'limit' }, 429);

  await env.DB.prepare('INSERT INTO feedback (ts, kind, text, contact, version, lang, os, log, who) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(t, kind, text, clip(b.contact, 200), clip(b.version, 20), clip(b.lang, 5), clip(b.os, 120), clip(b.log, 30000), who).run();

  // Forward to Discord in the background (the app gets its answer right away).
  if (env.DISCORD_WEBHOOK) {
    const job = toDiscord(env.DISCORD_WEBHOOK, {
      kind, text, contact: clip(b.contact, 200), version: clip(b.version, 20), lang: clip(b.lang, 5),
      os: clip(b.os, 120), log: clip(b.log, 30000), who
    }).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  }
  return json({ ok: true });
}

// Posts one feedback as a Discord embed. allowed_mentions is empty so a message can never ping
// @everyone/@here or anyone else, whatever the user typed.
async function toDiscord(hook, f) {
  const look = { bug: ['🐞 Problema', 0xff6b8b], idea: ['💡 Idea', 0xF5C242], other: ['💬 Altro', 0x4C8DFF] }[f.kind] || ['💬 Altro', 0x4C8DFF];
  const fields = [];
  if (f.contact) fields.push({ name: 'Contatto', value: f.contact.slice(0, 1000), inline: false });
  fields.push({ name: 'Versione', value: f.version || '—', inline: true });
  fields.push({ name: 'Lingua', value: f.lang || '—', inline: true });
  fields.push({ name: 'Windows', value: f.os || '—', inline: true });
  const payload = {
    username: 'Fanfara Feedback',
    allowed_mentions: { parse: [] },
    embeds: [{
      title: look[0], color: look[1],
      description: f.text.length > 4000 ? f.text.slice(0, 3990) + '…' : f.text,
      fields, footer: { text: 'utente ' + f.who + (f.log ? ' · registro allegato' : '') },
      timestamp: new Date().toISOString()
    }]
  };
  const form = new FormData();
  form.append('payload_json', JSON.stringify(payload));
  if (f.log) form.append('files[0]', new Blob([f.log], { type: 'text/plain' }), 'registro-fanfara.txt');
  await fetch(hook, { method: 'POST', body: form });
}

// ---------------------------------------------------------------------------
// showcase (#bacheca-trofei)
// ---------------------------------------------------------------------------

const SHARES_PER_DAY = 10;
const TIER = [ // [max global %, label, colour] — same rarity tiers as the app
  [1, '✨ Leggendario', 0xF5C242], [5, '💜 Epico', 0xB078FF], [10, '💎 Raro', 0x4C8DFF], [40, '🟢 Non comune', 0x4ac46a], [101, '⚪ Comune', 0x8A93A6]
];

async function share(request, env) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 6 * 1024 * 1024) return json({ ok: false, error: 'big' }, 413);
  let form;
  try { form = await request.formData(); } catch (e) { return json({ ok: false, error: 'form' }, 400); }
  let meta;
  try { meta = JSON.parse(String(form.get('meta') || '{}')); } catch (e) { return json({ ok: false, error: 'meta' }, 400); }
  const img = form.get('image');
  const steamid = String(meta.steamid || ''), appid = String(meta.appid || ''), api = String(meta.api || '');
  if (!isId(steamid) || !/^\d{1,8}$/.test(appid) || !api || api.length > 128) return json({ ok: false, error: 'meta' }, 400);
  const owner = await ownerProblem(request, env, steamid);
  if (owner) return json({ ok: false, error: owner }, owner === 'auth' ? 401 : 403);
  if (!img || typeof img === 'string' || img.size < 100 || img.size > 5 * 1024 * 1024) return json({ ok: false, error: 'image' }, 400);
  const lang = ({ it: 'italian', en: 'english', fr: 'french', de: 'german', es: 'spanish' })[String(meta.lang || '')] || 'italian';

  const who = await sha16('sid:' + steamid + ':fanfara-share');
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, who TEXT, appid INTEGER, api TEXT)`).run();
  const dup = await env.DB.prepare('SELECT id FROM shares WHERE who = ? AND appid = ? AND api = ?').bind(who, Number(appid), api).first();
  if (dup) return json({ ok: false, error: 'already' }, 409);
  const t = now();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE who = ? AND ts > ?').bind(who, t - 86400).first();
  if (c && c.n >= SHARES_PER_DAY) return json({ ok: false, error: 'limit' }, 429);

  // 1) Steam must confirm the unlock on this profile (no fake trophies)
  const pu = `${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?key=${env.STEAM_KEY}&steamid=${steamid}&appid=${appid}&l=${lang}&format=json`;
  const pr = await fetch(pu);
  if (pr.status === 429 || pr.status >= 500) return json({ ok: false, error: 'rate' }, 503);
  const pj = await pr.json().catch(() => ({}));
  const ps = pj && pj.playerstats;
  const a = ps && Array.isArray(ps.achievements) ? ps.achievements.find(x => x.apiname === api) : null;
  if (!a || a.achieved !== 1) return json({ ok: false, error: 'notyours' }, 403);

  // 2) public extras: player name/avatar and worldwide rarity
  const [who2, gj] = await Promise.all([
    summaries([steamid], env),
    fetch(`${STEAM}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}&format=json`).then(r => r.json()).catch(() => ({}))
  ]);
  const player = who2[steamid] || { name: 'Un giocatore', avatar: '' };
  let pct = null;
  const garr = gj && gj.achievementpercentages && gj.achievementpercentages.achievements;
  if (Array.isArray(garr)) { const g = garr.find(x => x.name === api); if (g) pct = Number(g.percent); }
  const tier = TIER.find(x => (pct == null ? 101 : pct) < x[0]) || TIER[TIER.length - 1];
  const game = clip(ps.gameName || meta.game, 100) || 'Steam';
  const achName = clip(a.name || meta.name || api, 120);
  const pctTxt = pct == null ? '' : (pct < 10 ? pct.toFixed(1) : Math.round(pct)).toString().replace('.', ',') + '% dei giocatori';

  // 3) post to Discord (#bacheca-trofei)
  const payload = {
    username: 'Fanfara',
    allowed_mentions: { parse: [] },
    embeds: [{
      author: { name: clip(player.name, 80) || 'Un giocatore', icon_url: player.avatar || undefined },
      title: '🏆 ' + achName,
      description: '🎮 **' + game + '**' + (pctTxt ? '\n' + tier[1] + ' · ' + pctTxt : ''),
      color: tier[2],
      image: { url: 'attachment://carta.png' },
      footer: { text: 'Condiviso con Fanfara' },
      timestamp: new Date((a.unlocktime || t) * 1000).toISOString()
    }]
  };
  const out = new FormData();
  out.append('payload_json', JSON.stringify(payload));
  out.append('files[0]', new Blob([await img.arrayBuffer()], { type: 'image/png' }), 'carta.png');
  const dr = await fetch(env.DISCORD_SHOWCASE_WEBHOOK, { method: 'POST', body: out });
  if (!dr.ok) return json({ ok: false, error: 'discord' }, 502);

  await env.DB.prepare('INSERT INTO shares (ts, who, appid, api) VALUES (?,?,?,?)').bind(t, who, Number(appid), api).run();
  return json({ ok: true });
}

// 0.10.1: «Cronache» — the yearly recap card, posted once per year per player to #bacheca-trofei
const CHRON_CLS = { rare: '🔭 Cacciatore di rarità', comp: '🏁 Completista', coll: '🃏 Collezionista', expl: '🧭 Esploratore', mara: '🔥 Maratoneta' };
const CHRON_TIER = { leg: ['★ Leggendaria', 0xffb02e], epi: ['◆ Epica', 0xb66dff], rar: ['● Rara', 0x4aa8ff] };
async function shareChron(request, env) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 6 * 1024 * 1024) return json({ ok: false, error: 'big' }, 413);
  let form;
  try { form = await request.formData(); } catch (e) { return json({ ok: false, error: 'form' }, 400); }
  let meta;
  try { meta = JSON.parse(String(form.get('meta') || '{}')); } catch (e) { return json({ ok: false, error: 'meta' }, 400); }
  const img = form.get('image');
  const steamid = String(meta.steamid || ''), y = parseInt(meta.y, 10);
  if (!isId(steamid) || !(y >= 2000 && y <= new Date().getUTCFullYear() + 1)) return json({ ok: false, error: 'meta' }, 400);
  const owner = await ownerProblem(request, env, steamid);
  if (owner) return json({ ok: false, error: owner }, owner === 'auth' ? 401 : 403);
  if (!img || typeof img === 'string' || img.size < 100 || img.size > 5 * 1024 * 1024) return json({ ok: false, error: 'image' }, 400);
  const who = await sha16('sid:' + steamid + ':fanfara-share');
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, who TEXT, appid INTEGER, api TEXT)`).run();
  const key = 'chron:' + y;
  const dup = await env.DB.prepare('SELECT id FROM shares WHERE who = ? AND appid = 0 AND api = ?').bind(who, key).first();
  if (dup) return json({ ok: false, error: 'already' }, 409);
  const t = now();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE who = ? AND ts > ?').bind(who, t - 86400).first();
  if (c && c.n >= SHARES_PER_DAY) return json({ ok: false, error: 'limit' }, 429);
  const who2 = await summaries([steamid], env);
  const player = who2[steamid] || { name: 'Un giocatore', avatar: '' };
  const cls = CHRON_CLS[meta.cls] || '📜';
  const tier = CHRON_TIER[meta.tier] || CHRON_TIER.rar;
  const n = clampInt(meta.n, 0, 1000000), p100 = clampInt(meta.p100, 0, 100000);
  const lines = ['**' + cls + '** · ' + tier[0], '🏆 ' + n + ' obiettivi · ✅ ' + p100 + ' giochi al 100%'];
  if (meta.goty) lines.push('🎮 Gioco dell\'anno: **' + clip(meta.goty, 100) + '**');
  const payload = {
    username: 'Fanfara', allowed_mentions: { parse: [] },
    embeds: [{
      author: { name: clip(player.name, 80) || 'Un giocatore', icon_url: player.avatar || undefined },
      title: '📜 Cronache ' + y, description: lines.join('\n'), color: tier[1],
      image: { url: 'attachment://cronache.png' }, footer: { text: 'Condiviso con Fanfara' }
    }]
  };
  const out = new FormData();
  out.append('payload_json', JSON.stringify(payload));
  out.append('files[0]', new Blob([await img.arrayBuffer()], { type: 'image/png' }), 'cronache.png');
  const dr = await fetch(env.DISCORD_SHOWCASE_WEBHOOK, { method: 'POST', body: out });
  if (!dr.ok) return json({ ok: false, error: 'discord' }, 502);
  await env.DB.prepare('INSERT INTO shares (ts, who, appid, api) VALUES (?,?,?,?)').bind(t, who, 0, key).run();
  return json({ ok: true });
}

// 0.10.1: the summary of a year's «Cronache», kept on the account and shown in the profile (shelf of years)
async function sChronPut(viewer, request, env) {
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ ok: false, error: 'body' }, 400);
  const y = parseInt(b.y, 10);
  if (!(y >= 2000 && y <= new Date().getUTCFullYear() + 1)) return json({ ok: false, error: 'year' }, 400);
  const e = {
    y, cls: ['rare', 'comp', 'coll', 'expl', 'mara'].includes(b.cls) ? b.cls : 'expl',
    tier: ['leg', 'epi', 'rar'].includes(b.tier) ? b.tier : 'rar',
    n: clampInt(b.n, 0, 1000000), p100: clampInt(b.p100, 0, 100000),
    rare: (b.rare == null || b.rare === '') ? null : Math.max(0, Math.min(100, Math.round((Number(b.rare) || 0) * 10) / 10)),
    goty: clip(b.goty, 100), ax: Array.isArray(b.ax) ? b.ax.slice(0, 5).map(v => clampInt(v, 0, 100)) : [],
    ts: now()
  };
  const list = jparse(viewer.chron, []).filter(x => x && x.y !== y);
  list.push(e); list.sort((p, q) => q.y - p.y);
  await env.DB.prepare('UPDATE accounts SET chron=? WHERE id=?').bind(JSON.stringify(list.slice(0, 30)), viewer.id).run();
  return json({ ok: true });
}

async function friendIds(steamid, env) {
  const u = `${STEAM}/ISteamUser/GetFriendList/v1/?key=${env.STEAM_KEY}&steamid=${steamid}&relationship=friend&format=json`;
  const j = await fetch(u).then(r => r.json()).catch(() => ({}));
  const arr = j && j.friendslist && j.friendslist.friends;
  if (!Array.isArray(arr)) return [];
  return arr.map(f => f.steamid).filter(isId);
}

// ---------------------------------------------------------------------------
// proxy: owned games + per-game achievements
// ---------------------------------------------------------------------------

async function owned(steamid, env) {
  const u = `${STEAM}/IPlayerService/GetOwnedGames/v1/?key=${env.STEAM_KEY}`
    + `&steamid=${steamid}&include_appinfo=1&include_played_free_games=1&format=json`;
  const r = await fetch(u);
  // 0.10.0: an error from Steam (key refused 401/403, rate limit 429, Steam down 5xx) is NOT a private profile:
  // say so, so the app doesn't tell the player to fix privacy settings that are already fine
  if (!r.ok) return json({ ok: false, error: r.status === 401 || r.status === 403 ? 'steamkey' : 'steam', status: r.status }, 502);
  const j = await r.json().catch(() => ({}));
  const resp = j && j.response;
  if (!resp || !('games' in resp)) {
    return json({ ok: true, private: true, games: [] }, 200, 0);   // never cache: the player may fix it right away
  }
  const games = (resp.games || []).map(g => ({
    appid: g.appid,
    name: g.name || ('App ' + g.appid),
    playtime: g.playtime_forever || 0
  }));
  return json({ ok: true, private: false, count: games.length, games }, 200, 1800);
}

// 0.7.0: names and descriptions of ALL the achievements of a game, in the language asked for.
// Steam gives the running game's achievements in the GAME's language (often English), while the player
// wants them in Fanfara's: the app asks this once per game when it starts, and uses it for the notification.
// Hidden achievements may come without a description: the app then keeps the one it already has.
async function names(appid, lang, env) {
  const su = `${STEAM}/ISteamUserStats/GetSchemaForGame/v2/?key=${env.STEAM_KEY}&appid=${appid}&l=${lang}&format=json`;
  const r = await fetch(su);
  if (!r.ok) return json({ ok: false, error: 'rate' }, 503);
  const j = await r.json().catch(() => ({}));
  const arr = j && j.game && j.game.availableGameStats && j.game.availableGameStats.achievements;
  const out = {};
  if (Array.isArray(arr)) for (const a of arr) if (a.name) out[a.name] = [a.displayName || '', a.description || ''];
  return json({ ok: true, appid: Number(appid), lang, names: out }, 200, 86400);
}

async function ach(steamid, appid, lang, env, all = false) {
  const pu = `${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?key=${env.STEAM_KEY}`
    + `&steamid=${steamid}&appid=${appid}&l=${lang}&format=json`;
  const gu = `${STEAM}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}&format=json`;
  const su = `${STEAM}/ISteamUserStats/GetSchemaForGame/v2/?key=${env.STEAM_KEY}&appid=${appid}&l=${lang}&format=json`;

  const [pr, gr, sr] = await Promise.all([fetch(pu), fetch(gu), fetch(su)]);

  // If Steam RATE-LIMITED the player-achievements call (HTTP not OK), return a NON-cacheable failure
  // (503, not a 200). The app then skips this game and retries later, instead of recording a false
  // "0 unlocked" that would corrupt the 100%-completion count. (A genuine "no achievements" game
  // returns HTTP 200 with success:false and is handled below as a real total:0.)
  // Steam answers HTTP 400 ("Requested app has no stats") for games WITHOUT achievements, and 403 when
  // it won't share them: both are final answers, not "busy" — report a real total:0 so the app stops
  // retrying those games on every sync. Only other errors (429 rate limit, 5xx) are retried.
  // BUT 403 / "Profile is not public" means the player's achievements are hidden by their Steam privacy
  // (profile or game details not Public): that is NOT "no achievements". Say so (never cached), so the
  // app can tell the player how to fix it instead of importing a silent, empty collection.
  if (pr.status === 400 || pr.status === 403) {
    const perr = String(((await pr.json().catch(() => ({}))).playerstats || {}).error || '');
    if (pr.status === 403 || /not public|private/i.test(perr)) {
      return json({ ok: true, appid: Number(appid), total: 0, unlocked: 0, achievements: [], private: true }, 200, 0);
    }
    return json({ ok: true, appid: Number(appid), total: 0, unlocked: 0, achievements: [], nostats: true, why: String(pr.status) }, 200, 3600);
  }
  if (!pr.ok) return json({ ok: false, error: 'rate' }, 503);

  const pj = await pr.json().catch(() => ({}));
  const gj = await gr.json().catch(() => ({}));
  const sj = await sr.json().catch(() => ({}));

  const ps = pj && pj.playerstats;
  if (!ps || ps.success === false || !Array.isArray(ps.achievements)) {
    // Steam can also say "Profile is not public" with HTTP 200 + success:false: that is hidden by
    // privacy, NOT "no achievements" (never cached, so it updates as soon as the player fixes it).
    const err = String((ps && ps.error) || '');
    if (/not public|private/i.test(err)) {
      return json({ ok: true, appid: Number(appid), total: 0, unlocked: 0, achievements: [], private: true }, 200, 0);
    }
    // Anything else: no achievements. Cached briefly only, and the reason is passed on for the app's log.
    return json({ ok: true, appid: Number(appid), total: 0, unlocked: 0, achievements: [], nostats: true, why: err || 'empty' }, 200, 600);
  }

  const pct = {};
  const garr = gj && gj.achievementpercentages && gj.achievementpercentages.achievements;
  if (Array.isArray(garr)) for (const a of garr) pct[a.name] = Number(a.percent);

  const icons = {}, grays = {}, hid = {};
  const sarr = sj && sj.game && sj.game.availableGameStats && sj.game.availableGameStats.achievements;
  if (Array.isArray(sarr)) for (const a of sarr) if (a.name) { icons[a.name] = a.icon || ''; grays[a.name] = a.icongray || ''; hid[a.name] = a.hidden === 1; }

  const total = ps.achievements.length;
  let unlocked = 0;
  const out = [], locked = [];
  for (const a of ps.achievements) {
    if (a.achieved !== 1) {
      if (all) locked.push({ api: a.apiname, name: a.name || a.apiname, desc: a.description || '', hidden: !!hid[a.apiname],
        percent: (a.apiname in pct) ? pct[a.apiname] : null, icon: grays[a.apiname] || icons[a.apiname] || '' });
      continue;
    }
    unlocked++;
    out.push({
      api: a.apiname,
      name: a.name || a.apiname,
      desc: a.description || '',
      unlock: a.unlocktime || 0,
      percent: (a.apiname in pct) ? pct[a.apiname] : null,
      icon: icons[a.apiname] || ''
    });
  }
  const res = { ok: true, appid: Number(appid), game: ps.gameName || '', total, unlocked, achievements: out };
  if (all) res.locked = locked;
  return json(res, 200, all ? 900 : 3600);
}

// ---------------------------------------------------------------------------
// leaderboard (scores are computed by each user's own app and registered here)
// ---------------------------------------------------------------------------

// Register/refresh a user's score. `member` 1 = also show in the public world board; when omitted,
// the existing member flag is kept (a plain refresh). Names/avatars are refreshed from Steam.
async function registerScore(steamid, perfect, total, member, env) {
  const sum = await summaries([steamid], env);
  const me = sum[steamid] || { name: '', avatar: '' };
  const t = now();
  if (member === 1) {
    await env.DB.prepare(
      `INSERT INTO scores (steamid,name,avatar,perfect,total,member,updated)
       VALUES (?,?,?,?,?,1,?)
       ON CONFLICT(steamid) DO UPDATE SET name=?,avatar=?,perfect=?,total=?,member=1,updated=?`
    ).bind(steamid, me.name, me.avatar, perfect, total, t, me.name, me.avatar, perfect, total, t).run();
  } else {
    await env.DB.prepare(
      `INSERT INTO scores (steamid,name,avatar,perfect,total,member,updated)
       VALUES (?,?,?,?,?,0,?)
       ON CONFLICT(steamid) DO UPDATE SET name=?,avatar=?,perfect=?,total=?,updated=?`
    ).bind(steamid, me.name, me.avatar, perfect, total, t, me.name, me.avatar, perfect, total, t).run();
  }
}

async function lbSubmit(steamid, url, env, request, ctx) {
  const perfect = clampInt(url.searchParams.get('perfect'), 0, 100000);
  const total = clampInt(url.searchParams.get('total'), 0, 10000000);
  let before = null;
  try { await ensurePerf(env); before = await env.DB.prepare('SELECT perfect, perf FROM scores WHERE steamid=?').bind(steamid).first(); } catch (e) {}
  await registerScore(steamid, perfect, total, undefined, env);
  let newPerf = null;
  // 0.6.0+: the app also sends WHICH games are at 100% (POST body), so friends can be told when one is added.
  if (request && request.method === 'POST') {
    try {
      const b = await request.json();
      const games = Array.isArray(b && b.games) ? b.games.slice(0, 600) : [];
      const clean = games.filter(g => Array.isArray(g) && /^\d{1,8}$/.test(String(g[0])))
        .map(g => [Number(g[0]), clip(g[1], 80), clampInt(g[2], 0, 4102444800)]);
      await ensurePerf(env);
      await env.DB.prepare('UPDATE scores SET perf=? WHERE steamid=?').bind(JSON.stringify(clean), steamid).run();
      newPerf = clean;
    } catch (e) { /* the score itself is saved anyway */ }
  }
  // 0.9.0: a new game at 100% (or a milestone) becomes activity for the people who follow this player
  if (before) await scoreEvents(steamid, before.perf ? jparse(before.perf, null) : null, newPerf || [], before.perfect, perfect, env);
  // 0.10.0: games finished during a season are checked with Steam by the server (they count only if real)
  if (newPerf && newPerf.length) {
    const job = seasonQueue(steamid, newPerf, env).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  }
  return json({ ok: true, perfect, total });
}

// The per-player list of games at 100% ([appid, name, completedAt]) lives in scores.perf (added in 0.6.0).
let PERF_OK = false;
async function ensurePerf(env) {
  if (PERF_OK) return;
  try { await env.DB.prepare('ALTER TABLE scores ADD COLUMN perf TEXT').run(); } catch (e) { /* already there */ }
  PERF_OK = true;
}

async function lbJoin(steamid, url, env) {
  const perfect = clampInt(url.searchParams.get('perfect'), 0, 100000);
  const total = clampInt(url.searchParams.get('total'), 0, 10000000);
  await registerScore(steamid, perfect, total, 1, env);
  const rank = await worldRank(steamid, env);
  return json({ ok: true, member: true, perfect, total, rank });
}

// Leaving the public world board keeps the row (so friends still see you) — just clears member.
async function lbLeave(steamid, env) {
  await env.DB.prepare('UPDATE scores SET member=0 WHERE steamid=?').bind(steamid).run();
  return json({ ok: true, member: false });
}

// 0.9.0: who is on the world board. With a Fanfara profile your profile decides (world switch, not private);
// players without a profile count only while ACCOUNT_LB is not "1" (older app versions), as before.
function worldWhere(env) {
  const acct = "(a.id IS NOT NULL AND a.banned=0 AND a.setup=1 AND a.world=1 AND a.vis!='pri' AND a.cheat=0)";
  return env.ACCOUNT_LB === '1' ? acct : '(' + acct + " OR ((a.id IS NULL OR (a.setup=0 AND a.banned=0)) AND s.member=1))";
}
function lbRow(r, steamid) {
  const o = { you: r.steamid === steamid, name: r.name, avatar: r.avatar, perfect: r.perfect, total: r.total, ready: true };
  if (r.a_id && r.a_setup) Object.assign(o, { id: r.a_id, name: r.a_name, code: r.a_code, fav: r.a_avatar, pioneer: !!r.a_pioneer, asino: r.a_cheat === 2 });
  return o;
}
const LB_COLS = 's.steamid, s.name, s.avatar, s.perfect, s.total, s.member, a.id AS a_id, a.name AS a_name, a.code AS a_code, a.avatar AS a_avatar, a.setup AS a_setup, a.pioneer AS a_pioneer, a.banned AS a_banned, a.world AS a_world, a.vis AS a_vis, a.cheat AS a_cheat';

async function lbWorld(steamid, url, env) {
  const limit = clampInt(url.searchParams.get('limit'), 1, WORLD_MAX) || WORLD_DEFAULT;
  await ensureAccounts(env);
  const res = await env.DB.prepare(
    'SELECT ' + LB_COLS + ' FROM scores s LEFT JOIN accounts a ON a.steamid=s.steamid WHERE ' + worldWhere(env) + ' ORDER BY s.perfect DESC, s.total DESC LIMIT ?'
  ).bind(limit).all();
  const rows = (res && res.results) || [];
  const top = rows.map((r, i) => Object.assign({ rank: i + 1 }, lbRow(r, steamid)));
  const rank = await worldRank(steamid, env);
  const mine = await env.DB.prepare('SELECT setup FROM accounts WHERE steamid=?').bind(steamid).first();
  return json({ ok: true, you: rank, top, account: !!(mine && mine.setup), accountOnly: env.ACCOUNT_LB === '1' });
}

async function worldRank(steamid, env) {
  await ensureAccounts(env);
  const W = worldWhere(env);
  const me = await env.DB.prepare('SELECT ' + LB_COLS + ' FROM scores s LEFT JOIN accounts a ON a.steamid=s.steamid WHERE s.steamid=? AND ' + W).bind(steamid).first();
  if (!me) return null;
  const c = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM scores s LEFT JOIN accounts a ON a.steamid=s.steamid WHERE ' + W + ' AND (s.perfect>? OR (s.perfect=? AND s.total>?))'
  ).bind(me.perfect, me.perfect, me.total).first();
  return { rank: (c ? c.n : 0) + 1, perfect: me.perfect, total: me.total };
}

// Friends who use Fanfara (i.e. have a registered score), ranked. Needs the user's friends list public.
// For the back of a Collection card: which of my Steam friends WHO USE FANFARA unlocked achievements
// in this game, and when. Only Fanfara users (rows in `scores`) are asked — a handful of Steam calls,
// one per friend — and SteamIDs never leave the server: the app only gets names, avatars and times.
const FRIENDS_ACH_MAX = 40;   // stays well inside a Worker's sub-request budget
async function lbFriendsAch(steamid, appid, env) {
  const ids = await friendIds(steamid, env);
  if (!ids.length) return json({ ok: true, friendsPrivate: true, friends: [] });

  const known = [];
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    const q = 'SELECT steamid,name,avatar FROM scores WHERE steamid IN (' + batch.map(() => '?').join(',') + ')';
    const res = await env.DB.prepare(q).bind(...batch).all();
    for (const r of (res.results || [])) known.push(r);
  }
  const list = known.slice(0, FRIENDS_ACH_MAX);

  const friends = await Promise.all(list.map(async k => {
    const u = `${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?key=${env.STEAM_KEY}&steamid=${k.steamid}&appid=${appid}&format=json`;
    try {
      const r = await fetch(u);
      if (!r.ok) {
        // 400/403 = doesn't own the game or private profile; anything else = Steam busy (unknown)
        return { name: k.name, avatar: k.avatar, owns: (r.status === 400 || r.status === 403) ? false : null, ach: {} };
      }
      const j = await r.json().catch(() => ({}));
      const ps = j && j.playerstats;
      if (!ps || ps.success === false || !Array.isArray(ps.achievements)) return { name: k.name, avatar: k.avatar, owns: false, ach: {} };
      const ach = {};
      for (const a of ps.achievements) if (a.achieved === 1) ach[a.apiname] = a.unlocktime || 0;
      return { name: k.name, avatar: k.avatar, owns: true, ach };
    } catch (e) {
      return { name: k.name, avatar: k.avatar, owns: null, ach: {} };
    }
  }));
  return json({ ok: true, friendsPrivate: false, friends });
}

async function lbFriends(steamid, env, request) {
  const ids = await friendIds(steamid, env);
  const all = [steamid, ...ids];
  // 0.9.0: «friends» also = people who follow each other on Fanfara; blocked people never show
  await ensureAccounts(env);
  const viewer = request ? await authAccount(request, env) : null;
  const hidden = new Set(), acc = {};
  if (viewer && viewer.steamid === steamid) {
    try {
      await ensureSocial(env);
      const mu = await env.DB.prepare('SELECT a.steamid FROM follows f1 JOIN follows f2 ON f2.follower=f1.followee AND f2.followee=f1.follower JOIN accounts a ON a.id=f1.followee WHERE f1.follower=? LIMIT 300').bind(viewer.id).all();
      for (const r of (mu.results || [])) if (!all.includes(r.steamid)) all.push(r.steamid);
      const bl = await env.DB.prepare('SELECT a.steamid FROM blocks b JOIN accounts a ON a.id = CASE WHEN b.blocker=? THEN b.blocked ELSE b.blocker END WHERE b.blocker=? OR b.blocked=?').bind(viewer.id, viewer.id, viewer.id).all();
      for (const r of (bl.results || [])) hidden.add(r.steamid);
    } catch (e) {}
  }
  for (let i = 0; i < all.length; i += 100) {
    const batch = all.slice(i, i + 100);
    const res = await env.DB.prepare('SELECT * FROM accounts WHERE steamid IN (' + batch.map(() => '?').join(',') + ')').bind(...batch).all();
    for (const r of (res.results || [])) acc[r.steamid] = r;
  }

  const known = {};
  for (let i = 0; i < all.length; i += 100) {
    const batch = all.slice(i, i + 100);
    let res;
    try { await ensurePerf(env); res = await env.DB.prepare('SELECT steamid,name,avatar,perfect,total,perf FROM scores WHERE steamid IN (' + batch.map(() => '?').join(',') + ')').bind(...batch).all(); }
    catch (e) { res = await env.DB.prepare('SELECT steamid,name,avatar,perfect,total FROM scores WHERE steamid IN (' + batch.map(() => '?').join(',') + ')').bind(...batch).all(); }
    for (const r of (res.results || [])) known[r.steamid] = r;
  }

  // how many cards each of them shares (0 = not shared)
  const cards = {};
  try {
    await ensureColl(env);
    const ids2 = Object.keys(known);
    for (let i = 0; i < ids2.length; i += 100) {
      const batch = ids2.slice(i, i + 100);
      const res = await env.DB.prepare('SELECT steamid,cards FROM collections WHERE steamid IN (' + batch.map(() => '?').join(',') + ')').bind(...batch).all();
      for (const r of (res.results || [])) cards[r.steamid] = r.cards;
    }
  } catch (e) { /* no collections yet: buttons simply don't show */ }

  const friends = [];
  for (const id of all) {
    const k = known[id];
    if (!k) continue; // not a Fanfara user (or hasn't registered yet)
    if (hidden.has(id)) continue;
    const a = acc[id], hasAcc = !!(a && a.setup && !a.banned);
    if (env.ACCOUNT_LB === '1' && !hasAcc && id !== steamid) continue;   // only Fanfara profiles
    if (a && a.banned && id !== steamid) continue;
    let perf = []; try { perf = k.perf ? JSON.parse(k.perf) : []; } catch (e) { perf = []; }
    const row = { you: id === steamid, steamid: id, name: k.name, avatar: k.avatar, perfect: k.perfect, total: k.total, cards: cards[id] || 0, perf, ready: true, account: hasAcc };
    if (hasAcc) Object.assign(row, { id: a.id, name: a.name, code: a.code, fav: a.avatar, pioneer: !!a.pioneer, asino: a.cheat === 2 });
    friends.push(row);
  }
  friends.sort((a, b) => (b.perfect - a.perfect) || (b.total - a.total));
  friends.forEach((f, i) => { f.rank = i + 1; });

  // friendsPrivate: we couldn't read the friend list (private), so we can only show the user.
  return json({ ok: true, friendsPrivate: ids.length === 0, friends, pending: 0 });
}


// ---------------------------------------------------------------------------
// friends' collections
// ---------------------------------------------------------------------------

const COLL_MAX = 3000000;      // characters of base64 (~2.2 MB gzipped): far more than any real collection
const COLL_MIN_GAP = 60;       // seconds between two uploads from the same player

let COLL_OK = false;
async function ensureColl(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS collections (
      steamid TEXT PRIMARY KEY, ts INTEGER NOT NULL, cards INTEGER NOT NULL, data TEXT NOT NULL)`).run();
  if (COLL_OK) return;
  // 0.10.0: collector level and rarest card, worked out once from the uploaded data (shown on the profile)
  for (const c of ['lvl INTEGER', 'rare TEXT']) { try { await env.DB.prepare('ALTER TABLE collections ADD COLUMN ' + c).run(); } catch (e) { /* already there */ } }
  COLL_OK = true;
}

// Same rule as the Collection page: points per card by rarity (1, 2, 5, 15, 50), level = floor(sqrt(points / 5)).
function collTier(p) { if (p == null) return 0; if (p < 1) return 4; if (p < 5) return 3; if (p < 10) return 2; if (p < 40) return 1; return 0; }
async function collSummary(data) {
  try {
    const bin = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
    const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const j = JSON.parse(txt), W = [1, 2, 5, 15, 50], names = {};
    (j.g || []).forEach(g => { if (Array.isArray(g)) names[g[0]] = g[1]; });
    let pts = 0, rare = null;
    for (const a of (j.a || [])) {
      if (!Array.isArray(a)) continue;
      const pct = typeof a[5] === 'number' ? a[5] : null;
      pts += W[collTier(pct)];
      if (pct != null && pct > 0 && (!rare || pct < rare.pct)) rare = { name: clip(a[2], 120), game: clip(names[a[0]] || '', 120), pct };
    }
    return { lvl: Math.floor(Math.sqrt(pts / 5)), rare };
  } catch (e) { return null; }
}

async function collPut(request, env) {
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (len > COLL_MAX + 2000) return json({ ok: false, error: 'big' }, 413);
  const b = await request.json().catch(() => null);
  if (!b || !isId(String(b.steamid || ''))) return json({ ok: false, error: 'steamid' }, 400);
  const who = await ownerProblem(request, env, String(b.steamid));
  if (who) return json({ ok: false, error: who }, who === 'auth' ? 401 : 403);
  const data = String(b.data || '');
  if (!data || data.length > COLL_MAX || !/^[A-Za-z0-9+/=]+$/.test(data)) return json({ ok: false, error: 'data' }, 400);
  const cards = clampInt(b.cards, 0, 1000000);
  await ensureColl(env);
  const t = now();
  const row = await env.DB.prepare('SELECT ts FROM collections WHERE steamid = ?').bind(String(b.steamid)).first();
  if (row && t - row.ts < COLL_MIN_GAP) return json({ ok: true, throttled: true });
  const sum = await collSummary(data);
  await env.DB.prepare('INSERT INTO collections (steamid, ts, cards, data, lvl, rare) VALUES (?,?,?,?,?,?) ' +
      'ON CONFLICT(steamid) DO UPDATE SET ts = excluded.ts, cards = excluded.cards, data = excluded.data, lvl = excluded.lvl, rare = excluded.rare')
    .bind(String(b.steamid), t, cards, data, sum ? sum.lvl : null, sum && sum.rare ? JSON.stringify(sum.rare) : null).run();
  return json({ ok: true });
}

async function collDel(request, env) {
  const b = await request.json().catch(() => null);
  if (!b || !isId(String(b.steamid || ''))) return json({ ok: false, error: 'steamid' }, 400);
  const who = await ownerProblem(request, env, String(b.steamid));
  if (who) return json({ ok: false, error: who }, who === 'auth' ? 401 : 403);
  await ensureColl(env);
  await env.DB.prepare('DELETE FROM collections WHERE steamid = ?').bind(String(b.steamid)).run();
  return json({ ok: true });
}

// Only a Steam friend (or the player themself) can read a collection.
async function collGet(steamid, friend, env) {
  if (friend !== steamid) {
    const ids = await friendIds(steamid, env);
    if (!ids.length) return json({ ok: false, error: 'friendsPrivate' });
    if (!ids.includes(friend)) return json({ ok: false, error: 'notfriend' });
  }
  await ensureColl(env);
  const row = await env.DB.prepare('SELECT ts, cards, data FROM collections WHERE steamid = ?').bind(friend).first();
  if (!row) return json({ ok: false, error: 'none' });
  const sum = await summaries([friend], env).catch(() => ({}));
  const who = sum[friend] || {};
  return json({ ok: true, ts: row.ts, cards: row.cards, name: who.name || '', avatar: who.avatar || '', data: row.data });
}


// ---------------------------------------------------------------------------
// ACCOUNTS (0.9.0): «Accedi con Steam» + the Fanfara profile
// ---------------------------------------------------------------------------
//
// The user signs in on Steam's OWN page (OpenID 2.0): Fanfara never sees the password. The app opens
//   GET /auth/start?state=<random>      -> 302 to steamcommunity.com/openid/login
// Steam sends the browser back to
//   GET /auth/return?state=…&openid.*   -> we ask Steam to confirm the answer (check_authentication),
//                                          create/find the account, mint a session token, show «done» page
// Meanwhile the app polls
//   GET /auth/poll?state=…              -> {pending} … then once: {ok, token, account, fresh}
// The token (sent as «Authorization: Bearer …») identifies the account from then on. Only its SHA-256
// is stored (table sessions). Account endpoints:
//   GET  /me                            -> my account
//   POST /me/profile {name,avatar,vis,world,show}  -> create/edit the profile (name filter, #code, 30-day rename)
//   POST /auth/logout                   -> forget this PC's token
//   POST /me/delete {confirm:"DELETE"}  -> delete the account and what the server holds about it
//
// Writes that used to trust any SteamID (scores, collections, showcase) now check the token when one is
// sent. Old app versions send none: they are still accepted until the secret REQUIRE_AUTH is set to "1".
//
// Tables (created automatically): accounts, sessions, logins.

const AUTH_TTL = 600;                   // a login has 10 minutes to complete
const RENAME_GAP = 30 * 86400;          // one name change every 30 days
const STEAM_OPENID = 'https://steamcommunity.com/openid/login';

let ACC_OK = false;
async function ensureAccounts(env) {
  if (ACC_OK) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, steamid TEXT UNIQUE NOT NULL, name TEXT NOT NULL, name_key TEXT NOT NULL, code TEXT NOT NULL,
      avatar TEXT NOT NULL DEFAULT '', vis TEXT NOT NULL DEFAULT 'pub', world INTEGER NOT NULL DEFAULT 1, show TEXT NOT NULL DEFAULT '{}',
      created INTEGER NOT NULL, renamed INTEGER NOT NULL DEFAULT 0, setup INTEGER NOT NULL DEFAULT 0,
      pioneer INTEGER NOT NULL DEFAULT 0, banned INTEGER NOT NULL DEFAULT 0)`),
    env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS accounts_namecode ON accounts(name_key, code)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL, created INTEGER NOT NULL, last INTEGER NOT NULL, agent TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS logins (
      state TEXT PRIMARY KEY, created INTEGER NOT NULL, token TEXT, account TEXT, fresh INTEGER NOT NULL DEFAULT 0)`)
  ]);
  // 0.10.0: cheat = 0 nothing, 1 suspected by the checks (out of world and seasons), 2 confirmed by Giacomo (the donkey)
  try { await env.DB.prepare('ALTER TABLE accounts ADD COLUMN cheat INTEGER NOT NULL DEFAULT 0').run(); } catch (e) { /* already there */ }
  ACC_OK = true;
}

function b64url(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function randToken(n) { return b64url(crypto.getRandomValues(new Uint8Array(n))); }
async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function randDigits(n) { const a = crypto.getRandomValues(new Uint32Array(1))[0]; return String(a % Math.pow(10, n)).padStart(n, '0'); }
function okState(s) { return /^[A-Za-z0-9_-]{32,64}$/.test(s || ''); }

// --- names: free text + a random #code, with a filter for insults (5 languages) ---------------------
function nameKey(n) { return n.normalize('NFKC').toLowerCase(); }
function cleanName(raw) { return String(raw == null ? '' : raw).normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim(); }
// letters only, look-alike digits turned back into letters, accents removed, repeated letters collapsed
function normBad(s, keepSpaces) {
  let t = s.toLowerCase().replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[4@]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/8/g, 'b');
  t = keepSpaces ? t.replace(/[^a-z]+/g, ' ').trim() : t.replace(/[^a-z]+/g, '');
  return t.replace(/([a-z])\1+/g, '$1');
}
// «sub» = refused wherever it appears; «word» = refused only as a whole word (avoids «Fagiolo», «Computazione», «Nazionale»…)
const BAD_SUB = ['cazzo','merd','stronz','vaffancul','puttan','zoccol','coglion','minchi','froci','ricchion','bastard','porcodio','dioporc','diocan','porcamadon','madonaputan',
  'fuck','shit','bitch','cunt','retard','whore','slut','pussy','fagot','asshole','motherf','hitler','siegheil',
  'putain','salope','encule','connard','batard',
  'scheis','fotze','wichser','arschloch','schwuchtel','missgeburt',
  'mierda','cabron','pendejo','maricon','gilipolla','hijodeput',
  'admin','moderat','fanfaraofficial','fanfarateam'];
const BAD_WORD = ['cazzi','cazzata','cazzate','cazzone','nigger','niggers','nigga','niggas','puta','pute','putas','troia','troie','negro','negra','negri','negre','neger','nazi','nazis','rape','dick','cock','fag','fags','fuk','fck','vafa','zora','zorra','hure','cul','pd',
  'fanfara','steam','valve','staff','support','supporto','official','ufficiale'];
const BAD_SUB_N = BAD_SUB.map(w => normBad(w)), BAD_WORD_N = new Set(BAD_WORD.map(w => normBad(w)));
function nameProblem(n) {
  if (n.length < 3 || n.length > 20) return 'name_len';
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(n) || !/[\p{L}\p{N}]/u.test(n)) return 'name_chars';
  const flat = normBad(n), words = normBad(n, true).split(' ');
  if (BAD_SUB_N.some(w => w && flat.includes(w)) || /k\W*k\W*k/i.test(n)) return 'name_bad';
  if (words.some(w => BAD_WORD_N.has(w)) || BAD_WORD_N.has(flat)) return 'name_bad';
  return '';
}
async function freeCode(env, key, keep) {
  if (keep) { const r = await env.DB.prepare('SELECT 1 FROM accounts WHERE name_key=? AND code=?').bind(key, keep).first(); if (!r) return keep; }
  for (let i = 0; i < 40; i++) {
    const c = randDigits(i < 30 ? 4 : 5);
    const r = await env.DB.prepare('SELECT 1 FROM accounts WHERE name_key=? AND code=?').bind(key, c).first();
    if (!r) return c;
  }
  return randDigits(6);
}

// what the app (and later other players) may see of an account
function pubAccount(a, own) {
  let show = {}; try { show = JSON.parse(a.show || '{}'); } catch (e) { show = {}; }
  const o = { id: a.id, name: a.name, code: a.code, avatar: a.avatar, pioneer: !!a.pioneer, created: a.created };
  if (own) Object.assign(o, { steamid: a.steamid, vis: a.vis, world: !!a.world, show, setup: !!a.setup, renamed: a.renamed,
    renameAfter: a.renamed ? a.renamed + RENAME_GAP : 0, banned: !!a.banned,
    prefs: jparse(a.prefs, {}), showcase: jparse(a.showcase, []), notify: jparse(a.notify, {}) });
  return o;
}

// the account behind «Authorization: Bearer <token>», or null
async function authAccount(request, env) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get('authorization') || '');
  if (!m || !env.DB) return null;
  await ensureAccounts(env);
  const hash = await sha256hex(m[1]);
  const row = await env.DB.prepare('SELECT a.*, s.last AS s_last FROM sessions s JOIN accounts a ON a.id = s.account WHERE s.hash = ?').bind(hash).first();
  if (!row) return null;
  const t = now();
  if (t - (row.s_last || 0) > 3600) { try { await env.DB.prepare('UPDATE sessions SET last=? WHERE hash=?').bind(t, hash).run(); } catch (e) {} }
  return row;
}
// For the old endpoints that take a ?steamid=: a token, when present, must belong to that SteamID.
// Without a token the request is allowed only while REQUIRE_AUTH is not "1" (old app versions).
async function ownerProblem(request, env, steamid) {
  const sent = /^Bearer\s/.test(request.headers.get('authorization') || '');
  if (!sent) return env.REQUIRE_AUTH === '1' ? 'auth' : '';
  const acc = await authAccount(request, env);
  if (!acc) return 'auth';
  if (acc.banned) return 'banned';
  return acc.steamid === steamid ? '' : 'forbidden';
}

async function authStart(url, env) {
  const state = url.searchParams.get('state') || '';
  if (!okState(state)) return json({ ok: false, error: 'state' }, 400);
  await ensureAccounts(env);
  const t = now();
  await env.DB.prepare('DELETE FROM logins WHERE created < ?').bind(t - AUTH_TTL).run();
  await env.DB.prepare('INSERT OR IGNORE INTO logins (state, created) VALUES (?, ?)').bind(state, t).run();
  const back = url.origin + '/auth/return?state=' + state;
  const q = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.return_to': back,
    'openid.realm': url.origin + '/',
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'
  });
  return Response.redirect(STEAM_OPENID + '?' + q.toString(), 302);
}

async function authReturn(url, request, env) {
  const lang = pageLang(request);
  const state = url.searchParams.get('state') || '';
  if (!okState(state)) return authPage(lang, false);
  await ensureAccounts(env);
  const t = now();
  const login = await env.DB.prepare('SELECT * FROM logins WHERE state=?').bind(state).first();
  if (!login || login.token || t - login.created > AUTH_TTL) return authPage(lang, false, 'expired');

  // 1) the answer must be Steam's, meant for us, about one Steam account
  const p = url.searchParams;
  const claimed = p.get('openid.claimed_id') || '';
  const m = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(claimed);
  if (p.get('openid.mode') !== 'id_res' || p.get('openid.op_endpoint') !== STEAM_OPENID || !m
      || p.get('openid.identity') !== claimed || p.get('openid.return_to') !== url.origin + '/auth/return?state=' + state)
    return authPage(lang, false);

  // 2) and Steam itself must confirm it (signature check done by Steam)
  const check = new URLSearchParams();
  for (const [k, v] of p) if (k.startsWith('openid.')) check.set(k, v);
  check.set('openid.mode', 'check_authentication');
  let valid = false;
  try {
    const r = await fetch(STEAM_OPENID, { method: 'POST', body: check.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    valid = r.ok && /(^|\n)is_valid\s*:\s*true/.test(await r.text());
  } catch (e) { valid = false; }
  if (!valid) return authPage(lang, false);

  // 3) find or create the account (a new one starts with the Steam name; the app then asks to choose)
  const steamid = m[1];
  let acc = await env.DB.prepare('SELECT * FROM accounts WHERE steamid=?').bind(steamid).first();
  let fresh = 0;
  if (!acc) {
    fresh = 1;
    let start = '';
    try { const s = await summaries([steamid], env); start = cleanName((s[steamid] || {}).name || ''); } catch (e) {}
    start = start.replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (nameProblem(start)) start = 'Giocatore';
    const key = nameKey(start), code = await freeCode(env, key, '');
    const id = randToken(9);
    const pioneer = (!env.PIONEER_UNTIL || t < Number(env.PIONEER_UNTIL)) ? 1 : 0;
    await env.DB.prepare('INSERT INTO accounts (id, steamid, name, name_key, code, avatar, created, pioneer) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, steamid, start, key, code, 'f:0', t, pioneer).run();
    acc = await env.DB.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first();
  }
  if (acc.banned) return authPage(lang, false, 'banned');

  // 4) a session token for this PC (only its hash is stored); the app collects it with /auth/poll
  const token = randToken(32);
  await env.DB.prepare('INSERT INTO sessions (hash, account, created, last, agent) VALUES (?,?,?,?,?)')
    .bind(await sha256hex(token), acc.id, t, t, clip(request.headers.get('user-agent'), 120)).run();
  await env.DB.prepare('UPDATE logins SET token=?, account=?, fresh=? WHERE state=?').bind(token, acc.id, fresh, state).run();
  return authPage(lang, true);
}

async function authPoll(url, env) {
  const state = url.searchParams.get('state') || '';
  if (!okState(state)) return json({ ok: false, error: 'state' }, 400);
  await ensureAccounts(env);
  const login = await env.DB.prepare('SELECT * FROM logins WHERE state=?').bind(state).first();
  if (!login || now() - login.created > AUTH_TTL + 60) return json({ ok: false, error: 'expired' });
  if (!login.token) return json({ ok: false, pending: true });
  await env.DB.prepare('DELETE FROM logins WHERE state=?').bind(state).run();   // the token is handed out once
  const acc = await env.DB.prepare('SELECT * FROM accounts WHERE id=?').bind(login.account).first();
  if (!acc) return json({ ok: false, error: 'expired' });
  return json({ ok: true, token: login.token, fresh: !!login.fresh, account: pubAccount(acc, true) });
}

async function meProfile(request, acc, env) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'json' }, 400); }
  if (!b || typeof b !== 'object') return json({ ok: false, error: 'json' }, 400);
  if (acc.banned) return json({ ok: false, error: 'banned' }, 403);
  const t = now();
  const set = {};
  if (b.name != null) {
    const n = cleanName(b.name);
    const prob = nameProblem(n);
    if (prob) return json({ ok: false, error: prob });
    if (n !== acc.name) {
      if (acc.setup && acc.renamed && t - acc.renamed < RENAME_GAP) return json({ ok: false, error: 'name_wait', until: acc.renamed + RENAME_GAP });
      const key = nameKey(n);
      set.name = n; set.name_key = key; set.code = key === acc.name_key ? acc.code : await freeCode(env, key, acc.code);
      if (acc.setup) set.renamed = t;
    }
  }
  if (b.avatar != null) {
    const av = String(b.avatar);
    if (!/^(f:\d{1,2}|g:\d{1,8}|a:\d{1,2})$/.test(av)) return json({ ok: false, error: 'avatar' });   // 0.9.0: a:N = character avatars
    set.avatar = av;
  }
  if (b.vis != null) { if (!['pub', 'fri', 'pri'].includes(b.vis)) return json({ ok: false, error: 'vis' }); set.vis = b.vis; }
  if (b.world != null) set.world = b.world ? 1 : 0;
  if (b.show != null && typeof b.show === 'object') {
    const s = {}; for (const k of ['steam', 'coll', 'stats', 'act', 'live']) if (k in b.show) s[k] = !!b.show[k];
    if (s.live === false) { try { await env.DB.prepare('DELETE FROM h_live WHERE account=?').bind(acc.id).run(); } catch (e) {} }   // 0.13: off = gone at once
    let old = {}; try { old = JSON.parse(acc.show || '{}'); } catch (e) {}
    set.show = JSON.stringify(Object.assign(old, s));
  }
  // 0.9.0 social: preferences shown on the profile, showcase (max 4), which notifications to receive
  if (b.prefs != null || b.showcase != null || b.notify != null) await ensureSocial(env);
  if (b.prefs != null && typeof b.prefs === 'object') {
    const pr = {};
    if (/^[a-z0-9_-]{1,30}$/i.test(String(b.prefs.style || ''))) pr.style = String(b.prefs.style);
    if (/^[a-z0-9_-]{1,24}$/i.test(String(b.prefs.theme || ''))) pr.theme = String(b.prefs.theme);
    set.prefs = JSON.stringify(Object.assign(jparse(acc.prefs, {}), pr));
  }
  if (Array.isArray(b.showcase)) {
    const sc = [];
    for (const x of b.showcase.slice(0, 4)) {
      if (!x || typeof x !== 'object') continue;
      const appid = clampInt(x.appid, 0, 99999999); if (!appid) continue;
      if (x.t === 'g') sc.push({ t: 'g', appid, game: clip(x.game, 120), ts: clampInt(x.ts, 0, 4102444800) });
      else if (x.t === 'a') sc.push({ t: 'a', appid, api: clip(x.api, 100), name: clip(x.name, 120), game: clip(x.game, 120),
        pct: x.pct == null ? null : Math.max(0, Math.min(100, Number(x.pct) || 0)), icon: /^[a-f0-9]{40}\.jpg$/i.test(String(x.icon || '')) ? String(x.icon) : '' });
    }
    set.showcase = JSON.stringify(sc);
  }
  if (b.notify != null && typeof b.notify === 'object') {
    const nt = {}; for (const k of ['fol', 'like', 'dig', 'feed', 'toast']) if (k in b.notify) nt[k] = !!b.notify[k];
    set.notify = JSON.stringify(Object.assign(jparse(acc.notify, {}), nt));
  }
  if (b.done && !acc.setup) { set.setup = 1; set.renamed = t; }   // the 30 days start when the profile is created
  const keys = Object.keys(set);
  if (keys.length) {
    try {
      await env.DB.prepare('UPDATE accounts SET ' + keys.map(k => k + '=?').join(',') + ' WHERE id=?').bind(...keys.map(k => set[k]), acc.id).run();
    } catch (e) {   // two people grabbed the same name#code in the same second: try another code once
      if (!set.name) throw e;
      set.code = await freeCode(env, set.name_key, '');
      await env.DB.prepare('UPDATE accounts SET ' + keys.map(k => k + '=?').join(',') + ' WHERE id=?').bind(...keys.map(k => set[k]), acc.id).run();
    }
  }
  const now2 = await env.DB.prepare('SELECT * FROM accounts WHERE id=?').bind(acc.id).first();
  return json({ ok: true, account: pubAccount(now2, true) });
}

async function meDelete(request, acc, env) {
  let b = {}; try { b = await request.json(); } catch (e) {}
  if (!b || b.confirm !== 'DELETE') return json({ ok: false, error: 'confirm' }, 400);
  const stmts = [
    env.DB.prepare('DELETE FROM sessions WHERE account=?').bind(acc.id),
    env.DB.prepare('DELETE FROM accounts WHERE id=?').bind(acc.id)
  ];
  try { await env.DB.prepare('SELECT 1 FROM scores LIMIT 1').first(); stmts.push(env.DB.prepare('DELETE FROM scores WHERE steamid=?').bind(acc.steamid)); } catch (e) {}
  try { await env.DB.prepare('SELECT 1 FROM collections LIMIT 1').first(); stmts.push(env.DB.prepare('DELETE FROM collections WHERE steamid=?').bind(acc.steamid)); } catch (e) {}
  try { await ensureBackup(env); stmts.push(env.DB.prepare('DELETE FROM backups WHERE account=?').bind(acc.id)); } catch (e) {}
  try {   // 0.9.0 social: follows, likes (given and received), activity, notifications, blocks
    await ensureSocial(env);
    stmts.push(
      env.DB.prepare('DELETE FROM follows WHERE follower=? OR followee=?').bind(acc.id, acc.id),
      env.DB.prepare('UPDATE events SET likes = MAX(0, likes - 1) WHERE id IN (SELECT event FROM likes WHERE account=?)').bind(acc.id),
      env.DB.prepare('DELETE FROM likes WHERE account=? OR event IN (SELECT id FROM events WHERE account=?)').bind(acc.id, acc.id),
      env.DB.prepare('DELETE FROM events WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM notes WHERE account=? OR actor=?').bind(acc.id, acc.id),
      env.DB.prepare('DELETE FROM blocks WHERE blocker=? OR blocked=?').bind(acc.id, acc.id),
      env.DB.prepare('DELETE FROM ratelim WHERE account=?').bind(acc.id));
  } catch (e) {}
  try {   // 0.10.0 seasons: checked games, weekly ranks, medals
    await ensureSeasons(env);
    stmts.push(
      env.DB.prepare('DELETE FROM season_games WHERE steamid=?').bind(acc.steamid),
      env.DB.prepare('DELETE FROM season_week WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM awards WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM leagues WHERE account=?').bind(acc.id));
  } catch (e) {}
  try {   // 0.11 Hunter: my tips (and their votes), my messages, my votes, my seats, my reports, my moderator role
    await ensureHunter(env);
    stmts.push(
      env.DB.prepare('DELETE FROM h_votes WHERE tip IN (SELECT id FROM h_tips WHERE account=?)').bind(acc.id),
      env.DB.prepare('DELETE FROM h_tips WHERE account=?').bind(acc.id),
      env.DB.prepare('UPDATE h_tips SET votes = votes - COALESCE((SELECT v FROM h_votes WHERE h_votes.tip=h_tips.id AND h_votes.account=?), 0) WHERE id IN (SELECT tip FROM h_votes WHERE account=?)').bind(acc.id, acc.id),
      env.DB.prepare('DELETE FROM h_votes WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_seats WHERE account=? OR msg IN (SELECT id FROM h_msgs WHERE account=?)').bind(acc.id, acc.id),
      env.DB.prepare('DELETE FROM h_msgs WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_reps WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_mods WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_own WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_pins WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_live WHERE account=?').bind(acc.id));
  } catch (e) {}
  try {   // 0.12 «Chiedi all'IA»: my votes and reports on the AI answers (the answers themselves belong to the achievement)
    await ensureAi(env);
    stmts.push(
      env.DB.prepare('DELETE FROM h_ai_votes WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_ai_reps WHERE account=?').bind(acc.id));
  } catch (e) {}
  try {   // 0.12 labels: my votes (the labels themselves belong to the achievement)
    await ensureLbl(env);
    stmts.push(
      env.DB.prepare('DELETE FROM h_lbl WHERE account=?').bind(acc.id),
      env.DB.prepare('DELETE FROM h_dif WHERE account=?').bind(acc.id));
  } catch (e) {}
  await env.DB.batch(stmts);
  return json({ ok: true });
}

// --- the little page the browser shows after Steam -------------------------------------------------
function pageLang(request) {
  const l = (request.headers.get('accept-language') || '').slice(0, 2).toLowerCase();
  return ['it', 'en', 'fr', 'de', 'es'].includes(l) ? l : 'en';
}
const AUTH_TXT = {
  it: { ok: 'Accesso riuscito!', okS: 'Puoi chiudere questa scheda e tornare a Fanfara: il tuo profilo è pronto.', no: 'Accesso non riuscito', noS: 'Torna a Fanfara e riprova.', exp: 'Il tempo per accedere è scaduto. Torna a Fanfara e riprova.', ban: 'Questo profilo è sospeso.' },
  en: { ok: 'Signed in!', okS: 'You can close this tab and go back to Fanfara: your profile is ready.', no: 'Sign-in failed', noS: 'Go back to Fanfara and try again.', exp: 'The sign-in took too long. Go back to Fanfara and try again.', ban: 'This profile is suspended.' },
  fr: { ok: 'Connexion réussie !', okS: 'Tu peux fermer cet onglet et revenir à Fanfara : ton profil est prêt.', no: 'Échec de la connexion', noS: 'Reviens dans Fanfara et réessaie.', exp: 'La connexion a pris trop de temps. Reviens dans Fanfara et réessaie.', ban: 'Ce profil est suspendu.' },
  de: { ok: 'Angemeldet!', okS: 'Du kannst diesen Tab schließen und zu Fanfara zurückkehren: dein Profil ist bereit.', no: 'Anmeldung fehlgeschlagen', noS: 'Geh zurück zu Fanfara und versuch es erneut.', exp: 'Die Anmeldung hat zu lange gedauert. Geh zurück zu Fanfara und versuch es erneut.', ban: 'Dieses Profil ist gesperrt.' },
  es: { ok: '¡Sesión iniciada!', okS: 'Puedes cerrar esta pestaña y volver a Fanfara: tu perfil está listo.', no: 'No se pudo iniciar sesión', noS: 'Vuelve a Fanfara e inténtalo de nuevo.', exp: 'El inicio de sesión tardó demasiado. Vuelve a Fanfara e inténtalo de nuevo.', ban: 'Este perfil está suspendido.' }
};
function authPage(lang, ok, why) {
  const T = AUTH_TXT[lang] || AUTH_TXT.en;
  const title = ok ? T.ok : T.no, sub = ok ? T.okS : (why === 'expired' ? T.exp : why === 'banned' ? T.ban : T.noS);
  const icon = ok ? '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>' : '<circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/>';
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fanfara</title>
<style>:root{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(900px 500px at 80% -10%,rgba(255,159,69,.18),transparent 60%),#0a0e17;color:#e8ebf3;font:16px/1.5 'Segoe UI',system-ui,sans-serif}
.c{max-width:440px;margin:24px;padding:34px 30px;text-align:center;background:#161c2b;border:1px solid rgba(255,255,255,.1);border-radius:20px}
.i{width:64px;height:64px;margin:0 auto 16px;border-radius:18px;display:grid;place-items:center;background:${ok ? 'rgba(245,194,66,.15)' : 'rgba(255,107,107,.14)'};color:${ok ? '#F5C242' : '#ff6b6b'}}
.i svg{width:34px;height:34px}h1{margin:0 0 8px;font-size:22px}p{margin:0;color:#8b93a7}b{color:#F5C242}</style></head>
<body><div class="c"><div class="i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></div>
<h1>${title}</h1><p>${sub}</p><p style="margin-top:18px;font-size:13px"><b>Fanfara</b></p></div></body></html>`;
  return new Response(html, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}

async function accountRoute(url, request, env) {
  const p = url.pathname;
  if (p === '/auth/start' && request.method === 'GET') return authStart(url, env);
  if (p === '/auth/return' && request.method === 'GET') return authReturn(url, request, env);
  if (p === '/auth/poll' && request.method === 'GET') return authPoll(url, env);
  const acc = await authAccount(request, env);
  if (!acc) return json({ ok: false, error: 'auth' }, 401);
  if (p === '/me' && request.method === 'GET') return json({ ok: true, account: pubAccount(acc, true) });
  if (p === '/me/profile' && request.method === 'POST') return meProfile(request, acc, env);
  if (p === '/me/delete' && request.method === 'POST') return meDelete(request, acc, env);
  if (p === '/me/backup' && request.method === 'GET') return backupGet(acc, env);
  if (p === '/me/backup' && request.method === 'POST') return backupPut(request, acc, env);
  if (p === '/me/export' && request.method === 'GET') return meExport(acc, env);
  if (p === '/auth/logout' && request.method === 'POST') {
    const m = /^Bearer\s+(\S+)$/.exec(request.headers.get('authorization') || '');
    await env.DB.prepare('DELETE FROM sessions WHERE hash=?').bind(await sha256hex(m[1])).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'not_found' }, 404);
}


// ---------------------------------------------------------------------------
// SOCIAL (0.9.0): follow, likes, activity, blocks, reports — always with a Fanfara account
// ---------------------------------------------------------------------------
//
// Every /s/* call needs «Authorization: Bearer <token>». What another player may see follows their choice:
//   vis «pub» = everyone · «fri» = friends only (Steam friends + people who follow each other) · «pri» = only
//   name, #code and avatar. Blocks work both ways: a blocked player gets «not found».
//   GET  /s/profile?id=            -> a profile (no id = mine), with relation, counts, stats, showcase
//   GET  /s/people?id=&k=followers|following
//   GET  /s/events?id=&before=     -> recent unlocks of a player (with likes)
//   POST /s/events {list:[…]}      -> the app sends my recent unlocks (last 14 days)
//   GET  /s/feed?f=all|fri|perf&before=  -> unlocks of the people I follow
//   POST /s/follow {id,on} · POST /s/like {ev,on} · POST /s/block {id,on} · GET /s/blocked
//   GET  /s/notes · POST /s/notes {seen:true}   -> «X started following you», «X liked …»
//   POST /s/report {id,why}        -> to Giacomo on Discord
//   GET  /s/suggest · GET /s/find?q=Name#1234 · GET /s/coll?id=  (collection of a visible profile)
// 100% games and milestones become activity by themselves when the app sends the score (/lb/submit).
// The leaderboards show Fanfara names; with the variable ACCOUNT_LB = "1" they show ONLY accounts
// (to be set when 0.9.0 is out: before that, players of older versions would vanish from the boards).
//
// Tables (created automatically): follows, blocks, events, likes, notes, reports, ratelim.

const EVENT_DAYS = 14;              // only recent unlocks become activity
const EVENTS_KEEP = 300;            // per player
const LIMITS = { follow: 200, like: 600, report: 5, events: 400, block: 100, backup: 300, export: 10 };   // per day
const MILESTONES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];

let SOC_OK = false;
async function ensureSocial(env) {
  if (SOC_OK) return;
  await ensureAccounts(env);
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS follows (follower TEXT NOT NULL, followee TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (follower, followee))'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS follows_followee ON follows(followee)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS blocks (blocker TEXT NOT NULL, blocked TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (blocker, blocked))'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS blocks_blocked ON blocks(blocked)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, kind TEXT NOT NULL,
      appid INTEGER NOT NULL DEFAULT 0, api TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', game TEXT NOT NULL DEFAULT '', descr TEXT NOT NULL DEFAULT '',
      pct REAL, icon TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0,
      UNIQUE (account, kind, appid, api))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS events_acc_ts ON events(account, ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS likes (event INTEGER NOT NULL, account TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (event, account))'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS likes_account ON likes(account)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, kind TEXT NOT NULL,
      actor TEXT NOT NULL, event INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS notes_acc_ts ON notes(account, ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter TEXT NOT NULL, target TEXT NOT NULL, why TEXT NOT NULL, ts INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS ratelim (account TEXT NOT NULL, kind TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (account, kind, day))')
  ]);
  for (const col of ['prefs TEXT', 'showcase TEXT', 'notify TEXT', 'chron TEXT']) {   // chron: 0.10.1
    try { await env.DB.prepare('ALTER TABLE accounts ADD COLUMN ' + col).run(); } catch (e) { /* already there */ }
  }
  SOC_OK = true;
}

function jparse(s, d) { try { const v = JSON.parse(s || ''); return v == null ? d : v; } catch (e) { return d; } }
function showOf(a) { return Object.assign({ coll: true, stats: true, act: true, steam: false, live: false }, jparse(a.show, {})); }
function okId(s) { return /^[A-Za-z0-9_-]{6,40}$/.test(s || ''); }

// false when the daily limit for this kind of action is reached
async function hit(env, acc, kind, add = 1) {
  const day = Math.floor(now() / 86400);
  const r = await env.DB.prepare('SELECT n FROM ratelim WHERE account=? AND kind=? AND day=?').bind(acc.id, kind, day).first();
  if (r && r.n + add > LIMITS[kind]) return false;
  await env.DB.prepare('INSERT INTO ratelim (account, kind, day, n) VALUES (?,?,?,?) ON CONFLICT(account, kind, day) DO UPDATE SET n = n + ?').bind(acc.id, kind, day, add, add).run();
  if (Math.random() < 0.02) { try { await env.DB.prepare('DELETE FROM ratelim WHERE day < ?').bind(day - 2).run(); } catch (e) {} }
  return true;
}

// what the viewer knows about the owner (one small object per request)
async function relation(viewer, owner, env, ctx) {
  if (viewer.id === owner.id) return { self: true, following: false, followsYou: false, mutual: false, friends: true, blocked: false, blockedYou: false };
  const [f1, f2, b1, b2] = await Promise.all([
    env.DB.prepare('SELECT 1 FROM follows WHERE follower=? AND followee=?').bind(viewer.id, owner.id).first(),
    env.DB.prepare('SELECT 1 FROM follows WHERE follower=? AND followee=?').bind(owner.id, viewer.id).first(),
    env.DB.prepare('SELECT 1 FROM blocks WHERE blocker=? AND blocked=?').bind(viewer.id, owner.id).first(),
    env.DB.prepare('SELECT 1 FROM blocks WHERE blocker=? AND blocked=?').bind(owner.id, viewer.id).first()
  ]);
  const mutual = !!(f1 && f2);
  let steam = false;
  if (!mutual && owner.vis === 'fri') steam = (await steamFriends(viewer, env, ctx)).has(owner.steamid);
  return { self: false, following: !!f1, followsYou: !!f2, mutual, friends: mutual || steam, steamFriend: steam, blocked: !!b1, blockedYou: !!b2 };
}
// the viewer's Steam friends (friend lists are symmetric, so one call serves every owner)
async function steamFriends(viewer, env, ctx) {
  ctx = ctx || {};
  if (!ctx.sf) { try { ctx.sf = new Set(await friendIds(viewer.steamid, env)); } catch (e) { ctx.sf = new Set(); } }
  return ctx.sf;
}
// 'none' (blocked / banned / missing) · 'basic' (name, #code, avatar) · 'full'
function seeLevel(owner, rel) {
  if (!owner || owner.banned) return 'none';
  if (rel.self) return 'full';
  if (rel.blocked || rel.blockedYou) return 'none';
  if (owner.vis === 'pub') return 'full';
  if (owner.vis === 'fri' && rel.friends) return 'full';
  return 'basic';
}
function personOut(a) { const o = { id: a.id, name: a.name, code: a.code, avatar: a.avatar, pioneer: !!a.pioneer }; if (a.cheat === 2) o.asino = true; return o; }

async function accById(env, id) { return okId(id) ? await env.DB.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first() : null; }

async function sProfile(viewer, url, env, ctx) {
  const id = url.searchParams.get('id') || viewer.id;
  const a = id === viewer.id ? viewer : await accById(env, id);
  if (!a) return json({ ok: false, error: 'not_found' }, 404);
  const rel = await relation(viewer, a, env, ctx);
  const lvl = seeLevel(a, rel);
  if (lvl === 'none') return json({ ok: false, error: 'not_found' }, 404);
  const o = personOut(a);
  o.created = a.created; o.vis = a.vis; o.self = rel.self; o.limited = lvl === 'basic';
  o.rel = { following: rel.following, followsYou: rel.followsYou, friends: rel.friends, blocked: rel.blocked };
  if (lvl === 'basic') return json({ ok: true, profile: o });
  const show = showOf(a);
  const [c1, c2, lk, sc, rare] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee=?').bind(a.id).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE follower=?').bind(a.id).first(),
    env.DB.prepare('SELECT COALESCE(SUM(likes),0) AS n FROM events WHERE account=?').bind(a.id).first(),
    env.DB.prepare('SELECT * FROM scores WHERE steamid=?').bind(a.steamid).first().catch(() => null),
    env.DB.prepare("SELECT name, game, pct FROM events WHERE account=? AND kind='ach' AND pct IS NOT NULL ORDER BY pct ASC LIMIT 1").bind(a.id).first()
  ]);
  o.counts = { followers: c1 ? c1.n : 0, following: c2 ? c2.n : 0, likes: lk ? lk.n : 0 };
  try { o.guide = await guideOf(env, a.id); } catch (e) {}   // 0.13 «Guida»: 👍 «Utile» received on Hunter tips
  if (showOf(a).live) { try { const l = await env.DB.prepare('SELECT appid, game, since FROM h_live WHERE account=? AND ts > ?').bind(a.id, now() - LIVE_TTL).first(); if (l) o.playing = { appid: l.appid, game: l.game, min: Math.max(1, Math.round((now() - l.since) / 60)) }; } catch (e) {} }
  o.prefs = jparse(a.prefs, {}); o.showcase = jparse(a.showcase, []);
  if (rel.self) { o.show = show; o.world = !!a.world; o.notify = jparse(a.notify, {}); }
  if (rel.self || show.stats) {
    o.stats = { perfect: sc ? sc.perfect : 0, total: sc ? sc.total : 0, rank: null, rarest: rare || null };
    if (sc && a.world && a.vis !== 'pri') { const r = await worldRank(a.steamid, env); if (r) o.stats.rank = r.rank; }
    o.perf = sc ? jparse(sc.perf, []) : [];
  }
  if (rel.self || show.stats) o.chron = jparse(a.chron, []);   // 0.10.1: Cronache
  if (rel.self || show.coll) {
    try {
      await ensureColl(env);
      const c = await env.DB.prepare('SELECT ts, cards, lvl, rare FROM collections WHERE steamid=?').bind(a.steamid).first();
      let lvl = c ? c.lvl : null, crare = c && c.rare ? jparse(c.rare, null) : null;
      if (c && lvl == null) {   // uploaded before 0.10.0: work it out once now and keep it
        const d = await env.DB.prepare('SELECT data FROM collections WHERE steamid=?').bind(a.steamid).first();
        const sum = d ? await collSummary(d.data) : null;
        if (sum) { lvl = sum.lvl; crare = sum.rare;
          await env.DB.prepare('UPDATE collections SET lvl=?, rare=? WHERE steamid=?').bind(sum.lvl, sum.rare ? JSON.stringify(sum.rare) : null, a.steamid).run(); }
      }
      o.coll = c ? { cards: c.cards, ts: c.ts, lvl } : null;
      // «Il più raro»: the rarest card ever (from the collection), not only the last 14 days of Activity
      if (o.stats && crare && (!o.stats.rarest || crare.pct < o.stats.rarest.pct)) o.stats.rarest = crare;
    } catch (e) { o.coll = null; }
  }
  if (rel.self || show.steam) o.steamid = a.steamid;
  o.act = rel.self || show.act;
  // 0.10.0: season medals (public, like the leaderboards)
  try { await ensureSeasons(env); const m = await env.DB.prepare('SELECT season, place, score FROM awards WHERE account=? ORDER BY season').bind(a.id).all(); o.medals = m.results || []; } catch (e) { o.medals = []; }
  try { const lg = await env.DB.prepare('SELECT season, league, score FROM leagues WHERE account=? ORDER BY season').bind(a.id).all(); o.leagues = lg.results || []; } catch (e) { o.leagues = []; }   // 0.13: league badges
  return json({ ok: true, profile: o });
}

async function canSeeFull(viewer, id, env, ctx) {
  const a = id === viewer.id ? viewer : await accById(env, id);
  if (!a) return null;
  const rel = await relation(viewer, a, env, ctx);
  return seeLevel(a, rel) === 'full' ? { a, rel } : null;
}

async function sPeople(viewer, url, env, ctx) {
  const id = url.searchParams.get('id') || viewer.id, k = url.searchParams.get('k') === 'following' ? 'following' : 'followers';
  const see = await canSeeFull(viewer, id, env, ctx);
  if (!see) return json({ ok: false, error: 'not_found' }, 404);
  const q = k === 'followers'
    ? 'SELECT a.* FROM follows f JOIN accounts a ON a.id=f.follower WHERE f.followee=? AND a.banned=0 ORDER BY f.ts DESC LIMIT 200'
    : 'SELECT a.* FROM follows f JOIN accounts a ON a.id=f.followee WHERE f.follower=? AND a.banned=0 ORDER BY f.ts DESC LIMIT 200';
  const rows = ((await env.DB.prepare(q).bind(id).all()).results) || [];
  return json({ ok: true, people: await decorate(viewer, rows, env) });
}

// people rows -> {id,name,code,avatar,perfect,following} without the ones blocked either way
async function decorate(viewer, rows, env) {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id), st = rows.map(r => r.steamid), qs = ids.map(() => '?').join(',');
  const [fol, bl, sc] = await Promise.all([
    env.DB.prepare('SELECT followee AS id FROM follows WHERE follower=? AND followee IN (' + qs + ')').bind(viewer.id, ...ids).all(),
    env.DB.prepare('SELECT blocked AS id FROM blocks WHERE blocker=? AND blocked IN (' + qs + ') UNION SELECT blocker AS id FROM blocks WHERE blocked=? AND blocker IN (' + qs + ')').bind(viewer.id, ...ids, viewer.id, ...ids).all(),
    env.DB.prepare('SELECT steamid, perfect FROM scores WHERE steamid IN (' + st.map(() => '?').join(',') + ')').bind(...st).all().catch(() => ({ results: [] }))
  ]);
  const F = new Set((fol.results || []).map(r => r.id)), B = new Set((bl.results || []).map(r => r.id)), P = {};
  for (const r of (sc.results || [])) P[r.steamid] = r.perfect;
  return rows.filter(r => !B.has(r.id)).map(r => Object.assign(personOut(r), { perfect: P[r.steamid] || 0, following: F.has(r.id), self: r.id === viewer.id }));
}

function eventOut(e) {
  return { ev: e.id, k: e.kind, appid: e.appid, api: e.api, name: e.name, game: e.game, desc: e.descr, pct: e.pct, icon: e.icon, n: e.n, ts: e.ts, likes: e.likes };
}
async function likedBy(viewer, evs, env) {
  if (!evs.length) return { mine: new Set(), who: {} };
  const ids = evs.map(e => e.id), qs = ids.map(() => '?').join(',');
  const [m, w] = await Promise.all([
    env.DB.prepare('SELECT event FROM likes WHERE account=? AND event IN (' + qs + ')').bind(viewer.id, ...ids).all(),
    env.DB.prepare('SELECT l.event, a.id, a.name, a.avatar FROM likes l JOIN accounts a ON a.id=l.account WHERE l.event IN (' + qs + ') ORDER BY l.ts DESC LIMIT 400').bind(...ids).all()
  ]);
  const who = {};
  for (const r of (w.results || [])) { (who[r.event] = who[r.event] || []); if (who[r.event].length < 3) who[r.event].push({ id: r.id, name: r.name, avatar: r.avatar }); }
  return { mine: new Set((m.results || []).map(r => r.event)), who };
}

async function sEvents(viewer, url, env, ctx) {
  const id = url.searchParams.get('id') || viewer.id;
  const see = await canSeeFull(viewer, id, env, ctx);
  if (!see || (!see.rel.self && !showOf(see.a).act)) return json({ ok: false, error: 'not_found' }, 404);
  const before = clampInt(url.searchParams.get('before'), 0, 4102444800) || 4102444800;
  const rows = ((await env.DB.prepare('SELECT * FROM events WHERE account=? AND ts<? ORDER BY ts DESC LIMIT 30').bind(id, before).all()).results) || [];
  const L = await likedBy(viewer, rows, env);
  return json({ ok: true, events: rows.map(e => Object.assign(eventOut(e), { liked: L.mine.has(e.id), likers: L.who[e.id] || [] })) });
}

async function sEventsPut(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const list = (b && Array.isArray(b.list)) ? b.list.slice(0, 60) : [];
  const t = now();
  const clean = [];
  for (const x of list) {
    if (!x || typeof x !== 'object') continue;
    const appid = clampInt(x.appid, 0, 99999999), ts = clampInt(x.ts, 0, 4102444800);
    const api = clip(x.api, 100);
    if (!appid || !api || ts < t - EVENT_DAYS * 86400 || ts > t + 600) continue;
    const pct = (x.pct == null || x.pct === '') ? null : Math.max(0, Math.min(100, Number(x.pct) || 0));
    const icon = /^[a-f0-9]{40}\.jpg$/i.test(String(x.icon || '')) ? String(x.icon) : '';
    clean.push([viewer.id, 'ach', appid, api, clip(x.name, 120), clip(x.game, 120), clip(x.desc, 240), pct, icon, 0, ts]);
  }
  if (!clean.length) return json({ ok: true, added: 0 });
  if (!(await hit(env, viewer, 'events', clean.length))) return json({ ok: false, error: 'limit' }, 429);
  // sent again later with the real icon / game name (after the game closes): fill in what was missing
  await env.DB.batch(clean.map(v => env.DB.prepare('INSERT INTO events (account, kind, appid, api, name, game, descr, pct, icon, n, ts) VALUES (?,?,?,?,?,?,?,?,?,?,?) ' +
    "ON CONFLICT(account, kind, appid, api) DO UPDATE SET icon = CASE WHEN events.icon = '' THEN excluded.icon ELSE events.icon END, " +
    "game = CASE WHEN events.game = '' THEN excluded.game ELSE events.game END, pct = COALESCE(events.pct, excluded.pct)").bind(...v)));
  await pruneEvents(viewer.id, env);
  return json({ ok: true, added: clean.length });
}
async function pruneEvents(id, env) {
  try { await env.DB.prepare('DELETE FROM events WHERE account=? AND id NOT IN (SELECT id FROM events WHERE account=? ORDER BY ts DESC LIMIT ' + EVENTS_KEEP + ')').bind(id, id).run(); } catch (e) {}
}

// called by /lb/submit: new 100% games and milestones become activity
async function scoreEvents(steamid, oldPerf, newPerf, oldCount, newCount, env) {
  try {
    await ensureSocial(env);
    const a = await env.DB.prepare('SELECT id FROM accounts WHERE steamid=?').bind(steamid).first();
    if (!a) return;
    const t = now(), st = [];
    if (Array.isArray(oldPerf)) {
      const had = new Set(oldPerf.map(g => Number(g[0])));
      for (const g of newPerf) if (!had.has(Number(g[0])) && g[2] > t - EVENT_DAYS * 86400 && g[2] <= t + 600)
        st.push([a.id, 'perfect', Number(g[0]), '', '', clip(g[1], 120), '', null, '', newCount, g[2]]);
    }
    if (oldCount != null) for (const m of MILESTONES) if (oldCount < m && newCount >= m)
      st.push([a.id, 'milestone', 0, String(m), '', '', '', null, '', m, t]);
    if (st.length) await env.DB.batch(st.slice(0, 20).map(v => env.DB.prepare('INSERT OR IGNORE INTO events (account, kind, appid, api, name, game, descr, pct, icon, n, ts) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(...v)));
  } catch (e) { /* activity is a bonus: the score is saved anyway */ }
}

async function sFeed(viewer, url, env, ctx) {
  const f = ['all', 'fri', 'perf'].includes(url.searchParams.get('f')) ? url.searchParams.get('f') : 'all';
  const before = clampInt(url.searchParams.get('before'), 0, 4102444800) || 4102444800;
  const rows = ((await env.DB.prepare(
    'SELECT e.*, a.name AS a_name, a.code AS a_code, a.avatar AS a_avatar, a.vis AS a_vis, a.show AS a_show, a.steamid AS a_steamid FROM events e ' +
    'JOIN follows f ON f.followee=e.account AND f.follower=? JOIN accounts a ON a.id=e.account ' +
    'WHERE a.banned=0 AND e.ts<? ' + (f === 'perf' ? "AND e.kind IN ('perfect','milestone') " : '') + 'ORDER BY e.ts DESC LIMIT 150'
  ).bind(viewer.id, before).all()).results) || [];
  const [mu, bl] = await Promise.all([
    env.DB.prepare('SELECT follower AS id FROM follows WHERE followee=?').bind(viewer.id).all(),
    env.DB.prepare('SELECT blocked AS id FROM blocks WHERE blocker=? UNION SELECT blocker AS id FROM blocks WHERE blocked=?').bind(viewer.id, viewer.id).all()
  ]);
  const M = new Set((mu.results || []).map(r => r.id)), B = new Set((bl.results || []).map(r => r.id));
  const needSteam = rows.some(r => !M.has(r.account) && (r.a_vis === 'fri' || f === 'fri'));
  const SF = needSteam ? await steamFriends(viewer, env, ctx) : new Set();
  const out = [];
  for (const r of rows) {
    if (B.has(r.account) || !showOf({ show: r.a_show }).act || r.a_vis === 'pri') continue;
    const friend = M.has(r.account) || SF.has(r.a_steamid);
    if (r.a_vis === 'fri' && !friend) continue;
    if (f === 'fri' && !friend) continue;
    out.push(r); if (out.length >= 40) break;
  }
  const L = await likedBy(viewer, out, env);
  return json({ ok: true, events: out.map(e => Object.assign(eventOut(e), { who: { id: e.account, name: e.a_name, code: e.a_code, avatar: e.a_avatar }, liked: L.mine.has(e.id), likers: L.who[e.id] || [] })) });
}

async function sFollow(viewer, request, env, ctx) {
  const b = await request.json().catch(() => null);
  if (!b || !okId(b.id) || b.id === viewer.id) return json({ ok: false, error: 'id' }, 400);
  if (viewer.banned) return json({ ok: false, error: 'banned' }, 403);
  const a = await accById(env, b.id);
  if (!a || a.banned) return json({ ok: false, error: 'not_found' }, 404);
  if (!b.on) { await env.DB.prepare('DELETE FROM follows WHERE follower=? AND followee=?').bind(viewer.id, a.id).run(); return json({ ok: true, following: false }); }
  const rel = await relation(viewer, a, env, ctx);
  if (rel.blocked || rel.blockedYou) return json({ ok: false, error: 'not_found' }, 404);
  if (a.vis === 'pri') return json({ ok: false, error: 'private' }, 403);
  if (rel.following) return json({ ok: true, following: true });
  if (!(await hit(env, viewer, 'follow'))) return json({ ok: false, error: 'limit' }, 429);
  const t = now();
  await env.DB.prepare('INSERT OR IGNORE INTO follows (follower, followee, ts) VALUES (?,?,?)').bind(viewer.id, a.id, t).run();
  const old = await env.DB.prepare("SELECT 1 FROM notes WHERE account=? AND kind='follow' AND actor=? AND ts>?").bind(a.id, viewer.id, t - 30 * 86400).first();
  if (!old) await env.DB.prepare("INSERT INTO notes (account, kind, actor, event, ts) VALUES (?, 'follow', ?, 0, ?)").bind(a.id, viewer.id, t).run();
  return json({ ok: true, following: true, mutual: rel.followsYou });
}

async function sLike(viewer, request, env, ctx) {
  const b = await request.json().catch(() => null);
  const evId = b ? clampInt(b.ev, 0, 2147483647) : 0;
  if (!evId) return json({ ok: false, error: 'ev' }, 400);
  if (viewer.banned) return json({ ok: false, error: 'banned' }, 403);
  const e = await env.DB.prepare('SELECT * FROM events WHERE id=?').bind(evId).first();
  if (!e) return json({ ok: false, error: 'not_found' }, 404);
  if (e.account === viewer.id) return json({ ok: false, error: 'own' }, 400);
  const see = await canSeeFull(viewer, e.account, env, ctx);
  if (!see || !showOf(see.a).act) return json({ ok: false, error: 'not_found' }, 404);
  const t = now();
  if (b.on) {
    const had = await env.DB.prepare('SELECT 1 FROM likes WHERE event=? AND account=?').bind(evId, viewer.id).first();
    if (!had) {
      if (!(await hit(env, viewer, 'like'))) return json({ ok: false, error: 'limit' }, 429);
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO likes (event, account, ts) VALUES (?,?,?)').bind(evId, viewer.id, t),
        env.DB.prepare('UPDATE events SET likes = likes + 1 WHERE id=?').bind(evId)
      ]);
      const old = await env.DB.prepare("SELECT 1 FROM notes WHERE account=? AND kind='like' AND actor=? AND event=?").bind(e.account, viewer.id, evId).first();
      if (!old) await env.DB.prepare("INSERT INTO notes (account, kind, actor, event, ts) VALUES (?, 'like', ?, ?, ?)").bind(e.account, viewer.id, evId, t).run();
    }
  } else {
    const had = await env.DB.prepare('SELECT 1 FROM likes WHERE event=? AND account=?').bind(evId, viewer.id).first();
    if (had) await env.DB.batch([
      env.DB.prepare('DELETE FROM likes WHERE event=? AND account=?').bind(evId, viewer.id),
      env.DB.prepare('UPDATE events SET likes = MAX(0, likes - 1) WHERE id=?').bind(evId)
    ]);
  }
  const n = await env.DB.prepare('SELECT likes FROM events WHERE id=?').bind(evId).first();
  return json({ ok: true, liked: !!b.on, likes: n ? n.likes : 0 });
}

async function sBlock(viewer, request, env) {
  const b = await request.json().catch(() => null);
  if (!b || !okId(b.id) || b.id === viewer.id) return json({ ok: false, error: 'id' }, 400);
  if (!b.on) { await env.DB.prepare('DELETE FROM blocks WHERE blocker=? AND blocked=?').bind(viewer.id, b.id).run(); return json({ ok: true, blocked: false }); }
  const a = await accById(env, b.id);
  if (!a) return json({ ok: false, error: 'not_found' }, 404);
  if (!(await hit(env, viewer, 'block'))) return json({ ok: false, error: 'limit' }, 429);
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO blocks (blocker, blocked, ts) VALUES (?,?,?)').bind(viewer.id, a.id, now()),
    env.DB.prepare('DELETE FROM follows WHERE (follower=? AND followee=?) OR (follower=? AND followee=?)').bind(viewer.id, a.id, a.id, viewer.id),
    env.DB.prepare('DELETE FROM notes WHERE account=? AND actor=?').bind(viewer.id, a.id)
  ]);
  return json({ ok: true, blocked: true });
}
async function sBlocked(viewer, env) {
  const rows = ((await env.DB.prepare('SELECT a.* FROM blocks b JOIN accounts a ON a.id=b.blocked WHERE b.blocker=? ORDER BY b.ts DESC LIMIT 200').bind(viewer.id).all()).results) || [];
  return json({ ok: true, people: rows.map(personOut) });
}

// 0.9.1: the red number counts only the notifications the player wants (follows / likes can be switched off)
// and not those from banned accounts — the same ones the list shows
async function unseenNotes(viewer, env) {
  const nt = jparse(viewer.notify, {}), off = [];
  if (nt.fol === false) off.push('follow');
  if (nt.like === false) off.push('like');
  const un = await env.DB.prepare('SELECT COUNT(*) AS n FROM notes n JOIN accounts a ON a.id=n.actor WHERE n.account=? AND n.seen=0 AND a.banned=0' +
    (off.length ? ' AND n.kind NOT IN (' + off.map(() => '?').join(',') + ')' : '')).bind(viewer.id, ...off).first();
  return un ? un.n : 0;
}

async function sNotes(viewer, env) {
  const rows = ((await env.DB.prepare(
    'SELECT n.*, a.name AS a_name, a.code AS a_code, a.avatar AS a_avatar, e.name AS e_name, e.game AS e_game, e.kind AS e_kind, e.n AS e_n FROM notes n ' +
    'JOIN accounts a ON a.id=n.actor LEFT JOIN events e ON e.id=n.event WHERE n.account=? AND a.banned=0 ORDER BY n.ts DESC LIMIT 50'
  ).bind(viewer.id).all()).results) || [];
  const un = { n: await unseenNotes(viewer, env) };
  if (Math.random() < 0.05) { try { await env.DB.prepare('DELETE FROM notes WHERE account=? AND ts<?').bind(viewer.id, now() - 60 * 86400).run(); } catch (e) {} }
  return json({ ok: true, unseen: un ? un.n : 0, notes: rows.map(n => ({ id: n.id, k: n.kind, ts: n.ts, seen: !!n.seen,
    who: { id: n.actor, name: n.a_name, code: n.a_code, avatar: n.a_avatar }, ref: n.ref ? jparse(n.ref, null) : null, ev: n.event ? { ev: n.event, name: n.e_name || '', game: n.e_game || '', k: n.e_kind || '', n: n.e_n || 0 } : null })) });
}

async function sReport(viewer, request, env, ctx) {
  const b = await request.json().catch(() => null);
  if (!b || !okId(b.id) || b.id === viewer.id) return json({ ok: false, error: 'id' }, 400);
  const why = ['name', 'avatar', 'spam', 'other'].includes(b.why) ? b.why : 'other';
  const a = await accById(env, b.id);
  if (!a) return json({ ok: false, error: 'not_found' }, 404);
  if (!(await hit(env, viewer, 'report'))) return json({ ok: false, error: 'limit' }, 429);
  await env.DB.prepare('INSERT INTO reports (reporter, target, why, ts) VALUES (?,?,?,?)').bind(viewer.id, a.id, why, now()).run();
  if (env.DISCORD_WEBHOOK) {
    const msg = { username: 'Fanfara', content: `🚩 **Segnalazione** (${why}) — profilo **${a.name}#${a.code}** (id \`${a.id}\`, avatar \`${a.avatar}\`), segnalato da ${viewer.name}#${viewer.code} (id \`${viewer.id}\`).` };
    const job = fetch(env.DISCORD_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(msg) }).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  }
  return json({ ok: true });
}

async function sSuggest(viewer, env, ctx) {
  const SF = [...(await steamFriends(viewer, env, ctx))].slice(0, 300);
  let rows = [];
  for (let i = 0; i < SF.length; i += 90) {
    const batch = SF.slice(i, i + 90);
    const r = await env.DB.prepare('SELECT * FROM accounts WHERE banned=0 AND setup=1 AND vis!=\'pri\' AND steamid IN (' + batch.map(() => '?').join(',') + ')').bind(...batch).all();
    rows = rows.concat((r.results || []).map(x => Object.assign(x, { why: 'steam' })));
  }
  try {
    const top = await env.DB.prepare("SELECT a.* FROM scores s JOIN accounts a ON a.steamid=s.steamid WHERE a.banned=0 AND a.setup=1 AND a.vis='pub' AND a.world=1 ORDER BY s.perfect DESC, s.total DESC LIMIT 12").all();
    rows = rows.concat((top.results || []).map(x => Object.assign(x, { why: 'top' })));
  } catch (e) {}
  const seen = new Set([viewer.id]), uniq = [];
  for (const r of rows) if (!seen.has(r.id)) { seen.add(r.id); uniq.push(r); }
  const why = {}; uniq.forEach(r => { why[r.id] = r.why; });
  const out = (await decorate(viewer, uniq, env)).filter(p => !p.following).slice(0, 8).map(p => Object.assign(p, { why: why[p.id] }));
  return json({ ok: true, people: out });
}

async function sFind(viewer, url, env) {
  const q = cleanName(url.searchParams.get('q') || '').replace(/^@/, '');
  const m = /^(.*?)\s*#\s*(\d{4,6})$/.exec(q), name = m ? m[1] : q;
  if (name.length < 2) return json({ ok: true, people: [] });
  const key = nameKey(name);
  const r = m ? await env.DB.prepare('SELECT * FROM accounts WHERE name_key=? AND code=? AND banned=0 AND setup=1').bind(key, m[2]).all()
              : await env.DB.prepare('SELECT * FROM accounts WHERE name_key=? AND banned=0 AND setup=1 LIMIT 20').bind(key).all();
  return json({ ok: true, people: await decorate(viewer, (r.results || []), env) });
}

async function sColl(viewer, url, env, ctx) {
  const id = url.searchParams.get('id') || viewer.id;
  const see = await canSeeFull(viewer, id, env, ctx);
  if (!see || (!see.rel.self && !showOf(see.a).coll)) return json({ ok: false, error: 'not_found' }, 404);
  await ensureColl(env);
  const row = await env.DB.prepare('SELECT ts, cards, data FROM collections WHERE steamid=?').bind(see.a.steamid).first();
  if (!row) return json({ ok: false, error: 'none' });
  return json({ ok: true, ts: row.ts, cards: row.cards, name: see.a.name, code: see.a.code, avatar: see.a.avatar, data: row.data });
}

// ---------------------------------------------------------------------------
// 0.11 «Hunter»: tips and discussions for every achievement, written by players.
// Only with a Fanfara profile (/s/h/…, token added by the app). Tables are created automatically:
//   h_tips   one tip per player per achievement (only who unlocked it), voted Useful / not
//   h_votes  the votes on tips
//   h_msgs   discussion messages (only who owns the game); parent = the message answered; kind 'grp' = «Cerco gruppo»
//   h_seats  who said «Ci sto» to a «Cerco gruppo»
//   h_reps   reports; 3 reports hide a post until a moderator looks at it
//   h_mods   moderators (level 1: hide / restore / mark spoiler; level 2: also delete for good)
//   h_own    6-hour memory of «does this player own the game / which achievements did they unlock»
// ---------------------------------------------------------------------------
const H_MODS = [['alarion', '4257', 1], ['jackpingruz', '2705', 1]];   // name key + code, level
const H_LANGS = ['it', 'en', 'fr', 'de', 'es'];
const H_LINK = /(https?:\/\/|www\.|discord\.gg|\b[a-z0-9-]+\.(com|net|org|it|gg|io|ly|ru|xyz|tv|me)\b)/i;
const H_BAD = /\b(negr[oi]|frocio|ricchion[ei]|nigg(a|er)s?|faggots?|retard(ed)?|kys|schwuchtel|maricon(es)?|pédé|bougnoule)\b/i;
Object.assign(LIMITS, { h_tip: 30, h_msg: 80, h_vote: 400, h_seat: 60, h_rep: 20, h_pins: 300, h_live: 1500 });

let H_OK = false;
async function ensureHunter(env) {
  if (H_OK) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS h_tips (id INTEGER PRIMARY KEY AUTOINCREMENT, appid INTEGER NOT NULL, api TEXT NOT NULL, account TEXT NOT NULL,
      lang TEXT NOT NULL, txt TEXT NOT NULL, spo TEXT NOT NULL DEFAULT '', votes INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, upd INTEGER NOT NULL, UNIQUE (appid, api, account))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS h_tips_game ON h_tips(appid, api)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_votes (tip INTEGER NOT NULL, account TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (tip, account))'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS h_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, appid INTEGER NOT NULL, api TEXT NOT NULL, account TEXT NOT NULL,
      parent INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'msg', lang TEXT NOT NULL, txt TEXT NOT NULL, spo INTEGER NOT NULL DEFAULT 0,
      un INTEGER NOT NULL DEFAULT 0, meta TEXT NOT NULL DEFAULT '', hidden INTEGER NOT NULL DEFAULT 0, reps INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS h_msgs_game ON h_msgs(appid, api, parent)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_seats (msg INTEGER NOT NULL, account TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (msg, account))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_reps (k TEXT NOT NULL, id INTEGER NOT NULL, account TEXT NOT NULL, why TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (k, id, account))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_mods (account TEXT PRIMARY KEY, level INTEGER NOT NULL, ts INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_own (account TEXT NOT NULL, appid INTEGER NOT NULL, own INTEGER NOT NULL, unl TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (account, appid))'),
    // 0.13: the achievements a player pinned (to tell them when someone writes a tip there); names in the player's language
    env.DB.prepare("CREATE TABLE IF NOT EXISTS h_pins (account TEXT NOT NULL, appid INTEGER NOT NULL, api TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', game TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, PRIMARY KEY (account, appid, api))"),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS h_pins_ach ON h_pins(appid, api)'),
    // 0.13 «In gioco ora»: the game being played now, only for who turned on «Mostra a cosa sto giocando» (no history kept)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS h_live (account TEXT PRIMARY KEY, appid INTEGER NOT NULL, game TEXT NOT NULL DEFAULT '', since INTEGER NOT NULL, ts INTEGER NOT NULL)"),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS h_live_app ON h_live(appid, ts)')
  ]);
  try { await env.DB.prepare('ALTER TABLE notes ADD COLUMN ref TEXT').run(); } catch (e) { /* already there */ }
  // the first moderators (by name#code, as soon as their profiles exist)
  for (const [k, code, lv] of H_MODS) {
    try {
      const a = await env.DB.prepare('SELECT id FROM accounts WHERE name_key=? AND code=?').bind(k, code).first();
      if (a) await env.DB.prepare('INSERT OR IGNORE INTO h_mods (account, level, ts) VALUES (?,?,?)').bind(a.id, lv, now()).run();
    } catch (e) {}
  }
  H_OK = true;
}

async function hModLevel(env, acc) {
  const r = await env.DB.prepare('SELECT level FROM h_mods WHERE account=?').bind(acc.id).first();
  return r ? r.level : 0;
}

// Does this player own the game, and which achievements did they unlock? From Steam, remembered 6 hours
// (fresh = ask again if the memory is older than 2 minutes: right after an unlock the tip box must open).
async function hOwn(env, acc, appid, fresh) {
  const t = now();
  const row = await env.DB.prepare('SELECT own, unl, ts FROM h_own WHERE account=? AND appid=?').bind(acc.id, appid).first();
  if (row && t - row.ts < (fresh ? 120 : 6 * 3600)) return { own: row.own, unl: jparse(row.unl, []) };
  const r = await fetch(`${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?key=${env.STEAM_KEY}&steamid=${acc.steamid}&appid=${appid}&format=json`);
  let own = 0, unl = [];
  const j = await r.json().catch(() => ({}));
  const ps = j && j.playerstats;
  if (r.status === 403 || /not public|private/i.test(String((ps && ps.error) || ''))) own = -1;   // hidden by Steam privacy
  else if (r.ok && ps && ps.success !== false && Array.isArray(ps.achievements)) { own = 1; unl = ps.achievements.filter(a => a.achieved === 1).map(a => a.apiname); }
  else if (!r.ok && r.status !== 400) return row ? { own: row.own, unl: jparse(row.unl, []) } : { own: 0, unl: [], busy: true };   // Steam busy: keep what we knew
  await env.DB.prepare('INSERT INTO h_own (account, appid, own, unl, ts) VALUES (?,?,?,?,?) ON CONFLICT(account, appid) DO UPDATE SET own=excluded.own, unl=excluded.unl, ts=excluded.ts')
    .bind(acc.id, appid, own, JSON.stringify(unl), t).run();
  return { own, unl };
}

function hText(raw, max) {
  const s = String(raw == null ? '' : raw).normalize('NFKC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (s.length < 3) return { error: 'short' };
  if (s.length > max) return { error: 'long' };
  if (H_LINK.test(s)) return { error: 'link' };
  if (H_BAD.test(s)) return { error: 'words' };
  return { txt: s };
}
const hLang = l => H_LANGS.includes(l) ? l : 'en';
const hApi = s => typeof s === 'string' && s.length > 0 && s.length <= 128 ? s : null;
const hApp = n => { n = Number(n); return Number.isInteger(n) && n > 0 && n < 1e8 ? n : 0; };
// a «Cerco gruppo» stays open 24 hours, or until 3 hours after the chosen day and time
function hGrpEnd(m, ts) { return m && m.at ? Number(m.at) + 3 * 3600 : ts + 86400; }
function hWho(r, p) { return { id: r[p + 'id'], name: r[p + 'name'], code: r[p + 'code'], avatar: r[p + 'avatar'] }; }

// 0.13 «Guida»: the 👍 «Utile» a player received on their visible Hunter tips (only the positive part of each tip counts)
async function guideOf(env, id) {
  const r = await env.DB.prepare('SELECT COALESCE(SUM(MAX(votes,0)),0) AS g FROM h_tips WHERE account=? AND hidden=0').bind(id).first();
  return r ? r.g : 0;
}
async function guidesOf(env, ids) {
  const out = {}; ids = [...new Set(ids)].slice(0, 100); if (!ids.length) return out;
  const rows = (await env.DB.prepare(`SELECT account, COALESCE(SUM(MAX(votes,0)),0) AS g FROM h_tips WHERE hidden=0 AND account IN (${ids.map(() => '?').join(',')}) GROUP BY account`).bind(...ids).all()).results || [];
  rows.forEach(r => { out[r.account] = r.g; }); return out;
}
// 0.13 «In gioco ora»: the app sends the running game every 3 minutes (appid 0 = closed); kept only while fresh
const LIVE_TTL = 330;
async function hLive(viewer, request, env) {
  const b = await request.json().catch(() => null);
  if (!showOf(viewer).live || !(b && hApp(b.appid))) { await env.DB.prepare('DELETE FROM h_live WHERE account=?').bind(viewer.id).run(); return json({ ok: true, off: !showOf(viewer).live }); }
  if (!(await hit(env, viewer, 'h_live'))) return json({ ok: false, error: 'limit' }, 429);
  const appid = hApp(b.appid), game = String(b.game || '').slice(0, 120), t = now();
  const old = await env.DB.prepare('SELECT appid, since, ts FROM h_live WHERE account=?').bind(viewer.id).first();
  const since = old && old.appid === appid && t - old.ts < LIVE_TTL + 300 ? old.since : t;
  await env.DB.prepare('INSERT INTO h_live (account, appid, game, since, ts) VALUES (?,?,?,?,?) ON CONFLICT(account) DO UPDATE SET appid=excluded.appid, game=excluded.game, since=excluded.since, ts=excluded.ts')
    .bind(viewer.id, appid, game, since, t).run();
  return json({ ok: true });
}
// who the viewer may see playing now: switch on, fresh, not banned, no blocks either way, profile public or «friends» and friends; people followed first
async function liveFor(viewer, env, ctx, appid) {
  const t = now();
  const rows = (await env.DB.prepare(`SELECT l.appid, l.game, l.since, a.* FROM h_live l JOIN accounts a ON a.id=l.account
    WHERE l.ts > ? ${appid ? 'AND l.appid=?' : ''} AND l.account<>? AND a.banned=0 AND a.setup=1 AND a.vis<>'pri'
      AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker=? AND k.blocked=a.id) OR (k.blocker=a.id AND k.blocked=?))
    ORDER BY l.since ASC LIMIT 200`).bind(...[t - LIVE_TTL].concat(appid ? [appid] : [], [viewer.id, viewer.id, viewer.id])).all()).results || [];
  const mine = rows.filter(a => showOf(a).live);
  if (!mine.length) return [];
  const fol = new Set(((await env.DB.prepare(`SELECT followee FROM follows WHERE follower=? AND followee IN (${mine.map(() => '?').join(',')})`).bind(viewer.id, ...mine.map(a => a.id)).all()).results || []).map(r => r.followee));
  const back = new Set(((await env.DB.prepare(`SELECT follower FROM follows WHERE followee=? AND follower IN (${mine.map(() => '?').join(',')})`).bind(viewer.id, ...mine.map(a => a.id)).all()).results || []).map(r => r.follower));
  let sf = null;
  const out = [];
  for (const a of mine) {
    let ok = a.vis === 'pub' || (fol.has(a.id) && back.has(a.id));
    if (!ok && a.vis === 'fri') { if (!sf) sf = await steamFriends(viewer, env, ctx); ok = sf.has(a.steamid); }
    if (ok) out.push({ who: personOut(a), appid: a.appid, n: a.game || '', min: Math.max(1, Math.round((t - a.since) / 60)), fol: fol.has(a.id) });
  }
  out.sort((x, y) => (y.fol - x.fol) || (y.min - x.min));
  return out;
}
async function liveCounts(env, appids) {
  const o = {}; if (!appids.length) return o;
  const rows = (await env.DB.prepare(`SELECT appid, COUNT(*) AS n FROM h_live WHERE ts > ? AND appid IN (${appids.map(() => '?').join(',')}) GROUP BY appid`).bind(now() - LIVE_TTL, ...appids).all()).results || [];
  rows.forEach(r => { o[r.appid] = r.n; }); return o;
}

// 0.13 Community: anonymous weekly totals (no names of people), remembered 10 minutes
//   play  games with the most Fanfara players unlocking achievements in the last 7 days (+ how many in the last 45 min = «playing now»)
//   talk  games with the most tips + messages in the last 7 days
//   hard  lowest average completion among the Fanfara players who opened the game in Hunter (at least 2 of them)
//   tips  for the «you own it and never opened it» list (sent by the app, its own library): how many tips each game has
let COMM_CACHE = null;
async function hCommunity(viewer, url, env, ctx) {
  const t = now();
  if (!COMM_CACHE || t - COMM_CACHE.at > 600) {
    const wk = t - 7 * 86400, live = t - 45 * 60;
    const [play, talk, hardRaw] = await Promise.all([
      env.DB.prepare(`SELECT e.appid, MAX(e.game) AS n, COUNT(DISTINCT e.account) AS hunters, COUNT(*) AS unl,
          COUNT(DISTINCT CASE WHEN e.ts > ? THEN e.account END) AS now
        FROM events e JOIN accounts a ON a.id=e.account WHERE e.kind='ach' AND e.ts > ? AND e.appid > 0 AND a.banned=0
        GROUP BY e.appid ORDER BY hunters DESC, unl DESC LIMIT 5`).bind(live, wk).all(),
      env.DB.prepare(`SELECT appid, SUM(tc) AS tips, SUM(mc) AS talk, SUM(tc + mc) AS msgs FROM (
          SELECT t.appid, COUNT(*) AS tc, 0 AS mc FROM h_tips t JOIN accounts a ON a.id=t.account WHERE t.ts > ? AND t.hidden=0 AND a.banned=0 GROUP BY t.appid
          UNION ALL
          SELECT m.appid, 0 AS tc, COUNT(*) AS mc FROM h_msgs m JOIN accounts a ON a.id=m.account WHERE m.ts > ? AND m.hidden=0 AND a.banned=0 GROUP BY m.appid)
        GROUP BY appid ORDER BY msgs DESC LIMIT 5`).bind(wk, wk).all(),
      env.DB.prepare(`SELECT o.appid, COUNT(*) AS hunters, AVG(json_array_length(o.unl)) AS avgu
        FROM h_own o JOIN accounts a ON a.id=o.account WHERE o.own=1 AND a.banned=0 AND o.ts > ?
        GROUP BY o.appid HAVING hunters >= 2 ORDER BY hunters DESC LIMIT 12`).bind(t - 60 * 86400).all()
    ]);
    const P = (play.results || []).map(x => ({ appid: x.appid, n: x.n || '', hunters: x.hunters, unl: x.unl, now: x.now || 0 }));
    const T = (talk.results || []).map(x => ({ appid: x.appid, n: '', msgs: x.msgs, tips: x.tips || 0, talk: x.talk || 0 }));   // 1/1/2027: tips and messages told apart
    // completion needs the number of achievements of each game (Steam schema, cached a day)
    const H = [];
    for (const x of (hardRaw.results || [])) {
      let sch = null; try { sch = await aiSchema(env, ctx, x.appid); } catch (e) {}
      const tot = sch ? Object.keys(sch.sch || sch).filter(k => k !== '_g').length : 0;
      if (tot < 5) continue;
      H.push({ appid: x.appid, n: (sch && (sch.game || sch._g)) || '', hunters: x.hunters, avg: Math.max(0, Math.min(100, Math.round(100 * x.avgu / tot))) });
    }
    H.sort((a, b) => a.avg - b.avg || b.hunters - a.hunters);
    const hard = H.slice(0, 5);
    // names: from the unlock feed first, then from the Steam schema
    const need = [...new Set(T.concat(hard).filter(x => !x.n).map(x => x.appid))];
    if (need.length) {
      const rows = (await env.DB.prepare(`SELECT appid, MAX(game) AS n FROM events WHERE appid IN (${need.map(() => '?').join(',')}) AND game<>'' GROUP BY appid`).bind(...need).all()).results || [];
      const nm = {}; rows.forEach(r => { nm[r.appid] = r.n; });
      for (const x of T.concat(hard)) {
        if (!x.n && nm[x.appid]) x.n = nm[x.appid];
        if (!x.n) { try { const sch = await aiSchema(env, ctx, x.appid); x.n = (sch && (sch.game || sch._g)) || ''; } catch (e) {} }
      }
    }
    COMM_CACHE = { at: t, play: P, talk: T, hard };
  }
  const ids = String(url.searchParams.get('shelf') || '').split(/[.,]/).map(hApp).filter(Boolean).slice(0, 60);
  const tips = {};
  if (ids.length) {
    const rows = (await env.DB.prepare(`SELECT appid, COUNT(*) AS n FROM h_tips WHERE hidden=0 AND appid IN (${ids.map(() => '?').join(',')}) GROUP BY appid`).bind(...ids).all()).results || [];
    rows.forEach(r => { tips[r.appid] = r.n; });
  }
  let live = [], play = COMM_CACHE.play;
  try {
    live = (await liveFor(viewer, env, ctx, 0)).slice(0, 12);
    const lc = await liveCounts(env, play.map(x => x.appid));
    play = play.map(x => Object.assign({}, x, { now: Math.max(x.now || 0, lc[x.appid] || 0) }));
  } catch (e) {}
  return json({ ok: true, play, talk: COMM_CACHE.talk, hard: COMM_CACHE.hard, tips, live });
}

// the 5 players with the most useful tips, and where the viewer stands; the top list is remembered 10 minutes
let GUIDES_CACHE = null;
async function hGuides(viewer, env) {
  const t = now();
  if (!GUIDES_CACHE || t - GUIDES_CACHE.at > 600) {
    const rows = (await env.DB.prepare(`SELECT a.id, a.name, a.code, a.avatar, SUM(MAX(t.votes,0)) AS g, COUNT(*) AS n
      FROM h_tips t JOIN accounts a ON a.id=t.account WHERE t.hidden=0 AND a.banned=0 AND a.setup=1
      GROUP BY t.account HAVING g>0 ORDER BY g DESC, n DESC LIMIT 20`).all()).results || [];
    GUIDES_CACHE = { at: t, rows };
  }
  const blocked = new Set(((await env.DB.prepare('SELECT blocked FROM blocks WHERE blocker=?').bind(viewer.id).all()).results || []).map(r => r.blocked));
  const top = GUIDES_CACHE.rows.filter(r => !blocked.has(r.id)).slice(0, 5).map(r => ({ who: { id: r.id, name: r.name, code: r.code, avatar: r.avatar }, votes: r.g, tips: r.n }));
  const mine = await guideOf(env, viewer.id);
  let me = { votes: mine, rank: 0 };
  if (mine > 0) {
    const above = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT t.account FROM h_tips t JOIN accounts a ON a.id=t.account
      WHERE t.hidden=0 AND a.banned=0 GROUP BY t.account HAVING SUM(MAX(t.votes,0)) > ?)`).bind(mine).first();
    me.rank = (above ? above.n : 0) + 1;
  }
  return json({ ok: true, top, me });
}

// Steam: how many people are playing right now (public figure), remembered 5 minutes
async function hNowPlaying(appid, ctx) {
  const key = new Request('https://cache.fanfara/hnow/' + appid);
  try { const c = await caches.default.match(key); if (c) return (await c.json()).n; } catch (e) {}
  let n = null;
  try {
    const r = await fetch(`${STEAM}/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appid}&format=json`);
    const j = await r.json(); if (j && j.response && j.response.result === 1) n = j.response.player_count;
  } catch (e) {}
  try { ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify({ n }), { headers: { 'Cache-Control': 'max-age=300' } }))); } catch (e) {}
  return n;
}

// the numbers of a game: tips / messages / open groups per achievement, the best tip of each, players now
async function hGame(viewer, url, env, ctx) {
  const appid = hApp(url.searchParams.get('appid')); if (!appid) return json({ ok: false, error: 'appid' }, 400);
  const t = now();
  const [tc, mc, gc, best, mod, np] = await Promise.all([
    env.DB.prepare('SELECT api, COUNT(*) AS n FROM h_tips WHERE appid=? AND hidden=0 GROUP BY api').bind(appid).all(),
    env.DB.prepare("SELECT api, COUNT(*) AS n FROM h_msgs WHERE appid=? AND hidden=0 AND parent=0 GROUP BY api").bind(appid).all(),
    env.DB.prepare("SELECT api, meta, ts FROM h_msgs WHERE appid=? AND hidden=0 AND kind='grp' AND parent=0 AND ts>?").bind(appid, t - 15 * 86400).all(),
    env.DB.prepare(`SELECT * FROM (SELECT t.api, t.txt, t.lang, t.votes, a.name AS a_name, ROW_NUMBER() OVER (PARTITION BY t.api ORDER BY t.votes DESC, t.ts ASC) AS rk
      FROM h_tips t JOIN accounts a ON a.id=t.account WHERE t.appid=? AND t.hidden=0 AND a.banned=0) WHERE rk=1`).bind(appid).all(),
    hModLevel(env, viewer),
    hNowPlaying(appid, ctx)
  ]);
  const counts = {};
  const put = (rows, k) => (rows.results || []).forEach(r => { (counts[r.api] = counts[r.api] || { t: 0, m: 0, g: 0 })[k] = r.n; });
  put(tc, 't'); put(mc, 'm');
  (gc.results || []).forEach(r => { if (t < hGrpEnd(jparse(r.meta, {}), r.ts)) (counts[r.api] = counts[r.api] || { t: 0, m: 0, g: 0 }).g++; });   // open groups only
  const top = {}; (best.results || []).forEach(r => { top[r.api] = { txt: r.txt, lang: r.lang, votes: r.votes, who: r.a_name }; });
  let ai = [];
  try { await ensureAi(env); ai = ((await env.DB.prepare("SELECT DISTINCT api FROM h_ai WHERE appid=? AND state='ok' AND model LIKE ?").bind(appid, '%|' + AI_VER).all()).results || []).map(r => r.api); } catch (e) {}
  let L = { lbl: {}, dif: {}, scan: '', row: null };
  try { L = await lblGame(env, appid); } catch (e) {}
  let live = [], liveN = 0;
  try { live = (await liveFor(viewer, env, ctx, appid)).slice(0, 8); liveN = (await liveCounts(env, [appid]))[appid] || 0;
    const self = await env.DB.prepare('SELECT 1 FROM h_live WHERE account=? AND appid=? AND ts > ?').bind(viewer.id, appid, now() - LIVE_TTL).first(); if (self) liveN = Math.max(0, liveN - 1); } catch (e) {}   // 0.13 «Con te ci giocano»
  return json({ ok: true, appid, now: np, counts, best: top, mod, ai, lbl: L.lbl, dif: L.dif, scan: L.scan, scanDue: lblDue(env, L.row), scanWhy: lblWhy(L.row), live, liveN });
}

// one achievement: its tips and its discussion, and what this player may do there
async function hAch(viewer, url, env) {
  const appid = hApp(url.searchParams.get('appid')), api = hApi(url.searchParams.get('api'));
  if (!appid || !api) return json({ ok: false, error: 'args' }, 400);
  const t = now();
  const [own, mod, tips, msgs] = await Promise.all([
    hOwn(env, viewer, appid, false),
    hModLevel(env, viewer),
    env.DB.prepare(`SELECT t.*, a.id AS a_id, a.name AS a_name, a.code AS a_code, a.avatar AS a_avatar, v.v AS my, m.level AS a_mod
      FROM h_tips t JOIN accounts a ON a.id=t.account LEFT JOIN h_votes v ON v.tip=t.id AND v.account=? LEFT JOIN h_mods m ON m.account=t.account
      WHERE t.appid=? AND t.api=? AND a.banned=0 ORDER BY t.votes DESC, t.ts ASC LIMIT 200`).bind(viewer.id, appid, api).all(),
    env.DB.prepare(`SELECT h.*, a.id AS a_id, a.name AS a_name, a.code AS a_code, a.avatar AS a_avatar, m.level AS a_mod
      FROM h_msgs h JOIN accounts a ON a.id=h.account LEFT JOIN h_mods m ON m.account=h.account
      WHERE h.appid=? AND h.api=? AND a.banned=0 ORDER BY h.ts DESC LIMIT 400`).bind(appid, api).all()
  ]);
  const blocked = new Set(((await env.DB.prepare('SELECT blocked FROM blocks WHERE blocker=?').bind(viewer.id).all()).results || []).map(r => r.blocked));
  const seeHidden = mod > 0;
  const T = (tips.results || []).filter(r => !blocked.has(r.account) && (!r.hidden || seeHidden || r.account === viewer.id)).map(r => ({
    id: r.id, who: hWho(r, 'a_'), lang: r.lang, txt: r.txt, spo: r.spo, votes: r.votes, my: r.my || 0, mine: r.account === viewer.id,
    mod: !!r.a_mod, hidden: !!r.hidden, ts: r.ts }));
  try { const gd = await guidesOf(env, T.map(x => x.who.id)); T.forEach(x => { if (gd[x.who.id]) x.who.guide = gd[x.who.id]; }); } catch (e) {}   // 0.13: the 🧭 Guide tag
  const rows = (msgs.results || []).filter(r => !blocked.has(r.account));
  const groups = rows.filter(r => r.kind === 'grp').map(r => r.id);
  const seats = {};
  if (groups.length) {
    const s = await env.DB.prepare(`SELECT s.msg, a.id, a.name, a.code, a.avatar FROM h_seats s JOIN accounts a ON a.id=s.account WHERE s.msg IN (${groups.map(() => '?').join(',')}) ORDER BY s.ts`).bind(...groups).all();
    (s.results || []).forEach(r => { (seats[r.msg] = seats[r.msg] || []).push({ id: r.id, name: r.name, code: r.code, avatar: r.avatar }); });
  }
  const one = r => {
    const o = { id: r.id, who: hWho(r, 'a_'), lang: r.lang, txt: (r.hidden && !seeHidden && r.account !== viewer.id) ? '' : r.txt, spo: !!r.spo,
      un: !!r.un, mod: !!r.a_mod, hidden: !!r.hidden, mine: r.account === viewer.id, ts: r.ts, kind: r.kind };
    if (r.kind === 'grp') { const m = jparse(r.meta, {}); o.grp = { when: m.when || '', need: m.need || 1, ach: m.ach || '', open: t < hGrpEnd(m, r.ts), at: m.at || 0,
      seats: seats[r.id] || [], joined: (seats[r.id] || []).some(s => s.id === viewer.id) }; }
    return o;
  };
  const top = rows.filter(r => !r.parent).map(one);
  const byParent = {}; rows.filter(r => r.parent).forEach(r => { (byParent[r.parent] = byParent[r.parent] || []).push(one(r)); });
  top.forEach(m => { m.reps = (byParent[m.id] || []).sort((a, b) => a.ts - b.ts); });
  const unl = own.unl.includes(api);
  // 0.12: the AI answer already made for this achievement (in the player's language) shows up by itself, no tap needed
  let ai = null;
  try {
    await ensureAi(env);
    const a = await env.DB.prepare('SELECT h.*, v.v AS my FROM h_ai h LEFT JOIN h_ai_votes v ON v.appid=h.appid AND v.api=h.api AND v.lang=h.lang AND v.account=? WHERE h.appid=? AND h.api=? AND h.lang=?')
      .bind(viewer.id, appid, api, hLang(url.searchParams.get('lang'))).first();
    if (aiFresh(a)) ai = aiOut(a);
  } catch (e) {}
  let lbl = null;
  try { lbl = await lblAch(env, viewer, appid, api); } catch (e) {}
  return json({ ok: true, appid, api, tips: T, msgs: top, ai, lbl,
    me: { own: own.own, unlocked: unl, canTip: own.own === 1 && unl, canTalk: own.own === 1, mod, myTip: T.find(x => x.mine) || null } });
}

async function hTipPut(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api);
  if (!appid || !api) return json({ ok: false, error: 'args' }, 400);
  // 0.13: a tip can be all spoiler (the visible part left empty): then only the hidden part is checked
  const onlySpo = !String((b && b.txt) || '').trim() && String((b && b.spo) || '').trim();
  const x = onlySpo ? { txt: '' } : hText(b.txt, 600); if (x.error) return json({ ok: false, error: x.error }, 400);
  let spo = ''; if (b.spo) { const y = hText(b.spo, 600); if (y.error) return json({ ok: false, error: y.error }, 400); spo = y.txt; }
  let own = await hOwn(env, viewer, appid, false);
  if (!own.unl.includes(api)) own = await hOwn(env, viewer, appid, true);   // just unlocked? ask Steam again
  if (own.own === -1) return json({ ok: false, error: 'private' }, 403);
  if (!own.unl.includes(api)) return json({ ok: false, error: 'locked' }, 403);
  if (!(await hit(env, viewer, 'h_tip'))) return json({ ok: false, error: 'limit' }, 429);
  const t = now();
  const had = await env.DB.prepare('SELECT id FROM h_tips WHERE appid=? AND api=? AND account=?').bind(appid, api, viewer.id).first();
  await env.DB.prepare(`INSERT INTO h_tips (appid, api, account, lang, txt, spo, ts, upd) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(appid, api, account) DO UPDATE SET lang=excluded.lang, txt=excluded.txt, spo=excluded.spo, upd=excluded.upd`)
    .bind(appid, api, viewer.id, hLang(b.lang), x.txt, spo, t, t).run();
  // 0.13: a NEW tip (not an edit) → a notification to everyone who pinned this achievement (not the author, not who blocked them)
  if (!had) {
    try {
      const rows = (await env.DB.prepare(`SELECT p.account, p.name, p.game FROM h_pins p WHERE p.appid=? AND p.api=? AND p.account<>?
        AND NOT EXISTS (SELECT 1 FROM blocks k WHERE k.blocker=p.account AND k.blocked=?) LIMIT 300`).bind(appid, api, viewer.id, viewer.id).all()).results || [];
      if (rows.length) await env.DB.batch(rows.map(p => env.DB.prepare("INSERT INTO notes (account, kind, actor, event, ts, ref) VALUES (?, 'h_tip', ?, 0, ?, ?)")
        .bind(p.account, viewer.id, t, JSON.stringify({ appid, api, name: p.name, game: p.game }))));
    } catch (e) {}
  }
  return json({ ok: true });
}

// 0.13: the pinned achievements of one game (the whole list each time, up to 5), so new tips there can be announced
async function hPins(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid); if (!appid) return json({ ok: false, error: 'appid' }, 400);
  if (!(await hit(env, viewer, 'h_pins'))) return json({ ok: false, error: 'limit' }, 429);
  const game = String((b && b.game) || '').slice(0, 120);
  const items = (Array.isArray(b && b.items) ? b.items : []).map(x => ({ api: hApi(x && x.api), name: String((x && x.name) || '').slice(0, 160) })).filter(x => x.api).slice(0, 5);
  const t = now();
  await env.DB.batch([env.DB.prepare('DELETE FROM h_pins WHERE account=? AND appid=?').bind(viewer.id, appid)]
    .concat(items.map(x => env.DB.prepare('INSERT OR REPLACE INTO h_pins (account, appid, api, name, game, ts) VALUES (?,?,?,?,?,?)').bind(viewer.id, appid, x.api, x.name, game, t))));
  return json({ ok: true, n: items.length });
}

async function hMsgPut(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api);
  if (!appid || !api) return json({ ok: false, error: 'args' }, 400);
  const grp = b.grp && typeof b.grp === 'object';
  const x = hText(b.txt, grp ? 300 : 600); if (x.error) return json({ ok: false, error: x.error }, 400);
  const own = await hOwn(env, viewer, appid, false);
  if (own.own === -1) return json({ ok: false, error: 'private' }, 403);
  if (own.own !== 1) return json({ ok: false, error: 'notowned' }, 403);
  let parent = 0, pRow = null;
  if (b.parent) {
    pRow = await env.DB.prepare('SELECT id, account, appid, api, parent FROM h_msgs WHERE id=?').bind(Number(b.parent) || 0).first();
    if (!pRow || pRow.appid !== appid || pRow.api !== api || pRow.parent) return json({ ok: false, error: 'parent' }, 400);
    parent = pRow.id;
  }
  if (!(await hit(env, viewer, 'h_msg'))) return json({ ok: false, error: 'limit' }, 429);
  let meta = '';
  if (grp && !parent) {
    const need = Math.max(1, Math.min(8, Number(b.grp.need) || 1));
    const when = String(b.grp.when || '').slice(0, 40), ach = String(b.grp.ach || '').slice(0, 120);
    let at = Math.round(Number(b.grp.at) || 0);                       // a chosen day and time (unix seconds), up to 14 days ahead
    const t0 = now(); if (at && (at < t0 - 900 || at > t0 + 14 * 86400)) return json({ ok: false, error: 'when' }, 400);
    meta = JSON.stringify(at ? { need, when, ach, at } : { need, when, ach });
  }
  const t = now();
  const r = await env.DB.prepare('INSERT INTO h_msgs (appid, api, account, parent, kind, lang, txt, spo, un, meta, ts) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .bind(appid, api, viewer.id, parent, meta ? 'grp' : 'msg', hLang(b.lang), x.txt, b.spo ? 1 : 0, own.unl.includes(api) ? 1 : 0, meta, t).run();
  if (pRow && pRow.account !== viewer.id) {
    try { await env.DB.prepare("INSERT INTO notes (account, kind, actor, event, ts, ref) VALUES (?, 'h_reply', ?, 0, ?, ?)")
      .bind(pRow.account, viewer.id, t, JSON.stringify({ appid, api, msg: parent })).run(); } catch (e) {}
  }
  return json({ ok: true, id: r.meta && r.meta.last_row_id });
}

async function hVote(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const id = Number(b && b.id) || 0, v = [1, -1, 0].includes(b && b.v) ? b.v : 0;
  const tip = await env.DB.prepare('SELECT id, account FROM h_tips WHERE id=?').bind(id).first();
  if (!tip) return json({ ok: false, error: 'not_found' }, 404);
  if (tip.account === viewer.id) return json({ ok: false, error: 'own' }, 400);
  if (!(await hit(env, viewer, 'h_vote'))) return json({ ok: false, error: 'limit' }, 429);
  if (v) await env.DB.prepare('INSERT INTO h_votes (tip, account, v) VALUES (?,?,?) ON CONFLICT(tip, account) DO UPDATE SET v=excluded.v').bind(id, viewer.id, v).run();
  else await env.DB.prepare('DELETE FROM h_votes WHERE tip=? AND account=?').bind(id, viewer.id).run();
  await env.DB.prepare('UPDATE h_tips SET votes=(SELECT COALESCE(SUM(v),0) FROM h_votes WHERE tip=?) WHERE id=?').bind(id, id).run();
  const r = await env.DB.prepare('SELECT votes FROM h_tips WHERE id=?').bind(id).first();
  return json({ ok: true, votes: r ? r.votes : 0 });
}

async function hSeat(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const id = Number(b && b.id) || 0, on = !!(b && b.on);
  const m = await env.DB.prepare("SELECT id, account, appid, api, meta, ts, hidden FROM h_msgs WHERE id=? AND kind='grp'").bind(id).first();
  if (!m || m.hidden) return json({ ok: false, error: 'not_found' }, 404);
  if (m.account === viewer.id) return json({ ok: false, error: 'own' }, 400);
  if (on) {
    if (now() >= hGrpEnd(jparse(m.meta, {}), m.ts)) return json({ ok: false, error: 'closed' }, 400);
    const own = await hOwn(env, viewer, m.appid, false);
    if (own.own !== 1) return json({ ok: false, error: own.own === -1 ? 'private' : 'notowned' }, 403);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM h_seats WHERE msg=?').bind(id).first();
    if (n && n.n >= (jparse(m.meta, {}).need || 1)) return json({ ok: false, error: 'full' }, 400);
    if (!(await hit(env, viewer, 'h_seat'))) return json({ ok: false, error: 'limit' }, 429);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO h_seats (msg, account, ts) VALUES (?,?,?)').bind(id, viewer.id, now()).run();
    if (r.meta && r.meta.changes) {
      try { await env.DB.prepare("INSERT INTO notes (account, kind, actor, event, ts, ref) VALUES (?, 'h_seat', ?, 0, ?, ?)")
        .bind(m.account, viewer.id, now(), JSON.stringify({ appid: m.appid, api: m.api, msg: id })).run(); } catch (e) {}
    }
  } else await env.DB.prepare('DELETE FROM h_seats WHERE msg=? AND account=?').bind(id, viewer.id).run();
  return json({ ok: true });
}

async function hReport(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const k = b && (b.k === 't' ? 't' : b.k === 'm' ? 'm' : ''), id = Number(b && b.id) || 0;
  const why = ['rude', 'spoiler', 'spam', 'wrong', 'other'].includes(b && b.why) ? b.why : 'other';
  if (!k || !id) return json({ ok: false, error: 'args' }, 400);
  const tbl = k === 't' ? 'h_tips' : 'h_msgs';
  const row = await env.DB.prepare(`SELECT id, account FROM ${tbl} WHERE id=?`).bind(id).first();
  if (!row) return json({ ok: false, error: 'not_found' }, 404);
  if (row.account === viewer.id) return json({ ok: false, error: 'own' }, 400);
  if (!(await hit(env, viewer, 'h_rep'))) return json({ ok: false, error: 'limit' }, 429);
  const r = await env.DB.prepare('INSERT OR IGNORE INTO h_reps (k, id, account, why, ts) VALUES (?,?,?,?,?)').bind(k, id, viewer.id, why, now()).run();
  if (r.meta && r.meta.changes) {
    await env.DB.prepare(`UPDATE ${tbl} SET reps=reps+1, hidden=CASE WHEN reps+1>=3 THEN 1 ELSE hidden END WHERE id=?`).bind(id).run();   // 3 reports: hidden until a moderator looks
  }
  return json({ ok: true });
}

// delete your own tip or message (a moderator can hide / restore / mark as spoiler; level 2 can delete anything)
async function hMod(viewer, request, env) {
  const b = await request.json().catch(() => null);
  const k = b && (b.k === 't' ? 't' : b.k === 'm' ? 'm' : ''), id = Number(b && b.id) || 0, act = b && b.act;
  if (!k || !id || !['del', 'hide', 'show', 'spo'].includes(act)) return json({ ok: false, error: 'args' }, 400);
  const tbl = k === 't' ? 'h_tips' : 'h_msgs';
  const row = await env.DB.prepare(`SELECT id, account FROM ${tbl} WHERE id=?`).bind(id).first();
  if (!row) return json({ ok: false, error: 'not_found' }, 404);
  const lv = await hModLevel(env, viewer), mine = row.account === viewer.id;
  if (act === 'del' && !(mine || lv >= 2)) return json({ ok: false, error: 'forbidden' }, 403);
  if (act !== 'del' && lv < 1) return json({ ok: false, error: 'forbidden' }, 403);
  if (act === 'del') {
    if (k === 't') await env.DB.batch([env.DB.prepare('DELETE FROM h_tips WHERE id=?').bind(id), env.DB.prepare('DELETE FROM h_votes WHERE tip=?').bind(id)]);
    else await env.DB.batch([env.DB.prepare('DELETE FROM h_msgs WHERE id=? OR parent=?').bind(id, id), env.DB.prepare('DELETE FROM h_seats WHERE msg=?').bind(id)]);
  } else if (act === 'hide') await env.DB.prepare(`UPDATE ${tbl} SET hidden=1 WHERE id=?`).bind(id).run();
  else if (act === 'show') await env.DB.batch([env.DB.prepare(`UPDATE ${tbl} SET hidden=0, reps=0 WHERE id=?`).bind(id), env.DB.prepare('DELETE FROM h_reps WHERE k=? AND id=?').bind(k, id)]);
  else if (act === 'spo') {
    if (k === 'm') await env.DB.prepare('UPDATE h_msgs SET spo=1, hidden=0 WHERE id=?').bind(id).run();
    else await env.DB.prepare("UPDATE h_tips SET spo=CASE WHEN spo='' THEN txt ELSE spo END, txt=CASE WHEN spo='' THEN '' ELSE txt END, hidden=0 WHERE id=?").bind(id).run();   // the whole tip goes behind the spoiler
  }
  return json({ ok: true });
}

// moderators: what was reported or hidden, newest first
async function hQueue(viewer, env) {
  const lv = await hModLevel(env, viewer); if (lv < 1) return json({ ok: false, error: 'forbidden' }, 403);
  const q = async (tbl, k) => (((await env.DB.prepare(`SELECT x.id, x.appid, x.api, x.txt, x.hidden, x.reps, x.ts, a.name, a.code,
    (SELECT GROUP_CONCAT(why) FROM h_reps r WHERE r.k='${k}' AND r.id=x.id) AS whys FROM ${tbl} x JOIN accounts a ON a.id=x.account
    WHERE x.reps>0 OR x.hidden=1 ORDER BY x.ts DESC LIMIT 100`).all()).results) || []).map(r => Object.assign(r, { k }));
  const items = (await q('h_tips', 't')).concat(await q('h_msgs', 'm')).sort((a, b) => b.ts - a.ts);
  const mods = ((await env.DB.prepare('SELECT m.level, a.id, a.name, a.code FROM h_mods m JOIN accounts a ON a.id=m.account').all()).results) || [];
  return json({ ok: true, level: lv, items, mods });
}

// ---------------------------------------------------------------------------
// 0.12 Hunter «✨ Chiedi all'IA»: how to unlock an achievement, answered by Google Gemini.
// - Asked only when a player taps the button. The SERVER asks (the key GEMINI_KEY stays here, never in the app).
// - Names come from Steam (English schema + store name), not from the app: nothing the player writes reaches Gemini.
// - One answer per achievement and language, saved in h_ai and reused by everyone. The English answer is the base:
//   other languages are a translation of it (no Google search), so a search is used once per achievement.
// - With GEMINI_GROUND=1 (paid account) the base answer uses «Grounding with Google Search», at most GEMINI_CAP
//   searches per month (default 4500, under Google's 5,000 free ones); over the cap, or without GEMINI_GROUND,
//   Gemini answers from what it knows and the answer is labelled «no sources».
// - Per player: 10 new questions a day (answers already saved are unlimited). Gemini busy → 'busy' + retry seconds.
// - 👍 / 👎 / report: an answer with many 👎 or 3 reports is thrown away and made again at the next tap.
// Tables (created automatically):
//   h_ai       appid, api, lang, txt, src (JSON sources), sugg (Google search chips, only when grounded), grounded,
//              model, up, down, reps, hits, state ('ok' | 'wip'), ts
//   h_ai_votes one vote per player per answer · h_ai_reps one report per player per answer
//   h_ai_use   counters: 'g:YYYY-MM' grounded searches, 'p:YYYY-MM-DD' plain calls, 't:YYYY-MM-DD' translations
// ---------------------------------------------------------------------------
Object.assign(LIMITS, { h_ai: 10, h_aiv: 200 });
const AI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
const AI_VER = 'v3';   // answers saved by an older version are made again (v1 could be cut short by the model's thinking)
let AI_OK = false;
async function ensureAi(env) {
  if (AI_OK) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS h_ai (appid INTEGER NOT NULL, api TEXT NOT NULL, lang TEXT NOT NULL, txt TEXT NOT NULL DEFAULT '',
      src TEXT NOT NULL DEFAULT '[]', sugg TEXT NOT NULL DEFAULT '', grounded INTEGER NOT NULL DEFAULT 0, model TEXT NOT NULL DEFAULT '',
      up INTEGER NOT NULL DEFAULT 0, down INTEGER NOT NULL DEFAULT 0, reps INTEGER NOT NULL DEFAULT 0, hits INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'ok', ts INTEGER NOT NULL, PRIMARY KEY (appid, api, lang))`),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_ai_votes (appid INTEGER NOT NULL, api TEXT NOT NULL, lang TEXT NOT NULL, account TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (appid, api, lang, account))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_ai_reps (appid INTEGER NOT NULL, api TEXT NOT NULL, lang TEXT NOT NULL, account TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (appid, api, lang, account))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_ai_use (k TEXT PRIMARY KEY, n INTEGER NOT NULL)')
  ]);
  AI_OK = true;
}
const aiFresh = (x) => !!(x && x.state === 'ok' && x.txt && String(x.model || '').endsWith('|' + AI_VER));
const aiOut = (r) => ({ lang: r.lang, txt: r.txt, src: jparse(r.src, []), sugg: r.sugg || '', grounded: !!r.grounded, up: r.up, down: r.down, ts: r.ts, hits: r.hits, my: r.my || 0 });
const aiMonth = () => new Date().toISOString().slice(0, 7), aiDay = () => new Date().toISOString().slice(0, 10);
async function aiUse(env, k) { const r = await env.DB.prepare('SELECT n FROM h_ai_use WHERE k=?').bind(k).first(); return r ? r.n : 0; }
async function aiCount(env, k) { await env.DB.prepare('INSERT INTO h_ai_use (k, n) VALUES (?,1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(k).run(); }

// the game's achievement list in English + the game's English name (remembered: 1 day / 7 days)
async function aiSchema(env, ctx, appid) {
  const cget = async (k) => { try { const c = await caches.default.match(new Request('https://cache.fanfara/' + k)); return c ? await c.json() : null; } catch (e) { return null; } };
  const cput = (k, v, age) => { try { ctx.waitUntil(caches.default.put(new Request('https://cache.fanfara/' + k), new Response(JSON.stringify(v), { headers: { 'Cache-Control': 'max-age=' + age } }))); } catch (e) {} };
  let sch = await cget('aisch/' + appid);
  if (!sch) {
    const r = await fetch(`${STEAM}/ISteamUserStats/GetSchemaForGame/v2/?key=${env.STEAM_KEY}&appid=${appid}&l=english&format=json`);
    if (!r.ok) return null;
    const j = await r.json().catch(() => ({}));
    const arr = (j && j.game && j.game.availableGameStats && j.game.availableGameStats.achievements) || [];
    sch = {}; for (const a of arr) if (a.name) sch[a.name] = [a.displayName || '', a.description || '', a.hidden ? 1 : 0];
    sch._g = (j && j.game && j.game.gameName) || '';
    cput('aisch/' + appid, sch, 86400);
  }
  let game = await cget('aigame/' + appid);
  if (!game) {
    try {
      const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic&l=english`);
      const j = await r.json(); const d = j && j[appid] && j[appid].data; game = { n: (d && d.name) || '' };
    } catch (e) { game = { n: '' }; }
    if (game.n) cput('aigame/' + appid, game, 7 * 86400);
  }
  const gname = game.n || (/^ValveTestApp|^\d+$/.test(sch._g) ? '' : sch._g);
  return { sch, game: gname };
}
// the English name and description of one achievement + the game's English name
async function aiNames(env, ctx, appid, api) {
  const S = await aiSchema(env, ctx, appid); if (!S) return null;
  const a = S.sch[api]; if (!a) return null;
  if (!S.game || !a[0]) return null;
  return { game: S.game.slice(0, 120), name: a[0].slice(0, 160), desc: a[1].slice(0, 400), hidden: !!a[2] };
}

// one call to Gemini; ground = use Google search. Returns { txt, src, sugg, model } or { busy, retry } or { error }
// opt.think = a smaller «thinking» budget (faster answers), opt.timeout = give up on a model after this many ms
// and try the next one (a Gemini call that takes ~100 s is cut by the network with a 524)
async function aiCall(env, prompt, ground, light, maxLen, opt) {
  if (!env.GEMINI_KEY) return { error: 'nokey' };
  opt = opt || {};
  const models = [env.GEMINI_MODEL || 'gemini-flash-latest', env.GEMINI_MODEL2 || 'gemini-flash-lite-latest'];
  if (light) models.reverse();   // translations: the lighter model is faster and good enough
  let busy = 0, why = '';
  for (const model of models) {
   let think = opt.think || 0;
   for (let again = 0; again < 2; again++) {
    const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 8192 } };   // Flash models «think» inside this budget: keep it large, the prompt keeps the answer short
    if (think) body.generationConfig.thinkingConfig = { thinkingBudget: think };
    if (ground) body.tools = [{ google_search: {} }];
    let r, timer = null;
    const ac = opt.timeout ? new AbortController() : null;
    if (ac) timer = setTimeout(() => ac.abort(), opt.timeout);
    try {
      r = await fetch(AI_URL + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY }, body: JSON.stringify(body), signal: ac ? ac.signal : undefined });
    } catch (e) { if (timer) clearTimeout(timer); busy = Math.max(busy, 20); why = model + (ac && ac.signal.aborted ? ' timeout' : ' fetch: ' + String(e && e.message || e).slice(0, 120)); break; }
    const j = await r.json().catch(() => null);
    if (timer) clearTimeout(timer);
    const msg = (j && j.error && (j.error.status || '') + ' ' + String(j.error.message || '').slice(0, 160)) || '';
    if (r.status === 400 && think && /think/i.test(msg)) { think = 0; continue; }   // this model doesn't take a thinking budget: ask again without
    if (r.status >= 500 && r.status !== 503) { why = model + ' ' + r.status + ' ' + msg; busy = Math.max(busy, 20); break; }   // 500/502/504/524 (too slow): try the next model
    if (r.status === 429 || r.status === 503) { const ra = Number(r.headers.get('retry-after')) || 15; busy = Math.max(busy, Math.min(60, ra)); why = model + ' ' + r.status + ' ' + msg; break; }   // per-minute limit: try the lighter model
    if (r.status === 404) { why = model + ' 404 ' + msg; break; }   // model name not available: try the next one
    if (!r.ok || !j) { why = model + ' ' + r.status + ' ' + msg; console.log('gemini', why); return { error: 'ai', why }; }
    const c = j.candidates && j.candidates[0];
    const txt = ((c && c.content && c.content.parts) || []).map(p => p.text || '').join('').trim();
    const fin = (c && c.finishReason) || '';
    if (!txt) { const fr = fin || (j.promptFeedback && j.promptFeedback.blockReason) || ''; return { error: 'empty', why: model + ' ' + fr }; }
    if (fin === 'MAX_TOKENS') return { error: 'ai', why: model + ' MAX_TOKENS' };   // cut short: never saved
    const gm = (c && c.groundingMetadata) || {};
    // sources: Google's links (vertexaisearch…) can be opened from the app; any other https link is shown as a name only
    const src = (gm.groundingChunks || []).map(x => x && x.web).filter(Boolean).slice(0, 5)
      .map(w => ({ t: String(w.title || w.domain || '').slice(0, 80), u: /^https:\/\/vertexaisearch\.cloud\.google\.com\//.test(String(w.uri || '')) ? String(w.uri) : '' }))
      .filter(w => w.t || w.u);
    const searched = (gm.webSearchQueries || []).length > 0 || src.length > 0;
    const sugg = (gm.searchEntryPoint && gm.searchEntryPoint.renderedContent) || '';
    return { txt: txt.slice(0, maxLen || 2400), src, sugg: ground ? sugg.slice(0, 20000) : '', model: model + '|' + AI_VER, searched };
   }
  }
  console.log('gemini', why);
  return busy ? { busy: true, retry: busy, why } : { error: 'ai', why };
}

const AI_RULES = 'Answer in at most 130 words. Plain text only: no markdown, no links, no headings. Format: one short first line that says ' +
  'what to do; then 2 to 5 steps, each on its own line starting with "1. ", "2. "...; if the achievement can be missed (lost by going on ' +
  'in the story) or needs online play, add a last line that starts with "! ". If you do not really know how this achievement is unlocked, ' +
  'say so honestly in one sentence instead of guessing.';
const AI_LANG = { it: 'Italian', en: 'English', fr: 'French', de: 'German', es: 'Spanish' };

async function hAiAsk(viewer, request, env, ctx) {
  await ensureAi(env);
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api), lang = hLang(b && b.lang);
  if (!appid || !api) return json({ ok: false, error: 'args' }, 400);
  const out = (r) => json({ ok: true, ai: aiOut(r) });
  const read = async (l) => env.DB.prepare('SELECT h.*, v.v AS my FROM h_ai h LEFT JOIN h_ai_votes v ON v.appid=h.appid AND v.api=h.api AND v.lang=h.lang AND v.account=? WHERE h.appid=? AND h.api=? AND h.lang=?')
    .bind(viewer.id, appid, api, l).first();
  const t = now();
  let row = await read(lang);
  const fresh = aiFresh;
  if (fresh(row)) { ctx.waitUntil(env.DB.prepare('UPDATE h_ai SET hits=hits+1 WHERE appid=? AND api=? AND lang=?').bind(appid, api, lang).run()); return out(row); }
  if (row && row.state === 'wip' && t - row.ts < 150) return json({ ok: false, error: 'busy', retry: 5 }, 200);   // someone else is asking right now
  if (!(await hit(env, viewer, 'h_ai'))) return json({ ok: false, error: 'limit' }, 429);
  const lock = (l) => env.DB.prepare(`INSERT INTO h_ai (appid, api, lang, state, ts) VALUES (?,?,?,'wip',?)
    ON CONFLICT(appid, api, lang) DO UPDATE SET state='wip', ts=excluded.ts`).bind(appid, api, l, t).run();
  const unlock = (l) => env.DB.prepare("DELETE FROM h_ai WHERE appid=? AND api=? AND lang=? AND state='wip'").bind(appid, api, l).run();
  const save = (l, r, grounded) => env.DB.prepare(`INSERT INTO h_ai (appid, api, lang, txt, src, sugg, grounded, model, up, down, reps, hits, state, ts)
    VALUES (?,?,?,?,?,?,?,?,0,0,0,1,'ok',?) ON CONFLICT(appid, api, lang) DO UPDATE SET txt=excluded.txt, src=excluded.src, sugg=excluded.sugg,
    grounded=excluded.grounded, model=excluded.model, up=0, down=0, reps=0, hits=1, state='ok', ts=excluded.ts`)
    .bind(appid, api, l, r.txt, JSON.stringify(r.src || []), r.sugg || '', grounded ? 1 : 0, r.model || '', now()).run();
  // The app waits at most 25 seconds: if Gemini (search + thinking + translation) takes longer, the work goes on in the
  // background and the app is told «busy, ask again in a few seconds»; the next ask finds the answer saved.
  const work = (async () => {
  // 1) the English base answer (with Google search while under the monthly cap)
  let base = await read('en');
  if (!fresh(base)) {
    if (base && base.state === 'wip' && t - base.ts < 150) { await hit(env, viewer, 'h_ai', -1); return json({ ok: false, error: 'busy', retry: 5 }, 200); }
    const nm = await aiNames(env, ctx, appid, api);
    if (!nm) { await hit(env, viewer, 'h_ai', -1); return json({ ok: false, error: 'names' }, 200); }
    await lock('en');
    const cap = Number(env.GEMINI_CAP) > 0 ? Number(env.GEMINI_CAP) : 4500;
    const ground = env.GEMINI_GROUND === '1' && (await aiUse(env, 'g:' + aiMonth())) < cap;
    const prompt = `Steam game: "${nm.game}". Achievement: "${nm.name}"` + (nm.desc ? ` (official description: "${nm.desc}")` : (nm.hidden ? ' (hidden achievement)' : '')) +
      `. Explain to a player how to unlock this achievement.` + (ground ? ' Search the web (guides, wikis, Steam guides) to check the answer before writing.' : '') + ` ${AI_RULES} Write in English.`;
    const r = await aiCall(env, prompt, ground);
    if (r.busy || r.error) { await unlock('en'); await hit(env, viewer, 'h_ai', -1); return json({ ok: false, error: r.busy ? 'busy' : r.error, retry: r.retry || 0, why: r.why || '' }, 200); }
    const grounded = ground && !!r.searched;
    await aiCount(env, ground ? 'g:' + aiMonth() : 'p:' + aiDay());
    await save('en', r, grounded);
    try { await lblFromAnswer(env, appid, api, r.txt); } catch (e) {}
    base = await read('en');
  }
  if (lang === 'en') return out(base);
  // 2) the player's language: a translation of the English answer (no Google search)
  await lock(lang);
  const tr = await aiCall(env, `Translate this text into ${AI_LANG[lang]}. Keep the same lines, the numbers "1. ", "2. " and the "! " at the start ` +
    `of a line. Keep game and achievement names as they are. Plain text only, nothing else.\n\n${base.txt}`, false, true);
  if (tr.busy || tr.error) { await unlock(lang); await hit(env, viewer, 'h_ai', -1); return json({ ok: false, error: tr.busy ? 'busy' : tr.error, retry: tr.retry || 0, why: tr.why || '' }, 200); }
  await aiCount(env, 't:' + aiDay());
  await save(lang, { txt: tr.txt, src: jparse(base.src, []), sugg: base.sugg, model: tr.model }, !!base.grounded);
  return out(await read(lang));
  })();
  const first = await Promise.race([work, new Promise(res => setTimeout(() => res(null), 18000))]);
  if (first) return first;
  ctx.waitUntil(work.catch(() => {}));
  return json({ ok: false, error: 'busy', retry: 5 }, 200);
}

// 👍 (v=1), 👎 (v=-1), no vote (v=0), report (rep=true). Too many 👎 or 3 reports: the answer is made again at the next tap
async function hAiVote(viewer, request, env) {
  await ensureAi(env);
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api), lang = hLang(b && b.lang);
  if (!appid || !api) return json({ ok: false, error: 'args' }, 400);
  if (!(await hit(env, viewer, 'h_aiv'))) return json({ ok: false, error: 'limit' }, 429);
  const row = await env.DB.prepare("SELECT up, down, reps FROM h_ai WHERE appid=? AND api=? AND lang=? AND state='ok'").bind(appid, api, lang).first();
  if (!row) return json({ ok: false, error: 'gone' }, 404);
  if (b.rep) {
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO h_ai_reps (appid, api, lang, account, ts) VALUES (?,?,?,?,?)').bind(appid, api, lang, viewer.id, now()).run();
    if (ins.meta && ins.meta.changes) await env.DB.prepare('UPDATE h_ai SET reps=reps+1 WHERE appid=? AND api=? AND lang=?').bind(appid, api, lang).run();
  } else {
    const v = Number(b.v) === 1 ? 1 : Number(b.v) === -1 ? -1 : 0;
    const old = await env.DB.prepare('SELECT v FROM h_ai_votes WHERE appid=? AND api=? AND lang=? AND account=?').bind(appid, api, lang, viewer.id).first();
    const o = old ? old.v : 0;
    if (v === 0) await env.DB.prepare('DELETE FROM h_ai_votes WHERE appid=? AND api=? AND lang=? AND account=?').bind(appid, api, lang, viewer.id).run();
    else await env.DB.prepare('INSERT INTO h_ai_votes (appid, api, lang, account, v) VALUES (?,?,?,?,?) ON CONFLICT(appid, api, lang, account) DO UPDATE SET v=excluded.v')
      .bind(appid, api, lang, viewer.id, v).run();
    const du = (v === 1 ? 1 : 0) - (o === 1 ? 1 : 0), dd = (v === -1 ? 1 : 0) - (o === -1 ? 1 : 0);
    if (du || dd) await env.DB.prepare('UPDATE h_ai SET up=MAX(0,up+?), down=MAX(0,down+?) WHERE appid=? AND api=? AND lang=?').bind(du, dd, appid, api, lang).run();
  }
  const r = await env.DB.prepare('SELECT up, down, reps FROM h_ai WHERE appid=? AND api=? AND lang=?').bind(appid, api, lang).first();
  if (r && (r.reps >= 3 || (r.down >= 4 && r.down >= 2 * r.up))) {
    // thrown away: if the English base is the bad one, every language goes with it
    if (lang === 'en') await env.DB.prepare('DELETE FROM h_ai WHERE appid=? AND api=?').bind(appid, api).run();
    else await env.DB.prepare('DELETE FROM h_ai WHERE appid=? AND api=? AND lang=?').bind(appid, api, lang).run();
    for (const tb of ['h_ai_votes', 'h_ai_reps'])
      await env.DB.prepare(`DELETE FROM ${tb} WHERE appid=? AND api=?` + (lang === 'en' ? '' : ' AND lang=?')).bind(...(lang === 'en' ? [appid, api] : [appid, api, lang])).run();
    return json({ ok: true, gone: true });
  }
  return json({ ok: true, up: r ? r.up : 0, down: r ? r.down : 0 });
}

// ---------------------------------------------------------------------------
// 0.12 Hunter «etichette»: ⚠️ mis (missable: lost by going on in the story), 🌐 onl (online), 👥 coop, ⏳ lng (long grind)
// + difficulty 1–5. Players vote Sì/No on each label (anyone: you may know it from a guide) and the difficulty (only
// after the unlock). A label shows after 3 «Sì» and more Sì than No. The first labels come from ONE AI check per game
// (Gemini + Google search, saved for everyone) and show dashed with ✨ until players confirm them; 3 «No» (more No
// than Sì) remove them. Tables:
//   h_lbl   (appid, api, k, account) → v 1 / -1
//   h_dif   (appid, api, account) → 1..5
//   h_scan  one row per game: state '' (never checked) | wip | ok | none | err, data = {api: [keys]} proposed by the AI
// ---------------------------------------------------------------------------
const LBL_KEYS = ['mis', 'onl', 'coop', 'lng'];
Object.assign(LIMITS, { h_lbl: 300, h_dif: 200, h_scan: 30 });
let LBL_OK = false;
async function ensureLbl(env) {
  if (LBL_OK) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_lbl (appid INTEGER NOT NULL, api TEXT NOT NULL, k TEXT NOT NULL, account TEXT NOT NULL, v INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (appid, api, k, account))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS h_dif (appid INTEGER NOT NULL, api TEXT NOT NULL, account TEXT NOT NULL, v INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (appid, api, account))'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS h_scan (appid INTEGER PRIMARY KEY, state TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', tries INTEGER NOT NULL DEFAULT 0, model TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL)")
  ]);
  LBL_OK = true;
}
// confirmed by players → 'ok'; proposed by the AI and not voted down → 'ai'; otherwise not shown
function lblState(y, n, ai) {
  if (y >= 3 && y > n) return 'ok';
  if (ai && !(n >= 3 && n > y)) return 'ai';
  return '';
}
// every label and difficulty of one game (for the list, the filters and the summary)
async function lblGame(env, appid) {
  await ensureLbl(env);
  const [votes, dif, row] = await Promise.all([
    env.DB.prepare('SELECT api, k, SUM(CASE WHEN v=1 THEN 1 ELSE 0 END) AS y, SUM(CASE WHEN v=-1 THEN 1 ELSE 0 END) AS n FROM h_lbl WHERE appid=? GROUP BY api, k').bind(appid).all(),
    env.DB.prepare('SELECT api, AVG(v) AS a, COUNT(*) AS n FROM h_dif WHERE appid=? GROUP BY api HAVING COUNT(*) >= 3').bind(appid).all(),
    env.DB.prepare('SELECT * FROM h_scan WHERE appid=?').bind(appid).first()
  ]);
  const ai = row ? jparse(row.data, {}) : {};
  const vk = {}; (votes.results || []).forEach(v => { vk[v.api + '|' + v.k] = v; });
  const keys = new Set(Object.keys(vk));
  Object.keys(ai).forEach(a => (ai[a] || []).forEach(k => keys.add(a + '|' + k)));
  const lbl = {};
  keys.forEach(key => {
    const i = key.lastIndexOf('|'), a = key.slice(0, i), k = key.slice(i + 1);
    if (!LBL_KEYS.includes(k)) return;
    const v = vk[key] || { y: 0, n: 0 };
    const st = lblState(v.y || 0, v.n || 0, (ai[a] || []).includes(k));
    if (st) (lbl[a] = lbl[a] || {})[k] = st;
  });
  const D = {}; (dif.results || []).forEach(d => { D[d.api] = [Math.round(d.a * 10) / 10, d.n]; });
  return { lbl, dif: D, scan: row ? row.state : '', row };
}
// 0.13 «Progressi»: labels and difficulty of several games at once (the almost finished ones), no new AI checks
async function hLbls(viewer, url, env) {
  await ensureLbl(env);
  const ids = [...new Set(String(url.searchParams.get('apps') || '').split(/[.,]/).map(hApp).filter(Boolean))].slice(0, 30);
  if (!ids.length) return json({ ok: true, games: {} });
  const q = ids.map(() => '?').join(',');
  const [votes, dif, scans] = await Promise.all([
    env.DB.prepare(`SELECT appid, api, k, SUM(CASE WHEN v=1 THEN 1 ELSE 0 END) AS y, SUM(CASE WHEN v=-1 THEN 1 ELSE 0 END) AS n FROM h_lbl WHERE appid IN (${q}) GROUP BY appid, api, k`).bind(...ids).all(),
    env.DB.prepare(`SELECT appid, api, AVG(v) AS a, COUNT(*) AS n FROM h_dif WHERE appid IN (${q}) GROUP BY appid, api HAVING COUNT(*) >= 3`).bind(...ids).all(),
    env.DB.prepare(`SELECT appid, data FROM h_scan WHERE appid IN (${q})`).bind(...ids).all()
  ]);
  const games = {};
  const G = (a) => (games[a] = games[a] || { lbl: {}, dif: {} });
  const ai = {}; (scans.results || []).forEach(r => { ai[r.appid] = jparse(r.data, {}); });
  const vk = {}; (votes.results || []).forEach(v => { vk[v.appid + '|' + v.api + '|' + v.k] = v; });
  const keys = new Set(Object.keys(vk));
  Object.keys(ai).forEach(app => Object.keys(ai[app] || {}).forEach(a => (ai[app][a] || []).forEach(k => keys.add(app + '|' + a + '|' + k))));
  keys.forEach(key => {
    const i = key.indexOf('|'), j = key.lastIndexOf('|'), app = Number(key.slice(0, i)), a = key.slice(i + 1, j), k = key.slice(j + 1);
    if (!LBL_KEYS.includes(k)) return;
    const v = vk[key] || { y: 0, n: 0 };
    const st = lblState(v.y || 0, v.n || 0, ((ai[app] || {})[a] || []).includes(k));
    if (st) (G(app).lbl[a] = G(app).lbl[a] || {})[k] = st;
  });
  (dif.results || []).forEach(d => { G(d.appid).dif[d.api] = [Math.round(d.a * 10) / 10, d.n]; });
  return json({ ok: true, games });
}
// the votes of one achievement, for «Com'è questo obiettivo?»
async function lblAch(env, viewer, appid, api) {
  await ensureLbl(env);
  const [votes, dif, row] = await Promise.all([
    env.DB.prepare('SELECT k, v, account FROM h_lbl WHERE appid=? AND api=?').bind(appid, api).all(),
    env.DB.prepare('SELECT v, account FROM h_dif WHERE appid=? AND api=?').bind(appid, api).all(),
    env.DB.prepare('SELECT data FROM h_scan WHERE appid=?').bind(appid).first()
  ]);
  const ai = row ? (jparse(row.data, {})[api] || []) : [];
  const out = { k: {}, dif: { avg: 0, n: 0, my: 0 } };
  LBL_KEYS.forEach(k => { out.k[k] = { y: 0, n: 0, my: 0, ai: ai.includes(k), st: '' }; });
  (votes.results || []).forEach(v => { const o = out.k[v.k]; if (!o) return; if (v.v === 1) o.y++; else if (v.v === -1) o.n++; if (v.account === viewer.id) o.my = v.v; });
  LBL_KEYS.forEach(k => { const o = out.k[k]; o.st = lblState(o.y, o.n, o.ai); });
  let sum = 0; (dif.results || []).forEach(d => { sum += d.v; out.dif.n++; if (d.account === viewer.id) out.dif.my = d.v; });
  out.dif.avg = out.dif.n ? Math.round(sum / out.dif.n * 10) / 10 : 0;
  return out;
}
async function hLblVote(viewer, request, env) {
  await ensureLbl(env);
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api), k = b && b.k;
  if (!appid || !api || !LBL_KEYS.includes(k)) return json({ ok: false, error: 'args' }, 400);
  if (!(await hit(env, viewer, 'h_lbl'))) return json({ ok: false, error: 'limit' }, 429);
  const v = Number(b.v) === 1 ? 1 : Number(b.v) === -1 ? -1 : 0;
  if (v === 0) await env.DB.prepare('DELETE FROM h_lbl WHERE appid=? AND api=? AND k=? AND account=?').bind(appid, api, k, viewer.id).run();
  else await env.DB.prepare('INSERT INTO h_lbl (appid, api, k, account, v, ts) VALUES (?,?,?,?,?,?) ON CONFLICT(appid, api, k, account) DO UPDATE SET v=excluded.v, ts=excluded.ts')
    .bind(appid, api, k, viewer.id, v, now()).run();
  return json({ ok: true, lbl: await lblAch(env, viewer, appid, api) });
}
async function hDifVote(viewer, request, env) {
  await ensureLbl(env);
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid), api = hApi(b && b.api), v = Math.round(Number(b && b.v));
  if (!appid || !api || !(v >= 0 && v <= 5)) return json({ ok: false, error: 'args' }, 400);
  let own = await hOwn(env, viewer, appid, false);
  if (!own.unl.includes(api)) own = await hOwn(env, viewer, appid, true);   // just unlocked? ask Steam again
  if (own.own === -1) return json({ ok: false, error: 'private' }, 403);
  if (!own.unl.includes(api)) return json({ ok: false, error: 'locked' }, 403);
  if (!(await hit(env, viewer, 'h_dif'))) return json({ ok: false, error: 'limit' }, 429);
  if (v === 0) await env.DB.prepare('DELETE FROM h_dif WHERE appid=? AND api=? AND account=?').bind(appid, api, viewer.id).run();
  else await env.DB.prepare('INSERT INTO h_dif (appid, api, account, v, ts) VALUES (?,?,?,?,?) ON CONFLICT(appid, api, account) DO UPDATE SET v=excluded.v, ts=excluded.ts')
    .bind(appid, api, viewer.id, v, now()).run();
  return json({ ok: true, lbl: await lblAch(env, viewer, appid, api) });
}
// The app at game start: the missable achievements of this game that the player hasn't unlocked yet.
// total = all the missable ones we know (the app warns again only when this number grows).
async function hMiss(viewer, url, env, ctx) {
  const appid = hApp(url.searchParams.get('appid')); if (!appid) return json({ ok: false, error: 'appid' }, 400);
  let L = await lblGame(env, appid);
  if (lblDue(env, L.row)) { await lblScan(env, ctx, viewer, appid); L = await lblGame(env, appid); }
  const mis = Object.keys(L.lbl).filter(a => L.lbl[a].mis);
  let left = mis;
  if (mis.length) { const own = await hOwn(env, viewer, appid, false); if (own.own === 1) left = mis.filter(a => !own.unl.includes(a)); }
  return json({ ok: true, appid, scan: L.scan, total: mis.length, left });
}
// one AI check per game, the first time someone opens it (or starts it). Is it due now?
function lblDue(env, row) {
  if (!env.GEMINI_KEY || env.GEMINI_GROUND !== '1') return false;
  const t = now(), st = row ? row.state : '';
  if (st === 'err' && !/\[v2\]/.test(row.model || '')) return true;   // failed with the first version (one long call): try again now
  return !row || st === '' || (st === 'wip' && t - row.ts > 300) || (st === 'err' && t - row.ts > (row.tries < 3 ? 900 : 7 * 86400));
}
const lblWhy = (row) => (row && row.state === 'err' && /^err: /.test(row.model || '')) ? row.model.slice(5, 170).replace(' [v2]', '') : '';
// The page asks for the check and waits for it (up to ~2 minutes: the app keeps the call open). A check can take
// longer than the ~30 seconds Cloudflare gives to work left in the background, so it runs inside this request.
async function hScan(viewer, request, env, ctx) {
  const b = await request.json().catch(() => null);
  const appid = hApp(b && b.appid); if (!appid) return json({ ok: false, error: 'appid' }, 400);
  let L = await lblGame(env, appid);
  if (lblDue(env, L.row)) { await lblScan(env, ctx, viewer, appid); L = await lblGame(env, appid); }
  return json({ ok: true, appid, lbl: L.lbl, dif: L.dif, scan: L.scan, scanDue: false, scanWhy: lblWhy(L.row) });
}
// the hourly Cron Trigger finishes checks that were cut off (a few per hour)
async function lblCron(env) {
  await ensureLbl(env);
  const t = now();
  const rows = (await env.DB.prepare("SELECT * FROM h_scan WHERE (state='wip' AND ts<?) OR (state='err' AND tries<3 AND ts<?) ORDER BY ts LIMIT 3").bind(t - 300, t - 900).all()).results || [];
  for (const r of rows) { try { await lblScan(env, null, null, r.appid); } catch (e) {} }
}
async function lblScan(env, ctx, viewer, appid) {
  await ensureAi(env);
  const t = now();
  const cap = Number(env.GEMINI_CAP) > 0 ? Number(env.GEMINI_CAP) : 4500;
  const dayCap = Number(env.SCAN_DAY) > 0 ? Number(env.SCAN_DAY) : 150;
  if ((await aiUse(env, 'g:' + aiMonth())) >= cap || (await aiUse(env, 's:' + aiDay())) >= dayCap) return;   // over the free searches: try again another day
  if (viewer && !(await hit(env, viewer, 'h_scan'))) return;
  // claim the game (someone else may be checking it right now)
  const claim = await env.DB.prepare(`INSERT INTO h_scan (appid, state, data, tries, ts) VALUES (?, 'wip', '{}', 1, ?)
    ON CONFLICT(appid) DO UPDATE SET state='wip', tries=h_scan.tries+1, ts=excluded.ts
    WHERE h_scan.state='' OR (h_scan.state='wip' AND h_scan.ts < ?) OR (h_scan.state='err' AND (h_scan.ts < ? OR h_scan.model NOT LIKE '%[v2]%'))`)
    .bind(appid, t, t - 300, t - 900).run();
  if (!claim.meta || !claim.meta.changes) return;
  const S = await aiSchema(env, ctx || { waitUntil() {} }, appid);
  const ids = S ? Object.keys(S.sch).filter(k => k !== '_g' && S.sch[k][0]) : [];
  if (!S || !S.game || !ids.length) { await env.DB.prepare("UPDATE h_scan SET state='none', ts=? WHERE appid=?").bind(now(), appid).run(); return; }
  const lines = ids.slice(0, 300).map(k => { const a = S.sch[k]; return `${k} | ${a[0].slice(0, 80)} | ${a[1] ? a[1].slice(0, 110) : (a[2] ? '(hidden)' : '')}`; });
  const head = `Steam game: "${S.game.slice(0, 120)}". Below are some of its achievements, one per line: id | name | description.\n` +
    'Search the web (guides, wikis, Steam guides, trophy roadmaps) and find which of these achievements are:\n' +
    'mis = missable: it can be permanently lost by going on in the story, so it needs a new save or a new playthrough;\n' +
    'onl = needs online multiplayer;\ncoop = needs co-op with another player;\nlng = a long grind (many hours or a very large count).\n' +
    'Answer only with lines in the form "id: keys" (keys separated by commas, chosen from mis, onl, coop, lng), one line for each achievement ' +
    'that has at least one key; leave out every achievement that has none. Use the ids exactly as written. Do not invent: if none of them is ' +
    'missable, give none. If nothing applies, answer exactly "none". No other text.\n\n';
  // a long list in one call made Gemini think for more than 100 s (cut with a 524): pieces of 40, all at the same time
  const parts = []; for (let i = 0; i < lines.length; i += 40) parts.push(lines.slice(i, i + 40));
  const res = await Promise.all(parts.map(pc => aiCall(env, head + pc.join('\n'), true, false, 6000, { think: 2048, timeout: 60000 })));
  const good = res.filter(x => !x.busy && !x.error);
  for (let i = 0; i < good.length; i++) await aiCount(env, 'g:' + aiMonth());
  await aiCount(env, 's:' + aiDay());
  if (!good.length) { const f = res[0] || {}; const why = String(f.why || f.error || 'busy').slice(0, 150); await env.DB.prepare("UPDATE h_scan SET state='err', model=?, ts=? WHERE appid=?").bind('err: ' + why + ' [v2]', now(), appid).run(); console.log('scan', appid, why); return; }
  const r = { txt: good.map(x => x.txt || '').join('\n'), model: good[0].model };
  const failed = res.length - good.length;
  const old = await env.DB.prepare('SELECT data FROM h_scan WHERE appid=?').bind(appid).first();
  const data = old ? jparse(old.data, {}) : {};   // keep what single AI answers already proposed
  const ok = new Set(ids);
  String(r.txt || '').split('\n').forEach(ln => {
    const m = ln.match(/^\s*[-*•]?\s*`?([^\s:|`]+)`?\s*[:|=]\s*([a-z ,]+?)\s*\.?\s*$/i); if (!m || !ok.has(m[1])) return;
    const ks = m[2].toLowerCase().split(/[\s,]+/).filter(k => LBL_KEYS.includes(k)); if (!ks.length) return;
    data[m[1]] = Array.from(new Set((data[m[1]] || []).concat(ks)));
  });
  if (failed) { const f = res.find(x => x.busy || x.error) || {}; await env.DB.prepare("UPDATE h_scan SET state='err', data=?, model=?, ts=? WHERE appid=?").bind(JSON.stringify(data), 'err: ' + String(f.why || f.error || 'busy').slice(0, 150) + ' (' + failed + '/' + res.length + ') [v2]', now(), appid).run(); return; }
  await env.DB.prepare("UPDATE h_scan SET state='ok', data=?, model=?, ts=? WHERE appid=?").bind(JSON.stringify(data), r.model || '', now(), appid).run();
}
// an AI answer about one achievement whose «! » line says it can be missed / needs online / co-op also proposes the label
async function lblFromAnswer(env, appid, api, txt) {
  const warn = String(txt || '').split('\n').filter(l => /^\s*!\s/.test(l)).join(' ').toLowerCase();
  if (!warn) return;
  const ks = [];
  if (/miss|lost|point of no return|permanent|new (save|game|playthrough)|before (you )?(leav|finish|complet)/.test(warn)) ks.push('mis');
  if (/online|multiplayer|pvp|matchmaking/.test(warn)) ks.push('onl');
  if (/co-?op|cooperative|with (a )?(friend|partner|second player)/.test(warn)) ks.push('coop');
  if (!ks.length) return;
  await ensureLbl(env);
  const row = await env.DB.prepare('SELECT data FROM h_scan WHERE appid=?').bind(appid).first();
  const data = row ? jparse(row.data, {}) : {};
  data[api] = Array.from(new Set((data[api] || []).concat(ks)));
  if (row) await env.DB.prepare('UPDATE h_scan SET data=? WHERE appid=?').bind(JSON.stringify(data), appid).run();
  else await env.DB.prepare("INSERT INTO h_scan (appid, state, data, tries, ts) VALUES (?, '', ?, 0, ?)").bind(appid, JSON.stringify(data), now()).run();
}

// for the admin page / moderators: how much was used
async function hAiStat(viewer, env) {
  await ensureAi(env);
  if ((await hModLevel(env, viewer)) < 1) return json({ ok: false, error: 'forbidden' }, 403);
  const m = aiMonth(), d = aiDay();
  const [g, p, tr, n, sc] = await Promise.all([aiUse(env, 'g:' + m), aiUse(env, 'p:' + d), aiUse(env, 't:' + d),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(hits),0) AS h FROM h_ai WHERE state='ok'").first(), aiUse(env, 's:' + d)]);
  return json({ ok: true, month: m, searches: g, cap: Number(env.GEMINI_CAP) > 0 ? Number(env.GEMINI_CAP) : 4500, ground: env.GEMINI_GROUND === '1',
    today: { plain: p, translations: tr, gameChecks: sc }, saved: n ? n.n : 0, served: n ? n.h : 0 });
}

async function socialRoute(url, request, env, ctx) {
  const viewer = await authAccount(request, env);
  if (!viewer) return json({ ok: false, error: 'auth' }, 401);
  await ensureSocial(env);
  const p = url.pathname, get = request.method === 'GET', post = request.method === 'POST';
  const c = {};
  if (p === '/s/live' && post) { await ensureHunter(env); return hLive(viewer, request, env); }   // 0.13: «In gioco ora» heartbeat
  if (p.startsWith('/s/h/')) {   // 0.11 «Hunter»
    await ensureHunter(env);
    if (p === '/s/h/game' && get) return hGame(viewer, url, env, ctx);
    if (p === '/s/h/lbls' && get) return hLbls(viewer, url, env);   // 0.13: labels of the almost finished games (Progressi)
    if (p === '/s/h/ach' && get) return hAch(viewer, url, env);
    if (p === '/s/h/tip' && post) return hTipPut(viewer, request, env);
    if (p === '/s/h/msg' && post) return hMsgPut(viewer, request, env);
    if (p === '/s/h/vote' && post) return hVote(viewer, request, env);
    if (p === '/s/h/seat' && post) return hSeat(viewer, request, env);
    if (p === '/s/h/report' && post) return hReport(viewer, request, env);
    if (p === '/s/h/mod' && post) return hMod(viewer, request, env);
    if (p === '/s/h/queue' && get) return hQueue(viewer, env);
    if ((p === '/s/h/ask' || p === '/s/h/ai') && post) return hAiAsk(viewer, request, env, ctx);   // the app only lets through names of 3–10 letters
    if (p === '/s/h/aivote' && post) return hAiVote(viewer, request, env);
    if (p === '/s/h/aistat' && get) return hAiStat(viewer, env);
    if (p === '/s/h/pins' && post) return hPins(viewer, request, env);      // 0.13: pinned achievements (for «new tip» notifications)
    if (p === '/s/h/guides') return hGuides(viewer, env);                 // 0.13: the top tip writers («Guida»)
    if (p === '/s/h/community') return hCommunity(viewer, url, env, ctx);  // 0.13: Community lists (anonymous weekly totals)
    if (p === '/s/h/lbl' && post) return hLblVote(viewer, request, env);   // 0.12 labels: ⚠️ missable, 🌐 online, 👥 co-op, ⏳ long
    if (p === '/s/h/dif' && post) return hDifVote(viewer, request, env);   //      difficulty 1–5 (only after the unlock)
    if (p === '/s/h/miss' && get) return hMiss(viewer, url, env, ctx);     //      the app at game start: missable achievements still to do
    if (p === '/s/h/scan' && post) return hScan(viewer, request, env, ctx); //      the page asks for the one AI check of a game (and waits for it)
    return json({ ok: false, error: 'not_found' }, 404);
  }
  if (p === '/s/profile' && get) return sProfile(viewer, url, env, c);
  if (p === '/s/people' && get) return sPeople(viewer, url, env, c);
  if (p === '/s/events' && get) return sEvents(viewer, url, env, c);
  if (p === '/s/events' && post) return sEventsPut(viewer, request, env);
  if (p === '/s/feed' && get) return sFeed(viewer, url, env, c);
  if (p === '/s/follow' && post) return sFollow(viewer, request, env, c);
  if (p === '/s/like' && post) return sLike(viewer, request, env, c);
  if (p === '/s/block' && post) return sBlock(viewer, request, env);
  if (p === '/s/blocked' && get) return sBlocked(viewer, env);
  if (p === '/s/notes' && get && url.searchParams.get('c') === '1') {   // just the number, for the badge in the bar
    return json({ ok: true, unseen: await unseenNotes(viewer, env) });
  }
  if (p === '/s/notes' && get) return sNotes(viewer, env);
  if (p === '/s/notes' && post) { await env.DB.prepare('UPDATE notes SET seen=1 WHERE account=? AND seen=0').bind(viewer.id).run(); return json({ ok: true }); }
  if (p === '/s/report' && post) return sReport(viewer, request, env, ctx);
  if (p === '/s/suggest' && get) return sSuggest(viewer, env, c);
  if (p === '/s/find' && get) return sFind(viewer, url, env);
  if (p === '/s/coll' && get) return sColl(viewer, url, env, c);
  if (p === '/s/season' && get) return sSeason(viewer, url, env);
  if (p === '/s/hof' && get) return sHof(viewer, env);
  if (p === '/s/chron' && post) return sChronPut(viewer, request, env);   // 0.10.1
  return json({ ok: false, error: 'not_found' }, 404);
}



// ---------------------------------------------------------------------------
// BACKUP (0.9.0): the app's settings saved with the Fanfara account, for a new PC or a second PC
// ---------------------------------------------------------------------------
//   GET  /me/backup            -> {ok, ts, data:{prefs:{Key:{v,t}}}} (data null when there is none yet)
//   POST /me/backup {prefs}    -> merged key by key: the newer change (t) wins, so two PCs used together
//                                 keep the last thing changed on either of them. Returns the merged copy.
//   GET  /me/export            -> everything the server keeps about me, as one JSON (the «Scarica i miei dati» button)
// Only app preferences are stored (fanfare, theme, album…): never the Steam key, nor things tied to one PC.

const BACKUP_MAX = 32000, BACKUP_KEYS = 60;
let BAK_OK = false;
async function ensureBackup(env) {
  if (BAK_OK) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS backups (account TEXT PRIMARY KEY, ts INTEGER NOT NULL, data TEXT NOT NULL)').run();
  BAK_OK = true;
}
async function backupGet(acc, env) {
  await ensureBackup(env);
  const r = await env.DB.prepare('SELECT ts, data FROM backups WHERE account=?').bind(acc.id).first();
  return json({ ok: true, ts: r ? r.ts : 0, data: r ? jparse(r.data, null) : null });
}
async function backupPut(request, acc, env) {
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (len > BACKUP_MAX + 1000) return json({ ok: false, error: 'big' }, 413);
  const b = await request.json().catch(() => null);
  if (!b || typeof b.prefs !== 'object' || Array.isArray(b.prefs)) return json({ ok: false, error: 'json' }, 400);
  await ensureSocial(env); await ensureBackup(env);
  if (!(await hit(env, acc, 'backup'))) return json({ ok: false, error: 'limit' }, 429);
  const t = now();
  const row = await env.DB.prepare('SELECT data FROM backups WHERE account=?').bind(acc.id).first();
  const cur = (row && jparse(row.data, null)) || { prefs: {} };
  cur.prefs = cur.prefs || {};
  let n = 0;
  for (const k of Object.keys(b.prefs)) {
    if (!/^[A-Za-z][A-Za-z0-9]{1,30}$/.test(k)) continue;
    const e = b.prefs[k];
    if (!e || typeof e !== 'object' || !('v' in e)) continue;
    const et = Math.min(clampInt(e.t, 0, 4102444800), t + 300);
    if (JSON.stringify(e.v).length > 2000) continue;
    const old = cur.prefs[k];
    if (!old || et >= (old.t || 0)) { cur.prefs[k] = { v: e.v, t: et }; n++; }
  }
  if (Object.keys(cur.prefs).length > BACKUP_KEYS) return json({ ok: false, error: 'big' }, 413);
  const text = JSON.stringify(cur);
  if (text.length > BACKUP_MAX) return json({ ok: false, error: 'big' }, 413);
  await env.DB.prepare('INSERT INTO backups (account, ts, data) VALUES (?,?,?) ON CONFLICT(account) DO UPDATE SET ts=excluded.ts, data=excluded.data').bind(acc.id, t, text).run();
  return json({ ok: true, ts: t, changed: n, data: cur });
}
async function meExport(acc, env) {
  await ensureSocial(env); await ensureBackup(env);
  if (!(await hit(env, acc, 'export'))) return json({ ok: false, error: 'limit' }, 429);
  const all = async (q, ...a) => { try { return ((await env.DB.prepare(q).bind(...a).all()).results) || []; } catch (e) { return []; } };
  const one = async (q, ...a) => { try { return await env.DB.prepare(q).bind(...a).first(); } catch (e) { return null; } };
  const bak = await one('SELECT ts, data FROM backups WHERE account=?', acc.id);
  const coll = await one('SELECT ts, cards, LENGTH(data) AS bytes FROM collections WHERE steamid=?', acc.steamid);
  const out = {
    exported: new Date().toISOString(), service: 'Fanfara',
    account: pubAccount(acc, true),
    backup: bak ? { ts: bak.ts, data: jparse(bak.data, null) } : null,
    leaderboard: await one('SELECT perfect, total, member, updated, perf FROM scores WHERE steamid=?', acc.steamid),
    collection: coll ? { ts: coll.ts, cards: coll.cards, bytes: coll.bytes } : null,
    following: await all('SELECT a.name, a.code, f.ts FROM follows f JOIN accounts a ON a.id=f.followee WHERE f.follower=?', acc.id),
    followers: await all('SELECT a.name, a.code, f.ts FROM follows f JOIN accounts a ON a.id=f.follower WHERE f.followee=?', acc.id),
    blocked: await all('SELECT a.name, a.code, b.ts FROM blocks b JOIN accounts a ON a.id=b.blocked WHERE b.blocker=?', acc.id),
    activity: await all('SELECT kind, appid, api, name, game, descr, pct, n, ts, likes FROM events WHERE account=? ORDER BY ts DESC', acc.id),
    likesGiven: await all('SELECT e.name, e.game, e.kind, l.ts FROM likes l JOIN events e ON e.id=l.event WHERE l.account=?', acc.id),
    notifications: await all('SELECT kind, ts, seen FROM notes WHERE account=? ORDER BY ts DESC', acc.id),
    sessions: (await all('SELECT created, last FROM sessions WHERE account=?', acc.id)),
    hunter: {   // 0.11
      tips: await all('SELECT appid, api, lang, txt, spo, votes, hidden, ts FROM h_tips WHERE account=? ORDER BY ts DESC', acc.id),
      messages: await all('SELECT appid, api, kind, lang, txt, spo, meta, hidden, ts FROM h_msgs WHERE account=? ORDER BY ts DESC', acc.id),
      votes: await all('SELECT t.appid, t.api, v.v FROM h_votes v JOIN h_tips t ON t.id=v.tip WHERE v.account=?', acc.id),
      groupsJoined: await all('SELECT m.appid, m.api, s.ts FROM h_seats s JOIN h_msgs m ON m.id=s.msg WHERE s.account=?', acc.id),
      reports: await all('SELECT k, why, ts FROM h_reps WHERE account=?', acc.id)
    },
    seasons: {   // 0.10.0
      games: await all('SELECT appid, done, n, status, why, checked FROM season_games WHERE steamid=? ORDER BY done', acc.steamid),
      weeklyRanks: await all('SELECT season, week, rank, score FROM season_week WHERE account=? ORDER BY week', acc.id),
      medals: await all('SELECT season, place, score FROM awards WHERE account=? ORDER BY season', acc.id),
      mark: acc.cheat === 2 ? 'donkey' : acc.cheat === 1 ? 'suspected' : null
    }
  };
  if (out.leaderboard && out.leaderboard.perf) out.leaderboard.perf = jparse(out.leaderboard.perf, []);
  return json({ ok: true, data: out });
}

// ---------------------------------------------------------------------------
// SEASONS (0.10.0): two a year, January–June and July–December (Italian time). Season 1 = January–June 2027.
// Score = games completed 100% inside the season (date = the last achievement, as Steam says), with at
// least 10 achievements, each one CHECKED BY THE SERVER with Steam. Ties: who got there first wins.
// Anti-cheat (see fanfara-anti-trucchi.md): a game unlocked in a burst, or finished with almost no time
// played, is set aside («flag»); 2 set-aside games = account suspected (cheat=1, out of world and seasons).
// The donkey (cheat=2) is only ever set by hand by Giacomo through /admin/.
// The numbers of the checks live in the secret ANTICHEAT (JSON), not here: the defaults below are only a fallback.
// ---------------------------------------------------------------------------
const SEASON_MIN_ACH = 10;
function acCfg(env) {
  const d = { burstWindow: 120, burstShare: 0.8, burstMin: 10, minMinutes: 15, suspectAt: 2 };
  try { return Object.assign(d, JSON.parse(env.ANTICHEAT || '{}')); } catch (e) { return d; }
}
// Midnight in Italy at the start of a half-year: CET (UTC+1) on 1 January, CEST (UTC+2) on 1 July.
function seasonEdge(year, half) { return half === 1 ? Date.UTC(year, 0, 1) / 1000 - 3600 : Date.UTC(year, 6, 1) / 1000 - 7200; }
function seasonById(id) {
  const year = 2027 + Math.floor((id - 1) / 2), half = ((id - 1) % 2) + 1;
  const start = seasonEdge(year, half), end = half === 1 ? seasonEdge(year, 2) - 1 : seasonEdge(year + 1, 1) - 1;
  return { id, year, half, start, end };
}
function seasonAt(ts) {   // the season running at ts (id 0 = before Season 1)
  if (ts < seasonEdge(2027, 1)) return null;
  let id = 1; while (seasonById(id + 1).start <= ts) id++;
  return seasonById(id);
}
function weekStart(ts) {   // Monday 00:00 UTC of the week of ts
  const d = Math.floor(ts / 86400), dow = (d + 3) % 7;   // 1 Jan 1970 was a Thursday
  return (d - dow) * 86400;
}

let SEA_OK = false;
async function ensureSeasons(env) {
  if (SEA_OK) return;
  await ensureAccounts(env);
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS season_games (steamid TEXT NOT NULL, appid INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0,
      n INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, why TEXT NOT NULL DEFAULT '', checked INTEGER NOT NULL, PRIMARY KEY (steamid, appid))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS season_games_done ON season_games(status, done)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS season_week (season INTEGER NOT NULL, week INTEGER NOT NULL, account TEXT NOT NULL,
      rank INTEGER NOT NULL, score INTEGER NOT NULL, PRIMARY KEY (season, week, account))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS seasons (id INTEGER PRIMARY KEY, closed INTEGER NOT NULL, players INTEGER NOT NULL DEFAULT 0)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS awards (account TEXT NOT NULL, season INTEGER NOT NULL, place INTEGER NOT NULL,
      score INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (account, season))`),
    // 0.13: the league each player finished a season in (Bronze … Mythic), kept as a badge
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS leagues (account TEXT NOT NULL, season INTEGER NOT NULL, league INTEGER NOT NULL,
      score INTEGER NOT NULL, PRIMARY KEY (account, season))`)
  ]);
  SEA_OK = true;
}

// Check one game with Steam. Returns {status, done, n, why}: ok | flag | small | notdone | private | err.
async function seasonCheck(steamid, appid, env) {
  const cfg = acCfg(env);
  const r = await fetch(`${STEAM}/ISteamUserStats/GetPlayerAchievements/v1/?key=${env.STEAM_KEY}&steamid=${steamid}&appid=${appid}&format=json`);
  if (r.status === 403) return { status: 'private', done: 0, n: 0, why: '' };
  if (!r.ok) return { status: 'err', done: 0, n: 0, why: 'steam ' + r.status };
  const ps = ((await r.json().catch(() => ({}))).playerstats) || {};
  if (!ps.success) return { status: /not public|private/i.test(String(ps.error || '')) ? 'private' : 'err', done: 0, n: 0, why: '' };
  const list = Array.isArray(ps.achievements) ? ps.achievements : [];
  const n = list.length;
  if (n < SEASON_MIN_ACH) return { status: 'small', done: 0, n, why: '' };
  if (list.some(a => a.achieved !== 1)) return { status: 'notdone', done: 0, n, why: '' };
  const times = list.map(a => a.unlocktime || 0).sort((x, y) => x - y);
  const done = times[times.length - 1];
  // burst: most of the game unlocked inside the same short window (unlocker programs write them in the same second)
  let best = 0;
  for (let i = 0, j = 0; j < times.length; j++) { while (times[j] - times[i] > cfg.burstWindow) i++; best = Math.max(best, j - i + 1); }
  if (best >= Math.max(cfg.burstMin, Math.ceil(n * cfg.burstShare))) return { status: 'flag', done, n, why: 'burst:' + best + '/' + n };
  // time played: 100% with almost no time in the game
  try {
    const o = await fetch(`${STEAM}/IPlayerService/GetOwnedGames/v1/?key=${env.STEAM_KEY}&steamid=${steamid}&include_played_free_games=1&appids_filter%5B0%5D=${appid}&format=json`);
    const g = (((await o.json().catch(() => ({}))).response || {}).games || []).find(x => x.appid === Number(appid));
    if (g && typeof g.playtime_forever === 'number' && g.playtime_forever < cfg.minMinutes) return { status: 'flag', done, n, why: 'time:' + g.playtime_forever + 'min' };
  } catch (e) { /* playtime unknown: the burst check is enough */ }
  return { status: 'ok', done, n, why: '' };
}

async function seasonStore(steamid, appid, res, env) {
  await env.DB.prepare('INSERT INTO season_games (steamid, appid, done, n, status, why, checked) VALUES (?,?,?,?,?,?,?) ' +
    'ON CONFLICT(steamid, appid) DO UPDATE SET done=excluded.done, n=excluded.n, status=excluded.status, why=excluded.why, checked=excluded.checked')
    .bind(steamid, Number(appid), res.done || 0, res.n || 0, res.status, res.why || '', now()).run();
}

// After a score upload: check the newly finished games that may fall inside a season (at most 6 Steam checks per upload).
async function seasonQueue(steamid, perf, env) {
  if (!env.STEAM_KEY) return;
  await ensureSeasons(env);
  const t = now(), first = seasonEdge(2027, 1) - 7 * 86400;   // a week of margin: the app's date can be a little off
  const recent = perf.filter(g => (g[2] || 0) >= first).slice(-60);
  if (!recent.length) return;
  const known = {};
  const rows = await env.DB.prepare('SELECT appid, status, checked FROM season_games WHERE steamid=?').bind(steamid).all();
  for (const r of (rows.results || [])) known[r.appid] = r;
  let calls = 0;
  for (const g of recent) {
    if (calls >= 6) break;
    const k = known[g[0]];
    // already decided, or tried less than 6 hours ago
    if (k && !(['private', 'err', 'notdone'].includes(k.status) && t - k.checked > 6 * 3600)) continue;
    const res = await seasonCheck(steamid, g[0], env); calls++;
    await seasonStore(steamid, g[0], res, env);
  }
  await seasonSuspect(steamid, env);
}

// 2 set-aside games (configurable) = account suspected. Never lowers what Giacomo decided.
async function seasonSuspect(steamid, env) {
  const cfg = acCfg(env);
  const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM season_games WHERE steamid=? AND status='flag'").bind(steamid).first();
  if (c && c.n >= cfg.suspectAt) await env.DB.prepare('UPDATE accounts SET cheat=1 WHERE steamid=? AND cheat=0').bind(steamid).run();
}

// The ranking of a season: Fanfara profiles in the world leaderboard, not private, not suspected.
async function seasonBoard(env, se, limit = 100000) {
  const res = await env.DB.prepare(
    "SELECT a.id, a.name, a.code, a.avatar, a.pioneer, a.steamid, a.show, COUNT(*) AS score, MAX(g.done) AS last " +
    "FROM season_games g JOIN accounts a ON a.steamid = g.steamid " +
    "WHERE g.status='ok' AND g.done BETWEEN ? AND ? AND a.banned=0 AND a.setup=1 AND a.world=1 AND a.vis!='pri' AND a.cheat=0 " +
    "GROUP BY a.id ORDER BY score DESC, last ASC LIMIT ?").bind(se.start, se.end, limit).all();
  return (res.results || []).map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, code: r.code, avatar: r.avatar, pioneer: !!r.pioneer, steamid: r.steamid, show: r.show, score: r.score, last: r.last }));
}

// 0.13: leagues of a season by games at 100%: 0–1 Bronze, 2–4 Silver, 5–7 Gold, 8–10 Platinum, 11–13 Diamond, 14+ Mythic
const LEAGUES = [0, 3, 7, 12, 18, 30];   // Bronze 0–2 · Silver 3–6 · Gold 7–11 · Platinum 12–17 · Diamond 18–29 · Mythic 30+
function leagueOf(score) { let i = LEAGUES.length - 1; while (i > 0 && score < LEAGUES[i]) i--; return i; }

async function medalsOf(env, ids) {
  const out = {};
  if (!ids.length) return out;
  for (let i = 0; i < ids.length; i += 90) {
    const b = ids.slice(i, i + 90);
    const res = await env.DB.prepare('SELECT account, season, place FROM awards WHERE account IN (' + b.map(() => '?').join(',') + ') ORDER BY season').bind(...b).all();
    for (const r of (res.results || [])) (out[r.account] = out[r.account] || []).push({ season: r.season, place: r.place });
  }
  return out;
}

// GET /s/season[?id=] -> the season, its podium and top list, my place (and how it moved this week), my rival
async function sSeason(viewer, url, env) {
  await ensureSeasons(env);
  const t = now(), qid = clampInt(url.searchParams.get('id'), 0, 1000);
  const cur = seasonAt(t);
  const se = qid ? seasonById(qid) : cur;
  if (!se) return json({ ok: true, upcoming: seasonById(1), now: t });
  const board = await seasonBoard(env, se);
  const top = board.slice(0, 50);
  const mine = board.find(r => r.id === viewer.id) || null;
  let delta = null;
  if (mine) {
    const prev = await env.DB.prepare('SELECT rank FROM season_week WHERE season=? AND account=? AND week<? ORDER BY week DESC LIMIT 1')
      .bind(se.id, viewer.id, weekStart(t)).first();
    if (prev) delta = prev.rank - mine.rank;   // + = climbed
  }
  const rival = mine && mine.rank > 1 ? board[mine.rank - 2] : null;
  // 0.13: friends in the race (people you follow and Steam friends, never blocked ones), weekly moves, collector levels
  let friends = [];
  if (board.length) {
    const fol = await env.DB.prepare('SELECT followee FROM follows WHERE follower=?').bind(viewer.id).all();
    const blk = await env.DB.prepare('SELECT blocker, blocked FROM blocks WHERE blocker=? OR blocked=?').bind(viewer.id, viewer.id).all();
    const F = new Set((fol.results || []).map(x => x.followee)), B = new Set();
    for (const x of (blk.results || [])) B.add(x.blocker === viewer.id ? x.blocked : x.blocker);
    let sf = new Set(); try { sf = await steamFriends(viewer, env, {}); } catch (e) {}
    friends = board.filter(r => r.id === viewer.id || (!B.has(r.id) && (F.has(r.id) || sf.has(r.steamid)))).slice(0, 50);
  }
  const rival2 = (!rival && mine && mine.rank === 1 && board[1]) ? board[1] : null;   // the leader sees who is chasing
  const pick = new Map(); for (const r of top.concat(friends, mine ? [mine] : [], rival ? [rival] : [], rival2 ? [rival2] : [])) pick.set(r.id, r);
  const ids = [...pick.keys()], sids = [...pick.values()].map(r => r.steamid).filter(Boolean);
  const med = await medalsOf(env, ids.concat(viewer.id));
  const lv = {}, mvs = {};
  try { await ensureColl(env);
    for (let i = 0; i < sids.length; i += 90) { const b = sids.slice(i, i + 90);
      const res = await env.DB.prepare('SELECT steamid, lvl FROM collections WHERE steamid IN (' + b.map(() => '?').join(',') + ')').bind(...b).all();
      for (const x of (res.results || [])) if (x.lvl != null) lv[x.steamid] = x.lvl; } } catch (e) {}
  const pw = await env.DB.prepare('SELECT MAX(week) AS w FROM season_week WHERE season=? AND week<?').bind(se.id, weekStart(t)).first();
  if (pw && pw.w) for (let i = 0; i < ids.length; i += 90) { const b = ids.slice(i, i + 90);
    const res = await env.DB.prepare('SELECT account, rank FROM season_week WHERE season=? AND week=? AND account IN (' + b.map(() => '?').join(',') + ')').bind(se.id, pw.w, ...b).all();
    for (const x of (res.results || [])) mvs[x.account] = x.rank; }
  const strip = r => { const o = { rank: r.rank, id: r.id, name: r.name, code: r.code, avatar: r.avatar, pioneer: r.pioneer, score: r.score, medals: med[r.id] || [] };
    if ((r.id === viewer.id || showOf(r).coll) && lv[r.steamid] != null) o.lvl = lv[r.steamid];
    if (mvs[r.id] != null) o.mv = mvs[r.id] - r.rank;   // + = climbed since last week
    return o; };
  // news of the week among friends (or the top list when you follow nobody yet)
  const pool = friends.length > 1 ? friends : top;
  let news = null;
  if (pool.length) {
    let climb = null; for (const r of pool) { const d = mvs[r.id] != null ? mvs[r.id] - r.rank : 0; if (d > 0 && (!climb || d > climb.d)) climb = { r, d }; }
    let last = null; const ps = pool.map(r => r.steamid).filter(Boolean).slice(0, 90);
    if (ps.length) { const g = await env.DB.prepare("SELECT steamid, appid, done FROM season_games WHERE status='ok' AND done BETWEEN ? AND ? AND steamid IN (" + ps.map(() => '?').join(',') + ') ORDER BY done DESC LIMIT 1').bind(se.start, se.end, ...ps).first();
      if (g) { const who = pool.find(r => r.steamid === g.steamid); const gm = await env.DB.prepare("SELECT game FROM events WHERE appid=? AND game!='' ORDER BY ts DESC LIMIT 1").bind(g.appid).first().catch(() => null);
        if (who) last = Object.assign(strip(who), { appid: g.appid, game: gm ? gm.game : '', done: g.done }); } }
    news = { scope: friends.length > 1 ? 'friends' : 'world', climb: climb ? Object.assign(strip(climb.r), { d: climb.d }) : null, last, lead: strip(pool[0]) };
  }
  const closed = await env.DB.prepare('SELECT closed FROM seasons WHERE id=?').bind(se.id).first();
  let own = 0;   // not on the world board (privacy or checks): still tell them how many of their games count
  if (!mine && viewer.steamid) {
    const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM season_games WHERE steamid=? AND status='ok' AND done BETWEEN ? AND ?").bind(viewer.steamid, se.start, se.end).first();
    own = (c && c.n) || 0;
  }
  return json({ ok: true, now: t, season: { id: se.id, year: se.year, half: se.half, start: se.start, end: se.end, closed: !!closed },
    players: board.length, top: top.map(strip),
    me: mine ? Object.assign(strip(mine), { delta }) : { rank: null, score: own, medals: med[viewer.id] || [], cheat: viewer.cheat || 0, world: !!(viewer.world && viewer.vis !== 'pri') },
    rival: rival ? Object.assign(strip(rival), { gap: rival.score - mine.score + 1 }) : null,
    chaser: rival2 ? Object.assign(strip(rival2), { gap: mine.score - rival2.score }) : null,
    friends: friends.map(strip), news });   // a new game always comes after theirs, so a tie is not enough
}

// GET /s/hof -> the closed seasons with their podium, and my medals
async function sHof(viewer, env) {
  await ensureSeasons(env);
  const res = await env.DB.prepare('SELECT w.season, w.place, w.score, a.id, a.name, a.code, a.avatar, a.pioneer, a.cheat FROM awards w JOIN accounts a ON a.id = w.account ORDER BY w.season DESC, w.place').all();
  const seasons = {};
  for (const r of (res.results || [])) {
    const s = seasons[r.season] = seasons[r.season] || Object.assign({ podium: [] }, seasonById(r.season));
    s.podium.push(Object.assign(personOut(r), { place: r.place, score: r.score }));
  }
  const mine = await env.DB.prepare('SELECT season, place, score FROM awards WHERE account=? ORDER BY season DESC').bind(viewer.id).all();
  return json({ ok: true, seasons: Object.values(seasons).sort((x, y) => y.id - x.id), mine: mine.results || [] });
}

// Cron (every hour): save the weekly positions once a week; close the season that just ended.
async function seasonCron(env, at) {
  await ensureSeasons(env);
  const t = at || now(), cur = seasonAt(t);
  if (cur) {
    const wk = weekStart(t);
    const done = await env.DB.prepare('SELECT 1 AS x FROM season_week WHERE season=? AND week=? LIMIT 1').bind(cur.id, wk).first();
    if (!done) {
      const board = await seasonBoard(env, cur);
      if (board.length) await env.DB.batch(board.map(r => env.DB.prepare('INSERT OR IGNORE INTO season_week (season, week, account, rank, score) VALUES (?,?,?,?,?)').bind(cur.id, wk, r.id, r.rank, r.score)));
    }
  }
  const prevId = cur ? cur.id - 1 : 0;
  if (prevId >= 1) await seasonClose(env, seasonById(prevId), t);
}

async function seasonClose(env, se, t) {
  const was = await env.DB.prepare('SELECT closed FROM seasons WHERE id=?').bind(se.id).first();
  if (was) return false;
  // check the top 10 again with Steam before giving the medals
  let board = await seasonBoard(env, se, 10);
  if (env.STEAM_KEY) {
    for (const r of board) {
      const gs = await env.DB.prepare("SELECT appid FROM season_games WHERE steamid=? AND status='ok' AND done BETWEEN ? AND ?").bind(r.steamid, se.start, se.end).all();
      for (const g of (gs.results || [])) { const res = await seasonCheck(r.steamid, g.appid, env); if (res.status !== 'err') await seasonStore(r.steamid, g.appid, res, env); }
      await seasonSuspect(r.steamid, env);
    }
  }
  board = await seasonBoard(env, se);
  const podium = board.slice(0, 3).filter(r => r.score > 0);
  const stmts = podium.map(r => env.DB.prepare('INSERT OR IGNORE INTO awards (account, season, place, score, ts) VALUES (?,?,?,?,?)').bind(r.id, se.id, r.rank, r.score, t));
  // 0.13: everybody keeps the league they finished in (0 Bronze … 5 Mythic)
  for (const r of board) stmts.push(env.DB.prepare('INSERT OR IGNORE INTO leagues (account, season, league, score) VALUES (?,?,?,?)').bind(r.id, se.id, leagueOf(r.score), r.score));
  stmts.push(env.DB.prepare('INSERT OR IGNORE INTO seasons (id, closed, players) VALUES (?,?,?)').bind(se.id, t, board.length));
  for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
  return true;
}

// ---------------------------------------------------------------------------
// ADMIN (0.10.0): only with the secret ADMIN_KEY (header x-admin-key). Used by Giacomo's own page on his PC.
//   GET  /admin/flags                      -> suspected accounts and set-aside games
//   GET  /admin/podium?season=             -> the top 10 of a season with all their games
//   POST /admin/cheat {account, cheat}     -> 0 nothing, 1 suspected, 2 confirmed (the donkey)
//   POST /admin/game  {steamid, appid}     -> a set-aside game was fine after all: it counts
// ---------------------------------------------------------------------------
const ADMIN_CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'x-admin-key, content-type', 'access-control-max-age': '600' };
async function adminRoute(url, request, env, ctx) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: ADMIN_CORS });
  const res = await adminInner(url, request, env, ctx);
  const h = new Headers(res.headers); for (const [k, v] of Object.entries(ADMIN_CORS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}
async function adminInner(url, request, env, ctx) {
  // invisible spaces or line breaks copied by mistake don't count; on a wrong key say only the LENGTHS (never the key),
  // so the admin page can tell «the secret is missing on Cloudflare» from «the two keys are different»
  const key = (request.headers.get('x-admin-key') || '').trim(), want = String(env.ADMIN_KEY || '').trim();
  if (want.length < 16 || key !== want) return json({ ok: false, error: 'auth', got: key.length, set: want.length }, 401);
  await ensureSeasons(env);
  const p = url.pathname;
  if (p === '/admin/flags' && request.method === 'GET') {
    const acc = await env.DB.prepare('SELECT id, name, code, steamid, cheat FROM accounts WHERE cheat>0 ORDER BY cheat DESC, name').all();
    const fl = await env.DB.prepare("SELECT g.steamid, g.appid, g.done, g.n, g.why, g.checked, a.id, a.name, a.code, a.cheat FROM season_games g LEFT JOIN accounts a ON a.steamid=g.steamid WHERE g.status='flag' ORDER BY g.checked DESC LIMIT 300").all();
    return json({ ok: true, accounts: acc.results || [], games: fl.results || [] });
  }
  if (p === '/admin/podium' && request.method === 'GET') {
    const sid = clampInt(url.searchParams.get('season'), 1, 1000) || (seasonAt(now()) || seasonById(1)).id;
    const se = seasonById(sid), board = await seasonBoard(env, se, 10);
    for (const r of board) {
      const gs = await env.DB.prepare('SELECT appid, done, n, status, why FROM season_games WHERE steamid=? AND done BETWEEN ? AND ? ORDER BY done').bind(r.steamid, se.start, se.end).all();
      r.games = gs.results || [];
    }
    return json({ ok: true, season: se, top: board });
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const b = await request.json().catch(() => ({}));
  if (p === '/admin/cheat') {
    const v = clampInt(b.cheat, 0, 2);
    const r = await env.DB.prepare('UPDATE accounts SET cheat=? WHERE id=?').bind(v, String(b.account || '')).run();
    return json({ ok: true, changed: (r.meta && r.meta.changes) || 0 });
  }
  if (p === '/admin/game') {
    if (!isId(String(b.steamid || '')) || !(Number(b.appid) > 0)) return json({ ok: false, error: 'args' }, 400);
    await env.DB.prepare("UPDATE season_games SET status='ok', why='admin' WHERE steamid=? AND appid=?").bind(String(b.steamid), Number(b.appid)).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'not_found' }, 404);
}
