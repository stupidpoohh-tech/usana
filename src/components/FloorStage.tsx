import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus, Maximize2 } from 'lucide-react';
import type { ContentIndex, Floor, Space } from '../content';
import { asset } from '../content';
import { useFitBox } from '../hooks';
import { FloorCrop } from './FloorCrop';

interface Props {
  floor: Floor;
  index: ContentIndex;
  direction: number;
  selectedId?: string;
  highlightId?: string;
  canHover: boolean;
  enteringId?: string;
  loadingText: string;
  errorText: string;
  onHover: (id?: string) => void;
  onHotspot: (space: Space) => void;
  onEntered: (space: Space) => void;
}

export function FloorStage(props: Props) {
  const { floor, direction } = props;
  const reduce = useReducedMotion();
  const dist = reduce ? 0 : 56;

  return (
    <div className="stage">
      <AnimatePresence custom={direction} initial={false} mode="popLayout">
        <motion.div
          key={floor.id}
          className="stage-layer"
          custom={direction}
          variants={{
            enter: (d: number) => ({ opacity: 0, y: d >= 0 ? -dist : dist }),
            center: { opacity: 1, y: 0 },
            exit: (d: number) => ({ opacity: 0, y: d >= 0 ? dist : -dist }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: reduce ? 0.15 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <FloorCanvas {...props} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function FloorCanvas({
  floor, index, selectedId, highlightId, canHover, enteringId, loadingText, errorText, onHover, onHotspot, onEntered,
}: Props) {
  const [imgState, setImgState] = useState<'loading' | 'ready' | 'error'>('loading');
  const outer = useRef<HTMLDivElement>(null);
  const box = useFitBox(outer, floor.imageWidth / floor.imageHeight);
  const pz = usePanZoom(box.w, box.h);
  const reduce = useReducedMotion();
  const spaces = index.spacesOf(floor.id);
  const entering = enteringId ? index.spaceById.get(enteringId) : undefined;

  // 공간으로 들어갈 때: 핫스팟 쪽으로 다가가며 흐려진다
  useEffect(() => {
    if (entering && reduce) onEntered(entering);
  }, [entering, reduce, onEntered]);

  return (
    <div className="stage-fit" ref={outer}>
    <div
      ref={pz.el}
      className="stage-box"
      style={{ width: box.w, height: box.h, touchAction: pz.s > 1.01 ? 'none' : 'pan-y' }}
      {...pz.handlers}
    >
      <motion.div
        className="stage-entry"
        style={{ transformOrigin: entering ? `${entering.hotspotX}% ${entering.hotspotY}%` : '50% 50%' }}
        animate={
          entering && !reduce
            ? {
                scale: 2.6,
                x: (0.5 - entering.hotspotX / 100) * box.w,
                y: (0.5 - entering.hotspotY / 100) * box.h,
                opacity: 0,
              }
            : { scale: 1, x: 0, y: 0, opacity: 1 }
        }
        transition={{ duration: 0.5, ease: [0.55, 0, 0.75, 0.2], opacity: { duration: 0.5, ease: 'easeIn' } }}
        onAnimationComplete={() => entering && !reduce && onEntered(entering)}
      >
        <div className="stage-content" style={{ transform: `translate(${pz.tx}px, ${pz.ty}px) scale(${pz.s})` }} onClickCapture={pz.onClickCapture}>
          <img
            className="stage-img"
            src={floor.image}
            srcSet={floor.imageSmall ? `${floor.imageSmall} 720w, ${floor.image} ${floor.imageWidth}w` : undefined}
            sizes="(max-width: 760px) 100vw, 70vw"
            width={floor.imageWidth}
            height={floor.imageHeight}
            alt={`${floor.label} ${floor.name} 건축 아이소메트릭 모형`}
            draggable={false}
            ref={(el) => {
              if (el?.complete && el.naturalWidth && imgState === 'loading') setImgState('ready');
            }}
            onLoad={() => setImgState('ready')}
            onError={() => setImgState('error')}
          />
          {spaces.map((space) => {
            const n = index.numberOf(space);
            const active = space.id === selectedId;
            const lit = space.id === highlightId;
            return (
              <div
                key={space.id}
                className={`hotspot-anchor ${active ? 'is-active' : ''} ${lit ? 'is-lit' : ''}`}
                style={{ left: `${space.hotspotX}%`, top: `${space.hotspotY}%`, transform: `scale(${1 / pz.s})` }}
              >
                <button
                  type="button"
                  className="hotspot"
                  aria-label={`${n}. ${space.name}`}
                  aria-pressed={active}
                  onMouseEnter={() => canHover && onHover(space.id)}
                  onMouseLeave={() => canHover && onHover(undefined)}
                  onFocus={() => onHover(space.id)}
                  onBlur={() => onHover(undefined)}
                  onClick={() => onHotspot(space)}
                >
                  {String(n).padStart(2, '0')}
                </button>
                {canHover && lit && !enteringId && <HoverCard space={space} floor={floor} n={n} />}
              </div>
            );
          })}
        </div>
      </motion.div>

      {imgState !== 'ready' && (
        <div className={`stage-status ${imgState}`} role="status">
          {index.hostOf(floor.id) && <img src={index.hostOf(floor.id)!.image} alt="" />}
          <span>{imgState === 'error' ? errorText : loadingText}</span>
        </div>
      )}

      <div className="zoom-ctl" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label="확대" onClick={() => pz.zoomBy(1.5)} disabled={pz.s >= MAX_S - 0.01}>
          <Plus size={16} />
        </button>
        <button type="button" aria-label="축소" onClick={() => pz.zoomBy(1 / 1.5)} disabled={pz.s <= 1.01}>
          <Minus size={16} />
        </button>
        {pz.s > 1.01 && (
          <button type="button" aria-label="전체 보기" onClick={pz.reset}>
            <Maximize2 size={14} />
          </button>
        )}
      </div>
    </div>
    </div>
  );
}

function HoverCard({ space, floor, n }: { space: Space; floor: Floor; n: number }) {
  const cover = space.coverImage || space.photos.find((p) => p.src)?.src || space.videos.find((v) => v.poster)?.poster;
  const flipY = space.hotspotY < 38;
  const alignX = space.hotspotX > 72 ? 'right' : space.hotspotX < 22 ? 'left' : 'center';
  return (
    <motion.div
      className={`hover-card ${flipY ? 'below' : 'above'} align-${alignX}`}
      initial={{ opacity: 0, y: flipY ? -6 : 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      role="tooltip"
    >
      <div className="hover-card-media">
        {cover ? <img src={asset(cover)} alt="" /> : <FloorCrop floor={floor} x={space.hotspotX} y={space.hotspotY} zoom={3.2} />}
      </div>
      <div className="hover-card-body">
        <span className="code">
          {floor.label}·{String(n).padStart(2, '0')}
        </span>
        <strong>{space.name}</strong>
        {space.description && <p>{space.description}</p>}
      </div>
    </motion.div>
  );
}

/* ───────── 확대·이동 ───────── */
const MAX_S = 4;

function usePanZoom(w: number, h: number) {
  const [t, setT] = useState({ s: 1, tx: 0, ty: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ start: { x: number; y: number }; moved: boolean; pinch?: { d: number; s: number } } | null>(null);
  const suppressClick = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const clamp = useCallback(
    (s: number, tx: number, ty: number) => {
      s = Math.min(MAX_S, Math.max(1, s));
      return { s, tx: Math.min(0, Math.max(w - w * s, tx)), ty: Math.min(0, Math.max(h - h * s, ty)) };
    },
    [w, h],
  );

  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      const { s, tx, ty } = tRef.current;
      const ns = Math.min(MAX_S, Math.max(1, s * factor));
      const k = ns / s;
      setT(clamp(ns, px - (px - tx) * k, py - (py - ty) * k));
    },
    [clamp],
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
        const target = (g.pinch.s * d) / g.pinch.d;
        zoomAt(target / tRef.current.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      if (tRef.current.s <= 1.01) return;
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > 6) {
        g.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (g.moved) {
        const { s, tx, ty } = tRef.current;
        setT(clamp(s, tx + p.x - prev.x, ty + p.y - prev.y));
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
      if (tRef.current.s > 1.01) setT({ s: 1, tx: 0, ty: 0 });
      else zoomAt(2, p.x, p.y);
    },
  };

  return {
    ...t,
    el,
    handlers,
    onClickCapture(e: React.MouseEvent) {
      if (suppressClick.current) {
        suppressClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    zoomBy: (f: number) => zoomAt(f, w / 2, h / 2),
    reset: () => setT({ s: 1, tx: 0, ty: 0 }),
  };
}
