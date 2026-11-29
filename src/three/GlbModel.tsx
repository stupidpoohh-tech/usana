import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import type { Vec3, ViewPoint } from './scene';

/* 원본 건축 GLB/GLTF 교체용.
 * - 모델 안에서 이름이 'walkable'로 시작하는 메시는 바닥을 눌러 이동하는 면이 된다.
 * - 'ceiling'으로 시작하는 노드는 모형 시점에서 숨겨진다(인형의 집처럼 단면 보기).
 * - 빈 노드 'VP_<시점id>'와 'LOOK_<시점id>'가 있으면 그 위치로 시점을 덮어쓴다.
 */
export function GlbModel({
  url, scale = 1, position = [0, 0, 0], rotationY = 0, ceilingVisible, onWalk, onAnchors,
}: {
  url: string;
  scale?: number;
  position?: Vec3;
  rotationY?: number;
  ceilingVisible: boolean;
  onWalk: (e: ThreeEvent<PointerEvent>) => void;
  onAnchors?: (patch: Record<string, Partial<Pick<ViewPoint, 'position' | 'target'>>>) => void;
}) {
  const gltf = useGLTF(url);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [scene]);

  useEffect(() => {
    scene.traverse((o) => {
      if (o.name.toLowerCase().startsWith('ceiling')) o.visible = ceilingVisible;
    });
  }, [scene, ceilingVisible]);

  useEffect(() => {
    if (!onAnchors) return;
    scene.updateMatrixWorld(true);
    const patch: Record<string, Partial<Pick<ViewPoint, 'position' | 'target'>>> = {};
    const v = new THREE.Vector3();
    scene.traverse((o) => {
      const mm = /^(VP|LOOK)_(.+)$/.exec(o.name);
      if (!mm) return;
      o.getWorldPosition(v);
      const p: Vec3 = [v.x * scale + position[0], v.y * scale + position[1], v.z * scale + position[2]];
      patch[mm[2]] = { ...patch[mm[2]], [mm[1] === 'VP' ? 'position' : 'target']: p };
    });
    if (Object.keys(patch).length) onAnchors(patch);
  }, [scene, onAnchors, scale, position]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive
        object={scene}
        onPointerUp={(e: ThreeEvent<PointerEvent>) => {
          if (e.object.name.toLowerCase().startsWith('walkable')) onWalk(e);
        }}
      />
    </group>
  );
}
