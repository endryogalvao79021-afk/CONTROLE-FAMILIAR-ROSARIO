import { useCallback, useEffect, useRef, useState } from 'react';

export function useActionFeedback(enabled: boolean) {
  const [activeKeys, setActiveKeys] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!enabled) {
      Object.values(timersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      timersRef.current = {};
      setActiveKeys({});
    }
  }, [enabled]);

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
    };
  }, []);

  const triggerSuccess = useCallback(
    (key: string) => {
      if (!enabled) return;

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([16, 26, 22]);
        } catch {
          // Ignore unsupported vibration environments
        }
      }

      const existing = timersRef.current[key];
      if (existing) {
        window.clearTimeout(existing);
      }

      // Reset briefly so consecutive completions reliably restart the CSS animation
      setActiveKeys((prev) => ({ ...prev, [key]: false }));
      window.requestAnimationFrame(() => {
        setActiveKeys((prev) => ({ ...prev, [key]: true }));
        timersRef.current[key] = window.setTimeout(() => {
          setActiveKeys((prev) => ({ ...prev, [key]: false }));
          delete timersRef.current[key];
        }, 560);
      });
    },
    [enabled]
  );

  const getFeedbackClass = useCallback(
    (key: string) => (enabled && activeKeys[key] ? 'animate-action-success' : ''),
    [enabled, activeKeys]
  );

  return { triggerSuccess, getFeedbackClass };
}
