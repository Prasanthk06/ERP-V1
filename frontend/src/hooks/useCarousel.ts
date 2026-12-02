import { useCallback, useEffect, useState } from 'react';

interface UseCarouselOptions {
  totalItems: number;
  initialIndex?: number;
}

export function useCarousel({ totalItems, initialIndex = 0 }: UseCarouselOptions) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  useEffect(() => {
    if (totalItems <= 0) {
      setActiveIndex(0);
    } else if (activeIndex >= totalItems) {
      setActiveIndex(0);
    }
  }, [totalItems, activeIndex]);

  const goTo = useCallback(
    (index: number) => {
      if (totalItems <= 0) return;
      const wrapped = ((index % totalItems) + totalItems) % totalItems;
      setActiveIndex(wrapped);
    },
    [totalItems]
  );

  const next = useCallback(() => {
    if (totalItems <= 1) return;
    setActiveIndex((prev) => (prev + 1) % totalItems);
  }, [totalItems]);

  const prev = useCallback(() => {
    if (totalItems <= 1) return;
    setActiveIndex((prevIdx) => (prevIdx - 1 + totalItems) % totalItems);
  }, [totalItems]);

  const reset = useCallback(() => {
    setActiveIndex(0);
  }, []);

  /**
   * Computes shortest signed circular offset (-floor(N/2) .. +floor(N/2))
   * so cards wrap naturally around the 3D carousel without duplicating records.
   */
  const getRelativeOffset = useCallback(
    (index: number) => {
      if (totalItems <= 1) return 0;
      let diff = index - activeIndex;
      if (totalItems >= 3) {
        const half = totalItems / 2;
        if (diff > half) diff -= totalItems;
        if (diff < -half) diff += totalItems;
      }
      return diff;
    },
    [activeIndex, totalItems]
  );

  return {
    activeIndex,
    goTo,
    next,
    prev,
    reset,
    getRelativeOffset,
  };
}
