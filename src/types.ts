/**
 * Meridian_IQ SDK Types
 *
 * Core type definitions for the Meridian_IQ geolocation API.
 * These types define the contract between your application and the Meridian_IQ service.
 */

/**
 * Precision tier indicating the accuracy level of a location estimate.
 *
 * - CITY: High precision, <25km error radius. Suitable for city-level verification.
 * - METRO: Good precision, <100km error radius. Metropolitan area accuracy.
 * - REGION: Moderate precision, <300km error radius. Regional accuracy.
 * - STATE: State/province level accuracy.
 * - COUNTRY: Country level accuracy only.
 * - ABSTAIN: Insufficient signal confidence. The system cannot make a reliable estimate.
 */
export type PrecisionTier =
  | 'CITY'
  | 'METRO'
  | 'REGION'
  | 'STATE'
  | 'COUNTRY'
  | 'ABSTAIN';

/**
 * Numeric precision tier values for comparison operations.
 * Higher values = higher precision.
 */
export const PRECISION_TIER_VALUES: Record<PrecisionTier, number> = {
  CITY: 5,
  METRO: 4,
  REGION: 3,
  STATE: 2,
  COUNTRY: 1,
  ABSTAIN: 0,
} as const;

/**
 * Approximate error radius in kilometers for each precision tier.
 */
export const PRECISION_TIER_RADIUS_KM: Record<PrecisionTier, number | null> = {
  CITY: 25,
  METRO: 100,
  REGION: 300,
  STATE: 500,
  COUNTRY: 1000,
  ABSTAIN: null,
} as const;

/**
 * Geographic coordinates with error bounds.
 */
export interface LocationCoordinates {
  /** Latitude in decimal degrees (-90 to 90) */
  latitude: number;
  /** Longitude in decimal degrees (-180 to 180) */
  longitude: number;
  /** Estimated error radius in kilometers */
  error_radius_km: number;
}

/**
 * Confidence metadata for a location estimate.
 */
export interface LocationConfidence {
  /** The precision tier achieved */
  tier: PrecisionTier;
  /** Numeric confidence score (0-100) */
  score: number;
  /** Whether the result includes cryptographic attestation */
  attested: boolean;
}

/**
 * Human-readable context about the location.
 */
export interface LocationContext {
  /** Nearest city or town name */
  nearest_city: string;
  /** Region, state, or province */
  region: string;
  /** Country name */
  country?: string;
  /** IANA timezone identifier (e.g., "America/New_York") */
  timezone?: string;
  /** Detected ISP or carrier name */
  isp?: string;
  /** Connection type classification */
  connection_type?: ConnectionType;
}

/**
 * Connection type classification.
 */
export type ConnectionType =
  | 'RESIDENTIAL_BROADBAND'
  | 'MOBILE_CARRIER'
  | 'ENTERPRISE'
  | 'DATACENTER'
  | 'SATELLITE'
  | 'VPN_DETECTED'
  | 'PROXY_DETECTED'
  | 'UNKNOWN';

/**
 * Cryptographic proof of location measurement.
 * Can be independently verified without contacting the Meridian_IQ API.
 */
export interface LocationProof {
  /** Unique proof identifier */
  id: string;
  /** SHA-256 hash of the measurement data */
  hash: string;
  /** Ed25519 signature of the hash */
  signature: string;
  /** ISO 8601 timestamp of when the proof was created */
  timestamp: string;
  /** Public key used for signing (for verification) */
  public_key?: string;
}

/**
 * Full location response from the Meridian_IQ API.
 */
export interface MeridianLocationResponse {
  /** Whether the request was successful */
  success: boolean;
  /** Geographic coordinates with error bounds */
  location: LocationCoordinates;
  /** Confidence metadata */
  confidence: LocationConfidence;
  /** Human-readable context */
  context: LocationContext;
  /** Cryptographic proof (if requested) */
  proof?: LocationProof;
  /** Processing metadata */
  metadata?: {
    /** Number of anchors used in calculation */
    anchors_used: number;
    /** Processing time in milliseconds */
    processing_time_ms: number;
    /** API version */
    api_version: string;
  };
}

/**
 * Request options for location verification.
 */
export interface LocateOptions {
  /** Include full cryptographic proof in response */
  include_proof?: boolean;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Ground truth coordinates for verification (optional) */
  ground_truth?: {
    latitude: number;
    longitude: number;
  };
}

/**
 * Result of verifying a claimed location against measurements.
 */
export interface VerifyResult {
  /** Whether the request was successful */
  success: boolean;
  /** Whether the claimed location matches measurements */
  match: boolean;
  /** Confidence in the match (0-1) */
  confidence: number;
  /** Distance between claimed and measured location in km */
  distance_km: number;
  /** Whether the claimed location is within the error radius */
  within_radius: boolean;
  /** Human-readable details */
  details: string;
}

/**
 * Raw probe result from anchor measurements.
 */
export interface ProbeResult {
  success: boolean;
  anchors: AnchorMeasurement[];
}

/**
 * Individual anchor measurement.
 */
export interface AnchorMeasurement {
  /** Anchor identifier */
  id: string;
  /** Anchor region/location */
  region: string;
  /** Round-trip time in milliseconds */
  rtt_ms: number;
  /** Measurement status */
  status: 'ok' | 'timeout' | 'error';
}

/**
 * Anchor information.
 */
export interface Anchor {
  /** Anchor identifier */
  id: string;
  /** Anchor region/location */
  region: string;
  /** Current status */
  status: 'online' | 'offline' | 'degraded';
}

/**
 * SDK configuration options.
 */
export interface MeridianConfig {
  /** Your Meridian_IQ API key */
  apiKey: string;
  /** Base URL for the API (default: https://api.meridian-iq.com) */
  baseUrl?: string;
  /** Default request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Number of retry attempts for failed requests (default: 3) */
  retries?: number;
  /** Enable debug logging (default: false) */
  debug?: boolean;
}

/**
 * API error response structure.
 */
export interface MeridianApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
}
