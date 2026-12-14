import { createHash } from 'node:crypto';
import type { AstrologyProvider } from './provider';
import {
  AstrologyInputSchema,
  AstrologySettingsSchema,
  type AstrologyCalculationResult,
  type AstrologyInput,
  type AstrologySettings,
  type PlanetPosition,
} from './schemas';
import { resolveBirthTimestamp } from './timezone';

export const RASHI_NAMES = [
  'Mesha (Aries)',
  'Vrishabha (Taurus)',
  'Mithuna (Gemini)',
  'Karka (Cancer)',
  'Simha (Leo)',
  'Kanya (Virgo)',
  'Tula (Libra)',
  'Vrishchika (Scorpio)',
  'Dhanu (Sagittarius)',
  'Makara (Capricorn)',
  'Kumbha (Aquarius)',
  'Meena (Pisces)',
] as const;

export const NAKSHATRA_NAMES = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
] as const;

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function getNakshatraInfo(longitudeDeg: number): { nakshatra: string; pada: number } {
  const span = 360 / 27; // 13.333333...
  const idx = Math.floor(longitudeDeg / span) % 27;
  const rem = longitudeDeg - idx * span;
  const pada = Math.min(4, Math.floor(rem / (span / 4)) + 1);
  return {
    nakshatra: NAKSHATRA_NAMES[idx] ?? 'Ashwini',
    pada,
  };
}

/**
 * Computes approximate ayanamsa offset (degrees) at a UTC timestamp for mock/preview output.
 * Real production ephemeris remains gated behind REAL_EPHEMERIS_ENABLED=false until licensing is confirmed.
 */
function getMockAyanamsaOffsetDeg(utcMs: number, settings: AstrologySettings): number {
  if (settings.zodiacType === 'tropical') {
    return 0;
  }
  const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
  const yearsSinceJ2000 = (utcMs - j2000Ms) / (365.25 * 86400000);
  const precessionPerYear = 50.29 / 3600; // ~0.01397 deg/yr

  const baseAtJ2000: Record<AstrologySettings['ayanamsa'], number> = {
    lahiri: 23.857,
    kp: 23.758,
    raman: 22.408,
    true_citra: 23.91,
  };
  return Number((baseAtJ2000[settings.ayanamsa] + yearsSinceJ2000 * precessionPerYear).toFixed(4));
}

/**
 * Deterministic mock Vedic calculation provider.
 * Uses analytical mean orbital rates anchored to J2000 strictly for Phase 2 UI/dev reproducibility.
 * NOT an astronomical ephemeris; must never be represented as authoritative ephemeris data.
 */
export class MockAstrologyProvider implements AstrologyProvider {
  public readonly engineName = 'MockAstrologyProvider';
  public readonly engineVersion = '2.0.0-mock-deterministic';
  public readonly isMock = true;
  public readonly licenceStatus =
    'MOCK / MIT-INTERNAL (Swiss Ephemeris AGPL/Commercial licence unresolved)';

