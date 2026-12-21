# Meridian Suite

작업의 기준선을 잡아 주는 브라우저 워크벤치이자 설치형 PWA입니다.

- 라이브: https://tarrypotter.github.io/Meridian-Suite/
- 저장소: https://github.com/tarrypotter/Meridian-Suite

## 무엇이 들어 있나

한 화면에서 바로 쓸 수 있는 네 가지 도구와 480 UI/UX 기준선을 정리한 쇼케이스입니다. 서버 없이 모든 기록은 이 기기의 `localStorage`에만 저장됩니다.

1. **Focus & Sprint** — 25분 집중 / 5분·15분 휴식 타이머(끝나는 시각 기준이라 화면을 내려도 오차 없음), 오늘의 핵심 작업 3개 체크리스트, 날짜별 완료 세션 수.
2. **Design Tokens & Contrast Lab** — 액센트 색 실시간 적용, WCAG 2.x 명도 대비 계산기(AA·AAA 4기준), 타이포·간격·라운드 스케일 미리보기, CSS 변수 원클릭 복사(실패 시 선택 폴백 + 토스트).
3. **Benchmark & Grid Inspector** — 390 / 768 / 1280 브레이크포인트 그리드 미리보기, 현재 창 실측 검사 6종(가로 넘침·확대 차단·터치·입력 글자 크기·PWA·모션 줄이기), 수동 체크리스트, Linear·Raycast·Vercel·Mobbin UI 패턴 비교표.
4. **Quick Notes & Snippets** — 마크다운 미리보기와 코드 스니펫 메모장, JSON 내보내기·불러오기.

그 밖에 라이트/다크 테마, `⌘K` / `Ctrl+K` · `/` 커맨드 팔레트, 모바일 상단 고정 헤더 + 하단 5탭 바, 플랫폼별 설치 안내 시트(iOS Safari 공유 안내·Android/데스크톱 설치 프롬프트·주소 복사 폴백)가 들어 있습니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 전체(HTML·CSS·JS 단일 파일, 외부 의존은 SUIT 글꼴 CDN뿐) |
| `manifest.json` | 설치형 PWA 매니페스트(아이콘·바로가기) |
| `sw.js` | 서비스워커 — 셸 사전 캐시, 네트워크 우선 페이지 이동, 오프라인 폴백 |
| `icon-192.png` `icon-512.png` `icon-maskable-512.png` `apple-touch-icon.png` `favicon-32.png` | 아이콘 (`tools/make_icons.py`로 생성) |
| `.nojekyll` | GitHub Pages Jekyll 처리 비활성화 |

## PWA 업데이트

`sw.js`의 `VERSION`을 올려 커밋하면 다음 방문 때 `updateViaCache: 'none'`과 `cache: 'no-store'`로 새 서비스워커를 확인하고, `skipWaiting` + `clients.claim` 뒤 `controllerchange`에서 페이지가 자동으로 다시 열립니다.
