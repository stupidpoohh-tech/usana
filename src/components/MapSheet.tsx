import { useState } from 'react';
import type { Content, ContentIndex, Space } from '../content';

/** 층별 지도: 현재 위치와 이어지는 곳을 함께 보여주고, 다른 공간으로 바로 건너뛸 수 있다 */
export function MapView({ content, index, current, onPick, onFloor }: { content: Content; index: ContentIndex; current: Space; onPick: (id: string) => void; onFloor: (floorId: string) => void }) {
  const [floorId, setFloorId] = useState(current.floorId);
  const floor = index.floorById.get(floorId)!;
  const spaces = index.spacesOf(floor.id);
  const linked = new Set(current.connections.map((c) => c.targetSpaceId).filter(Boolean) as string[]);
  return (
    <div className="map">
      <div className="map-floors" role="tablist" aria-label="층">
        {content.floors.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={f.id === floorId} className={f.id === floorId ? 'is-on' : ''} onClick={() => setFloorId(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="map-img" style={{ aspectRatio: `${floor.imageWidth} / ${floor.imageHeight}` }}>
        <img src={floor.imageSmall ?? floor.image} alt={`${floor.label} 건축 모형`} />
        {floorId === current.floorId && (
          <svg className="map-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {[...linked].map((id) => {
              const t = index.spaceById.get(id);
              if (!t || t.floorId !== current.floorId) return null;
              return <line key={id} x1={current.hotspotX} y1={current.hotspotY} x2={t.hotspotX} y2={t.hotspotY} />;
            })}
          </svg>
        )}
        {spaces.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`map-dot ${s.id === current.id ? 'is-here' : ''} ${linked.has(s.id) ? 'is-linked' : ''}`}
            style={{ left: `${s.hotspotX}%`, top: `${s.hotspotY}%` }}
            aria-label={`${index.numberOf(s)}. ${s.name}${s.id === current.id ? ' (현재 위치)' : ''}`}
            onClick={() => s.id !== current.id && onPick(s.id)}
          >
            {s.id === current.id ? '' : index.numberOf(s)}
          </button>
        ))}
      </div>
      <ol className="map-list">
        {spaces.map((s) => (
          <li key={s.id}>
            <button type="button" disabled={s.id === current.id} onClick={() => onPick(s.id)}>
              <span className="code">{String(index.numberOf(s)).padStart(2, '0')}</span>
              <span>{s.name}</span>
              {s.id === current.id && <em>지금 여기</em>}
              {linked.has(s.id) && s.id !== current.id && <em className="is-linked">이어지는 곳</em>}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn-ghost map-building" onClick={() => onFloor(floor.id)}>
        {floor.label} 건축 모형으로 보기
      </button>
    </div>
  );
}
