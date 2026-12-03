# 사주팔자 계산기 (정적 웹앱)

생년월일시·양력/한국 음력(윤달)·출생지·성별을 입력하면 사주 원국(4주 8자), 오행 분포, 십신, 지장간, 대운 10개, 규칙 기반 해석, 시각 보정 내역을 보여 줍니다. 빌드·서버·외부 API가 필요 없고 모든 계산은 브라우저 안에서 합니다.

## 실행

- `index.html`을 브라우저에서 바로 열면 됩니다 (`file://` 지원, 오프라인 동작).
- 정적 서버로 열려면: `python3 -m http.server 8000` 후 `http://localhost:8000/`.

## 테스트

```sh
node tests/saju.test.mjs          # 또는: node --test tests/saju.test.mjs
TZ=UTC node tests/saju.test.mjs   # 기기 시간대와 무관해야 함
TZ=America/Los_Angeles node tests/saju.test.mjs
```

Node 18 이상(전체 ICU 포함) 기준입니다. 테스트는 `vendor/` 두 파일과 `js/data.js → calendar.js → saju.js → interpret.js`를 브라우저와 같은 순서로 `node:vm` 단일 컨텍스트에 로드합니다. `app.js`(DOM)는 제외합니다.

## 파일 구조

| 파일 | 역할 |
|---|---|
| `index.html` | 입력 폼과 결과 영역 마크업. 스크립트는 `defer`로 순서대로 로드 |
| `css/style.css` | 기본 스타일. 색·간격·글꼴은 `:root` CSS 변수 |
| `js/data.js` | 간지·오행·지장간·십신·12절·국내 도시 경도 |
| `js/calendar.js` | 한국 음력 변환, 절입 어댑터, IANA 시간대 역변환, 경도·균시차 보정 |
| `js/saju.js` | 연·월·일·시주, 오행, 십신, 대운, 계산 흐름(`calculateBirth`) |
| `js/interpret.js` | 자체 작성 해석 문장과 참고용 안내 |
| `js/export.js` | 공유 요약 문장(300자 이내), PDF 파일명, PDF 전용 A4 레이아웃(DOM은 매개변수로만 받음) |
| `vendor/html2pdf.bundle.min.js` | html2pdf.js 0.10.2(MIT, jsDelivr 사본). PDF 버튼을 처음 누를 때만 로드 |
| `js/app.js` | 입력 검증, 오류 표시, 결과 렌더링 (DOM 접근은 이 파일만) |
| `vendor/` | 고정 버전 라이브러리와 라이선스 |
| `tests/saju.test.mjs` | Node 회귀·경계 테스트 |

## 계산 기준

- **출생 시각**: 출생지 현지 시계 기록. 국내는 `Asia/Seoul`이며 1908~1961년 표준시 변경과 1948~51·55~60·87~88년 서머타임 이력을 브라우저 `Intl` 시간대 데이터로 반영합니다. 존재하지 않는 시각(서머타임 시작)은 오류, 두 번 있던 시각(종료)은 후보를 골라야 합니다.
- **연주·월주**: 실제 출생 순간(UTC)과 절입 순간을 비교합니다. 절입과 같은 순간이면 새 연·월주. 절입 시각은 `lunar-javascript`의 절기 시각표(UTC+8 → UTC 변환)만 사용하며, 이 라이브러리의 사주 계산(`getEightChar`)은 사용하지 않습니다.
- **일주·시주**: 경도 보정(기본 켬)이면 지방평균태양시 `UTC + 경도×4분`, 균시차(기본 끔)를 켜면 NOAA 근사식을 더한 지방진태양시를 사용합니다. 일주는 JDN `(JDN+49) mod 60`.
- **자시**: 기본 정자시(23시부터 다음 날 일주). 설정에서 야자시(자정에 일주 변경, 23시대는 당일 일간으로 시간 산출) 선택.
- **대운**: 양남·음녀 순행, 음남·양녀 역행. 절입까지 완전한 24시간 일수 ÷ 3, 나머지 1 버림·2 올림. 절입과 같은 순간 출생은 0세.
- **시각 모름**: 시주를 제외한 삼주. 그 날짜 안에서 절입이나 일주 경계가 있으면 가능한 삼주 후보를 모두 시각 범위와 함께 표시하고, 대운 시작 나이는 산출하지 않습니다.
- **음력**: 한국천문연구원 기준 한국 음력(`korean-lunar-calendar`). 해외 출생도 한국 음력으로 해석합니다.
- **지원 범위**: 입력 연도와 변환된 양력 연도 모두 1900~2049년.
- **오행**: 천간·지지 각 1자(4주 8자, 삼주 6자). 지장간은 별도 표. 지지 십신은 본기 기준.

## 해석 문장

해석은 전통 명리의 일반적인 상징을 정리한 자체 작성 문장이며 참고용입니다. 미래를 단정하지 않으며 의료·법률·투자 판단을 대신하지 않습니다.

## 라이선스

- `vendor/korean-lunar-calendar-0.4.0.min.js` — korean-lunar-calendar 0.4.0, MIT, © 2022 Jinil Lee (`vendor/LICENSE-korean-lunar-calendar.txt`)
- `vendor/lunar-javascript-1.7.8.js` — lunar-javascript 1.7.8, MIT, © 2018 6tail (`vendor/LICENSE-lunar-javascript.txt`)

두 파일은 jsdelivr에서 해당 버전을 그대로 받은 사본입니다.
