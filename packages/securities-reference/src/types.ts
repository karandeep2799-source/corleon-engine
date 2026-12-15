export type IdentifierScheme = "CUSIP" | "CINS" | "ISIN" | "LEI" | "MIC" | "CEI";

export interface ValidationResult {
  valid: boolean;
  scheme: IdentifierScheme;
  normalized: string;
  errors: string[];
}

export interface IdentifierRecord {
  scheme: IdentifierScheme;
  value: string;
  normalized: string;
  source: string;
  sourceRecordId?: string;
  observedAt: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  metadata?: Record<string, unknown>;
}

export interface ProviderLookupRequest {
  scheme: IdentifierScheme;
  value: string;
}

export interface ProviderLookupResult {
  found: boolean;
  provider: string;
  retrievedAt: string;
  record?: IdentifierRecord;
  reason?: string;
}

export interface ReferenceDataProvider {
  readonly name: string;
  lookup(request: ProviderLookupRequest): Promise<ProviderLookupResult>;
}