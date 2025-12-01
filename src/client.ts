/**
 * Meridian_IQ Client
 *
 * Main SDK client for interacting with the Meridian_IQ geolocation API.
 */

import type {
  MeridianConfig,
  MeridianLocationResponse,
  LocateOptions,
  VerifyResult,
  ProbeResult,
  Anchor,
} from './types.js';

import {
  MeridianError,
  AuthenticationError,
  RateLimitError,
  isRetryable,
} from './errors.js';

import {
  isCityLevel,
  isMetroLevel,
  isRegionLevel,
  meetsMinimumTier,
  assertMinimumTier,
} from './helpers.js';

const DEFAULT_BASE_URL = 'https://api.meridian-iq.com';
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_RETRIES = 3;
const RETRY_DELAY_BASE = 1000;

/**
 * Meridian_IQ SDK Client
 *
 * @example
 * ```typescript
 * const miq = new Meridian_IQ({ apiKey: 'miq_live_xxx' });
 *
 * // Get location
 * const result = await miq.locate();
 * console.log(result.context.nearest_city);
 *
 * // Check precision tier
 * if (miq.isCityLevel(result)) {
 *   console.log('High precision location acquired');
 * }
 * ```
 */
export class Meridian_IQ {
  private readonly config: Required<MeridianConfig>;

  // Expose helper methods as instance methods
  readonly isCityLevel = isCityLevel;
  readonly isMetroLevel = isMetroLevel;
  readonly isRegionLevel = isRegionLevel;
  readonly meetsMinimumTier = meetsMinimumTier;
  readonly assertMinimumTier = assertMinimumTier;

  constructor(config: MeridianConfig) {
    if (!config.apiKey) {
      throw new AuthenticationError('API key is required');
    }

    this.config = {
      apiKey: config.apiKey,
      baseUrl: config.baseUrl || DEFAULT_BASE_URL,
      timeout: config.timeout || DEFAULT_TIMEOUT,
      retries: config.retries ?? DEFAULT_RETRIES,
      debug: config.debug || false,
    };
  }

  /**
   * Get the current location based on network measurements.
   *
   * @param options - Optional configuration for the request
   * @returns Location result with coordinates, confidence, and optional proof
   *
   * @example
   * ```typescript
   * // Basic locate
   * const location = await miq.locate();
   *
   * // With cryptographic proof
   * const verified = await miq.locate({ include_proof: true });
   * console.log(verified.proof?.id);
   * ```
   */
  async locate(options?: LocateOptions): Promise<MeridianLocationResponse> {
    const endpoint = options?.include_proof ? '/v1/verify-location' : '/v1/quick-locate';

    const body: Record<string, unknown> = {};
    if (options?.include_proof) {
      body.include_full_proof = true;
    }
    if (options?.ground_truth) {
      body.ground_truth = options.ground_truth;
    }

    return this.request<MeridianLocationResponse>(endpoint, {
      method: 'POST',
      body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined,
      timeout: options?.timeout,
    });
  }

  /**
   * Verify whether a claimed location matches network measurements.
   *
   * @param latitude - Claimed latitude
   * @param longitude - Claimed longitude
   * @param options - Optional verification parameters
   * @returns Verification result with match status and confidence
   *
   * @example
   * ```typescript
   * const check = await miq.verify(40.7128, -74.0060);
   * if (check.match) {
   *   console.log(`Location verified with ${check.confidence * 100}% confidence`);
   * }
   * ```
   */
  async verify(
    latitude: number,
    longitude: number,
    options?: { radiusKm?: number; timeout?: number }
  ): Promise<VerifyResult> {
    return this.request<VerifyResult>('/v1/verify-location', {
      method: 'POST',
      body: JSON.stringify({
        ground_truth: { latitude, longitude },
        radius_km: options?.radiusKm,
      }),
      timeout: options?.timeout,
    });
  }

  /**
   * Get raw anchor probe measurements.
   * Useful for debugging or advanced use cases.
   *
   * @returns Raw RTT measurements from all reachable anchors
   */
  async probe(): Promise<ProbeResult> {
    return this.request<ProbeResult>('/v1/probe', {
      method: 'POST',
    });
  }

  /**
   * List available measurement anchors.
   *
   * @returns List of anchors with their status
   */
  async getAnchors(): Promise<{ anchors: Anchor[] }> {
    return this.request<{ anchors: Anchor[] }>('/v1/anchors', {
      method: 'GET',
    });
  }

  /**
   * Health check for the Meridian_IQ API.
   *
   * @returns API health status
   */
  async health(): Promise<{ status: string; version: string }> {
    return this.request<{ status: string; version: string }>('/v1/health', {
      method: 'GET',
    });
  }

  /**
   * Internal request method with retry logic.
   */
  private async request<T>(
    endpoint: string,
    options: {
      method: 'GET' | 'POST';
      body?: string;
      timeout?: number;
    }
  ): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const timeout = options.timeout || this.config.timeout;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.config.retries; attempt++) {
      try {
        const response = await this.fetchWithTimeout(url, {
          method: options.method,
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': this.config.apiKey,
            'User-Agent': '@meridian_iq/client',
          },
          body: options.body,
        }, timeout);

        const data = await response.json();

        if (!response.ok) {
          const error = this.handleErrorResponse(data, response.status, response.headers);

          if (error.retryable && attempt < this.config.retries) {
            lastError = error;
            await this.delay(this.getRetryDelay(attempt, error));
            continue;
          }

          throw error;
        }

        return data as T;
      } catch (error) {
        if (error instanceof MeridianError) {
          throw error;
        }

        // Network or fetch error
        const wrappedError = MeridianError.networkError(error as Error);

        if (isRetryable(wrappedError) && attempt < this.config.retries) {
          lastError = wrappedError;
          await this.delay(this.getRetryDelay(attempt));
          continue;
        }

        throw wrappedError;
      }
    }

    // Should not reach here, but TypeScript needs this
    throw lastError || new MeridianError('Request failed after retries', 'UNKNOWN_ERROR');
  }

  /**
   * Fetch with timeout support.
   */
  private async fetchWithTimeout(
    url: string,
    options: RequestInit,
    timeout: number
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      return response;
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        throw MeridianError.timeout(timeout);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Handle error responses from the API.
   */
  private handleErrorResponse(
    data: { error?: { code: string; message: string; retryable?: boolean } },
    statusCode: number,
    headers: Headers
  ): MeridianError {
    if (statusCode === 401) {
      return new AuthenticationError(data.error?.message);
    }

    if (statusCode === 429) {
      const retryAfter = headers.get('Retry-After');
      return new RateLimitError(data.error?.message, {
        retryAfter: retryAfter ? parseInt(retryAfter, 10) * 1000 : undefined,
      });
    }

    if (data.error) {
      return MeridianError.fromApiResponse(data.error, statusCode);
    }

    return new MeridianError(
      `Request failed with status ${statusCode}`,
      'UNKNOWN_ERROR',
      { statusCode }
    );
  }

  /**
   * Calculate retry delay with exponential backoff.
   */
  private getRetryDelay(attempt: number, error?: MeridianError): number {
    // Use Retry-After header if available
    if (error instanceof RateLimitError && error.retryAfter) {
      return error.retryAfter;
    }

    // Exponential backoff with jitter
    const baseDelay = RETRY_DELAY_BASE * Math.pow(2, attempt);
    const jitter = Math.random() * 0.3 * baseDelay;
    return Math.min(baseDelay + jitter, 30000);
  }

  /**
   * Delay helper.
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

}

// Default export for convenience
export default Meridian_IQ;
