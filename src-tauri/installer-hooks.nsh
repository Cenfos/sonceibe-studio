!macro NSIS_HOOK_POSTINSTALL
  CreateShortCut "$SMPROGRAMS\SonCeibe - Crear letras.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "--letras"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "$SMPROGRAMS\SonCeibe - Crear letras.lnk"
!macroend
