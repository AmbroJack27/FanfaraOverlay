using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;

namespace Fanfara;

public partial class App : System.Windows.Application
{
    private void TickManual()
    {
        try
        {
            uint appid = SteamWatcher.ReadRunningAppId(); if (appid == 0) return;
            var man = _config.HunterManualGet(appid);
            var api = _config.HunterPinned(appid).FirstOrDefault(a => man.ContainsKey(a)); if (api == null) return;
            var vt = man[api]; double v = Math.Min(vt[1], vt[0] + 1);
            _config.HunterManualSet(appid, api, v, vt[1]); _config.Save();
            var (name, _) = AchNames.Get(_config, appid, api, 300);
            _overlay?.ShowTick(string.IsNullOrEmpty(name) ? api : name, v, vt[1], _config);
            _hunter?.Refresh();
            System.Threading.Tasks.Task.Run(ProgressTick);   // a milestone may have been reached
        }
        catch { }
    }

    // ---- 0.13: progress bells of the pinned achievements ----
    private System.Threading.Timer? _progTimer;
    // 0.13 «In gioco ora»: with «Mostra a cosa sto giocando» on, the running game (number + name) goes to the server every 3 minutes
    private System.Threading.Timer? _liveTimer;
    private uint _liveSent;
    private int _liveBusy;
    private async Task LiveTick()
    {
        if (Interlocked.Exchange(ref _liveBusy, 1) == 1) return;
        try
        {
            var acc = Account.Current;
            if (acc == null || !acc.SignedIn) { SteamWatcher.Log("in gioco ora: nessun account"); return; }
            bool on = LiveOn(acc.InfoJson);
            uint app = on ? SteamWatcher.ReadRunningAppId() : 0;
            if (app == 0 && _liveSent == 0) { SteamWatcher.Log($"in gioco ora: niente da mandare (interruttore {(on ? "acceso" : "spento")}, gioco {SteamWatcher.ReadRunningAppId()})"); return; }
            string game = app == 0 ? "" : (_games?.All().FirstOrDefault(x => x.Appid == app)?.Name ?? "");
            if (app != 0 && string.IsNullOrEmpty(game)) game = _store?.All().FirstOrDefault(x => x.Appid == app && !string.IsNullOrEmpty(x.Game))?.Game ?? "";
            var raw = await acc.CallAsync("POST", "/s/live", JsonSerializer.Serialize(new { appid = app, game }));
            if (raw.Contains("\"ok\":true")) _liveSent = app;
            SteamWatcher.Log($"in gioco ora: mandato {app} «{game}» → {(raw.Length > 160 ? raw[..160] : raw)}");
        }
        catch (Exception ex) { SteamWatcher.Log($"in gioco ora: errore {ex.GetType().Name}: {ex.Message}"); }
        finally { Interlocked.Exchange(ref _liveBusy, 0); }
    }
    private static bool LiveOn(string? info)
    {
        if (string.IsNullOrEmpty(info)) return false;
        try
        {
            using var d = JsonDocument.Parse(info);
            return d.RootElement.TryGetProperty("show", out var sh) && sh.ValueKind == JsonValueKind.Object
                && sh.TryGetProperty("live", out var l) && l.ValueKind == JsonValueKind.True;
        }
        catch { return false; }
    }
    private int _progBusy;
    private void ProgressTick()
    {
        if (System.Threading.Interlocked.Exchange(ref _progBusy, 1) == 1) return;
        try
        {
            uint appid = SteamWatcher.ReadRunningAppId();
            if (appid == 0) return;
            var bells = _config.HunterBelled(appid);
            if (bells.Count == 0) return;
            bool changed = false;
            foreach (var it in StatsProgress.ReadAll(_config, appid).Where(i => bells.Contains(i.Api)))
            {
                double pct = (it.Value - it.Min) / (it.Max - it.Min);
                int step = pct >= .75 ? 75 : pct >= .5 ? 50 : pct >= .25 ? 25 : 0;   // 100 % = the unlock, which has its own fanfare
                int seen = _config.HunterProgStep(appid, it.Api);
                if (seen < 0) { _config.HunterProgStep(appid, it.Api, step); changed = true; continue; }   // first look: remember, don't announce the past
                if (step <= seen) continue;
                _config.HunterProgStep(appid, it.Api, step); changed = true;
                var (name, _) = AchNames.Get(_config, appid, it.Api);
                if (string.IsNullOrEmpty(name)) name = _store?.All().FirstOrDefault(r => r.Appid == appid && r.Api == it.Api)?.Name ?? it.Api;
                string game = _games?.All().FirstOrDefault(x => x.Appid == appid)?.Name ?? "";
                var v = it.Value - it.Min; var max = it.Max - it.Min; int st = step; string nm = name;
                _overlay?.Dispatcher.BeginInvoke(new Action(() => _overlay?.ShowProg(nm, game, v, max, st, _config)));
            }
            if (changed) _config.Save();
        }
        catch { }
        finally { System.Threading.Interlocked.Exchange(ref _progBusy, 0); }
    }

