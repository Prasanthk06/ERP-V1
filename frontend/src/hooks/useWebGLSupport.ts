import { useEffect, useState } from 'react';

export function useWebGLSupport(): boolean {
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      setSupported(Boolean(window.WebGLRenderingContext && gl));
    } catch {
      setSupported(false);
    }
  }, []);

  return supported;
}
