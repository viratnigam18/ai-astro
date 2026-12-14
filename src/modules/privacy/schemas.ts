import { z } from 'zod';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const IANA_TZ_FORMAT_RE = /^(UTC|[A-Za-z_]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?)$/;

export function isValidCalendarDate(dateStr: string): boolean {
  if (!ISO_DATE_RE.test(dateStr)) {
    return false;
  }
  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return false;
  }
  const todayUtc = new Date();
  const todayMidnight = Date.UTC(
    todayUtc.getUTCFullYear(),
    todayUtc.getUTCMonth(),
    todayUtc.getUTCDate(),
  );
  return utc.getTime() <= todayMidnight;
}

export function isValidIanaTimezone(timezone: string): boolean {
  if (!IANA_TZ_FORMAT_RE.test(timezone)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export const BirthProfileInputSchema = z
  .object({
    birthDate: z
      .string()
      .trim()
      .refine(
        isValidCalendarDate,
        'Enter a valid calendar birth date (YYYY-MM-DD, not in the future).',
      ),
    timeCertainty: z.enum(['exact', 'approximate', 'unknown']),
    birthTime: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    birthPlace: z
      .string()
      .trim()
      .min(2, 'Enter a specific city/town and country or state.')
      .max(160, 'Birthplace must be 160 characters or fewer.'),
    latitude: z
      .number({ message: 'Latitude must be a numeric coordinate.' })
      .min(-90, 'Latitude must be between -90 and 90.')
      .max(90, 'Latitude must be between -90 and 90.'),
    longitude: z
      .number({ message: 'Longitude must be a numeric coordinate.' })
      .min(-180, 'Longitude must be between -180 and 180.')
      .max(180, 'Longitude must be between -180 and 180.'),
    timezone: z
      .string()
      .trim()
      .refine(
        isValidIanaTimezone,
        'Use an unambiguous IANA timezone such as Asia/Kolkata (do not use short abbreviations like IST).',
      ),
    timezoneConfirmed: z.literal(true, {
      message: 'Please confirm that the historical timezone matches the birthplace.',
    }),
    notes: z
      .string()
      .trim()
      .max(400)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    grantBirthDataConsent: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.timeCertainty !== 'unknown') {
      if (!data.birthTime || !TIME_24H_RE.test(data.birthTime)) {
        ctx.addIssue({
          code: 'custom',
          path: ['birthTime'],
          message: 'Provide local birth time in 24-hour HH:MM format, or mark time as unknown.',
        });
      }
    }
  });

export const DeleteAccountInputSchema = z.object({
  password: z.string().min(1, 'Current password is required to delete your account.'),
  confirmationPhrase: z.literal('DELETE MY ACCOUNT', {
    message: 'Type DELETE MY ACCOUNT exactly to confirm permanent deletion.',
  }),
});

export type BirthProfileInput = z.input<typeof BirthProfileInputSchema>;
export type BirthProfileParsed = z.infer<typeof BirthProfileInputSchema>;
export type DeleteAccountInput = z.infer<typeof DeleteAccountInputSchema>;
