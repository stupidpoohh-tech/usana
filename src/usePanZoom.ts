import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

/* 확대·이동 공용 훅. 건축 모형과 공간 뷰어가 함께 쓴다.
 * 좌표는 콘텐츠 상자(w×h) 기준 px이고, transform: translate(tx,ty) scale(s) 로 적용한다.
 */
export interface View {
  s: number;
  tx: number;
  ty: number;
}

/**
 * w,h: 화면에 보이는 영역 크기. cw,ch: 확대 1배일 때 콘텐츠 크기(기본은 영역과 같음).
 * 콘텐츠가 영역보다 작으면 가운데에 두고, 크면 가장자리가 비지 않게 이동 범위를 제한한다.
 */
export function usePanZoom(w: number, h: number, maxS = 4, cw = w, ch = h, minS = 1) {
  const [t, setT] = useState<View>({ s: 1, tx: 0, ty: 0 });
  const [animating, setAnimating] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ start: { x: number; y: number }; moved: boolean; pinch?: { d: number; s: number } } | null>(null);
  const suppressClick = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;
  const animTimer = useRef<number>(undefined);

  const clamp = useCallback(
    (s: number, tx: number, ty: number): View => {
      s = Math.min(maxS, Math.max(minS, s));
      const fit = (v: number, view: number, size: number) => (size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, v)));
      return { s, tx: fit(tx, w, cw * s), ty: fit(ty, h, ch * s) };
    },
    [w, h, cw, ch, maxS, minS],
  );

  const apply = useCallback(
    (v: View, animate = false) => {
      if (animate) {
        setAnimating(true);
        window.clearTimeout(animTimer.current);
        animTimer.current = window.setTimeout(() => setAnimating(false), 650);
      } else setAnimating(false);
      setT(clamp(v.s, v.tx, v.ty));
    },
    [clamp],
  );

  const zoomAt = useCallback(
    (factor: number, px: number, py: number, animate = false) => {
      const { s, tx, ty } = tRef.current;
      const ns = Math.min(maxS, Math.max(minS, s * factor));
      const k = ns / s;
      apply({ s: ns, tx: px - (px - tx) * k, ty: py - (py - ty) * k }, animate);
    },
    [apply, maxS],
  );

  /** 이미지 기준 % 좌표를 화면 가운데로 가져오며 확대 */
  const focusOn = useCallback(
    (xPct: number, yPct: number, zoom: number, animate = true) => {
      const s = Math.min(maxS, Math.max(minS, zoom));
      apply({ s, tx: w / 2 - (xPct / 100) * cw * s, ty: h / 2 - (yPct / 100) * ch * s }, animate);
    },
    [apply, w, h, cw, ch, maxS, minS],
  );

  useEffect(() => setT((p) => clamp(p.s, p.tx, p.ty)), [clamp]);

  // 트랙패드 핀치(ctrl+wheel)만 확대로 쓰고, 일반 스크롤은 막지 않는다
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = node.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const local = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const handlers = {
    onPointerDown(e: RPointerEvent<HTMLDivElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pointers.current.size === 0) suppressClick.current = false;
      pointers.current.set(e.pointerId, local(e));
      if (pointers.current.size === 1) gesture.current = { start: local(e), moved: false };
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        gesture.current = { start: a, moved: true, pinch: { d: Math.hypot(a.x - b.x, a.y - b.y), s: tRef.current.s } };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    onPointerMove(e: RPointerEvent<HTMLDivElement>) {
      const prev = pointers.current.get(e.pointerId);
      if (!prev || !gesture.current) return;
      const p = local(e);
      pointers.current.set(e.pointerId, p);
      const g = gesture.current;
      if (g.pinch && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt((g.pinch.s * d) / g.pinch.d / tRef.current.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      if (cw * tRef.current.s <= w + 1 && ch * tRef.current.s <= h + 1) return;
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > 6) {
        g.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (g.moved) {
        const { s, tx, ty } = tRef.current;
        apply({ s, tx: tx + p.x - prev.x, ty: ty + p.y - prev.y });
      }
    },
    onPointerUp(e: RPointerEvent<HTMLDivElement>) {
      pointers.current.delete(e.pointerId);
      if (gesture.current?.moved) suppressClick.current = true;
      if (pointers.current.size === 0) gesture.current = null;
      else if (pointers.current.size === 1) {
        const [only] = [...pointers.current.values()];
        gesture.current = { start: only, moved: true };
      }
    },
    onPointerCancel(e: RPointerEvent<HTMLDivElement>) {
      pointers.current.delete(e.pointerId);
      gesture.current = null;
    },
    onDoubleClick(e: React.MouseEvent<HTMLDivElement>) {
      if ((e.target as HTMLElement).closest('button')) return;
      const p = local(e);
      if (tRef.current.s > minS * 1.6) apply({ s: minS, tx: 0, ty: 0 }, true);
      else zoomAt(2, p.x, p.y, true);
    },
  };

  return {
    ...t,
    view: t,
    animating,
    el,
    handlers,
    onClickCapture(e: React.MouseEvent) {
      if (suppressClick.current) {
        suppressClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    zoomBy: (f: number) => zoomAt(f, w / 2, h / 2, true),
    reset: () => apply({ s: minS, tx: 0, ty: 0 }, true),
    /** 지금 보이는 화면 중앙이 콘텐츠의 어디(%)인지 */
    center: () => ({ x: ((w / 2 - tRef.current.tx) / (cw * tRef.current.s)) * 100, y: ((h / 2 - tRef.current.ty) / (ch * tRef.current.s)) * 100 }),
    focusOn,
    setView: apply,
  };
}
