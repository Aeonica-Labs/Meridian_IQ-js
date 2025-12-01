/**
 * Meridian_IQ SDK
 *
 * Official JavaScript/TypeScript SDK for Meridian_IQ - Physics-based geolocation
 * with cryptographic proofs.
 *
 * @packageDocumentation
 *
 * @example
 * ```typescript
 * import { Meridian_IQ } from '@meridian_iq/client';
 *
 * const miq = new Meridian_IQ({ apiKey: 'miq_live_xxx' });
 *
 * // Get location
 * const result = await miq.locate();
 * console.log(result.context.nearest_city);
 *
 * // With cryptographic proof
 * const verified = await miq.locate({ include_proof: true });
 *
 * // Verify a claimed location
 * const check = await miq.verify(40.7128, -74.0060);
 * ```
 */

// Main client
export { Meridian_IQ, default } from './client.js';

// Types
export type {
  PrecisionTier,
  LocationCoordinates,
  LocationConfidence,
  LocationContext,
  LocationProof,
  MeridianLocationResponse,
  LocateOptions,
  VerifyResult,
  ProbeResult,
  AnchorMeasurement,
  Anchor,
  MeridianConfig,
  MeridianApiErrorResponse,
  ConnectionType,
} from './types.js';

// Type constants
export { PRECISION_TIER_VALUES, PRECISION_TIER_RADIUS_KM } from './types.js';

// Errors
export {
  MeridianError,
  AuthenticationError,
  RateLimitError,
  LowConfidenceError,
  ObfuscationDetectedError,
  isMeridianError,
  isRetryable,
} from './errors.js';

export type { MeridianErrorCode } from './errors.js';

// Helpers
export {
  isCityLevel,
  isMetroLevel,
  isRegionLevel,
  isStateLevel,
  meetsMinimumTier,
  assertMinimumTier,
  getTierRadius,
  compareTiers,
  getBestResult,
  isObfuscated,
  isUsable,
  formatLocation,
  distanceKm,
  isWithinRadius,
} from './helpers.js';

// Proof verification
export {
  verifyProof,
  verifyLocationProof,
  isProofFresh,
  getProofId,
} from './verify.js';

export type { ProofVerificationResult, VerifyProofOptions } from './verify.js';
