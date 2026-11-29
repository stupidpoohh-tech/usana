import type { ContentIndex, Floor } from '../content';
import { CATEGORY_LABEL } from '../content';
import { CategoryMotif } from './Motifs';

export function SpaceList({
  floor, index, selectedId, highlightId, onHover, onOpen, compact,
}: {
  floor: Floor;
  index: ContentIndex;
  selectedId?: string;
  highlightId?: string;
  onHover: (id?: string) => void;
  onOpen: (id: string) => void;
  compact?: boolean;
}) {
  const spaces = index.spacesOf(floor.id);
  return (
    <ol className={`space-list ${compact ? 'compact' : ''}`} aria-label={`${floor.label} 공간 목록`}>
      {spaces.map((s) => {
        const n = index.numberOf(s);
        return (
          <li key={s.id}>
            <button
              type="button"
              className={`${s.id === selectedId ? 'is-active' : ''} ${s.id === highlightId ? 'is-lit' : ''}`}
              onMouseEnter={() => onHover(s.id)}
              onMouseLeave={() => onHover(undefined)}
              onFocus={() => onHover(s.id)}
              onBlur={() => onHover(undefined)}
              onClick={() => onOpen(s.id)}
            >
              <span className="space-list-num">{String(n).padStart(2, '0')}</span>
              <span className="space-list-name">{s.name}</span>
              {!compact && (
                <span className="space-list-cat">
                  <CategoryMotif category={s.category} size={16} />
                  {CATEGORY_LABEL[s.category]}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
