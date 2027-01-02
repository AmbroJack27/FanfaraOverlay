; Inno Setup script for Fanfara — builds FanfaraSetup.exe
; Installs per-user (no administrator rights), creates Start Menu / optional desktop
; shortcuts, an optional "start with Windows" entry, and an uninstaller.

#define MyAppName "Fanfara"
#ifndef MyAppVersion
  #define MyAppVersion "0.13.0"
#endif
#define MyAppPublisher "AmbroJack27"
#define MyAppExeName "Fanfara.exe"

[Setup]
; A fixed AppId keeps upgrades/uninstall consistent across versions.
AppId={{8F3A6B21-4C7D-4E0A-9B55-FA4E1A2C0F01}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=installer_output
OutputBaseFilename=FanfaraSetup
SetupIconFile=src\icon.ico
UninstallDisplayIcon={app}\Fanfara.ico
; 0.12.0: tells Windows to refresh its icon cache at the end of the install, so the new F icon
; replaces the old trophy in the taskbar and Start menu (Windows kept showing the cached one after updating).
ChangesAssociations=yes
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
; Let the installer update Fanfara even while it is running (used by the in-app auto-update).
; 0.9.0: no AppMutex any more — in a silent update it could stop the installer if Fanfara took a few seconds
; to close, leaving the user without Fanfara. [Code] below waits for Fanfara to close instead, and
; CloseApplications closes it if it is still open (in a normal install Windows asks first).
CloseApplications=yes
RestartApplications=yes
; Per-user install → no UAC / admin prompt.
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
; Follow the user's Windows language automatically, with no language-picker dialog.
; Inno matches the system UI language to one of the [Languages] below; if none match,
; it falls back to the first entry (English). The app has its own in-app language selector.
ShowLanguageDialog=no
LanguageDetectionMethod=uilanguage

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "italian"; MessagesFile: "compiler:Languages\Italian.isl"
Name: "french";  MessagesFile: "compiler:Languages\French.isl"
Name: "german";  MessagesFile: "compiler:Languages\German.isl"
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
; Nota: l'avvio automatico con Windows si attiva/disattiva dentro l'app (Impostazioni),
; così c'e un unico punto di controllo e nessun disallineamento.

[Files]
; The self-contained publish folder (Fanfara.exe, web\, steam_api64.dll, ...) — config.json excluded here.
Source: "publish\*"; DestDir: "{app}"; Excludes: "config.json"; Flags: ignoreversion recursesubdirs createallsubdirs
; Install the default settings only on a fresh install, so updates keep the user's choices.
Source: "publish\config.json"; DestDir: "{app}"; Flags: onlyifdoesntexist
; 0.12.0: the icon as its own file, used by the shortcuts (a new file name, so Windows cannot reuse the old cached icon)
Source: "src\icon.ico"; DestDir: "{app}"; DestName: "Fanfara.ico"; Flags: ignoreversion

[Icons]
; 0.10.1: the AppUserModelID lets Windows show Fanfara's own notifications (see src\WinToast.cs) — keep it equal to WinToast.Aumid
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Fanfara.ico"; AppUserModelID: "AmbroJack27.Fanfara"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Fanfara.ico"; Tasks: desktopicon

[Registry]
; Non crea nulla all'installazione; rimuove la voce di avvio automatico
; (creata dall'app, se attivata) quando si disinstalla.
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueName: "Fanfara"; Flags: uninsdeletevalue dontcreatekey

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#MyAppName}}"; Flags: nowait postinstall skipifsilent
; One-click update (0.6.0): the app closes and runs this setup silently, so start Fanfara again at the end.
Filename: "{app}\{#MyAppExeName}"; Flags: nowait; Check: WizardSilent

[InstallDelete]
; 0.9.0: the pages and pictures are replaced as a whole on every update, so files that a new version
; no longer uses (e.g. the old album backgrounds) don't stay behind. User data is in %AppData%\Fanfara.
Type: filesandordirs; Name: "{app}\web"

[UninstallDelete]
; Remove the settings file written next to the exe at runtime, and the WebView2 cache folder.
Type: files; Name: "{app}\config.json"
Type: filesandordirs; Name: "{app}\Fanfara.exe.WebView2"

[Code]
// 0.9.0: in a silent update (started by Fanfara itself) wait up to 30 seconds for Fanfara to finish closing.
function InitializeSetup(): Boolean;
var
  i: Integer;
begin
  Result := True;
  if WizardSilent then
  begin
    i := 0;
    while CheckForMutexes('FanfaraOverlayAppMutex') and (i < 60) do
    begin
      Sleep(500);
      i := i + 1;
    end;
  end;
end;
