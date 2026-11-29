import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUp, ArrowDown, ArrowUpRight, DoorOpen, Plus, Sparkles, ImageOff } from 'lucide-react';
import type { Connection, ContentIndex, DiscoverPoint, ExperiencePoint, Floor, Media, Space, TransitionType, Viewpoint } from '../content';
import { asset, assetSet, mediaOf } from '../content';
import { useElementSize } from '../hooks';
import { usePanZoom, type View } from '../usePanZoom';
import type { Intent } from '../state';
import { BreezeFx, FruitBathFx, LoylyFx } from './Experience';
import { FloorCrop } from './FloorCrop';

export interface ViewerHandle {
  focus: (x: number, y: number, zoom: number) => void;
  save: () => View;
  restore: (v: View) => void;
  zoomBy: (f: number) => void;
  reset: () => void;
}

export interface Leaving {
  type: TransitionType | 'return';
  x?: number;
  y?: number;
  dir?: number;
}

interface Props {
  space: Space;
  floor: Floor;
  index: ContentIndex;
  viewpoint?: Viewpoint;
  hotspotsVisible: boolean;
  activeId?: string;
  loylyRun: number;
  fxOn?: { type: ExperiencePoint['type']; x: number; y: number } | null;
  enterIntent: Intent | null;
  leaving: Leaving | null;
  wide: boolean;
  onDiscover: (p: DiscoverPoint) => void;
  onExperience: (p: ExperiencePoint) => void;
  onMove: (c: Connection) => void;
  onScale?: (s: number, min: number) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const SpaceViewer = forwardRef<ViewerHandle, Props>(function SpaceViewer(props, ref) {
  const { space, floor, viewpoint, enterIntent, leaving } = props;
  const reduce = useReducedMotion();
  const media = useMemo(() => (viewpoint ? mediaOf(space).find((m) => m.id === viewpoint.mediaId) : undefined), [space, viewpoint]);

  // 진입 연출: 어디서 왔는지에 따라 다르게 시작한다
  const initial = useMemo(() => {
    if (reduce || !enterIntent) return { opacity: 0 };
    if (enterIntent.kind === 'enter') return { opacity: 0, scale: 1.08 };
    if (enterIntent.kind === 'move') {
      switch (enterIntent.type) {
        case 'door':
          return { opacity: 0, scale: 1.12 };
        case 'walk':
          return { opacity: 0, x: (enterIntent.dir || 1) * 90 };
        case 'stairs-up':
          return { opacity: 0, y: -90 };
        case 'stairs-down':
          return { opacity: 0, y: 90 };
      }
    }
    return { opacity: 0 };
  }, [enterIntent, reduce]);

  const exit = useMemo(() => {
    if (!leaving || reduce) return { opacity: leaving ? 0 : 1 };
    switch (leaving.type) {
      case 'door':
        return { opacity: 0, transition: { duration: 0.3, delay: 0.22 } };
      case 'walk':
        return { opacity: 0, x: -(leaving.dir || 1) * 90 };
      case 'stairs-up':
        return { opacity: 0, y: 90 };
      case 'stairs-down':
        return { opacity: 0, y: -90 };
      case 'return':
        return { opacity: 0, scale: 0.9 };
      default:
        return { opacity: 0 };
    }
  }, [leaving, reduce]);

  return (
    <div className="viewer">
      <motion.div
        className="viewer-stage"
        initial={initial}
        animate={leaving ? exit : { opacity: 1, x: 0, y: 0, scale: 1 }}
        transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={viewpoint?.id ?? 'model'}
            className="viewer-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.1 : 0.45 }}
          >
            <Scene {...props} media={media} ref={ref} />
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* 건축 모형에서 들어올 때: 층 모형의 같은 자리를 확대한 화면이 서서히 사라지며 개별 렌더링으로 넘어간다 */}
      {enterIntent?.kind === 'enter' && !reduce && media && (
        <motion.div className="viewer-bridge" initial={{ opacity: 1, scale: 1 }} animate={{ opacity: 0, scale: 1.06 }} transition={{ duration: 0.42, ease: [0.4, 0, 0.2, 1] }} aria-hidden>
          <FloorCrop floor={floor} x={space.hotspotX} y={space.hotspotY} zoom={2.6} />
        </motion.div>
      )}
    </div>
  );
});

