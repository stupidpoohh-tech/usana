import raw from './data/tour.json';

/* ───────────── 데이터 타입 ─────────────
 * 콘텐츠는 src/data/tour.json 하나로 관리한다.
 * UI 컴포넌트를 수정하지 않고 이 파일만 바꿔서 층·공간·미디어·투어를 추가한다.
 * 새 필드는 모두 선택 사항이라 B1·2F·3F처럼 공식 자료가 아직 없는 층도 그대로 동작한다.
 */

export type Category = 'sauna' | 'water' | 'shower' | 'locker' | 'outdoor' | 'rest' | 'etc';
/** official: 공식 소개글로 확인 / provisional: 건축 이미지로 추정 / unverified: 명칭·용도 미확인 */
export type VerificationStatus = 'official' | 'provisional' | 'unverified';
export type TransitionType = 'door' | 'walk' | 'stairs-up' | 'stairs-down' | 'map';
export type ExperienceType = 'lucky-draw' | 'loyly' | 'fruit-bath' | 'outdoor-rest' | 'window-view';

export interface MediaViewpoint {
  label?: string;
  /** 사진 간 방향 관계가 확인된 경우에만 넣는다 */
  heading?: number;
}

export interface Media {
  id: string;
  type: 'image' | 'video';
  src: string;
  srcSet?: string;
  /** 원본 픽셀 크기. 있으면 로딩 전에 비율을 잡는다 */
  width?: number;
  height?: number;
  poster?: string;
  alt: string;
  caption?: string;
  viewpoint?: MediaViewpoint;
}

/** 공간 안의 시점. 미디어 하나를 특정 확대·중심으로 보여준다 */
export interface Viewpoint {
  id: string;
  label: string;
  mediaId: string;
  initialZoom?: number;
  focusX?: number;
  focusY?: number;
  heading?: number;
}

export interface DiscoverPoint {
  id: string;
  label: string;
  description: string;
  sourceMediaId: string;
  hotspotX: number;
  hotspotY: number;
  focusZoom?: number;
  detailMediaId?: string;
}

export interface ExperiencePoint {
  id: string;
  type: ExperienceType;
  label: string;
  description: string;
  sourceMediaId: string;
  hotspotX: number;
  hotspotY: number;
  focusZoom?: number;
  configuration?: Record<string, unknown>;
}

export interface UsageGuide {
  title?: string;
  common?: string[];
  weekday?: string[];
  weekend?: string[];
  sourceId?: string;
}

export interface Source {
  id: string;
  label: string;
  url?: string;
  publishedDate?: string;
  verifiedDate?: string | null;
}

export interface Connection {
  /** 이동할 공간. 층 전체로 이동할 때는 비우고 targetFloorId를 쓴다 */
  targetSpaceId?: string;
  targetFloorId?: string;
  label?: string;
  transitionType?: TransitionType;
  transitionVideo?: string;
  /** 이 미디어 위에 이동 핫스팟을 띄운다 */
  sourceMediaId?: string;
  /** 도착 공간에서 처음 보여줄 미디어 */
  targetMediaId?: string;
  hotspotX?: number;
  hotspotY?: number;
  verificationStatus?: VerificationStatus;
}

export interface SpaceHost {
  characterId: string;
  line?: string;
}

export interface Space {
  id: string;
  floorId: string;
  name: string;
  subtitle?: string;
  category: Category;
  description: string;
  hotspotX: number;
  hotspotY: number;
  coverImage?: string;
  photos: Media[];
  videos: Media[];
  features: string[];
  connections: Connection[];
  entranceCopy?: string;
  story?: string[];
  viewpoints?: Viewpoint[];
  discoverPoints?: DiscoverPoint[];
  experiencePoints?: ExperiencePoint[];
  usageGuide?: UsageGuide;
  sourceId?: string;
  verificationStatus?: VerificationStatus;
  host?: SpaceHost;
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
  hostId?: string;
}

export interface Character {
  id: string;
  label: string;
  image: string;
  color: string;
}

export interface TourStep {
  id: string;
  spaceId: string;
  title?: string;
  entranceCopy?: string;
  /** 이 단계에서 권하는 체험 (experiencePoints[].id) */
  suggestedExperience?: string;
  nextStepId?: string;
  /** 이 단계로 들어올 때의 이동 연출 */
  transitionType?: TransitionType;
}

