import { z } from 'zod';

export const PlacePaperOrderSchema = z
  .object({
    symbol: z.string().trim().min(1).max(30),
    side: z.enum(['BUY', 'SELL']),
    orderType: z.enum(['MARKET', 'LIMIT']),
    quantity: z.number().int().positive().max(100000),
    limitPriceInr: z.number().positive().nullable().optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(6, 'Idempotency key must be at least 6 characters.')
      .max(80),
    userConfirmed: z.literal(true, {
      message: 'Explicit user confirmation is required before placing a simulated paper order.',
    }),
    simulatePartialFill: z.boolean().optional().default(false),
    simulateStaleFeed: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.orderType === 'LIMIT' && (!data.limitPriceInr || data.limitPriceInr <= 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['limitPriceInr'],
        message: 'A positive limitPriceInr is required for LIMIT simulated orders.',
      });
    }
  });

export const CancelOrExpirePaperOrderSchema = z.object({
  action: z.enum(['cancel', 'expire']).default('cancel'),
});

export type PlacePaperOrderInput = z.input<typeof PlacePaperOrderSchema>;
