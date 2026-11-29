import { useEffect, useState } from 'react';

/* 해시 기반 라우팅: 정적 호스팅(Cloudflare Pages)에서 별도 설정 없이 동작하고,
 * 뒤로 가기와 링크 공유가 그대로 된다.
 *   #/b/1f            건물 · 층
 *   #/b/1f/1f-sauna   건물 · 층 · 선택된 공간
 *   #/s/1f-sauna      공간 상세
 *   #/j/basic/3       가이드 투어 3단계
 *   #/editor          핫스팟 에디터 (개발 환경 전용)
 */
export type Route =
  | { view: 'building'; floorId?: string; spaceId?: string }
  | { view: 'space'; spaceId: string }
  | { view: 'journey'; tourId: string; step: number }
  | { view: 'editor' }
  | { view: '3d' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 's':
      if (parts[1]) return { view: 'space', spaceId: parts[1] };
      break;
    case 'j':
      return { view: 'journey', tourId: parts[1] ?? 'basic', step: Math.max(0, Number(parts[2] ?? 0) || 0) };
    case 'editor':
      return { view: 'editor' };
    case '3d':
      return { view: '3d' };
    case 'b':
      return { view: 'building', floorId: parts[1], spaceId: parts[2] };
  }
  return { view: 'building' };
}

export function hrefOf(route: Route): string {
  switch (route.view) {
    case 'space':
      return `#/s/${encodeURIComponent(route.spaceId)}`;
    case 'journey':
      return `#/j/${encodeURIComponent(route.tourId)}/${route.step}`;
    case 'editor':
      return '#/editor';
    case '3d':
      return '#/3d';
    case 'building':
      return ['#/b', route.floorId, route.spaceId].filter(Boolean).map(String).join('/');
  }
}

export function go(route: Route, replace = false) {
  const href = hrefOf(route);
  if (replace) history.replaceState(null, '', href);
  else history.pushState(null, '', href);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  return route;
}