export interface Tour {
  id: string;
  title: string;
  description: string;
  /** 예전 형식(공간 id 목록). steps가 있으면 steps를 우선한다 */
  spaceIds: string[];
  steps?: TourStep[];
  stepNotes?: Record<string, string>;
  hostId?: string;
}

export interface Copy {
  brandTitle: string;
  welcome: string;
  welcomeSub: string;
  tourCta: string;
  tourCtaSub: string;
  journeyUp: string;
  journeyDown: string;
  journeySame: string;
  journeyLast: string;
  tourDone: string;
  tourDoneSub: string;
  nextFloor?: string;
  modelView?: string;
  guideNote?: string;
  tourOff?: string;
  luckyNote?: string;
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
  sources?: Source[];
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
  locker: '탈의',
  outdoor: '바깥',
  rest: '쉼',
  etc: '기타',
};

export const TRANSITION_LABEL: Record<TransitionType, string> = {
  door: '문으로',
  walk: '걸어서',
  'stairs-up': '위층으로',
  'stairs-down': '아래층으로',
  map: '지도로',
};

export const EXPERIENCE_LABEL: Record<ExperienceType, string> = {
  'lucky-draw': '럭키 드로우',
  loyly: '수동 뢰윌리',
  'fruit-bath': '계절 과일탕',
  'outdoor-rest': '외기욕',
  'window-view': '멍때리기',
};

export function makeIndex(content: Content) {
  const spaceById = new Map(content.spaces.map((s) => [s.id, s]));
  const floorById = new Map(content.floors.map((f) => [f.id, f]));
  const spacesOf = (floorId: string) =>
    (floorById.get(floorId)?.spaceIds ?? []).map((id) => spaceById.get(id)).filter(Boolean) as Space[];
  const numberOf = (space: Space) => (floorById.get(space.floorId)?.spaceIds.indexOf(space.id) ?? 0) + 1;
  const characterById = new Map((content.characters ?? []).map((c) => [c.id, c]));
  const hostOf = (floorId?: string) => characterById.get(floorById.get(floorId ?? '')?.hostId ?? '') ?? content.characters?.[0];
  const sourceById = new Map((content.sources ?? []).map((s) => [s.id, s]));
  const floorOrder = (floorId?: string) => content.floors.findIndex((f) => f.id === floorId);
  return { spaceById, floorById, spacesOf, numberOf, characterById, hostOf, sourceById, floorOrder };
}

export type ContentIndex = ReturnType<typeof makeIndex>;

export function mediaOf(space: Space): Media[] {
  return [...space.photos.filter((p) => p.src), ...space.videos.filter((v) => v.src)];
}

/** 투어 단계 (예전 spaceIds 형식도 그대로 단계로 바꾼다) */
export function stepsOf(tour: Tour): TourStep[] {
  if (tour.steps?.length) return tour.steps;
  return tour.spaceIds.map((spaceId, i) => ({ id: `step-${i + 1}`, spaceId }));
}

/** 공간의 시점 목록. 지정된 시점이 없으면 미디어마다 하나씩 만든다 */
export function viewpointsOf(space: Space): Viewpoint[] {
  const media = mediaOf(space);
  if (space.viewpoints?.length) return space.viewpoints.filter((v) => media.some((m) => m.id === v.mediaId));
  return media.map((m, i) => ({ id: m.id, label: m.viewpoint?.label ?? `${i + 1}`, mediaId: m.id, heading: m.viewpoint?.heading }));
}

/** 두 공간 사이 이동 연출을 고른다 */
export function inferTransition(index: ContentIndex, fromId: string | undefined, toId: string): TransitionType {
  const a = index.spaceById.get(fromId ?? '');
  const b = index.spaceById.get(toId);
  if (!a || !b) return 'map';
  const d = index.floorOrder(b.floorId) - index.floorOrder(a.floorId);
  if (d > 0) return 'stairs-up';
  if (d < 0) return 'stairs-down';
  return 'walk';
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
export function assetSet(srcSet?: string): string | undefined {
  if (!srcSet || !MEDIA_BASE) return srcSet;
  return srcSet.replace(/\/media\//g, MEDIA_BASE + '/');
}
