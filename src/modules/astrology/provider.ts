import type { AstrologyCalculationResult, AstrologyInput, AstrologySettings } from './schemas';

export interface AstrologyProvider {
  readonly engineName: string;
  readonly engineVersion: string;
  readonly isMock: boolean;
  readonly licenceStatus: string;
  calculate(
    input: AstrologyInput,
    settings: AstrologySettings,
  ): Promise<AstrologyCalculationResult>;
}
