#ifndef StillroomVersion
  #define StillroomVersion "2.9.4"
#endif
#ifndef BundleSHA256
  #error Build the portable package first, then use scripts/build-setup.ps1.
#endif
#ifndef BundleURL
  #define BundleURL "https://github.com/RDXFGXY1/stillroom/releases/download/v" + StillroomVersion + "/Stillroom-Windows-x64.zip"
#endif
#define BundleName "Stillroom-Windows-x64.zip"
#ifndef SetupIcon
  #define SetupIcon AddBackslash(SourcePath) + "..\dist\Stillroom-Windows-x64\site\favicon.ico"
#endif

[Setup]
#ifdef ReleaseTest
AppId={{6D72D5B7-65EB-4CE0-B6D4-D9A938A41F7D}
AppName=Stillroom Release Test
DefaultGroupName=Stillroom Release Test
#else
AppId={{6D72D5B7-65EB-4CE0-B6D4-D9A938A41F7C}
AppName=Stillroom
DefaultGroupName=Stillroom
#endif
AppVersion={#StillroomVersion}
AppPublisher=Stillroom
AppPublisherURL=https://rdxfgxy1.github.io/stillroom/
AppSupportURL=https://github.com/RDXFGXY1/stillroom/issues
AppUpdatesURL=https://github.com/RDXFGXY1/stillroom/releases/latest
DefaultDirName={localappdata}\Programs\Stillroom
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableWelcomePage=no
DisableDirPage=no
DisableProgramGroupPage=yes
UsePreviousAppDir=yes
OutputDir=..\dist
OutputBaseFilename=Stillroom-Setup-x64
SetupIconFile={#SetupIcon}
UninstallDisplayIcon={app}\Stillroom.ico
ArchiveExtraction=full
WizardStyle=modern dark hidebevels includetitlebar
WizardBackColor=#17141F
WizardSizePercent=112,125
WizardResizable=no
CloseApplications=yes
RestartApplications=no
Compression=lzma2/fast
SolidCompression=yes
ExtraDiskSpaceRequired=1100000000

[Files]
Source: "{tmp}\{#BundleName}"; DestDir: "{app}"; Flags: external extractarchive recursesubdirs createallsubdirs ignoreversion; Check: BundleReady
Source: "{#SetupIcon}"; DestDir: "{app}"; DestName: "Stillroom.ico"; Flags: ignoreversion

[Tasks]
Name: "startquietly"; Description: "Start with Windows (recommended)"; GroupDescription: "Make yourself at home"; Check: FreshInstall

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "Stillroom"; ValueData: """{app}\Stillroom.exe"" --start-hidden --no-browser"; Tasks: startquietly; Flags: createvalueifdoesntexist

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Make yourself at home"; Flags: unchecked

[Icons]
Name: "{group}\Stillroom"; Filename: "{app}\Stillroom.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Stillroom.ico"
Name: "{autodesktop}\Stillroom"; Filename: "{app}\Stillroom.exe"; WorkingDir: "{app}"; IconFilename: "{app}\Stillroom.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Stillroom.exe"; Description: "Open Stillroom"; WorkingDir: "{app}"; Flags: postinstall nowait skipifsilent

[Messages]
WelcomeLabel1=Make room for your focus.
WelcomeLabel2=Your timer, tasks, chapters, and thoughts. A little more room for what matters.%n%nSetup downloads the complete Windows app from GitHub, including all 15 scenes (about 530 MB).%n%nChoose a home for Stillroom, then settle in. No account is needed.
FinishedHeadingLabel=Your little space is ready.
FinishedLabel=Stillroom opens at http://stillroom.localhost:4175/ in your default browser.%n%nUse your previous browser profile and keep the tab open while Stillroom copies your workspace from 127.0.0.1:4174. The original stays intact.%n%nStop any older portable launcher from the tray first.
SelectDirLabel3=Choose a permanent home for Stillroom. The default folder lets automatic updates install without administrator access.
ReadyLabel1=Ready to make a little room?
ReadyLabel2a=Click Install to download, verify, and install the Windows app.

[Code]
var
  Downloads: TDownloadWizardPage;
  Downloaded: Boolean;

function FreshInstall: Boolean;
begin
  #ifdef ReleaseTest
  Result := False;
  #else
  Result := not FileExists(ExpandConstant('{app}\Stillroom.exe'));
  #endif
end;

function BrandText(Parent: TWinControl; X,Y,Width,Size: Integer; const Value: String): TNewStaticText;
begin
  Result := TNewStaticText.Create(WizardForm);
  Result.Parent := Parent;
  Result.AutoSize := False;
  Result.WordWrap := True;
  Result.ShowAccelChar := False;
  Result.SetBounds(ScaleX(X),ScaleY(Y),ScaleX(Width),ScaleY(80));
  Result.Font.Name := 'Segoe UI';
  Result.Font.Size := Size;
  Result.StyleElements := [seClient,seBorder];
  Result.Font.Color := $00D4BBD0;
  Result.Caption := Value;
  Result.AdjustHeight;
end;

procedure InitializeWizard;
begin
  WizardForm.Caption := 'Stillroom / Setup';
  WizardForm.Font.Name := 'Segoe UI';
  WizardForm.Font.Size := 10;
  WizardForm.WizardBitmapImage.Visible := False;
  WizardForm.WizardBitmapImage2.Visible := False;
  WizardForm.WizardSmallBitmapImage.Visible := False;
  WizardForm.WelcomeLabel1.Font.Name := 'Segoe UI';
  WizardForm.WelcomeLabel1.Font.Size := 22;
  WizardForm.WelcomeLabel1.Height := ScaleY(90);
  WizardForm.WelcomeLabel2.Top := WizardForm.WelcomeLabel1.Top + ScaleY(100);
  WizardForm.WelcomeLabel2.Height := WizardForm.WelcomePage.ClientHeight-WizardForm.WelcomeLabel2.Top-ScaleY(15);
  WizardForm.FinishedHeadingLabel.Font.Name := 'Segoe UI';
  WizardForm.FinishedHeadingLabel.Font.Size := 20;
  WizardForm.FinishedHeadingLabel.Height := ScaleY(75);
  WizardForm.FinishedLabel.Top := WizardForm.FinishedHeadingLabel.Top+ScaleY(85);
  WizardForm.RunList.Top := WizardForm.FinishedPage.ClientHeight-ScaleY(60);
  WizardForm.RunList.Height := ScaleY(55);
  WizardForm.FinishedLabel.Height := WizardForm.RunList.Top-WizardForm.FinishedLabel.Top-ScaleY(10);
  BrandText(WizardForm.WelcomePage,18,64,150,25,'stillroom');
  BrandText(WizardForm.WelcomePage,20,113,140,11,'A little space'+#13#10+'to focus.');
  BrandText(WizardForm.WelcomePage,20,235,135,9,'WINDOWS APP'+#13#10+'{#StillroomVersion}');
  BrandText(WizardForm.FinishedPage,18,64,150,25,'stillroom');
  BrandText(WizardForm.FinishedPage,20,113,140,11,'One thing'+#13#10+'at a time.');
  WizardForm.PageNameLabel.Font.Size := 14;
  WizardForm.PageNameLabel.Top := ScaleY(9);
  WizardForm.PageNameLabel.Height := ScaleY(25);
  WizardForm.PageDescriptionLabel.Top := ScaleY(38);
  WizardForm.PageDescriptionLabel.Height := ScaleY(18);
  Downloads := CreateDownloadPage('A little room is on its way.','Downloading and verifying the complete Windows app from GitHub.',nil);
  Downloads.ShowBaseNameInsteadOfUrl := True;
end;

function BundleReady: Boolean;
begin
  Result := Downloaded and FileExists(ExpandConstant('{tmp}\{#BundleName}'));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  PackagePath: String;
begin
  Result := '';
  if BundleReady then Exit;
  Downloaded := False;
  PackagePath := ExpandConstant('{tmp}\{#BundleName}');
  try
    Downloads.Clear;
    Downloads.Add('{#BundleURL}','{#BundleName}','{#BundleSHA256}');
    Downloads.Show;
    try
      Downloads.Download;
    finally
      Downloads.Hide;
    end;
    if not FileExists(PackagePath) then RaiseException('The Windows package was not received.');
    if CompareText(GetSHA256OfFile(PackagePath),'{#BundleSHA256}') <> 0 then RaiseException('The downloaded package could not be verified.');
    Downloaded := True;
  except
    Result := GetExceptionMessage + #13#10 + 'Check your internet connection and try again. No app files were installed.';
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Command,Executable: String;
begin
  if CurUninstallStep=usUninstall then begin
    Executable := ExpandConstant('{app}\Stillroom.exe');
    if RegQueryStringValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Stillroom',Command) then
      if (CompareText(Copy(Command,1,Length(Executable)+2),'"'+Executable+'"')=0) or
         (CompareText(Copy(Command,1,Length(Executable)+1),Executable+' ')=0) then
        RegDeleteValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Stillroom');
  end;
end;
