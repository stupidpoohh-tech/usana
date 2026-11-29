# USANA 사우나 한 바퀴

4개 층(B1·1F·2F·3F) 사우나를 건축 아이소메트릭 모형으로 둘러보는 인터랙티브 온라인 투어입니다.

- **BUILDING** `#/b/<층>` — 층 선택, 공간 핫스팟, 공간 목록
- **SPACE** `#/s/<공간>` — 사진·영상, 시점 전환, 이어지는 공간, 미니맵
- **JOURNEY** `#/j/<투어>/<단계>` — 순서대로 둘러보는 가이드 투어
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

## 콘텐츠 추가

### 에디터로 (권장)

1. `npm run dev` 후 `/#/editor` 접속
2. 층을 고르고 이미지의 빈 곳을 클릭하면 공간이 생깁니다. 번호를 끌어서 위치를 옮깁니다.
3. 오른쪽에서 이름·분류·설명·특징·대표 이미지·사진·영상·이어지는 공간을 입력합니다.
4. 이어지는 공간에서 "사진 위 이동 핫스팟"을 고르고 조준 버튼을 누르면, 사진 속 출입문 위치를 클릭해 등록할 수 있습니다.
5. `투어` 탭에서 순서를 바꾸고 단계별 한 줄을 넣습니다.
6. `PC` / `모바일` 버튼으로 초안을 미리 봅니다.
7. `파일에 저장`을 누르면 개발 서버가 `src/data/tour.json`을 덮어씁니다. `내보내기`/`가져오기`로 JSON 파일을 주고받을 수도 있습니다.

편집 중인 초안은 브라우저 localStorage에 저장되며, 같은 브라우저의 개발 서버 화면에 상단 표시와 함께 반영됩니다. 되돌리기 버튼으로 초안을 버릴 수 있습니다.

### 직접 편집

```jsonc
// spaces[] 항목
{
  "id": "1f-sauna",
  "floorId": "1f",
  "name": "목재 사우나 공간",
  "category": "sauna",            // sauna | water | shower | locker | outdoor | rest | etc
  "description": "",              // 비어 있으면 기본 문구가 보입니다
  "hotspotX": 44, "hotspotY": 26, // 건축 이미지 기준 %
  "coverImage": "/media/1f-sauna/cover.webp",
  "photos": [
    { "id": "1f-sauna-p1", "type": "image", "src": "/media/1f-sauna/01.webp",
      "alt": "입구에서 본 벤치", "viewpoint": { "label": "입구에서", "heading": 0 } }
  ],
  "videos": [
    { "id": "1f-sauna-v1", "type": "video", "src": "/media/1f-sauna/walk.mp4",
      "poster": "/media/1f-sauna/walk.webp", "alt": "사우나 안쪽으로 걸어 들어가는 영상" }
  ],
  "features": [],
  "connections": [
    { "targetSpaceId": "1f-shower", "label": "샤워 공간으로",
      "transitionVideo": "/media/1f-sauna/to-shower.mp4",
      "sourceMediaId": "1f-sauna-p1", "hotspotX": 72, "hotspotY": 48 }
  ]
}
```

- 공간 번호는 층의 `spaceIds` 순서를 따릅니다.
- `viewpoint.heading`은 같은 공간 사진들의 방향 관계가 확인된 경우에만 넣습니다. 두 장 이상에 값이 있으면 좌우 시점 전환 버튼이 생깁니다.
- 영상은 음소거 자동 재생(동작 줄이기 설정 시 자동 재생 안 함)이며 재생·소리를 직접 조절할 수 있습니다. `preload="metadata"`라서 본편은 선택했을 때만 받습니다.
- `transitionVideo`가 있으면 이동할 때 그 영상을 재생한 뒤 다음 공간으로 넘어갑니다. 없으면 부드러운 전환만 적용됩니다.

### 이미지 준비

- 사진은 WebP 또는 AVIF, 가로 1600px 이하를 권장합니다. 반응형이 필요하면 `srcSet`을 함께 넣습니다.
- 영상에는 반드시 `poster`를 지정합니다.
- 사진이 없는 공간은 건축 모형의 해당 위치를 확대한 화면이 대신 보입니다.

## 디자인 토큰

`src/styles.css` 맨 위 `:root`에서 색을 바꿉니다. 브랜드 컬러가 정해지면 이 블록만 교체합니다.

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--bg` | `#F8F7F2` | 배경 |
| `--ink` | `#252525` | 본문·선 |
| `--blue` | `#2546E8` | 현재 층, 핫스팟, 주 버튼 |
| `--orange` | `#FF7449` | 선택된 공간, 이동 핫스팟 |
| `--lime` | `#DDE89A` | 호버, 투어 진입 |

서체는 Pretendard(한글)와 Space Grotesk(영문·숫자)를 npm 패키지로 자체 호스팅합니다.

## 배포 (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- 해시 라우팅을 쓰므로 별도 리다이렉트 설정이 필요 없습니다.
- 고화질 사진·영상을 R2에 둘 경우 환경 변수 `VITE_MEDIA_BASE`에 R2 공개 주소를 넣습니다. `/media/...`로 적힌 경로가 그 주소 아래로 바뀝니다. 전체 URL을 직접 적어도 됩니다.

## 확인이 필요한 임시 데이터

아래 항목은 건축 이미지만 보고 넣은 임시 값입니다. 실제 자료가 확보되면 `tour.json`만 수정합니다.

- **공간 이름·분류**: 지시서 7항의 이미지 기반 추정 분류를 그대로 사용했습니다. 시설 명칭, 사우나 종류, 온도, 이용 규칙은 넣지 않았습니다.
- **핫스팟 좌표**: 이미지에서 눈으로 잡은 위치입니다. 에디터에서 끌어서 조정합니다.
- **2F 공간 대응**: 개별 사우나 공간 A(파란 타일 방), B(돌이 보이는 목재 방), 수공간(냉탕 형태), 테라스(왼쪽 계단식 벤치), 기타 휴식 공간(초록 조명 방)으로 배치했습니다.
- **이어지는 공간**: 이미지상 맞닿아 보이는 8개 연결만 `"provisional": true`로 넣었습니다 (1F 데크↔수공간, 데크↔정원, 3F 라운지↔바, 라운지↔테라스). 연결이 없는 공간도 같은 층 이전/다음 이동과 미니맵으로 옮겨 다닐 수 있습니다.
- **가이드 투어 순서**: 1F 라커 → 샤워 → 사우나 → B1 → 1F 바깥 → 2F → 3F의 임시 순서입니다.
- **층 소개 문구**: 이미지에서 보이는 내용 또는 지시서 예시 문구만 사용했습니다.
- **3F 이미지**: 원본 스크린샷 오른쪽 위의 페이지 표시(9/10)를 배경색으로 덮었습니다. 건축 부분은 손대지 않았습니다.
