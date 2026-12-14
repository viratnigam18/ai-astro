import { describe, expect, it } from 'vitest';
import { MockAstrologyProvider } from '@/modules/astrology/mock-provider';
import { resolveBirthTimestamp } from '@/modules/astrology/timezone';
import { evaluateMuhurtaDay } from '@/modules/muhurta/rules';

describe('Phase 2 Unit — Astrology Provider, Historical TZ/DST & Versioned Muhurat Rules', () => {
  const provider = new MockAstrologyProvider();

  it('produces identical reproducible output and snapshot hash for the same birth profile and settings', async () => {
    const input = {
      birthDate: '1994-05-14',
      birthTime: '08:45',
      timeCertainty: 'exact' as const,
      birthPlace: 'Mumbai, Maharashtra, India',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
    };
    const settings = {
      zodiacType: 'sidereal' as const,
      ayanamsa: 'lahiri' as const,
      houseSystem: 'whole_sign' as const,
      nodeType: 'true' as const,
    };

    const run1 = await provider.calculate(input, settings);
    const run2 = await provider.calculate(input, settings);

    expect(run1.isMock).toBe(true);
    expect(run1.engineName).toBe('MockAstrologyProvider');
    expect(run1.inputSnapshotHash).toBe(run2.inputSnapshotHash);
    expect(run1.planets).toEqual(run2.planets);
    expect(run1.ascendant).toEqual(run2.ascendant);
    expect(run1.planets).toHaveLength(9);
  });

  it('reflects ayanamsa and nodeType differences cleanly across conventions', async () => {
    const baseInput = {
      birthDate: '1990-08-15',
      birthTime: '14:20',
      timeCertainty: 'exact' as const,
      birthPlace: 'New Delhi, India',
      latitude: 28.6139,
      longitude: 77.209,
      timezone: 'Asia/Kolkata',
    };

    const lahiri = await provider.calculate(baseInput, {
      zodiacType: 'sidereal',
      ayanamsa: 'lahiri',
      houseSystem: 'whole_sign',
      nodeType: 'true',
    });

    const raman = await provider.calculate(baseInput, {
      zodiacType: 'sidereal',
      ayanamsa: 'raman',
      houseSystem: 'whole_sign',
      nodeType: 'mean',
    });

    const tropical = await provider.calculate(baseInput, {
      zodiacType: 'tropical',
      ayanamsa: 'lahiri',
      houseSystem: 'placidus',
      nodeType: 'true',
    });

    expect(lahiri.ayanamsaOffsetDeg).toBeGreaterThan(raman.ayanamsaOffsetDeg);
    expect(tropical.ayanamsaOffsetDeg).toBe(0);
    expect(lahiri.inputSnapshotHash).not.toBe(raman.inputSnapshotHash);
    expect(lahiri.planets[0]?.longitudeDeg).not.toBe(tropical.planets[0]?.longitudeDeg);
  });

  it('omits Ascendant and house placements and warns when birth time is unknown', async () => {
    const result = await provider.calculate(
      {
        birthDate: '1988-02-29',
        birthTime: null,
        timeCertainty: 'unknown',
        birthPlace: 'Aurangabad',
        latitude: 19.8762,
        longitude: 75.3433,
        timezone: 'Asia/Kolkata',
      },
      {
        zodiacType: 'sidereal',
        ayanamsa: 'lahiri',
        houseSystem: 'whole_sign',
        nodeType: 'true',
      },
    );

    expect(result.ascendant).toBeNull();
    expect(result.planets.every((p) => p.house === null)).toBe(true);
    expect(result.warnings.some((w) => /unknown/i.test(w))).toBe(true);
    expect(result.warnings.some((w) => /omits region\/country/i.test(w))).toBe(true);
  });

  it('detects historical India war-time offset and US DST spring-forward/fall-back edge cases', () => {
    // India observed UTC+06:30 IST War Time in 1943
    const india1943 = resolveBirthTimestamp({
      birthDate: '1943-06-15',
      birthTime: '10:00',
      timeCertainty: 'exact',
      birthPlace: 'Kolkata, West Bengal, India',
      timezone: 'Asia/Kolkata',
    });
    expect(india1943.offsetMinutes).toBe(390);

    // Nonexistent 02:30 during US spring-forward
    const springGap = resolveBirthTimestamp({
      birthDate: '2024-03-10',
      birthTime: '02:30',
      timeCertainty: 'exact',
      birthPlace: 'New York, NY, USA',
      timezone: 'America/New_York',
    });
    expect(springGap.warnings.some((w) => /DST spring-forward gap/i.test(w))).toBe(true);

    // Repeated 01:30 during US fall-back
    const fallOverlap = resolveBirthTimestamp({
      birthDate: '2024-11-03',
      birthTime: '01:30',
      timeCertainty: 'exact',
      birthPlace: 'New York, NY, USA',
      timezone: 'America/New_York',
    });
    expect(fallOverlap.warnings.some((w) => /occurred twice due to DST fall-back/i.test(w))).toBe(
      true,
    );
  });

  it('evaluates versioned Muhurat rules deterministically and enforces edge-case guards', () => {
    const v1 = evaluateMuhurtaDay({
      date: '2026-12-10',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
      ruleSetVersion: 'v1.0.0-standard-panchang',
    });
    expect(v1.weekdayName).toBe('Thursday');
    expect(v1.windows).toHaveLength(5);
    expect(v1.windows.every((w) => w.ruleVersion === 'v1.0.0-standard-panchang')).toBe(true);

    const v11 = evaluateMuhurtaDay({
      date: '2026-12-10',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
      ruleSetVersion: 'v1.1.0-extended-choghadiya',
    });
    expect(v11.windows).toHaveLength(13);

    const polar = evaluateMuhurtaDay({
      date: '2026-06-21',
      latitude: 71.0,
      longitude: 25.0,
      timezone: 'Europe/Oslo',
      ruleSetVersion: 'v1.0.0-standard-panchang',
    });
    expect(polar.warnings.some((w) => /Polar latitude fallback/i.test(w))).toBe(true);

    expect(() =>
      evaluateMuhurtaDay({
        date: '2026-02-30',
        latitude: 19.076,
        longitude: 72.8777,
        timezone: 'Asia/Kolkata',
      }),
    ).toThrow(/Invalid calendar date/);

    expect(() =>
      evaluateMuhurtaDay({
        date: '2026-12-10',
        latitude: 19.076,
        longitude: 72.8777,
        timezone: 'IST',
      }),
    ).toThrow();
  });
});
