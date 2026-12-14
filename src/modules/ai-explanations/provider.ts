import type { GroundedAIContext, ValidatedAIExplanation } from './schemas';

export class AIExplanationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 403 | 422 | 503 = 422,
  ) {
    super(message);
    this.name = 'AIExplanationError';
  }
}

export interface AIExplanationProvider {
  readonly providerName: string;
  readonly modelId: string;
  explain(context: GroundedAIContext): Promise<ValidatedAIExplanation>;
}
