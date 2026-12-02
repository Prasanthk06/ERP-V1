import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import ribbonVertexChunk from '@/shaders/ribbon.vertex.glsl?raw';

export function useMetallicRibbonMaterial() {
  const shaderUniformsRef = useRef({
    uTime: { value: 0 },
    uRollSpeed: { value: 0.42 },
  });

  const material = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7FA8F2'),
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 0.92,
      clearcoatRoughness: 0.06,
      iridescence: 0.06,
      iridescenceIOR: 1.33,
      anisotropy: 0.25,
      envMapIntensity: 1.65,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shaderUniformsRef.current.uTime;
      shader.uniforms.uRollSpeed = shaderUniformsRef.current.uRollSpeed;

      shader.vertexShader = `${ribbonVertexChunk}\n${shader.vertexShader}`
        .replace(
          '#include <beginnormal_vertex>',
          `
          vec3 objectNormal = computeInternalRibbonNormal(vec3(normal));
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3(tangent.xyz);
          #endif
          `
        )
        .replace(
          '#include <begin_vertex>',
          `
          vec3 transformed = computeInternalRibbonPosition(vec3(position));
          `
        );
    };

    mat.customProgramCacheKey = () => 'metallic-blue-internal-roll-v3';
    return mat;
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return { material, shaderUniformsRef };
}