  async calculate(
    rawInput: AstrologyInput,
    rawSettings: AstrologySettings,
  ): Promise<AstrologyCalculationResult> {
    const input = AstrologyInputSchema.parse(rawInput);
    const settings = AstrologySettingsSchema.parse(rawSettings);

    const tzResolution = resolveBirthTimestamp({
      birthDate: input.birthDate,
      birthTime: input.birthTime,
      timeCertainty: input.timeCertainty,
      birthPlace: input.birthPlace,
      timezone: input.timezone,
    });

    const warnings = [
      'MOCK ENGINE: Planetary positions are deterministic mean-motion fixtures, not a licensed ephemeris.',
      ...tzResolution.warnings,
    ];

    const utcMs = Date.parse(tzResolution.resolvedUtcIso);
    const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
    const daysSinceJ2000 = (utcMs - j2000Ms) / 86400000;
    const ayanamsaOffsetDeg = getMockAyanamsaOffsetDeg(utcMs, settings);

    // Analytical J2000 mean tropical longitudes + deterministic mock perturbation
    const sunTropical = normalizeDeg(280.46 + 0.9856474 * daysSinceJ2000);
    const moonTropical = normalizeDeg(218.316 + 13.176396 * daysSinceJ2000);
    const rahuMean = normalizeDeg(125.0445 - 0.05295377 * daysSinceJ2000);
    const rahuTropical =
      settings.nodeType === 'true'
        ? normalizeDeg(rahuMean + 1.5 * Math.sin((daysSinceJ2000 * 0.034) % (2 * Math.PI)))
        : rahuMean;
    const ketuTropical = normalizeDeg(rahuTropical + 180);

    const marsTropical = normalizeDeg(355.453 + 0.5240207 * daysSinceJ2000);
    const mercuryTropical = normalizeDeg(sunTropical + 14 * Math.sin(daysSinceJ2000 * 0.0542));
    const jupiterTropical = normalizeDeg(34.404 + 0.0830853 * daysSinceJ2000);
    const venusTropical = normalizeDeg(sunTropical + 28 * Math.cos(daysSinceJ2000 * 0.0279));
    const saturnTropical = normalizeDeg(49.944 + 0.0334441 * daysSinceJ2000);

    // Ascendant only computed when birthTime is known (not unknown)
    let ascendant: AstrologyCalculationResult['ascendant'] = null;
    if (!tzResolution.usedFallbackMidday) {
      const gmstHours = (18.697374558 + 24.06570982441908 * daysSinceJ2000) % 24;
      const lstDeg = normalizeDeg(gmstHours * 15 + input.longitude);
      const latShift = input.latitude * 0.12;
      const ascDeg = normalizeDeg(lstDeg + latShift - ayanamsaOffsetDeg);
      const signIndex = Math.floor(ascDeg / 30) % 12;
      const nak = getNakshatraInfo(ascDeg);
      ascendant = {
        longitudeDeg: Number(ascDeg.toFixed(4)),
        signIndex,
        signName: RASHI_NAMES[signIndex] ?? 'Mesha (Aries)',
        degreeInSign: Number((ascDeg % 30).toFixed(4)),
        nakshatra: nak.nakshatra,
        pada: nak.pada,
      };
    }

    const houseAdjustment =
      settings.houseSystem === 'sripati' ? 0.25 : settings.houseSystem === 'placidus' ? 0.5 : 0;

    const bodies: Array<{
      body: PlanetPosition['body'];
      tropical: number;
      retrograde: boolean;
    }> = [
      { body: 'Sun', tropical: sunTropical, retrograde: false },
      { body: 'Moon', tropical: moonTropical, retrograde: false },
      { body: 'Mars', tropical: marsTropical, retrograde: Math.sin(daysSinceJ2000 * 0.008) > 0.88 },
      {
        body: 'Mercury',
        tropical: mercuryTropical,
        retrograde: Math.cos(daysSinceJ2000 * 0.0542) < -0.65,
      },
      {
        body: 'Jupiter',
        tropical: jupiterTropical,
        retrograde: Math.sin(daysSinceJ2000 * 0.0157) > 0.72,
      },
      {
        body: 'Venus',
        tropical: venusTropical,
        retrograde: Math.sin(daysSinceJ2000 * 0.0279) < -0.82,
      },
      {
        body: 'Saturn',
        tropical: saturnTropical,
        retrograde: Math.cos(daysSinceJ2000 * 0.0166) > 0.68,
      },
      { body: 'Rahu', tropical: rahuTropical, retrograde: true },
      { body: 'Ketu', tropical: ketuTropical, retrograde: true },
    ];

    const planets: PlanetPosition[] = bodies.map((item) => {
      const lon = normalizeDeg(item.tropical - ayanamsaOffsetDeg);
      const signIndex = Math.floor(lon / 30) % 12;
      const nak = getNakshatraInfo(lon);
      let house: number | null = null;
      if (ascendant) {
        if (settings.houseSystem === 'whole_sign') {
          house = ((signIndex - ascendant.signIndex + 12) % 12) + 1;
        } else {
          const offsetFromAsc = normalizeDeg(lon - ascendant.longitudeDeg + houseAdjustment);
          house = (Math.floor(offsetFromAsc / 30) % 12) + 1;
        }
      }
      return {
        body: item.body,
        longitudeDeg: Number(lon.toFixed(4)),
        signIndex,
        signName: RASHI_NAMES[signIndex] ?? 'Mesha (Aries)',
        degreeInSign: Number((lon % 30).toFixed(4)),
        nakshatra: nak.nakshatra,
        pada: nak.pada,
        house,
        retrograde: item.retrograde,
      };
    });

    const snapshotPayload = JSON.stringify({
      engineName: this.engineName,
      engineVersion: this.engineVersion,
      input,
      settings,
    });
    const inputSnapshotHash = createHash('sha256').update(snapshotPayload).digest('hex');

    return {
      engineName: this.engineName,
      engineVersion: this.engineVersion,
      isMock: this.isMock,
      licenceStatus: this.licenceStatus,
      inputSnapshotHash,
      settings,
      resolvedUtcIso: tzResolution.resolvedUtcIso,
      timezoneOffsetMinutes: tzResolution.offsetMinutes,
      ayanamsaOffsetDeg,
      ascendant,
      planets,
      warnings,
      calculatedAt: new Date().toISOString(),
    };
  }
}
