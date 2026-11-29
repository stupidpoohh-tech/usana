import type { SVGProps } from 'react';
import type { Category } from '../content';

/* 사우나 라인 모티프. 굵기 1.6px 라인, 채움 없음. 건축 이미지보다 튀지 않도록 작게 쓴다. */
type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 24): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

export const Steam = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M7 20c0-2.5 2-2.5 2-5s-2-2.5-2-5 2-2.5 2-5" />
    <path d="M12 20c0-2.5 2-2.5 2-5s-2-2.5-2-5 2-2.5 2-5" />
    <path d="M17 20c0-2.5 2-2.5 2-5s-2-2.5-2-5" />
  </svg>
);
export const Droplet = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10Z" />
    <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
  </svg>
);
export const Thermometer = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" />
    <path d="M12 9v7.5" />
    <path d="M16.5 6h2M16.5 9h2M16.5 12h1.5" />
  </svg>
);
export const Stones = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M3.5 19.5c0-3 2-5 4.5-5s4 1.6 4 3.5c0 1-.6 1.5-1.6 1.5Z" />
    <path d="M11 19.5c.2-3.6 2.7-6.5 5.6-6.5 2.5 0 3.9 2.4 3.9 4.6 0 1.2-.7 1.9-1.9 1.9Z" />
    <path d="M7.5 12.5c.3-2.3 2-4 4.2-4 1.8 0 3 1.2 3.3 2.7" />
    <path d="M2.5 19.5h19" />
  </svg>
);
export const Chair = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 4l4 10h9" />
    <path d="M9 14l-2.5 6M16 14l2.5 6" />
    <path d="M4 11.5h6.5" />
  </svg>
);
export const Stairs = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M3 20h5v-5h5v-5h5V5h3" />
  </svg>
);
export const Wave = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M2.5 9c2.4 0 2.4-2 4.75-2s2.4 2 4.75 2 2.4-2 4.75-2 2.4 2 4.75 2" />
    <path d="M2.5 14c2.4 0 2.4-2 4.75-2s2.4 2 4.75 2 2.4-2 4.75-2 2.4 2 4.75 2" />
    <path d="M2.5 19c2.4 0 2.4-2 4.75-2s2.4 2 4.75 2 2.4-2 4.75-2 2.4 2 4.75 2" />
  </svg>
);
export const Towel = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 4h14v4H5z" />
    <path d="M6.5 8v12h11V8" />
    <path d="M6.5 16h11" />
  </svg>
);
export const Leaf = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" />
    <path d="M5 19l8-8" />
  </svg>
);
export const Footprint = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p} strokeWidth={0} fill="currentColor">
    <path d="M12 2.5c2.9 0 4.6 2.6 4.6 5.8 0 2.7-1.2 4.4-1.6 6.2H8.9C8.5 12.7 7.4 11 7.4 8.3c0-3.2 1.7-5.8 4.6-5.8Z" />
    <path d="M9.3 16.2h5.4c.2 2.9-.9 5.3-2.7 5.3s-2.9-2.4-2.7-5.3Z" />
  </svg>
);

export function CategoryMotif({ category, size }: { category: Category; size?: number }) {
  switch (category) {
    case 'sauna':
      return <Stones size={size} />;
    case 'water':
      return <Wave size={size} />;
    case 'shower':
      return <Droplet size={size} />;
    case 'locker':
      return <Towel size={size} />;
    case 'outdoor':
      return <Leaf size={size} />;
    case 'rest':
      return <Chair size={size} />;
    default:
      return <Steam size={size} />;
  }
}
