; Lumen 1.5 — Windows installer (Inno Setup 6)
; Builds a per-user installer: no administrator rights required.

#define AppName "Lumen"
#define AppVersion "1.6.11"
#define AppExe "Lumen.exe"
#define AppId "{{8B6F5E3A-3C7D-4B5A-9F1D-6A2B7C4D8E90}"

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=Lumen
AppCopyright=2026 Lumen
DefaultDirName={autopf}\Lumen
DefaultGroupName=Lumen
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=..\..\dist
OutputBaseFilename=Lumen-{#AppVersion}-Setup
SetupIconFile=..\..\build\pc-native\Lumen.ico
UninstallDisplayIcon={app}\Lumen.ico
UninstallDisplayName={#AppName}
WizardStyle=modern
WizardImageFile=wizard.bmp
WizardSmallImageFile=wizard-small.bmp
WizardImageStretch=yes
Compression=lzma2/max
SolidCompression=yes
LZMAUseSeparateProcess=yes
CloseApplications=yes
CloseApplicationsFilter={#AppExe}
RestartApplications=no
AppMutex=Local\LumenDesktopNative
SetupLogging=yes
VersionInfoVersion=1.6.11.0
VersionInfoCompany=Lumen
VersionInfoDescription=Lumen installer
VersionInfoProductName=Lumen
VersionInfoProductVersion=1.6.11.0
VersionInfoCopyright=2026 Lumen

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[InstallDelete]
Type: filesandordirs; Name: "{app}\www"
Type: files; Name: "{app}\Lumen.ps1"
Type: files; Name: "{app}\LumenWebServer.cs"
Type: files; Name: "{app}\Setup.ps1"
Type: files; Name: "{app}\Setup.vbs"
Type: files; Name: "{app}\Uninstall.ps1"
Type: files; Name: "{app}\Uninstall.vbs"
Type: files; Name: "{app}\Lumen.vbs"
Type: files; Name: "{app}\Lumen.exe"
Type: files; Name: "{app}\Lumen.exe.config"
Type: files; Name: "{app}\Lumen.lnk"
Type: files; Name: "{app}\version.txt"
Type: filesandordirs; Name: "{app}\web"
Type: filesandordirs; Name: "{autoprograms}\Lumen"

[Files]
Source: "..\..\build\pc-native\Lumen.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\LumenAudio.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\Lumen.exe.config"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\Lumen.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\build\pc-native\www\*"; DestDir: "{app}\www"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\build\pc-native\README.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall

[Icons]
Name: "{autoprograms}\Lumen"; Filename: "{app}\Lumen.exe"; IconFilename: "{app}\Lumen.ico"; Comment: "Lumen — музыкальный плеер"
Name: "{autodesktop}\Lumen"; Filename: "{app}\Lumen.exe"; IconFilename: "{app}\Lumen.ico"; Comment: "Lumen — музыкальный плеер"; Tasks: desktopicon

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Устанавливается компонент Microsoft Edge WebView2…"; Flags: waituntilterminated; Check: NeedsWebView2
Filename: "{app}\Lumen.exe"; Description: "{cm:LaunchProgram,Lumen}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\www"
Type: files; Name: "{app}\Lumen.ico"
Type: files; Name: "{app}\README.txt"
Type: files; Name: "{app}\Lumen.exe.config"
Type: dirifempty; Name: "{app}"

[Code]
const
  WebView2Client = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function WebView2Installed(): Boolean;
var
  Version: String;
begin
  Result :=
    RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WebView2Client, 'pv', Version) or
    RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WebView2Client, 'pv', Version) or
    RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\' + WebView2Client, 'pv', Version);
end;

function NeedsWebView2(): Boolean;
begin
  Result := not WebView2Installed();
end;
