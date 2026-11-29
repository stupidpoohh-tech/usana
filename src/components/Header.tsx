import { hrefOf } from '../router';

export function Header({ active, tourId, title }: { active: 'building' | 'journey' | 'space'; tourId?: string; title: string }) {
  return (
    <header className="site-header">
      <a className="brand" href={hrefOf({ view: 'building' })} aria-label={`USANA SAUNA HOUSE ${title}`}>
        <span className="brand-mark">USANA</span>
        <span className="brand-house">SAUNA HOUSE</span>
        <span className="brand-sub">{title}</span>
      </a>
      <nav className="site-nav" aria-label="주요 메뉴">
        <a href={hrefOf({ view: 'building' })} aria-current={active === 'building' ? 'page' : undefined}>
          <span className="nav-long">건물 전체 보기</span>
          <span className="nav-short">건물</span>
        </a>
        {tourId && (
          <a href={hrefOf({ view: 'journey', tourId, step: 0 })} aria-current={active === 'journey' ? 'page' : undefined}>
            <span className="nav-long">투어 시작</span>
            <span className="nav-short">투어</span>
          </a>
        )}
      </nav>
    </header>
  );
}
