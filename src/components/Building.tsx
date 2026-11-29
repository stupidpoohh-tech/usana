import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import type { Content, ContentIndex, Space } from '../content';
import { asset } from '../content';
import { go } from '../router';
import { preloadImages, useCanHover, useIsMobile } from '../hooks';
import { Header } from './Header';
import { FloorStage } from './FloorStage';
import { FloorSwitch } from './FloorSwitch';
import { SpaceList } from './SpaceList';
import { FloorCrop } from './FloorCrop';
import { Footprint, Thermometer } from './Motifs';

export function Building({ content, index, floorId, spaceId }: { content: Content; index: ContentIndex; floorId?: string; spaceId?: string }) {
  const selected = spaceId ? index.spaceById.get(spaceId) : undefined;
  const floor = index.floorById.get(selected?.floorId ?? floorId ?? '') ?? index.floorById.get(content.defaultFloorId) ?? content.floors[0];
  const canHover = useCanHover();
  const mobile = useIsMobile();
  const [hoverId, setHoverId] = useState<string>();
  const [enteringId, setEnteringId] = useState<string>();
  const tour = content.tours[0];

  // 층 전환 방향 (위로 +1, 아래로 -1)
  const order = content.floors.findIndex((f) => f.id === floor.id);
  const prevOrder = useRef(order);
  const dirRef = useRef(1);
  if (order !== prevOrder.current) {
    dirRef.current = order > prevOrder.current ? 1 : -1;
    prevOrder.current = order;
  }
  const direction = dirRef.current;

  // 다른 층 이미지는 가볍게 미리 받아둔다
  useEffect(() => {
    const t = setTimeout(() => preloadImages(content.floors.map((f) => (mobile ? f.imageSmall ?? f.image : f.image))), 600);
    return () => clearTimeout(t);
  }, [content.floors, mobile]);

  const selectFloor = (id: string) => {
    setHoverId(undefined);
    go({ view: 'building', floorId: id }, true);
  };

  const enter = (space: Space) => {
    go({ view: 'building', floorId: space.floorId, spaceId: space.id }, true);
    setEnteringId(space.id);
  };

  const onEntered = useCallback((space: Space) => {
    setEnteringId(undefined);
    go({ view: 'space', spaceId: space.id });
  }, []);

  const onHotspot = (space: Space) => {
    if (canHover || space.id === selected?.id) enter(space);
    else go({ view: 'building', floorId: space.floorId, spaceId: space.id }, true);
  };

  const highlight = hoverId ?? selected?.id;

  return (
    <div className="page page-building">
      <Header active="building" tourId={tour?.id} />
      <main className="building">
        <div className="building-intro">
          <h1>{content.copy.welcome}</h1>
          <p>{content.copy.welcomeSub}</p>
        </div>

        {!mobile && <FloorSwitch floors={content.floors} current={floor.id} onSelect={selectFloor} layout="rail" />}

        <section className="building-stage" aria-label={`${floor.label} 건축 모형`}>
          <FloorIndicator label={floor.label} direction={direction} />
          <FloorStage
            floor={floor}
            index={index}
            direction={direction}
            selectedId={selected?.id}
            highlightId={highlight}
            canHover={canHover}
            enteringId={enteringId}
            onHover={setHoverId}
            onHotspot={onHotspot}
            onEntered={onEntered}
          />
        </section>

        {mobile && <FloorSwitch floors={content.floors} current={floor.id} onSelect={selectFloor} layout="row" />}

        <aside className="building-panel">
          <div className="panel-floor">
            <FloorIndicator label={floor.label} direction={direction} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={floor.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <strong>{floor.name}</strong>
                <p>{floor.description}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <SpaceList
            floor={floor}
            index={index}
            selectedId={selected?.id}
            highlightId={hoverId}
            onHover={(id) => canHover && setHoverId(id)}
            onOpen={(id) => enter(index.spaceById.get(id)!)}
            compact={mobile}
          />
          {tour && (
            <a className="tour-cta" href={`#/j/${tour.id}/0`}>
              <span className="tour-cta-steps" aria-hidden>
                <Footprint size={16} />
                <Footprint size={16} />
                <Footprint size={16} />
              </span>
              <span className="tour-cta-text">
                <strong>{content.copy.tourCta}</strong>
                <small>{content.copy.tourCtaSub}</small>
              </span>
              <ArrowRight size={20} />
            </a>
          )}
          {!mobile && (
            <p className="panel-note">
              <Thermometer size={16} /> 뜨거운 곳도, 차가운 곳도 있습니다.
            </p>
          )}
        </aside>
      </main>

      <AnimatePresence>
        {!canHover && selected && !enteringId && (
          <motion.div
            className="preview-sheet"
            role="dialog"
            aria-label={`${selected.name} 미리보기`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
          >
            <button className="preview-sheet-media" type="button" onClick={() => enter(selected)} aria-label={`${selected.name} 들어가 보기`}>
              {selected.coverImage || selected.photos[0]?.src ? (
                <img src={asset(selected.coverImage || selected.photos[0].src)} alt="" />
              ) : (
                <FloorCrop floor={floor} x={selected.hotspotX} y={selected.hotspotY} zoom={3} />
              )}
            </button>
            <div className="preview-sheet-body">
              <span className="num">
                {floor.label}·{String(index.numberOf(selected)).padStart(2, '0')}
              </span>
              <strong>{selected.name}</strong>
              <button type="button" className="btn-primary" onClick={() => enter(selected)}>
                들어가 보기 <ArrowRight size={16} />
              </button>
            </div>
            <button type="button" className="preview-sheet-close" aria-label="닫기" onClick={() => go({ view: 'building', floorId: floor.id }, true)}>
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 엘리베이터 층 표시등 */
function FloorIndicator({ label, direction }: { label: string; direction: number }) {
  return (
    <div className="floor-indicator" aria-hidden>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={label}
          custom={direction}
          variants={{
            enter: (d: number) => ({ y: d > 0 ? '-100%' : '100%', opacity: 0 }),
            center: { y: 0, opacity: 1 },
            exit: (d: number) => ({ y: d > 0 ? '100%' : '-100%', opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
