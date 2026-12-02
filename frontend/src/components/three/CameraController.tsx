import React from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PointerState } from '@/hooks/usePointerPosition';

interface CameraControllerProps {
  pointerRef: React.MutableRefObject<PointerState>;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

export const CameraController: React.FC<CameraControllerProps> = ({
  pointerRef,
  scrollProgressRef,
  reducedMotion,
}) => {
  const { camera } = useThree();

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const ptr = pointerRef.current;
    const sp = scrollProgressRef.current;
    const damp = Math.min(1, delta * 2.6);

    const targetX = ptr.active ? ptr.ndcX * 0.24 : 0;
    const targetY = 0.05 + (ptr.active ? ptr.ndcY * 0.14 : 0) - sp * 0.28;
    const targetZ = 5.4 + sp * 0.35;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, damp);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, damp);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, damp);
    camera.lookAt(0, 0.08, 0);
  });

  return null;
};
