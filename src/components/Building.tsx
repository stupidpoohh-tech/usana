import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, List } from 'lucide-react';
import type { Content, ContentIndex, Floor, Space } from '../content';
import { asset } from '../content';
import { go } from '../router';
import { setIntent, setSession, takeIntent, useSession } from '../state';
import { preloadImages, useCanHover, useIsMobile } from '../hooks';
import { Header } from './Header';
import { FloorStage } from './FloorStage';
import { FloorSwitch } from './FloorSwitch';
import { SpaceList } from './SpaceList';
import { FloorCrop } from './FloorCrop';
import { Sheet } from './Sheet';

/* 메인 건물 탐색 화면.
 * 페이지 스크롤 없이 한 화면에서 끝나도록: 얇은 헤더 → 층 탭 → 뷰어(남은 높이 전부) → 하단 도크.
 * 전체 공간 목록은 모바일에서는 바텀시트, 넓은 화면에서는 오른쪽 패널에서만 스크롤한다.
 */
export function Building({ content, index, floorId, spaceId }: { content: Content; index: ContentIndex; floorId?: string; spaceId?: string }) {
  const selected = spaceId ? index.spaceById.get(spaceId) : undefined;
  const floor = index.floorById.get(selected?.floorId ?? floorId ?? '') ?? index.floorById.get(content.defaultFloorId) ?? content.floors[0];
  const canHover = useCanHover();
  const mobile = useIsMobile();
  const session = useSession();
  const [hoverId, setHoverId] = useState<string>();
  const [enteringId, setEnteringId] = useState<string>();
  const [listOpen, setListOpen] = useState(false);
  const [returningId] = useState(() => {
    const i = takeIntent();
    return i?.kind === 'return' && i.spaceId ? i.spaceId : undefined;
  });
  const tour = content.tours[0];
  const tourHost = index.characterById.get(tour?.hostId ?? '');

  // 층 전환 방향 (위로 +1, 아래로 -1)
  const order = content.floors.findIndex((f) => f.id === floor.id);
  const prevOrder = useRef(order);
  const dirRef = useRef(1);
  if (order !== prevOrder.current) {
    dirRef.current = order > prevOrder.current ? 1 : -1;
    prevOrder.current = order;
  }
  const direction = dirRef.current;

  useEffect(() => {
    const t = setTimeout(() => preloadImages(content.floors.map((f) => (mobile ? f.imageSmall ?? f.image : f.image))), 600);
    return () => clearTimeout(t);
  }, [content.floors, mobile]);

  const selectFloor = (id: string) => {
    setHoverId(undefined);
    go({ view: 'building', floorId: id }, true);
  };
  const select = (space: Space) => go({ view: 'building', floorId: space.floorId, spaceId: space.id }, true);
  const enter = (space: Space) => {
    select(space);
    setListOpen(false);
    setEnteringId(space.id);
  };
  const onEntered = useCallback((space: Space) => {
    setEnteringId(undefined);
    setIntent({ kind: 'enter', spaceId: space.id });
    go({ view: 'space', spaceId: space.id });
  }, []);
  // 처음 누르면 선택해 미리보기, 선택된 번호를 한 번 더 누르면 들어간다
  const onHotspot = (space: Space) => (space.id === selected?.id ? enter(space) : select(space));

  const preview = selected && selected.floorId === floor.id ? selected : undefined;
  const count = floor.spaceIds.length;

  const list = (
    <SpaceList
      floor={floor}
      index={index}
      selectedId={selected?.id}
      highlightId={hoverId}
      onHover={(id) => canHover && setHoverId(id)}
      onOpen={(id) => {
        const s = index.spaceById.get(id)!;
        if (mobile) {
          setListOpen(false);
          select(s);
        } else if (s.id === selected?.id) enter(s);
        else select(s);
      }}
    />
  );

  return (
    <div className="bx">
      <Header active="building" title={content.copy.brandTitle} />
      <main className="bx-main">
        <section className="bx-view" aria-label={`${floor.label} 건축 모형`}>
          <div className="bx-bar">
            <FloorSwitch floors={content.floors} current={floor.id} onSelect={selectFloor} />
            <p className="bx-meta">
              <span>{floor.name}</span> · {count}곳
            </p>
          </div>
          <div className="bx-stage">
            <FloorStage
              floor={floor}
              index={index}
              direction={direction}
              selectedId={selected?.id}
              highlightId={hoverId ?? selected?.id}
              canHover={canHover}
              enteringId={enteringId}
              returningId={returningId}
              loadingText={content.copy.loading}
              errorText={content.copy.imageError}
              hotspotsVisible={!session.hotspotsHidden}
              onToggleHotspots={() => setSession({ hotspotsHidden: !session.hotspotsHidden })}
              onHover={setHoverId}
              onHotspot={onHotspot}
              onEntered={onEntered}
            />
          </div>
        </section>

        <aside className="bx-dock">
          <div className="bx-preview" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              {preview ? (
                <motion.div key={preview.id} className="pv" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <button type="button" className="pv-thumb" onClick={() => enter(preview)} aria-label={`${preview.name} 들어가기`}>
                    <Thumb space={preview} floor={floor} />
                  </button>
                  <div className="pv-body">
                    <span className="pv-code">
                      {floor.label} · {String(index.numberOf(preview)).padStart(2, '0')}
                    </span>
                    <strong>{preview.name}</strong>
                    {(preview.entranceCopy || preview.description) && <p>{preview.entranceCopy || preview.description}</p>}
                  </div>
                  <button type="button" className="pv-go" onClick={() => enter(preview)}>
                    <span>들어가기</span> <ArrowRight size={16} />
                  </button>
                </motion.div>
              ) : (
                <motion.div key="hint" className="pv pv-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <div className="pv-body">
                    <strong>{content.copy.welcome}</strong>
                    <p>{content.copy.welcomeSub}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!mobile && (
            <div className="bx-list">
              <h2>
                {floor.label} 공간 <span>{count}</span>
              </h2>
              {list}
            </div>
          )}

          <div className="bx-actions">
            {mobile && (
              <button type="button" className="bx-listbtn" onClick={() => setListOpen(true)}>
                <List size={17} /> 전체 공간 <span>{count}</span>
              </button>
            )}
            {tour && (
              <a className="bx-tour" href={`#/j/${tour.id}/0`}>
                {tourHost && <img src={tourHost.image} alt="" />}
                <span className="bx-tour-text">
                  <strong>{content.copy.tourCta}</strong>
                  <small>{content.copy.tourCtaSub}</small>
                </span>
                <span className="bx-tour-go">
                  투어 시작 <ArrowRight size={15} />
                </span>
              </a>
            )}
          </div>
        </aside>
      </main>

      <AnimatePresence>
        {mobile && listOpen && (
          <Sheet key="list" title={`${floor.label} ${floor.name} · ${count}곳`} onClose={() => setListOpen(false)} wide={false}>
            {list}
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function Thumb({ space, floor }: { space: Space; floor: Floor }) {
  const cover = space.coverImage || space.photos[0]?.src;
  return cover ? <img src={asset(cover)} alt="" /> : <FloorCrop floor={floor} x={space.hotspotX} y={space.hotspotY} zoom={3} />;
}
