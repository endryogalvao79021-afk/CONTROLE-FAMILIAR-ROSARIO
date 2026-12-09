import { useEffect, useState } from 'react';

export interface DisplayRefreshProfile {
  refreshRateHz: number;
  isHighRefresh: boolean;
  isLowPower: boolean;
  effectiveReduceMotion: boolean;
  tweenDurationMs: number;
}

interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  level: number;
}

interface NavigatorWithDeviceHints extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
  connection?: {
    saveData?: boolean;
  };
}

const STANDARD_REFRESH_RATES = [60, 75, 90, 120, 144, 165, 240];

function snapToRefreshTier(measuredHz: number): number {
  if (!Number.isFinite(measuredHz) || measuredHz < 45) return 60;
  let closest = 60;
  let minDiff = Math.abs(measuredHz - 60);
  for (const tier of STANDARD_REFRESH_RATES) {
    const diff = Math.abs(measuredHz - tier);
    if (diff < minDiff) {
      minDiff = diff;
      closest = tier;
    }
  }
  return closest;
}

export function useDisplayRefreshRate(
  userReduceMotion: boolean
): DisplayRefreshProfile {
  const [refreshRateHz, setRefreshRateHz] = useState<number>(60);
  const [systemPrefersReduced, setSystemPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [isBatterySaver, setIsBatterySaver] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return false;
    return Boolean((navigator as NavigatorWithDeviceHints).connection?.saveData);
  });

  // Detecta preferência do sistema para redução de movimento
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystemPrefersReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Respeita bateria baixa (quando não está carregando e <= 20%) e saveData
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithDeviceHints;
    let batteryRef: BatteryManagerLike | null = null;
    let active = true;

    const updateBattery = () => {
      if (!active || !batteryRef) return;
      const lowBattery = !batteryRef.charging && batteryRef.level <= 0.2;
      const saveData = Boolean(nav.connection?.saveData);
      setIsBatterySaver(lowBattery || saveData);
    };

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((battery) => {
          if (!active) return;
          batteryRef = battery;
          updateBattery();
          battery.addEventListener('levelchange', updateBattery);
          battery.addEventListener('chargingchange', updateBattery);
        })
        .catch(() => {
          // Ignora caso a API não seja permitida no navegador
        });
    }

    return () => {
      active = false;
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', updateBattery);
        batteryRef.removeEventListener('chargingchange', updateBattery);
      }
    };
  }, []);

  // Mede a taxa de atualização real disponível via vsync requestAnimationFrame
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }

    let rafId: number | null = null;
    let cancelled = false;

    const measureRefreshRate = () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      const deltas: number[] = [];
      let lastTs: number | null = null;
      let frameCount = 0;

      const sample = (ts: number) => {
        if (cancelled) return;
        if (lastTs !== null) {
          const dt = ts - lastTs;
          if (dt >= 3 && dt <= 35) {
            deltas.push(dt);
          }
        }
        lastTs = ts;
        frameCount += 1;

        if (frameCount < 24 && deltas.length < 18) {
          rafId = window.requestAnimationFrame(sample);
          return;
        }

        if (deltas.length >= 6) {
          deltas.sort((a, b) => a - b);
          const medianDt = deltas[Math.floor(deltas.length / 2)];
          const rawHz = 1000 / medianDt;
          const snapped = snapToRefreshTier(rawHz);
          setRefreshRateHz(snapped);
        }
      };

      rafId = window.requestAnimationFrame(sample);
    };

    measureRefreshRate();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        measureRefreshRate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const isLowPower = isBatterySaver || systemPrefersReduced;
  const effectiveReduceMotion = userReduceMotion || systemPrefersReduced;
  const isHighRefresh = refreshRateHz >= 90 && !effectiveReduceMotion && !isLowPower;
  const tweenDurationMs = effectiveReduceMotion
    ? 0
    : isLowPower
      ? 240
      : isHighRefresh
        ? 400
        : 460;

  // Sincroniza variáveis CSS de desempenho e duração com a taxa detectada
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('power-save-motion', isLowPower && !userReduceMotion);

    if (effectiveReduceMotion) {
      root.style.setProperty('--anim-duration-fast', '0.01ms');
      root.style.setProperty('--anim-duration-base', '0.01ms');
      root.style.setProperty('--anim-duration-enter', '0.01ms');
      root.style.setProperty('--tween-duration-ms', '0');
    } else if (isLowPower) {
      root.style.setProperty('--anim-duration-fast', '90ms');
      root.style.setProperty('--anim-duration-base', '130ms');
      root.style.setProperty('--anim-duration-enter', '150ms');
      root.style.setProperty('--tween-duration-ms', '240');
    } else if (isHighRefresh) {
      root.style.setProperty('--anim-duration-fast', '110ms');
      root.style.setProperty('--anim-duration-base', '165ms');
      root.style.setProperty('--anim-duration-enter', '220ms');
      root.style.setProperty('--tween-duration-ms', '400');
    } else {
      root.style.setProperty('--anim-duration-fast', '135ms');
      root.style.setProperty('--anim-duration-base', '195ms');
      root.style.setProperty('--anim-duration-enter', '250ms');
      root.style.setProperty('--tween-duration-ms', '460');
    }
  }, [effectiveReduceMotion, isHighRefresh, isLowPower, userReduceMotion]);

  return {
    refreshRateHz,
    isHighRefresh,
    isLowPower,
    effectiveReduceMotion,
    tweenDurationMs,
  };
}
