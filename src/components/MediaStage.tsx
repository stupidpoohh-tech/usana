import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, ImageOff, Pause, Play, Volume2, VolumeX, ArrowUpRight } from 'lucide-react';
import type { Connection, ContentIndex, Floor, Media, Space } from '../content';
import { asset, mediaOf } from '../content';
import { useFitBox } from '../hooks';
import { FloorCrop } from './FloorCrop';
import { Steam } from './Motifs';

interface Props {
  space: Space;
  floor: Floor;
  index: ContentIndex;
  pendingText: string;
  onConnection: (c: Connection) => void;
}

export function MediaStage({ space, floor, index, pendingText, onConnection }: Props) {
  const items = useMemo(() => mediaOf(space), [space]);
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => setActive(0), [space.id]);
  const current: Media | undefined = items[active];

  const pick = (i: number, d?: number) => {
    setDir(d ?? (i > active ? 1 : -1));
    setActive(i);
  };

  // 바라보는 방향이 확인된 사진끼리만 좌우 시점 전환
  const headed = items.map((m, i) => ({ i, h: m.viewpoint?.heading })).filter((m) => typeof m.h === 'number') as { i: number; h: number }[];
  const turn = (side: 1 | -1) => {
    const h0 = current?.viewpoint?.heading;
    if (typeof h0 !== 'number') return;
    let best: { i: number; d: number } | undefined;
    for (const m of headed) {
      if (m.i === active) continue;
      const d = (((m.h - h0) * side) % 360 + 360) % 360;
      if (d > 0 && (!best || d < best.d)) best = { i: m.i, d };
    }
    if (best) pick(best.i, side);
  };
  const canTurn = typeof current?.viewpoint?.heading === 'number' && headed.length > 1;

  const hotspots = space.connections.filter((c) => current && c.sourceMediaId === current.id && typeof c.hotspotX === 'number');

  return (
    <div className="media">
      <div className="media-stage">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={current?.id ?? `pending-${space.id}`}
            className="media-layer"
            custom={dir}
            variants={{
              enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * 40, scale: current ? 1 : 1.12 }),
              center: { opacity: 1, x: 0, scale: 1 },
              exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * -40 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0.15 : 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {current ? (
              <MediaItem media={current} hotspots={hotspots} index={index} onConnection={onConnection} />
            ) : (
              <Pending floor={floor} space={space} text={pendingText} />
            )}
          </motion.div>
        </AnimatePresence>

        {canTurn && (
          <>
            <button type="button" className="turn turn-left" aria-label="왼쪽을 보기" onClick={() => turn(-1)}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="turn turn-right" aria-label="오른쪽을 보기" onClick={() => turn(1)}>
              <ChevronRight size={22} />
            </button>
          </>
        )}
        {current?.viewpoint?.label && <span className="media-viewpoint">{current.viewpoint.label}</span>}
      </div>

      {current?.caption && <p className="media-caption">{current.caption}</p>}

      {items.length > 1 && (
        <div className="thumbs" role="tablist" aria-label="다른 각도">
          {items.map((m, i) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={m.alt || `${i + 1}번째 미디어`}
              className={i === active ? 'is-active' : ''}
              onClick={() => pick(i)}
            >
              {m.type === 'video' ? (
                <>
                  {m.poster ? <img src={asset(m.poster)} alt="" loading="lazy" /> : <span className="thumb-blank" />}
                  <Play className="thumb-play" size={14} />
                </>
              ) : (
                <img src={asset(m.src)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MediaItem({ media, hotspots, index, onConnection }: { media: Media; hotspots: Connection[]; index: ContentIndex; onConnection: (c: Connection) => void }) {
  const outer = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(4 / 3);
  const [failed, setFailed] = useState(false);
  const box = useFitBox(outer, ratio);

  if (failed)
    return (
      <div className="media-failed">
        <ImageOff size={28} />
        <p>{media.type === 'video' ? '영상을' : '사진을'} 불러오지 못했습니다.</p>
        <small>{media.alt}</small>
      </div>
    );

  return (
    <div className="media-fit" ref={outer}>
      <div className="media-box" style={{ width: box.w || undefined, height: box.h || undefined }}>
        {media.type === 'video' ? (
          <VideoPlayer media={media} onRatio={setRatio} onError={() => setFailed(true)} />
        ) : (
          <img
            src={asset(media.src)}
            srcSet={media.srcSet}
            sizes="(max-width: 760px) 100vw, 65vw"
            alt={media.alt}
            onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 4 / 3)}
            onError={() => setFailed(true)}
            draggable={false}
          />
        )}
        {hotspots.map((c) => {
          const target = index.spaceById.get(c.targetSpaceId);
          if (!target) return null;
          return (
            <button
              key={c.targetSpaceId}
              type="button"
              className="door"
              style={{ left: `${c.hotspotX}%`, top: `${c.hotspotY}%` }}
              onClick={() => onConnection(c)}
            >
              <ArrowUpRight size={16} />
              <span>{c.label || target.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VideoPlayer({ media, onRatio, onError }: { media: Media; onRatio: (r: number) => void; onError: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v || reduce) return;
    v.play().catch(() => setPlaying(false));
  }, [media.src, reduce]);

  return (
    <>
      <video
        ref={ref}
        src={asset(media.src)}
        poster={asset(media.poster)}
        muted={muted}
        playsInline
        loop
        preload="metadata"
        aria-label={media.alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => onRatio(e.currentTarget.videoWidth / e.currentTarget.videoHeight || 16 / 9)}
        onError={onError}
      />
      <div className="video-ctl">
        <button type="button" aria-label={playing ? '일시정지' : '재생'} onClick={() => (playing ? ref.current?.pause() : ref.current?.play())}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button type="button" aria-label={muted ? '소리 켜기' : '소리 끄기'} onClick={() => setMuted((m) => !m)}>
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
    </>
  );
}

function Pending({ floor, space, text }: { floor: Floor; space: Space; text: string }) {
  return (
    <div className="media-pending">
      <FloorCrop floor={floor} x={space.hotspotX} y={space.hotspotY} zoom={2.6} />
      <div className="media-pending-note">
        <Steam size={20} />
        <span>{text}</span>
      </div>
    </div>
  );
}