    private OverlayWindow? _overlay;
    private SteamWatcher? _steam;
    private SettingsWindow? _settings;
    // 0.6.0: one-click update, «What's new», friends at 100%
    private Updater.UpdateInfo? _update;
    private bool _installAfterGame;
    private string? _newsJson;
    private System.Windows.Threading.DispatcherTimer? _friendTimer, _updateTimer;
    private System.Windows.Forms.NotifyIcon? _tray;
    private static Mutex? _appMutex;   // lets the installer detect/close a running instance
    private readonly Config _config = Config.Load();

    private AchievementStore? _store;        // local history/collection, shared by live unlocks + backfill
    private GamesStore? _games;              // per-game 100% completion (cards + leaderboard score)
    private int _backfillRunning;            // 0/1 guard so only one sync runs at a time

    public App()
    {
        // Steam worker mode: run the isolated Steam process and exit, never building any UI.
        var cl = Environment.GetCommandLineArgs();
        int i = Array.FindIndex(cl, a => string.Equals(a, "--steam-worker", StringComparison.OrdinalIgnoreCase));
        if (i >= 0 && i + 1 < cl.Length && uint.TryParse(cl[i + 1], out var app))
            Environment.Exit(SteamWorker.Run(app));
    }

    private void OnStartup(object sender, StartupEventArgs e)
    {
        // Single instance: the named mutex is also what the Inno Setup installer watches (AppMutex).
        // If another Fanfara is already running we own nothing new — quit immediately so we never
        // end up with several overlays/Steam workers fighting each other.
        bool createdNew;
        try { _appMutex = new Mutex(true, "FanfaraOverlayAppMutex", out createdNew); }
        catch { createdNew = true; }   // if we can't check, don't block the only instance
        if (!createdNew)
        {
            Shutdown();
            return;
        }
        WinToast.Init();   // 0.10.1: our AppUserModelID, so Windows shows Fanfara's notifications (and keeps them)

        // Did Windows launch us automatically at boot? (see StartupManager)
        bool autoStarted = Array.Exists(e.Args, a =>
            string.Equals(a, "--autostart", StringComparison.OrdinalIgnoreCase));

        // Keep the "run at startup" registry entry in sync with the saved preference
        // (also refreshes the stored path if the app was moved or reinstalled).
        StartupManager.Apply(_config.StartWithWindows);

        // Pre-prepare installed Steam games so notifications show over them from the first
        // launch (disable fullscreen optimizations). Runs in the background, once per game.
        if (_config.GameOverlayFix)
            Task.Run(() => { try { SteamLibrary.PreoptimizeAll(_config); } catch { } });

        // Local store of unlocked achievements (feeds the History + Collection windows).
        _ = new Account(_config);   // 0.9.0: the optional Fanfara account (reads the saved token, if any)
        // 0.9.1: the recent unlocks reach the Activity also a minute after start and right after signing in
        // (before, only after a live unlock, a game closing or a full sync — so a fresh profile looked empty)
        Account.SignedInNow += () => _ = PushSocialAfter(TimeSpan.FromSeconds(5));
        Account.ProfileSaved += () => _liveTimer?.Change(TimeSpan.FromSeconds(1), TimeSpan.FromMinutes(3));   // 0.13: switch on = in «In gioco ora» right away
        _ = PushSocialAfter(TimeSpan.FromSeconds(60));
        // 0.9.0: settings saved with the account; what another PC changed arrives here (and the pages follow)
        Backup.Init(_config);
        Backup.Changed += () => Dispatcher.BeginInvoke(new Action(() => _settings?.PushBackup()));
        Backup.Applied += keys => Dispatcher.BeginInvoke(new Action(() =>
        {
            if (keys.Contains("Language")) { try { _overlay?.ApplyLanguage(); } catch { } }
            if (keys.Contains("Theme") || keys.Contains("ThemeFx") || keys.Contains("Language")) _settings?.ReloadCurrent();
            else RefreshData();
        }));
        _store = new AchievementStore();
        // Per-game 100% completion (feeds the Classifica "100% games" cards and the leaderboard score).
        _games = new GamesStore();

        // Transparent, click-through, always-on-top overlay that renders the notifications.
        _overlay = new OverlayWindow(_config);
        _overlay.Show();

        // 0.11 «Hunter»: the global shortcut (default Ctrl+F1) opens the panel over the game
        Hunter.Pressed += () => Dispatcher.BeginInvoke(new Action(ToggleHunter));
        // 0.13: «+1» on the first pinned manual counter of the running game (default Ctrl+F2)
        Hunter.TickPressed += () => Dispatcher.BeginInvoke(new Action(TickManual));
        Hunter.Apply(_config.HunterKey);
        Hunter.ApplyTick(_config.HunterTickKey);

        // Watch Steam for the running game and freshly unlocked achievements.
        _steam = new SteamWatcher(_config);
        // 0.7.0: as soon as a game starts, fetch its achievement names in Fanfara's language
        _steam.GameStarted += appid =>
        {
            _ = AchNames.EnsureAsync(_config, appid);
            // 0.12 Hunter: «this game has achievements you can miss» (once per game)
            _ = Hunter.MissCheckAsync(_config, appid, SteamWatcher.ReadRunningAppId, n => _overlay?.Dispatcher.BeginInvoke(new Action(() =>
            {
                string game = _games?.All().FirstOrDefault(x => x.Appid == appid)?.Name ?? "";
                if (string.IsNullOrEmpty(game)) game = _store?.All().FirstOrDefault(r => r.Appid == appid && !string.IsNullOrEmpty(r.Game))?.Game ?? "";
                _overlay?.ShowMiss(game, appid, n, _config.HunterKey ?? "", _config);
            })));
        };
        // 0.13 Hunter: pinned achievements with the bell on announce 25 / 50 / 75 % (Steam's counters, read on this PC)
        _progTimer = new System.Threading.Timer(_ => ProgressTick(), null, TimeSpan.FromSeconds(20), TimeSpan.FromSeconds(8));
        _liveTimer = new System.Threading.Timer(s => { _ = LiveTick(); }, null, TimeSpan.FromSeconds(30), TimeSpan.FromMinutes(3));
        _steam.GameStarted += _ => _liveTimer?.Change(TimeSpan.FromSeconds(5), TimeSpan.FromMinutes(3));
        _steam.AchievementUnlocked += (name, percent, desc, appid, api) =>
        {
            if (!string.IsNullOrEmpty(api) && _config.HunterPinned(appid).Contains(api)) { _config.HunterPin(appid, api, false); _config.Save(); }   // 0.13: an unlocked achievement leaves the pinned box
            // Steam gives the names in the GAME's language: use Fanfara's language when we know it (0.7.0)
            var (ln, ld) = AchNames.Get(_config, appid, api);
            if (ln.Length > 0) name = ln;
            if (ld.Length > 0) desc = ld;
            _overlay?.Dispatcher.Invoke(() => _overlay.ShowAchievement(name, percent, desc, _config));
            // A game in true exclusive fullscreen hides every overlay: remember it and explain when the game closes.
            if (ExclusiveFullscreenNow()) _exclusiveMissed.AddOrUpdate(appid, 1, (_, n) => n + 1);
            // Record the live unlock so it appears in History/Collection even without a full sync.
            try
            {
                _store?.Upsert(new AchievementRecord
                {
                    Appid = appid,
                    Api = string.IsNullOrEmpty(api) ? "live:" + name : api,
                    Name = name,
                    Desc = desc,
                    Unlock = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                    Percent = percent
                });
                _store?.Save();
                // Nudge the per-game count too (total stays from the last sync, which flips 100% on).
                _games?.BumpUnlocked(appid, "", DateTimeOffset.UtcNow.ToUnixTimeSeconds());
                _games?.Save();
                RefreshData();
                _ = PushSocialSoon();   // 0.9.0: the unlock appears in the Activity of the people who follow me
            }
            catch { }
        };
        // The last achievement of a game: mark it 100% right away and play the Super Fanfara.
        _steam.GameCompleted += (appid, total) =>
        {
            try
            {
                var g = _games?.All().FirstOrDefault(x => x.Appid == appid);
                string name = g?.Name ?? "";
                if (string.IsNullOrEmpty(name)) name = _store?.All().FirstOrDefault(r => r.Appid == appid && !string.IsNullOrEmpty(r.Game))?.Game ?? "";
                _games?.Set(appid, name, total, total, DateTimeOffset.UtcNow.ToUnixTimeSeconds());
                _games?.Save();
                int nth = _games?.PerfectCount ?? 0;
                if (_config.SuperFanfara)
                    _overlay?.Dispatcher.Invoke(() => _overlay.ShowSuper(appid, name, total, g?.Playtime ?? 0, nth, _config));
                Notifications.Add("mine100", game: name, appid: appid, n: nth);
                var lb = new Leaderboard(_config);
                if (lb.Ready && _games != null) _ = lb.SubmitAsync(_games.PerfectCount, _games.TotalUnlocked, _games.PerfectGames());
                RefreshData();
            }
            catch { }
        };
        _steam.GameOptimized += () => Dispatcher.Invoke(ShowRestartGameTip);
        // When a game closes, refresh just that game (real icons, rarity, 100% status) — a few calls.
        _steam.GameClosed += appid =>
        {
            _liveTimer?.Change(TimeSpan.FromSeconds(3), TimeSpan.FromMinutes(3));   // 0.13: gone from «In gioco ora» right away
            if (_installAfterGame) { _installAfterGame = false; _ = InstallUpdateAsync(); }
            if (_exclusiveMissed.TryRemove(appid, out var missed) && missed > 0)
            {
                // 0.10.0: if Fanfara itself had turned off this game's «fullscreen optimizations», that is what pushed it
                // into true exclusive fullscreen: give it back the Windows default (Windows then lets the overlay
                // draw on top), never touch it again, and say so. Otherwise explain how to change the game's video options.
                string exe = _steam?.LastGameExe ?? "";
                bool hadFix = false;
                try { hadFix = exe.Length > 0 && !_config.IsKeepFso(exe) && FsOpt.Has(exe); } catch { }
                if (hadFix)
                {
                    FsOpt.Remove(exe);
                    if (_config.AddKeepFso(exe)) _config.Save();
                    Balloon(Loc.S(_config.EffectiveLanguage, "exclusiveFixed"));
                }
                else Balloon(Loc.S(_config.EffectiveLanguage, "exclusiveTip"));
            }
            _ = SyncClosedGameAsync(appid);
        };
        _steam.Start();

        SetupTray();

        // When launched by Windows at boot, stay quietly in the tray.
        // When launched by the user, open settings so they can see/change things.
        if (!autoStarted)
            ShowSettings();

        // Quiet check for a newer version on GitHub (if enabled) — at startup, every hour while Fanfara
        // stays open (0.6.2; it was every 12 hours) and whenever the window is opened again.
        if (_config.CheckUpdates && DateTime.UtcNow - _lastUpdateCheck > TimeSpan.FromMinutes(1))   // the window may have just checked
            _ = CheckForUpdatesAsync(silent: true);
        _updateTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMinutes(20) };   // 0.9.0: every 20 minutes (was every hour)
        _updateTimer.Tick += (_, _) => { if (_config.CheckUpdates) _ = CheckForUpdatesAsync(silent: true); };
        _updateTimer.Start();

