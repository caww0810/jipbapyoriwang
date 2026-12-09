# 집밥요리왕

아이폰 홈 화면에 올려 쓰는 개인용 요리 웹앱입니다.

냉장고를 말로 설명하며 동영상으로 찍으면, 재료와 소비기한을 재고로 기록하고, 소비기한이 임박한 재료를 먼저 쓰는 요리를 종류별로 추천하고, 내 조리 도구에 맞춘 2인분 레시피를 보여 줍니다.

- 앱 주소: 아직 없음 (GitHub Pages를 켜면 https://caww0810.github.io/jipbapyoriwang)
- 현재 버전: 0.1.0-a2 (v0.1 뼈대 + 내 주방 영상 등록)

## 기록 문서

| 문서 | 내용 |
|---|---|
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | 버전마다 바뀐 점 |
| [docs/DECISIONS.md](docs/DECISIONS.md) | 정한 것과 그 이유 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 단계별 할 일 |
| [docs/FEEDBACK.md](docs/FEEDBACK.md) | 앱을 쓰며 남긴 개선 메모와 처리 여부 |

## 이름 규칙

- 앱 이름: **집밥요리왕** (하나의 고유명사, 줄여 쓰지 않음)
- 저장소 이름: `jipbapyoriwang`

## 코드 구조

빌드 도구 없는 순수 HTML/CSS/JavaScript입니다. 파일을 그대로 GitHub Pages에 올리면 됩니다.

| 파일 | 하는 일 |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js` | 앱 껍데기, 홈 화면 이름·아이콘, 오프라인 보관 |
| `js/app.js` | 시작, 아래 탭, 화면 바꾸기 |
| `js/i18n/` | 화면 문구 (언어별 파일, 지금은 `ko.js`) |
| `js/store.js` | 기기 안 저장소 (IndexedDB) |
| `js/defaults.js` | 내 주방 기본값 |
| `js/ai/` | AI 연결 (`index.js` 엔진 선택, `gemini.js`) |
| `js/prompts/` | AI 지시문 (파일마다 버전) |
| `js/media.js` | 사진 줄이기, 큰 영상 올리기 |
| `js/views/` | 화면별 코드 |
| `icons/`, `tools/make-icons.js` | 앱 아이콘과 PNG 만드는 도구 |
