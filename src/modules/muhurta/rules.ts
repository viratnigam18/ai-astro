import { z } from 'zod';
import { isValidIanaTimezone } from '@/modules/privacy/schemas';

export const MuhurtaRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
  latitude: z.number().min(-90).max(90).default(19.076),
  longitude: z.number().min(-180).max(180).default(72.8777),
  timezone: z
    .string()
    .refine(isValidIanaTimezone, 'Invalid or ambiguous IANA timezone.')
    .default('Asia/Kolkata'),
  ruleSetVersion: z.string().default('v1.1.0-extended-choghadiya'),
});

export type MuhurtaRequest = z.input<typeof MuhurtaRequestSchema>;

export interface MuhurtaRuleDefinition {
  version: string;
  name: string;
  rationale: string;
  includeChoghadiya: boolean;
  daytimeEighths: {
    rahuKaal: number[];
    yamagandam: number[];
    gulikaKaal: number[];
  };
}

export const MUHURTA_RULE_SETS: Record<string, MuhurtaRuleDefinition> = {
  'v1.0.0-standard-panchang': {
    version: 'v1.0.0-standard-panchang',
    name: 'Standard Vedic Panchang Windows (v1.0.0)',
    rationale:
      'Computes Brahma Muhurat, Abhijit Muhurat, Rahu Kaal, Yamagandam, and Gulika Kaal anchored to local solar sunrise and sunset using 8-part daytime division. Educational reference only.',
    includeChoghadiya: false,
    daytimeEighths: {
      // Indexed Sunday=0 .. Saturday=6, 1-based eighth index
      rahuKaal: [8, 2, 7, 5, 6, 4, 3],
      yamagandam: [5, 4, 3, 2, 1, 7, 6],
      gulikaKaal: [7, 6, 5, 4, 3, 2, 1],
    },
  },
  'v1.1.0-extended-choghadiya': {
    version: 'v1.1.0-extended-choghadiya',
    name: 'Standard Panchang + Daytime Choghadiya (v1.1.0)',
    rationale:
      'Extends v1.0.0 with traditional 8-segment daytime Choghadiya classifications ordered by weekday planetary lord. Versioned separately so v1.0.0 historical evaluations remain immutable.',
    includeChoghadiya: true,
    daytimeEighths: {
      rahuKaal: [8, 2, 7, 5, 6, 4, 3],
      yamagandam: [5, 4, 3, 2, 1, 7, 6],
      gulikaKaal: [7, 6, 5, 4, 3, 2, 1],
    },
  },
};

export interface MuhurtaWindow {
  id: string;
  name: string;
  category: 'Auspicious' | 'Neutral' | 'Inauspicious';
  startTimeLocal: string;
  endTimeLocal: string;
  ruleVersion: string;
  rationale: string;
}

