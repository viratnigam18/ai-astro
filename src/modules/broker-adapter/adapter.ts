import { z } from 'zod';

export class BrokerGuardError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 403 = 403,
  ) {
    super(message);
    this.name = 'BrokerGuardError';
  }
}

export const CreateMockBrokerConnectionSchema = z
  .object({
    brokerCode: z.enum(['mock-sandbox-india', 'mock-exchange-sim']),
    scopes: z.array(z.string().min(1)).default(['mock:read_only']),
  })
  .strict(); // Rejects any unexpected secret fields such as password, otp, totp, apiSecret

export const LiveOrderAttemptSchema = z.object({
  symbol: z.string().min(1),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().int().positive(),
  orderType: z.enum(['MARKET', 'LIMIT']).default('MARKET'),
});

export interface BrokerCapabilities {
  adapterName: string;
  mode: 'mock';
  liveOrderExecutionSupported: false;
  oauthRequiredForFutureLive: true;
  credentialStorageForbidden: ['password', 'otp', 'totp', 'pin'];
  notes: string;
}

export interface BrokerAdapter {
  readonly adapterName: string;
  readonly mode: 'mock';
  getCapabilities(): BrokerCapabilities;
  placeLiveOrder(): Promise<never>;
}
