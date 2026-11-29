import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, BookOpen, Box, Building2, Eye, EyeOff, Info, Map as MapIcon, Maximize2, Minus, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import type { Connection, Content, ContentIndex, DiscoverPoint, ExperiencePoint, Space, Tour, TransitionType } from '../content';
import { EXPERIENCE_LABEL, inferTransition, stepsOf, viewpointsOf } from '../content';
import { go } from '../router';
import { preloadImages, useIsMobile } from '../hooks';
import { setIntent, setSession, takeIntent, useSession, type Intent } from '../state';
import { Header } from './Header';
import { JourneyBar } from './JourneyBar';
import { Host } from './Host';
import { Sheet } from './Sheet';
import { MapView } from './MapSheet';
import { ExperienceWidget } from './Experience';
import { MoveIcon, SpaceViewer, type Leaving, type ViewerHandle } from './SpaceViewer';

interface Props {
  content: Content;
  index: ContentIndex;
  spaceId: string;
  journey?: { tour: Tour; step: number };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function SpaceView(props: Props) {
  const { content, index, spaceId } = props;
  const space = index.spaceById.get(spaceId);
  // 진입 의도는 공간이 바뀔 때마다 한 번만 읽는다 (StrictMode 이중 렌더에도 유지)
  const intentRef = useRef<{ id: string; intent: Intent | null }>(undefined);
  if (intentRef.current?.id !== spaceId) intentRef.current = { id: spaceId, intent: takeIntent() };

  if (!space) {
    return (
      <div className="page">
        <Header active="space" tourId={content.tours[0]?.id} title={content.copy.brandTitle} />
        <main className="space-missing">
          <Host character={index.hostOf(content.defaultFloorId)} line={content.copy.notFound} size={120} side="top" />
          <a className="btn-primary" href="#/">
            건물 전체 보기
          </a>
        </main>
      </div>
    );
  }
  return <SpaceScreen key={spaceId} {...props} space={space} intent={intentRef.current.intent} />;
}

type Active = { kind: 'discover'; point: DiscoverPoint } | { kind: 'experience'; point: ExperiencePoint };

function SpaceScreen({ content, index, space, journey, intent }: Props & { space: Space; intent: Intent | null }) {
  const floor = index.floorById.get(space.floorId)!;
  const wide = !useIsMobile();
  const reduce = useReducedMotion();
  const session = useSession();
  const copy = content.copy;
  const viewer = useRef<ViewerHandle>(null);

  const viewpoints = useMemo(() => viewpointsOf(space), [space]);
  const [vpIdx, setVpIdx] = useState(() => {
    const want = intent?.kind === 'move' ? intent.mediaId : undefined;
    return Math.max(0, viewpoints.findIndex((v) => v.mediaId === want));
  });
  const viewpoint = viewpoints[vpIdx];
  const [active, setActive] = useState<Active | null>(null);
  const saved = useRef<ReturnType<ViewerHandle['save']> | null>(null);
  const [loylyRun, setLoylyRun] = useState(0);
  const [xpOn, setXpOn] = useState(false);
  const [sheet, setSheet] = useState<'story' | 'guide' | 'map' | null>(null);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [pendingFocus, setPendingFocus] = useState<Active | null>(null);

  const steps = journey ? stepsOf(journey.tour) : [];
  const step = journey ? steps[journey.step] : undefined;
  const n = index.numberOf(space);
  const modelMode = viewpoints.length === 0;
  const entrance = step?.entranceCopy ?? space.entranceCopy ?? (space.description || (modelMode ? copy.modelView : ''));
  const host = space.host ? index.characterById.get(space.host.characterId) : undefined;

  useEffect(() => {
    if (journey) setSession({ tourResume: undefined });
  }, [journey]);

  // 이어지는 공간의 첫 이미지만 미리 받는다
  useEffect(() => {
    const next = journey ? index.spaceById.get(steps[journey.step + 1]?.spaceId ?? '') : undefined;
    const targets = [...space.connections.map((c) => index.spaceById.get(c.targetSpaceId ?? '')), next];
    preloadImages(targets.map((t) => t?.photos[0]?.src));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space]);

  /* ───────── 이동: 이동 핫스팟·이어지는 곳·투어 버튼·지도가 모두 이 경로를 쓴다 ───────── */
  const travel = useCallback(
    (c: Connection, forced?: TransitionType) => {
      if (leaving) return;
      const targetFloor = c.targetFloorId && !c.targetSpaceId ? c.targetFloorId : undefined;
      const type: TransitionType =
        forced ??
        c.transitionType ??
        (targetFloor ? (index.floorOrder(targetFloor) > index.floorOrder(space.floorId) ? 'stairs-up' : 'stairs-down') : inferTransition(index, space.id, c.targetSpaceId!));
      const dir = typeof c.hotspotX === 'number' ? (c.hotspotX >= 50 ? 1 : -1) : 1;
      setActive(null);
      setLeaving({ type, x: c.hotspotX, y: c.hotspotY, dir });
      window.setTimeout(
        () => {
          if (targetFloor) {
            setIntent({ kind: 'return', spaceId: '' });
            go({ view: 'building', floorId: targetFloor });
            return;
          }
          const id = c.targetSpaceId!;
          setIntent({ kind: 'move', type, dir, mediaId: c.targetMediaId });
          if (journey) {
            const at = steps.findIndex((s) => s.spaceId === id);
            if (at >= 0 && Math.abs(at - journey.step) <= 1) return go({ view: 'journey', tourId: journey.tour.id, step: at }, true);
            setSession({ tourResume: { tourId: journey.tour.id, step: journey.step } });
          }
          go({ view: 'space', spaceId: id });
        },
        reduce ? 0 : type === 'map' ? 220 : 460,
      );
    },
    [leaving, index, space, journey, steps, reduce],
  );

  const toStep = (i: number) => {
    if (!journey) return;
    if (i >= steps.length) {
      setLeaving({ type: 'return' });
      window.setTimeout(() => go({ view: 'journey', tourId: journey.tour.id, step: steps.length }, true), reduce ? 0 : 380);
      return;
    }
    const target = steps[i];
    const conn = space.connections.find((c) => c.targetSpaceId === target.spaceId);
    const forced = i === journey.step + 1 ? target.transitionType : undefined;
    travel(conn ?? { targetSpaceId: target.spaceId }, Math.abs(i - journey.step) > 1 ? 'map' : forced);
  };

  const backToBuilding = () => {
    setActive(null);
    setLeaving({ type: 'return' });
    window.setTimeout(
      () => {
        setIntent({ kind: 'return', spaceId: space.id });
        go({ view: 'building', floorId: floor.id, spaceId: space.id });
      },
      reduce ? 0 : 380,
    );
  };

  /* ───────── 발견·체험 ───────── */
  const open = (a: Active) => {
    const vi = viewpoints.findIndex((v) => v.mediaId === a.point.sourceMediaId);
    if (vi >= 0 && vi !== vpIdx) {
      setVpIdx(vi);
      setPendingFocus(a);
      return;
    }
    if (!active) saved.current = viewer.current?.save() ?? null;
    viewer.current?.focus(a.point.hotspotX, a.point.hotspotY, a.point.focusZoom ?? 2);
    setXpOn(a.kind === 'experience' && a.point.type === 'fruit-bath');
    setActive(a);
  };
  useEffect(() => {
    if (!pendingFocus) return;
    const t = window.setTimeout(() => {
      saved.current = viewer.current?.save() ?? null;
      viewer.current?.focus(pendingFocus.point.hotspotX, pendingFocus.point.hotspotY, pendingFocus.point.focusZoom ?? 2);
      setXpOn(pendingFocus.kind === 'experience' && pendingFocus.point.type === 'fruit-bath');
      setActive(pendingFocus);
      setPendingFocus(null);
    }, 80);
    return () => window.clearTimeout(t);
  }, [pendingFocus, vpIdx]);

  const close = () => {
    if (saved.current) viewer.current?.restore(saved.current);
    saved.current = null;
    setActive(null);
    setXpOn(false);
  };

  const toggleXp = (on: boolean) => {
    setXpOn(on);
    if (on && active) viewer.current?.focus(active.point.hotspotX, active.point.hotspotY, (active.point.focusZoom ?? 2) * 1.25);
  };

  const fxOn =
    active?.kind === 'experience' && xpOn && active.point.type !== 'loyly' && active.point.type !== 'lucky-draw'
      ? { type: active.point.type, x: active.point.hotspotX, y: active.point.hotspotY }
      : null;

  const moveChips = space.connections.map((c, i) => {
                          const key = c.targetSpaceId ?? `floor:${c.targetFloorId}`;
                          if (space.connections.findIndex((x) => (x.targetSpaceId ?? `floor:${x.targetFloorId}`) === key) !== i) return null;
                          const t = c.targetSpaceId ? index.spaceById.get(c.targetSpaceId) : undefined;
                          const tf = c.targetFloorId ? index.floorById.get(c.targetFloorId) : undefined;
                          if (!t && !tf) return null;
                          return (
                            <button key={i} type="button" className="chip chip-move" onClick={() => travel(c)}>
                              <MoveIcon type={c.transitionType ?? inferTransition(index, space.id, c.targetSpaceId ?? '')} size={14} />
                              <span>{t ? t.name : `${tf!.label} ${tf!.name}`}</span>
                            </button>
                          );
                        });
  const discovers = space.discoverPoints ?? [];
  const experiences = space.experiencePoints ?? [];
  const usage = space.usageGuide;
  const source = index.sourceById.get(space.sourceId ?? usage?.sourceId ?? '');
  const sourceLine = source ? `${source.label} · ${source.publishedDate?.replace(/-/g, '.')} 게시${source.verifiedDate ? ` · ${source.verifiedDate.replace(/-/g, '.')} 확인` : ''}` : undefined;

  return (
    <div className={`tv ${journey ? 'has-journey' : ''}`}>
      <header className="tv-top">
        <a className="tv-brand" href="#/" aria-label="USANA SAUNA HOUSE 처음으로">
          USANA
        </a>
        <div className="tv-where">
          <span className="code">
            {floor.label}·{pad(n)}
          </span>
          <strong>{space.name}</strong>
          {space.subtitle && <small>{space.subtitle}</small>}
        </div>
        <div className="tv-actions">
          {session.lucky !== undefined && (
            <span className="lucky-chip" title="온라인 투어용 가상 번호">
              오늘의 번호 <b>{pad(session.lucky)}</b>
            </span>
          )}
          {space.id === '1f-sauna' && (
            <a className="tv-btn" href="#/3d" title="3D 공간 실험">
              <Box size={16} /> <span>3D로 보기</span>
            </a>
          )}
          <button type="button" className="tv-btn" onClick={() => setSheet('map')}>
            <MapIcon size={16} /> <span>지도</span>
          </button>
          <button type="button" className="tv-btn" onClick={backToBuilding}>
            <Building2 size={16} /> <span>건물 전체 보기</span>
          </button>
        </div>
      </header>

      <div className="tv-main">
        <section className="tv-viewer" aria-label={`${space.name} 둘러보기`}>
          <SpaceViewer
            ref={viewer}
            space={space}
            floor={floor}
            index={index}
            viewpoint={viewpoint}
            hotspotsVisible={!session.hotspotsHidden}
            activeId={active?.point.id}
            loylyRun={loylyRun}
            fxOn={fxOn}
            enterIntent={intent}
            leaving={leaving}
            wide={wide}
            onDiscover={(p) => open({ kind: 'discover', point: p })}
            onExperience={(p) => open({ kind: 'experience', point: p })}
            onMove={(c) => travel(c)}
          />

          {viewpoints.length > 1 && (
            <div className="vp-chips" role="tablist" aria-label="시점">
              {viewpoints.map((v, i) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={i === vpIdx}
                  className={i === vpIdx ? 'is-on' : ''}
                  onClick={() => {
                    setActive(null);
                    setXpOn(false);
                    setVpIdx(i);
                  }}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}

          <div className="tv-tools" onPointerDown={(e) => e.stopPropagation()}>
            {!modelMode && (discovers.length > 0 || experiences.length > 0 || space.connections.some((c) => c.sourceMediaId)) && (
              <button type="button" aria-label={session.hotspotsHidden ? '핫스팟 보기' : '핫스팟 숨기기'} aria-pressed={!session.hotspotsHidden} onClick={() => setSession({ hotspotsHidden: !session.hotspotsHidden })}>
                {session.hotspotsHidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            )}
            <button type="button" aria-label="확대" onClick={() => viewer.current?.zoomBy(1.4)}>
              <Plus size={16} />
            </button>
            <button type="button" aria-label="축소" onClick={() => viewer.current?.zoomBy(1 / 1.4)}>
              <Minus size={16} />
            </button>
            <button type="button" aria-label="처음 시점으로" onClick={() => (active ? close() : viewer.current?.reset())}>
              <Maximize2 size={14} />
            </button>
          </div>

          {!journey && session.tourResume && (
            <div className="tour-resume" role="status">
              <span>{copy.tourOff}</span>
              <button type="button" className="btn-primary" onClick={() => go({ view: 'journey', tourId: session.tourResume!.tourId, step: session.tourResume!.step })}>
                투어로 돌아가기
              </button>
              <button type="button" className="icon-btn" aria-label="닫기" onClick={() => setSession({ tourResume: undefined })}>
                <X size={16} />
              </button>
            </div>
          )}
        </section>

        <aside className="tv-panel">
          <AnimatePresence mode="wait" initial={false}>
            {active ? (
              <motion.div key={active.point.id} className="tv-point" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                <button type="button" className="tv-back" onClick={close}>
                  <ArrowLeft size={15} /> 공간 전체 보기
                </button>
                <span className={`tv-kind ${active.kind}`}>{active.kind === 'experience' ? EXPERIENCE_LABEL[active.point.type] : '발견'}</span>
                <h2>{active.point.label}</h2>
                <p>{active.point.description}</p>
                {active.kind === 'experience' && (
                  <ExperienceWidget point={active.point} active={xpOn} setActive={toggleXp} onLoyly={() => setLoylyRun((r) => r + 1)} luckyNote={copy.luckyNote} />
                )}
              </motion.div>
            ) : (
              <motion.div key="intro" className="tv-intro" initial={{ opacity: 0, y: intent?.kind === 'enter' ? 16 : 0 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, delay: intent?.kind === 'enter' ? 0.45 : 0 }}>
                {journey && step && (
                  <p className="tv-step">
                    <span className="code">STEP {pad(journey.step + 1)}</span> {step.title}
                  </p>
                )}
                {entrance && <p className="tv-entrance">{entrance}</p>}
                {host && wide && <Host character={host} line={space.host?.line} size={60} className="tv-host" idle={false} />}

                {(space.story?.length || usage || !wide) && (
                  <div className="tv-row">
                    {((space.story && space.story.length > 0) || (!wide && (discovers.length > 0 || experiences.length > 0))) && (
                      <button type="button" className="chip-btn" onClick={() => setSheet('story')}>
                        <BookOpen size={15} /> {wide ? '이야기 더 보기' : '자세히 보기'}
                      </button>
                    )}
                    {usage && (
                      <button type="button" className="chip-btn" onClick={() => setSheet('guide')}>
                        <Info size={15} /> 이용 안내
                      </button>
                    )}
                    {!wide && moveChips}
                  </div>
                )}

                {(experiences.length > 0 || discovers.length > 0) && (
                  <div className="tv-group tv-explore">
                    <h3>둘러보기</h3>
                    <div className="tv-chips">
                      {experiences.map((p) => (
                        <button key={p.id} type="button" className={`chip chip-xp ${step?.suggestedExperience === p.id ? 'is-suggested' : ''}`} onClick={() => open({ kind: 'experience', point: p })}>
                          <Sparkles size={14} /> {p.label}
                          {step?.suggestedExperience === p.id && <em>추천</em>}
                        </button>
                      ))}
                      {discovers.map((p) => (
                        <button key={p.id} type="button" className="chip chip-discover" onClick={() => open({ kind: 'discover', point: p })}>
                          <Plus size={14} /> {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {wide && space.connections.length > 0 && (
                  <div className="tv-group">
                    <h3>이어지는 곳</h3>
                    <div className="tv-chips">{moveChips}</div>
                  </div>
                )}

                {space.verificationStatus === 'unverified' && <p className="tv-note">공식 자료에서 명칭과 용도가 아직 확인되지 않은 공간입니다.</p>}
                {space.verificationStatus === 'provisional' && <p className="tv-note">건축 이미지만 보고 붙인 임시 이름입니다.</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      {journey && (
        <JourneyBar
          content={content}
          tour={journey.tour}
          step={journey.step}
          index={index}
          onStep={toStep}
          onFree={() => go({ view: 'space', spaceId: space.id })}
          onEnd={() => {
            setSession({ tourResume: undefined });
            backToBuilding();
          }}
        />
      )}

      <AnimatePresence>
        {sheet === 'story' && (
          <Sheet key="story" title={space.name} onClose={() => setSheet(null)} wide={wide}>
            <div className="story">
              {space.story?.map((p, i) => <p key={i}>{p}</p>)}
              {(experiences.length > 0 || discovers.length > 0) && (
                <ul className="story-points">
                  {experiences.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSheet(null);
                          open({ kind: 'experience', point: p });
                        }}
                      >
                        <strong>
                          <Sparkles size={13} /> {p.label}
                        </strong>
                        <span>{p.description}</span>
                      </button>
                    </li>
                  ))}
                  {discovers.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSheet(null);
                          open({ kind: 'discover', point: p });
                        }}
                      >
                        <strong>{p.label}</strong>
                        <span>{p.description}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {sourceLine && <p className="source">출처: {sourceLine}</p>}
            </div>
          </Sheet>
        )}
        {sheet === 'guide' && usage && (
          <Sheet key="guide" title={usage.title ?? '이용 안내'} onClose={() => setSheet(null)} wide={wide}>
            <div className="guide">
              <div className="seg" role="tablist" aria-label="요일">
                {(['weekday', 'weekend'] as const).map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={session.mode === m} className={session.mode === m ? 'is-on' : ''} onClick={() => setSession({ mode: m })}>
                    {m === 'weekday' ? '평일 · 단독 성별 데이' : '주말 · 남녀 혼성 데이'}
                  </button>
                ))}
              </div>
              {usage.common?.map((l, i) => (
                <p key={`c${i}`} className="guide-common">
                  {l}
                </p>
              ))}
              {(session.mode === 'weekday' ? usage.weekday : usage.weekend)?.length ? (
                <ul className="guide-list">
                  {(session.mode === 'weekday' ? usage.weekday : usage.weekend)!.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              ) : (
                <p className="guide-empty">공식 소개글에서 {session.mode === 'weekday' ? '평일' : '주말'} 안내를 아직 찾지 못했습니다.</p>
              )}
              {copy.guideNote && <p className="source">{copy.guideNote}</p>}
              {sourceLine && <p className="source">출처: {sourceLine}</p>}
            </div>
          </Sheet>
        )}
        {sheet === 'map' && (
          <Sheet key="map" title="지도" onClose={() => setSheet(null)} wide={wide}>
            <MapView
              content={content}
              index={index}
              current={space}
              onPick={(id) => {
                setSheet(null);
                travel({ targetSpaceId: id }, 'map');
              }}
              onFloor={(f) => {
                setSheet(null);
                setIntent({ kind: 'return', spaceId: f === space.floorId ? space.id : '' });
                go({ view: 'building', floorId: f, spaceId: f === space.floorId ? space.id : undefined });
              }}
            />
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 투어 종료: 작은 기념 엽서 */
export function JourneyDone({ content, tour }: { content: Content; tour: Tour }) {
  const c = content.copy;
  const count = stepsOf(tour).length;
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
          <p className="postcard-count">{count}곳을 지나왔습니다.</p>
          <div className="postcard-ctl">
            <a className="btn-primary" href="#/b">
              건물 전체 보기 <ArrowRight size={16} />
            </a>
            <a className="btn-ghost" href={`#/j/${tour.id}/0`} onClick={() => setSession({ lucky: undefined })}>
              <RotateCcw size={16} /> 처음부터 다시
            </a>
          </div>
          {c.nextFloor && (
            <p className="postcard-next">
              {c.nextFloor} <a href="#/b/2f">2층 건축 모형 보기</a>
            </p>
          )}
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
