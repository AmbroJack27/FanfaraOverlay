using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Input;
using System.Windows.Interop;

namespace Fanfara;

/// <summary>
/// 0.11 «Hunter»: what the Hunter page needs from the app, shared by Fanfara's window and the panel over the game,
/// plus the global shortcut (default Ctrl+F1) that opens the panel.
/// </summary>
public static class Hunter
{
    /// <summary>0.12: a page asked for a new window (Google's search chips under an AI answer open with target=_blank).
    /// Never a WebView popup: Google search links go to the browser, everything else is simply blocked.</summary>
    public static void OnNewWindow(Microsoft.Web.WebView2.Core.CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) || u.Scheme != Uri.UriSchemeHttps) return;
        var h = u.Host.ToLowerInvariant();
        bool google = (h == "www.google.com" || h == "google.com" || System.Text.RegularExpressions.Regex.IsMatch(h, @"^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$"))
                      && u.AbsolutePath.StartsWith("/search", StringComparison.OrdinalIgnoreCase);
        if (!google && h != "vertexaisearch.cloud.google.com") return;
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo { FileName = u.AbsoluteUri, UseShellExecute = true }); }
        catch { }
    }

    /// <summary>0.12 «Chiedi all'IA»: opens a source of an AI answer in the browser. Only Google's grounding links
    /// (https://vertexaisearch.cloud.google.com/…), which the server already filters: a page can't open anything else.</summary>
    public static void OpenSource(string? url)
    {
        if (string.IsNullOrEmpty(url) || url.Length > 2000) return;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var u) || u.Scheme != Uri.UriSchemeHttps) return;
        bool google = string.Equals(u.Host, "vertexaisearch.cloud.google.com", StringComparison.OrdinalIgnoreCase);
        // 1/1/2027: a Community game you don't own opens its Steam store page (only /app/<number>/)
        bool store = string.Equals(u.Host, "store.steampowered.com", StringComparison.OrdinalIgnoreCase)
            && System.Text.RegularExpressions.Regex.IsMatch(u.AbsolutePath, @"^/app/\d{1,9}/?$");
        if (!google && !store) return;
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo { FileName = u.AbsoluteUri, UseShellExecute = true }); }
        catch { }
    }

    // ---------------- the locked achievements of one game (through the proxy) ----------------
    private static readonly System.Net.Http.HttpClient MissHttp = new() { Timeout = TimeSpan.FromSeconds(20) };
    public static async Task<string> MissingJsonAsync(Config config, uint appid)
    {
        try
        {
            ulong id = config.ResolvedSteamId();
            string b = (config.SyncProxyUrl ?? "").TrimEnd('/');
            if (id == 0 || b.Length == 0) return "{\"ok\":false,\"error\":\"nosteam\",\"appid\":" + appid + "}";
            string url = $"{b}/ach?steamid={id}&appid={appid}&l={SteamHistory.SteamLang(config.EffectiveLanguage)}&all=1";
            string raw = await MissHttp.GetStringAsync(url);
            using (JsonDocument.Parse(raw)) { }   // only valid JSON goes into the page
            return raw;
        }
        catch { return "{\"ok\":false,\"error\":\"network\",\"appid\":" + appid + "}"; }
    }

    // ---------------- 0.12: missable achievements at game start ----------------
    /// <summary>Asks the server which achievements of this game can be missed and are still to do. The first time
    /// someone opens a game the server checks it in the background (AI + Google search): then we ask again a little later.
    /// Calls <paramref name="show"/> with how many are left, once per game (again only when more become known).</summary>
    public static async Task MissCheckAsync(Config config, uint appid, Func<uint> runningApp, Action<int> show)
    {
        try
        {
            if (!config.HunterMissWarn || appid == 0) return;
            for (int attempt = 0; attempt < 4; attempt++)
            {
                await Task.Delay(attempt == 0 ? TimeSpan.FromSeconds(15) : TimeSpan.FromSeconds(40));
                if (runningApp() != appid) return;                       // the game was closed meanwhile
                var acc = Account.Current;
                if (acc == null || !acc.SignedIn) return;                // Hunter needs the Fanfara profile
                var raw = await acc.CallAsync("GET", "/s/h/miss?appid=" + appid, null);
                using var doc = JsonDocument.Parse(raw);
                var r = doc.RootElement;
                if (!r.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True) return;
                string scan = r.TryGetProperty("scan", out var sc) ? sc.GetString() ?? "" : "";
                int total = r.TryGetProperty("total", out var t) && t.TryGetInt32(out var ti) ? ti : 0;
                int left = r.TryGetProperty("left", out var l) && l.ValueKind == JsonValueKind.Array ? l.GetArrayLength() : 0;
                if (total == 0 && (scan == "" || scan == "wip")) continue;  // still being checked: ask again in a moment
                if (!config.MissWarnDue(appid, total)) return;           // already warned about these
                config.Save();
                if (left > 0) show(left);
                return;
            }
        }
        catch { }
    }

    /// <summary>The settings of the panel, for the page («Impostazioni di Hunter»).</summary>
    public static string CfgJson(Config c) => JsonSerializer.Serialize(new
    {
        key = c.HunterKey ?? "",
        where = c.HunterWhere ?? "over",
        opacity = c.HunterOpacity,
        missWarn = c.HunterMissWarn,
        tkey = c.HunterTickKey ?? "",
        taken = HotkeyTaken,
        screens = System.Windows.Forms.Screen.AllScreens.Length
    });

    // ---------------- the global shortcut ----------------
    public static event Action? Pressed;
    /// <summary>0.13: the «+1» shortcut (default Ctrl+F2) for the manual counters.</summary>
    public static event Action? TickPressed;
    private const int HOTKEY_TICK = 0xF1F2;
    public static bool ApplyTick(string? text)
    {
        try
        {
            if (_src == null) Apply(null);   // creates the hidden window (and leaves the panel shortcut as it was: re-applied right after by the app)
            if (_src == null) return false;
            UnregisterHotKey(_src.Handle, HOTKEY_TICK);
            if (string.IsNullOrWhiteSpace(text) || !Parse(text, out var mods, out var vk)) return false;
            return RegisterHotKey(_src.Handle, HOTKEY_TICK, mods | MOD_NOREPEAT, vk);
        }
        catch { return false; }
    }
    public static bool HotkeyTaken { get; private set; }
    private static HwndSource? _src;
    private const int HOTKEY_ID = 0xF1F1, WM_HOTKEY = 0x0312;
    private const uint MOD_ALT = 1, MOD_CONTROL = 2, MOD_SHIFT = 4, MOD_WIN = 8, MOD_NOREPEAT = 0x4000;
    [DllImport("user32.dll", SetLastError = true)] private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint mods, uint vk);
    [DllImport("user32.dll", SetLastError = true)] private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    /// <summary>"Ctrl+Shift+F1" → modifiers + virtual key. A modifier is required (a bare key would steal it from games).</summary>
    public static bool Parse(string? text, out uint mods, out uint vk)
    {
        mods = 0; vk = 0;
        var parts = (text ?? "").Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length < 2) return false;
        foreach (var p0 in parts.Take(parts.Length - 1))
        {
            switch (p0.ToLowerInvariant())
            {
                case "ctrl": case "control": mods |= MOD_CONTROL; break;
                case "alt": mods |= MOD_ALT; break;
                case "shift": mods |= MOD_SHIFT; break;
                case "win": mods |= MOD_WIN; break;
                default: return false;
            }
        }
        string k = parts[^1];
        if (k.Length == 1 && char.IsDigit(k[0])) k = "D" + k;   // "5" → Key.D5
        if (!Enum.TryParse<Key>(k, true, out var key) || key == Key.None) return false;
        vk = (uint)KeyInterop.VirtualKeyFromKey(key);
        return vk != 0 && mods != 0;
    }

    /// <summary>(Re)register the shortcut. Returns false when another program already uses it.</summary>
    public static bool Apply(string? text)
    {
        try
        {
            if (_src == null)
            {
                var prm = new HwndSourceParameters("FanfaraHunterKey") { Width = 0, Height = 0, WindowStyle = 0, ParentWindow = new IntPtr(-3) };   // message-only window
                _src = new HwndSource(prm);
                _src.AddHook((IntPtr h, int msg, IntPtr w, IntPtr l, ref bool handled) =>
                {
                    if (msg == WM_HOTKEY && w.ToInt32() == HOTKEY_ID) { handled = true; try { Pressed?.Invoke(); } catch { } }
                    else if (msg == WM_HOTKEY && w.ToInt32() == HOTKEY_TICK) { handled = true; try { TickPressed?.Invoke(); } catch { } }
                    return IntPtr.Zero;
                });
            }
            UnregisterHotKey(_src.Handle, HOTKEY_ID);
            HotkeyTaken = false;
            if (string.IsNullOrWhiteSpace(text)) return true;          // shortcut turned off
            if (!Parse(text, out var mods, out var vk)) return false;
            bool ok = RegisterHotKey(_src.Handle, HOTKEY_ID, mods | MOD_NOREPEAT, vk);
            HotkeyTaken = !ok;
            return ok;
        }
        catch { HotkeyTaken = true; return false; }
    }
}
