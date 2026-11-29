import { hrefOf } from '../router';

export function Header({ active, tourId }: { active: 'building' | 'journey' | 'space'; tourId?: string }) {
  return (
    <header className="site-header">
      <a className="brand" href={hrefOf({ view: 'building' })}>
        <span className="brand-mark">USANA</span>
        <span className="brand-sub">사우나 한 바퀴</span>
      </a>
      <nav className="site-nav" aria-label="주요 메뉴">
        <a href={hrefOf({ view: 'building' })} aria-current={active === 'building' ? 'page' : undefined}>
          건물
        </a>
        {tourId && (
          <a href={hrefOf({ view: 'journey', tourId, step: 0 })} aria-current={active === 'journey' ? 'page' : undefined}>
            한 바퀴
          </a>
        )}
      </nav>
    </header>
  );
}
