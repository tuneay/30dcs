; 30Dcs kurulumu: tek tıkla, yönetici izni istemeden, yalnızca bu kullanıcıya kurar.
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!addplugindir /x86-unicode "${PLUGINS}"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\30Dcs"
Name "30Dcs"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\30Dcs"
RequestExecutionLevel user
SetCompressor /SOLID /FINAL lzma
SetCompressorDictSize 64
ManifestDPIAware true
BrandingText "30Dcs ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "30Dcs"
VIAddVersionKey "FileDescription" "30Dcs kurulumu"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "30Dcs"
VIAddVersionKey "LegalCopyright" "30Dcs"
!define MUI_ICON "${ROOT}/build/icon.ico"
!define MUI_UNICON "${ROOT}/build/icon.ico"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Turkish"

!macro CloseApp
  ; Önce nazikçe kapanır ki süren çalışma kaydedilsin.
  nsExec::Exec 'taskkill /IM 30Dcs.exe'
  Pop $0
  ${If} $0 == 0
    Sleep 1500
    nsExec::Exec 'taskkill /F /IM 30Dcs.exe'
    Pop $0
    Sleep 400
  ${EndIf}
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "30Dcs 64 bit Windows 10 ya da daha yenisini ister." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section
  SetShellVarContext current
  !insertmacro CloseApp
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  SetOutPath "$INSTDIR"
  File /r "${ROOT}/dist/win-unpacked/*"
  WriteUninstaller "$INSTDIR\Kaldir.exe"
  CreateShortCut "$SMPROGRAMS\30Dcs.lnk" "$INSTDIR\30Dcs.exe" "" "$INSTDIR\30Dcs.exe" 0
  WinShell::SetLnkAUMI "$SMPROGRAMS\30Dcs.lnk" "com.dcs30.app"
  CreateShortCut "$DESKTOP\30Dcs.lnk" "$INSTDIR\30Dcs.exe" "" "$INSTDIR\30Dcs.exe" 0
  WinShell::SetLnkAUMI "$DESKTOP\30Dcs.lnk" "com.dcs30.app"
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegStr HKCU "${KEY}" "DisplayName" "30Dcs"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\30Dcs.exe"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "30Dcs"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Kaldir.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Kaldir.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" "$0"
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Function .onInstSuccess
  ${IfNot} ${Silent}
    Exec '"$INSTDIR\30Dcs.exe"'
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext current
  !insertmacro CloseApp
  Delete "$SMPROGRAMS\30Dcs.lnk"
  Delete "$DESKTOP\30Dcs.lnk"
  ; Çalışma kayıtları %APPDATA%\30Dcs içinde kalır, yeniden kurunca geri gelir.
  ${If} ${FileExists} "$INSTDIR\30Dcs.exe"
    RMDir /r "$INSTDIR"
  ${EndIf}
  DeleteRegKey HKCU "${KEY}"
SectionEnd
