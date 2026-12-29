# 메이플 보스 캘린더 · 테스트판

Windows 11 x64용 월간·주간 보스 일정 위젯입니다.

[릴리스 목록](https://github.com/bihyes2/maple-boss-calendar-updates/releases)에서 BossCalendarSetup.exe를 받아 설치하세요. 빌드가 완료된 버전만 표시됩니다.

기존 1.1 사용자는 환경설정에서 일정을 백업하고 자동 시작을 끈 뒤 트레이에서 종료하세요. 새 설치본에서 일정이 보이지 않을 때만 백업을 복원하세요. 복원은 현재 일정을 교체합니다.

일정은 PC에 저장됩니다. 설치본은 실행 10초 후 및 6시간마다 GitHub에서 업데이트를 확인합니다. 다운로드 후 지금 설치하거나 종료 시 설치할 수 있습니다.

## 빌드
Windows x64, Node 22: npm install → node prepare.cjs → npx electron-builder --win nsis --x64 --publish never

assets.json에 포함한 창 위치 조정 도우미 소스는 position.c입니다. main 브랜치의 package.json 변경 시 Windows 빌드 및 릴리스가 실행됩니다.
