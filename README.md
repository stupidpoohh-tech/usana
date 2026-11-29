# USANA 사우나 한 바퀴

4개 층(B1·1F·2F·3F) 사우나를 건축 아이소메트릭 모형으로 둘러보는 인터랙티브 온라인 투어입니다.

- **BUILDING** `#/b/<층>` — 층 선택, 공간 핫스팟, 공간 목록
- **SPACE** `#/s/<공간>` — 한 화면 몰입형 뷰어: 확대·드래그, 시점 전환, 이동·발견·체험 핫스팟, 이야기·이용 안내·지도 시트
- **JOURNEY** `#/j/<투어>/<단계>` — 순서대로 둘러보는 가이드 투어
- **3D PoC** `#/3d` — 실제 3D로 재구성한 멍때리는 방 & 외기욕 테라스 ([docs/3d-poc.md](docs/3d-poc.md))
- **EDITOR** `#/editor` — 핫스팟·콘텐츠 편집 (개발 서버에서만 열림)

## 실행

```bash
npm install
npm run dev       # http://localhost:5173  (에디터: /#/editor)
npm run build     # dist/ 생성 (타입 검사 포함)
npm run preview   # 빌드 결과 확인
```

## 구조

```
public/
  floors/            층별 건축 이미지 (원본 비율 그대로, 1206px + 모바일 720px WebP)
  media/<공간 id>/    공간별 사진·영상 자리 (현재 비어 있음)
  _headers           Cloudflare Pages 캐시 설정
src/
  data/tour.json     모든 콘텐츠 (층·공간·미디어·연결·투어·문구)
  content.ts         데이터 타입과 로더
  router.ts          해시 라우팅
  components/        화면 컴포넌트
  editor/            개발 전용 에디터 (프로덕션 번들에 포함되지 않음)
  styles.css         디자인 토큰(:root)과 화면 스타일
```

콘텐츠는 `src/data/tour.json` 하나로 관리합니다. 층·공간·사진·영상·투어를 추가할 때 UI 코드는 수정하지 않습니다.

## 콘텐츠 구조 (1층 기준)

1층은 우사나 공식 인스타그램 공간 소개(SECTION 1–6, 2026.10.30 게시)를 기준으로 다시 구성했습니다. 공간마다 아래 다섯 가지로 나눠 `tour.json`에 들어 있습니다.

| 필드 | 쓰임 |
| --- | --- |
| `entranceCopy` | 공간에 들어설 때 보이는 1~2문장 |
| `story` | "이야기 더 보기" 시트의 문단 |
| `discoverPoints` | 이미지 위 + 핫스팟. 누르면 그 자리로 확대되고 설명이 나옵니다 |
| `experiencePoints` | 노란 핫스팟. `lucky-draw`, `loyly`, `fruit-bath`, `outdoor-rest`, `window-view` |
| `usageGuide` | 평일/주말 이용 안내 (`common`/`weekday`/`weekend`) + `sourceId` |

- 핫스팟은 세 종류입니다. 이동(빨강, `connections[].sourceMediaId`+좌표), 발견(흰 원), 체험(노랑)입니다.
- 이동 연출은 `transitionType`으로 정합니다. `door`는 문 쪽으로 다가가며 전환, `walk`는 옆으로 흘러가며 전환, `stairs-up`/`stairs-down`은 위·아래로 전환, `map`은 지도에서 건너뛸 때 쓰는 페이드입니다. 비워 두면 층 관계로 자동 선택합니다.
- 실제 이동 영상(`transitionVideo`)은 파일이 있을 때만 넣습니다. 지금은 넣지 않았습니다.
- `verificationStatus`는 `official`(공식 소개글 확인), `provisional`(이미지 추정), `unverified`(명칭·용도 미확인) 중 하나입니다. 1층 야외 수공간은 `unverified`이며 투어에서 제외했습니다.
- 가이드 투어는 `tours[].steps`(단계 제목, 안내 문구, 권장 체험, 들어올 때 이동 유형)로 관리합니다. 예전 `spaceIds` 형식도 그대로 동작합니다.
- B1·2F·3F는 공식 자료가 아직 없어 기존 이름을 유지하고, 공간 화면에서는 층 건축 모형을 확대해 보여줍니다. 같은 필드를 채우면 1층과 똑같이 동작합니다.

### 1층 이미지 에셋

| 파일 | 출처 |
| --- | --- |
| `public/media/1f-garden/overview` | SECTION 1 게시물 2번째 이미지 |
| `public/media/1f-deck/overview` | SECTION 1-2 (3번째) |
| `public/media/1f-lobby/overview` | SECTION 2 (4번째) |
| `public/media/1f-reception/overview` | SECTION 3 (5번째) |
| `public/media/1f-locker/overview` | SECTION 4 (6번째) |
| `public/media/1f-shower/overview` | SECTION 5 (7번째) |
| `public/media/1f-sauna/overview` | SECTION 6 (8번째) |
| `public/media/1f-garden/facade`, `stairs`, `loungers` | 따로 받은 마당 렌더링 3장 |

인스타그램 캡처에서는 렌더링 영역만 잘라냈습니다. 오른쪽 위 페이지 번호와 오른쪽 아래 음소거 아이콘은 피하려고 오른쪽 약 13%를 잘라냈습니다(1206→1054px). 원본 렌더링 파일을 받으면 같은 경로에 덮어쓰면 됩니다. 크기가 바뀌면 `width`/`height`만 고칩니다.

## 콘텐츠 추가

### 에디터로 (권장)

