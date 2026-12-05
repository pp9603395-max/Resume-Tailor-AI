import React, { useId, useState } from 'react';
import { cn } from '../../lib/utils.ts';

interface SquircleShiftProps extends React.HTMLAttributes<HTMLDivElement> {
  active?: boolean;
  interactive?: boolean;
  children: React.ReactNode;
}

/**
 * Squircle Shift interactive container inspired by @reactbits-starter/squircle-shift-tw.
 * Smoothly shifts superellipse corner curvature & subtle highlight sheen on hover or selection.
 */
export function SquircleShift({
  active = false,
  interactive = true,
  className,
  children,
  onMouseEnter,
  onMouseLeave,
  ...props
}: SquircleShiftProps) {
  const [hovered, setHovered] = useState(false);
  const filterId = useId().replace(/:/g, '');
  const shifted = active || (interactive && hovered);

  return (
    <div
      {...props}
      onMouseEnter={(e) => {
        if (interactive) setHovered(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        if (interactive) setHovered(false);
        onMouseLeave?.(e);
      }}
      style={{
        borderRadius: shifted ? '24px' : '16px',
        transition:
          'border-radius 240ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease, background-color 180ms ease, transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={cn(
        'relative overflow-hidden border',
        active
          ? 'border-indigo-600/80 dark:border-indigo-400/80 bg-indigo-50/55 dark:bg-indigo-950/35'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
        interactive && 'hover:border-indigo-500/60 dark:hover:border-indigo-400/50',
        className
      )}
    >
      {/* Subtle geometric squircle corner sheen */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40 dark:opacity-25"
        preserveAspectRatio="none"
        viewBox="0 0 200 120"
      >
        <defs>
          <radialGradient id={`sq-${filterId}`} cx="15%" cy="10%" r="85%">
            <stop
              offset="0%"
              stopColor={active ? '#4f46e5' : '#6366f1'}
              stopOpacity={shifted ? '0.16' : '0.04'}
            />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="200" height="120" fill={`url(#sq-${filterId})`} />
      </svg>
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
