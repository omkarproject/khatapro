'use client';

import React, { useEffect, useRef } from 'react';
import { useApp } from '@/context/AppContext';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  opacity: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  glow: boolean;
}

export default function DarkModeSnowflakes() {
  const { darkMode, isMounted } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isMounted || !darkMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const createFlake = (startAtTop = false): Snowflake => {
      const radius = 0.9 + Math.random() * 2.6;
      return {
        x: Math.random() * width,
        y: startAtTop ? -10 - Math.random() * 40 : Math.random() * height,
        radius,
        speedY: 0.35 + (radius / 3.5) * 0.85 + Math.random() * 0.25,
        speedX: (Math.random() - 0.5) * 0.25,
        opacity: 0.18 + Math.random() * 0.48,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.015,
        swayAmp: 0.25 + Math.random() * 0.55,
        glow: radius > 2.2,
      };
    };

    const getFlakeCount = (w: number) => {
      if (w < 640) return 36;
      if (w < 1024) return 55;
      return 78;
    };

    let flakes: Snowflake[] = [];

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getFlakeCount(width);
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(false));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(false));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (animate) {
          f.swayPhase += f.swaySpeed;
          f.x += f.speedX + Math.sin(f.swayPhase) * f.swayAmp;
          f.y += f.speedY;

          if (f.y > height + 10) {
            flakes[i] = createFlake(true);
            continue;
          }
          if (f.x > width + 10) f.x = -10;
          else if (f.x < -10) f.x = width + 10;
        }

        // Fast GPU-friendly glow halo without expensive software shadowBlur or save/restore
        if (f.glow) {
          ctx.globalAlpha = f.opacity * 0.25;
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = f.opacity;
        ctx.fillStyle = f.glow ? '#e0f2fe' : '#f8fafc';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resizeCanvas();

    let rafId: number | null = null;

    const tick = () => {
      if (prefersReducedMotion || document.visibilityState === 'hidden') {
        rafId = null;
        return;
      }
      drawFrame(true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startOrRenderStatic = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (prefersReducedMotion) {
        drawFrame(false);
      } else if (document.visibilityState !== 'hidden') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !prefersReducedMotion && rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      startOrRenderStatic();
    };

    const handleResize = () => {
      resizeCanvas();
      if (prefersReducedMotion) {
        drawFrame(false);
      }
    };

    startOrRenderStatic();

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, [darkMode, isMounted]);

  if (!isMounted || !darkMode) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[-1] pointer-events-none select-none print:hidden"
    />
  );
}
