/* Fanfara — makes the pictures of the illustrated guide (theme Fanfara, 5 languages).
   Needs: Node + Playwright, Python + Pillow, a static server on http://localhost:8765 serving src/web.
   Run:  node tools/guide-shots/shots.js <path to src/web>
   Writes src/web/guide/img/<lang>/<shot>.webp and src/web/guide/tours.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const WEB = path.resolve(process.argv[2] || 'src/web');
const TOURS = require('./tours-src.js');
const LANGS = { it: 'it-IT', en: 'en-US', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };
const BASE = 'http://localhost:8765/';
const W = 1440, H = 900, PW = 480;
const TMP = path.join(require('os').tmpdir(), 'fan-guide-shots'); fs.mkdirSync(TMP, { recursive: true });

// ---- sample data for Hunter (an invented game, texts in each language) ----
const TX = {
  game: { it: 'Starfall Raiders', en: 'Starfall Raiders', fr: 'Starfall Raiders', de: 'Starfall Raiders', es: 'Starfall Raiders' },
  a1: { it: ['Cuore di cometa', 'Batti il guardiano della cometa senza cadere'], en: ['Comet heart', 'Beat the comet guardian without falling'], fr: ['Cœur de comète', 'Bats le gardien de la comète sans tomber'], de: ['Kometenherz', 'Besiege den Kometenwächter, ohne zu fallen'], es: ['Corazón de cometa', 'Vence al guardián del cometa sin caer'] },
  a2: { it: ['Squadra perfetta', 'Finisci una missione in coop senza perdere nessuno'], en: ['Perfect squad', 'Finish a co-op mission without losing anyone'], fr: ['Escouade parfaite', 'Termine une mission en coop sans perdre personne'], de: ['Perfekter Trupp', 'Beende eine Koop-Mission, ohne jemanden zu verlieren'], es: ['Escuadra perfecta', 'Termina una misión cooperativa sin perder a nadie'] },
  a3: { it: ['Collezionista di stelle', 'Raccogli tutti i frammenti stellari'], en: ['Star collector', 'Collect every star shard'], fr: ['Collectionneur d’étoiles', 'Ramasse tous les éclats d’étoile'], de: ['Sternensammler', 'Sammle alle Sternsplitter'], es: ['Coleccionista de estrellas', 'Recoge todos los fragmentos estelares'] },
  a4: { it: ['Primo volo', 'Completa il tutorial'], en: ['First flight', 'Complete the tutorial'], fr: ['Premier vol', 'Termine le tutoriel'], de: ['Erster Flug', 'Schließe das Tutorial ab'], es: ['Primer vuelo', 'Completa el tutorial'] },
  a5: { it: ['Senza un graffio', 'Finisci il capitolo 3 senza danni'], en: ['Not a scratch', 'Finish chapter 3 without damage'], fr: ['Sans une égratignure', 'Termine le chapitre 3 sans dégâts'], de: ['Ohne einen Kratzer', 'Beende Kapitel 3 ohne Schaden'], es: ['Sin un rasguño', 'Termina el capítulo 3 sin daño'] },
  t1: { it: 'Quando salta, rotola a sinistra: il secondo colpo non ti prende mai. Tieni lo scudo per la fase finale.', en: 'When it jumps, roll left: the second hit never reaches you. Keep the shield for the last phase.', fr: 'Quand il saute, roule à gauche : le second coup ne t’atteint jamais. Garde le bouclier pour la phase finale.', de: 'Wenn er springt, roll nach links: der zweite Schlag trifft nie. Heb den Schild für die letzte Phase auf.', es: 'Cuando salta, rueda a la izquierda: el segundo golpe nunca te alcanza. Guarda el escudo para la fase final.' },
  t2: { it: 'Con il fucile a impulsi ci metti la metà del tempo.', en: 'With the pulse rifle it takes half the time.', fr: 'Avec le fusil à impulsions, ça prend moitié moins de temps.', de: 'Mit dem Impulsgewehr dauert es nur halb so lange.', es: 'Con el rifle de pulsos tardas la mitad.' },
  m1: { it: 'Qualcuno per la coop stasera? Serve chi fa da medico.', en: 'Anyone for co-op tonight? We need a medic.', fr: 'Quelqu’un pour la coop ce soir ? Il nous faut un médecin.', de: 'Jemand heute Abend für Koop? Wir brauchen einen Sanitäter.', es: '¿Alguien para cooperativo esta noche? Falta un médico.' },
  m2: { it: 'Il guardiano mi uccide sempre al 10%, qualche idea?', en: 'The guardian always kills me at 10%, any ideas?', fr: 'Le gardien me tue toujours à 10 %, une idée ?', de: 'Der Wächter erwischt mich immer bei 10 %, Ideen?', es: 'El guardián siempre me mata al 10 %, ¿alguna idea?' },
  r1: { it: 'Rotola a sinistra quando salta, funziona!', en: 'Roll left when it jumps, it works!', fr: 'Roule à gauche quand il saute, ça marche !', de: 'Roll nach links, wenn er springt, klappt!', es: '¡Rueda a la izquierda cuando salta, funciona!' }
};
function svgUri(s) { return 'data:image/svg+xml;utf8,' + encodeURIComponent(s); }
const ART = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b2a6b"/><stop offset=".55" stop-color="#5a2a8a"/><stop offset="1" stop-color="#f0a23a"/></linearGradient></defs><rect width="460" height="215" fill="url(#g)"/><g fill="#fff" opacity=".8"><circle cx="60" cy="40" r="2"/><circle cx="130" cy="90" r="1.5"/><circle cx="390" cy="50" r="2"/><circle cx="330" cy="150" r="1.5"/><circle cx="210" cy="30" r="1.2"/></g><path d="M300 175 L440 60" stroke="#ffe7a8" stroke-width="5" stroke-linecap="round" opacity=".9"/><circle cx="440" cy="60" r="14" fill="#fff3cf"/><text x="24" y="182" font-family="Segoe UI,Arial" font-weight="900" font-size="40" fill="#fff">STARFALL</text><text x="26" y="204" font-family="Segoe UI,Arial" font-weight="700" font-size="18" fill="#ffd37a" letter-spacing="6">RAIDERS</text></svg>');
const ICO = (c1, c2, ch) => svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="64" height="64" rx="10" fill="url(#g)"/><text x="32" y="44" text-anchor="middle" font-size="32">${ch}</text></svg>`);

function demoScript(L) {
  const T = k => TX[k][L];
  const who = (n, c, a) => ({ id: 'a' + c, name: n, code: c, avatar: 'a:' + a });
  const now = Math.floor(Date.now() / 1000);
  const items = [{ appid: 990001, api: 'A4', name: T('a4')[0], desc: T('a4')[1], p: 81.2, unlock: now - 86400 * 3, icon: ICO('#3a7bd5', '#00d2ff', '🚀') }];
  const locked = [
    { api: 'A1', name: T('a1')[0], desc: T('a1')[1], percent: 6.4, icon: ICO('#f12711', '#f5af19', '☄️') },
    { api: 'A2', name: T('a2')[0], desc: T('a2')[1], percent: 3.1, icon: ICO('#8e2de2', '#4a00e0', '🛡️') },
    { api: 'A3', name: T('a3')[0], desc: T('a3')[1], percent: 18.7, icon: ICO('#11998e', '#38ef7d', '⭐') },
    { api: 'A5', name: T('a5')[0], desc: T('a5')[1], percent: 1.2, icon: ICO('#c31432', '#240b36', '💎') }];
  const ach = {
    ok: true, tips: [
      { id: 1, who: who('Alarion', '4257', 13), lang: L, txt: T('t1'), spo: '', votes: 14, my: 0, mine: false, mod: true, hidden: false, ts: now - 7200 },
      { id: 2, who: who('Nova', '3108', 6), lang: L, txt: T('t2'), spo: '', votes: 5, my: 1, mine: false, mod: false, hidden: false, ts: now - 90000 }],
    msgs: [
      { id: 10, who: who('JackPingruz', '2705', 16), lang: L, txt: T('m1'), spo: false, un: true, mod: true, hidden: false, mine: false, ts: now - 1800, kind: 'grp',
        grp: { when: '', at: now + 2 * 86400 + 3600, need: 2, ach: T('a2')[0], open: true, seats: [who('Kira', '5521', 9)], joined: false } },
      { id: 11, who: who('Lupo', '1111', 2), lang: L, txt: T('m2'), spo: false, un: false, mod: false, hidden: false, mine: false, ts: now - 900, kind: 'msg',
        reps: [{ id: 12, who: who('Alarion', '4257', 13), txt: T('r1'), spo: false, un: true, mod: true, mine: false, ts: now - 300 }] }],
    me: { own: 1, unlocked: false, canTip: false, canTalk: true, mod: 0, myTip: null } };
  const game = { ok: true, appid: 990001, now: 4821, mod: 0, counts: { A1: { t: 2, m: 2, g: 1 }, A2: { t: 0, m: 1, g: 1 }, A3: { t: 1, m: 0, g: 0 } }, best: {} };
  return `
    try{ localStorage.setItem('fan-new-seen', JSON.stringify({__all:1})); localStorage.setItem('fan-chr-done-${new Date().getFullYear()}','1'); localStorage.setItem('fan-chr-done-${new Date().getFullYear() - 1}','1'); }catch(e){}
    window.FAN_ART={990001:{header:${JSON.stringify(ART)}}};
    window.FanSocialDemo=function(m,p){ if(p.indexOf('/s/h/game')==0) return ${JSON.stringify(game)}; if(p.indexOf('/s/h/ach')==0) return ${JSON.stringify(ach)}; return {ok:true}; };
    window.__HUNT={items:${JSON.stringify(items)}, games:[{appid:990001,n:${JSON.stringify(T('game'))},u:31,t:48,h:2400}], locked:${JSON.stringify(locked)}};`;
}

async function visibleBox(p, sel) {
  return p.evaluate(s => { const els = [...document.querySelectorAll(s)]; for (const e of els) { const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight) return [r.left, r.top, r.width, r.height]; } return null; }, sel);
}

(async () => {
  const b = await chromium.launch();
  const out = {}; const conv = [];
  for (const [L, loc] of Object.entries(LANGS)) {
    for (const [topic, scenes] of Object.entries(TOURS)) {
      out[topic] = out[topic] || { scenes: scenes.map(s => ({ shot: s.shot, steps: s.steps.map(x => ({ t: x.t, b: {} })) })) };
      for (let si = 0; si < scenes.length; si++) {
        const sc = scenes[si];
        const ctx = await b.newContext({ viewport: { width: sc.panel ? PW : W, height: H }, locale: loc, deviceScaleFactor: 1 });
        const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', L, sc.shot, e.message));
        await p.addInitScript(demoScript(L));
        await p.goto(BASE + sc.url + '&lang=' + L + '&theme=fanfara&fx=low', { waitUntil: 'load' });
        await p.waitForTimeout(1800);
        if (sc.game) {
          await p.evaluate(() => { const D = window.__HUNT; window.fanfaraAccount({ signedIn: true }); window.fanfaraInit({ items: D.items, games: D.games }); });
          await p.waitForTimeout(300);
          if (sc.panel) { await p.evaluate(() => { window.fanfaraPanelCfg({ opacity: 0, key: 'Ctrl+F1' }); window.fanfaraHunterNow(0); window.fanfaraHunterNow(990001); }); }
          else await p.click('[data-game="990001"]');
          await p.waitForTimeout(200);
          await p.evaluate(() => window.fanfaraMissing({ ok: true, appid: 990001, locked: window.__HUNT.locked }));
          await p.waitForTimeout(500);
          if (!sc.panel) { await p.click('[data-a="A1"]'); await p.waitForTimeout(700); }
          if (sc.talk) { await p.click('[data-tab="talk"]'); await p.waitForTimeout(500); await p.evaluate(() => window.scrollBy(0, 230)); await p.waitForTimeout(200); }
        }
        await p.mouse.move(5, H - 5);
        const png = path.join(TMP, `${L}-${sc.shot}.png`);
        await p.screenshot({ path: png, omitBackground: !!sc.panel });
        const offX = sc.panel ? W - PW : 0;
        for (let k = 0; k < sc.steps.length; k++) {
          const r = await visibleBox(p, sc.steps[k].sel);
          if (!r) { console.log('MISSING', L, sc.shot, sc.steps[k].sel); continue; }
          const pad = 6, x = Math.max(0, r[0] - pad + offX), y = Math.max(0, r[1] - pad), w = Math.min(W - x, r[2] + pad * 2), h = Math.min(H - y, r[3] + pad * 2);
          out[topic].scenes[si].steps[k].b[L] = [x / W, y / H, w / W, h / H].map(v => Math.round(v * 10000) / 10000);
        }
        conv.push({ png, dst: path.join(WEB, 'guide', 'img', L, sc.shot + '.webp'), panel: !!sc.panel });
        await ctx.close();
      }
    }
  }
  await b.close();
  for (const t of Object.values(out)) t.scenes.forEach(s => { s.img = 'guide/img/{L}/' + s.shot + '.webp'; delete s.shot; });
  fs.mkdirSync(path.join(WEB, 'guide'), { recursive: true });
  fs.writeFileSync(path.join(WEB, 'guide', 'tours.js'), '/* Fanfara — illustrated guide (made by tools/guide-shots/shots.js: do not edit by hand) */\nwindow.FAN_TOURS=' + JSON.stringify(out) + ';\n');
  fs.writeFileSync(path.join(TMP, 'conv.json'), JSON.stringify({ items: conv, W, H, PW, bg: path.join(WEB, 'skins', 'forgia', 'sfondo.webp') }));
  const r = cp.spawnSync('python3', [path.join(__dirname, 'convert.py'), path.join(TMP, 'conv.json')], { stdio: 'inherit' });
  console.log('done', r.status);
})();
