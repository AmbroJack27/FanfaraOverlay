using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Fanfara;

/// <summary>One unlocked achievement, as shown in the History and Collection windows.</summary>
public class AchievementRecord
{
    public uint Appid { get; set; }
    public string Game { get; set; } = "";
    public string Api { get; set; } = "";     // Steam's internal achievement id (dedupe key with Appid)
    public string Name { get; set; } = "";
    public string Desc { get; set; } = "";
    public long Unlock { get; set; }           // unix seconds; 0 if unknown
    public double? Percent { get; set; }       // global unlock % (rarity); null if unknown
    public string Icon { get; set; } = "";     // Steam's unlocked-achievement icon URL; "" if unknown
}

/// <summary>
/// Local, per-user store of unlocked achievements (feeds History + Collection).
/// Lives in %AppData%\Fanfara\history.json and never leaves the PC.
/// Both the live unlock path and the Steam backfill write here; dedupe is by (appid, api).
/// </summary>
public class AchievementStore
{
    private readonly string _path;
    private readonly object _gate = new();
    private readonly Dictionary<string, AchievementRecord> _byKey = new();

    public AchievementStore()
    {
        var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Fanfara");
        try { Directory.CreateDirectory(dir); } catch { }
        _path = Path.Combine(dir, "history.json");
        Load();
    }

    private static string Key(uint appid, string api) => appid + "\u0000" + api;

    // Steam moved achievement icons: newer ones exist ONLY on the new community-assets path, while the
    // old CDN path (steamcdn-a.akamaihd.net/steamcommunity/public/images/apps/...) answers 404 for them.
    // The new path serves old and new icons alike, so every stored icon URL is rewritten to it.
    private static readonly Regex OldIcon = new(@"^https?://[^/]+/steamcommunity/public/images/apps/(\d+)/([^/?#]+)$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    public static string FixIcon(string? url)
    {
        if (string.IsNullOrEmpty(url)) return "";
        var m = OldIcon.Match(url.Trim());
        return m.Success ? $"https://shared.fastly.steamstatic.com/community_assets/images/apps/{m.Groups[1].Value}/{m.Groups[2].Value}" : url;
    }

    private void Load()
    {
        try
        {
            if (!File.Exists(_path)) return;
            var list = JsonSerializer.Deserialize<List<AchievementRecord>>(File.ReadAllText(_path));
            if (list == null) return;
            lock (_gate)
                foreach (var r in list)
                    if (!string.IsNullOrEmpty(r.Api)) { r.Icon = FixIcon(r.Icon); _byKey[Key(r.Appid, r.Api)] = r; }
        }
        catch { /* start empty on any problem */ }
    }

    /// <summary>Add or update a record. Returns true if this unlock is new (first time we record it).</summary>
    public bool Upsert(AchievementRecord r)
    {
        if (r == null || string.IsNullOrEmpty(r.Api)) return false;
        r.Icon = FixIcon(r.Icon);
        lock (_gate)
        {
            var k = Key(r.Appid, r.Api);
            bool isNew = !_byKey.ContainsKey(k);
            if (!isNew)
            {
                var old = _byKey[k];
                // Keep the earliest known unlock time, and don't lose an icon/percent a prior pass had.
                // (0.9.0: really the earliest — Steam's time can be a little LATER than the one written live, and a
                //  time that moves forward made already-opened cards come back in the Collection's pack)
                if (old.Unlock != 0 && (r.Unlock == 0 || old.Unlock < r.Unlock)) r.Unlock = old.Unlock;
                if (string.IsNullOrEmpty(r.Icon) && !string.IsNullOrEmpty(old.Icon)) r.Icon = old.Icon;
                if (r.Percent == null && old.Percent != null) r.Percent = old.Percent;
                if (string.IsNullOrEmpty(r.Game) && !string.IsNullOrEmpty(old.Game)) r.Game = old.Game;
            }
            _byKey[k] = r;
            return isNew;
        }
    }

    /// <summary>All records, most recent unlock first.</summary>
    public List<AchievementRecord> All()
    {
        lock (_gate)
        {
            var l = new List<AchievementRecord>(_byKey.Values);
            l.Sort((a, b) => b.Unlock.CompareTo(a.Unlock));
            return l;
        }
    }

    public int Count { get { lock (_gate) return _byKey.Count; } }

    /// <summary>
    /// 0.6.2: the achievements of a game that Steam no longer shows as unlocked (e.g. reset with a tool) are
    /// removed. <paramref name="stillUnlocked"/> = the ids Steam returned; records unlocked after
    /// <paramref name="keepAfter"/> (unix seconds) are kept, since Steam can be a few minutes behind a live unlock.
    /// Returns how many were removed.
    /// </summary>
    public int RemoveMissing(uint appid, ICollection<string> stillUnlocked, long keepAfter)
    {
        lock (_gate)
        {
            var gone = new List<string>();
            foreach (var kv in _byKey)
            {
                var r = kv.Value;
                if (r.Appid != appid || r.Unlock > keepAfter) continue;
                if (r.Api.StartsWith("live:", StringComparison.Ordinal) || !stillUnlocked.Contains(r.Api)) gone.Add(kv.Key);
            }
            foreach (var k in gone) _byKey.Remove(k);
            return gone.Count;
        }
    }

    /// <summary>
    /// How many achievements of one game Fanfara knows are unlocked. Records saved by a live unlock
    /// without Steam's internal id ("live:…") are left out, since a later sync may store the same
    /// achievement again under its real id.
    /// </summary>
    public int CountFor(uint appid)
    {
        lock (_gate)
        {
            int n = 0;
            foreach (var r in _byKey.Values)
                if (r.Appid == appid && !r.Api.StartsWith("live:", StringComparison.Ordinal)) n++;
            return n;
        }
    }

    public void Save()
    {
        try
        {
            List<AchievementRecord> snapshot;
            lock (_gate) snapshot = new List<AchievementRecord>(_byKey.Values);
            var tmp = _path + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(snapshot));
            // Atomic-ish replace so a crash mid-write can't corrupt the store.
            if (File.Exists(_path)) File.Replace(tmp, _path, null); else File.Move(tmp, _path);
        }
        catch { /* best effort */ }
    }
}
