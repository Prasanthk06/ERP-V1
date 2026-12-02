import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import glassVertexShader from '@/shaders/glass.vertex.glsl?raw';
import glassFragmentShader from '@/shaders/glass.fragment.glsl?raw';
import type { PointerState } from '@/hooks/usePointerPosition';

interface CurvedGlassBackgroundProps {
  pointerRef: React.MutableRefObject<PointerState>;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

export const CurvedGlassBackground: React.FC<CurvedGlassBackgroundProps> = ({
  pointerRef,
  scrollProgressRef,
  reducedMotion,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const { size, viewport } = useThree();
  const smoothPtr = useRef(new THREE.Vector2(0, 0));

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uResolution: { value: new THREE.Vector2(size.width, size.height) },
      uScrollProgress: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    uniforms.uResolution.value.set(size.width, size.height);
  }, [size.width, size.height, uniforms]);

  useEffect(() => {
    const mat = matRef.current;
    return () => {
      mat?.dispose();
    };
  }, []);

  useFrame((state, delta) => {
    if (!matRef.current) return;
    if (!reducedMotion) {
      matRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
      const ptr = pointerRef.current;
      const damp = Math.min(1, delta * 3.0);
      smoothPtr.current.x = THREE.MathUtils.lerp(
        smoothPtr.current.x,
        ptr.active ? ptr.ndcX : 0,
        damp
      );
      smoothPtr.current.y = THREE.MathUtils.lerp(
        smoothPtr.current.y,
        ptr.active ? ptr.ndcY : 0,
        damp
      );
      matRef.current.uniforms.uPointer.value.copy(smoothPtr.current);
    }
    matRef.current.uniforms.uScrollProgress.value = scrollProgressRef.current;
  });

  // Scale plane generously so it fills entire camera frustum behind the sculpture
  return (
    <mesh position={[0, 0, -4.5]} scale={[viewport.width * 2.4, viewport.height * 2.4, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={glassVertexShader}
        fragmentShader={glassFragmentShader}
        uniforms={uniforms}
        depthWrite={false}
      />
    </mesh>
  );
};
