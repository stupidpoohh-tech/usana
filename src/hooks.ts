import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

export const useCanHover = () => useMediaQuery('(hover: hover) and (pointer: fine)');
export const useIsMobile = () => useMediaQuery('(max-width: 760px)');

/** 컨테이너 안에 주어진 비율의 상자를 잘림 없이 최대로 맞춘 크기 */
export function useFitBox(ref: RefObject<HTMLElement | null>, ratio: number) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      const w = Math.min(width, height * ratio);
      setBox({ w: Math.floor(w), h: Math.floor(w / ratio) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, ratio]);
  return box;
}

/** 이미지·포스터 미리 받아두기 (영상 본편은 받지 않는다) */
const preloaded = new Set<string>();
export function preloadImages(srcs: (string | undefined)[]) {
  for (const src of srcs) {
    if (!src || preloaded.has(src)) continue;
    preloaded.add(src);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

/** 요소의 현재 너비·높이 */
export function useElementSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setSize((p) => (p.w === width && p.h === height ? p : { w: width, h: height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}
