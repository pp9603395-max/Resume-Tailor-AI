import React, { Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';

const LazyHeroOrbScene = React.lazy(() => import('./HeroOrbScene.tsx'));

interface HeroVisualWrapperProps {
  theme: 'light' | 'dark';
}

function StaticGeometricFallback() {
  return (
    <div
      className="no-print relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-indigo-50 via-white to-emerald-50/60 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/50"
      aria-hidden="true"
    >
      <svg viewBox="0 0 360 360" className="h-72 w-72 text-indigo-700 dark:text-indigo-400">
        <defs>
          <radialGradient id="orb-fallback-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="180" r="150" fill="url(#orb-fallback-glow)" />
        <ellipse
          cx="180"
          cy="180"
          rx="126"
          ry="52"
          transform="rotate(-24 180 180)"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeOpacity="0.45"
        />
        <ellipse
          cx="180"
          cy="180"
          rx="132"
          ry="44"
          transform="rotate(34 180 180)"
          fill="none"
          stroke="#10b981"
          strokeWidth="1.25"
          strokeOpacity="0.55"
        />
        <polygon
          points="180,92 252,136 252,224 180,268 108,224 108,136"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <polygon
          points="180,118 228,148 228,212 180,242 132,212 132,148"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeOpacity="0.65"
        />
      </svg>
    </div>
  );
}

/**
 * Safe lazy-loaded 3D visual wrapper with WebGL detection, context-loss recovery,
 * prefers-reduced-motion check, Suspense fallback, Error Boundary, and CSS gradient fallback.
 */
export function HeroVisualWrapper({ theme }: HeroVisualWrapperProps) {
  const [canUseWebGL, setCanUseWebGL] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isNarrowMobile = window.innerWidth < 640;
    if (reduced || isNarrowMobile) {
      setCanUseWebGL(false);
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        setCanUseWebGL(true);
      } else {
        setCanUseWebGL(false);
      }
    } catch {
      setCanUseWebGL(false);
    }
  }, []);

  if (!canUseWebGL || contextLost) {
    return <StaticGeometricFallback />;
  }

  return (
    <ErrorBoundary fallback={<StaticGeometricFallback />}>
      <div className="no-print relative h-full w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-100 via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/30">
        <Suspense fallback={<StaticGeometricFallback />}>
          <LazyHeroOrbScene theme={theme} onContextLost={() => setContextLost(true)} />
        </Suspense>
      </div>
    </ErrorBoundary>
  );
}
