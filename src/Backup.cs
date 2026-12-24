using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Fanfara;

/// <summary>
/// 0.9.0 — the app's settings saved with the Fanfara account («Backup automatico»).
///
/// Only preferences travel (fanfare, theme, album, sounds, language…): never the Steam key, nor what belongs
/// to one PC (start with Windows, game fixes, screen). The achievements themselves come back from Steam.
///  • A few seconds after a change (Config.Saved) the changed settings are sent; every 30 minutes the app also
///    looks for changes made on another PC. Each setting keeps the time of its last change: the newer wins.
///  • On a PC that never synced (new PC, or a new account here) nothing is overwritten by itself: if the
///    account already has a backup, the pages ask «Bentornato! Usare le impostazioni salvate?» (Offer).
/// State: %AppData%\Fanfara\backup-state.json (what was last synced, and when each setting changed).
/// </summary>
public static class Backup
{
    private static readonly string[] Keys = { "Style", "Sound", "Position", "DurationMs", "NotifSize", "Volume", "Theme", "ThemeFx", "Language",
        "CheckUpdates", "ShareCollection", "AlbumStyle", "AlbumFx", "SuperFanfara", "SuperStyle", "FriendAlerts", "FriendSound", "RecentStyles", "TextSize" };
    private static readonly string StatePath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Fanfara", "backup-state.json");

    private class State
    {
        public string Account { get; set; } = "";                       // the account this PC synced with
        public bool Synced { get; set; }
        public Dictionary<string, string> Snap { get; set; } = new();   // value (JSON) at the last sync
        public Dictionary<string, long> Times { get; set; } = new();    // when each setting last changed here
        public long LastOk { get; set; }
        public bool Pending { get; set; }
    }

    private static Config? _cfg;
    private static State _st = new();
    private static bool _applying;
    private static int _running;
    private static System.Threading.Timer? _debounce, _every;

    /// <summary>JSON summary of the account's backup while this PC still has to choose (else null).</summary>
    public static string? Offer { get; private set; }
    /// <summary>Raised (any thread) when the state or the offer changes.</summary>
    public static event Action? Changed;
    /// <summary>Raised (any thread) when settings from the backup were applied here: the keys that changed.</summary>
    public static event Action<List<string>>? Applied;

    public static void Init(Config cfg)
    {
        _cfg = cfg;
        try { if (File.Exists(StatePath)) _st = JsonSerializer.Deserialize<State>(File.ReadAllText(StatePath)) ?? new State(); } catch { _st = new State(); }
        Config.Saved += () => { if (_applying) return; _debounce?.Dispose(); _debounce = new System.Threading.Timer(_ => _ = SyncAsync(), null, 10000, Timeout.Infinite); };
        _every = new System.Threading.Timer(_ => _ = SyncAsync(), null, TimeSpan.FromSeconds(25), TimeSpan.FromMinutes(30));
    }

    private static long Now => DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    private static string AccId()
    {
        try { using var d = JsonDocument.Parse(Account.Current?.InfoJson ?? "{}"); return d.RootElement.TryGetProperty("id", out var i) ? i.GetString() ?? "" : ""; } catch { return ""; }
    }
    private static void SaveState() { try { Directory.CreateDirectory(Path.GetDirectoryName(StatePath)!); File.WriteAllText(StatePath, JsonSerializer.Serialize(_st)); } catch { } }

    private static Dictionary<string, string> Snapshot()
    {
        var d = new Dictionary<string, string>();
        if (_cfg == null) return d;
        foreach (var k in Keys)
        {
            var p = typeof(Config).GetProperty(k); if (p == null) continue;
            d[k] = JsonSerializer.Serialize(p.GetValue(_cfg), p.PropertyType);
        }
        return d;
    }

    private static Dictionary<string, (string v, long t)> ServerPrefs(JsonElement root)
    {
        var res = new Dictionary<string, (string, long)>();
        if (root.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object && data.TryGetProperty("prefs", out var prefs) && prefs.ValueKind == JsonValueKind.Object)
            foreach (var e in prefs.EnumerateObject())
                if (Keys.Contains(e.Name) && e.Value.TryGetProperty("v", out var v))
                    res[e.Name] = (v.GetRawText(), e.Value.TryGetProperty("t", out var t) && t.TryGetInt64(out var tl) ? tl : 0);
        return res;
    }