export interface MuhurtaEvaluationResult {
  date: string;
  weekdayName: string;
  timezone: string;
  latitude: number;
  longitude: number;
  sunriseLocal: string;
  sunsetLocal: string;
  ruleSetVersion: string;
  ruleSetName: string;
  ruleSetRationale: string;
  windows: MuhurtaWindow[];
  warnings: string[];
  evaluatedAt: string;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const CHOGHADIYA_CYCLE = ['Udveg', 'Chal', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'] as const;
const CHOGHADIYA_START_INDEX_BY_WEEKDAY = [0, 3, 6, 2, 5, 1, 4]; // Sun=Udveg, Mon=Amrit, Tue=Rog, Wed=Labh, Thu=Shubh, Fri=Chal, Sat=Kaal
const CHOGHADIYA_CATEGORY: Record<string, 'Auspicious' | 'Neutral' | 'Inauspicious'> = {
  Amrit: 'Auspicious',
  Shubh: 'Auspicious',
  Labh: 'Auspicious',
  Chal: 'Neutral',
  Udveg: 'Inauspicious',
  Kaal: 'Inauspicious',
  Rog: 'Inauspicious',
};

function formatMinutesAsHHMM(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function getTimezoneOffsetMinutesForDate(dateStr: string, timezone: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const noonUtc = Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(noonUtc));

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  const localAsUtc = Date.UTC(
    map.year ?? 2026,
    (map.month ?? 1) - 1,
    map.day ?? 1,
    (map.hour ?? 12) % 24,
    map.minute ?? 0,
  );
  return Math.round((localAsUtc - noonUtc) / 60000);
}

/**
 * Computes approximate local sunrise and sunset minutes using NOAA solar equations.
 */
function computeSolarRiseSetMinutes(
  dateStr: string,
  latitude: number,
  longitude: number,
  tzOffsetMinutes: number,
): { sunriseMin: number; sunsetMin: number; polarFallback: boolean } {
  if (Math.abs(latitude) >= 66.5) {
    return { sunriseMin: 360, sunsetMin: 1080, polarFallback: true };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const target = Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  const startOfYear = Date.UTC(y ?? 2026, 0, 1);
  const dayOfYear = Math.floor((target - startOfYear) / 86400000) + 1;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = (latitude * Math.PI) / 180;
  const zenithRad = (90.833 * Math.PI) / 180;
  const cosHa =
    Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl);

  if (cosHa < -1 || cosHa > 1) {
    return { sunriseMin: 360, sunsetMin: 1080, polarFallback: true };
  }

  const haDeg = (Math.acos(cosHa) * 180) / Math.PI;
  const solarNoonMin = 720 - 4 * longitude - eqTime + tzOffsetMinutes;
  return {
    sunriseMin: solarNoonMin - 4 * haDeg,
    sunsetMin: solarNoonMin + 4 * haDeg,
    polarFallback: false,
  };
}

export function evaluateMuhurtaDay(rawInput: MuhurtaRequest): MuhurtaEvaluationResult {
  const input = MuhurtaRequestSchema.parse(rawInput);
  const ruleSet = MUHURTA_RULE_SETS[input.ruleSetVersion];
  if (!ruleSet) {
    throw new Error(`Unknown Muhurta ruleSetVersion: ${input.ruleSetVersion}`);
  }

  const [y, m, d] = input.date.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  if (
    utcDate.getUTCFullYear() !== y ||
    utcDate.getUTCMonth() !== (m ?? 1) - 1 ||
    utcDate.getUTCDate() !== d
  ) {
    throw new Error(`Invalid calendar date: ${input.date}`);
  }

  const weekday = utcDate.getUTCDay();
  const weekdayName = WEEKDAY_NAMES[weekday] ?? 'Sunday';
  const tzOffsetMinutes = getTimezoneOffsetMinutesForDate(input.date, input.timezone);
  const { sunriseMin, sunsetMin, polarFallback } = computeSolarRiseSetMinutes(
    input.date,
    input.latitude,
    input.longitude,
    tzOffsetMinutes,
  );

  const warnings: string[] = [
    'Educational traditional calendar calculation only — never a financial or market-timing recommendation.',
  ];
  if (polarFallback) {
    warnings.push(
      'Polar latitude fallback applied (06:00–18:00 reference) because standard solar rise/set did not occur.',
    );
  }

  const daylightSpan = sunsetMin - sunriseMin;
  const eighthSpan = daylightSpan / 8;
  const muhurtaSpan = daylightSpan / 15;
  const solarNoonMin = (sunriseMin + sunsetMin) / 2;

  const eighthWindow = (slotOneBased: number): [number, number] => [
    sunriseMin + (slotOneBased - 1) * eighthSpan,
    sunriseMin + slotOneBased * eighthSpan,
  ];

  const rahuIndex = ruleSet.daytimeEighths.rahuKaal[weekday] ?? 8;
  const yamaIndex = ruleSet.daytimeEighths.yamagandam[weekday] ?? 5;
  const gulikaIndex = ruleSet.daytimeEighths.gulikaKaal[weekday] ?? 7;

  const [rahuStart, rahuEnd] = eighthWindow(rahuIndex);
  const [yamaStart, yamaEnd] = eighthWindow(yamaIndex);
  const [gulikaStart, gulikaEnd] = eighthWindow(gulikaIndex);

  const windows: MuhurtaWindow[] = [
    {
      id: 'brahma-muhurat',
      name: 'Brahma Muhurat',
      category: 'Auspicious',
      startTimeLocal: formatMinutesAsHHMM(sunriseMin - 96),
      endTimeLocal: formatMinutesAsHHMM(sunriseMin - 48),
      ruleVersion: ruleSet.version,
      rationale: 'Pre-dawn contemplative window spanning 96 to 48 minutes before local sunrise.',
    },
    {
      id: 'abhijit-muhurat',
      name: 'Abhijit Muhurat',
      category: 'Auspicious',
      startTimeLocal: formatMinutesAsHHMM(solarNoonMin - muhurtaSpan / 2),
      endTimeLocal: formatMinutesAsHHMM(solarNoonMin + muhurtaSpan / 2),
      ruleVersion: ruleSet.version,
      rationale: '8th of 15 daytime Muhurtas centered on local solar noon.',
    },
    {
      id: 'rahu-kaal',
      name: 'Rahu Kaal',
      category: 'Inauspicious',
      startTimeLocal: formatMinutesAsHHMM(rahuStart),
      endTimeLocal: formatMinutesAsHHMM(rahuEnd),
      ruleVersion: ruleSet.version,
      rationale: `${weekdayName} daytime 1/8th slot #${rahuIndex} traditionally avoided for new starts.`,
    },
    {
      id: 'yamagandam',
      name: 'Yamagandam',
      category: 'Inauspicious',
      startTimeLocal: formatMinutesAsHHMM(yamaStart),
      endTimeLocal: formatMinutesAsHHMM(yamaEnd),
      ruleVersion: ruleSet.version,
      rationale: `${weekdayName} daytime 1/8th slot #${yamaIndex} under classical Yamagandam order.`,
    },
    {
      id: 'gulika-kaal',
      name: 'Gulika Kaal',
      category: 'Neutral',
      startTimeLocal: formatMinutesAsHHMM(gulikaStart),
      endTimeLocal: formatMinutesAsHHMM(gulikaEnd),
      ruleVersion: ruleSet.version,
      rationale: `${weekdayName} daytime 1/8th slot #${gulikaIndex} under classical Gulika order.`,
    },
  ];

  if (ruleSet.includeChoghadiya) {
    const startIdx = CHOGHADIYA_START_INDEX_BY_WEEKDAY[weekday] ?? 0;
    for (let slot = 0; slot < 8; slot++) {
      const chogName = CHOGHADIYA_CYCLE[(startIdx + slot) % CHOGHADIYA_CYCLE.length] ?? 'Chal';
      const [sMin, eMin] = eighthWindow(slot + 1);
      windows.push({
        id: `choghadiya-${slot + 1}`,
        name: `Choghadiya: ${chogName} (#${slot + 1})`,
        category: CHOGHADIYA_CATEGORY[chogName] ?? 'Neutral',
        startTimeLocal: formatMinutesAsHHMM(sMin),
        endTimeLocal: formatMinutesAsHHMM(eMin),
        ruleVersion: ruleSet.version,
        rationale: `Daytime Choghadiya segment ${slot + 1}/8 starting from ${weekdayName}'s planetary ruler.`,
      });
    }
  }

  return {
    date: input.date,
    weekdayName,
    timezone: input.timezone,
    latitude: input.latitude,
    longitude: input.longitude,
    sunriseLocal: formatMinutesAsHHMM(sunriseMin),
    sunsetLocal: formatMinutesAsHHMM(sunsetMin),
    ruleSetVersion: ruleSet.version,
    ruleSetName: ruleSet.name,
    ruleSetRationale: ruleSet.rationale,
    windows,
    warnings,
    evaluatedAt: new Date().toISOString(),
  };
}
