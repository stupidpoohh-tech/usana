import type { ContentIndex, Floor } from '../content';
import { go } from '../router';

export function MiniMap({ floor, index, currentId, onPick }: { floor: Floor; index: ContentIndex; currentId: string; onPick: (id: string) => void }) {
  const spaces = index.spacesOf(floor.id);
  return (
    <figure className="minimap">
      <div className="minimap-img" style={{ aspectRatio: `${floor.imageWidth} / ${floor.imageHeight}` }}>
        <button type="button" className="minimap-bg" aria-label={`${floor.label} 건축 모형으로 돌아가기`} onClick={() => go({ view: 'building', floorId: floor.id, spaceId: currentId })}>
          <img src={floor.imageSmall ?? floor.image} alt="" />
        </button>
        {spaces.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`minimap-dot ${s.id === currentId ? 'is-current' : ''}`}
            style={{ left: `${s.hotspotX}%`, top: `${s.hotspotY}%` }}
            aria-label={`${index.numberOf(s)}. ${s.name}${s.id === currentId ? ' (현재 위치)' : ''}`}
            aria-current={s.id === currentId ? 'location' : undefined}
            onClick={() => onPick(s.id)}
          >
            {s.id === currentId ? '' : index.numberOf(s)}
          </button>
        ))}
      </div>
      <figcaption>
        <span>{floor.label}</span> 지금 여기에 있습니다
      </figcaption>
    </figure>
  );
}
