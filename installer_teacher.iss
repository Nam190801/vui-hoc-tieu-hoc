#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif

#define MyAppName "Vui Học Tiểu Học — Giáo viên"
#define MyAppShortName "Vui Học - Giáo viên"
#define MyAppExeName "VuiHoc_GiaoVien.exe"
#define MyAppPublisher "Vui Học Tiểu Học"
#define MyAppURL "https://github.com/Nam190801/vui-hoc-tieu-hoc"

[Setup]
AppId={{9A3E5D2B-4C71-4F8E-B612-8D1E2F3A4B02}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/releases
AppUpdatesURL={#MyAppURL}/releases
DefaultDirName={localappdata}\Programs\VuiHocTieuHoc\GiaoVien
DefaultGroupName=Vui Học Tiểu Học
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
OutputDir=dist\installer
OutputBaseFilename=VuiHoc_GiaoVien_Setup
SetupIconFile=build_icons\teacher.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=force
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Tasks]
Name: "desktopicon"; Description: "Tạo biểu tượng ngoài màn hình (Desktop)"; GroupDescription: "Tùy chọn thêm:"

[Files]
Source: "dist\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppShortName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\Gỡ cài đặt {#MyAppShortName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppShortName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Mở {#MyAppName} ngay sau khi cài đặt"; Flags: nowait postinstall skipifsilent
Filename: "{app}\{#MyAppExeName}"; Flags: nowait; Check: ShouldAutoRestart

[Code]
function ShouldAutoRestart(): Boolean;
begin
  Result := ExpandConstant('{param:AUTORESTART|0}') = '1';
end;
