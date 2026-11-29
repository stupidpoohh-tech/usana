import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { Content, ContentIndex, Tour } from '../content';
import { stepsOf } from '../content';
import { Footprint } from './Motifs';
import { Host } from './Host';

/** 투어 진행: 점선 경로 위 발자국, 현재 단계에는 층 표시. 이동은 공간 화면의 공통 이동 로직이 맡는다. */
export function JourneyBar({
  content, tour, step, index, onStep, onFree, onEnd,
}: {
  content: Content;
  tour: Tour;
  step: number;
  index: ContentIndex;
  onStep: (i: number) => void;
  onFree: () => void;
  onEnd: () => void;
}) {
  const steps = stepsOf(tour);
  const total = steps.length;
  const last = step >= total - 1;
  const here = index.spaceById.get(steps[step]?.spaceId ?? '');
  const ahead = index.spaceById.get(steps[step + 1]?.spaceId ?? '');
  const up = ahead && here && index.floorOrder(ahead.floorId) > index.floorOrder(here.floorId);
  const down = ahead && here && index.floorOrder(ahead.floorId) < index.floorOrder(here.floorId);
  const line = last ? content.copy.journeyLast : up ? content.copy.journeyUp : down ? content.copy.journeyDown : content.copy.journeySame;
  const host = index.characterById.get(tour.hostId ?? '') ?? index.hostOf(here?.floorId);

  return (
    <div className="journey-bar" role="region" aria-label={`${tour.title} 진행`} style={{ ['--progress' as string]: `${((step + 1) / total) * 100}%` }}>
      <span className="journey-progress" aria-hidden />
      <Host character={host} line={line} size={52} className="journey-host" />

      <div className="journey-mid">
        <div className="journey-head">
          <strong>{tour.title}</strong>
          <span className="journey-count">
            {String(step + 1).padStart(2, '0')}
            <i>/</i>
            {String(total).padStart(2, '0')}
          </span>
          {ahead && <span className="journey-next">다음 · {steps[step + 1].title ?? ahead.name}</span>}
        </div>
        <ol className="journey-track" aria-label="투어 경로">
          {steps.map((s, i) => {
            const sp = index.spaceById.get(s.spaceId);
            const f = sp ? index.floorById.get(sp.floorId) : undefined;
            const state = i < step ? 'done' : i === step ? 'now' : 'next';
            const floorChange = i > 0 && sp && index.spaceById.get(steps[i - 1].spaceId)?.floorId !== sp.floorId;
            return (
              <li key={s.id} className={`is-${state} ${floorChange ? 'floor-change' : ''}`}>
                <button
                  type="button"
                  onClick={() => i !== step && onStep(i)}
                  aria-label={`${i + 1}단계 ${s.title ?? ''} ${sp?.name ?? s.spaceId}`}
                  aria-current={state === 'now' ? 'step' : undefined}
                  title={s.title ?? sp?.name}
                >
                  {state === 'done' ? <Footprint size={13} style={{ rotate: '90deg', scale: i % 2 ? '-1 1' : undefined }} /> : state === 'now' ? f?.label : ''}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="journey-ctl">
        <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => onStep(step - 1)}>
          <ArrowLeft size={16} /> <span>이전 공간</span>
        </button>
        <button type="button" className="btn-primary" onClick={() => onStep(step + 1)}>
          <span>{last ? '투어 마치기' : '다음 공간'}</span> <ArrowRight size={16} />
        </button>
      </div>

      <div className="journey-exit">
        <button type="button" onClick={onFree}>
          자유 탐색
        </button>
        <button type="button" onClick={onEnd}>
          <X size={14} /> 투어 종료
        </button>
      </div>
    </div>
  );
}
