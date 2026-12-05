import { describe, expect, it } from 'vitest';
import { detectQuality, QUALITY_PRESETS } from './quality';

describe('calidad gráfica', () => {
  it('celulares modestos arrancan en baja', () => {
    expect(detectQuality({ userAgent: 'Mozilla/5.0 (Linux; Android 12) Mobile', hardwareConcurrency: 4, deviceMemory: 3, screenWidth: 400 })).toBe('bajo');
  });
  it('PC de gama media arranca en media', () => {
    expect(detectQuality({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', hardwareConcurrency: 4, deviceMemory: 8, screenWidth: 1920 })).toBe('medio');
  });
  it('PC potente arranca en alta', () => {
    expect(detectQuality({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', hardwareConcurrency: 16, deviceMemory: 16, screenWidth: 2560 })).toBe('alto');
  });
  it('baja no usa sombras', () => {
    expect(QUALITY_PRESETS.bajo.shadows).toBe(false);
  });
});
