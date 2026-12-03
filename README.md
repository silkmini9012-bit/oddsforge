# 오즈포지 ODDSFORGE — 運命을 벼리는 자

모바일 세로형(390×844) 로그라이트 RPG. 운기를 모아 **운명의 릴**을 돌리고, 잭팟으로 전투를 뒤집어 20관문 끝의 먹 이무기를 벤다.

* **플레이**: `dist/index.html` 하나 (모든 일러스트 base64 인라인, 외부 요청 0, 샌드박스 iframe 동작)
* 전투 스프라이트: `assets/battle/` (주인공 3(+공격 포즈 3)·보스 4·잡몹 8·도박장 딜러 1, 알파 컷아웃)
* 조작: 탭=베기 · 길게 눌렀다 떼기=강타 · 드래그=이동 · 빠르게 쓸기=회피 · 두 손가락 탭/必殺 버튼=필살기
* 여정: 4관마다 바뀌는 5개 테마(먹빛 산 → 폐사찰 → 눈 고갯길 → 나루 → 이무기 못), 유물 등급 銀/金/紅 + 殺·守·運 3세트, 판을 넘어 쌓이는 계약 랭크, 하루 1회 '오늘의 운명'
* 기획/밸런스: [DESIGN.md](DESIGN.md)

```bash
npm run build   # src/ + assets/ → dist/index.html
npm test        # 77 unit tests (node:test, 의존성 0)
npm run sim     # 봇 200판 + 탭만 봇 100판 → test/reports/
npm run e2e     # Playwright 390×844@2x 실플레이 → shots/r6/ + 프레임 p95·콘솔 에러 0·외부 요청 0·NaN 0·테마/유물/계약/결과/오늘의 운명 검증
node e2e/viewports.cjs  # 새 UI 겹침·넘침 검사 (360×780 / 390×844 / 430×932)
```

디버그: `dist/index.html?debug=1` (에러/FPS/NaN 카운터), `?bot=1&loop=1&speed=4` (자동 플레이).
