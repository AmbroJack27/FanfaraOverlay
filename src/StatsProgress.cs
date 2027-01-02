using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;

namespace Fanfara;

/// <summary>
/// 0.13 «contatori»: how far you are in the achievements that have a counter (e.g. «23 / 100 nemici»), read from
/// Steam's own files on this PC, no internet: appcache\stats\UserGameStatsSchema_&lt;appid&gt;.bin says which statistic
/// feeds each achievement and its target, UserGameStats_&lt;accountid&gt;_&lt;appid&gt;.bin holds the current values
/// (Steam rewrites it while you play). Both are Valve's binary KeyValues.
/// </summary>
public static class StatsProgress
{
    public record Item(string Api, double Value, double Min, double Max);

    private static string? StatsDir()
    {
        try
        {
            using var k = Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam");
            var steam = k?.GetValue("SteamPath") as string;
            if (string.IsNullOrEmpty(steam)) return null;
            var d = Path.Combine(steam.Replace('/', '\\'), "appcache", "stats");
            return Directory.Exists(d) ? d : null;
        }
        catch { return null; }
    }

    /// <summary>The achievements of this game that have a counter, with where you are now.</summary>
    public static List<Item> Read(Config config, uint appid)
    {
        var list = new List<Item>();
        try
        {
            var dir = StatsDir(); if (dir == null) return list;
            uint account = (uint)(config.ResolvedSteamId() & 0xFFFFFFFF);
            var schemaPath = Path.Combine(dir, $"UserGameStatsSchema_{appid}.bin");
            var userPath = Path.Combine(dir, $"UserGameStats_{account}_{appid}.bin");
            if (!File.Exists(schemaPath)) return list;
            var schema = Parse(ReadShared(schemaPath));
            var root = schema.Values.OfType<Dictionary<string, object>>().FirstOrDefault();
            if (root == null || root.GetValueOrDefault("stats") is not Dictionary<string, object> stats) return list;
            // the player's values, by statistic id
            var values = new Dictionary<string, double>();
            if (account != 0 && File.Exists(userPath))
            {
                var user = Parse(ReadShared(userPath));
                if (user.GetValueOrDefault("cache") is Dictionary<string, object> cache)
                    foreach (var (id, o) in cache)
                        if (o is Dictionary<string, object> s && s.TryGetValue("data", out var dv)) values[id] = Num(dv);
            }
            var idByName = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var (id, o) in stats)
                if (o is Dictionary<string, object> s && s.GetValueOrDefault("name") is string n) idByName[n] = id;
            foreach (var o in stats.Values)
            {
                if (o is not Dictionary<string, object> s || s.GetValueOrDefault("bits") is not Dictionary<string, object> bits) continue;
                foreach (var b in bits.Values)
                {
                    if (b is not Dictionary<string, object> bit || bit.GetValueOrDefault("name") is not string api) continue;
                    if (bit.GetValueOrDefault("progress") is not Dictionary<string, object> pr) continue;
                    double min = Num(pr.GetValueOrDefault("min_val")), max = Num(pr.GetValueOrDefault("max_val"));
                    if (max <= min || max - min < 2) continue;   // a 0/1 «counter» says nothing
                    string? statName = (pr.GetValueOrDefault("value") as Dictionary<string, object>)?.GetValueOrDefault("operand1") as string;
                    double v = statName != null && idByName.TryGetValue(statName, out var sid) && values.TryGetValue(sid, out var x) ? x : min;
                    list.Add(new Item(api, Math.Max(min, Math.Min(max, v)), min, max));
                }
            }
        }
        catch { }
        return list;
    }

    /// <summary>Steam's counters + the manual ones (0.13), for the progress bells.</summary>
    public static List<Item> ReadAll(Config config, uint appid)
    {
        var l = Read(config, appid);
        var have = new HashSet<string>(l.Select(i => i.Api));
        foreach (var (api, vt) in config.HunterManualGet(appid)) if (!have.Contains(api) && vt[1] > 0) l.Add(new Item(api, vt[0], 0, vt[1]));
        return l;
    }

    /// <summary>For the Hunter page: counters + the pinned achievements and their bells.</summary>
    public static string Json(Config config, uint appid)
    {
        var items = Read(config, appid);
        return JsonSerializer.Serialize(new
        {
            ok = true, appid,
            items = items.ToDictionary(i => i.Api, i => new { v = i.Value, min = i.Min, max = i.Max }),
            manual = config.HunterManualGet(appid).ToDictionary(kv => kv.Key, kv => new { v = kv.Value[0], max = kv.Value[1] }),
            pins = config.HunterPinned(appid),
            bells = config.HunterBelled(appid)
        });
    }

    private static byte[] ReadShared(string p)
    {
        using var fs = new FileStream(p, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        using var ms = new MemoryStream(); fs.CopyTo(ms); return ms.ToArray();
    }
    private static double Num(object? o) => o switch { int i => i, float f => f, ulong u => u, string s when double.TryParse(s, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var d) => d, _ => 0 };

    // Valve binary KeyValues: type byte, NUL-terminated key, value; 0 = object, 1 = string, 2 = int32, 3 = float32, 7 = uint64; 8 / 11 = end
    private static Dictionary<string, object> Parse(byte[] b) { int i = 0; return Obj(b, ref i); }
    private static Dictionary<string, object> Obj(byte[] b, ref int i)
    {
        var d = new Dictionary<string, object>();
        while (i < b.Length)
        {
            byte t = b[i++];
            if (t == 8 || t == 11) return d;
            string k = Str(b, ref i);
            switch (t)
            {
                case 0: d[k] = Obj(b, ref i); break;
                case 1: d[k] = Str(b, ref i); break;
                case 2: d[k] = BitConverter.ToInt32(b, i); i += 4; break;
                case 3: d[k] = BitConverter.ToSingle(b, i); i += 4; break;
                case 4: case 6: i += 4; break;   // pointer / color: not used here
                case 7: d[k] = BitConverter.ToUInt64(b, i); i += 8; break;
                case 10: d[k] = (ulong)BitConverter.ToInt64(b, i); i += 8; break;
                default: return d;               // unknown type: stop rather than read garbage
            }
        }
        return d;
    }
    private static string Str(byte[] b, ref int i)
    {
        int j = Array.IndexOf(b, (byte)0, i); if (j < 0) j = b.Length;
        var s = Encoding.UTF8.GetString(b, i, j - i); i = j + 1; return s;
    }
}
