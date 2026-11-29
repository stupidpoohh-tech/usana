import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { CameraControls, Html, useProgress } from '@react-three/drei';
import CameraControlsImpl from 'camera-controls';
import { ArrowLeft, Building2, Footprints, Move3d } from 'lucide-react';
import { DIM, MARKERS, MODEL, VIEWS, WALK, zoneAt, type Vec3, type ViewPoint, type Zone } from './scene';
import { ProceduralSauna } from './ProceduralSauna';
import { GlbModel } from './GlbModel';
import './tour3d.css';

/* 실제 3D 장면 PoC.
 * - 모형 시점(orbit): 건물 모형을 자유롭게 돌리고, 끌어 옮기고, 확대·축소한다.
 * - 실내 시점(inside): 카메라가 실제로 방 안 좌표로 들어가 그 자리에서 고개를 돌린다.
 *   바닥을 누르거나 방향키/WASD로 걷고, 휠·핀치는 시야각(줌)을 바꾼다.
 */

const ACTION = CameraControlsImpl.ACTION;
const LOOK_R = 0.05; // 실내 시점: 카메라와 회전 중심 사이 거리 (제자리에서 둘러보기)

type Phase = 'moving' | 'idle';

export default function Tour3D() {
  const [viewId, setViewId] = useState('overview');
  const [zone, setZone] = useState<Zone>('outside');
  const [mode, setMode] = useState<'orbit' | 'inside'>('orbit');
  const [phase, setPhase] = useState<Phase>('idle');
  const [anchors, setAnchors] = useState<Record<string, Partial<Pick<ViewPoint, 'position' | 'target'>>>>({});
  const controls = useRef<CameraControls>(null);
  const small = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;

  const views = useMemo(() => VIEWS.map((v) => ({ ...v, ...anchors[v.id] })), [anchors]);
  const viewOf = useCallback((id: string) => views.find((v) => v.id === id) ?? views[0], [views]);

  const go = useCallback(
    async (id: string, instant = false) => {
      const c = controls.current;
      if (!c) return;
      const v = viewOf(id);
      setViewId(id);
      setPhase('moving');
      configure(c, 'transition');
      c.zoomTo(1, !instant);
      // 1) 실제 목표 지점을 바라보며 날아간다
      await c.setLookAt(...v.position, ...v.target, !instant);
      // 2) 실내라면 같은 방향을 유지한 채 회전 중심을 눈앞으로 당겨 '제자리 둘러보기'로 바꾼다
      if (v.mode === 'inside') {
        const p = new THREE.Vector3(...v.position);
        const dir = new THREE.Vector3(...v.target).sub(p).normalize();
        const t = p.clone().addScaledVector(dir, LOOK_R);
        await c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false);
      }
      configure(c, v.mode);
      setMode(v.mode);
      setZone(v.zone);
      setPhase('idle');
    },
    [viewOf],
  );

  // 바닥을 눌러 걷기 (실내) / 모형 시점에서 바닥을 누르면 그 구역으로 들어가기
  const down = useRef({ x: 0, y: 0 });
  const onWalk = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (Math.hypot(e.nativeEvent.clientX - down.current.x, e.nativeEvent.clientY - down.current.y) > 6) return;
      // 유리를 제외하고 가장 가까이 맞은 면이 바닥일 때만
      const first = e.intersections.find((i) => !((i.object as THREE.Mesh).material as THREE.Material)?.transparent);
      if (first?.object !== e.object) return;
      e.stopPropagation();
      const c = controls.current;
      if (!c || phase === 'moving') return;
      const z = zoneAt(e.point.z);
      if (mode === 'orbit') {
        go(z === 'room' ? 'room' : 'terrace');
        return;
      }
      const b = WALK[z];
      const x = THREE.MathUtils.clamp(e.point.x, b.x[0], b.x[1]);
      const zz = THREE.MathUtils.clamp(e.point.z, b.z[0], b.z[1]);
      const pos = c.getPosition(new THREE.Vector3());
      const tgt = c.getTarget(new THREE.Vector3());
      const dir = tgt.sub(pos).normalize();
      const np = new THREE.Vector3(x, DIM.eye, zz);
      const nt = np.clone().addScaledVector(dir, LOOK_R);
      setPhase('moving');
      c.setLookAt(np.x, np.y, np.z, nt.x, nt.y, nt.z, true).then(() => {
        setZone(z);
        setPhase('idle');
      });
    },
    [mode, phase, go],
  );

  // 개발 서버에서만 테스트용으로 카메라 제어 객체를 노출
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __t3?: unknown }).__t3 = controls;
  });

  useEffect(() => {
    const t = setTimeout(() => go('overview', true), 0);
    return () => clearTimeout(t);
  }, [go]);

  const current = viewOf(viewId);
  const shown = (mk: (typeof MARKERS)[number]) => mk.zones.includes(zone) && phase === 'idle' && mk.goTo !== viewId;

  return (
    <div className="t3">
      <header className="t3-top">
        <a className="t3-brand" href="#/">
          USANA
        </a>
        <div className="t3-title">
          <strong>3D 공간 실험</strong>
          <span>1층 · 멍때리는 방 & 외기욕 테라스 (PoC)</span>
        </div>
        <a className="t3-btn" href="#/s/1f-sauna">
          <ArrowLeft size={15} /> <span>기존 투어</span>
        </a>
      </header>

      <div
        className="t3-canvas"
        onPointerDown={(e) => {
          down.current = { x: e.clientX, y: e.clientY };
        }}
      >
        <Canvas
          shadows={!small}
          dpr={[1, small ? 1.6 : 2]}
          camera={{ position: VIEWS[0].position, fov: 50, near: 0.03, far: 200 }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#e7eef0']} />
          <fog attach="fog" args={['#e7eef0', 28, 70]} />
          <hemisphereLight args={['#fff6e8', '#8a7a66', 0.9]} />
          <ambientLight intensity={0.15} />
          <directionalLight
            position={[-7, 13, 15]}
            intensity={2.3}
            color="#fff1dc"
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-14}
            shadow-camera-right={14}
            shadow-camera-top={14}
            shadow-camera-bottom={-14}
            shadow-bias={-0.0004}
          />
          <Suspense fallback={<Loader />}>
            <Model ceiling={zone !== 'outside'} onWalk={onWalk} onAnchors={setAnchors} />
            {MODEL.type === 'procedural' && (
              <>
                <Html position={[8.5, 1.6, 1.6]} center zIndexRange={[10, 0]}>
                  <span className={`t3-tag ${zone === 'outside' ? '' : 'is-hidden'}`}>리셉션 · 로비 (단순 매스)</span>
                </Html>
              </>
            )}
          </Suspense>
          <CeilingWatcher />
          <WalkKeys enabled={mode === 'inside' && phase === 'idle'} zone={zone} controls={controls} onZone={setZone} />

          {/* Html 마커는 한 번만 만들고 보이기만 바꾼다 (잦은 마운트·해제 방지) */}
          {MARKERS.map((mk) => (
            <Html key={mk.id} position={mk.position} center zIndexRange={[20, 0]}>
              <button type="button" className={`t3-marker t3-marker-${mk.kind} ${shown(mk) ? '' : 'is-hidden'}`} tabIndex={shown(mk) ? 0 : -1} aria-hidden={!shown(mk)} onClick={() => go(mk.goTo)}>
                {mk.kind === 'move' ? <Footprints size={14} /> : <Move3d size={14} />}
                <span>{mk.label}</span>
              </button>
            </Html>
          ))}

          <CameraControls ref={controls} makeDefault smoothTime={0.28} draggingSmoothTime={0.08} />
        </Canvas>

        <div className="t3-help" aria-live="polite">
          {phase === 'moving'
            ? '이동 중…'
            : mode === 'orbit'
              ? '드래그로 돌려보기 · 두 손가락/오른쪽 드래그로 옮기기 · 휠/핀치로 확대 · 바닥을 누르면 들어가기'
              : '드래그로 둘러보기 · 바닥을 눌러 걷기 · 방향키/WASD · 휠/핀치로 확대'}
        </div>

        {mode === 'inside' && (
          <button type="button" className="t3-back" onClick={() => go('overview')}>
            <Building2 size={16} /> 건물 전체 보기
          </button>
        )}
      </div>

      <nav className="t3-views" aria-label="시점">
        {views.map((v) => (
          <button key={v.id} type="button" className={v.id === current.id ? 'is-on' : ''} aria-pressed={v.id === current.id} onClick={() => go(v.id)}>
            {v.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function configure(c: CameraControls, m: 'orbit' | 'inside' | 'transition') {
  if (m === 'transition') {
    c.minDistance = 0;
    c.maxDistance = Infinity;
    c.minPolarAngle = 0;
    c.maxPolarAngle = Math.PI;
    return;
  }
  if (m === 'orbit') {
    c.minDistance = 3;
    c.maxDistance = 45;
    c.minPolarAngle = 0.12;
    c.maxPolarAngle = Math.PI * 0.47;
    c.azimuthRotateSpeed = 1;
    c.polarRotateSpeed = 1;
    c.dollyToCursor = true;
    c.minZoom = 1;
    c.maxZoom = 1;
    c.mouseButtons.left = ACTION.ROTATE;
    c.mouseButtons.right = ACTION.TRUCK;
    c.mouseButtons.middle = ACTION.DOLLY;
    c.mouseButtons.wheel = ACTION.DOLLY;
    c.touches.one = ACTION.TOUCH_ROTATE;
    c.touches.two = ACTION.TOUCH_DOLLY_TRUCK;
    c.touches.three = ACTION.TOUCH_TRUCK;
  } else {
    c.minDistance = LOOK_R;
    c.maxDistance = LOOK_R;
    c.minPolarAngle = 0.35;
    c.maxPolarAngle = Math.PI - 0.35;
    // 회전 중심이 눈앞에 있으므로, 부호를 바꿔 '장면을 붙잡고 끄는' 느낌으로 만든다
    c.azimuthRotateSpeed = -0.35;
    c.polarRotateSpeed = -0.35;
    c.dollyToCursor = false;
    c.minZoom = 1;
    c.maxZoom = 2.6;
    c.mouseButtons.left = ACTION.ROTATE;
    c.mouseButtons.right = ACTION.NONE;
    c.mouseButtons.middle = ACTION.NONE;
    c.mouseButtons.wheel = ACTION.ZOOM;
    c.touches.one = ACTION.TOUCH_ROTATE;
    c.touches.two = ACTION.TOUCH_ZOOM;
    c.touches.three = ACTION.NONE;
  }
}

function Model({ ceiling, onWalk, onAnchors }: { ceiling: boolean; onWalk: (e: ThreeEvent<PointerEvent>) => void; onAnchors: (p: Record<string, Partial<Pick<ViewPoint, 'position' | 'target'>>>) => void }) {
  const visible = useCeiling(ceiling);
  if (MODEL.type === 'glb')
    return <GlbModel url={MODEL.url} scale={MODEL.scale} position={MODEL.position} rotationY={MODEL.rotationY} ceilingVisible={visible} onWalk={onWalk} onAnchors={onAnchors} />;
  return <ProceduralSauna ceilingVisible={visible} onWalk={onWalk} />;
}

/* 천장은 카메라가 실제로 방 안에 있을 때만 덮는다 (밖에서는 인형의 집처럼 단면) */
let cameraInRoom = false;
const roomListeners = new Set<() => void>();
function CeilingWatcher() {
  useFrame(({ camera }) => {
    const p = camera.position;
    // 방 안이나 테라스에 서 있으면 천장을 덮고, 위에서 내려다볼 때만 걷어낸다
    const inside = p.x > -0.6 && p.x < DIM.roomW + 0.6 && p.z > -0.1 && p.z < DIM.roomD + DIM.wall + DIM.terraceD + 0.2 && p.y < DIM.roomH;
    if (inside !== cameraInRoom) {
      cameraInRoom = inside;
      roomListeners.forEach((l) => l());
    }
  });
  return null;
}
function useCeiling(hint: boolean) {
  const [v, setV] = useState(cameraInRoom || hint);
  useEffect(() => {
    const on = () => setV(cameraInRoom);
    roomListeners.add(on);
    on();
    return () => {
      roomListeners.delete(on);
    };
  }, []);
  return v;
}

/* 방향키 / WASD 걷기 */
function WalkKeys({ enabled, zone, controls, onZone }: { enabled: boolean; zone: Zone; controls: React.RefObject<CameraControls | null>; onZone: (z: Zone) => void }) {
  const keys = useRef(new Set<string>());
  const { invalidate } = useThree();
  useEffect(() => {
    const d = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      keys.current.add(e.key.toLowerCase());
      invalidate();
    };
    const u = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', d);
    window.addEventListener('keyup', u);
    return () => {
      window.removeEventListener('keydown', d);
      window.removeEventListener('keyup', u);
    };
  }, [invalidate]);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!enabled || !c || zone === 'outside') return;
    const k = keys.current;
    const f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
    const s = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    if (!f && !s) return;
    c.getPosition(tmp.p);
    c.getTarget(tmp.t);
    const dir = tmp.t.clone().sub(tmp.p);
    dir.y = 0;
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const step = 1.4 * Math.min(dt, 0.05);
    const np = tmp.p.clone().addScaledVector(dir, f * step).addScaledVector(right, s * step);
    // 방과 테라스는 유리문을 지날 때만 오갈 수 있게 한다
    const z = zoneAt(np.z);
    const nearDoor = np.x > 3.2 && np.x < 3.95;
    const b = z === zone || nearDoor ? WALK[z] : WALK[zone as 'room' | 'terrace'];
    const door = nearDoor ? { z: [WALK.room.z[0], WALK.terrace.z[1]] } : null;
    np.x = THREE.MathUtils.clamp(np.x, b.x[0], b.x[1]);
    np.z = THREE.MathUtils.clamp(np.z, door ? door.z[0] : b.z[0], door ? door.z[1] : b.z[1]);
    const offset = tmp.t.clone().sub(tmp.p);
    c.setLookAt(np.x, np.y, np.z, np.x + offset.x, np.y + offset.y, np.z + offset.z, false);
    const nz = zoneAt(np.z);
    if (nz !== zone) onZone(nz);
  });
  return null;
}

function Loader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="t3-loading">모델 불러오는 중… {Math.round(progress)}%</div>
    </Html>
  );
}

export type { Vec3 };
