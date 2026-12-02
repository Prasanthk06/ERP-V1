import React, { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { MetallicRibbon } from '@/components/three/MetallicRibbon';
import { StudioLighting } from '@/components/three/StudioLighting';
import { EnvironmentMap } from '@/components/three/EnvironmentMap';
import { CurvedGlassBackground } from '@/components/three/CurvedGlassBackground';
import { CameraController } from '@/components/three/CameraController';
import { PointerInteraction } from '@/components/three/PointerInteraction';
import { StaticSculptureFallback } from '@/components/three/StaticSculptureFallback';
import { useWebGLSupport } from '@/hooks/useWebGLSupport';
import { usePerformanceTier } from '@/hooks/usePerformanceTier';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { PointerState } from '@/hooks/usePointerPosition';

interface HeroSceneProps {
  pointerRef: React.MutableRefObject<PointerState>;
  scrollProgressRef: React.MutableRefObject<number>;
}

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export const HeroScene: React.FC<HeroSceneProps> = ({
  pointerRef,
  scrollProgressRef,
}) => {
  const webglSupported = useWebGLSupport();
  const perf = usePerformanceTier();
  const reducedMotion = useReducedMotion();
  const [contextLost, setContextLost] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile, { passive: true });
    const onVisibility = () => setIsVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('resize', checkMobile);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!webglSupported || contextLost) {
    return <StaticSculptureFallback />;
  }

  const tubularSegments = perf.tier === 'low' ? 140 : perf.tier === 'medium' ? 200 : 260;

  return (
    <WebGLErrorBoundary fallback={<StaticSculptureFallback />}>
      <div className="hero-webgl-stage absolute inset-0 z-0" aria-hidden="true">
        <Canvas
          frameloop={isVisible ? 'always' : 'never'}
          dpr={perf.dpr}
          camera={{ position: [0, 0.05, 5.4], fov: 38, near: 0.1, far: 40 }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
          }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
        >
          <color attach="background" args={['#030303']} />
          <StudioLighting />
          <EnvironmentMap />

          <CameraController
            pointerRef={pointerRef}
            scrollProgressRef={scrollProgressRef}
            reducedMotion={reducedMotion}
          />

          <CurvedGlassBackground
            pointerRef={pointerRef}
            scrollProgressRef={scrollProgressRef}
            reducedMotion={reducedMotion}
          />

          <PointerInteraction pointerRef={pointerRef}>
            <MetallicRibbon
              tubularSegments={tubularSegments}
              pointerRef={pointerRef}
              scrollProgressRef={scrollProgressRef}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
            />
          </PointerInteraction>

          {perf.tier === 'high' && !reducedMotion && (
            <EffectComposer multisampling={0}>
              <Bloom
                intensity={0.14}
                luminanceThreshold={0.9}
                luminanceSmoothing={0.25}
                mipmapBlur
              />
            </EffectComposer>
          )}
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
};

export default HeroScene;
