import { useEffect, useState } from 'react';

export interface PerformanceTierConfig {
  tier: 'high' | 'medium' | 'low';
  dpr: [number, number];
  simResolution: number;
  waterSegmentsX: number;
  waterSegmentsY: number;
  dropletSegments: number;
  enableSecondaryDroplets: boolean;
}

export function usePerformanceTier(): PerformanceTierConfig {
  const [config, setConfig] = useState<PerformanceTierConfig>({
    tier: 'high',
    dpr: [1, 1.75],
    simResolution: 256,
    waterSegmentsX: 160,
    waterSegmentsY: 108,
    dropletSegments: 96,
    enableSecondaryDroplets: true,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isNarrow = window.innerWidth < 768;
    const cores = navigator.hardwareConcurrency || 4;
    const deviceMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;

    if (isNarrow || cores <= 2 || deviceMem <= 2) {
      setConfig({
        tier: 'low',
        dpr: [1, 1.25],
        simResolution: 128,
        waterSegmentsX: 84,
        waterSegmentsY: 60,
        dropletSegments: 56,
        enableSecondaryDroplets: !isNarrow ? true : false,
      });
    } else if (window.innerWidth < 1200 || cores <= 4) {
      setConfig({
        tier: 'medium',
        dpr: [1, 1.5],
        simResolution: 192,
        waterSegmentsX: 128,
        waterSegmentsY: 88,
        dropletSegments: 72,
        enableSecondaryDroplets: true,
      });
    }
  }, []);

  return config;
}
