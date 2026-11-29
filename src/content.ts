import raw from './data/tour.json';

/* ───────────── 데이터 타입 ─────────────
 * 콘텐츠는 src/data/tour.json 하나로 관리한다.
 * UI 컴포넌트를 수정하지 않고 이 파일만 바꿔서 층·공간·미디어·투어를 추가한다.
 */

export type Category = 'sauna' | 'water' | 'shower' | 'locker' | 'outdoor' | 'rest' | 'etc';

export interface Viewpoint {
  /** 예: "입구에서", "창가 쪽" */
  label?: string;
  /** 같은 공간 안에서 바라보는 방향(도). 사진 간 방향 관계가 확인된 경우에만 넣는다. */
  heading?: number;
}

export interface Media {
  id: string;
  type: 'image' | 'video';
  src: string;
  /** 반응형 이미지용 srcset (선택) */
  srcSet?: string;
  poster?: string;
  alt: string;
  caption?: string;
  viewpoint?: Viewpoint;
}

export interface Connection {
  targetSpaceId: string;
  label?: string;
  /** 두 공간 사이를 걸어가는 영상 (선택) */
  transitionVideo?: string;
  /** 이 미디어 위에 이동 핫스팟을 띄운다 (선택) */
  sourceMediaId?: string;
  hotspotX?: number;
  hotspotY?: number;
  /** 건축 이미지상 인접해 보이지만 실제 동선 확인 전인 연결 */
  provisional?: boolean;
}

export interface Space {
  id: string;
  floorId: string;
  name: string;
  category: Category;
  description: string;
  /** 건축 이미지 가로 기준 % */
  hotspotX: number;
  /** 건축 이미지 세로 기준 % */
  hotspotY: number;
  coverImage?: string;
  photos: Media[];
  videos: Media[];
  features: string[];
  connections: Connection[];
}

export interface Floor {
  id: string;
  label: string;
  name: string;
  image: string;
  imageSmall?: string;
  imageWidth: number;
  imageHeight: number;
  description: string;
  spaceIds: string[];
  /** 이 층을 안내하는 캐릭터 (공식 대응 관계 확인 전 임시) */
  hostId?: string;
}

export interface Character {
  id: string;
  /** 대체 텍스트용 이름. 공식 캐릭터 이름이 확인되면 교체 */
  label: string;
  image: string;
  color: string;
}

export interface Tour {
  id: string;
  title: string;
  description: string;
  spaceIds: string[];
  /** spaceId → 해당 단계에서 보여줄 한 줄 (선택) */
  stepNotes?: Record<string, string>;
  /** 투어에 동행하는 캐릭터 */
  hostId?: string;
}

export interface Copy {
  brandTitle: string;
  welcome: string;
  welcomeSub: string;
  spaceFallback: string;
  mediaPending: string;
  tourCta: string;
  tourCtaSub: string;
  journeyUp: string;
  journeyDown: string;
  journeySame: string;
  journeyLast: string;
  tourDone: string;
  tourDoneSub: string;
  place: string;
  address: string;
  instagram: string;
  loading: string;
  notFound: string;
  imageError: string;
}

export interface Content {
  version: number;
  defaultFloorId: string;
  copy: Copy;
  characters: Character[];
  lineupImage?: string;
  floors: Floor[];
  spaces: Space[];
  tours: Tour[];
}

export const DRAFT_KEY = 'usana-editor-draft';

/** 개발 환경에서는 에디터 초안(localStorage)이 있으면 그것을 우선 사용한다. */
export function loadContent(): { content: Content; isDraft: boolean } {
  if (import.meta.env.DEV) {
    try {
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) return { content: JSON.parse(draft) as Content, isDraft: true };
    } catch {
      /* 초안 없음 */
    }
  }
  return { content: raw as Content, isDraft: false };
}

export const CATEGORY_LABEL: Record<Category, string> = {
  sauna: '사우나',
  water: '물',
  shower: '샤워',
  locker: '라커',
  outdoor: '바깥',
  rest: '쉼',
  etc: '기타',
};

export function makeIndex(content: Content) {
  const spaceById = new Map(content.spaces.map((s) => [s.id, s]));
  const floorById = new Map(content.floors.map((f) => [f.id, f]));
  const spacesOf = (floorId: string) =>
    (floorById.get(floorId)?.spaceIds ?? []).map((id) => spaceById.get(id)).filter(Boolean) as Space[];
  const numberOf = (space: Space) => (floorById.get(space.floorId)?.spaceIds.indexOf(space.id) ?? 0) + 1;
  const characterById = new Map((content.characters ?? []).map((c) => [c.id, c]));
  const hostOf = (floorId?: string) => characterById.get(floorById.get(floorId ?? '')?.hostId ?? '') ?? content.characters?.[0];
  return { spaceById, floorById, spacesOf, numberOf, characterById, hostOf };
}

export type ContentIndex = ReturnType<typeof makeIndex>;

export function mediaOf(space: Space): Media[] {
  return [...space.videos.filter((v) => v.src), ...space.photos.filter((p) => p.src)];
}

/**
 * 미디어 경로 해석. VITE_MEDIA_BASE(예: Cloudflare R2 공개 URL)가 있으면
 * "/media/..." 로 시작하는 경로를 그 주소 아래로 돌린다. 절대 URL은 그대로 둔다.
 */
const MEDIA_BASE = (import.meta.env.VITE_MEDIA_BASE as string | undefined)?.replace(/\/$/, '');
export function asset(src?: string): string | undefined {
  if (!src) return src;
  if (MEDIA_BASE && src.startsWith('/media/')) return MEDIA_BASE + src.slice('/media'.length);
  return src;
}
