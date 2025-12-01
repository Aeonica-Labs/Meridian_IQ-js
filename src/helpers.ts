/**
 * Meridian_IQ Helper Functions
 *
 * Utility functions for working with location results and precision tiers.
 */

import type {
  MeridianLocationResponse,
  PrecisionTier,
  LocationConfidence,
} from './types.js';

import { PRECISION_TIER_VALUES, PRECISION_TIER_RADIUS_KM } from './types.js';

import { LowConfidenceError } from './errors.js';

/**
 * Check if a result has CITY-level precision (<25km).
 *
 * @example
 * ```typescript
 * if (isCityLevel(result)) {
 *   // Safe to use for city-specific features
 * }
 * ```
 */
export function isCityLevel(
  result: MeridianLocationResponse | LocationConfidence
): boolean {
  const tier = 'tier' in result ? result.tier : result.confidence.tier;
  return tier === 'CITY';
}

/**
 * Check if a result has at least METRO-level precision (<100km).
 */
export function isMetroLevel(
  result: MeridianLocationResponse | LocationConfidence
): boolean {
  const tier = 'tier' in result ? result.tier : result.confidence.tier;
  return tier === 'CITY' || tier === 'METRO';
}

/**
 * Check if a result has at least REGION-level precision (<300km).
 */
export function isRegionLevel(
  result: MeridianLocationResponse | LocationConfidence
): boolean {
  const tier = 'tier' in result ? result.tier : result.confidence.tier;
  const value = PRECISION_TIER_VALUES[tier];
  return value >= PRECISION_TIER_VALUES.REGION;
}

/**
 * Check if a result has at least STATE-level precision.
 */
export function isStateLevel(
  result: MeridianLocationResponse | LocationConfidence
): boolean {
  const tier = 'tier' in result ? result.tier : result.confidence.tier;
  const value = PRECISION_TIER_VALUES[tier];
  return value >= PRECISION_TIER_VALUES.STATE;
}

/**
 * Check if a result meets a minimum precision tier.
 *
 * @param result - Location result or confidence object
 * @param minimumTier - The minimum tier required
 * @returns true if the result meets or exceeds the minimum tier
 *
 * @example
 * ```typescript
 * if (meetsMinimumTier(result, 'METRO')) {
 *   // Precision is METRO or better (CITY)
 * }
 * ```
 */
export function meetsMinimumTier(
  result: MeridianLocationResponse | LocationConfidence,
  minimumTier: PrecisionTier
): boolean {
  const tier = 'tier' in result ? result.tier : result.confidence.tier;
  return PRECISION_TIER_VALUES[tier] >= PRECISION_TIER_VALUES[minimumTier];
}

/**
 * Assert that a result meets a minimum precision tier, throwing if not.
 *
 * @param result - Location result to check
 * @param minimumTier - The minimum tier required
 * @throws {LowConfidenceError} If the result doesn't meet the minimum tier
 *
 * @example
 * ```typescript
 * try {
 *   assertMinimumTier(result, 'CITY');
 *   // Safe to proceed with city-level operations
 * } catch (e) {
 *   console.log('Insufficient precision for this operation');
 * }
 * ```
 */
export function assertMinimumTier(
  result: MeridianLocationResponse | LocationConfidence,
  minimumTier: PrecisionTier
): void {
  if (!meetsMinimumTier(result, minimumTier)) {
    const tier = 'tier' in result ? result.tier : result.confidence.tier;
    const score = 'score' in result ? result.score : result.confidence.score;

    throw new LowConfidenceError(
      `Location precision ${tier} does not meet minimum requirement ${minimumTier}`,
      {
        achievedConfidence: score,
        requiredConfidence: PRECISION_TIER_VALUES[minimumTier] * 20, // Approximate
      }
    );
  }
}

/**
 * Get the approximate error radius for a precision tier.
 *
 * @param tier - The precision tier
 * @returns Error radius in kilometers, or null for ABSTAIN
 */
export function getTierRadius(tier: PrecisionTier): number | null {
  return PRECISION_TIER_RADIUS_KM[tier];
}

/**
 * Compare two precision tiers.
 *
 * @returns Negative if a < b, zero if equal, positive if a > b
 *
 * @example
 * ```typescript
 * compareTiers('CITY', 'METRO') // > 0 (CITY is more precise)
 * compareTiers('REGION', 'CITY') // < 0 (REGION is less precise)
 * ```
 */
export function compareTiers(a: PrecisionTier, b: PrecisionTier): number {
  return PRECISION_TIER_VALUES[a] - PRECISION_TIER_VALUES[b];
}

/**
 * Get the best (most precise) tier from multiple results.
 *
 * @param results - Array of location results
 * @returns The result with the highest precision tier
 */
export function getBestResult(
  results: MeridianLocationResponse[]
): MeridianLocationResponse | null {
  if (results.length === 0) return null;

  return results.reduce((best, current) => {
    const bestValue = PRECISION_TIER_VALUES[best.confidence.tier];
    const currentValue = PRECISION_TIER_VALUES[current.confidence.tier];
    return currentValue > bestValue ? current : best;
  });
}

/**
 * Check if a location result indicates VPN/proxy detection.
 */
export function isObfuscated(result: MeridianLocationResponse): boolean {
  const connectionType = result.context.connection_type;
  return connectionType === 'VPN_DETECTED' || connectionType === 'PROXY_DETECTED';
}

/**
 * Check if a location result is usable (not ABSTAIN and successful).
 */
export function isUsable(result: MeridianLocationResponse): boolean {
  return result.success && result.confidence.tier !== 'ABSTAIN';
}

/**
 * Format a location result as a human-readable string.
 *
 * @example
 * ```typescript
 * formatLocation(result)
 * // "Orlando, FL (CITY precision, 85% confidence)"
 * ```
 */
export function formatLocation(result: MeridianLocationResponse): string {
  if (!result.success) {
    return 'Location unavailable';
  }

  const { nearest_city, region } = result.context;
  const { tier, score } = result.confidence;

  const location = region && region !== nearest_city
    ? `${nearest_city}, ${region}`
    : nearest_city;

  return `${location} (${tier} precision, ${score}% confidence)`;
}

/**
 * Calculate the distance between two coordinates in kilometers.
 * Uses the Haversine formula.
 *
 * @param lat1 - First latitude
 * @param lon1 - First longitude
 * @param lat2 - Second latitude
 * @param lon2 - Second longitude
 * @returns Distance in kilometers
 */
export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Check if a claimed location is within the error radius of a measured location.
 *
 * @param result - The measured location result
 * @param claimedLat - Claimed latitude
 * @param claimedLon - Claimed longitude
 * @returns true if the claimed location is within the error radius
 */
export function isWithinRadius(
  result: MeridianLocationResponse,
  claimedLat: number,
  claimedLon: number
): boolean {
  const distance = distanceKm(
    result.location.latitude,
    result.location.longitude,
    claimedLat,
    claimedLon
  );
  return distance <= result.location.error_radius_km;
}
