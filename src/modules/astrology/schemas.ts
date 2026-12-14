import { z } from 'zod';
import { isValidCalendarDate, isValidIanaTimezone } from '@/modules/privacy/schemas';

export const ZodiacTypeSchema = z.enum(['sidereal', 'tropical']);
export const AyanamsaSchema = z.enum(['lahiri', 'raman', 'kp', 'true_citra']);
export const HouseSystemSchema = z.enum(['whole_sign', 'sripati', 'placidus', 'equal']);
export const NodeTypeSchema = z.enum(['true', 'mean']);

export const AstrologySettingsSchema = z.object({
  zodiacType: ZodiacTypeSchema.default('sidereal'),
  ayanamsa: AyanamsaSchema.default('lahiri'),
  houseSystem: HouseSystemSchema.default('whole_sign'),
  nodeType: NodeTypeSchema.default('true'),
});

export type AstrologySettings = z.infer<typeof AstrologySettingsSchema>;

export const AstrologyInputSchema = z
  .object({
    birthDate: z.string().refine(isValidCalendarDate, 'Invalid calendar birth date.'),
    birthTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Birth time must be HH:MM (24h).')
      .nullable(),
    timeCertainty: z.enum(['exact', 'approximate', 'unknown']),
    birthPlace: z.string().trim().min(2).max(160),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    timezone: z.string().refine(isValidIanaTimezone, 'Invalid or ambiguous IANA timezone.'),
  })
  .superRefine((val, ctx) => {
    if (val.timeCertainty !== 'unknown' && !val.birthTime) {
      ctx.addIssue({
        code: 'custom',
        path: ['birthTime'],
        message: 'Birth time is required unless timeCertainty is unknown.',
      });
    }
  });

export type AstrologyInput = z.infer<typeof AstrologyInputSchema>;

export const PlanetPositionSchema = z.object({
  body: z.enum(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']),
  longitudeDeg: z.number().min(0).lt(360),
  signIndex: z.number().int().min(0).max(11),
  signName: z.string(),
  degreeInSign: z.number().min(0).lt(30),
  nakshatra: z.string(),
  pada: z.number().int().min(1).max(4),
  house: z.number().int().min(1).max(12).nullable(),
  retrograde: z.boolean(),
});

export const AstrologyCalculationResultSchema = z.object({
  engineName: z.string(),
  engineVersion: z.string(),
  isMock: z.boolean(),
  licenceStatus: z.string(),
  inputSnapshotHash: z.string(),
  settings: AstrologySettingsSchema,
  resolvedUtcIso: z.string(),
  timezoneOffsetMinutes: z.number(),
  ayanamsaOffsetDeg: z.number(),
  ascendant: z
    .object({
      longitudeDeg: z.number().min(0).lt(360),
      signIndex: z.number().int().min(0).max(11),
      signName: z.string(),
      degreeInSign: z.number().min(0).lt(30),
      nakshatra: z.string(),
      pada: z.number().int().min(1).max(4),
    })
    .nullable(),
  planets: z.array(PlanetPositionSchema),
  warnings: z.array(z.string()),
  calculatedAt: z.string(),
});

export type PlanetPosition = z.infer<typeof PlanetPositionSchema>;
export type AstrologyCalculationResult = z.infer<typeof AstrologyCalculationResultSchema>;
