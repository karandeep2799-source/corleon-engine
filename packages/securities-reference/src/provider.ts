import type { ProviderLookupRequest, ProviderLookupResult, ReferenceDataProvider } from "./types.js";

/** Disabled placeholder: live CGS access requires an approved license and provider contract. */
export class CgsProviderAdapter implements ReferenceDataProvider {
  readonly name = "cgs-unconfigured";

  async lookup(_request: ProviderLookupRequest): Promise<ProviderLookupResult> {
    return {
      found: false,
      provider: this.name,
      retrievedAt: new Date().toISOString(),
      reason: "CGS access is not configured. Obtain authorized API access and implement the approved provider contract."
    };
  }
}