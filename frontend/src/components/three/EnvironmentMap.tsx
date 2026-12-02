import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';

/**
 * Balanced silver-chrome + electric-blue studio reflections without purple clipping.
 */
export const EnvironmentMap: React.FC = () => {
  return (
    <Environment resolution={256} frames={1}>
      <group>
        {/* Broad crisp white overhead softbox */}
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#FFFFFF"
          scale={[16, 4.5, 1]}
          position={[0, 6.5, 2]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Warm-silver lower-left chrome reflection matching reference */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#F3F7FC"
          scale={[8, 4, 1]}
          position={[-5, -4, 3]}
          target={[0, 0, 0]}
        />
        {/* Electric sky-blue right & upper key fill */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#2855FF"
          scale={[10, 5, 1]}
          position={[6, 2.5, 2]}
          target={[0, 0, 0]}
        />
        {/* Cool chrome horizon band */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#C9E0FF"
          scale={[14, 2.2, 1]}
          position={[-6, 1.5, 2]}
          target={[0, 0, 0]}
        />
        {/* Deep dark navy core reflection for crisp contrast */}
        <Lightformer
          form="ring"
          intensity={0.35}
          color="#061233"
          scale={[10, 10, 1]}
          position={[0, 0, -5]}
        />
      </group>
    </Environment>
  );
};
