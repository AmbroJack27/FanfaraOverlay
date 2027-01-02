using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Fanfara;

/// <summary>
/// 0.9.0 — the optional Fanfara account («Accedi con Steam»).
///
/// Sign-in happens on Steam's OWN web page, in the user's browser: Fanfara never sees the password.
///   1. we make a random «state» and open {proxy}/auth/start?state=… in the browser (→ Steam's login page);
///   2. after the login Steam sends the browser back to the proxy, which checks the answer with Steam;
///   3. meanwhile we ask {proxy}/auth/poll?state=… every 2 seconds and receive the session token once.
/// The token is kept in %AppData%\Fanfara\account.dat, encrypted with Windows (DPAPI, current user only).
/// A copy of the public profile (name, #code, avatar…) is kept in account.json for showing it offline.
/// Every request to the proxy that belongs to the user carries «Authorization: Bearer token» (see Apply).
/// </summary>
public sealed class Account
{
    public static Account? Current { get; private set; }

    private readonly Config _config;
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(25) };
    // 0.12: Hunter's game check (AI + Google search on the whole achievement list) can take a minute or more
    private static readonly HttpClient LongHttp = new() { Timeout = TimeSpan.FromSeconds(150) };
    private static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Fanfara");
    private static readonly string TokenPath = Path.Combine(Dir, "account.dat");
    private static readonly string InfoPath = Path.Combine(Dir, "account.json");
    private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("Fanfara.Account.v1");

    private string? _token;
    private CancellationTokenSource? _login;
    private bool _cancelled;

    /// <summary>The last known public profile of the signed-in user (raw JSON object), or null.</summary>
    public string? InfoJson { get; private set; }
    public bool SignedIn => !string.IsNullOrEmpty(_token);
    public bool LoggingIn => _login != null;

    public Account(Config config)
    {
        _config = config;
        Current = this;
        try
        {
            if (File.Exists(TokenPath))
                _token = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(TokenPath), Entropy, DataProtectionScope.CurrentUser));
            if (File.Exists(InfoPath)) InfoJson = File.ReadAllText(InfoPath);
        }
        catch { _token = null; }   // unreadable (another Windows user, corrupted): simply signed out
        if (!SignedIn) InfoJson = null;
    }

    private string Base => (_config.SyncProxyUrl ?? "").TrimEnd('/');

    /// <summary>Adds the session token to a request for the proxy, when signed in.</summary>
    public static void Apply(HttpRequestMessage req)
    {
        var me = Current; var t = me?._token;
        if (me == null || string.IsNullOrEmpty(t)) return;
        // only for the Steam user the account belongs to (a PC shared by several Steam accounts)
        if (me.AccountSteamId != 0 && me.AccountSteamId != me._config.ResolvedSteamId()) return;
        req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", t);
    }

    /// <summary>SteamID of the signed-in account (0 if unknown), to notice a different Steam user on this PC.</summary>
    public ulong AccountSteamId
    {
        get
        {
            try { using var d = JsonDocument.Parse(InfoJson ?? "{}"); return d.RootElement.TryGetProperty("steamid", out var s) && ulong.TryParse(s.GetString(), out var v) ? v : 0; }
            catch { return 0; }
        }
    }

    /// <summary>What the pages need: { signedIn, loggingIn, account, localSteamId }.</summary>
    public string StateJson()
    {
        var acc = SignedIn && !string.IsNullOrEmpty(InfoJson) ? InfoJson : "null";
        return "{\"signedIn\":" + (SignedIn ? "true" : "false") + ",\"loggingIn\":" + (LoggingIn ? "true" : "false")
             + ",\"localSteamId\":\"" + _config.ResolvedSteamId() + "\",\"account\":" + acc + "}";
    }

    /// <summary>
    /// Opens Steam's login page in the browser and waits (max 10 minutes) for the proxy to hand over the token.
    /// Returns { ok, fresh, account } or { ok:false, error } — error: cancelled | expired | network | browser.
    /// </summary>
    /// <summary>0.9.1: raised after a successful sign-in (the app then sends the recent unlocks to the Activity).</summary>
    public static event Action? SignedInNow;
    /// <summary>0.13: the profile settings were saved (e.g. «Mostra a cosa sto giocando» switched on or off).</summary>
    public static event Action? ProfileSaved;

    public async Task<string> LoginAsync()
    {
        _login?.Cancel();
        _cancelled = false;
        var cts = new CancellationTokenSource(TimeSpan.FromMinutes(10));
        _login = cts;
        try
        {
            var state = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
            try { Process.Start(new ProcessStartInfo($"{Base}/auth/start?state={state}") { UseShellExecute = true }); }
            catch { return Err("browser"); }

            int fails = 0;
            while (!cts.IsCancellationRequested)
            {
                await Task.Delay(2000, cts.Token);
                string? raw = null;
                try { raw = await Http.GetStringAsync($"{Base}/auth/poll?state={state}", cts.Token); fails = 0; }
                catch (OperationCanceledException) { throw; }
                catch { if (++fails >= 15) return Err("network"); continue; }

                using var d = JsonDocument.Parse(raw);
                var r = d.RootElement;
                if (r.TryGetProperty("ok", out var ok) && ok.ValueKind == JsonValueKind.True)
                {
                    SaveToken(r.GetProperty("token").GetString() ?? "");
                    SaveInfo(r.GetProperty("account").GetRawText());
                    try { SignedInNow?.Invoke(); } catch { }
                    bool fresh = r.TryGetProperty("fresh", out var f) && f.ValueKind == JsonValueKind.True;
                    return "{\"ok\":true,\"fresh\":" + (fresh ? "true" : "false") + ",\"account\":" + InfoJson + "}";
                }
                if (r.TryGetProperty("error", out var e)) return Err(e.GetString() ?? "expired");
            }
            return Err(_cancelled ? "cancelled" : "expired");
        }
        catch (OperationCanceledException) { return Err(_cancelled ? "cancelled" : "expired"); }
        catch { return Err("network"); }
        finally { if (_login == cts) _login = null; cts.Dispose(); }
    }

    public void CancelLogin() { _cancelled = true; try { _login?.Cancel(); } catch { } }

    /// <summary>Reloads the profile from the proxy. A refused token (401) means it was revoked: sign out locally.</summary>
    public async Task<string> RefreshAsync()
    {
        if (!SignedIn) return StateJson();
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{Base}/me");
            Apply(req);
            using var resp = await Http.SendAsync(req);
            if ((int)resp.StatusCode == 401) { ForgetLocal(); return StateJson(); }
            var raw = await resp.Content.ReadAsStringAsync();
            using var d = JsonDocument.Parse(raw);
            if (d.RootElement.TryGetProperty("account", out var a)) SaveInfo(a.GetRawText());
        }
        catch { /* offline: keep the cached profile */ }
        return StateJson();
    }

    /// <summary>Saves name / avatar / privacy. <paramref name="profileJson"/> is passed through as-is. Returns the proxy's answer.</summary>
    public async Task<string> SaveProfileAsync(string profileJson)
    {
        if (!SignedIn) return Err("auth");
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, $"{Base}/me/profile") { Content = new StringContent(profileJson, Encoding.UTF8, "application/json") };
            Apply(req);
            using var resp = await Http.SendAsync(req);
            if ((int)resp.StatusCode == 401) { ForgetLocal(); return Err("auth"); }
            var raw = await resp.Content.ReadAsStringAsync();
            using var d = JsonDocument.Parse(raw);
            if (d.RootElement.TryGetProperty("account", out var a)) { SaveInfo(a.GetRawText()); try { ProfileSaved?.Invoke(); } catch { } }
            return raw;
        }
        catch { return Err("network"); }
    }

    /// <summary>«Esci da questo PC»: the token is revoked on the proxy (best effort) and deleted here.</summary>
    public async Task LogoutAsync()
    {
        if (SignedIn)
        {
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, $"{Base}/auth/logout");
                Apply(req);
                using var _ = await Http.SendAsync(req);
            }
            catch { }
        }
        ForgetLocal();
    }

    /// <summary>Deletes the account on the proxy, then signs out here. Returns the proxy's answer.</summary>
    public async Task<string> DeleteAsync()
    {
        if (!SignedIn) return Err("auth");
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, $"{Base}/me/delete") { Content = new StringContent("{\"confirm\":\"DELETE\"}", Encoding.UTF8, "application/json") };
            Apply(req);
            using var resp = await Http.SendAsync(req);
            var raw = await resp.Content.ReadAsStringAsync();
            if (resp.IsSuccessStatusCode) ForgetLocal();
            return raw;
        }
        catch { return Err("network"); }
    }

    // ---------------- 0.9.0 social ----------------
    private static readonly System.Text.RegularExpressions.Regex SocialPath =
        new(@"^/s/(h/)?[a-z]{3,10}(\?[A-Za-z0-9_\-=&%.]{0,300})?$", System.Text.RegularExpressions.RegexOptions.Compiled);

    /// <summary>
    /// A social call for the pages (/s/profile, /s/follow, /s/feed…): the page never sees the token, the app adds it.
    /// Only /s/ paths are allowed. Returns the proxy's JSON, or {ok:false,error}.
    /// </summary>
    public async Task<string> CallAsync(string method, string path, string? body)
    {
        if (!SignedIn) return Err("auth");
        if (!SocialPath.IsMatch(path ?? "")) return Err("path");
        if (AccountSteamId != 0 && AccountSteamId != _config.ResolvedSteamId()) return Err("other_steam");
        try
        {
            bool post = method == "POST";
            using var req = new HttpRequestMessage(post ? HttpMethod.Post : HttpMethod.Get, Base + path);
            if (post) req.Content = new StringContent(string.IsNullOrEmpty(body) ? "{}" : body, Encoding.UTF8, "application/json");
            Apply(req);
            bool slow = path!.StartsWith("/s/h/scan", StringComparison.Ordinal) || path.StartsWith("/s/h/miss", StringComparison.Ordinal);
            using var resp = await (slow ? LongHttp : Http).SendAsync(req);
            if ((int)resp.StatusCode == 401) { ForgetLocal(); return Err("auth"); }
            var raw = await resp.Content.ReadAsStringAsync();
            return raw.TrimStart().StartsWith("{") ? raw : Err("server");
        }
        catch { return Err("network"); }
    }

    /// <summary>0.9.0: the account's own calls that are not «social» (backup, export of my data).</summary>
    public async Task<string> MeCallAsync(string method, string path, string? body)
    {
        if (!SignedIn) return Err("auth");
        if (path != "/me/backup" && path != "/me/export") return Err("path");
        try
        {
            bool post = method == "POST";
            using var req = new HttpRequestMessage(post ? HttpMethod.Post : HttpMethod.Get, Base + path);
            if (post) req.Content = new StringContent(body ?? "{}", Encoding.UTF8, "application/json");
            Apply(req);
            using var resp = await Http.SendAsync(req);
            if ((int)resp.StatusCode == 401) { ForgetLocal(); return Err("auth"); }
            var raw = await resp.Content.ReadAsStringAsync();
            return raw.TrimStart().StartsWith("{") ? raw : Err("server");
        }
        catch { return Err("network"); }
    }

    private static readonly string SentPath = Path.Combine(Dir, "social-sent.json");
    private HashSet<string>? _sent;
    private int _pushing;
    /// <summary>
    /// Sends my unlocks of the last 14 days to the profile («Attività»), once each — again only when the real
    /// icon or game name arrives later. Quietly does nothing without an account.
    /// </summary>
    public async Task PushRecentAsync(AchievementStore? store, GamesStore? games)
    {
        if (!SignedIn || store == null) return;
        if (AccountSteamId != 0 && AccountSteamId != _config.ResolvedSteamId()) return;
        if (Interlocked.Exchange(ref _pushing, 1) == 1) return;
        try
        {
            if (_sent == null)
            {
                _sent = new HashSet<string>();
                try { if (File.Exists(SentPath)) foreach (var k in JsonSerializer.Deserialize<List<string>>(File.ReadAllText(SentPath)) ?? new()) _sent.Add(k); } catch { }
            }
            long from = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 14 * 86400;
            var names = new Dictionary<uint, string>();
            try { foreach (var g in games?.All() ?? new()) if (!string.IsNullOrEmpty(g.Name)) names[g.Appid] = g.Name; } catch { }
            var list = new List<object>(); var keys = new List<string>();
            foreach (var r in store.All().Where(r => r.Unlock >= from && !string.IsNullOrEmpty(r.Api) && !r.Api.StartsWith("live:")).OrderByDescending(r => r.Unlock).Take(60))
            {
                var icon = IconFile(r.Icon);
                var game = !string.IsNullOrEmpty(r.Game) ? r.Game : names.TryGetValue(r.Appid, out var n) ? n : "";
                var key = r.Appid + "|" + r.Api + "|" + (icon.Length > 0 ? "i" : "") + (game.Length > 0 ? "g" : "");
                if (_sent.Contains(key)) continue;
                list.Add(new { appid = r.Appid, api = r.Api, name = r.Name, game, desc = r.Desc, pct = r.Percent, icon, ts = r.Unlock });
                keys.Add(key);
            }
            if (list.Count == 0) return;
            var res = await CallAsync("POST", "/s/events", JsonSerializer.Serialize(new { list }));
            if (res.Contains("\"ok\":true"))
            {
                foreach (var k in keys) _sent.Add(k);
                var keep = _sent.TakeLast(2000).ToList();
                try { Directory.CreateDirectory(Dir); File.WriteAllText(SentPath, JsonSerializer.Serialize(keep)); } catch { }
            }
        }
        catch { }
        finally { Interlocked.Exchange(ref _pushing, 0); }
    }
    /// <summary>«…/apps/570/abc…def.jpg» → «abc…def.jpg» (the server rebuilds the address).</summary>
    private static string IconFile(string? url)
    {
        var m = System.Text.RegularExpressions.Regex.Match(url ?? "", @"([a-f0-9]{40}\.jpg)$", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return m.Success ? m.Groups[1].Value.ToLowerInvariant() : "";
    }

    private void SaveToken(string token)
    {
        _token = token;
        try { Directory.CreateDirectory(Dir); File.WriteAllBytes(TokenPath, ProtectedData.Protect(Encoding.UTF8.GetBytes(token), Entropy, DataProtectionScope.CurrentUser)); }
        catch { }
    }

    private void SaveInfo(string json)
    {
        InfoJson = json;
        try { Directory.CreateDirectory(Dir); File.WriteAllText(InfoPath, json); } catch { }
    }

    private void ForgetLocal()
    {
        _token = null; InfoJson = null;
        try { File.Delete(TokenPath); } catch { }
        try { File.Delete(InfoPath); } catch { }
    }

    private static string Err(string e) => "{\"ok\":false,\"error\":\"" + e + "\"}";
}
