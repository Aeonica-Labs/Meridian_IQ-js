/**
 * Meridian_IQ SDK Error Classes
 *
 * Structured error handling with retry logic and error classification.
 */

/**
 * Error codes returned by the Meridian_IQ API.
 */
export type MeridianErrorCode =
  | 'INVALID_API_KEY'
  | 'RATE_LIMITED'
  | 'INSUFFICIENT_ANCHORS'
  | 'MEASUREMENT_TIMEOUT'
  | 'LOW_CONFIDENCE'
  | 'VPN_DETECTED'
  | 'PROXY_DETECTED'
  | 'INVALID_REQUEST'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN_ERROR';

/**
 * Mapping of error codes to whether they are retryable.
 */
const RETRYABLE_ERRORS: Set<MeridianErrorCode> = new Set([
  'RATE_LIMITED',
  'MEASUREMENT_TIMEOUT',
  'INTERNAL_ERROR',
  'SERVICE_UNAVAILABLE',
  'NETWORK_ERROR',
  'TIMEOUT',
]);

/**
 * Base error class for all Meridian_IQ SDK errors.
 */
export class MeridianError extends Error {
  /** Error code for programmatic handling */
  readonly code: MeridianErrorCode;
  /** HTTP status code (if applicable) */
  readonly statusCode?: number;
  /** Whether this error is safe to retry */
  readonly retryable: boolean;
  /** Original error (if wrapping another error) */
  readonly cause?: Error;

  constructor(
    message: string,
    code: MeridianErrorCode,
    options?: {
      statusCode?: number;
      retryable?: boolean;
      cause?: Error;
    }
  ) {
    super(message);
    this.name = 'MeridianError';
    this.code = code;
    this.statusCode = options?.statusCode;
    this.retryable = options?.retryable ?? RETRYABLE_ERRORS.has(code);
    this.cause = options?.cause;

    // Maintains proper stack trace for where error was thrown (V8 engines)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, MeridianError);
    }
  }

  /**
   * Create an error from an API response.
   */
  static fromApiResponse(
    response: { code: string; message: string; retryable?: boolean },
    statusCode: number
  ): MeridianError {
    return new MeridianError(response.message, response.code as MeridianErrorCode, {
      statusCode,
      retryable: response.retryable,
    });
  }

  /**
   * Create a network error.
   */
  static networkError(cause: Error): MeridianError {
    return new MeridianError(
      `Network request failed: ${cause.message}`,
      'NETWORK_ERROR',
      { retryable: true, cause }
    );
  }

  /**
   * Create a timeout error.
   */
  static timeout(timeoutMs: number): MeridianError {
    return new MeridianError(
      `Request timed out after ${timeoutMs}ms`,
      'TIMEOUT',
      { retryable: true }
    );
  }
}

/**
 * Error thrown when API key is invalid or missing.
 */
export class AuthenticationError extends MeridianError {
  constructor(message: string = 'Invalid or missing API key') {
    super(message, 'INVALID_API_KEY', { statusCode: 401, retryable: false });
    this.name = 'AuthenticationError';
  }
}

/**
 * Error thrown when rate limit is exceeded.
 */
export class RateLimitError extends MeridianError {
  /** When the rate limit resets (Unix timestamp) */
  readonly resetAt?: number;
  /** Suggested retry delay in milliseconds */
  readonly retryAfter?: number;

  constructor(
    message: string = 'Rate limit exceeded',
    options?: { resetAt?: number; retryAfter?: number }
  ) {
    super(message, 'RATE_LIMITED', { statusCode: 429, retryable: true });
    this.name = 'RateLimitError';
    this.resetAt = options?.resetAt;
    this.retryAfter = options?.retryAfter;
  }
}

/**
 * Error thrown when location cannot be determined with sufficient confidence.
 */
export class LowConfidenceError extends MeridianError {
  /** The confidence score that was achieved */
  readonly achievedConfidence?: number;
  /** The minimum confidence that was required */
  readonly requiredConfidence?: number;

  constructor(
    message: string = 'Unable to determine location with sufficient confidence',
    options?: { achievedConfidence?: number; requiredConfidence?: number }
  ) {
    super(message, 'LOW_CONFIDENCE', { retryable: false });
    this.name = 'LowConfidenceError';
    this.achievedConfidence = options?.achievedConfidence;
    this.requiredConfidence = options?.requiredConfidence;
  }
}

/**
 * Error thrown when VPN or proxy is detected.
 */
export class ObfuscationDetectedError extends MeridianError {
  /** Type of obfuscation detected */
  readonly obfuscationType: 'VPN' | 'PROXY' | 'TOR' | 'UNKNOWN';

  constructor(
    obfuscationType: 'VPN' | 'PROXY' | 'TOR' | 'UNKNOWN' = 'UNKNOWN',
    message?: string
  ) {
    const code = obfuscationType === 'VPN' ? 'VPN_DETECTED' : 'PROXY_DETECTED';
    super(
      message || `${obfuscationType} detected - location cannot be verified`,
      code,
      { retryable: false }
    );
    this.name = 'ObfuscationDetectedError';
    this.obfuscationType = obfuscationType;
  }
}

/**
 * Check if an error is a Meridian_IQ error.
 */
export function isMeridianError(error: unknown): error is MeridianError {
  return error instanceof MeridianError;
}

/**
 * Check if an error is retryable.
 */
export function isRetryable(error: unknown): boolean {
  if (isMeridianError(error)) {
    return error.retryable;
  }
  // Network errors are generally retryable
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return true;
  }
  return false;
}
