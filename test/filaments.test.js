import { describe, it, expect } from 'vitest';
import {
  hexToRgb,
  rgbToLab,
  deltaE,
  findClosestFilament,
  BAMBU_PLA_COLORS,
} from '../src/lib/filaments.js';

describe('hexToRgb', () => {
  it('converts white', () => {
    expect(hexToRgb('#FFFFFF')).toEqual([255, 255, 255]);
  });

  it('converts black', () => {
    expect(hexToRgb('#000000')).toEqual([0, 0, 0]);
  });

  it('converts red', () => {
    expect(hexToRgb('#FF0000')).toEqual([255, 0, 0]);
  });

  it('handles lowercase', () => {
    expect(hexToRgb('#ff6a13')).toEqual([255, 106, 19]);
  });
});

describe('rgbToLab', () => {
  it('converts white to near L=100', () => {
    const [L] = rgbToLab(255, 255, 255);
    expect(L).toBeCloseTo(100, 0);
  });

  it('converts black to near L=0', () => {
    const [L] = rgbToLab(0, 0, 0);
    expect(L).toBeCloseTo(0, 0);
  });
});

describe('deltaE', () => {
  it('returns 0 for identical colors', () => {
    const lab = rgbToLab(128, 64, 200);
    expect(deltaE(lab, lab)).toBe(0);
  });

  it('returns large value for very different colors', () => {
    const white = rgbToLab(255, 255, 255);
    const black = rgbToLab(0, 0, 0);
    expect(deltaE(white, black)).toBeGreaterThan(50);
  });
});

describe('findClosestFilament', () => {
  it('matches pure white to Jade White', () => {
    const { filament } = findClosestFilament(255, 255, 255);
    expect(filament.name).toBe('Jade White');
  });

  it('matches pure black to Black', () => {
    const { filament } = findClosestFilament(0, 0, 0);
    expect(filament.name).toBe('Black');
  });

  it('matches bright red to a warm-toned filament', () => {
    const { filament } = findClosestFilament(255, 0, 0);
    // Pure sRGB red maps to Orange or Scarlet Red in LAB space — both are reasonable
    expect(filament.name).toMatch(/red|orange|scarlet/i);
  });

  it('returns a distance value', () => {
    const { distance } = findClosestFilament(128, 128, 128);
    expect(typeof distance).toBe('number');
    expect(distance).toBeGreaterThanOrEqual(0);
  });
});

describe('BAMBU_PLA_COLORS', () => {
  it('has reasonable number of colors', () => {
    expect(BAMBU_PLA_COLORS.length).toBeGreaterThan(30);
  });

  it('each color has required fields', () => {
    for (const c of BAMBU_PLA_COLORS) {
      expect(c).toHaveProperty('name');
      expect(c).toHaveProperty('hex');
      expect(c).toHaveProperty('rgb');
      expect(c).toHaveProperty('lab');
      expect(c.rgb).toHaveLength(3);
      expect(c.lab).toHaveLength(3);
    }
  });
});
