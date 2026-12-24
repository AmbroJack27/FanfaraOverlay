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

    /// <summary>The settings of the panel, for the page («Impostazioni di Hunter»).</summary>
    public static string CfgJson(Config c) => JsonSerializer.Serialize(new
    {
        key = c.HunterKey ?? "",
        where = c.HunterWhere ?? "over",
        opacity = c.HunterOpacity,
        taken = HotkeyTaken,
        screens = System.Windows.Forms.Screen.AllScreens.Length
    });

    // ---------------- the global shortcut ----------------
    public static event Action? Pressed;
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