    /// <summary>Sets the given settings (JSON values) on the Config, with the same checks as the pages. Returns the keys really changed.</summary>
    private static List<string> ApplyValues(Dictionary<string, string> vals)
    {
        var changed = new List<string>();
        if (_cfg == null) return changed;
        foreach (var (k, json) in vals)
        {
            var p = typeof(Config).GetProperty(k); if (p == null || !p.CanWrite) continue;
            object? v;
            try { v = JsonSerializer.Deserialize(json, p.PropertyType); } catch { continue; }
            switch (k)
            {
                case "Theme": v = Config.CleanTheme(v as string); break;
                case "ThemeFx": v = Config.CleanThemeFx(v as string); break;
                case "TextSize": if (v is double ts) v = Config.CleanTextSize(ts); break;
                case "Style": if (!Config.Styles.Contains(v as string ?? "")) v = null; break;
                case "Language": if (v is not string l || !new[] { "auto", "it", "en", "fr", "de", "es" }.Contains(l)) v = null; break;
                case "Volume": if (v is int vol) v = Math.Clamp(vol, 0, 100); break;
                case "DurationMs": if (v is int du) v = Math.Clamp(du, 2000, 12000); break;
                case "NotifSize": v = Config.CleanNotifSize(v as string); break;
                case "SuperStyle": v = Config.CleanSuperStyle(v as string); break;
                case "RecentStyles": if (v is List<string> rs) v = rs.Where(Config.Styles.Contains).Distinct().Take(8).ToList(); break;
            }
            if (v == null) continue;
            if (JsonSerializer.Serialize(p.GetValue(_cfg), p.PropertyType) == JsonSerializer.Serialize(v, p.PropertyType)) continue;
            p.SetValue(_cfg, v); changed.Add(k);
        }
        if (changed.Count > 0) { _applying = true; try { _cfg.Save(); } finally { _applying = false; } }
        return changed;
    }

    private static async Task<bool> Upload(IEnumerable<string> keys, Dictionary<string, string> cur)
    {
        var prefs = new Dictionary<string, object>();
        foreach (var k in keys)
            if (cur.TryGetValue(k, out var j)) prefs[k] = new { v = JsonDocument.Parse(j).RootElement, t = _st.Times.TryGetValue(k, out var t) ? t : Now };
        if (prefs.Count == 0) return true;
        var acc = Account.Current; if (acc == null) return false;
        var res = await acc.MeCallAsync("POST", "/me/backup", JsonSerializer.Serialize(new { prefs }));
        return res.Contains("\"ok\":true");
    }

