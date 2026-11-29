import { ChevronRight } from 'lucide-react';
import type { ContentIndex, Floor } from '../content';
import { asset } from '../content';
import { FloorCrop } from './FloorCrop';

/** 한 열 공간 목록: 작은 이미지 · 번호 · 공식 공간명 · 화살표 */
export function SpaceList({
  floor, index, selectedId, highlightId, onHover, onOpen,
}: {
  floor: Floor;
  index: ContentIndex;
  selectedId?: string;
  highlightId?: string;
  onHover: (id?: string) => void;
  onOpen: (id: string) => void;
}) {
  const spaces = index.spacesOf(floor.id);
  return (
    <ol className="slist" aria-label={`${floor.label} 공간 목록`}>
      {spaces.map((s) => {
        const n = index.numberOf(s);
        const cover = s.coverImage || s.photos[0]?.src;
        return (
          <li key={s.id}>
            <button
              type="button"
              className={`${s.id === selectedId ? 'is-active' : ''} ${s.id === highlightId ? 'is-lit' : ''}`}
              aria-current={s.id === selectedId ? 'true' : undefined}
              onMouseEnter={() => onHover(s.id)}
              onMouseLeave={() => onHover(undefined)}
              onFocus={() => onHover(s.id)}
              onBlur={() => onHover(undefined)}
              onClick={() => onOpen(s.id)}
            >
              <span className="slist-thumb">{cover ? <img src={asset(cover)} alt="" loading="lazy" /> : <FloorCrop floor={floor} x={s.hotspotX} y={s.hotspotY} zoom={3.2} />}</span>
              <span className="slist-num">{n}</span>
              <span className="slist-name">{s.name}</span>
              <ChevronRight className="slist-go" size={16} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
