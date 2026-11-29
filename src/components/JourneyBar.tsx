import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { Content, ContentIndex, Tour } from '../content';
import { go } from '../router';
import { Footprint } from './Motifs';
import { Host } from './Host';

/** 투어 진행: 점선 경로 위에 발자국, 현재 위치에는 층 표시. */
export function JourneyBar({ content, tour, step, index }: { content: Content; tour: Tour; step: number; index: ContentIndex }) {
  const total = tour.spaceIds.length;
  const last = step >= total - 1;
  const spaceId = tour.spaceIds[step];
  const here = index.spaceById.get(spaceId);
  const ahead = index.spaceById.get(tour.spaceIds[step + 1] ?? '');
  const order = (id?: string) => content.floors.findIndex((f) => f.id === id);
  const line = last
    ? content.copy.journeyLast
    : ahead && here && order(ahead.floorId) > order(here.floorId)
      ? content.copy.journeyUp
      : ahead && here && order(ahead.floorId) < order(here.floorId)
        ? content.copy.journeyDown
        : content.copy.journeySame;
  const host = index.characterById.get(tour.hostId ?? '') ?? index.hostOf(here?.floorId);

  return (
    <div className="journey-bar" role="region" aria-label={`${tour.title} 진행`}>
      <Host character={host} line={line} size={56} className="journey-host" />

      <div className="journey-mid">
        <div className="journey-head">
          <strong>{tour.title}</strong>
          <span className="journey-count">
            {String(step + 1).padStart(2, '0')}
            <i>/</i>
            {String(total).padStart(2, '0')}
          </span>
        </div>
        <ol className="journey-track" aria-label="투어 경로">
          {tour.spaceIds.map((id, i) => {
            const s = index.spaceById.get(id);
            const f = s ? index.floorById.get(s.floorId) : undefined;
            const state = i < step ? 'done' : i === step ? 'now' : 'next';
            const floorChange = i > 0 && s && index.spaceById.get(tour.spaceIds[i - 1])?.floorId !== s.floorId;
            return (
              <li key={`${id}-${i}`} className={`is-${state} ${floorChange ? 'floor-change' : ''}`}>
                <button
                  type="button"
                  onClick={() => go({ view: 'journey', tourId: tour.id, step: i }, true)}
                  aria-label={`${i + 1}단계 ${f?.label ?? ''} ${s?.name ?? id}`}
                  aria-current={state === 'now' ? 'step' : undefined}
                  title={`${f?.label ?? ''} ${s?.name ?? ''}`}
                >
                  {state === 'done' ? <Footprint size={13} style={{ rotate: '90deg', scale: i % 2 ? '-1 1' : undefined }} /> : state === 'now' ? f?.label : ''}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="journey-ctl">
        <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => go({ view: 'journey', tourId: tour.id, step: step - 1 }, true)}>
          <ArrowLeft size={16} /> <span>이전 공간</span>
        </button>
        <button type="button" className="btn-primary" onClick={() => go({ view: 'journey', tourId: tour.id, step: step + 1 }, true)}>
          <span>{last ? '투어 마치기' : '다음 공간'}</span> <ArrowRight size={16} />
        </button>
      </div>

      <div className="journey-exit">
        <button type="button" onClick={() => spaceId && go({ view: 'space', spaceId })}>
          자유 탐색
        </button>
        <button type="button" onClick={() => go({ view: 'building' })}>
          <X size={14} /> 투어 종료
        </button>
      </div>
    </div>
  );
}
