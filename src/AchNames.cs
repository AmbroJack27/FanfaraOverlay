using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;

namespace Fanfara;

/// <summary>
/// Achievement names in Fanfara's language (0.7.0). While a game runs, Steam gives its achievements in the
/// GAME's language: a game set to English shows English names even if Steam and Fanfara are in Italian.
/// When a game starts, Fanfara asks its proxy (/names) once for every name and description of that game in
/// Fanfara's language, keeps them in %AppData%\Fanfara\names.json (30 days) and uses them for the notification.
/// If they are not there (offline, old proxy), the notification keeps Steam's own text, as before.
/// </summary>
public static class AchNames
{
    private class Rec
    {
        public Dictionary<string, string[]> N { get; set; } = new();
        public long Ts { get; set; }
    }

    private static readonly object Gate = new();
    private static readonly string PathFile = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Fanfara", "names.json");
    private static readonly TimeSpan Keep = TimeSpan.FromDays(30);
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };
    private static Dictionary<string, Rec>? _map;
    private static readonly ConcurrentDictionary<string, Task> Pending = new();

    private static string Key(uint appid, string lang) => $"{appid}|{lang}";

    private static Dictionary<string, Rec> Map()
    {
        if (_map != null) return _map;
        try { if (File.Exists(PathFile)) _map = JsonSerializer.Deserialize<Dictionary<string, Rec>>(File.ReadAllText(PathFile)); } catch { }
        return _map ??= new Dictionary<string, Rec>();
    }

    private static void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(PathFile)!);
            File.WriteAllText(PathFile, JsonSerializer.Serialize(Map()));
        }
        catch { }
    }

    private static void Log(string msg)
    {
        try { File.AppendAllText(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "fanfara-log.txt"),
            $"{DateTime.Now:HH:mm:ss}  [nomi] {msg}{Environment.NewLine}"); } catch { }
    }

    /// <summary>Start fetching the names of this game (if not known yet). Called when a game starts.</summary>
    public static Task EnsureAsync(Config config, uint appid)
    {
        if (appid == 0) return Task.CompletedTask;
        string lang = SteamHistory.SteamLang(config.EffectiveLanguage);
        string key = Key(appid, lang);
        long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        lock (Gate)
        {
            if (Map().TryGetValue(key, out var r) && now - r.Ts < (long)Keep.TotalSeconds && r.N.Count > 0) return Task.CompletedTask;
        }
        var baseUrl = (config.SyncProxyUrl ?? "").TrimEnd('/');
        if (baseUrl.Length == 0 || baseUrl.Contains("REPLACE-ME")) return Task.CompletedTask;
        return Pending.GetOrAdd(key, k => Task.Run(async () =>
        {
            try
            {
                var raw = await Http.GetStringAsync($"{baseUrl}/names?appid={appid}&l={lang}");
                using var doc = JsonDocument.Parse(raw);
                if (!doc.RootElement.TryGetProperty("names", out var names) || names.ValueKind != JsonValueKind.Object) return;
                var rec = new Rec { Ts = now };
                foreach (var p in names.EnumerateObject())
                {
                    if (p.Value.ValueKind != JsonValueKind.Array) continue;
                    var a = new string[2];
                    int i = 0;
                    foreach (var v in p.Value.EnumerateArray()) { if (i < 2) a[i++] = v.GetString() ?? ""; }
                    a[0] ??= ""; a[1] ??= "";
                    rec.N[p.Name] = a;
                }
                lock (Gate) { Map()[key] = rec; Save(); }
                Log($"gioco {appid}: {rec.N.Count} nomi in {lang}");
            }
            catch (Exception ex) { Log($"gioco {appid}: {ex.Message}"); }   // offline or old proxy: Steam's own text is used
            finally { Pending.TryRemove(key, out _); }
        }));
    }

    /// <summary>
    /// The name and description of an achievement in Fanfara's language. If they are still being fetched,
    /// waits a moment (at most <paramref name="waitMs"/>). Empty strings when unknown.
    /// </summary>
    public static (string name, string desc) Get(Config config, uint appid, string api, int waitMs = 1500)
    {
        if (appid == 0 || string.IsNullOrEmpty(api) || api.StartsWith("live:", StringComparison.Ordinal)) return ("", "");
        string lang = SteamHistory.SteamLang(config.EffectiveLanguage);
        string key = Key(appid, lang);
        if (Pending.TryGetValue(key, out var t)) { try { t.Wait(waitMs); } catch { } }
        lock (Gate)
        {
            if (Map().TryGetValue(key, out var r) && r.N.TryGetValue(api, out var a))
                return (a.Length > 0 ? a[0] ?? "" : "", a.Length > 1 ? a[1] ?? "" : "");
        }
        return ("", "");
    }
}
