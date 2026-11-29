import { hrefOf } from '../router';

/** 얇은 상단 바: 로고 · 서비스명 · 최소 메뉴. 투어 시작은 화면 하단 도크에서만 노출한다. */
export function Header({ active, title }: { active: 'building' | 'journey' | 'space'; tourId?: string; title: string }) {
  return (
    <header className="site-header">
      <a className="brand" href={hrefOf({ view: 'building' })} aria-label={`USANA SAUNA HOUSE ${title}`}>
        <span className="brand-mark">USANA</span>
        <span className="brand-sub">{title}</span>
      </a>
      <nav className="site-nav" aria-label="주요 메뉴">
        {active !== 'building' && <a href={hrefOf({ view: 'building' })}>건물 보기</a>}
        <a href="#/3d">3D 실험</a>
      </nav>
    </header>
  );
}