        // 0.6.0: the bell refreshes the Home; a new version shows «What's new»; friends at 100% are checked every 5 minutes.
        Notifications.Changed += RefreshData;
        Notifications.DropInstalledUpdates(Updater.CurrentVersion);   // 0.9.0: no «update» offer for the version already installed
        _ = Task.Run(Updater.CleanOldInstallers);                      // 0.9.0: the downloaded installer doesn't stay in %TEMP%
        AfterUpdateNews();
        _friendTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(90) };
        _friendTimer.Tick += async (_, _) =>
        {
            _friendTimer!.Interval = TimeSpan.FromMinutes(5);
            try
            {
                var news = await FriendWatch.CheckAsync(_config);
                int shown = 0;
                foreach (var f in news)
                {
                    Notifications.Add("friend100", who: f.Who, avatar: f.Avatar, game: f.Game, appid: f.Appid, n: f.Theirs);
                    if (_config.FriendAlerts && shown++ < 3)
                        _overlay?.ShowFriend(f.Who, f.Avatar, f.Game, f.Appid, f.Theirs, _games?.PerfectCount ?? 0, _config);
                }
            }
            catch { }
        };
        _friendTimer.Start();

        // First launch imports everything (with a welcome); afterwards a quiet background refresh at
        // startup (when it's been a while) keeps History/Collection current — new unlocks, achievements
        // earned while Fanfara was closed or on another PC, and real icons for live-captured unlocks.
        if (_config.SyncHistory)
        {
            bool firstRun = !_config.HistoryImported || (_store?.Count ?? 0) == 0;
            if (firstRun || SyncIsStale())
                _ = RunBackfillAsync(manual: false, firstRun: firstRun);
            else if (_store != null && _games != null)
                _ = new CollectionShare(_config, _store, _games).UploadAsync();   // e.g. first start after updating: friends can see it right away
        }

        // 0.6.1: find where Steam keeps the pictures of newer games (a few seconds after start, quietly)
        _ = Task.Run(async () => { await Task.Delay(8000); await RefreshArtAsync(); });

        // Fanfara often stays open for days: re-check periodically and run the full sync again once
        // it's been 12 hours (not only at startup). Skipped while a game is running.
        StartSyncTimer();
    }

    private System.Windows.Threading.DispatcherTimer? _syncTimer;

    // --- exclusive fullscreen detection (Windows tells us when a Direct3D app owns the whole screen) ---
    private readonly System.Collections.Concurrent.ConcurrentDictionary<uint, int> _exclusiveMissed = new();
    [System.Runtime.InteropServices.DllImport("shell32.dll")]
    private static extern int SHQueryUserNotificationState(out int state);
    private const int QUNS_RUNNING_D3D_FULL_SCREEN = 3;
    private static bool ExclusiveFullscreenNow()
    {
        try { return SHQueryUserNotificationState(out var st) == 0 && st == QUNS_RUNNING_D3D_FULL_SCREEN; }
        catch { return false; }
    }

    private void StartSyncTimer()
    {
        _syncTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMinutes(30) };
        _syncTimer.Tick += (_, _) =>
        {
            if (!_config.SyncHistory) return;
            if (_steam?.GameRunning == true) return;          // don't do a big sync mid-game
            // The first import hasn't succeeded yet (Steam not ready, profile private, network...):
            // keep trying every 30 minutes, without waiting for the user to restart Fanfara.
            if (!_config.HistoryImported) { _ = RunBackfillAsync(manual: false, retry: true); return; }
            if (SyncIsStale()) _ = RunBackfillAsync(manual: false);
        };
        _syncTimer.Start();
    }

    /// <summary>
    /// Right after a game closes: refresh only that game through the proxy (about 3 Steam calls).
    /// Quiet — the unlocks were already announced live; this brings real icons, rarity and the
    /// up-to-date total, so a game finished 100% shows up in Classifica straight away.
    /// </summary>
    /// <summary>0.9.0: a few seconds after a live unlock (more may follow), send it to the profile's Activity.</summary>
    private async Task PushSocialAfter(TimeSpan wait)
    {
        try { await Task.Delay(wait); await (Account.Current?.PushRecentAsync(_store, _games) ?? Task.CompletedTask); } catch { }
    }

    private async Task PushSocialSoon()
    {
        try { await Task.Delay(TimeSpan.FromSeconds(8)); await (Account.Current?.PushRecentAsync(_store, _games) ?? Task.CompletedTask); } catch { }
    }

    private async Task SyncClosedGameAsync(uint appid, bool again = false)
    {
        if (_store == null || _games == null || appid == 0) return;
        if (!_config.SyncHistory || !_config.HistoryImported) return;
        // let Steam settle after the game exits (a second pass waits longer: Steam was behind)
        try { await Task.Delay(again ? TimeSpan.FromMinutes(5) : TimeSpan.FromSeconds(15)); } catch { }
        if (Interlocked.Exchange(ref _backfillRunning, 1) == 1) return;  // a full sync is running: it covers this game
        SetSyncUi(true);
        try
        {
            var hist = new SteamHistory(_config, _store, _games);
            var res = await hist.SyncGameAsync(appid);
            if (res == SteamHistory.Result.ProfilePrivate && _config.SyncState != "private") { _config.SyncState = "private"; _config.Save(); }
            if (res == SteamHistory.Result.Ok)
            {
                RefreshData();
                // Always refresh the score after playing: a game finished live (already 100% here before
                // this sync) must reach the leaderboard too, not only when the count changes now.
                var lb = new Leaderboard(_config);
                if (lb.Ready) _ = lb.SubmitAsync(_games.PerfectCount, _games.TotalUnlocked, _games.PerfectGames());
                // Steam was still behind the live unlocks: the counts are kept, but ask once more in a
                // few minutes to get the real icons and rarity of the newest cards.
                if (hist.SteamBehind && !again) _ = SyncClosedGameAsync(appid, again: true);
                if (hist.LastAdded > 0) Balloon(string.Format(Loc.S(_config.EffectiveLanguage, "syncNew"), hist.LastAdded));
                if (hist.LastAdded > 0) _ = new CollectionShare(_config, _store, _games).UploadAsync();   // friends see the new cards
                _ = Account.Current?.PushRecentAsync(_store, _games);   // 0.9.0: real icons for the Activity
            }
        }
        catch { }
        finally { Interlocked.Exchange(ref _backfillRunning, 0); SetSyncUi(false); }
    }

    private DateTime _lastUpdateCheck = DateTime.MinValue;
    private async Task CheckForUpdatesAsync(bool silent)
    {
        _lastUpdateCheck = DateTime.UtcNow;
        var lang = _config.EffectiveLanguage;
        var info = await Updater.CheckAsync();
        if (info == null)
        {
            if (!silent)
                System.Windows.MessageBox.Show(Loc.S(lang, "noUpdateBody"),
                    "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        // 0.6.0: the offer lives in the Home (toast + bell) and installs with one click.
        bool isNew = _update == null || _update.Version != info.Version;
        _update = info;
        AppNews.PendingUpdate = info.Version;
        AppNews.PendingNotes = Updater.Section(info.Body, lang);
        Notifications.DropUpdatesExcept(info.Version);
        Notifications.Add("update", ver: info.Version);
        RefreshData();
        if (silent)
        {
            // 0.10.1: also remind once a day while the new version is still waiting to be installed
            if (isNew || DateTime.UtcNow - _lastUpdateToast > TimeSpan.FromHours(24)) UpdateToast(info.Version);
            return;
        }
        var r = System.Windows.MessageBox.Show(
            string.Format(Loc.S(lang, "updateAvailBody"), info.Version),
            Loc.S(lang, "updateAvailTitle"), MessageBoxButton.YesNo, MessageBoxImage.Question);
        if (r == MessageBoxResult.Yes) await InstallUpdateAsync();
    }

    /// <summary>
    /// One-click update (0.6.0): download, check it's genuine (SHA-256), then close Fanfara and let the
    /// installer run silently; it starts Fanfara again, which shows «What's new». Never during a game.
    /// </summary>
    private async Task InstallUpdateAsync(bool force = false)
    {
        if (_update == null) { await CheckForUpdatesAsync(silent: true); if (_update == null) return; }
        if (!force && _steam?.GameRunning == true) { _installAfterGame = true; Dispatcher.Invoke(() => _settings?.PushUpdate("wait")); return; }
        Dispatcher.Invoke(() => _settings?.PushUpdate("download", 0));
        var path = await Updater.DownloadAsync(_update, new Progress<int>(p => Dispatcher.BeginInvoke(new Action(() => _settings?.PushUpdate("download", p)))));
        if (path == null)
        {
            Dispatcher.Invoke(() => _settings?.PushUpdate("fail"));
            Balloon(Loc.S(_config.EffectiveLanguage, "downloadFailBody"));
            return;
        }
        Dispatcher.Invoke(() => _settings?.PushUpdate("install", 100));
        await Task.Delay(900);
        if (Updater.RunSilentAfterExit(path)) Shutdown();   // free the files so the installer can replace them
        else Dispatcher.Invoke(() => _settings?.PushUpdate("fail"));
    }

    /// <summary>0.6.1: ask where the pictures of newer games are; if something changed, the pages are refreshed.</summary>
    private async Task RefreshArtAsync()
    {
        try
        {
            if (_games == null) return;
            var ids = _games.All().Select(g => g.Appid).ToList();
            if (await GameArt.EnsureAsync(_config, ids))
                await Dispatcher.InvokeAsync(async () => { if (_settings != null) await _settings.ApplyArtAsync(); });
        }
        catch { }
    }

    /// <summary>First start of a new version: a bell entry, and «What's new» from the release notes.</summary>
    private void AfterUpdateNews()
    {
        string cur = Updater.CurrentVersion.ToString(3);
        if (_config.LastVersion == cur) return;
        // 0.5.x had no LastVersion: an existing user (guided setup done) is updating, a new one is not.
        bool updated = _config.LastVersion.Length > 0 || _config.OnboardingDone;
        _config.LastVersion = cur;
        _config.Save();
        if (!updated) return;
        Notifications.Add("updated", ver: cur);
        if (cur.StartsWith("0.6.")) Notifications.Add("styles");
        _ = Task.Run(async () =>
        {
            var md = Updater.Section(await Updater.NotesAsync(cur), _config.EffectiveLanguage);
            if (string.IsNullOrWhiteSpace(md)) return;
            var json = JsonSerializer.Serialize(new { ver = cur, md });
            Dispatcher.Invoke(() => { _newsJson = json; _settings?.ShowNews(json); });
        });
    }

    private void SetupTray()
    {
        // Load our multi-size icon crisply. Prefer the packaged resource at 32x32;
        // fall back to the exe's own icon, then to a system default.
        System.Drawing.Icon icon = System.Drawing.SystemIcons.Application;
        try
        {
            var res = System.Windows.Application.GetResourceStream(new Uri("icon.ico", UriKind.Relative));
            if (res != null)
                icon = new System.Drawing.Icon(res.Stream, new System.Drawing.Size(32, 32));
            else
            {
                var exe = System.Diagnostics.Process.GetCurrentProcess().MainModule?.FileName;
                if (exe != null) icon = System.Drawing.Icon.ExtractAssociatedIcon(exe)!;
            }
        }
        catch
        {
            try
            {
                var exe = System.Diagnostics.Process.GetCurrentProcess().MainModule?.FileName;
                if (exe != null) icon = System.Drawing.Icon.ExtractAssociatedIcon(exe)!;
            }
            catch { /* keep system default */ }
        }

        _tray = new System.Windows.Forms.NotifyIcon
        {
            Text = "Fanfara",
            Visible = true,
            Icon = icon
        };
        var lang = _config.EffectiveLanguage;
        var menu = new System.Windows.Forms.ContextMenuStrip();
        menu.Items.Add(Loc.S(lang, "openApp"), null, (_, _) => ShowSettings());
        menu.Items.Add(Loc.S(lang, "history"), null, (_, _) => ShowSettings("history.html"));
        menu.Items.Add(Loc.S(lang, "collection"), null, (_, _) => ShowSettings("collection.html"));
        menu.Items.Add(Loc.S(lang, "leaderboard"), null, (_, _) => ShowSettings("classifica.html"));
        menu.Items.Add(Loc.S(lang, "syncNow"), null, (_, _) => _ = RunBackfillAsync(manual: true));
        menu.Items.Add(Loc.S(lang, "feedback"), null, (_, _) => ShowSettings("feedback.html"));
        menu.Items.Add(Loc.S(lang, "setup"), null, (_, _) => ShowSettings("welcome.html"));
        menu.Items.Add("Discord", null, (_, _) => OpenDiscord());
        menu.Items.Add(new System.Windows.Forms.ToolStripSeparator());
        menu.Items.Add(Loc.S(lang, "testNotif"), null, (_, _) =>
            _overlay?.ShowPreview(_config.Style, _config.Sound, _config.Position, 0.6,
                Loc.S(_config.EffectiveLanguage, "preview"), _config.Volume, Loc.S(_config.EffectiveLanguage, "previewDesc")));
        menu.Items.Add(Loc.S(lang, "checkUpdates"), null, (_, _) => _ = CheckForUpdatesAsync(silent: false));
        menu.Items.Add(Loc.S(lang, "quit"), null, (_, _) => QuitApp());
        _tray.ContextMenuStrip = menu;
        _tray.DoubleClick += (_, _) => ShowSettings();
        _tray.BalloonTipClicked += (_, _) => { if (_balloonIsUpdate) ShowSettings("home.html"); };
    }

    private void ShowRestartGameTip()
    {
        try
        {
            _balloonIsUpdate = false;
            _tray?.ShowBalloonTip(9000, "Fanfara",
                Loc.S(_config.EffectiveLanguage, "restartGame"),
                System.Windows.Forms.ToolTipIcon.Info);
        }
        catch { /* notifications disabled — ignore */ }
    }

    /// <summary>Show the single app window, optionally jumping straight to a screen (history/collection).</summary>
    // 0.11: the Hunter panel, created the first time the shortcut is pressed and then kept (hidden) for instant reopening
    private HunterPanel? _hunter;
    private void ToggleHunter() => ToggleHunter(false);
    private void ToggleHunter(bool test)
    {
        try
        {
            if (_hunter == null)
            {
                _hunter = new HunterPanel(_config, _store!, _games!);
                _hunter.OpenInApp += page => ShowSettings(page);
            }
            _hunter.Toggle(test);
        }
        catch { }
    }

    private void ShowSettings(string? page = null)
    {
        // 0.6.2: opening the window also looks for a new version (at most every 10 minutes)
        if (_config.CheckUpdates && DateTime.UtcNow - _lastUpdateCheck > TimeSpan.FromMinutes(10))
            _ = CheckForUpdatesAsync(silent: true);
        // Until the guided setup has been completed (or skipped), opening Fanfara opens it — also for
        // people who already used an older version, so everyone sees it once.
        if (page == null && !_config.OnboardingDone) page = "welcome.html";
        if (_settings == null)
        {
            // First creation of the app window — the logo intro plays here, once.
            _settings = new SettingsWindow(_config, _overlay!, _store!, _games!, page);
            // The Home's "Sincronizzato" chip can start a sync; it runs quietly (no message boxes).
            _settings.SyncRequested += () => _ = RunBackfillAsync(manual: false);
            _settings.HunterTestRequested += () => ToggleHunter(true);   // 0.11: «Prova il pannello»
            _settings.UpdateRequested += () => _ = InstallUpdateAsync();
            _settings.UpdateForceRequested += () => { _installAfterGame = false; _ = InstallUpdateAsync(force: true); };
            _settings.UpdateCheckRequested += async () =>
            {
                await CheckForUpdatesAsync(silent: true);
                string state = _update != null ? "found" : Updater.LastCheckFailed ? "fail" : "none";
                _settings?.PushUpdateCheck(state, _update?.Version ?? "", Updater.CurrentVersion.ToString(3));
            };
            if (_newsJson != null) _settings.ShowNews(_newsJson);
            _settings.SetSyncState(Volatile.Read(ref _backfillRunning) == 1);
            _settings.Show();
        }
        else
        {
            // Window already exists (just hidden to tray): show it again without reloading,
            // so the intro does not replay. Jump to a screen only if one was requested.
            if (page != null) _settings.NavigateTo(page);
            if (!_settings.IsVisible) _settings.Show();
        }
        if (_settings.WindowState == System.Windows.WindowState.Minimized)
            _settings.WindowState = System.Windows.WindowState.Normal;
        _settings.Activate();
    }

    /// <summary>Re-send data to the window if it is currently showing the History/Collection screen.</summary>
    private void RefreshData()
    {
        try { Dispatcher.Invoke(() => _settings?.RefreshData()); }
        catch { }
    }

    /// <summary>True if it's been long enough since the last successful sync to refresh again.</summary>
    private bool SyncIsStale()
    {
        if (string.IsNullOrEmpty(_config.LastSyncUtc)) return true;
        if (DateTime.TryParse(_config.LastSyncUtc, null, System.Globalization.DateTimeStyles.RoundtripKind, out var last))
            return (DateTime.UtcNow - last) > TimeSpan.FromHours(12);
        return true;
    }

    /// <summary>
    /// Imports/refreshes the achievement history from Steam through the proxy.
    /// Three modes: manual (tray button → message box), firstRun (welcome + result balloon),
    /// periodic (silent; only announces newly found achievements).
    /// </summary>
    private bool _privateWarned;   // the "make your Steam profile public" tip is shown once per session (it retries quietly)

    private async Task RunBackfillAsync(bool manual, bool firstRun = false, bool retry = false)
    {
        if (_store == null) return;
        if (Interlocked.Exchange(ref _backfillRunning, 1) == 1)
        {
            if (manual) Balloon(Loc.S(_config.EffectiveLanguage, "syncBusy"));
            return;
        }
        var lang = _config.EffectiveLanguage;
        SetSyncUi(true);

        // Start feedback: a note for a manual sync, a welcome on the first import, nothing for a quiet refresh.
        if (manual) Balloon(Loc.S(lang, "syncStart"));
        else if (firstRun) Balloon(Loc.S(lang, "syncWelcome"));

        try
        {
            var hist = new SteamHistory(_config, _store, _games!);
            // Progress goes to the guided setup's import step (if it's on screen).
            var progress = new Progress<SteamHistory.Progress>(p =>
            {
                try { Dispatcher.BeginInvoke(new Action(() => _settings?.PushSyncProgress(p.DoneGames, p.TotalGames, p.NewAchievements))); } catch { }
            });
            var res = await hist.BackfillAsync(progress);
            _config.SyncState = res switch
            {
                SteamHistory.Result.Ok => "ok",
                SteamHistory.Result.ProfilePrivate => "private",
                SteamHistory.Result.NoSteamId => "nosteam",
                SteamHistory.Result.NoProxy => "noproxy",
                _ => "error"
            };
            _config.Save();
            switch (res)
            {
                case SteamHistory.Result.Ok:
                    RefreshData();
                    // Register the refreshed 100% score so friends (and, if opted in, the world board) see it.
                    if (_games != null) { var lb = new Leaderboard(_config); if (lb.Ready) _ = lb.SubmitAsync(_games.PerfectCount, _games.TotalUnlocked, _games.PerfectGames()); }
                    // Share the (changed) collection with Steam friends who use Fanfara, if the player allows it.
                    if (_games != null) _ = new CollectionShare(_config, _store, _games).UploadAsync();
                    _ = RefreshArtAsync();   // pictures of games new to the collection
                    _ = Account.Current?.PushRecentAsync(_store, _games);   // 0.9.0: recent unlocks → Activity
                    if (manual) System.Windows.MessageBox.Show(string.Format(Loc.S(lang, "syncDone"), _store.Count), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
                    else if (firstRun || retry) Balloon(string.Format(Loc.S(lang, "syncDone"), _store.Count));
                    else if (hist.LastAdded > 0) Balloon(string.Format(Loc.S(lang, "syncNew"), hist.LastAdded));   // quiet refresh: only if there's something new
                    break;
                case SteamHistory.Result.ProfilePrivate:
                    // Not imported until Steam shows the achievements: the 30-minute timer keeps retrying.
                    _config.HistoryImported = false; _config.Save();
                    if (manual) System.Windows.MessageBox.Show(Loc.S(lang, "syncPrivate"), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
                    else if (!_privateWarned) Balloon(Loc.S(lang, "syncPrivate"));
                    _privateWarned = true;
                    break;
                case SteamHistory.Result.NoSteamId:
                    if (manual) System.Windows.MessageBox.Show(Loc.S(lang, "syncNoId"), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
                    break;
                case SteamHistory.Result.NoProxy:
                    if (manual) System.Windows.MessageBox.Show(Loc.S(lang, "syncNoProxy"), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
                    break;
                default:
                    if (manual) System.Windows.MessageBox.Show(Loc.S(lang, "syncError"), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
                    break;
            }
        }
        catch
        {
            _config.SyncState = "error"; _config.Save();
            if (manual) System.Windows.MessageBox.Show(Loc.S(lang, "syncError"), "Fanfara", MessageBoxButton.OK, MessageBoxImage.Information);
        }
        finally { Interlocked.Exchange(ref _backfillRunning, 0); SetSyncUi(false); }
    }

    /// <summary>Tell the app window a sync started/ended (the Home shows it on its sync chip).</summary>
    private void SetSyncUi(bool running)
    {
        try { Dispatcher.Invoke(() => _settings?.SetSyncState(running)); }
        catch { }
    }

    // 0.8.1: the Windows notification for a new version; clicking it opens the Home, where the big banner is
    private bool _balloonIsUpdate;
    private DateTime _lastUpdateToast = DateTime.MinValue;
    private void UpdateToast(string version)
    {
        var lang = _config.EffectiveLanguage;
        _lastUpdateToast = DateTime.UtcNow;
        // 0.10.1: a real Windows notification first (stays in the notification centre, with «Aggiorna ora»)
        bool shown = WinToast.ShowUpdate(string.Format(Loc.S(lang, "updateToastTitle"), version), Loc.S(lang, "updateToastBody2"),
            Loc.S(lang, "updateNow"), Loc.S(lang, "updateLater"),
            a => Dispatcher.BeginInvoke(new Action(() =>
            {
                ShowSettings("home.html");
                if (a == "update") _ = InstallUpdateAsync();
            })));
        if (shown) return;
        try
        {
            Dispatcher.Invoke(() =>
            {
                if (_tray == null) return;
                _balloonIsUpdate = true;
                _tray.ShowBalloonTip(10000, string.Format(Loc.S(lang, "updateToastTitle"), version),
                    Loc.S(lang, "updateToastBody"), System.Windows.Forms.ToolTipIcon.Info);
            });
        }
        catch { }
    }

    private void Balloon(string text)
    {
        _balloonIsUpdate = false;
        try { Dispatcher.Invoke(() => _tray?.ShowBalloonTip(8000, "Fanfara", text, System.Windows.Forms.ToolTipIcon.Info)); }
        catch { }
    }

    /// <summary>Opens Fanfara's Discord server in the browser (or in the Discord app if installed).</summary>
    public const string DiscordUrl = "https://discord.gg/UmdBjkkBAM";
    public static void OpenDiscord()
    {
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo { FileName = DiscordUrl, UseShellExecute = true }); }
        catch { }
    }

    /// <summary>Really quit (from the tray "Quit"): allow the window to close, then shut down.</summary>
    private void QuitApp()
    {
        if (_settings != null) _settings.AllowRealClose = true;
        Shutdown();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _syncTimer?.Stop();
        _steam?.Stop();
        if (_tray != null) { _tray.Visible = false; _tray.Dispose(); }
        base.OnExit(e);
    }
}
