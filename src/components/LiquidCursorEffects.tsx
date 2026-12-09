'use client';

import { useEffect } from 'react';

/**
 * Lightweight 60fps cursor spotlight tracker for Liquid Glass cards and Sidebar items.
 * Updates CSS custom properties (--mx, --my) directly on hovered elements with zero React re-renders.
 */
export default function LiquidCursorEffects() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    let rafId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastTarget: EventTarget | null = null;

    const updateSpotlight = () => {
      rafId = null;
      const target = lastTarget as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;

      const card = target.closest('.glass-card, .sidebar-cursor-item') as HTMLElement | null;
      if (!card) return;

      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const x = ((lastX - rect.left) / rect.width) * 100;
      const y = ((lastY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${x.toFixed(2)}%`);
      card.style.setProperty('--my', `${y.toFixed(2)}%`);
    };

    const handlePointerMove = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      lastTarget = e.target;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateSpotlight);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}
