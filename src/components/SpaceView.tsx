import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CornerDownRight, RotateCcw, SkipForward } from 'lucide-react';
import type { Connection, Content, ContentIndex, Space, Tour } from '../content';
import { CATEGORY_LABEL, asset, mediaOf } from '../content';
import { go } from '../router';
import { preloadImages } from '../hooks';
import { Header } from './Header';
import { MediaStage } from './MediaStage';
import { MiniMap } from './MiniMap';
import { JourneyBar } from './JourneyBar';
import { CategoryMotif, Footprint, Steam } from './Motifs';

interface Props {
  content: Content;
  index: ContentIndex;
  spaceId: string;
  journey?: { tour: Tour; step: number };
}

const firstImage = (s?: Space) => s && asset(s.coverImage || mediaOf(s).map((m) => (m.type === 'image' ? m.src : m.poster)).find(Boolean));

export function SpaceView({ content, index, spaceId, journey }: Props) {
  const space = index.spaceById.get(spaceId);
  const [transit, setTransit] = useState<{ video: string; target: string }>();
  const scroller = useRef<HTMLDivElement>(null);

  // 공간을 옮기면 정보 영역을 맨 위로
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [spaceId]);

  // 인접 공간·다음 투어 단계의 대표 이미지만 미리 받는다
  useEffect(() => {
    if (!space) return;
    const next = journey ? index.spaceById.get(journey.tour.spaceIds[journey.step + 1] ?? '') : undefined;
    preloadImages([...space.connections.map((c) => firstImage(index.spaceById.get(c.targetSpaceId))), firstImage(next)]);
  }, [space, journey, index]);

  if (!space) {
    return (
      <div className="page">
        <Header active="space" tourId={content.tours[0]?.id} />
        <main className="space-missing">
          <Steam size={32} />
          <p>이 공간은 아직 지도에 없습니다.</p>
          <a className="btn-primary" href="#/">
            건물로 돌아가기
          </a>
        </main>
      </div>
    );
  }

  const floor = index.floorById.get(space.floorId)!;
  const n = index.numberOf(space);
  const siblings = index.spacesOf(floor.id);
  const pos = siblings.findIndex((s) => s.id === space.id);
  const prev = siblings[(pos - 1 + siblings.length) % siblings.length];
  const next = siblings[(pos + 1) % siblings.length];
  const note = journey?.tour.stepNotes?.[space.id];

  const moveTo = (targetId: string) => go({ view: 'space', spaceId: targetId });
  const onConnection = (c: Connection) => {
    if (c.transitionVideo) setTransit({ video: c.transitionVideo, target: c.targetSpaceId });
    else moveTo(c.targetSpaceId);
  };
  const finishTransit = () => {
    if (transit) moveTo(transit.target);
    setTransit(undefined);
  };

  return (
    <div className={`page page-space ${journey ? 'has-journey' : ''}`}>
      <Header active={journey ? 'journey' : 'space'} tourId={content.tours[0]?.id} />
      <main className="space">
        <div className="space-back">
          <button type="button" className="btn-ghost" onClick={() => go({ view: 'building', floorId: floor.id, spaceId: space.id })}>
            <ArrowLeft size={16} /> 건물로 돌아가기
          </button>
        </div>

        <div className="space-media">
          <MediaStage space={space} floor={floor} index={index} pendingText={content.copy.mediaPending} onConnection={onConnection} />
        </div>

        <div className="space-info" ref={scroller}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={space.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <div className="space-title">
                <span className="space-code">
                  {floor.label}
                  <i>·</i>
                  {String(n).padStart(2, '0')}
                </span>
                <h1>{space.name}</h1>
                <span className="space-cat">
                  <CategoryMotif category={space.category} size={16} /> {CATEGORY_LABEL[space.category]}
                </span>
              </div>

              {note && <p className="space-note">{note}</p>}
              <p className={`space-desc ${space.description ? '' : 'is-pending'}`}>{space.description || content.copy.spaceFallback}</p>

              {space.features.length > 0 && (
                <ul className="space-features">
                  {space.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}

              {space.connections.length > 0 && (
                <section className="space-links">
                  <h2>이어지는 곳</h2>
                  <ul>
                    {space.connections.map((c) => {
                      const t = index.spaceById.get(c.targetSpaceId);
                      if (!t) return null;
                      const tf = index.floorById.get(t.floorId)!;
                      return (
                        <li key={c.targetSpaceId}>
                          <button type="button" onClick={() => onConnection(c)}>
                            <CornerDownRight size={16} />
                            <span>
                              <strong>{t.name}</strong>
                              <small>{c.label ?? `${tf.label}·${String(index.numberOf(t)).padStart(2, '0')}`}</small>
                            </span>
                            <ArrowRight size={16} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {!journey && siblings.length > 1 && (
                <nav className="space-siblings" aria-label={`${floor.label}의 다른 공간`}>
                  <button type="button" onClick={() => moveTo(prev.id)}>
                    <ArrowLeft size={14} />
                    <span>
                      <small>{String(index.numberOf(prev)).padStart(2, '0')}</small> {prev.name}
                    </span>
                  </button>
                  <button type="button" onClick={() => moveTo(next.id)}>
                    <span>
                      <small>{String(index.numberOf(next)).padStart(2, '0')}</small> {next.name}
                    </span>
                    <ArrowRight size={14} />
                  </button>
                </nav>
              )}
            </motion.div>
          </AnimatePresence>

          <MiniMap floor={floor} index={index} currentId={space.id} onPick={moveTo} />
        </div>
      </main>

      {journey && <JourneyBar tour={journey.tour} step={journey.step} index={index} />}

      <AnimatePresence>
        {transit && (
          <motion.div className="transit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <video src={asset(transit.video)} autoPlay muted playsInline onEnded={finishTransit} onError={finishTransit} />
            <button type="button" className="btn-ghost on-dark" onClick={finishTransit}>
              <SkipForward size={16} /> 건너뛰기
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function JourneyDone({ content, tour }: { content: Content; tour: Tour }) {
  return (
    <div className="page">
      <Header active="journey" tourId={tour.id} />
      <main className="journey-done">
        <div className="journey-done-steps" aria-hidden>
          {tour.spaceIds.map((id, i) => (
            <Footprint key={id + i} size={14} style={{ transform: `rotate(90deg) ${i % 2 ? 'scaleX(-1) translateX(5px)' : ''}` }} />
          ))}
        </div>
        <h1>{content.copy.tourDone}</h1>
        <p>{tour.spaceIds.length}곳을 지나왔습니다.</p>
        <div className="journey-done-ctl">
          <a className="btn-primary" href="#/b">
            건물로 돌아가기 <ArrowRight size={16} />
          </a>
          <a className="btn-ghost" href={`#/j/${tour.id}/0`}>
            <RotateCcw size={16} /> 처음부터 다시
          </a>
        </div>
      </main>
    </div>
  );
}
