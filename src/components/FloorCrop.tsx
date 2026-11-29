import { useRef } from 'react';
import type { Floor } from '../content';
import { useElementSize } from '../hooks';

/** 건축 이미지의 특정 지점을 확대해 보여주는 대체 미리보기. 원본 이미지는 변형하지 않고, 가장자리를 넘지 않게 맞춘다. */
export function FloorCrop({ floor, x, y, zoom = 3, className = '' }: { floor: Floor; x: number; y: number; zoom?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const ratio = floor.imageWidth / floor.imageHeight;
  // 컨테이너를 빈틈없이 덮는 최소 배율을 보장한다
  const cover = size.w && size.h ? Math.max(size.w, size.h * ratio) : 0;
  const iw = Math.max(cover, size.w * zoom);
  const ih = iw / ratio;
  const left = clamp(size.w / 2 - (x / 100) * iw, size.w - iw, 0);
  const top = clamp(size.h / 2 - (y / 100) * ih, size.h - ih, 0);
  return (
    <div className={`floor-crop ${className}`} ref={ref} aria-hidden>
      {size.w > 0 && (
        <img
          src={floor.imageSmall && iw <= 720 ? floor.imageSmall : floor.image}
          alt=""
          draggable={false}
          style={{ width: iw, height: ih, transform: `translate(${left}px, ${top}px)` }}
        />
      )}
    </div>
  );
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