    /// <summary>Sends the changes made here and takes the ones made on another PC. Returns off | busy | offer | ok | fail.</summary>
    public static async Task<string> SyncAsync()
    {
        var acc = Account.Current;
        if (_cfg == null || acc == null || !acc.SignedIn) return "off";
        if (acc.AccountSteamId != 0 && acc.AccountSteamId != _cfg.ResolvedSteamId()) return "off";
        if (Interlocked.Exchange(ref _running, 1) == 1) return "busy";
        try
        {
            var id = AccId();
            if (_st.Account != id) { _st = new State { Account = id }; }     // another account on this PC: choose again
            var raw = await acc.MeCallAsync("GET", "/me/backup", null);
            using var doc = JsonDocument.Parse(raw);
            if (!doc.RootElement.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True) { _st.Pending = true; SaveState(); Changed?.Invoke(); return "fail"; }
            var server = ServerPrefs(doc.RootElement);
            var cur = Snapshot();
            long now = Now;
            List<string> applied = new();

            if (!_st.Synced)
            {
                // a backup that differs from this PC: ask, never overwrite by itself
                if (server.Count > 0 && server.Any(kv => !cur.TryGetValue(kv.Key, out var c) || c != kv.Value.v))
                {
                    long ts = doc.RootElement.TryGetProperty("ts", out var tse) && tse.TryGetInt64(out var tsl) ? tsl : 0;
                    string Val(string k) { try { return server.TryGetValue(k, out var x) ? JsonDocument.Parse(x.v).RootElement.ToString() : ""; } catch { return ""; } }
                    Offer = JsonSerializer.Serialize(new { ts, theme = Val("Theme"), style = Val("Style"), lang = Val("Language"), album = Val("AlbumStyle"), n = server.Count });
                    Changed?.Invoke();
                    return "offer";
                }
                foreach (var k in Keys) _st.Times[k] = server.TryGetValue(k, out var sv) && cur.TryGetValue(k, out var cv) && cv == sv.v ? sv.t : now;
                if (!await Upload(Keys.Where(k => !server.ContainsKey(k) || server[k].v != cur.GetValueOrDefault(k)), cur)) { _st.Pending = true; SaveState(); Changed?.Invoke(); return "fail"; }
                _st.Synced = true;
            }
            else
            {
                foreach (var k in Keys)   // what changed here since the last sync
                    if (cur.TryGetValue(k, out var c) && (!_st.Snap.TryGetValue(k, out var s0) || s0 != c)) _st.Times[k] = now;
                var take = new Dictionary<string, string>();
                foreach (var (k, sv) in server)   // what changed on another PC, later than here
                    if (sv.t > _st.Times.GetValueOrDefault(k) && cur.GetValueOrDefault(k) != sv.v) take[k] = sv.v;
                if (take.Count > 0)
                {
                    applied = ApplyValues(take);
                    foreach (var k in take.Keys) _st.Times[k] = server[k].t;
                    cur = Snapshot();
                }
                var send = Keys.Where(k => !server.ContainsKey(k) || (_st.Times.GetValueOrDefault(k) >= server[k].t && cur.GetValueOrDefault(k) != server[k].v)).ToList();
                if (send.Count > 0 && !await Upload(send, cur)) { _st.Pending = true; SaveState(); Changed?.Invoke(); return "fail"; }
            }
            _st.Snap = cur; _st.LastOk = now; _st.Pending = false; Offer = null; SaveState();
            Changed?.Invoke();
            if (applied.Count > 0) Applied?.Invoke(applied);
            return "ok";
        }
        catch { _st.Pending = true; SaveState(); try { Changed?.Invoke(); } catch { } return "fail"; }
        finally { Interlocked.Exchange(ref _running, 0); }
    }

    /// <summary>«Usa le impostazioni salvate»: the account's backup replaces this PC's settings.</summary>
    public static async Task<string> RestoreAsync()
    {
        var acc = Account.Current; if (_cfg == null || acc == null || !acc.SignedIn) return "off";
        try
        {
            var raw = await acc.MeCallAsync("GET", "/me/backup", null);
            using var doc = JsonDocument.Parse(raw);
            if (!doc.RootElement.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True) return "fail";
            var server = ServerPrefs(doc.RootElement);
            var applied = ApplyValues(server.ToDictionary(kv => kv.Key, kv => kv.Value.v));
            _st = new State { Account = AccId(), Synced = true, Snap = Snapshot(), LastOk = Now };
            foreach (var k in Keys) _st.Times[k] = server.TryGetValue(k, out var sv) ? sv.t : Now;
            Offer = null; SaveState(); Changed?.Invoke();
            if (applied.Count > 0) Applied?.Invoke(applied);
            _ = SyncAsync();   // settings the backup didn't have yet are sent now
            return "ok";
        }
        catch { return "fail"; }
    }

    /// <summary>«Tieni quelle di questo PC»: this PC's settings become the backup.</summary>
    public static async Task<string> KeepLocalAsync()
    {
        if (_cfg == null) return "off";
        _st = new State { Account = AccId(), Synced = true };
        var cur = Snapshot(); long now = Now;
        foreach (var k in Keys) _st.Times[k] = now;
        Offer = null;
        var ok = await Upload(Keys, cur);
        _st.Snap = cur; _st.Pending = !ok; if (ok) _st.LastOk = now; SaveState(); Changed?.Invoke();
        return ok ? "ok" : "fail";
    }

    /// <summary>Signed out (or account deleted) on this PC: the next account chooses again.</summary>
    public static void Reset() { _st = new State(); Offer = null; SaveState(); try { Changed?.Invoke(); } catch { } }

    /// <summary>For the pages: { signedIn, synced, lastOk, pending, offer }.</summary>
    public static string StateJson()
    {
        bool signed = Account.Current?.SignedIn == true;
        return "{\"signedIn\":" + (signed ? "true" : "false") + ",\"synced\":" + (_st.Synced ? "true" : "false") + ",\"lastOk\":" + _st.LastOk +
               ",\"pending\":" + (_st.Pending ? "true" : "false") + ",\"offer\":" + (Offer ?? "null") + "}";
    }
}
