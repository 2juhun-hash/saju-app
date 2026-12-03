## 2026-12-03 작업 기록

- **배포** — 공개 저장소 `2juhun-hash/saju-app`의 `main` 루트, 커밋 `ecb58f6`. [GitHub Pages](https://2juhun-hash.github.io/saju-app/)
- **이번 변경** — 1024px 이상 2열에서 결과가 왼쪽 열로 들어가 입력과 겹치던 문제를 `.input-panel`로 입력 영역을 묶어 수정했다. Gemini 리디자인을 적용하고 궁합·재운·사랑운·관운(`#extra`, `compareCompatibility`, `analyzeExtraFortune`)을 추가했다. 대운 겹침을 정리하고 입력 예시(placeholder) 대비를 높였으며 체크칸 터치 영역을 44px로 맞췄다. 테스트 58/58 통과.
- **담당** — GPT가 겹침 수정·운세 4종·검증, Gemini가 리디자인·재배포, DeepSeek가 CSS 마무리를 맡았다.
- **반려 이력** — 화면 검증 2회 반려(겹침·넘침·대비) → Gemini 1회 시간 초과 → DeepSeek 마무리 → 화면 넘침 2px만 남겨 둔 상태로 사용자 결정에 따라 배포.
- **남은 일**
  1. 375·768px에서 `#ai-settings > summary::after`가 2px 넘친다. `css/style.css` 502줄 뒤에 `#ai-settings > summary { padding-inline-end: 2px; }`를 추가하는 수정안은 GPT 브라우저 검증을 마쳤다.
  2. 팀 보드 29번의 후속 4건. 모달을 닫은 뒤 공유 실패 시 다운로드·메일 앱이 열리는 동작, 모달을 다시 열 때 PDF 렌더링과 스크롤 복원이 겹치는 문제, AI 전송 안내 문구의 성별 누락, 키·모델 누락으로 조기 반환할 때 공유 캐시(`shareCache`, 현재 코드의 `shareSlot`) 무효화 누락.
  3. 실제 휴대폰 공유, 실제 API 키 호출, iOS Safari 동작 확인.
- **재배포** — `../../../../../../saju-app-site`에서 원본 `../../../../../../saju-app-src`의 파일을 `rsync` → `.nojekyll` 생성 또는 유지 → 키 패턴 검사 → 커밋하고 `main`에 푸시. 경로는 현재 작업 폴더 기준.
