import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { DIM } from './scene';
import { tex } from './textures';

/* '멍때리는 방'과 외기욕 테라스를 박스·원기둥 등 실제 3D 형상으로 조립한 모델.
 * 원본 GLB가 생기면 이 컴포넌트 대신 GlbModel을 쓴다. 바닥 메시는 name="walkable"로
 * 표시해 두어 어느 모델이든 '바닥을 눌러 이동'이 같은 방식으로 동작한다.
 */

const { roomW: W, roomD: D, roomH: H, wall: T, terraceD: TD, gardenY: GY } = DIM;

type BoxProps = {
  size: [number, number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
  material: THREE.Material;
  name?: string;
  cast?: boolean;
  receive?: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
};

function Box({ size, position, rotation, material, name, cast = true, receive = true }: BoxProps) {
  return (
    <mesh name={name} position={position} rotation={rotation} material={material} castShadow={cast} receiveShadow={receive}>
      <boxGeometry args={size} />
    </mesh>
  );
}

function useMaterials() {
  return useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    return {
      brickBack: std({ map: tex('brick', 1.6, 2.8) }),
      brickSide: std({ map: tex('brick', 1.2, 2.8) }),
      brickStove: std({ map: tex('brick', 1.2, 1.1) }),
      slatWall: std({ map: tex('slat', 3, 1), color: '#f3e6cf' }),
      slatWallSide: std({ map: tex('slat', 3.4, 1), color: '#f3e6cf' }),
      slatCeil: std({ map: tex('slat', 4, 1), color: '#efdfc2' }),
      floor: std({ map: tex('floor', 4, 1), color: '#efdfc6' }),
      bench: std({ color: '#ead6b4', roughness: 0.7 }),
      benchDark: std({ color: '#c9ad85' }),
      deck: std({ map: tex('deck', 5, 1) }),
      plaster: std({ map: tex('plaster', 2, 2), color: '#f1ebe3' }),
      white: std({ color: '#f4f1ec' }),
      grass: std({ map: tex('grass', 14, 14) }),
      black: std({ color: '#1f1d1b', roughness: 0.5, metalness: 0.4 }),
      steel: std({ color: '#9a9590', roughness: 0.35, metalness: 0.8 }),
      stone: std({ color: '#5e5a56', roughness: 0.95, flatShading: true }),
      stoneLight: std({ color: '#837d76', roughness: 0.95, flatShading: true }),
      glass: new THREE.MeshStandardMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
      chairFrame: std({ color: '#5fa89a', roughness: 0.5, metalness: 0.3 }),
      chairSeat: std({ color: '#c9d65a', roughness: 0.9, side: THREE.DoubleSide }),
      leaf: std({ color: '#4f7a3a', roughness: 0.9, flatShading: true }),
      leafDark: std({ color: '#3b5f2d', roughness: 0.9, flatShading: true }),
      trunk: std({ color: '#5a4334' }),
      bucket: std({ color: '#b98b55', roughness: 0.6 }),
      warm: new THREE.MeshStandardMaterial({ color: '#ffcf8a', emissive: '#ffb25a', emissiveIntensity: 1.6 }),
      hat: std({ color: '#f3efe6' }),
    };
  }, []);
}

export type Materials = ReturnType<typeof useMaterials>;

export function ProceduralSauna({ ceilingVisible, onWalk }: { ceilingVisible: boolean; onWalk: (e: ThreeEvent<PointerEvent>) => void }) {
  const m = useMaterials();
  return (
    <group>
      <Room m={m} ceilingVisible={ceilingVisible} onWalk={onWalk} />
      <Terrace m={m} onWalk={onWalk} />
      <Surroundings m={m} />
    </group>
  );
}

