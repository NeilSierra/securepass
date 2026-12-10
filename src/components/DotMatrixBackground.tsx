'use client';

import React, { useEffect, useRef } from 'react';

const GRID_SPACING = 22;
const BASE_RADIUS = 1.15;

function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseColor(raw: string, fallback: Rgb): Rgb {
  const value = raw.trim();
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
      };
    }
    if (hex.length >= 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
  }
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match) {
    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
    };
  }
  return fallback;
}

/**
 * Full-viewport animated dot matrix canvas shaped as an autonomous flowing
 * wave ribbon, respecting `prefers-reduced-motion`.
 */
export function DotMatrixBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let rafId = 0;

    let baseColor: Rgb = { r: 161, g: 161, b: 170 };
    let accentColor: Rgb = { r: 108, g: 53, b: 245 };

    const readThemeColors = () => {
      const styles = getComputedStyle(document.documentElement);
      baseColor = parseColor(
        styles.getPropertyValue('--sp-border-input'),
        baseColor
      );
      accentColor = parseColor(
        styles.getPropertyValue('--sp-product-accent'),
        accentColor
      );
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / GRID_SPACING) + 2;
      rows = Math.ceil(height / GRID_SPACING) + 2;
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const drawFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);

      const t = timeMs * 0.001;
      const reduced = motionQuery.matches;
      const waveTime = reduced ? 0 : t;

      const offsetX = (width % GRID_SPACING) * 0.5 - GRID_SPACING;
      const offsetY = (height % GRID_SPACING) * 0.5 - GRID_SPACING;

      for (let row = 0; row < rows; row++) {
        const gy = offsetY + row * GRID_SPACING;
        for (let col = 0; col < cols; col++) {
          const gx = offsetX + col * GRID_SPACING;

          const jSize = hash2d(col + 307, row + 409);
          const jKeep = hash2d(col + 503, row + 607);

          // Dots stay locked to the grid; only the wave band, size and color animate.
          const sx = gx;
          const sy = gy;

          const centerY =
            height * 0.52 +
            Math.sin(sx * 0.0065 + waveTime * 0.75) * (height * 0.2) +
            Math.cos(sx * 0.0115 - waveTime * 0.5) * (height * 0.08) -
            (sx - width * 0.5) * 0.12;
          const halfWidth =
            Math.max(130, height * 0.28) +
            Math.sin(sx * 0.008 - waveTime * 0.55) * 48;
          const distFromWave = Math.abs(sy - centerY);

          if (distFromWave >= halfWidth) {
            continue;
          }

          const normDist = distFromWave / halfWidth;
          const waveMask = Math.pow(1 - normDist * normDist, 1.35);

          if (jKeep > waveMask * 1.15) {
            continue;
          }

          let wavePhase = 0;

          if (!reduced) {
            const phaseA = t * 1.55 + sx * 0.016 + sy * 0.012;
            wavePhase = (Math.sin(phaseA) + 1) * 0.5;
          }

          const x = sx;
          const y = sy;
          const radius =
            (BASE_RADIUS + jSize * 0.45 + wavePhase * 0.7) *
            (0.6 + 0.4 * waveMask);
          const mix = Math.min(1, wavePhase * 0.3 + jSize * 0.12);

          const r = Math.round(
            baseColor.r + (accentColor.r - baseColor.r) * mix
          );
          const g = Math.round(
            baseColor.g + (accentColor.g - baseColor.g) * mix
          );
          const b = Math.round(
            baseColor.b + (accentColor.b - baseColor.b) * mix
          );
          const alpha = (0.32 + wavePhase * 0.2) * waveMask;

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      drawFrame(now);
      if (!motionQuery.matches) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startOrRenderStatic = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (motionQuery.matches) {
        drawFrame(0);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    readThemeColors();
    resize();
    startOrRenderStatic();

    const themeObserver = new MutationObserver(() => {
      readThemeColors();
      if (motionQuery.matches) drawFrame(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    window.addEventListener('resize', resize, { passive: true });
    motionQuery.addEventListener('change', startOrRenderStatic);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      motionQuery.removeEventListener('change', startOrRenderStatic);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="dot-matrix-canvas pointer-events-none fixed inset-0 z-0"
    />
  );
}
