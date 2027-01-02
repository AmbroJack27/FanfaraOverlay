using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Text.Json;

namespace Fanfara;

/// <summary>User preferences, loaded from config.json next to the .exe.</summary>
public class Config
{
    public string Style { get; set; } = "fantasy";    // one of Styles (web\styles.js): Base and 3D Cinematici
    public string Sound { get; set; } = "classic";    // classic | epico | levelup | ...
    // Where the notification appears on screen:
    // bottom-center | top-center | center | top-right | bottom-right | top-left | bottom-left
    public string Position { get; set; } = "bottom-center";
    public int DurationMs { get; set; } = 4200;
    // 0.10.0: how big the notification is on screen: s | m | l | xl (xl is meant for playing on a TV)
    public string NotifSize { get; set; } = "m";
    // 0.10.0: which Super Fanfara plays at 100%: fuochi | fantasy | fantascienza | retro
    public string SuperStyle { get; set; } = "fuochi";
    public int Volume { get; set; } = 100;             // notification sound volume, 0..100
    public int PollMs { get; set; } = 1000;            // how often to check Steam for new unlocks
    public bool StartWithWindows { get; set; } = false; // launch automatically when Windows starts
    // 0.9.0: the theme of the whole app (web/themes.js): one id, each theme has its own fixed look.
    // The old "dark" / "light" and the removed themes become "fanfara" / "nuvole" when the config is loaded.
    public string Theme { get; set; } = "fanfara";     // 0.11: new installs start with the house theme «Fanfara»
    public string ThemeFx { get; set; } = "full";      // «Sfondo animato»: full | low | off
    public double TextSize { get; set; } = 1.0;        // 0.10.1: «Grandezza del testo» (only the text of the app pages)

    public static readonly string[] Themes = { "fanfara", "grimorio", "foresta", "forgia", "nuvole", "abisso", "ponte", "neon", "stazione", "alieno", "pixel", "salagiochi", "lcd", "synthwave" };
    private static readonly string[] LightThemes = { "grimorio", "nuvole", "stazione", "lcd" };
    // 0.10.1: the old themes were removed — the light ones become "nuvole", all the others "fanfara".
    private static readonly string[] OldLightThemes = { "light", "chiaro", "piattaforme" };
    /// <summary>True for the light themes (light window title bar).</summary>
    public bool LightTheme => Array.IndexOf(LightThemes, Theme) >= 0;
    /// <summary>A theme id from the pages, or null if unknown.</summary>
    public static string? CleanTheme(string? id) => string.IsNullOrEmpty(id) ? null : Array.IndexOf(Themes, id) >= 0 ? id : Array.IndexOf(OldLightThemes, id) >= 0 ? "nuvole" : "fanfara";
    public static string CleanThemeFx(string? fx) => fx is "full" or "low" or "off" ? fx : "full";
    /// <summary>0.10.1: «Grandezza del testo» — only the text of the app gets bigger: 100 %, 115 %, 130 % or 145 %.</summary>
    public static readonly double[] TextSizes = { 1.0, 1.15, 1.3, 1.45 };
    public static double CleanTextSize(double z)
    {
        double best = 1.0, d = double.MaxValue;
        foreach (var x in TextSizes) { var dd = Math.Abs(x - z); if (dd < d) { d = dd; best = x; } }
        return best;
    }
    public static string CleanNotifSize(string? s) => s is "s" or "m" or "l" or "xl" ? s : "m";
    public static string CleanSuperStyle(string? s) => s is "fuochi" or "fantasy" or "fantascienza" or "retro" ? s : "fuochi";
    public bool CheckUpdates { get; set; } = true;      // check GitHub for a newer version at startup
    // UI/notification language: "auto" (follow Windows) | it | en | fr | de | es
    public string Language { get; set; } = "auto";
    // Auto-disable Windows "fullscreen optimizations" for detected games, so the overlay
    // shows over borderless/fullscreen titles. Per-user, no admin, reversible.
    public bool GameOverlayFix { get; set; } = true;
    // Advanced: force DWM Composed Flip (disable MPO) so the overlay also shows over games
    // that use Frame Generation / exclusive fullscreen. Machine-wide, needs admin + a reboot.
    public bool FrameGenFix { get; set; } = false;