/* ───────── 멍때리는 방 ───────── */
function Room({ m, ceilingVisible, onWalk }: { m: Materials; ceilingVisible: boolean; onWalk: (e: ThreeEvent<PointerEvent>) => void }) {
  const benchX0 = 1.35;
  const benchLen = W - benchX0;
  return (
    <group name="room">
      {/* 바닥: 목재 슬랫 (걸을 수 있는 면) */}
      <mesh name="walkable" position={[W / 2, -0.04, D / 2]} material={m.floor} receiveShadow onPointerUp={onWalk}>
        <boxGeometry args={[W, 0.08, D]} />
      </mesh>
      {/* 바닥 슬래브 */}
      <Box size={[W + T * 2, 0.3, D + T * 2]} position={[W / 2, -0.23, D / 2]} material={m.white} />

      {/* 뒤쪽 벽: 붉은 벽돌 + 오른쪽은 목재 세로 슬랫 마감 */}
      <Box size={[W + T * 2, H, T]} position={[W / 2, H / 2, -T / 2]} material={m.brickBack} />
      <Slats from={[benchX0, 0, 0.005]} length={benchLen} height={H} axis="x" material={m.slatWall} />
      {/* 왼쪽 벽: 벽돌 */}
      <Box size={[T, H, D]} position={[-T / 2, H / 2, D / 2]} material={m.brickSide} />
      {/* 오른쪽 벽: 슬랫, 리셉션 쪽 목재 문 */}
      <Box size={[T, H, 1.6]} position={[W + T / 2, H / 2, 0.8]} material={m.slatWallSide} />
      <Box size={[T, H, 0.5]} position={[W + T / 2, H / 2, D - 0.25]} material={m.slatWallSide} />
      <Box size={[T, H - 2.05, 1.1]} position={[W + T / 2, 2.05 + (H - 2.05) / 2, 2.15]} material={m.slatWallSide} />
      <group position={[W + 0.04, 0, 1.6]}>
        <Box size={[0.06, 2.05, 1.1]} position={[0, 1.025, 0.55]} material={m.benchDark} />
        {/* U자 손잡이 */}
        <mesh position={[-0.06, 1.05, 0.95]} rotation={[0, 0, Math.PI / 2]} material={m.steel} castShadow>
          <torusGeometry args={[0.07, 0.012, 8, 24, Math.PI]} />
        </mesh>
      </group>

      {/* 앞쪽 벽: 마당을 향한 통창 + 테라스로 나가는 유리문 */}
      <FrontGlass m={m} />

      {/* 천장: 실내에 들어가면 보이고, 모형 시점에서는 걷어낸다 */}
      {ceilingVisible && (
        <group name="ceiling">
          <Box size={[W, 0.06, D]} position={[W / 2, H + 0.03, D / 2]} material={m.slatCeil} cast={false} />
          <Box size={[W + T * 2, 0.25, D + T * 2]} position={[W / 2, H + 0.185, D / 2]} material={m.white} cast={false} />
        </group>
      )}
      {/* 천장이 있을 때만 생기는 벽 위 띠 (모형 시점에서는 단면처럼 보이게) */}

      {/* 2단 벤치 */}
      <Bench m={m} x0={benchX0} length={benchLen} />
      {/* 등받이 슬랫 */}
      {[1.25, 1.45].map((y) => (
        <Box key={y} size={[benchLen - 0.1, 0.08, 0.03]} position={[benchX0 + benchLen / 2, y, 0.02]} material={m.bench} />
      ))}
      {/* 벤치 아래 간접 조명 */}
      <mesh position={[benchX0 + benchLen / 2, 0.08, 1.12]} material={m.warm}>
        <boxGeometry args={[benchLen - 0.2, 0.02, 0.02]} />
      </mesh>

      {/* 사우나 스토브: 벽돌로 쌓은 몸체 + 사우나 스톤 */}
      <Stove m={m} />

      {/* 나무 바가지와 국자 */}
      <group position={[1.62, 0.5, 0.95]}>
        <mesh material={m.bucket} castShadow position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.15, 0.12, 0.22, 20]} />
        </mesh>
        <mesh material={m.benchDark} position={[0.05, 0.3, 0.05]} rotation={[0.3, 0, -0.6]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.45, 8]} />
        </mesh>
      </group>
      {/* 사우나 모자 */}
      <mesh position={[3.4, 1.0, 0.25]} material={m.hat} castShadow>
        <coneGeometry args={[0.17, 0.2, 18]} />
      </mesh>

      {/* 실내 조명: 스토브 쪽 따뜻한 빛 */}
      <pointLight position={[0.9, 1.6, 0.9]} intensity={2.2} distance={5} color="#ffb877" />
      <pointLight position={[3, 2.2, 1.6]} intensity={1.4} distance={6} color="#ffe2b8" />
    </group>
  );
}