1. `npm run dev` 후 `/#/editor`에 접속합니다.
2. 층을 고르고 건축 모형의 빈 곳을 클릭하면 공간이 생깁니다. 번호를 끌어서 옮깁니다.
3. 오른쪽 폼에서 공식 공간명, 진입 문구, 이야기, 안내 캐릭터, 이미지, 시점, 발견·체험 포인트, 이어지는 공간(이동 유형 포함), 이용 안내, 출처를 입력합니다.
4. 포인트나 연결 옆 조준 버튼을 누르면 해당 이미지가 열립니다. 클릭하거나 끌어서 위치를 정합니다. 같은 이미지의 다른 핫스팟도 함께 보입니다.
5. `투어` 탭에서 단계 순서, 단계 제목, 안내 문구, 권장 체험, 이동 유형을 정합니다.
6. `PC`/`모바일` 미리보기 → `파일에 저장`(src/data/tour.json 덮어쓰기) 또는 `내보내기`.

편집 중인 초안은 브라우저 localStorage에 저장되고, 같은 브라우저의 개발 서버 화면에 반영됩니다.

### 이미지 준비

- WebP, 원본과 720px 두 벌을 권장합니다. `srcSet`, `width`, `height`를 함께 넣으면 로딩 전에 비율이 잡힙니다.
- 영상에는 `poster`를 넣습니다.

## 디자인 시스템

`src/styles.css` 맨 위 `:root`에 모든 색과 서체가 모여 있습니다. 아래 색은 우사나 브랜드 콘텐츠를 보고 정한 제안 값이므로, 공식 값이 확보되면 이 블록만 바꾸면 됩니다.

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--red` | `#EF3B23` | 주조색. 현재 층, 핫스팟, 주 버튼, 투어 |
| `--sky` | `#63B7E6` | 선택된 공간, 포커스 |
| `--cream` | `#F7F3E8` | 기본 배경 |
| `--ink` | `#1F1A17` | 텍스트, 2px 외곽선 |
| `--yellow` | `#F4D35E` | 호버 강조, 투어 메모 |
| `--mint` `--cucumber` `--pink` `--deep` | | 보조 (캐릭터·작은 그래픽용) |
| `--white` `--warm` `--border` | | 미디어 배경, 보조 배경, 보조 구분선 |

서체는 모두 npm 패키지로 자체 호스팅합니다.

- `--display`: Lilita One. 영문 로고 글자, 층수, 공간 번호에 씁니다.
- `--sans`: Pretendard. 한글 제목(800~900)과 본문에 씁니다.
- `--hand`: Yeon Sung. 캐릭터 말풍선과 엽서의 짧은 문구에만 씁니다.

## 캐릭터

- `public/characters/*.webp`는 전달받은 캐릭터 단체 이미지에서 배경만 투명하게 분리한 것입니다. 형태와 색은 바꾸지 않았습니다.
- 공식 원본 PNG나 SVG가 생기면 같은 파일명으로 교체합니다.
- 캐릭터 목록은 `tour.json`의 `characters`에 있습니다. `label`은 대체 텍스트용 임시 이름(토마토·오이·자몽·레몬·바나나)입니다.
- 각 층의 안내 캐릭터는 `floors[].hostId`, 투어 동행 캐릭터는 `tours[].hostId`로 지정합니다. 현재 값은 모두 임시입니다(아래 목록 참고).
- 말풍선 문구는 층의 `description`과 `copy`(journeyUp/Down/Same 등)에서 가져옵니다.

## 배포 (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- 해시 라우팅을 쓰므로 별도 리다이렉트 설정이 필요 없습니다.
- 고화질 사진·영상을 R2에 둘 경우 환경 변수 `VITE_MEDIA_BASE`에 R2 공개 주소를 넣습니다. `/media/...`로 적힌 경로가 그 주소 아래로 바뀝니다. 전체 URL을 직접 적어도 됩니다.

## 확인이 필요한 부분

- **1층 핫스팟 좌표**: 렌더링을 보고 잡은 값입니다. 에디터에서 조정할 수 있습니다.
- **1층 공간 간 연결**: 소개글 문장(예: "녹색 문 너머", "카운터 왼쪽", "계단을 올라서면")에서 읽어낸 것입니다. 실제 출입구 위치는 확인이 필요합니다.
- **외기욕 테라스**: 전용 렌더링이 없어 별도 공간으로 만들지 않았습니다. 멍때리는 방의 발견 포인트와 이용 안내, 투어 7단계 문구에 넣었습니다.
- **럭키 드로우 번호 범위**: 1–30은 임의 값입니다. `configuration.min/max`로 바꿀 수 있습니다. 실제 배정과는 연결되지 않는다는 안내를 화면에 표시합니다.
- **계절 과일탕**: 귤탕은 "오픈 당시 소개된 첫 번째 겨울 테마"로만 표시하고, 현재 테마는 공식 채널에서 확인하도록 안내합니다.
- **캐릭터 배정**: 공간·층별 안내 캐릭터는 모두 임시입니다(`space.host`, `floors[].hostId`, `tours[].hostId`).
- **출처 확인일**: `sources[].verifiedDate`가 비어 있습니다. 운영 정보를 다시 확인하면 날짜를 넣어 주세요.
- **B1·2F·3F**: 기존 추정 이름 그대로이며 화면에 "임시 이름"이라고 표시됩니다.
- **3F 층 이미지**: 원본 스크린샷 오른쪽 위의 페이지 표시를 배경색으로 덮었습니다.