/** 실제 이미지 한 장과 그 위의 핫스팟 */
const Scene = forwardRef<ViewerHandle, Props & { media?: Media }>(function Scene(
  { space, floor, index, viewpoint, media, hotspotsVisible, activeId, loylyRun, fxOn, leaving, wide, onDiscover, onExperience, onMove, onScale },
  ref,
) {
  const outer = useRef<HTMLDivElement>(null);
  const size = useElementSize(outer);
  const modelMode = !media;
  const src = media ? media : undefined;
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(
    media?.width && media?.height ? { w: media.width, h: media.height } : modelMode ? { w: floor.imageWidth, h: floor.imageHeight } : null,
  );
  const [failed, setFailed] = useState(false);
  const ratio = natural ? natural.w / natural.h : 16 / 10;

  // 확대 1배 = 화면 안에 전부 보이는 크기
  const cw = size.w && size.h ? Math.min(size.w, size.h * ratio) : 0;
  const ch = cw / ratio;
  // 기본 배율: 넓은 화면은 전부 보이게, 좁은 화면은 빈칸 없이 채우게
  const cover = cw && ch ? Math.max(size.w / cw, size.h / ch) : 1;
  const base = modelMode ? Math.max(cover, 1.8) : wide ? (cover <= 1.4 ? cover : 1) : Math.min(cover, 2.4);
  const minS = Math.min(1, base);
  // 화면 1px에 원본 1px 정도까지만 확대 (기기 픽셀 비율 고려)
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const maxSharp = natural && cw ? Math.max(base * 1.25, (natural.w / cw / dpr) * 1.6) : 2;
  const pz = usePanZoom(size.w, size.h, 5, cw, ch, minS);

  // 시점 초기 위치
  const ready = cw > 0;
  const initKey = `${viewpoint?.id ?? 'model'}-${Math.round(size.w)}x${Math.round(size.h)}-${ratio.toFixed(3)}`;
  const lastInit = useRef('');
  useLayoutEffect(() => {
    if (!ready || lastInit.current === initKey) return;
    lastInit.current = initKey;
    const fx = modelMode ? space.hotspotX : viewpoint?.focusX ?? 50;
    const fy = modelMode ? space.hotspotY : viewpoint?.focusY ?? 50;
    pz.focusOn(fx, fy, viewpoint?.initialZoom ?? base, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, initKey]);

  useEffect(() => onScale?.(pz.s, minS), [pz.s, minS, onScale]);

  // 문으로 나갈 때는 문 쪽으로 다가간다
  useEffect(() => {
    if (leaving?.type === 'door' && typeof leaving.x === 'number') pz.focusOn(leaving.x, leaving.y ?? 50, pz.s * 1.8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  useImperativeHandle(
    ref,
    () => ({
      // 원본 해상도를 넘겨 흐려지지 않도록 확대를 제한한다
      focus: (x, y, zoom) => pz.focusOn(x, y, Math.max(base * 1.25, Math.min(zoom, maxSharp))),
      save: () => pz.view,
      restore: (v) => pz.setView(v, true),
      zoomBy: (f) => pz.zoomBy(f),
      reset: () => {
        const fx = modelMode ? space.hotspotX : viewpoint?.focusX ?? 50;
        const fy = modelMode ? space.hotspotY : viewpoint?.focusY ?? 50;
        pz.focusOn(fx, fy, viewpoint?.initialZoom ?? base);
      },
    }),
    [pz, base, modelMode, space, viewpoint],
  );

  const mid = media?.id;
  const moves = modelMode ? [] : space.connections.filter((c) => c.sourceMediaId === mid && typeof c.hotspotX === 'number');
  const discovers = modelMode ? [] : (space.discoverPoints ?? []).filter((p) => p.sourceMediaId === mid);
  const experiences = modelMode ? [] : (space.experiencePoints ?? []).filter((p) => p.sourceMediaId === mid);
  const inv = 1 / pz.s;
  // 화면 밖으로 잘리지 않게, 보이는 영역 가장자리 안쪽으로 끌어와 방향만 알려준다
  const edge = (x: number, y: number, room = 120) => {
    const sx = pz.tx + (x / 100) * cw * pz.s;
    const sy = pz.ty + (y / 100) * ch * pz.s;
    const side = sx < room ? 'left' : sx > size.w - 58 - room ? 'right' : 'mid';
    const cx = Math.min(size.w - 58, Math.max(14, sx));
    const cy = Math.min(size.h - 30, Math.max(30, sy));
    return { side, left: `${((cx - pz.tx) / (cw * pz.s)) * 100}%`, top: `${((cy - pz.ty) / (ch * pz.s)) * 100}%` };
  };

  return (
    <div className="scene" ref={outer}>
      <div
        ref={pz.el}
        className="scene-pan"
        style={{ touchAction: cw * pz.s > size.w + 1 || ch * pz.s > size.h + 1 ? 'none' : 'pan-y' }}
        {...pz.handlers}
      >
        {ready && (
          <div
            className={`scene-content ${pz.animating ? 'is-animating' : ''}`}
            style={{ width: cw, height: ch, transform: `translate(${pz.tx}px, ${pz.ty}px) scale(${pz.s})` }}
            onClickCapture={pz.onClickCapture}
          >
            {modelMode ? (
              <img className="scene-img" src={floor.image} srcSet={floor.imageSmall ? `${floor.imageSmall} 720w, ${floor.image} ${floor.imageWidth}w` : undefined} sizes="100vw" alt={`${floor.label} 건축 모형에서 본 ${space.name}`} draggable={false} />
            ) : failed ? (
              <div className="scene-failed">
                <ImageOff size={28} />
                <span>이미지를 불러오지 못했습니다.</span>
              </div>
            ) : src?.type === 'video' ? (
              <video
                className="scene-img"
                src={asset(src.src)}
                poster={asset(src.poster)}
                muted
                playsInline
                loop
                autoPlay
                preload="metadata"
                aria-label={src.alt}
                onLoadedMetadata={(e) => setNatural({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
                onError={() => setFailed(true)}
              />
            ) : (
              <img
                className="scene-img"
                src={asset(src?.src)}
                srcSet={assetSet(src?.srcSet)}
                sizes="(max-width: 760px) 200vw, 120vw"
                alt={src?.alt ?? ''}
                draggable={false}
                onLoad={(e) => !natural && setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setFailed(true)}
              />
            )}

            {modelMode &&
              index.spacesOf(floor.id).map((s) => (
                <span key={s.id} className={`model-pin ${s.id === space.id ? 'is-here' : ''}`} style={{ left: `${s.hotspotX}%`, top: `${s.hotspotY}%`, transform: `translate(-50%, -50%) scale(${inv})` }}>
                  {s.id === space.id ? '' : index.numberOf(s)}
                </span>
              ))}

            {fxOn?.type === 'fruit-bath' && <FruitBathFx x={fxOn.x} y={fxOn.y} />}
            {fxOn?.type === 'outdoor-rest' && <BreezeFx x={fxOn.x} y={fxOn.y} />}
            {experiences
              .filter((p) => p.type === 'loyly')
              .map((p) => (
                <LoylyFx key={p.id} x={p.hotspotX} y={p.hotspotY} run={loylyRun} />
              ))}

            <AnimatePresence>
              {hotspotsVisible && !leaving && (
                <motion.div className="hs-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, delay: 0.35 }}>
                  {discovers.map((p) => (
                    <div key={p.id} className={`hs-anchor ${activeId === p.id ? 'is-active' : ''}`} style={{ left: `${p.hotspotX}%`, top: `${p.hotspotY}%`, transform: `scale(${inv})` }}>
                      <button type="button" className="hs hs-discover" aria-label={`${p.label} 살펴보기`} onClick={() => onDiscover(p)}>
                        <Plus size={16} strokeWidth={2.6} />
                      </button>
                      <span className="hs-tip">{p.label}</span>
                    </div>
                  ))}
                  {experiences.map((p) => {
                    const e = edge(p.hotspotX, p.hotspotY);
                    return (
                    <div key={p.id} className={`hs-anchor hs-side-${e.side} ${activeId === p.id ? 'is-active' : ''}`} style={{ left: e.left, top: e.top, transform: `scale(${inv})` }}>
                      <button type="button" className="hs hs-experience" onClick={() => onExperience(p)}>
                        <Sparkles size={15} />
                        <span>{p.label}</span>
                      </button>
                    </div>
                    );
                  })}
                  {moves.map((c, i) => {
                    const t = c.targetSpaceId ? index.spaceById.get(c.targetSpaceId) : undefined;
                    const tf = c.targetFloorId ? index.floorById.get(c.targetFloorId) : undefined;
                    const e = edge(c.hotspotX ?? 50, c.hotspotY ?? 50);
                    return (
                      <div key={`${c.targetSpaceId ?? c.targetFloorId}-${i}`} className={`hs-anchor hs-side-${e.side}`} style={{ left: e.left, top: e.top, transform: `scale(${inv})` }}>
                        <button type="button" className="hs hs-move" onClick={() => onMove(c)}>
                          <MoveIcon type={c.transitionType} />
                          <span>{c.label ?? t?.name ?? tf?.name}</span>
                        </button>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
      {fxOn?.type === 'window-view' && <div className="fx-vignette" aria-hidden />}
    </div>
  );
});

export function MoveIcon({ type, size = 16 }: { type?: TransitionType; size?: number }) {
  if (type === 'door') return <DoorOpen size={size} />;
  if (type === 'stairs-up') return <ArrowUp size={size} />;
  if (type === 'stairs-down') return <ArrowDown size={size} />;
  return <ArrowUpRight size={size} />;
}
