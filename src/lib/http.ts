import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { logger } from '@/lib/logger';
import { AuthError } from '@/modules/auth/session';
import { AuthServiceError } from '@/modules/auth/service';
import { AIExplanationError } from '@/modules/ai-explanations/provider';
import { AstrologyServiceError } from '@/modules/astrology/service';
import { BrokerGuardError } from '@/modules/broker-adapter/adapter';
import { MarketDataError } from '@/modules/market-data/provider';
import { PaperTradingError } from '@/modules/paper-trading/service';
import { PrivacyServiceError } from '@/modules/privacy/service';
import { ResearchLabError } from '@/modules/research-lab/service';

export function handleApiError(error: unknown, context: string): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message ?? 'Invalid request payload.',
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  if (
    error instanceof AuthError ||
    error instanceof AuthServiceError ||
    error instanceof AIExplanationError ||
    error instanceof AstrologyServiceError ||
    error instanceof BrokerGuardError ||
    error instanceof MarketDataError ||
    error instanceof PaperTradingError ||
    error instanceof PrivacyServiceError ||
    error instanceof ResearchLabError
  ) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }

  logger.error('unhandled_api_error', {
    context,
    errorName: error instanceof Error ? error.name : 'UnknownError',
    errorMessage: error instanceof Error ? error.message : String(error),
  });

  return NextResponse.json({ error: 'An unexpected server error occurred.' }, { status: 500 });
}
