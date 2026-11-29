import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import type { Content, ContentIndex, Space } from '../content';
import { asset } from '../content';
import { go } from '../router';
import { setIntent, takeIntent } from '../state';
import { preloadImages, useCanHover, useIsMobile } from '../hooks';
import { Header } from './Header';
import { FloorStage } from './FloorStage';
import { FloorSwitch } from './FloorSwitch';
import { SpaceList } from './SpaceList';
import { FloorCrop } from './FloorCrop';
import { Host } from './Host';

export function Building({ content, index, floorId, spaceId }: { content: Content; index: ContentIndex; floorId?: string; spaceId?: string }) {
  const selected = spaceId ? index.spaceById.get(spaceId) : undefined;
  const floor = index.floorById.get(selected?.floorId ?? floorId ?? '') ?? index.floorById.get(content.defaultFloorId) ?? content.floors[0];
  const canHover = useCanHover();
  const mobile = useIsMobile();
  const [hoverId, setHoverId] = useState<string>();
  const [enteringId, setEnteringId] = useState<string>();
  // 공간에서 돌아왔다면, 그 공간 자리에서부터 축소되며 건물이 나타난다
  const [returningId] = useState(() => {
    const i = takeIntent();
    return i?.kind === 'return' && i.spaceId ? i.spaceId : undefined;
  });
  const tour = content.tours[0];
  const host = index.hostOf(floor.id);

  // 층 전환 방향 (위로 +1, 아래로 -1)
  const order = content.floors.findIndex((f) => f.id === floor.id);
  const prevOrder = useRef(order);
  const dirRef = useRef(1);
  if (order !== prevOrder.current) {
    dirRef.current = order > prevOrder.current ? 1 : -1;
    prevOrder.current = order;
  }
  const direction = dirRef.current;

  // 다른 층 이미지와 캐릭터는 가볍게 미리 받아둔다
  useEffect(() => {
    const t = setTimeout(
      () => preloadImages([...content.floors.map((f) => (mobile ? f.imageSmall ?? f.image : f.image)), ...content.characters.map((c) => c.image)]),
      600,
    );
    return () => clearTimeout(t);
  }, [content.floors, content.characters, mobile]);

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
    setIntent({ kind: 'enter', spaceId: space.id });
    go({ view: 'space', spaceId: space.id });
  }, []);

  const onHotspot = (space: Space) => {
    if (canHover || space.id === selected?.id) enter(space);
    else go({ view: 'building', floorId: space.floorId, spaceId: space.id }, true);
  };

  const highlight = hoverId ?? selected?.id;
  const cover = selected && (selected.coverImage || selected.photos[0]?.src);

  return (
    <div className="page page-building">
      <Header active="building" tourId={tour?.id} title={content.copy.brandTitle} />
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
            returningId={returningId}
            loadingText={content.copy.loading}
            errorText={content.copy.imageError}
            onHover={setHoverId}
            onHotspot={onHotspot}
            onEntered={onEntered}
          />
        </section>

        {mobile && <FloorSwitch floors={content.floors} current={floor.id} onSelect={selectFloor} layout="row" />}

        <aside className="building-panel">
          <div className="panel-floor">
            <FloorIndicator label={floor.label} direction={direction} />
            <div className="panel-floor-meta">
              <strong>{floor.name}</strong>
              <span>{floor.spaceIds.length}곳</span>
            </div>
          </div>
          <Host character={host} line={floor.description} size={mobile ? 52 : 92} className="panel-host" />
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
              {index.characterById.get(tour.hostId ?? '') && (
                <img className="tour-cta-host" src={index.characterById.get(tour.hostId!)!.image} alt="" />
              )}
              <span className="tour-cta-text">
                <strong>{content.copy.tourCta}</strong>
                <small>{content.copy.tourCtaSub}</small>
              </span>
              <span className="tour-cta-go">
                투어 시작 <ArrowRight size={16} />
              </span>
            </a>
          )}
        </aside>
      </main>

      <AnimatePresence>
        {!canHover && selected && !enteringId && selected.id !== returningId && (
          <motion.div
            className="preview-sheet"
            role="dialog"
            aria-label={`${selected.name} 미리보기`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <button className="preview-sheet-media" type="button" onClick={() => enter(selected)} aria-label={`${selected.name} 공간 보기`}>
              {cover ? <img src={asset(cover)} alt="" /> : <FloorCrop floor={floor} x={selected.hotspotX} y={selected.hotspotY} zoom={3} />}
            </button>
            <div className="preview-sheet-body">
              <span className="code">
                {floor.label}·{String(index.numberOf(selected)).padStart(2, '0')}
              </span>
              <strong>{selected.name}</strong>
              {(selected.entranceCopy || selected.description) && <p>{selected.entranceCopy || selected.description}</p>}
              <button type="button" className="btn-primary" onClick={() => enter(selected)}>
                공간 보기 <ArrowRight size={16} />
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