function FrontGlass({ m }: { m: Materials }) {
  const z = D + T / 2;
  const winX: [number, number] = [0, 3.05];
  const doorX: [number, number] = [3.15, 4.0];
  const frame = 0.05;
  return (
    <group name="front">
      {/* 낮은 벽 + 통창 */}
      <Box size={[winX[1] - winX[0], 0.45, T]} position={[(winX[0] + winX[1]) / 2, 0.225, z]} material={m.slatWall} />
      <mesh position={[(winX[0] + winX[1]) / 2, 0.45 + (H - 0.45) / 2, z]} material={m.glass} renderOrder={2}>
        <boxGeometry args={[winX[1] - winX[0], H - 0.45, 0.02]} />
      </mesh>
      {[winX[0] + frame / 2, 1.55, winX[1] - frame / 2].map((x) => (
        <Box key={x} size={[frame, H - 0.45, frame]} position={[x, 0.45 + (H - 0.45) / 2, z]} material={m.black} />
      ))}
      <Box size={[winX[1] - winX[0], frame, frame]} position={[(winX[0] + winX[1]) / 2, H - frame / 2, z]} material={m.black} />
      <Box size={[winX[1] - winX[0], frame, frame]} position={[(winX[0] + winX[1]) / 2, 0.45, z]} material={m.black} />
      {/* 기둥 */}
      <Box size={[0.1, H, T]} position={[3.1, H / 2, z]} material={m.slatWall} />
      {/* 유리문 (테라스로) */}
      <group position={[doorX[0], 0, z]}>
        <mesh position={[(doorX[1] - doorX[0]) / 2, 1.0, 0]} material={m.glass} renderOrder={2}>
          <boxGeometry args={[doorX[1] - doorX[0], 2.0, 0.02]} />
        </mesh>
        {[
          [doorX[1] - doorX[0], 0.05, (doorX[1] - doorX[0]) / 2, 2.0],
          [doorX[1] - doorX[0], 0.05, (doorX[1] - doorX[0]) / 2, 0.025],
        ].map(([w, h, x, y]) => (
          <Box key={y} size={[w, h, 0.05]} position={[x, y, 0]} material={m.black} />
        ))}
        {[0.025, doorX[1] - doorX[0] - 0.025].map((x) => (
          <Box key={x} size={[0.05, 2.0, 0.05]} position={[x, 1.0, 0]} material={m.black} />
        ))}
        <Box size={[0.03, 0.4, 0.04]} position={[0.12, 1.05, 0.05]} material={m.steel} />
      </group>
      <Box size={[W - doorX[1], H, T]} position={[(doorX[1] + W) / 2, H / 2, z]} material={m.slatWall} />
      <Box size={[doorX[1] - doorX[0], H - 2.0, T]} position={[(doorX[0] + doorX[1]) / 2, 2.0 + (H - 2.0) / 2, z]} material={m.slatWall} />
    </group>
  );
}

function Bench({ m, x0, length }: { m: Materials; x0: number; length: number }) {
  const slats = (y: number, z0: number, depth: number) =>
    Array.from({ length: 5 }, (_, i) => {
      const d = depth / 5;
      return <Box key={`${y}-${i}`} size={[length, 0.04, d - 0.015]} position={[x0 + length / 2, y, z0 + d * i + d / 2]} material={m.bench} />;
    });
  return (
    <group name="bench">
      {/* 위 칸 */}
      {slats(0.93, 0.0, 0.6)}
      <Box size={[length, 0.9, 0.04]} position={[x0 + length / 2, 0.45, 0.6]} material={m.bench} />
      {/* 아래 칸 (발판 겸 의자) */}
      {slats(0.48, 0.62, 0.55)}
      <Box size={[length, 0.46, 0.04]} position={[x0 + length / 2, 0.23, 1.16]} material={m.bench} />
      {/* 옆 마감 */}
      <Box size={[0.04, 0.95, 1.18]} position={[x0, 0.475, 0.59]} material={m.benchDark} />
    </group>
  );
}

