import type { Floor } from '../content';

/** 층 선택: 가벼운 세그먼트 컨트롤. 선택된 층만 브랜드 레드로 표시한다. */
export function FloorSwitch({ floors, current, onSelect }: { floors: Floor[]; current: string; onSelect: (id: string) => void }) {
  return (
    <nav className="floor-tabs" aria-label="층 선택">
      {floors.map((f) => (
        <button key={f.id} type="button" className={f.id === current ? 'is-current' : ''} aria-current={f.id === current ? 'true' : undefined} onClick={() => onSelect(f.id)}>
          {f.label}
        </button>
      ))}
    </nav>
  );
}
