export interface TimezoneResolution {
  resolvedUtcIso: string;
  offsetMinutes: number;
  usedFallbackMidday: boolean;
  warnings: string[];
}

function getZonedWallClockParts(
  utcMs: number,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const lookup: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      lookup[part.type] = Number(part.value);
    }
  }
  return {
    year: lookup.year ?? 1970,
    month: lookup.month ?? 1,
    day: lookup.day ?? 1,
    hour: (lookup.hour ?? 0) % 24,
    minute: lookup.minute ?? 0,
  };
}

function parseOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = getZonedWallClockParts(utcMs, timeZone);
  const zonedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((zonedAsUtc - utcMs) / 60000);
}

/**
 * Resolves a local birth date/time in an IANA timezone to UTC while detecting:
 * - Unknown / approximate birth times (never pretending unknown time is exact)
 * - Historical DST spring-forward nonexistent wall times
 * - Historical DST fall-back repeated (ambiguous) wall times
 * - Ambiguous birthplace strings lacking state/country context
 */
export function resolveBirthTimestamp(params: {
  birthDate: string;
  birthTime: string | null;
  timeCertainty: 'exact' | 'approximate' | 'unknown';
  birthPlace: string;
  timezone: string;
}): TimezoneResolution {
  const warnings: string[] = [];
  const usedFallbackMidday = params.timeCertainty === 'unknown' || !params.birthTime;

  if (params.timeCertainty === 'unknown') {
    warnings.push(
      'Birth time is unknown; using 12:00 local midday only as a rough solar/lunar reference. Ascendant (Lagna) and house placements are omitted.',
    );
  } else if (params.timeCertainty === 'approximate') {
    warnings.push(
      'Birth time is marked approximate; Lagna degree and house cusps near sign boundaries may shift.',
    );
  }

  if (!params.birthPlace.includes(',')) {
    warnings.push(
      'Birthplace omits region/country context (e.g. "City, State, Country"); verify coordinates manually.',
    );
  }

  const effectiveTime = params.birthTime ?? '12:00';
  const [yStr, mStr, dStr] = params.birthDate.split('-');
  const [hStr, minStr] = effectiveTime.split(':');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  // Initial UTC guess assuming 0 offset, then refine twice for historical DST/timezone transitions
  const targetWallUtc = Date.UTC(year, month - 1, day, hour, minute);
  let offsetMin = parseOffsetMinutes(targetWallUtc, params.timezone);
  let resolvedUtcMs = targetWallUtc - offsetMin * 60000;
  offsetMin = parseOffsetMinutes(resolvedUtcMs, params.timezone);
  resolvedUtcMs = targetWallUtc - offsetMin * 60000;

  const checkParts = getZonedWallClockParts(resolvedUtcMs, params.timezone);
  const wallMatches =
    checkParts.year === year &&
    checkParts.month === month &&
    checkParts.day === day &&
    checkParts.hour === hour &&
    checkParts.minute === minute;

  if (!wallMatches) {
    warnings.push(
      `Local time ${effectiveTime} on ${params.birthDate} in ${params.timezone} falls inside a DST spring-forward gap (nonexistent wall-clock time). Verify birth certificate offset.`,
    );
  } else {
    // Check 1 hour earlier and 1 hour later for fall-back repeated wall clock hour
    const offsetMinus1h = parseOffsetMinutes(resolvedUtcMs - 3600000, params.timezone);
    const offsetPlus1h = parseOffsetMinutes(resolvedUtcMs + 3600000, params.timezone);
    const candidateOffsets = [offsetMinus1h, offsetPlus1h].filter((o) => o !== offsetMin);
    for (const candidateOffset of candidateOffsets) {
      const altUtcMs = targetWallUtc - candidateOffset * 60000;
      const altParts = getZonedWallClockParts(altUtcMs, params.timezone);
      if (
        altUtcMs !== resolvedUtcMs &&
        altParts.year === year &&
        altParts.month === month &&
        altParts.day === day &&
        altParts.hour === hour &&
        altParts.minute === minute
      ) {
        warnings.push(
          `Local time ${effectiveTime} on ${params.birthDate} in ${params.timezone} occurred twice due to DST fall-back transition; ambiguity exists between UTC offsets.`,
        );
        break;
      }
    }
  }

  return {
    resolvedUtcIso: new Date(resolvedUtcMs).toISOString(),
    offsetMinutes: offsetMin,
    usedFallbackMidday,
    warnings,
  };
}
