import { describe, expect, it } from 'vitest';
import { getServerConfig } from '@/lib/env';
import { redactSensitiveData } from '@/lib/logger';
import {
  BirthProfileInputSchema,
  isValidCalendarDate,
  isValidIanaTimezone,
} from '@/modules/privacy/schemas';

describe('Phase 1 — Env Flags, Redaction & Birth Profile Validation', () => {
  it('keeps regulated compliance flags locked to false even when overridden in env', () => {
    const config = getServerConfig({
      NODE_ENV: 'test',
      PUBLIC_RECOMMENDATIONS_ENABLED: 'true',
      PERSONALIZED_ADVICE_ENABLED: 'true',
      LIVE_BROKER_ENABLED: 'true',
      AUTO_TRADING_ENABLED: 'true',
      LIVE_MARKET_DATA_ENABLED: 'true',
      REAL_EPHEMERIS_ENABLED: 'true',
    } as unknown as NodeJS.ProcessEnv);

    expect(config.flags.publicRecommendationsEnabled).toBe(false);
    expect(config.flags.personalizedAdviceEnabled).toBe(false);
    expect(config.flags.liveBrokerEnabled).toBe(false);
    expect(config.flags.autoTradingEnabled).toBe(false);
    expect(config.flags.liveMarketDataEnabled).toBe(false);
    expect(config.flags.realEphemerisEnabled).toBe(false);
  });

  it('fails closed in production if AUTH_SECRET is missing or shorter than 32 chars', () => {
    expect(() =>
      getServerConfig({
        NODE_ENV: 'production',
        AUTH_SECRET: 'too-short',
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/AUTH_SECRET/);
  });

  it('redacts passwords, tokens, API keys, and birth PII from structured log payloads', () => {
    const safe = redactSensitiveData({
      user: 'u1',
      password: 'plain-password',
      nested: {
        birthTime: '08:45',
        birthPlace: 'Mumbai',
        latitude: 19.076,
        apiKey: 'sk-secret',
        safeField: 'kept',
      },
    }) as Record<string, unknown>;

    expect(safe.password).toBe('[REDACTED]');
    const nested = safe.nested as Record<string, unknown>;
    expect(nested.birthTime).toBe('[REDACTED]');
    expect(nested.birthPlace).toBe('[REDACTED]');
    expect(nested.latitude).toBe('[REDACTED]');
    expect(nested.apiKey).toBe('[REDACTED]');
    expect(nested.safeField).toBe('kept');
  });

  it('accepts valid exact and unknown birth time profiles', () => {
    const exact = BirthProfileInputSchema.safeParse({
      birthDate: '1994-05-14',
      timeCertainty: 'exact',
      birthTime: '08:45',
      birthPlace: 'Mumbai, Maharashtra, India',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
    });
    expect(exact.success).toBe(true);

    const unknown = BirthProfileInputSchema.safeParse({
      birthDate: '1994-05-14',
      timeCertainty: 'unknown',
      birthTime: null,
      birthPlace: 'Pune, Maharashtra, India',
      latitude: 18.5204,
      longitude: 73.8567,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
    });
    expect(unknown.success).toBe(true);
  });

  it('rejects invalid calendar dates, ambiguous timezones, invalid coordinates, and missing time when exact', () => {
    expect(isValidCalendarDate('2025-02-30')).toBe(false);
    expect(isValidCalendarDate('2099-01-01')).toBe(false);
    expect(isValidIanaTimezone('IST')).toBe(false);
    expect(isValidIanaTimezone('Mars/Olympus')).toBe(false);
    expect(isValidIanaTimezone('Asia/Kolkata')).toBe(true);

    const bad = BirthProfileInputSchema.safeParse({
      birthDate: '2025-02-30',
      timeCertainty: 'exact',
      birthTime: '08:00',
      birthPlace: 'Mumbai',
      latitude: 120,
      longitude: 72.87,
      timezone: 'IST',
      timezoneConfirmed: false,
    });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      const paths = bad.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('birthDate');
      expect(paths).toContain('latitude');
      expect(paths).toContain('timezone');
      expect(paths).toContain('timezoneConfirmed');
    }

    const missingTime = BirthProfileInputSchema.safeParse({
      birthDate: '1994-05-14',
      timeCertainty: 'exact',
      birthTime: '',
      birthPlace: 'Mumbai, India',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
    });
    expect(missingTime.success).toBe(false);
    if (!missingTime.success) {
      expect(missingTime.error.issues.map((i) => i.path.join('.'))).toContain('birthTime');
    }
  });
});
