; Reftown 설치 프로그램에 끼워 넣는 것 (electron-builder 가 build/installer.nsh 를 저절로 읽는다)
;
; 동료용 Reftown MCP 는 Reftown.exe 가 돌린다. Codex / Claude 가 켜져 있으면 그 프로세스가 Reftown.exe 를 붙들고 있어
; 설치가 "Reftown cannot be closed" 에서 멈췄다 (v26.9.1121 에서 겪음).
; 설치를 시작할 때 앱 데이터 폴더에 mcp-stop 을 적어 두면 MCP 가 0.5초 안에 스스로 꺼진다 (mcp/server.js).
!macro customInit
  CreateDirectory "$APPDATA\Reftown"
  FileOpen $0 "$APPDATA\Reftown\mcp-stop" w
  FileWrite $0 "stop"
  FileClose $0
  Sleep 1500
!macroend
