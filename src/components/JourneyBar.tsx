import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { ContentIndex, Tour } from '../content';
import { go } from '../router';
import { Footprint } from './Motifs';

/** 투어 진행: 발자국이 찍힌 점선 위에 공간 번호가 놓인다. */
export function JourneyBar({ tour, step, index }: { tour: Tour; step: number; index: ContentIndex }) {
  const total = tour.spaceIds.length;
  const last = step >= total - 1;
  const spaceId = tour.spaceIds[step];
  return (
    <div className="journey-bar" role="region" aria-label={`${tour.title} 진행`}>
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
                {state === 'done' ? <Footprint size={12} style={{ transform: i % 2 ? 'scaleX(-1) rotate(90deg)' : 'rotate(90deg)' }} /> : state === 'now' ? f?.label : ''}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="journey-ctl">
        <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => go({ view: 'journey', tourId: tour.id, step: step - 1 }, true)}>
          <ArrowLeft size={16} /> <span>이전</span>
        </button>
        <button type="button" className="btn-primary" onClick={() => go({ view: 'journey', tourId: tour.id, step: step + 1 }, true)}>
          <span>{last ? '다 돌았어요' : '다음 공간'}</span> <ArrowRight size={16} />
        </button>
      </div>

      <div className="journey-exit">
        <button type="button" onClick={() => spaceId && go({ view: 'space', spaceId })}>
          자유롭게 둘러보기
        </button>
        <button type="button" aria-label="투어 끝내기" onClick={() => go({ view: 'building' })}>
          <X size={14} /> 끝내기
        </button>
      </div>
    </div>
  );
}
