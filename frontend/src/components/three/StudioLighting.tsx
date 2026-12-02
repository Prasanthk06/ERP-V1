import React from 'react';

export const StudioLighting: React.FC = () => {
  return (
    <>
      <ambientLight intensity={0.3} color="#10235F" />
      {/* Top white softbox key */}
      <directionalLight position={[0, 8, 5]} intensity={2.3} color="#F5F5F5" />
      {/* Electric blue side accent */}
      <directionalLight position={[-6, 2, 4]} intensity={1.9} color="#2855FF" />
      {/* Cool silver rim light */}
      <directionalLight position={[6, 3, -3]} intensity={1.6} color="#C9E0FF" />
      {/* Subtle lower backlighting */}
      <pointLight position={[0, -3.5, -2]} intensity={1.8} color="#244DD8" />
    </>
  );
};
