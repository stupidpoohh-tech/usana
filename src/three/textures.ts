import * as THREE from 'three';

/* 외부 텍스처 파일 없이 캔버스로 그린 재질 무늬. 원본 GLB를 쓰면 필요 없다. */
type Kind = 'brick' | 'slat' | 'deck' | 'floor' | 'grass' | 'plaster';
const base = new Map<Kind, THREE.CanvasTexture>();

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function draw(kind: Kind): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = rand(kind.length * 977 + 13);
  if (kind === 'brick') {
    g.fillStyle = '#8f8077';
    g.fillRect(0, 0, 256, 256);
    const bh = 256 / 8;
    const bw = 256 / 4;
    for (let row = 0; row < 8; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < 5; col++) {
        const hue = [
          [128, 74, 58],
          [150, 92, 72],
          [112, 70, 60],
          [138, 104, 90],
          [96, 62, 54],
        ][Math.floor(r() * 5)];
        const k = 0.85 + r() * 0.3;
        g.fillStyle = `rgb(${hue[0] * k},${hue[1] * k},${hue[2] * k})`;
        g.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
        g.fillStyle = 'rgba(0,0,0,0.08)';
        for (let i = 0; i < 10; i++) g.fillRect(col * bw + off + 2 + r() * (bw - 6), row * bh + 2 + r() * (bh - 6), 2, 2);
      }
    }
  } else if (kind === 'slat' || kind === 'floor') {
    const n = kind === 'slat' ? 8 : 6;
    const w = 256 / n;
    for (let i = 0; i < n; i++) {
      const l = 222 + r() * 18;
      g.fillStyle = `rgb(${l},${l - 22},${l - 52})`;
      g.fillRect(i * w, 0, w, 256);
      g.strokeStyle = 'rgba(120,90,60,0.12)';
      for (let j = 0; j < 5; j++) {
        g.beginPath();
        const x = i * w + 3 + r() * (w - 6);
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 3, 80, x - 3, 170, x + 2, 256);
        g.stroke();
      }
      g.fillStyle = 'rgba(70,50,30,0.35)';
      g.fillRect(i * w + w - 2, 0, 2, 256);
    }
  } else if (kind === 'deck') {
    const n = 6;
    const w = 256 / n;
    for (let i = 0; i < n; i++) {
      const l = 92 + r() * 22;
      g.fillStyle = `rgb(${l},${l * 0.6},${l * 0.48})`;
      g.fillRect(i * w, 0, w, 256);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(i * w + w - 3, 0, 3, 256);
    }
  } else if (kind === 'grass') {
    g.fillStyle = '#7f9a55';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) {
      const l = r();
      g.fillStyle = `rgba(${60 + l * 60},${100 + l * 60},${40 + l * 30},0.5)`;
      g.fillRect(r() * 256, r() * 256, 1.5, 3);
    }
  } else {
    g.fillStyle = '#efe9e1';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.03})`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 같은 그림을 공유하면서 반복 횟수만 다른 텍스처 */
export function tex(kind: Kind, rx: number, ry: number): THREE.Texture {
  let b = base.get(kind);
  if (!b) {
    b = draw(kind);
    base.set(kind, b);
  }
  const t = b.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}
