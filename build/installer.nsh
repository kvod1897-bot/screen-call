!macro customInit
  ; Screen Call normally stays in the Windows tray when its window is closed.
  ; Stop the old instance before NSIS checks whether the application is running.
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM "Screen Call.exe" /T'
  Pop $0
!macroend