    // ---- Achievement history / Collection sync (read-only, public Steam data via the proxy) ----
    // Rebuild the full unlocked-achievement history from Steam at first run / periodically.
    public bool SyncHistory { get; set; } = true;
    // Set true once the one-time backfill has completed, so we don't redo it every launch.
    public bool HistoryImported { get; set; } = false;
    // When the last successful sync finished (round-trip UTC). Used to space out quiet background refreshes.
    public string LastSyncUtc { get; set; } = "";
    // The Fanfara proxy (Cloudflare Worker) that holds the Steam Web API key. Public endpoint (not secret).
    public const string DefaultProxyUrl = "https://fanfara-steam.squall9171.workers.dev";
    public string SyncProxyUrl { get; set; } = DefaultProxyUrl;
    // Advanced override: force a specific SteamID64 instead of auto-detecting the signed-in user.
    public string SteamIdOverride { get; set; } = "";
    // Advanced override: use the user's own Steam Web API key directly (bypass the proxy). Empty = use proxy.
    public string SteamApiKey { get; set; } = "";

    // ---- Online leaderboard (100% completed games) ----
    // Opt-in: when true, the user appears in the public world leaderboard (name + avatar + score).
    // Off by default; the user turns it on from the Classifica screen, and can leave any time.
    public bool LeaderboardJoined { get; set; } = false;
    // Friends' collections: Steam friends who use Fanfara can see (and compare with) my Collection.
    // On by default; turned off from Personalizza or the guided setup (which also deletes it online).
    public bool ShareCollection { get; set; } = true;
    // Fingerprint of the last collection sent, so an unchanged collection is never uploaded again.
    public string CollShareHash { get; set; } = "";

    // ---- 0.6.0 ----
    // Look of the Collection albums: "classic" (drawn book) or a picture style: "ferro" | "reale" | "olografico" | "lacca" | "ottone".
    public string AlbumStyle { get; set; } = "classic";
    // Album ambience (candle, dust, magic mist, neon): "full" | "lite" | "off".
    public string AlbumFx { get; set; } = "full";
    // The big golden celebration when a game reaches 100%.
    public bool SuperFanfara { get; set; } = true;
    // Bottom-right alert (also in game) when a Steam friend who uses Fanfara completes a game 100%, and its sound.
    public bool FriendAlerts { get; set; } = true;
    public bool FriendSound { get; set; } = true;
    // ---- 0.7.0 ----
    // The last notification styles used (newest first, the current one included): the Home offers them as quick picks.
    // Always replaced by a new list (never changed in place), so saving from another thread is safe.
    public List<string> RecentStyles { get; set; } = new();
    // Version that ran last time: when it changes, the Home shows «What's new».
    public string LastVersion { get; set; } = "";

    // ---- First-run guided setup (welcome.html) ----
    // False until the user finishes (or skips) the guided setup. New installs AND existing users who
    // update see it once; it can be reopened any time from the Guide or the tray menu.
    public bool OnboardingDone { get; set; } = false;
    // Which screen shows the notifications: "auto" = the screen where the game (foreground window) is,
    // otherwise a Windows display device name such as "\\.\DISPLAY2".
    public string OverlayMonitor { get; set; } = "auto";
    // Outcome of the last full Steam sync: "" (never) | ok | private | nosteam | noproxy | error.
    // The Home shows a fixed warning while it's "private", and the guided setup reads it.
    public string SyncState { get; set; } = "";
    // ---- 0.11: Hunter, the panel over the game ----
    // The global shortcut that opens/closes it ("Ctrl+F1", "Alt+Shift+H"…; "" = off), where it opens
    // ("over" the game · "second" screen · "app" = in Fanfara's window) and how see-through it is (0–60 %).
    public string HunterKey { get; set; } = "Ctrl+F1";
    public string HunterWhere { get; set; } = "over";
    public int HunterOpacity { get; set; } = 15;
    // 0.12: at game start, a small card when the game has achievements you can miss (once per game; again only
    // when more of them become known). HunterMissSeen = "appid:how many we warned about".
    public bool HunterMissWarn { get; set; } = true;
    public List<string> HunterMissSeen { get; set; } = new();
    // 0.13: achievements pinned in the Ctrl+F1 panel ("appid|api", up to 5 per game), the ones with the progress bell on,
    // and the last milestone announced ("appid|api|25" …)
    public List<string> HunterPins { get; set; } = new();
    public List<string> HunterBells { get; set; } = new();
    public List<string> HunterProgSeen { get; set; } = new();
    // 0.13: manual counters for achievements Steam doesn't count ("appid|api|value|target"), and the «+1» shortcut
    public List<string> HunterManual { get; set; } = new();
    public string HunterTickKey { get; set; } = "Ctrl+F2";

