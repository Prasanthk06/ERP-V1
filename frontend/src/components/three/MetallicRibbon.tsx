import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createIntertwinedRibbonGeometries } from '@/components/three/RibbonGeometry';
import { useMetallicRibbonMaterial } from '@/components/three/MetallicMaterial';
import type { PointerState } from '@/hooks/usePointerPosition';

interface MetallicRibbonProps {
  tubularSegments: number;
  pointerRef: React.MutableRefObject<PointerState>;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
  isMobile: boolean;
}

export const MetallicRibbon: React.FC<MetallicRibbonProps> = ({
  tubularSegments,
  pointerRef,
  scrollProgressRef,
  reducedMotion,
  isMobile,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const geometries = useMemo(
    () => createIntertwinedRibbonGeometries(tubularSegments, 32),
    [tubularSegments]
  );

  const { material, shaderUniformsRef } = useMetallicRibbonMaterial();

  useEffect(() => {
    return () => {
      geometries.forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Anchored cleanly in upper-right pocket without touching headline text
  const basePos = useMemo(
    () => (isMobile ? new THREE.Vector3(0, 0.42, 0) : new THREE.Vector3(0.48, 0.72, 0.1)),
    [isMobile]
  );

  const baseScale = isMobile ? 0.48 : 0.62;
  const introScaleRef = useRef(reducedMotion ? baseScale : baseScale * 0.78);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const sp = scrollProgressRef.current;

    if (reducedMotion) {
      groupRef.current.position.set(basePos.x, basePos.y + sp * 0.7, basePos.z);
      groupRef.current.scale.setScalar(baseScale * (1 - sp * 0.16));
      return;
    }

    const t = state.clock.getElapsedTime();
    const damp = Math.min(1, delta * 3.0);
    const ptr = pointerRef.current;

    // Internal ribbon-axis rolling (overall knot stays stationary)
    shaderUniformsRef.current.uTime.value = t;
    shaderUniformsRef.current.uRollSpeed.value = hovered ? 0.65 : 0.42;

    const hoverBoost = hovered ? 1.04 : 1.0;
    const desiredScale = baseScale * hoverBoost * (1 - sp * 0.16);
    introScaleRef.current = THREE.MathUtils.lerp(introScaleRef.current, desiredScale, damp * 1.15);
    groupRef.current.scale.setScalar(introScaleRef.current);

    // Subtle vertical scroll lift only; overall silhouette stays anchored
    const targetX = basePos.x + (ptr.active ? ptr.ndcX * 0.04 : 0);
    const targetY = basePos.y + sp * 0.78;
    const targetZ = basePos.z;

    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, damp);
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, damp);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, damp);

    // Static overall orientation with only whisper-subtle pointer tilt (no whole-object spinning)
    const targetRotX = 0.18 - (ptr.active ? ptr.ndcY * 0.09 : 0) + sp * 0.16;
    const targetRotY = -0.14 + (ptr.active ? ptr.ndcX * 0.12 : 0) + sp * 0.22;
    const targetRotZ = 0.0;

    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, damp);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, damp);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRotZ, damp);
  });

  return (
    <group
      ref={groupRef}
      position={[basePos.x, basePos.y, basePos.z]}
      scale={introScaleRef.current}
      rotation={[0.18, -0.14, 0]}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      {geometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo} material={material} />
      ))}
    </group>
  );
};
