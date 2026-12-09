import { useEffect, useRef, useState } from 'react';

interface UseTweenedNumberOptions {
  durationMs?: number;
  disabled?: boolean;
}

function prefersSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resolveAdaptiveDuration(explicitDuration?: number): number {
  if (typeof explicitDuration === 'number') return explicitDuration;
  if (typeof document !== 'undefined') {
    const raw = document.documentElement.style.getPropertyValue('--tween-duration-ms');
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return 440;
}

export function useTweenedNumber(
  targetValue: number,
  options?: UseTweenedNumberOptions
): number {
  const durationMs = resolveAdaptiveDuration(options?.durationMs);
  const disabled =
    Boolean(options?.disabled) ||
    durationMs <= 0 ||
    prefersSystemReducedMotion();

  const [displayValue, setDisplayValue] = useState<number>(targetValue);
  const currentValueRef = useRef<number>(targetValue);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const safeTarget = Number.isFinite(targetValue) ? targetValue : 0;

    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    if (disabled || Math.abs(safeTarget - currentValueRef.current) < 0.005) {
      currentValueRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const startValue = currentValueRef.current;
    const delta = safeTarget - startValue;
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out synchronized with the display's native rAF vsync cadence
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = startValue + delta * eased;

      currentValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frameRef.current = window.requestAnimationFrame(step);
      } else {
        currentValueRef.current = safeTarget;
        setDisplayValue(safeTarget);
        frameRef.current = null;
      }
    };

    frameRef.current = window.requestAnimationFrame(step);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [targetValue, durationMs, disabled]);

  return disabled ? targetValue : displayValue;
}