    // Game .exe paths we've applied the fix to (so we don't re-notify, and can undo on disable).
    public List<string> OptimizedGames { get; set; } = new();
    // 0.10.0: games where turning off «fullscreen optimizations» made things worse (they ran in true
    // exclusive fullscreen and hid the overlay): Fanfara gave them back the Windows default and never touches them again.
    public List<string> KeepFsoGames { get; set; } = new();
    // Game install folders already pre-scanned, so we don't re-scan the whole library every boot.
    public List<string> ScannedDirs { get; set; } = new();

    // Guards the two game-fix lists above AND their serialization in Save(). The background
    // library pre-scan (SteamLibrary.PreoptimizeAll) and the Steam worker's GAMEEXE handler
    // both mutate these lists from pool threads while the UI thread may be saving — enumerating
    // a List<string> while another thread adds to it throws / writes corrupt JSON. All access to
    // these lists goes through the thread-safe helpers below, which lock this gate.
    private readonly object _gate = new();

    // ---- 0.13: pinned achievements and progress bells (thread-safe: the watcher reads them from a pool thread) ----
    public List<string> HunterPinned(uint appid) { string k = appid + "|"; lock (_gate) return HunterPins.Where(x => x.StartsWith(k, StringComparison.Ordinal)).Select(x => x.Substring(k.Length)).ToList(); }
    /// <summary>0.13 «Progressi»: every pinned achievement of every game ("appid|api").</summary>
    public List<string> HunterPinsAll() { lock (_gate) return HunterPins.ToList(); }
    public List<string> HunterBelled(uint appid) { string k = appid + "|"; lock (_gate) return HunterBells.Where(x => x.StartsWith(k, StringComparison.Ordinal)).Select(x => x.Substring(k.Length)).ToList(); }
    /// <summary>Pin / unpin. At most 5 per game: returns false when full. Unpinning also turns the bell off.</summary>
    public bool HunterPin(uint appid, string api, bool on)
    {
        string k = appid + "|" + api;
        lock (_gate)
        {
            if (!on) { HunterPins.Remove(k); HunterBells.Remove(k); return true; }
            if (HunterPins.Contains(k)) return true;
            if (HunterPins.Count(x => x.StartsWith(appid + "|", StringComparison.Ordinal)) >= 5) return false;
            HunterPins.Add(k); return true;
        }
    }
    public void HunterBell(uint appid, string api, bool on)
    {
        string k = appid + "|" + api;
        lock (_gate) { HunterBells.Remove(k); if (on) HunterBells.Add(k); HunterProgSeen.RemoveAll(x => x.StartsWith(k + "|", StringComparison.Ordinal)); }
    }
    public Dictionary<string, double[]> HunterManualGet(uint appid)
    {
        string k = appid + "|"; var d = new Dictionary<string, double[]>();
        lock (_gate)
            foreach (var x in HunterManual.Where(x => x.StartsWith(k, StringComparison.Ordinal)))
            {
                var p = x.Substring(k.Length).Split('|');
                if (p.Length >= 3 && double.TryParse(p[^2], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var v)
                    && double.TryParse(p[^1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var t))
                    d[string.Join("|", p.Take(p.Length - 2))] = new[] { v, t };
            }
        return d;
    }
    /// <summary>Set a manual counter (target ≤ 0 removes it). Value stays between 0 and the target.</summary>
    public void HunterManualSet(uint appid, string api, double value, double target)
    {
        string k = appid + "|" + api + "|";
        lock (_gate)
        {
            HunterManual.RemoveAll(x => x.StartsWith(k, StringComparison.Ordinal) && x.Count(c => c == '|') == k.Count(c => c == '|') + 1);
            if (target > 0) HunterManual.Add(k + Math.Max(0, Math.Min(target, Math.Round(value))).ToString(System.Globalization.CultureInfo.InvariantCulture) + "|" + Math.Round(target).ToString(System.Globalization.CultureInfo.InvariantCulture));
        }
    }

    /// <summary>The last milestone (25/50/75) announced for this achievement, or -1 if never looked at.</summary>
    public int HunterProgStep(uint appid, string api, int set = -2)
    {
        string k = appid + "|" + api + "|";
        lock (_gate)
        {
            var old = HunterProgSeen.FirstOrDefault(x => x.StartsWith(k, StringComparison.Ordinal));
            int cur = old != null && int.TryParse(old.Substring(k.Length), out var n) ? n : -1;
            if (set > -2) { if (old != null) HunterProgSeen.Remove(old); HunterProgSeen.Add(k + set); while (HunterProgSeen.Count > 600) HunterProgSeen.RemoveAt(0); }
            return cur;
        }
    }

    /// <summary>0.12 Hunter, thread-safe: how many missable achievements of this game we already warned about.
    /// If <paramref name="total"/> is more, remembers the new number and returns true (= warn now).</summary>
    public bool MissWarnDue(uint appid, int total)
    {
        string k = appid + ":";
        lock (_gate)
        {
            int seen = 0;
            var old = HunterMissSeen.FirstOrDefault(x => x.StartsWith(k, StringComparison.Ordinal));
            if (old != null) int.TryParse(old.Substring(k.Length), out seen);
            if (total <= seen) return false;
            HunterMissSeen.RemoveAll(x => x.StartsWith(k, StringComparison.Ordinal));
            HunterMissSeen.Add(k + total);
            while (HunterMissSeen.Count > 400) HunterMissSeen.RemoveAt(0);
            return true;
        }
    }

    /// <summary>Thread-safe: records a game .exe as optimized. Returns true if it was newly added.</summary>
    public bool AddOptimizedGame(string exe)
    {
        if (string.IsNullOrEmpty(exe)) return false;
        lock (_gate)
        {
            foreach (var s in OptimizedGames)
                if (string.Equals(s, exe, StringComparison.OrdinalIgnoreCase)) return false;
            OptimizedGames.Add(exe);
            return true;
        }
    }

    /// <summary>Thread-safe: records a game folder as scanned. Returns true if it was newly added.</summary>
    public bool AddScannedDir(string dir)
    {
        if (string.IsNullOrEmpty(dir)) return false;
        lock (_gate)
        {
            foreach (var s in ScannedDirs)
                if (string.Equals(s, dir, StringComparison.OrdinalIgnoreCase)) return false;
            ScannedDirs.Add(dir);
            return true;
        }
    }

    /// <summary>Thread-safe (0.10.0): remember a game whose fullscreen fix was undone. Returns true if newly added.</summary>
    public bool AddKeepFso(string exe)
    {
        if (string.IsNullOrEmpty(exe)) return false;
        lock (_gate)
        {
            foreach (var s in KeepFsoGames)
                if (string.Equals(s, exe, StringComparison.OrdinalIgnoreCase)) return false;
            KeepFsoGames.Add(exe);
            OptimizedGames.RemoveAll(s => string.Equals(s, exe, StringComparison.OrdinalIgnoreCase));
            return true;
        }
    }

    /// <summary>Thread-safe (0.10.0): must Fanfara leave this game's fullscreen setting alone?</summary>
    public bool IsKeepFso(string exe)
    {
        if (string.IsNullOrEmpty(exe)) return false;
        lock (_gate)
        {
            foreach (var s in KeepFsoGames)
                if (string.Equals(s, exe, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }
    }

    /// <summary>Thread-safe: how many games have been prepared for the overlay (fullscreen fix).</summary>
    public int OptimizedCount() { lock (_gate) return OptimizedGames.Count; }

    /// <summary>Thread-safe: has this game folder already been scanned?</summary>
    public bool IsScanned(string dir)
    {
        lock (_gate)
        {
            foreach (var s in ScannedDirs)
                if (string.Equals(s, dir, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }
    }

    /// <summary>Thread-safe: snapshots the optimized-game list and clears both game-fix lists
    /// (used when the overlay fix is turned off, so the caller can undo each exe). Returns the snapshot.</summary>
    public List<string> ClearGameFixes()
    {
        lock (_gate)
        {
            var snapshot = new List<string>(OptimizedGames);
            OptimizedGames.Clear();
            ScannedDirs.Clear();
            return snapshot;
        }
    }

    /// <summary>Supported interface languages.</summary>
    public static readonly string[] Languages = { "it", "en", "fr", "de", "es" };

    /// <summary>The two-letter code of the current Windows UI language (e.g. "it", "de").</summary>
    public static string OsLang =>
        System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;

    /// <summary>
    /// Resolve an effective language from a preference ("auto" or a code) and the OS language.
    /// Mirrors resolveLang() in web/i18n.js so C# and the web layer always agree.
    /// </summary>
    public static string ResolveLang(string? pref, string? os)
    {
        if (!string.IsNullOrEmpty(pref) && pref != "auto" && Array.IndexOf(Languages, pref) >= 0)
            return pref!;
        os = (os ?? "").Trim().ToLowerInvariant();
        if (os.Length > 2) os = os.Substring(0, 2);
        return Array.IndexOf(Languages, os) >= 0 ? os : "en";
    }

    /// <summary>The language actually in effect right now (preference resolved against the OS).</summary>
    public string EffectiveLanguage => ResolveLang(Language, OsLang);

    /// <summary>The SteamID64 to sync for: the manual override if set, else the signed-in Steam user. 0 if unknown.</summary>
    public ulong ResolvedSteamId()
    {
        if (!string.IsNullOrWhiteSpace(SteamIdOverride)
            && ulong.TryParse(SteamIdOverride.Trim(), out var o) && o > 0) return o;
        return SteamId.Current() ?? 0UL;
    }

    private static string Path_ =>
        System.IO.Path.Combine(AppContext.BaseDirectory, "config.json");

    /// <summary>The notification styles that exist (same keys as FAN_STYLES in web\styles.js).</summary>
    public static readonly HashSet<string> Styles = new()
    {
        "fantasy", "on", "pu", "mo", "nu", "ca", "co", "ne", "tt", "pg", "ob",
        "araldica", "trionfo", "germoglio", "drago", "generazioni", "consoleblu", "consoleverde", "upgrade", "scrigno", "alchimia"
    };

    public static Config Load()
    {
        try
        {
            if (File.Exists(Path_))
            {
                var cfg = JsonSerializer.Deserialize<Config>(File.ReadAllText(Path_)) ?? new Config();
                // Migrate old configs that still carry the pre-deploy placeholder URL.
                if (string.IsNullOrWhiteSpace(cfg.SyncProxyUrl) || cfg.SyncProxyUrl.Contains("REPLACE-ME"))
                    cfg.SyncProxyUrl = DefaultProxyUrl;
                // 0.9.0: the styles inspired by real games (and the very old ones) were removed → Fantasy
                if (!Styles.Contains(cfg.Style ?? "")) cfg.Style = "fantasy";
                cfg.RecentStyles = (cfg.RecentStyles ?? new()).Where(Styles.Contains).Distinct().ToList();
                // 0.9.0: dark/light → the Classico themes
                cfg.Theme = CleanTheme(cfg.Theme) ?? "fanfara";
                cfg.ThemeFx = CleanThemeFx(cfg.ThemeFx);
                cfg.TextSize = CleanTextSize(cfg.TextSize);
                cfg.NotifSize = CleanNotifSize(cfg.NotifSize);
                cfg.SuperStyle = CleanSuperStyle(cfg.SuperStyle);
                return cfg;
            }
        }
        catch { /* fall back to defaults */ }
        return new Config();
    }

    private static readonly object _fileLock = new();

    public void Save()
    {
        try
        {
            // Serialize under _gate so the game-fix lists can't be mutated mid-enumeration by a
            // background thread, then write the file under a separate lock. Two locks avoid holding
            // _gate during slow disk I/O (which would block the background scan unnecessarily).
            string json;
            lock (_gate)
            {
                json = JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true });
            }
            lock (_fileLock)
            {
                File.WriteAllText(Path_, json);
            }
        }
        catch { /* ignore */ }
        try { Saved?.Invoke(); } catch { }
    }

    /// <summary>0.9.0: raised after every save, so the account backup can send the changed settings.</summary>
    public static event Action? Saved;
}
