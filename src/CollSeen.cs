using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace Fanfara;

/// <summary>
/// 0.9.1: which cards the Collection's pack has already shown, kept by the app in %AppData%\Fanfara\coll-seen.json.
/// Before, only the page remembered it (browser storage), and on some PCs that memory was lost when Fanfara
/// closed: the same cards came back in a pack every time the app was opened.
/// </summary>
public static class CollSeen
{
    public class State
    {
        public long seen { get; set; }
        public Dictionary<string, long> keys { get; set; } = new();
    }

    private static readonly object Gate = new();
    private static string PathFile => System.IO.Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Fanfara", "coll-seen.json");

    /// <summary>The saved state, or null when there is none yet (the page then decides as before).</summary>
    public static State? Load()
    {
        lock (Gate)
        {
            try { return File.Exists(PathFile) ? JsonSerializer.Deserialize<State>(File.ReadAllText(PathFile)) : null; }
            catch { return null; }
        }
    }

    /// <summary>Merges what the page sends with what is saved (never goes back) and writes it.</summary>
    public static void Save(JsonElement body)
    {
        lock (Gate)
        {
            try
            {
                var cur = Load() ?? new State();
                if (body.TryGetProperty("seen", out var s) && s.TryGetInt64(out var sv) && sv > cur.seen) cur.seen = sv;
                if (body.TryGetProperty("keys", out var k) && k.ValueKind == JsonValueKind.Object)
                    foreach (var p in k.EnumerateObject())
                        if (p.Name.Length <= 300 && p.Value.TryGetInt64(out var t)) cur.keys[p.Name] = Math.Max(t, cur.keys.TryGetValue(p.Name, out var o) ? o : 0);
                long old = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 60L * 86400;
                cur.keys = cur.keys.Where(x => x.Value >= old).OrderByDescending(x => x.Value).Take(6000).ToDictionary(x => x.Key, x => x.Value);
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(PathFile)!);
                var tmp = PathFile + ".tmp";
                File.WriteAllText(tmp, JsonSerializer.Serialize(cur));
                File.Move(tmp, PathFile, true);
            }
            catch { }
        }
    }
}
