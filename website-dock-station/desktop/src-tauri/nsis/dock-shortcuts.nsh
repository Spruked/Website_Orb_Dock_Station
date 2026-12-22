; Label the Dock Station's shortcuts with its assigned ORB.
;
; Tauri names shortcuts after the product ("ORBS Website Dock Station - <website>"), which
; Windows truncates on the desktop, so several Dock Stations look identical. These hooks rename
; the shortcuts Tauri creates to ${DOCK_LABEL} (for example the ORB's name). The label is
; deployment data: packaging/stamp-deployment.mjs defines it and writes this file, with the
; definition in front, to nsis/dock-shortcuts.deployment.nsh. No ORB is named here.
;
; A shortcut that belongs to another program is never replaced: if "<label>.lnk" is already
; taken, "<label> Dock.lnk" is used; if that is taken too, the full product name stays.
; Uninstalling removes only shortcuts that open this installation.

Var DockShortcutMatches

!macro DOCK_LABEL_SHORTCUT directory suffix
  !insertmacro IsShortcutTarget "${directory}\${DOCK_LABEL}${suffix}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
  Pop $DockShortcutMatches
  ${If} ${FileExists} "${directory}\${PRODUCTNAME}.lnk"
    ${If} $DockShortcutMatches = 1
      Delete "${directory}\${DOCK_LABEL}${suffix}.lnk"
    ${EndIf}
    ${IfNot} ${FileExists} "${directory}\${DOCK_LABEL}${suffix}.lnk"
      Rename "${directory}\${PRODUCTNAME}.lnk" "${directory}\${DOCK_LABEL}${suffix}.lnk"
    ${EndIf}
  ${EndIf}
!macroend

!macro DOCK_LABEL_SHORTCUTS directory
  !insertmacro DOCK_LABEL_SHORTCUT "${directory}" ""
  !insertmacro DOCK_LABEL_SHORTCUT "${directory}" " Dock"
!macroend

!macro DOCK_REMOVE_SHORTCUT directory suffix
  !insertmacro IsShortcutTarget "${directory}\${DOCK_LABEL}${suffix}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
  Pop $DockShortcutMatches
  ${If} $DockShortcutMatches = 1
    !insertmacro UnpinShortcut "${directory}\${DOCK_LABEL}${suffix}.lnk"
    Delete "${directory}\${DOCK_LABEL}${suffix}.lnk"
  ${EndIf}
!macroend

; The finish page's "create desktop shortcut" box: create it, then label it.
!macro NSIS_HOOK_PREFINISHPAGE
  !undef MUI_FINISHPAGE_SHOWREADME_FUNCTION
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION CreateLabelledDesktopShortcut
  Function CreateLabelledDesktopShortcut
    Call CreateOrUpdateDesktopShortcut
    !insertmacro DOCK_LABEL_SHORTCUTS "$DESKTOP"
  FunctionEnd
!macroend

; Start menu shortcut in every install; desktop shortcut in silent and passive installs.
!macro NSIS_HOOK_POSTINSTALL
  !insertmacro DOCK_LABEL_SHORTCUTS "$SMPROGRAMS"
  !insertmacro DOCK_LABEL_SHORTCUTS "$DESKTOP"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    !insertmacro DOCK_REMOVE_SHORTCUT "$SMPROGRAMS" ""
    !insertmacro DOCK_REMOVE_SHORTCUT "$SMPROGRAMS" " Dock"
    !insertmacro DOCK_REMOVE_SHORTCUT "$DESKTOP" ""
    !insertmacro DOCK_REMOVE_SHORTCUT "$DESKTOP" " Dock"
  ${EndIf}
!macroend
