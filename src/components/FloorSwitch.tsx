import type { Floor } from '../content';

/** 엘리베이터 버튼처럼 쌓인 층 선택. 모바일에서는 가로 한 줄. */
export function FloorSwitch({ floors, current, onSelect, layout }: { floors: Floor[]; current: string; onSelect: (id: string) => void; layout: 'rail' | 'row' }) {
  const ordered = layout === 'rail' ? [...floors].reverse() : floors;
  return (
    <nav className={`floor-switch ${layout}`} aria-label="층 선택">
      {ordered.map((f) => (
        <button
          key={f.id}
          type="button"
          className={f.id === current ? 'is-current' : ''}
          aria-current={f.id === current ? 'true' : undefined}
          onClick={() => onSelect(f.id)}
        >
          <span className="floor-switch-label">{f.label}</span>
          <span className="floor-switch-count">{f.spaceIds.length}곳</span>
        </button>
      ))}
    </nav>
  );
}
