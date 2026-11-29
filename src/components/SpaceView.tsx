import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, RotateCcw, SkipForward } from 'lucide-react';
import type { Connection, Content, ContentIndex, Space, Tour } from '../content';
import { CATEGORY_LABEL, asset, mediaOf } from '../content';
import { go } from '../router';
import { preloadImages } from '../hooks';
import { Header } from './Header';
import { MediaStage } from './MediaStage';
import { MiniMap } from './MiniMap';
import { JourneyBar } from './JourneyBar';
import { CategoryMotif } from './Motifs';
import { Host } from './Host';

interface Props {
  content: Content;
  index: ContentIndex;
  spaceId: string;
  journey?: { tour: Tour; step: number };
}

const firstImage = (s?: Space) => s && asset(s.coverImage || mediaOf(s).map((m) => (m.type === 'image' ? m.src : m.poster)).find(Boolean));
const pad = (n: number) => String(n).padStart(2, '0');

export function SpaceView({ content, index, spaceId, journey }: Props) {
  const space = index.spaceById.get(spaceId);
  const [transit, setTransit] = useState<{ video: string; target: string }>();
  const scroller = useRef<HTMLDivElement>(null);
  const tourId = content.tours[0]?.id;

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
        <Header active="space" tourId={tourId} title={content.copy.brandTitle} />
        <main className="space-missing">
          <Host character={index.hostOf(content.defaultFloorId)} line={content.copy.notFound} size={120} side="top" />
          <a className="btn-primary" href="#/">
            건물 전체 보기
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
      <Header active={journey ? 'journey' : 'space'} tourId={tourId} title={content.copy.brandTitle} />
      <main className="space">
        <div className="space-back">
          <button type="button" className="btn-ghost" onClick={() => go({ view: 'building', floorId: floor.id, spaceId: space.id })}>
            <ArrowLeft size={16} /> 건물 전체 보기
          </button>
        </div>

        <div className="space-media">
          <MediaStage space={space} floor={floor} index={index} pendingText={content.copy.mediaPending} onConnection={onConnection} />
        </div>

        <div className="space-info" ref={scroller}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={space.id} className="space-info-main" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <div className="space-title">
                <span className="space-code">
                  {floor.label}
                  <i>·</i>
                  {pad(n)}
                </span>
                <h1>{space.name}</h1>
                <span className="space-cat">
                  <CategoryMotif category={space.category} size={16} /> {CATEGORY_LABEL[space.category]}
                </span>
              </div>

              {note && <p className="space-note">{note}</p>}
              {space.description ? (
                <p className="space-desc">{space.description}</p>
              ) : (
                <Host character={index.hostOf(floor.id)} line={content.copy.spaceFallback} size={64} className="space-host" idle={false} />
              )}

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
                            <span className="space-links-code">
                              {tf.label}·{pad(index.numberOf(t))}
                            </span>
                            <span>
                              <strong>{t.name}</strong>
                              {c.label && <small>{c.label}</small>}
                            </span>
                            <ArrowUpRight size={18} />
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
                    <small>
                      <ArrowLeft size={12} /> 이전 공간
                    </small>
                    <span>
                      <b>{pad(index.numberOf(prev))}</b> {prev.name}
                    </span>
                  </button>
                  <button type="button" onClick={() => moveTo(next.id)}>
                    <small>
                      다음 공간 <ArrowRight size={12} />
                    </small>
                    <span>
                      <b>{pad(index.numberOf(next))}</b> {next.name}
                    </span>
                  </button>
                </nav>
              )}
            </motion.div>
          </AnimatePresence>

          <MiniMap floor={floor} index={index} currentId={space.id} onPick={moveTo} />
        </div>
      </main>

      {journey && <JourneyBar content={content} tour={journey.tour} step={journey.step} index={index} />}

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

/** 투어 종료: 작은 기념 엽서 */
export function JourneyDone({ content, tour }: { content: Content; tour: Tour }) {
  const c = content.copy;
  return (
    <div className="page page-done">
      <Header active="journey" tourId={tour.id} title={c.brandTitle} />
      <main className="journey-done">
        <motion.article
          className="postcard"
          initial={{ opacity: 0, y: 24, rotate: -1.5 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="postcard-band" aria-hidden>
            <span>USANA SAUNA HOUSE</span>
            <span>{c.brandTitle}</span>
            <span>USANA SAUNA HOUSE</span>
          </div>
          {content.lineupImage && <img className="postcard-lineup" src={content.lineupImage} alt="우사나 캐릭터들" />}
          <h1>{c.tourDone}</h1>
          <p>{c.tourDoneSub}</p>
          <p className="postcard-count">{tour.spaceIds.length}곳을 지나왔습니다.</p>
          <div className="postcard-ctl">
            <a className="btn-primary" href="#/b">
              건물 전체 보기 <ArrowRight size={16} />
            </a>
            <a className="btn-ghost" href={`#/j/${tour.id}/0`}>
              <RotateCcw size={16} /> 처음부터 다시
            </a>
          </div>
          <footer className="postcard-foot">
            <span className="hand">{c.place}</span>
            <span>{c.address}</span>
            <a href={`https://www.instagram.com/${c.instagram}/`} target="_blank" rel="noreferrer">
              @{c.instagram}
            </a>
          </footer>
        </motion.article>
      </main>
    </div>
  );
}