function Stove({ m }: { m: Materials }) {
  const stones = useMemo(() => {
    const r = (s: number) => {
      const x = Math.sin(s * 91.7) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 34 }, (_, i) => ({
      p: [0.2 + r(i + 1) * 0.75, 0.88 + r(i + 7) * 0.12 + (i > 22 ? 0.08 : 0), 0.22 + r(i + 3) * 0.55] as [number, number, number],
      s: 0.07 + r(i + 11) * 0.05,
      rot: [r(i + 2) * 3, r(i + 5) * 3, 0] as [number, number, number],
      light: r(i + 9) > 0.6,
    }));
  }, []);
  return (
    <group name="stove">
      <Box size={[1.1, 0.85, 0.85]} position={[0.6, 0.425, 0.475]} material={m.brickStove} />
      {/* 금속 테두리 */}
      <Box size={[1.0, 0.06, 0.75]} position={[0.6, 0.86, 0.475]} material={m.black} />
      {stones.map((s, i) => (
        <mesh key={i} position={s.p} rotation={s.rot} material={s.light ? m.stoneLight : m.stone} castShadow>
          <dodecahedronGeometry args={[s.s, 0]} />
        </mesh>
      ))}
      {/* 벽돌 선반 (렌더링의 벽 위 선반) */}
      <Box size={[1.3, 0.06, 0.32]} position={[0.65, 1.75, 0.16]} material={m.benchDark} />
    </group>
  );
}

/* ───────── 외기욕 테라스 ───────── */
function Terrace({ m, onWalk }: { m: Materials; onWalk: (e: ThreeEvent<PointerEvent>) => void }) {
  const z0 = D + T;
  const zc = z0 + TD / 2;
  return (
    <group name="terrace">
      <mesh name="walkable" position={[W / 2, -0.04, zc]} material={m.deck} receiveShadow onPointerUp={onWalk}>
        <boxGeometry args={[W + T * 2, 0.08, TD]} />
      </mesh>
      <Box size={[W + T * 2, -GY - 0.08, TD]} position={[W / 2, (GY - 0.08) / 2, zc]} material={m.white} />
      {/* 유리 난간 + 검은 손잡이 */}
      <GlassRail m={m} from={[-T, z0 + TD]} to={[W + T, z0 + TD]} />
      <GlassRail m={m} from={[-T, z0]} to={[-T, z0 + TD]} />
      {/* 의자 두 개 */}
      <Chair m={m} position={[1.0, 0, z0 + 1.1]} rotationY={Math.PI * 0.95} />
      <Chair m={m} position={[2.1, 0, z0 + 1.15]} rotationY={Math.PI * 1.05} />
      {/* 화분 */}
      <group position={[W - 0.3, 0, z0 + TD - 0.35]}>
        <Box size={[0.5, 0.45, 0.5]} position={[0, 0.225, 0]} material={m.brickStove} />
        <Shrub m={m} position={[0, 0.5, 0]} scale={0.45} />
      </group>
    </group>
  );
}

function GlassRail({ m, from, to }: { m: Materials; from: [number, number]; to: [number, number] }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz);
  const cx = (from[0] + to[0]) / 2;
  const cz = (from[1] + to[1]) / 2;
  return (
    <group position={[cx, 0, cz]} rotation={[0, ang - Math.PI / 2, 0]}>
      <mesh position={[0, 0.5, 0]} material={m.glass} renderOrder={2}>
        <boxGeometry args={[len, 1.0, 0.02]} />
      </mesh>
      <Box size={[len, 0.04, 0.05]} position={[0, 1.02, 0]} material={m.black} />
    </group>
  );
}

function Chair({ m, position, rotationY }: { m: Materials; position: [number, number, number]; rotationY: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} name="chair">
      {[-0.27, 0.27].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Box size={[0.03, 0.03, 1.0]} position={[0, 0.32, 0]} rotation={[0.55, 0, 0]} material={m.chairFrame} />
          <Box size={[0.03, 0.03, 0.85]} position={[0, 0.3, 0.05]} rotation={[-0.75, 0, 0]} material={m.chairFrame} />
        </group>
      ))}
      <mesh position={[0, 0.4, 0.06]} rotation={[-1.05, 0, 0]} material={m.chairSeat} castShadow>
        <planeGeometry args={[0.52, 0.95]} />
      </mesh>
    </group>
  );
}

