using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Fanfara;

/// <summary>
/// 0.11 «Hunter» — the panel over the game (global shortcut, default Ctrl+F1).
/// A borderless, see-through, always-on-top window on one side of the game's screen (or on the other screen),
/// showing web/hunter.html?panel=1 for the game that is running. It is a separate window: nothing is injected
/// into the game. The same shortcut, Esc or ✕ close it and give the focus back to the game.
/// </summary>
public class HunterPanel : Window
{
    private readonly Config _config;
    private readonly AchievementStore _store;
    private readonly GamesStore _games;
    private readonly WebView2 _web = new();
    private bool _ready, _starting;
    private string _url = "";
    private IntPtr _prevFg;
    /// <summary>Fanfara's window should open Hunter on this page (game / achievement): «Scrivi in Fanfara».</summary>
    public event Action<string>? OpenInApp;

    public HunterPanel(Config config, AchievementStore store, GamesStore games)
    {
        _config = config; _store = store; _games = games;
        Title = "Fanfara Hunter";
        WindowStyle = WindowStyle.None;
        // NOT a WPF «transparent» window: in those the page can't be clicked or typed into. The see-through effect is
        // Windows' own (the whole window a bit transparent, see ApplyAlpha), which keeps mouse and keyboard working.
        AllowsTransparency = false;
        Background = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(12, 14, 22));
        ResizeMode = ResizeMode.NoResize;
        ShowInTaskbar = false;
        Topmost = true;
        WindowStartupLocation = WindowStartupLocation.Manual;
        Left = -10000; Top = -10000; Width = 480; Height = 800;
        _web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(12, 14, 22);
        Content = _web;
        Deactivated += (_, _) => { /* stays open: the player may click the game and come back */ };
        Closing += (s, e) => { e.Cancel = true; HidePanel(false); };   // never really closed: reopening is instant
    }

    public bool IsOpen => IsVisible && Left > -5000;

    // ---------------- open / close ----------------
    /// <param name="test">«Prova il pannello» from the settings: opens also without a game.</param>
    public async void Toggle(bool test = false)
    {
        if (IsOpen) { HidePanel(true); return; }
        if (!test && SteamWatcher.ReadRunningAppId() == 0) return;   // the shortcut works only while a Steam game is running
        _prevFg = GetForegroundWindow();
        var where = _config.HunterWhere ?? "over";
        var screens = System.Windows.Forms.Screen.AllScreens;
        var gameScreen = _prevFg != IntPtr.Zero ? System.Windows.Forms.Screen.FromHandle(_prevFg) : System.Windows.Forms.Screen.PrimaryScreen!;
        // A game in true exclusive fullscreen hides every window over it: use the other screen, or Fanfara's window.
        bool exclusive = SHQueryUserNotificationState(out var st) == 0 && st == 3;
        if (where == "over" && exclusive) where = screens.Length > 1 ? "second" : "app";
        if (where == "app") { OpenInApp?.Invoke(PageFor(SteamWatcher.ReadRunningAppId(), "")); return; }
        var target = gameScreen;
        if (where == "second") target = screens.FirstOrDefault(s => s.DeviceName != gameScreen.DeviceName) ?? gameScreen;
        bool wide = where == "second" && target.DeviceName != gameScreen.DeviceName;   // a whole screen for us: a bigger panel

        if (!IsVisible) Show();
        Place(target, wide);
        ApplyAlpha();
        TakeFocus();   // right away, while the shortcut still gives us the right to: the game lets go of mouse and keyboard
        if (!_ready && !_starting) await StartAsync();
        else if (_ready && Url() != _url) { _ready = false; _url = Url(); try { _web.CoreWebView2.Navigate(_url); } catch { } }   // theme, language or text size changed meanwhile
        else Push();
        TakeFocus();
        try { _web.Focus(); } catch { }
    }

    /// <summary>Bring the panel to the front for real (a game in front usually keeps the focus otherwise).</summary>
    private void TakeFocus()
    {
        try
        {
            var me = new WindowInteropHelper(this).Handle;
            var fg = GetForegroundWindow();
            if (me == IntPtr.Zero || fg == me) return;
            uint fgThread = GetWindowThreadProcessId(fg, out _), myThread = GetCurrentThreadId();
            bool attached = fgThread != myThread && AttachThreadInput(myThread, fgThread, true);
            keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero);   // a tap of Alt: Windows then lets us come to the front
            SetForegroundWindow(me);
            BringWindowToTop(me);
            if (attached) AttachThreadInput(myThread, fgThread, false);
            Activate();
        }
        catch { }
    }

    private void HidePanel(bool giveBackFocus)
    {
        try { RunJs("window.fanfaraPanelHide && window.fanfaraPanelHide()"); } catch { }
        Left = -10000; Top = -10000;   // kept alive off screen: reopening is instant and keeps the page where it was
        Hide();
        if (giveBackFocus && _prevFg != IntPtr.Zero) { try { SetForegroundWindow(_prevFg); } catch { } }
    }

    /// <summary>On the right side of the screen, full height; wider on a screen of its own.</summary>
    private void Place(System.Windows.Forms.Screen s, bool wide)
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        var r = s.WorkingArea;   // 0.11.1: never under the taskbar (with a windowed game it covered the bottom of the panel)
        double scale = MonitorScale(s);   // the scaling of THAT screen (Windows › Schermo › Scala)
        int w = (int)Math.Round(Math.Min(wide ? 760 : 500, r.Width / scale * (wide ? 0.6 : 0.42)) * scale);
        int x = r.Right - w, y = r.Top, h = r.Height;
        if (hwnd == IntPtr.Zero) return;
        // 1) move it onto that screen (WPF takes the screen's scaling), 2) tell WPF the size in its own units,
        // so the page is laid out exactly as wide as the window (it was wider, and cut on the right), 3) once more after WPF settled
        SetWindowPos(hwnd, HWND_TOPMOST, x, y, w, h, SWP_SHOWWINDOW);
        Width = w / scale; Height = h / scale; Left = x / scale; Top = y / scale;
        Dispatcher.BeginInvoke(new Action(() =>
        {
            Width = w / scale; Height = h / scale;
            SetWindowPos(hwnd, HWND_TOPMOST, x, y, w, h, SWP_SHOWWINDOW);
        }), System.Windows.Threading.DispatcherPriority.Background);
    }

    private static double MonitorScale(System.Windows.Forms.Screen s)
    {
        try
        {
            var hMon = MonitorFromPoint(new POINT { X = s.Bounds.Left + s.Bounds.Width / 2, Y = s.Bounds.Top + s.Bounds.Height / 2 }, 2);
            if (GetDpiForMonitor(hMon, 0, out uint dx, out _) == 0 && dx > 0) return dx / 96.0;
        }
        catch { }
        return 1;
    }

    // ---------------- the page ----------------
    private async System.Threading.Tasks.Task StartAsync()
    {
        _starting = true;
        try
        {
            var opts = new CoreWebView2EnvironmentOptions { AdditionalBrowserArguments = "--autoplay-policy=no-user-gesture-required" };
            var env = await CoreWebView2Environment.CreateAsync(null, null, opts);
            await _web.EnsureCoreWebView2Async(env);
            WebLock.Apply(_web);
            _web.CoreWebView2.WebMessageReceived += OnMessage;
            _web.CoreWebView2.NewWindowRequested += (s, e) => Hunter.OnNewWindow(e);   // 0.12: Google's search chips → the browser
            _web.CoreWebView2.NavigationCompleted += (_, _) => { _ready = true; Push(); };
            _url = Url();
            _web.CoreWebView2.Navigate(_url);
        }
        catch { }
        _starting = false;
    }

    private string Url()
    {
        var html = new Uri(Path.Combine(AppContext.BaseDirectory, "web", "hunter.html")).AbsoluteUri;
        return html + "?panel=1&noshell=1&theme=" + _config.Theme + "&fx=low&lang=" + _config.EffectiveLanguage
            + "&fs=" + Config.CleanTextSize(_config.TextSize).ToString(System.Globalization.CultureInfo.InvariantCulture);
    }

    public static string PageFor(uint appid, string api) =>
        appid == 0 ? "hunter.html" : "hunter.html?g=" + appid + (string.IsNullOrEmpty(api) ? "" : "&a=" + Uri.EscapeDataString(api));

    private void Push()
    {
        if (!_ready) return;
        RunJs($"window.fanfaraPanelCfg && window.fanfaraPanelCfg({JsonSerializer.Serialize(new { opacity = 0, key = _config.HunterKey ?? "" })})");
        RunJs($"window.fanfaraInit && window.fanfaraInit({DataJson()})");
        var acc = Account.Current?.StateJson() ?? "{\"signedIn\":false}";
        RunJs($"window.fanfaraAccount && window.fanfaraAccount({acc})");
        RunJs($"window.fanfaraHunterNow && window.fanfaraHunterNow({SteamWatcher.ReadRunningAppId()})");
        RunJs("window.fanfaraPanelShow && window.fanfaraPanelShow()");
    }

    private string DataJson()
    {
        var items = _store.All().Select(r => new { name = r.Name, game = r.Game, desc = r.Desc, p = r.Percent, unlock = r.Unlock, api = r.Api, appid = r.Appid, icon = r.Icon });
        var games = _games.All().Select(g => new { appid = g.Appid, u = g.Unlocked, t = g.Total, n = g.Name, h = g.Playtime });
        return JsonSerializer.Serialize(new { theme = _config.Theme, lang = _config.EffectiveLanguage, items, games });
    }

    private void RunJs(string js) { try { if (_ready) _web.CoreWebView2.ExecuteScriptAsync(js); } catch { } }
    /// <summary>0.13: a manual counter changed from the shortcut: the panel asks for the new numbers.</summary>
    public void Refresh() => RunJs("window.fanfaraProgressAsk && window.fanfaraProgressAsk()");

    private class Msg
    {
        public string? action { get; set; }
        public string? method { get; set; }
        public string? path { get; set; }
        public JsonElement? body { get; set; }
        public string? rid { get; set; }
        public uint? appid { get; set; }
        public string? api { get; set; }
        public string? url { get; set; }
        public bool? on { get; set; }
        public double? mv { get; set; }
        public double? mt { get; set; }
    }

    private async void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        Msg? m;
        try { m = JsonSerializer.Deserialize<Msg>(args.TryGetWebMessageAsString()); } catch { return; }
        if (m?.action == null) return;
        switch (m.action)
        {
            case "social":
                if (m.path == null) return;
                var a0 = Account.Current;
                var res = a0 == null ? "{\"ok\":false,\"error\":\"auth\"}"
                    : await a0.CallAsync(m.method == "POST" ? "POST" : "GET", m.path, m.body is JsonElement bj ? bj.GetRawText() : null);
                RunJs($"window.fanfaraSocial && window.fanfaraSocial({JsonSerializer.Serialize(m.rid ?? "")}, {res})");
                break;
            case "missing":
                if (m.appid is uint ap && ap != 0)
                    RunJs($"window.fanfaraMissing && window.fanfaraMissing({await Hunter.MissingJsonAsync(_config, ap)})");
                break;
            case "progress":
            case "hunter-pin":
            case "hunter-bell":   // 0.13: counters, pinned achievements, progress bells
            case "hunter-man":
                if (m.appid is uint pa && pa != 0)
                {
                    if (m.action == "hunter-man" && m.api != null) _config.HunterManualSet(pa, m.api, m.mv ?? 0, m.mt ?? 0);
                    if (m.action == "hunter-pin" && m.api != null && !_config.HunterPin(pa, m.api, m.on == true)) RunJs("window.fanfaraPinFull && window.fanfaraPinFull(true)");
                    if (m.action == "hunter-bell" && m.api != null) _config.HunterBell(pa, m.api, m.on == true);
                    if (m.action != "progress") _config.Save();
                    RunJs($"window.fanfaraProgress && window.fanfaraProgress({StatsProgress.Json(_config, pa)})");
                }
                break;
            case "hunter-now":
                RunJs($"window.fanfaraHunterNow && window.fanfaraHunterNow({SteamWatcher.ReadRunningAppId()})");
                break;
            case "open-source":   // 0.12: a source of an AI answer, in the browser
                Hunter.OpenSource(m.url);
                break;
            case "hunter-close":
                HidePanel(true);
                break;
            case "hunter-open":   // «Scrivi in Fanfara»: Fanfara's window opens on that achievement
                HidePanel(false);
                OpenInApp?.Invoke(PageFor(m.appid ?? 0, m.api ?? ""));
                break;
        }
    }

    // ---------------- Win32 ----------------
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] private static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("kernel32.dll")] private static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool attach);
    [StructLayout(LayoutKind.Sequential)] private struct POINT { public int X; public int Y; }
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
    [DllImport("shcore.dll")] private static extern int GetDpiForMonitor(IntPtr hMon, int type, out uint dpiX, out uint dpiY);
    [DllImport("shell32.dll")] private static extern int SHQueryUserNotificationState(out int state);
    [DllImport("user32.dll", SetLastError = true)] private static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
    private static readonly IntPtr HWND_TOPMOST = new(-1);
    private const uint SWP_SHOWWINDOW = 0x0040;

    // dark title bar is not needed (no title bar); keep it off the Alt+Tab list
    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        try
        {
            var h = new WindowInteropHelper(this).Handle;
            long ex = GetWindowLongPtr(h, -20).ToInt64();
            SetWindowLongPtr(h, -20, new IntPtr(ex | 0x80));   // WS_EX_TOOLWINDOW
        }
        catch { }
        ApplyAlpha();
    }

    /// <summary>«Trasparenza» (0–60 %): the whole window, by Windows (layered window with one alpha value).</summary>
    public void ApplyAlpha()
    {
        try
        {
            var h = new WindowInteropHelper(this).Handle;
            if (h == IntPtr.Zero) return;
            int op = Math.Max(0, Math.Min(60, _config.HunterOpacity));
            long ex = GetWindowLongPtr(h, -20).ToInt64();
            if (op == 0) { if ((ex & 0x80000) != 0) SetWindowLongPtr(h, -20, new IntPtr(ex & ~0x80000L)); return; }
            if ((ex & 0x80000) == 0) SetWindowLongPtr(h, -20, new IntPtr(ex | 0x80000));   // WS_EX_LAYERED
            SetLayeredWindowAttributes(h, 0, (byte)Math.Round(255 * (100 - op) / 100.0), 0x2);   // LWA_ALPHA
        }
        catch { }
    }
    [DllImport("user32.dll")] private static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] private static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] private static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll")] private static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
}
