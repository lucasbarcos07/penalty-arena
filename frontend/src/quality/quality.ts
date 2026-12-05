export type QualityLevel = 'bajo' | 'medio' | 'alto';

export interface QualitySettings {
  level: QualityLevel;
  dpr: [number, number];
  shadows: boolean;
  antialias: boolean;
  /** Espectadores por tribuna. */
  crowdPerStand: number;
  /** Resolución de la textura del césped. */
  pitchTextureSize: number;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  bajo: { level: 'bajo', dpr: [0.75, 1], shadows: false, antialias: false, crowdPerStand: 250, pitchTextureSize: 1024 },
  medio: { level: 'medio', dpr: [1, 1.5], shadows: true, antialias: true, crowdPerStand: 700, pitchTextureSize: 2048 },
  alto: { level: 'alto', dpr: [1, 2], shadows: true, antialias: true, crowdPerStand: 1500, pitchTextureSize: 2048 },
};

export interface DeviceHints {
  userAgent: string;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  screenWidth: number;
}

/** Elige una calidad inicial razonable según el dispositivo. El usuario puede cambiarla. */
export function detectQuality(h: DeviceHints): QualityLevel {
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(h.userAgent);
  const cores = h.hardwareConcurrency ?? 4;
  const mem = h.deviceMemory ?? 4;
  if (mobile) return cores >= 8 && mem >= 6 ? 'medio' : 'bajo';
  if (cores <= 2 || mem <= 2) return 'bajo';
  if (cores >= 8 && mem >= 8 && h.screenWidth >= 1280) return 'alto';
  return 'medio';
}

const STORAGE_KEY = 'pa.quality';

export function loadQuality(): QualityLevel {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'bajo' || v === 'medio' || v === 'alto') return v;
  } catch {
    /* almacenamiento no disponible */
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  return detectQuality({
    userAgent: nav?.userAgent ?? '',
    hardwareConcurrency: nav?.hardwareConcurrency,
    deviceMemory: (nav as Navigator & { deviceMemory?: number } | undefined)?.deviceMemory,
    screenWidth: typeof window !== 'undefined' ? window.screen.width : 1280,
  });
}

export function saveQuality(level: QualityLevel): void {
  try {
    localStorage.setItem(STORAGE_KEY, level);
  } catch {
    /* almacenamiento no disponible */
  }
}
