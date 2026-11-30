using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Fanfara;

/// <summary>
/// Rebuilds the full unlocked-achievement history from Steam, through the Fanfara proxy
/// (which holds the Web API key). Read-only, public data. Needs the Steam profile's
/// "Game details" to be public. Live pop-ups do NOT depend on this — it only fills the
/// History/Collection with what was unlocked before Fanfara was installed.
/// </summary>
public class SteamHistory
{
    public record Progress(int DoneGames, int TotalGames, int NewAchievements);
    public enum Result { Ok, ProfilePrivate, NoSteamId, NoProxy, Error }

    /// <summary>How many achievements were newly added by the last BackfillAsync run.</summary>
    public int LastAdded { get; private set; }
    private int _removed;
    /// <summary>0.6.2: achievements removed by the last full sync because Steam no longer shows them unlocked.</summary>
    public int LastRemoved => _removed;

    /// <summary>True when, during this pass, Steam answered with fewer unlocks than Fanfara already knew.</summary>
    public bool SteamBehind { get; private set; }

    private readonly Config _config;
    private readonly AchievementStore _store;
    private readonly GamesStore _games;
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    private static readonly string LogPath =
        System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "fanfara-log.txt");
    private static void Log(string m)
    {
        try { System.IO.File.AppendAllText(LogPath, $"{DateTime.Now:HH:mm:ss}  [sync] {m}{Environment.NewLine}"); } catch { }
    }

    public SteamHistory(Config config, AchievementStore store, GamesStore games) { _config = config; _store = store; _games = games; }

    private string Base => (_config.SyncProxyUrl ?? "").TrimEnd('/');

    // Steam's Web API wants the full language name (e.g. "italian"), not the 2-letter code.
    internal static string SteamLang(string code) => code switch
    {
        "it" => "italian",
        "fr" => "french",
        "de" => "german",
        "es" => "spanish",
        _ => "english",
    };

    /// <summary>
    /// Pulls every owned game, then every unlocked achievement per game, into the local store.
    /// Reports progress as it goes and saves incrementally. Safe to cancel.
    /// </summary>
    public async Task<Result> BackfillAsync(IProgress<Progress>? progress = null, CancellationToken ct = default)
    {
        Log($"avvio — proxy='{Base}'");
        _removed = 0;
        if (string.IsNullOrEmpty(Base) || Base.Contains("REPLACE-ME")) { Log("proxy non configurato -> NoProxy"); return Result.NoProxy; }

        ulong id = _config.ResolvedSteamId();
        Log($"steamid = {id}");
        if (id == 0) { Log("SteamID non rilevato -> NoSteamId"); return Result.NoSteamId; }

        string lang = SteamLang(_config.EffectiveLanguage);   // Steam wants "italian", not "it"

        OwnedResp? owned;
        try { owned = await GetJson<OwnedResp>($"{Base}/owned?steamid={id}", ct); }
        catch (OperationCanceledException) { throw; }
        catch (Exception ex) { Log($"errore /owned: {ex.GetType().Name}: {ex.Message}"); return Result.Error; }

        if (owned == null || !owned.ok) { Log("risposta /owned non valida -> Error"); return Result.Error; }
        if (owned.@private) { Log("profilo privato -> ProfilePrivate"); return Result.ProfilePrivate; }

        var games = owned.games ?? new List<Game>();
        Log($"giochi posseduti: {games.Count}");
        int added = 0, doneCount = 0, total = games.Count;

        // Probe the most played games first. If Steam hides this player's achievements (profile or
        // "Game details" not Public — GetOwnedGames may still answer), stop and say so, instead of
        // importing an empty collection that looks like "nothing to sync".
        var probe = new List<Game>(games);
        probe.Sort((a, b) => b.playtime.CompareTo(a.playtime));
        if (probe.Count > 5) probe.RemoveRange(5, probe.Count - 5);
        int hidden = 0, answered = 0;
        foreach (var g in probe)
        {
            int n;
            try { n = await ApplyGameAsync(id, g.appid, g.name ?? "", lang, fresh: false, ct, trust: true); }
            catch (OperationCanceledException) { throw; }
            catch { n = -1; }
            if (n == Hidden) hidden++;
            else if (n >= 0) { answered++; added += n; }
        }
        if (hidden > 0 && answered == 0)
        {
            Log($"Steam nasconde gli obiettivi ({hidden}/{probe.Count} giochi di prova): privacy del profilo -> ProfilePrivate");
            return Result.ProfilePrivate;
        }

        // Process games with bounded concurrency, collecting any that Steam rate-limited (the proxy
        // returns a non-OK response for those, never a false "0"). Then AUTOMATICALLY retry the failed
        // ones in further rounds with a short cooldown, so a single sync converges on its own — the
        // user never has to re-sync by hand.
        _withAch = 0; _noAchWhy.Clear();   // count each game once (the probe above already saw some)
        var pending = new List<Game>(games);
        const int MaxRounds = 6;
        for (int round = 0; round < MaxRounds && pending.Count > 0; round++)
        {
            ct.ThrowIfCancellationRequested();
            if (round > 0)
            {
                Log($"round {round}: riprovo {pending.Count} giochi rifiutati da Steam");
                await Task.Delay(TimeSpan.FromSeconds(4), ct);   // let Steam's rate limit cool down
            }
            var failed = new System.Collections.Concurrent.ConcurrentBag<Game>();
            using var sem = new SemaphoreSlim(4);                 // gentler than before: fewer rate-limits
            var tasks = new List<Task>();
            foreach (var g in pending)
            {
                ct.ThrowIfCancellationRequested();
                await sem.WaitAsync(ct);
                var game = g;
                tasks.Add(Task.Run(async () =>
                {
                    try
                    {
                        int n = await ApplyGameAsync(id, game.appid, game.name ?? "", lang, fresh: false, ct, trust: true);
                        if (n == Hidden) return;                                   // hidden by privacy: nothing to retry
                        if (n < 0) { failed.Add(game); return; }                 // rate-limited → retry next round
                        System.Threading.Interlocked.Add(ref added, n);
                    }
                    catch (OperationCanceledException) { throw; }
                    catch { failed.Add(game); }   // transient error → retry next round
                    finally
                    {
                        int d = System.Threading.Interlocked.Increment(ref doneCount);
                        if (d % 25 == 0) { _store.Save(); _games.Save(); }
                        progress?.Report(new Progress(System.Math.Min(d, total), total, added));
                        sem.Release();
                    }
                }, ct));
            }
            await Task.WhenAll(tasks);
            _store.Save();
            _games.Save();
            pending = new List<Game>(failed);
        }
        if (pending.Count > 0) Log($"fine con {pending.Count} giochi ancora non risolti (ripresi alla prossima sync)");

        // Hours played, for the first page of each album in the Collection.
        foreach (var g in games) _games.SetPlaytime(g.appid, g.playtime);
        _games.Save();

        // Diagnostics: which games have achievements, and why the others have none.
        string why = string.Join(", ", _noAchWhy.Select(kv => $"{kv.Key}×{kv.Value}"));
        Log($"giochi con obiettivi: {_withAch}/{games.Count}" + (why.Length > 0 ? $" · senza obiettivi: {why}" : ""));
        // Steam answered for every game but NONE has achievements, although the player has played:
        // that is what hidden achievements look like (privacy), not a real empty library. Say so.
        long played = 0; foreach (var g in games) played += g.playtime;
        if (games.Count >= 5 && _withAch == 0 && pending.Count == 0 && played > 0 && _store.Count == 0)
        {
            Log("nessun gioco con obiettivi visibili: quasi certamente la privacy di Steam -> ProfilePrivate");
            return Result.ProfilePrivate;
        }

        LastAdded = added;
        _config.HistoryImported = true;
        _config.LastSyncUtc = DateTime.UtcNow.ToString("o");
        _config.Save();
        Log($"fine — {games.Count} giochi, {added} obiettivi nuovi, {_removed} tolti, totale in archivio {_store.Count}");
        return Result.Ok;
    }

    /// <summary>
    /// Fetches ONE game's achievements through the proxy and merges them into the local stores
    /// (real icons, unlock dates, rarity, total vs unlocked). Returns how many achievements were
    /// new, or -1 if Steam refused/failed (rate limit, network) so the caller can retry.
    /// <paramref name="fresh"/> adds a cache-buster so a just-closed game never gets a stale answer.
    /// </summary>
    /// <summary>ApplyGameAsync result when Steam's privacy settings hide the player's achievements.</summary>
    private const int Hidden = -2;

    // Per-sync diagnostics: how many games really have achievements, and why the others have none.
    private int _withAch;
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, int> _noAchWhy = new();

    private async Task<int> ApplyGameAsync(ulong id, uint appid, string name, string lang, bool fresh, CancellationToken ct, bool trust = false)
    {
        string url = $"{Base}/ach?steamid={id}&appid={appid}&l={lang}";
        if (fresh) url += "&t=" + DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var a = await GetJson<AchResp>(url, ct);
        if (a == null || !a.ok) return -1;
        if (a.@private) return Hidden;   // Steam hides this player's achievements: leave the stores untouched
        if (a.total > 0) System.Threading.Interlocked.Increment(ref _withAch);
        else _noAchWhy.AddOrUpdate(a.nostats ? (a.why ?? "?") : "0", 1, (_, n) => n + 1);
        if (string.IsNullOrEmpty(name)) name = a.game ?? "";
        int added = 0;
        long last = 0;
        var seen = new HashSet<string>();
        if (a.achievements != null)
        {
            foreach (var r in a.achievements)
            {
                if (string.IsNullOrEmpty(r.api)) continue;
                seen.Add(r.api!);
                if (r.unlock > last) last = r.unlock;
                var rec = new AchievementRecord
                {
                    Appid = appid,
                    Game = name,
                    Api = r.api!,
                    Name = string.IsNullOrEmpty(r.name) ? r.api! : r.name!,
                    Desc = r.desc ?? "",
                    Unlock = r.unlock,
                    Percent = r.percent,
                    Icon = r.icon ?? ""
                };
                if (_store.Upsert(rec)) added++;
            }
        }
        // 0.6.2: in the full sync Steam is the reference: achievements it no longer shows as unlocked
        // (reset with a tool) leave the History, the Collection and the 100% count. Unlocks from the last
        // 30 minutes are kept, because Steam can still be catching up with a live unlock.
        if (trust && a.total > 0 && a.achievements != null)
        {
            int gone = _store.RemoveMissing(appid, seen, DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 1800);
            if (gone > 0) { System.Threading.Interlocked.Add(ref _removed, gone); Log($"gioco {appid}: {gone} obiettivi non più sbloccati su Steam — tolti da Fanfara"); }
        }
        // Per-game completion for the "100% games" cards and the leaderboard score.
        // Right after a game closes, Steam's Web API can still be a few minutes behind: it may answer
        // "39 of 40" for an achievement Fanfara has just seen unlocked live. Unlocks don't go back, so
        // never count fewer than the achievements already in the local store.
        int unlocked = a.unlocked;
        int known = _store.CountFor(appid);
        if (known > unlocked)
        {
            unlocked = a.total > 0 ? Math.Min(known, a.total) : known;
            SteamBehind = true;
            Log($"gioco {appid}: Steam dice {a.unlocked}/{a.total}, Fanfara ne conosce {known} — tengo {unlocked}");
        }
        _games.Set(appid, name, a.total, unlocked, last);
        return added;
    }

    /// <summary>
    /// Quick refresh of a single game (used right after the player closes it): a handful of Steam
    /// calls instead of the whole library. Retries a couple of times if Steam rate-limits.
    /// Does NOT touch LastSyncUtc, so the periodic full sync keeps its own schedule.
    /// </summary>
    public async Task<Result> SyncGameAsync(uint appid, CancellationToken ct = default)
    {
        LastAdded = 0;
        SteamBehind = false;
        if (appid == 0) return Result.Error;
        if (string.IsNullOrEmpty(Base) || Base.Contains("REPLACE-ME")) return Result.NoProxy;
        ulong id = _config.ResolvedSteamId();
        if (id == 0) return Result.NoSteamId;
        string lang = SteamLang(_config.EffectiveLanguage);

        string name = "";
        foreach (var g in _games.All()) if (g.Appid == appid) { name = g.Name; break; }

        for (int attempt = 0; attempt < 3; attempt++)
        {
            if (attempt > 0) await Task.Delay(TimeSpan.FromSeconds(20), ct);
            int n;
            try { n = await ApplyGameAsync(id, appid, name, lang, fresh: true, ct); }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex) { Log($"gioco {appid}: errore {ex.GetType().Name}"); n = -1; }
            if (n == Hidden) { Log($"gioco chiuso {appid}: obiettivi nascosti dalla privacy di Steam"); return Result.ProfilePrivate; }
            if (n >= 0)
            {
                LastAdded = n;
                await RefreshPlaytimeAsync(id, appid, ct);   // the game was just closed: its hours changed
                _store.Save();
                _games.Save();
                Log($"gioco chiuso {appid} aggiornato — {n} obiettivi nuovi");
                return Result.Ok;
            }
        }
        Log($"gioco chiuso {appid}: Steam non ha risposto, ci pensa la prossima sync completa");
        return Result.Error;
    }

    /// <summary>Best effort: re-read the minutes played for one game (one call to Steam's owned-games list).</summary>
    private async Task RefreshPlaytimeAsync(ulong id, uint appid, CancellationToken ct)
    {
        try
        {
            var owned = await GetJson<OwnedResp>($"{Base}/owned?steamid={id}", ct);
            if (owned?.games == null) return;
            foreach (var g in owned.games) if (g.appid == appid) { _games.SetPlaytime(appid, g.playtime); break; }
        }
        catch (OperationCanceledException) { throw; }
        catch { /* hours just stay as they were */ }
    }

    public enum Privacy { Public, Private, Unknown }
    public record CheckResult(bool SteamId, Privacy Privacy, int Games);

    /// <summary>
    /// For the guided setup: can Fanfara read this player's data? Reads the owned games, then asks for the
    /// achievements of the most played ones WITHOUT touching the local stores. GetOwnedGames can answer even
    /// when the achievements are hidden (e.g. "Game details: Friends only" and the proxy key's owner is a
    /// friend), so the achievements are what really decides.
    /// </summary>
    public async Task<CheckResult> CheckAsync(CancellationToken ct = default)
    {
        ulong id = _config.ResolvedSteamId();
        if (id == 0) return new CheckResult(false, Privacy.Unknown, 0);
        if (string.IsNullOrEmpty(Base) || Base.Contains("REPLACE-ME")) return new CheckResult(true, Privacy.Unknown, 0);
        try
        {
            var owned = await GetJson<OwnedResp>($"{Base}/owned?steamid={id}", ct);
            if (owned == null || !owned.ok) return new CheckResult(true, Privacy.Unknown, 0);
            if (owned.@private) return new CheckResult(true, Privacy.Private, 0);
            var games = owned.games ?? new List<Game>();
            var probe = new List<Game>(games);
            probe.Sort((a, b) => b.playtime.CompareTo(a.playtime));
            if (probe.Count > 4) probe.RemoveRange(4, probe.Count - 4);
            string lang = SteamLang(_config.EffectiveLanguage);
            int hidden = 0, answered = 0;
            foreach (var g in probe)
            {
                var a = await GetJson<AchResp>($"{Base}/ach?steamid={id}&appid={g.appid}&l={lang}&t={DateTimeOffset.UtcNow.ToUnixTimeSeconds()}", ct);
                if (a == null || !a.ok) continue;
                if (a.@private) hidden++; else if (a.total > 0) answered++;   // a game with 0 achievements proves nothing
                if (answered > 0) break;
            }
            var p = answered > 0 ? Privacy.Public : hidden > 0 ? Privacy.Private : (games.Count == 0 ? Privacy.Public : Privacy.Unknown);
            Log($"controllo guidato: {games.Count} giochi, obiettivi {(p == Privacy.Public ? "visibili" : p == Privacy.Private ? "nascosti" : "non verificati")}");
            return new CheckResult(true, p, games.Count);
        }
        catch (OperationCanceledException) { throw; }
        catch { return new CheckResult(true, Privacy.Unknown, 0); }
    }

    private static async Task<T?> GetJson<T>(string url, CancellationToken ct)
    {
        using var resp = await Http.GetAsync(url, ct);
        if (!resp.IsSuccessStatusCode) return default;
        var s = await resp.Content.ReadAsStringAsync(ct);
        return JsonSerializer.Deserialize<T>(s, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
    }

    // ---- proxy response shapes (lowercase to match the Worker's JSON) ----
    private class OwnedResp
    {
        public bool ok { get; set; }
        public bool @private { get; set; }
        public List<Game>? games { get; set; }
    }
    private class Game
    {
        public uint appid { get; set; }
        public string? name { get; set; }
        public int playtime { get; set; }
    }
    private class AchResp
    {
        public bool ok { get; set; }
        public bool @private { get; set; }  // Steam hides this player's achievements (privacy settings)
        public uint appid { get; set; }
        public string? game { get; set; }
        public int total { get; set; }      // total achievements the game has
        public int unlocked { get; set; }   // how many the user has unlocked
        public bool nostats { get; set; }   // Steam says this game has no achievements (or answered without them)
        public string? why { get; set; }    // the reason Steam gave, for the log
        public List<Ach>? achievements { get; set; }
    }
    private class Ach
    {
        public string? api { get; set; }
        public string? name { get; set; }
        public string? desc { get; set; }
        public long unlock { get; set; }
        public double? percent { get; set; }
        public string? icon { get; set; }
    }
}
