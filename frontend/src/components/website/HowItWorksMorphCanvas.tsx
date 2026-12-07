import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { usePerformanceTier } from '@/hooks/usePerformanceTier';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useWebGLSupport } from '@/hooks/useWebGLSupport';

interface HowItWorksMorphCanvasProps {
  activeIndex: number;
}

class MorphErrorBoundary extends React.Component<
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

const U_SEGMENTS = 84;
const V_SEGMENTS = 48;

/**
 * Generates 6 deterministic parametric vertex buffers sharing identical (u, v)
 * topology so BufferGeometry positions can smoothly liquefy & morph between any
 * two workflow stages in real time.
 */
function buildMorphShapeBuffers(): {
  geometry: THREE.BufferGeometry;
  targets: Float32Array[];
} {
  const vertexCount = (U_SEGMENTS + 1) * (V_SEGMENTS + 1);
  const targets: Float32Array[] = Array.from(
    { length: 6 },
    () => new Float32Array(vertexCount * 3)
  );

  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let iv = 0; iv <= V_SEGMENTS; iv++) {
    const vNorm = iv / V_SEGMENTS;
    const theta = vNorm * Math.PI; // 0 .. PI
    const vTube = vNorm * Math.PI * 2; // 0 .. 2PI

    for (let iu = 0; iu <= U_SEGMENTS; iu++) {
      const uNorm = iu / U_SEGMENTS;
      const phi = uNorm * Math.PI * 2; // 0 .. 2PI
      const idx = iv * (U_SEGMENTS + 1) + iu;
      const p = idx * 3;

      uvs[idx * 2] = uNorm;
      uvs[idx * 2 + 1] = vNorm;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      // Shape 0 (Explore): Precision Fluted Sphere
      {
        const r = 1.18 + 0.08 * Math.sin(phi * 6) * Math.pow(sinT, 2);
        targets[0][p] = r * sinT * cosP;
        targets[0][p + 1] = r * cosT;
        targets[0][p + 2] = r * sinT * sinP;
      }

      // Shape 1 (Select): Sculpted Torus Ring
      {
        const R = 0.92;
        const r = 0.38;
        const cV = Math.cos(vTube);
        const sV = Math.sin(vTube);
        targets[1][p] = (R + r * cV) * cosP;
        targets[1][p + 1] = r * sV * 1.15;
        targets[1][p + 2] = (R + r * cV) * sinP;
      }

      // Shape 2 (Payment): Chamfered Diamond Octahedron Crystal
      {
        const nx = sinT * cosP;
        const ny = cosT;
        const nz = sinT * sinP;
        const l1 = Math.max(0.45, Math.abs(nx) + Math.abs(ny) + Math.abs(nz));
        const r = 1.28 / Math.pow(l1, 0.72);
        targets[2][p] = r * nx;
        targets[2][p + 1] = r * ny * 1.24;
        targets[2][p + 2] = r * nz;
      }

      // Shape 3 (Five Questions): 5-Lobed Harmonic Core
      {
        const wave = 1 + 0.28 * Math.cos(5 * phi) * Math.sin(2 * theta) + 0.12 * Math.cos(3 * theta);
        const r = 1.06 * wave;
        targets[3][p] = r * sinT * cosP;
        targets[3][p + 1] = r * cosT;
        targets[3][p + 2] = r * sinT * sinP;
      }

      // Shape 4 (AI Synthesis): Twisted (2,3) Trefoil Knotted Ribbon Tube
      {
        const t = phi;
        const tubeR = 0.25;
        const cx = Math.sin(t) + 2 * Math.sin(2 * t);
        const cy = Math.cos(t) - 2 * Math.cos(2 * t);
        const cz = -Math.sin(3 * t);

        const dt = 0.01;
        const t2 = t + dt;
        const tx = Math.sin(t2) + 2 * Math.sin(2 * t2) - cx;
        const ty = Math.cos(t2) - 2 * Math.cos(2 * t2) - cy;
        const tz = -Math.sin(3 * t2) - cz;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        const ux = tx / tLen;
        const uy = ty / tLen;
        const uz = tz / tLen;

        // Orthonormal frame around centerline
        let bx = uy * 0 - uz * 0;
        let by = uz * 1 - ux * 0;
        let bz = ux * 0 - uy * 1;
        if (Math.hypot(bx, by, bz) < 0.05) {
          bx = uy * 1 - uz * 0;
          by = uz * 0 - ux * 1;
          bz = ux * 0 - uy * 0;
        }
        const bLen = Math.hypot(bx, by, bz) || 1;
        bx /= bLen;
        by /= bLen;
        bz /= bLen;

        const nx = uy * bz - uz * by;
        const ny = uz * bx - ux * bz;
        const nz = ux * by - uy * bx;

        const cV = Math.cos(vTube);
        const sV = Math.sin(vTube);
        const scale = 0.36;

        targets[4][p] = (cx * scale) + tubeR * (nx * cV + bx * sV);
        targets[4][p + 1] = (cz * scale * 1.45) + tubeR * (nz * cV + bz * sV);
        targets[4][p + 2] = (cy * scale) + tubeR * (ny * cV + by * sV);
      }

      // Shape 5 (Delivery): Crowned Precision Hyperboloid Emblem
      {
        const flute = 1 + 0.18 * Math.cos(8 * phi) * sinT;
        const waist = 0.65 + 0.55 * Math.pow(cosT, 2);
        const r = 1.05 * flute * waist;
        targets[5][p] = r * sinT * cosP;
        targets[5][p + 1] = 1.24 * cosT * (1 - 0.1 * Math.sin(phi * 4));
        targets[5][p + 2] = r * sinT * sinP;
      }
    }
  }

  for (let iv = 0; iv < V_SEGMENTS; iv++) {
    for (let iu = 0; iu < U_SEGMENTS; iu++) {
      const a = iv * (U_SEGMENTS + 1) + iu;
      const b = a + 1;
      const c = a + (U_SEGMENTS + 1);
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  const initialPos = new Float32Array(targets[0]);
  geometry.setAttribute('position', new THREE.BufferAttribute(initialPos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, targets };
}

const MorphStudioEnvironment: React.FC = () => (
  <Environment resolution={256} frames={1}>
    <group>
      <Lightformer
        form="rect"
        intensity={4.5}
        color="#FFFFFF"
        scale={[18, 5, 1]}
        position={[0, 7, 3]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={3.6}
        color="#2855FF"
        scale={[10, 6, 1]}
        position={[7, 2, 3]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={2.8}
        color="#DDEAFE"
        scale={[10, 5, 1]}
        position={[-7, -1, 4]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="ring"
        intensity={0.25}
        color="#040B1C"
        scale={[12, 12, 1]}
        position={[0, 0, -6]}
      />
    </group>
  </Environment>
);

const MorphingMetallicCore: React.FC<{ activeIndex: number; reducedMotion: boolean }> = ({
  activeIndex,
  reducedMotion,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);

  const { geometry, targets } = useMemo(() => buildMorphShapeBuffers(), []);
  const fromIndexRef = useRef(activeIndex);
  const toIndexRef = useRef(activeIndex);
  const progressRef = useRef(1);
  const snapshotRef = useRef<Float32Array>(new Float32Array(targets[activeIndex]));

  useEffect(() => {
    const clamped = Math.max(0, Math.min(targets.length - 1, activeIndex));
    if (clamped !== toIndexRef.current) {
      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      snapshotRef.current.set(posAttr.array as Float32Array);
      fromIndexRef.current = toIndexRef.current;
      toIndexRef.current = clamped;
      progressRef.current = reducedMotion ? 1 : 0;
    }
  }, [activeIndex, geometry, reducedMotion, targets]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const targetArr = targets[toIndexRef.current];

    if (progressRef.current < 1) {
      progressRef.current = Math.min(1, progressRef.current + dt * 1.45);
      // Cubic smoothstep ease for liquid-metal fluidity
      const t = progressRef.current;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const fromArr = snapshotRef.current;

      for (let i = 0; i < arr.length; i++) {
        arr[i] = fromArr[i] + (targetArr[i] - fromArr[i]) * eased;
      }
      posAttr.needsUpdate = true;
      geometry.computeVertexNormals();
    }

    const group = groupRef.current;
    if (group && !reducedMotion) {
      const elapsed = state.clock.elapsedTime;
      const morphBoost = progressRef.current < 1 ? 1.8 : 0;
      group.rotation.y += dt * (0.52 + morphBoost);
      group.rotation.x = Math.sin(elapsed * 0.65) * 0.16;
      group.position.y = Math.sin(elapsed * 1.55) * 0.09;
    }

    if (outerRingRef.current && !reducedMotion) {
      outerRingRef.current.rotation.z += dt * 0.42;
      outerRingRef.current.rotation.x += dt * 0.18;
    }
    if (innerRingRef.current && !reducedMotion) {
      innerRingRef.current.rotation.y -= dt * 0.52;
      innerRingRef.current.rotation.z -= dt * 0.25;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color="#E5EFFC"
          metalness={0.94}
          roughness={0.09}
          clearcoat={1}
          clearcoatRoughness={0.04}
          iridescence={0.42}
          iridescenceIOR={1.48}
          envMapIntensity={1.65}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Precision orbiting anodized cobalt gimbal rings */}
      <mesh ref={outerRingRef} rotation={[0.55, 0.35, 0]}>
        <torusGeometry args={[1.65, 0.028, 28, 110]} />
        <meshPhysicalMaterial
          color="#2855FF"
          metalness={0.9}
          roughness={0.14}
          clearcoat={1}
          envMapIntensity={1.6}
        />
      </mesh>

      <mesh ref={innerRingRef} rotation={[-0.75, 0.4, 0.25]}>
        <torusGeometry args={[1.48, 0.018, 24, 96]} />
        <meshPhysicalMaterial
          color="#CBD5E1"
          metalness={0.96}
          roughness={0.08}
          envMapIntensity={1.5}
        />
      </mesh>
    </group>
  );
};

const StaticMorphFallback: React.FC<{ activeIndex: number }> = ({ activeIndex }) => (
  <div className="flex h-full w-full items-center justify-center">
    <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-blue-400/25 bg-[radial-gradient(circle_at_35%_30%,rgba(96,165,250,0.35),rgba(15,23,42,0.85))]">
      <div className="h-24 w-24 rounded-full border border-white/20 bg-white/[0.04]" />
      <span className="absolute font-mono text-xs font-bold tracking-widest text-blue-300">
        0{activeIndex + 1}
      </span>
    </div>
  </div>
);

export const HowItWorksMorphCanvas: React.FC<HowItWorksMorphCanvasProps> = ({ activeIndex }) => {
  const webglSupported = useWebGLSupport();
  const perf = usePerformanceTier();
  const reducedMotion = useReducedMotion();
  const [contextLost, setContextLost] = useState(false);

  if (!webglSupported || contextLost) {
    return <StaticMorphFallback activeIndex={activeIndex} />;
  }

  return (
    <MorphErrorBoundary fallback={<StaticMorphFallback activeIndex={activeIndex} />}>
      <div className="relative h-full w-full" aria-hidden="true">
        {/* Ambient spotlight glow behind 3D morph sculpture */}
        <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(40,85,255,0.22)_0%,transparent_68%)]" />
        <Canvas
          dpr={perf.dpr}
          camera={{ position: [0, 0.1, 4.7], fov: 38, near: 0.1, far: 30 }}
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
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 5]} intensity={2.2} color="#FFFFFF" />
          <directionalLight position={[-5, -3, 4]} intensity={1.4} color="#60A5FA" />
          <pointLight position={[0, 2, 3]} intensity={1.5} color="#2855FF" />

          <Suspense fallback={null}>
            <MorphStudioEnvironment />
            <MorphingMetallicCore activeIndex={activeIndex} reducedMotion={reducedMotion} />
          </Suspense>
        </Canvas>
      </div>
    </MorphErrorBoundary>
  );
};

export default HowItWorksMorphCanvas;
