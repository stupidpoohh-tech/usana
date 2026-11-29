import { useEffect, useRef, useState } from 'react';
import { usePanZoom } from '../usePanZoom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, Minus, Plus, Maximize2 } from 'lucide-react';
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
  returningId?: string;
  loadingText: string;
  hotspotsVisible?: boolean;
  onToggleHotspots?: () => void;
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
  floor, index, selectedId, highlightId, canHover, enteringId, returningId, loadingText, errorText, onHover, onHotspot, onEntered, hotspotsVisible = true, onToggleHotspots,
}: Props) {
  const [imgState, setImgState] = useState<'loading' | 'ready' | 'error'>('loading');
  const outer = useRef<HTMLDivElement>(null);
  const box = useFitBox(outer, floor.imageWidth / floor.imageHeight);
  const pz = usePanZoom(box.w, box.h);
  const reduce = useReducedMotion();
  const spaces = index.spacesOf(floor.id);
  const entering = enteringId ? index.spaceById.get(enteringId) : undefined;
  const returning = returningId ? index.spaceById.get(returningId) : undefined;
  const origin = entering ?? returning;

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
        style={{ transformOrigin: origin ? `${origin.hotspotX}% ${origin.hotspotY}%` : '50% 50%' }}
        initial={returning && returning.floorId === floor.id && !reduce ? { scale: 2.4, opacity: 0 } : false}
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
        transition={entering ? { duration: 0.5, ease: [0.55, 0, 0.75, 0.2], opacity: { duration: 0.5, ease: 'easeIn' } } : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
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
          {hotspotsVisible && spaces.map((space) => {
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
                  {n}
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

    </div>
      <div className="zoom-ctl" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label="확대" onClick={() => pz.zoomBy(1.5)} disabled={pz.s >= MAX_S - 0.01}>
          <Plus size={15} />
        </button>
        <button type="button" aria-label="축소" onClick={() => pz.zoomBy(1 / 1.5)} disabled={pz.s <= 1.01}>
          <Minus size={15} />
        </button>
        <button type="button" aria-label="처음 크기로" onClick={pz.reset} disabled={pz.s <= 1.01}>
          <Maximize2 size={13} />
        </button>
        {onToggleHotspots && (
          <button type="button" aria-label={hotspotsVisible ? '번호 숨기기' : '번호 보기'} aria-pressed={hotspotsVisible} onClick={onToggleHotspots}>
            {hotspotsVisible ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
        )}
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
        {(space.entranceCopy || space.description) && <p>{space.entranceCopy || space.description}</p>}
      </div>
    </motion.div>
  );
}

const MAX_S = 4;
