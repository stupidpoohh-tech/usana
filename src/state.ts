import { useSyncExternalStore } from 'react';
import type { TransitionType } from './content';

/* 방문자 한 사람의 브라우저 안에서만 쓰는 작은 상태.
 * 로그인·서버 없이 sessionStorage에 보관하고, 막혀 있으면 메모리로만 유지한다.
 */
export interface Session {
  /** 럭키 드로우로 뽑은 가상 번호 */
  lucky?: number;
  /** 이용 안내 필터 */
  mode: 'weekday' | 'weekend';
  /** 투어 중 다른 공간으로 벗어났을 때 돌아갈 단계 */
  tourResume?: { tourId: string; step: number };
  hotspotsHidden?: boolean;
}

const KEY = 'usana-session';
let state: Session = read();
const listeners = new Set<() => void>();

function read(): Session {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return { mode: 'weekday', ...JSON.parse(raw) };
  } catch {
    /* 저장소 사용 불가 */
  }
  return { mode: 'weekday' };
}

export function setSession(patch: Partial<Session>) {
  state = { ...state, ...patch };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 메모리로만 유지 */
  }
  listeners.forEach((l) => l());
}

export function useSession(): Session {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/* 화면 전환 의도. 다음 화면이 마운트될 때 한 번 읽어 진입 연출을 고른다. */
export type Intent =
  | { kind: 'enter'; spaceId: string }
  | { kind: 'move'; type: TransitionType; dir: number; mediaId?: string }
  | { kind: 'return'; spaceId: string };

let intent: Intent | null = null;
export function setIntent(i: Intent | null) {
  intent = i;
}
export function takeIntent(): Intent | null {
  const i = intent;
  intent = null;
  return i;
}
