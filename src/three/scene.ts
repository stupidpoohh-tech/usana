/* 3D PoC 장면 설정.
 * 좌표 단위는 미터. 원점은 '멍때리는 방' 실내 바닥의 안쪽 왼쪽 모서리.
 *   x: 오른쪽(리셉션 방향) / y: 위 / z: 앞(통창·테라스·마당 방향)
 * 치수는 렌더링을 보고 추정한 값이다. 원본 GLB를 받으면 model을 바꾸고,
 * 시점은 GLB 안의 빈 노드(VP_<id>, LOOK_<id>)로 덮어쓸 수 있다.
 */
export type Vec3 = [number, number, number];

export type ModelSource =
  | { type: 'procedural' }
  | { type: 'glb'; url: string; scale?: number; position?: Vec3; rotationY?: number };

/** 원본 모델을 받으면 여기만 바꾼다. 예: { type: 'glb', url: '/models/usana-1f.glb' } */
export const MODEL: ModelSource = { type: 'procedural' };

export type Zone = 'outside' | 'room' | 'terrace';

export interface ViewPoint {
  id: string;
  label: string;
  /** orbit: 건물 모형을 바깥에서 돌려보기 / inside: 그 자리에 서서 둘러보기 */
  mode: 'orbit' | 'inside';
  zone: Zone;
  position: Vec3;
  target: Vec3;
}

export const DIM = {
  roomW: 4.4,
  roomD: 3.2,
  roomH: 2.5,
  wall: 0.2,
  terraceD: 2.3,
  gardenY: -0.9,
  eye: 1.6,
};

export const VIEWS: ViewPoint[] = [
  { id: 'overview', label: '건물 전체', mode: 'orbit', zone: 'outside', position: [10.5, 8.2, 12.5], target: [3.4, 0.3, 2.8] },
  { id: 'room', label: '멍때리는 방', mode: 'inside', zone: 'room', position: [3.7, DIM.eye, 2.7], target: [1.2, 1.05, 0.5] },
  { id: 'stove', label: '스토브 앞', mode: 'inside', zone: 'room', position: [1.9, 1.5, 1.95], target: [0.7, 0.95, 0.55] },
  { id: 'bench', label: '벤치에 앉기', mode: 'inside', zone: 'room', position: [2.9, 1.72, 0.32], target: [2.0, 1.25, 3.3] },
  { id: 'terrace', label: '외기욕 테라스', mode: 'inside', zone: 'terrace', position: [1.3, DIM.eye, 5.0], target: [2.8, 1.25, 1.6] },
  { id: 'garden', label: '테라스에서 마당 보기', mode: 'inside', zone: 'terrace', position: [3.3, DIM.eye, 3.9], target: [1.6, 1.3, 10] },
];

export const viewById = (id: string) => VIEWS.find((v) => v.id === id) ?? VIEWS[0];

/** 장면 안의 이동·안내 지점. 누르면 해당 시점으로 카메라가 실제로 이동한다. */
export interface Marker {
  id: string;
  label: string;
  position: Vec3;
  /** 이 구역에 있을 때만 보인다 */
  zones: Zone[];
  goTo: string;
  kind: 'move' | 'look';
}

export const MARKERS: Marker[] = [
  { id: 'm-room', label: '멍때리는 방 들어가기', position: [2.2, 3.1, 1.6], zones: ['outside'], goTo: 'room', kind: 'move' },
  { id: 'm-terrace', label: '외기욕 테라스', position: [2.2, 1.6, 4.5], zones: ['outside'], goTo: 'terrace', kind: 'move' },
  { id: 'm-door-out', label: '테라스로 나가기', position: [3.55, 1.35, 3.25], zones: ['room'], goTo: 'terrace', kind: 'move' },
  { id: 'm-stove', label: '사우나 스톤', position: [0.7, 1.25, 0.55], zones: ['room'], goTo: 'stove', kind: 'look' },
  { id: 'm-bench', label: '벤치에 앉기', position: [3.1, 1.25, 0.3], zones: ['room'], goTo: 'bench', kind: 'look' },
  { id: 'm-door-in', label: '방으로 들어가기', position: [3.55, 1.35, 3.45], zones: ['terrace'], goTo: 'room', kind: 'move' },
  { id: 'm-garden', label: '마당 쪽 보기', position: [2.2, 1.2, 5.6], zones: ['terrace'], goTo: 'garden', kind: 'look' },
];

/** 바닥을 눌러 걸어갈 수 있는 범위 */
export const WALK: Record<'room' | 'terrace', { x: [number, number]; z: [number, number] }> = {
  room: { x: [0.45, DIM.roomW - 0.35], z: [1.25, DIM.roomD - 0.3] },
  terrace: { x: [0.3, DIM.roomW - 0.3], z: [DIM.roomD + DIM.wall + 0.3, DIM.roomD + DIM.wall + DIM.terraceD - 0.3] },
};

export function zoneAt(z: number): 'room' | 'terrace' {
  return z > DIM.roomD + DIM.wall / 2 ? 'terrace' : 'room';
}