/* ───────── 주변: 마당, 나무, 1층의 다른 공간 (단순 매스) ───────── */
function Surroundings({ m }: { m: Materials }) {
  return (
    <group name="surroundings">
      <mesh position={[4, GY, 7]} rotation={[-Math.PI / 2, 0, 0]} material={m.grass} receiveShadow>
        <planeGeometry args={[40, 30]} />
      </mesh>
      <Tree m={m} position={[1.2, GY, 9]} scale={1.25} />
      <Tree m={m} position={[6.5, GY, 10.5]} scale={1.5} />
      <Tree m={m} position={[-4.5, GY, 8.5]} scale={0.9} />
      <Shrub m={m} position={[3.2, GY + 0.3, 7.2]} scale={0.9} />
      <Shrub m={m} position={[-0.8, GY + 0.3, 6.6]} scale={0.7} />
      {/* 1층의 다른 공간: 리셉션·로비 쪽 매스 */}
      {/* 상세 모델 범위 밖이라 낮은 벽으로만 표시한다 */}
      <Mass m={m} position={[W + T, 0, -T]} size={[5.2, 1.0, D + T * 2]} name="reception" />
      <Mass m={m} position={[W + T + 5.2, 0, -T]} size={[3.6, 1.0, D + T * 2]} name="lobby" />
      {/* 담장 */}
      <Box size={[22, 1.2, 0.3]} position={[4, GY + 0.6, 14]} material={m.brickSide} />
    </group>
  );
}

function Mass({ m, position, size, name }: { m: Materials; position: [number, number, number]; size: [number, number, number]; name: string }) {
  const [w, h, d] = size;
  return (
    <group position={position} name={name}>
      <Box size={[w, 0.3, d]} position={[w / 2, -0.15, d / 2]} material={m.white} />
      <Box size={[w, h, T]} position={[w / 2, h / 2, T / 2]} material={m.plaster} />
      <Box size={[T, h, d]} position={[w - T / 2, h / 2, d / 2]} material={m.plaster} />
      <Box size={[w, 0.9, T]} position={[w / 2, 0.45, d - T / 2]} material={m.plaster} />
      <mesh position={[w / 2, 0.01, d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w - T * 2, d - T * 2]} />
        <meshStandardMaterial color="#d9cfc1" />
      </mesh>
    </group>
  );
}

function Tree({ m, position, scale = 1 }: { m: Materials; position: [number, number, number]; scale?: number }) {
  const pads: [number, number, number, number][] = [
    [0, 3.2, 0, 1.0],
    [0.9, 2.6, 0.3, 0.75],
    [-0.8, 2.4, -0.2, 0.7],
    [0.2, 1.9, 0.8, 0.6],
    [-0.3, 3.8, 0.2, 0.6],
  ];
  return (
    <group position={position} scale={scale}>
      <mesh material={m.trunk} position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 2.8, 8]} />
      </mesh>
      {pads.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1, 0.45, 1]} material={i % 2 ? m.leafDark : m.leaf} castShadow>
          <icosahedronGeometry args={[r, 1]} />
        </mesh>
      ))}
    </group>
  );
}

function Shrub({ m, position, scale = 1 }: { m: Materials; position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {[
        [0, 0, 0, 0.5],
        [0.35, -0.05, 0.1, 0.38],
        [-0.3, -0.05, -0.1, 0.36],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} material={i ? m.leafDark : m.leaf} castShadow>
          <icosahedronGeometry args={[r, 1]} />
        </mesh>
      ))}
    </group>
  );
}

/** 벽면 세로 슬랫 */
function Slats({ from, length, height, axis, material }: { from: [number, number, number]; length: number; height: number; axis: 'x'; material: THREE.Material }): ReactNode {
  const n = Math.round(length / 0.11);
  const w = length / n;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[from[0] + w * i + w / 2, from[1] + height / 2, from[2] + 0.02]} material={material} castShadow receiveShadow>
          <boxGeometry args={axis === 'x' ? [w - 0.012, height, 0.035] : [0.035, height, w - 0.012]} />
        </mesh>
      ))}
    </group>
  );
}
