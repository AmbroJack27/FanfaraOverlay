using System;
using System.Runtime.InteropServices;
using Windows.Data.Xml.Dom;
using Windows.UI.Notifications;

namespace Fanfara;

/// <summary>
/// 0.10.1: a real Windows notification (it stays in the notification centre) for a new version of Fanfara,
/// with «Aggiorna ora» / «Più tardi». It needs the AppUserModelID that the installer puts on the Start menu
/// shortcut (Fanfara.iss); without it (e.g. dotnet run) Show() returns false and the app uses the old balloon.
/// </summary>
internal static class WinToast
{
    public const string Aumid = "AmbroJack27.Fanfara";

    [DllImport("shell32.dll", SetLastError = true)]
    private static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string appID);

    /// <summary>Call once at start-up, before showing any notification.</summary>
    public static void Init()
    {
        try { SetCurrentProcessExplicitAppUserModelID(Aumid); } catch { }
    }

    // keep the shown notification alive, so its Activated event still fires while Fanfara runs
    private static ToastNotification? _last;

    private static string Esc(string s) => System.Security.SecurityElement.Escape(s) ?? "";

    /// <param name="onClick">called on the UI thread's behalf by the caller (it gets "update" or "open").</param>
    public static bool ShowUpdate(string title, string body, string now, string later, Action<string> onClick)
    {
        try
        {
            string xml =
                "<toast launch=\"open\">" +
                "<visual><binding template=\"ToastGeneric\">" +
                $"<text>{Esc(title)}</text><text>{Esc(body)}</text>" +
                "</binding></visual>" +
                "<actions>" +
                $"<action content=\"{Esc(now)}\" arguments=\"update\" activationType=\"foreground\"/>" +
                $"<action content=\"{Esc(later)}\" arguments=\"later\" activationType=\"foreground\"/>" +
                "</actions></toast>";
            var doc = new XmlDocument();
            doc.LoadXml(xml);
            var t = new ToastNotification(doc) { Tag = "update", Group = "fanfara" };
            t.Activated += (_, e) =>
            {
                string a = (e as ToastActivatedEventArgs)?.Arguments ?? "open";
                if (a != "later") onClick(a);
            };
            var notifier = ToastNotificationManager.CreateToastNotifier(Aumid);
            if (notifier.Setting != NotificationSetting.Enabled) return false;   // turned off in Windows: use the balloon
            notifier.Show(t);
            _last = t;
            return true;
        }
        catch { return false; }   // no shortcut with our AppUserModelID (dev build) or an old Windows
    }
}
