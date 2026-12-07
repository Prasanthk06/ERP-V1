import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { usePerformanceTier } from '@/hooks/usePerformanceTier';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { CorporateService } from '@/types/domain.types';

interface ServiceCoverflowCanvasProps {
  services: CorporateService[];
  getRelativeOffset: (index: number) => number;
  spreadX: number;
  dragDeltaX: number;
  stageWidth: number;
  stageHeight: number;
}

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * High-contrast studio HDR lightbox array engineered for liquid chrome & cobalt titanium.
 */
const CarouselEnvironment: React.FC = () => (
  <Environment resolution={256} frames={1}>
    <group>
      {/* Overhead cool-white softbox */}
      <Lightformer
        form="rect"
        intensity={4.2}
        color="#FFFFFF"
        scale={[22, 6, 1]}
        position={[0, 8, 4]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {/* Left warm-silver chrome bounce */}
      <Lightformer
        form="rect"
        intensity={3.0}
        color="#E8F0FE"
        scale={[10, 6, 1]}
        position={[-8, 1, 5]}
        target={[0, 0, 0]}
      />
      {/* Right electric-blue anodized key light */}
      <Lightformer
        form="rect"
        intensity={3.8}
        color="#2855FF"
        scale={[12, 6, 1]}
        position={[9, 2, 4]}
        target={[0, 0, 0]}
      />
      {/* Lower rim specular */}
      <Lightformer
        form="rect"
        intensity={2.2}
        color="#C9E0FF"
        scale={[14, 3, 1]}
        position={[0, -7, 5]}
        target={[0, 0, 0]}
      />
      {/* Deep obsidian dark core contrast */}
      <Lightformer
        form="ring"
        intensity={0.2}
        color="#040814"
        scale={[14, 14, 1]}
        position={[0, 0, -8]}
      />
    </group>
  </Environment>
);

const useMetallicMaterials = () => {
  return useMemo(() => {
    const mirrorChrome = new THREE.MeshPhysicalMaterial({
      color: '#EEF4FD',
      metalness: 0.96,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      reflectivity: 1,
      envMapIntensity: 1.65,
    });

    const brushedTitanium = new THREE.MeshPhysicalMaterial({
      color: '#CBD7E8',
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.4,
    });

    const cobaltSapphire = new THREE.MeshPhysicalMaterial({
      color: '#2554FF',
      metalness: 0.88,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 0.28,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.7,
    });

    const stealthGunmetal = new THREE.MeshPhysicalMaterial({
      color: '#1B253B',
      metalness: 0.86,
      roughness: 0.24,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.25,
    });

    const coreBeacon = new THREE.MeshStandardMaterial({
      color: '#60A5FA',
      emissive: '#2855FF',
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.2,
    });

    return {
      mirrorChrome,
      brushedTitanium,
      cobaltSapphire,
      stealthGunmetal,
      coreBeacon,
    };
  }, []);
};

interface SculptureMeshProps {
  service: CorporateService;
  serviceIndex: number;
  offset: number;
  spreadX: number;
  dragDeltaX: number;
  bayOffsetY: number;
  isNarrowViewport: boolean;
  reducedMotion: boolean;
  materials: ReturnType<typeof useMetallicMaterials>;
}

const FloatingServiceSculpture: React.FC<SculptureMeshProps> = ({
  service,
  serviceIndex,
  offset,
  spreadX,
  dragDeltaX,
  bayOffsetY,
  isNarrowViewport,
  reducedMotion,
  materials,
}) => {
  const outerGroupRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const floatAnchorRef = useRef<THREE.Group>(null);

  const absOffset = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;

  // Hide offscreen & narrow-viewport side sculptures so nothing clips over active card
  const isVisible = isNarrowViewport ? absOffset === 0 : absOffset <= 1;

  let targetX = 0;
  let targetZ = 110;
  let targetScale = 0.8;
  let targetTiltY = 0;

  if (absOffset === 0) {
    targetX = dragDeltaX * 0.45;
    targetZ = 110;
    targetScale = 0.82;
    targetTiltY = 0;
  } else if (absOffset === 1) {
    targetX = sign * spreadX * 0.96 + dragDeltaX * 0.32;
    targetZ = -140;
    targetScale = 0.68;
    targetTiltY = -sign * 0.42;
  } else {
    targetX = sign * spreadX * 1.56;
    targetZ = -330;
    targetScale = 0.54;
    targetTiltY = -sign * 0.65;
  }

  const targetY = bayOffsetY * (absOffset === 0 ? 1 : absOffset === 1 ? 0.84 : 0.68);

  useFrame((state, delta) => {
    const outer = outerGroupRef.current;
    const spin = spinGroupRef.current;
    const floatAnchor = floatAnchorRef.current;
    if (!outer || !spin || !floatAnchor) return;

    const dt = Math.min(delta, 0.05);
    const speed = 9.5;

    outer.position.x = THREE.MathUtils.damp(outer.position.x, targetX, speed, dt);
    outer.position.y = THREE.MathUtils.damp(outer.position.y, targetY, speed, dt);
    outer.position.z = THREE.MathUtils.damp(outer.position.z, targetZ, speed, dt);

    const desiredScale = isVisible ? targetScale * (absOffset === 0 ? 1 : 0.95) : 0.001;
    const nextScale = THREE.MathUtils.damp(outer.scale.x, desiredScale, speed, dt);
    outer.scale.setScalar(nextScale);
    outer.visible = nextScale > 0.02;

    outer.rotation.y = THREE.MathUtils.damp(outer.rotation.y, targetTiltY, speed, dt);

    if (!reducedMotion && outer.visible) {
      const t = state.clock.elapsedTime;
      // Continuous smooth levitation + organic axial spin
      floatAnchor.position.y = Math.sin(t * 1.7 + serviceIndex * 1.35) * 5.2;
      floatAnchor.rotation.z = Math.sin(t * 0.9 + serviceIndex) * 0.045;
      spin.rotation.y += dt * (absOffset === 0 ? 0.62 : 0.42);
      spin.rotation.x = Math.sin(t * 0.8 + serviceIndex) * 0.14;

      if (ringARef.current) {
        ringARef.current.rotation.z += dt * 0.48;
        ringARef.current.rotation.x += dt * 0.22;
      }
      if (ringBRef.current) {
        ringBRef.current.rotation.y -= dt * 0.55;
        ringBRef.current.rotation.z -= dt * 0.3;
      }
    }
  });

  const slug = service.slug.toLowerCase();
  const cat = service.category.toUpperCase();

  const renderObjectGeometry = () => {
    // 1. Printer / Gyroscopic Precision Core
    if (cat === 'PRINTER' || slug.includes('printer') || service.iconName === 'briefcase') {
      return (
        <group>
          <mesh ref={ringARef} material={materials.mirrorChrome} rotation={[0.4, 0.2, 0]}>
            <torusGeometry args={[38, 4.5, 42, 110]} />
          </mesh>
          <mesh ref={ringBRef} material={materials.cobaltSapphire} rotation={[-0.55, 0.65, 0.3]}>
            <torusGeometry args={[29, 3.6, 36, 96]} />
          </mesh>
          <mesh material={materials.brushedTitanium} rotation={[0.45, 0.45, 0]}>
            <octahedronGeometry args={[15, 0]} />
          </mesh>
          <mesh material={materials.coreBeacon} position={[38, 0, 0]}>
            <sphereGeometry args={[4.2, 24, 24]} />
          </mesh>
        </group>
      );
    }

    // 2. Server / Architectural Metallic Blade Monolith Stack
    if (cat === 'SERVER' || slug.includes('server') || service.iconName === 'layers') {
      return (
        <group rotation={[0.28, -0.45, 0]}>
          {[-20, 0, 20].map((yPos, idx) => (
            <group key={yPos} position={[0, yPos, idx === 1 ? 6 : 0]}>
              <mesh
                material={idx === 1 ? materials.mirrorChrome : materials.stealthGunmetal}
                castShadow
              >
                <boxGeometry args={[64, 10, 44]} />
              </mesh>
              <mesh material={materials.brushedTitanium} position={[0, 5.2, 0]}>
                <boxGeometry args={[61, 1.2, 41]} />
              </mesh>
              <mesh material={materials.coreBeacon} position={[20, 0, 22.3]}>
                <boxGeometry args={[14, 2.4, 1]} />
              </mesh>
              <mesh
                material={materials.cobaltSapphire}
                position={[-16, 0, 22.3]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[2, 2, 1.2, 24]} />
              </mesh>
            </group>
          ))}
          <mesh material={materials.mirrorChrome} position={[-24, 0, -16]}>
            <cylinderGeometry args={[3, 3, 56, 28]} />
          </mesh>
          <mesh material={materials.cobaltSapphire} position={[24, 0, -16]}>
            <cylinderGeometry args={[3, 3, 56, 28]} />
          </mesh>
        </group>
      );
    }

    // 3. Wi-Fi / Concentric Metallic Signal Rings & Transmitter Orb
    if (cat === 'WIFI' || slug.includes('wifi') || service.iconName === 'workflow') {
      return (
        <group>
          <mesh material={materials.mirrorChrome}>
            <sphereGeometry args={[15, 48, 48]} />
          </mesh>
          <mesh material={materials.coreBeacon} position={[0, 15, 0]}>
            <sphereGeometry args={[4.5, 24, 24]} />
          </mesh>
          <mesh ref={ringARef} material={materials.cobaltSapphire} rotation={[1.05, 0.25, 0]}>
            <torusGeometry args={[28, 3.2, 36, 96]} />
          </mesh>
          <mesh ref={ringBRef} material={materials.brushedTitanium} rotation={[-0.95, 0.35, 0.4]}>
            <torusGeometry args={[40, 2.8, 36, 96]} />
          </mesh>
          <mesh material={materials.cobaltSapphire} position={[34, 14, 10]}>
            <sphereGeometry args={[4.8, 28, 28]} />
          </mesh>
        </group>
      );
    }

    // 4. Corporate Operations Advisory / Liquid Chrome Trefoil Torus Knot
    if (service.id.includes('advisory') || service.iconName === 'compass') {
      return (
        <group>
          <mesh material={materials.mirrorChrome}>
            <torusKnotGeometry args={[24, 7.2, 150, 32, 2, 3]} />
          </mesh>
          <mesh ref={ringARef} material={materials.cobaltSapphire} rotation={[0.7, 0.4, 0]}>
            <torusGeometry args={[42, 2.6, 32, 96]} />
          </mesh>
        </group>
      );
    }

    // 5. Compliance / Armored Icosahedron Vault & Gimbal
    if (service.id.includes('compliance') || service.iconName === 'shield') {
      return (
        <group>
          <mesh material={materials.cobaltSapphire}>
            <icosahedronGeometry args={[20, 0]} />
          </mesh>
          <mesh ref={ringARef} material={materials.mirrorChrome} rotation={[0.5, 0.3, 0]}>
            <torusGeometry args={[34, 3.4, 36, 96]} />
          </mesh>
          <mesh ref={ringBRef} material={materials.brushedTitanium} rotation={[-0.6, 0.9, 0.2]}>
            <torusGeometry args={[42, 2.6, 32, 96]} />
          </mesh>
        </group>
      );
    }

    // 6. Default / Enterprise Multi-Node Connected Sculpture
    return (
      <group>
        <mesh material={materials.cobaltSapphire}>
          <dodecahedronGeometry args={[18, 0]} />
        </mesh>
        <mesh ref={ringARef} material={materials.mirrorChrome} rotation={[0.35, 0.5, 0]}>
          <torusGeometry args={[35, 3.6, 36, 96]} />
        </mesh>
        {[0, 1, 2].map((i) => {
          const angle = (i * Math.PI * 2) / 3;
          return (
            <mesh
              key={i}
              material={materials.brushedTitanium}
              position={[Math.cos(angle) * 35, Math.sin(angle) * 14, Math.sin(angle) * 26]}
            >
              <sphereGeometry args={[5.5, 28, 28]} />
            </mesh>
          );
        })}
      </group>
    );
  };

  return (
    <group
      ref={outerGroupRef}
      position={[targetX, targetY, targetZ]}
      scale={isVisible ? targetScale : 0.001}
      visible={isVisible}
    >
      <group ref={floatAnchorRef}>
        <group ref={spinGroupRef}>{renderObjectGeometry()}</group>
      </group>
    </group>
  );
};

export const ServiceCoverflowCanvas: React.FC<ServiceCoverflowCanvasProps> = ({
  services,
  getRelativeOffset,
  spreadX,
  dragDeltaX,
  stageWidth,
  stageHeight,
}) => {
  const perf = usePerformanceTier();
  const reducedMotion = useReducedMotion();
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    setContextLost(false);
  }, [services.length]);

  if (contextLost || stageHeight <= 0 || stageWidth <= 0) {
    return null;
  }

  // Exact match to CSS perspective: 1400px so 1 Three.js world unit == 1 CSS px
  const cameraZ = 1400;
  const fov = (2 * Math.atan(stageHeight / (2 * cameraZ)) * 180) / Math.PI;
  const isNarrowViewport = stageWidth < 768;
  // Exact vertical center of ServiceCardVisual studio showcase bay relative to card vertical center
  const bayOffsetY = stageWidth < 640 ? 103 : 108;

  return (
    <CanvasErrorBoundary>
      <div
        className="pointer-events-none absolute inset-0 z-[35]"
        aria-hidden="true"
      >
        <Canvas
          dpr={perf.dpr}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
          }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.18,
          }}
        >
          <PerspectiveCamera
            makeDefault
            position={[0, 0, cameraZ]}
            fov={fov}
            near={40}
            far={5000}
          />
          <ambientLight intensity={0.45} />
          <directionalLight position={[260, 420, 480]} intensity={2.2} color="#FFFFFF" />
          <directionalLight position={[-320, -180, 320]} intensity={1.3} color="#60A5FA" />
          <pointLight position={[0, 120, 260]} intensity={1.6} distance={900} color="#C9E0FF" />

          <Suspense fallback={null}>
            <CarouselEnvironment />
            <CoverflowObjectsScene
              services={services}
              getRelativeOffset={getRelativeOffset}
              spreadX={spreadX}
              dragDeltaX={dragDeltaX}
              bayOffsetY={bayOffsetY}
              isNarrowViewport={isNarrowViewport}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
};

interface SceneListProps {
  services: CorporateService[];
  getRelativeOffset: (index: number) => number;
  spreadX: number;
  dragDeltaX: number;
  bayOffsetY: number;
  isNarrowViewport: boolean;
  reducedMotion: boolean;
}

const CoverflowObjectsScene: React.FC<SceneListProps> = ({
  services,
  getRelativeOffset,
  spreadX,
  dragDeltaX,
  bayOffsetY,
  isNarrowViewport,
  reducedMotion,
}) => {
  const materials = useMetallicMaterials();

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  return (
    <group>
      {services.map((service, index) => (
        <FloatingServiceSculpture
          key={service.id}
          service={service}
          serviceIndex={index}
          offset={getRelativeOffset(index)}
          spreadX={spreadX}
          dragDeltaX={dragDeltaX}
          bayOffsetY={bayOffsetY}
          isNarrowViewport={isNarrowViewport}
          reducedMotion={reducedMotion}
          materials={materials}
        />
      ))}
    </group>
  );
};

export default ServiceCoverflowCanvas;
