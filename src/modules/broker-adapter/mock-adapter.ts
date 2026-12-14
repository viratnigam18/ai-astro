import { BrokerGuardError, type BrokerAdapter, type BrokerCapabilities } from './adapter';

/**
 * Sandbox/mock-only broker adapter for Phase 7 discovery.
 * Never connects to real broker endpoints, never stores credentials, and always blocks live execution.
 */
export class MockBrokerAdapter implements BrokerAdapter {
  public readonly adapterName = 'MockBrokerAdapter';
  public readonly mode = 'mock' as const;

  getCapabilities(): BrokerCapabilities {
    return {
      adapterName: this.adapterName,
      mode: 'mock',
      liveOrderExecutionSupported: false,
      oauthRequiredForFutureLive: true,
      credentialStorageForbidden: ['password', 'otp', 'totp', 'pin'],
      notes:
        'Discovery & interface validation only. Live broker integration requires written broker approval, SEBI/NSE algo/ASP compliance, and static IP setup.',
    };
  }

  async placeLiveOrder(): Promise<never> {
    throw new BrokerGuardError(
      'LIVE_BROKER_ENABLED=false: Live order placement is permanently blocked in this build.',
      403,
    );
  }
}
