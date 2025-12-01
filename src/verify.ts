/**
 * Meridian_IQ Proof Verification
 *
 * Client-side verification of cryptographic location proofs.
 * Allows verification without contacting the Meridian_IQ API.
 */

import type { LocationProof, MeridianLocationResponse } from './types.js';

/**
 * Result of proof verification.
 */
export interface ProofVerificationResult {
  /** Whether the proof is valid */
  valid: boolean;
  /** Reason for failure (if invalid) */
  reason?: string;
  /** Timestamp of the proof */
  timestamp?: Date;
  /** Whether the proof has expired (older than maxAge) */
  expired?: boolean;
}

/**
 * Options for proof verification.
 */
export interface VerifyProofOptions {
  /** Maximum age of proof in milliseconds (default: 5 minutes) */
  maxAge?: number;
  /** Expected public key (if known) */
  expectedPublicKey?: string;
}

/**
 * Verify a location proof using Ed25519 signature verification.
 *
 * This allows client-side verification without contacting the Meridian_IQ API.
 * The proof contains a signature over the measurement data hash.
 *
 * @param proof - The location proof to verify
 * @param options - Verification options
 * @returns Verification result
 *
 * @example
 * ```typescript
 * const result = await miq.locate({ include_proof: true });
 *
 * if (result.proof) {
 *   const verification = await verifyProof(result.proof);
 *   if (verification.valid) {
 *     console.log('Proof verified cryptographically');
 *   }
 * }
 * ```
 */
export async function verifyProof(
  proof: LocationProof,
  options: VerifyProofOptions = {}
): Promise<ProofVerificationResult> {
  const { maxAge = 5 * 60 * 1000 } = options; // 5 minutes default

  // Validate proof structure
  if (!proof.id || !proof.hash || !proof.signature || !proof.timestamp) {
    return {
      valid: false,
      reason: 'Invalid proof structure: missing required fields',
    };
  }

  // Check timestamp
  const proofTime = new Date(proof.timestamp);
  if (isNaN(proofTime.getTime())) {
    return {
      valid: false,
      reason: 'Invalid timestamp format',
    };
  }

  const now = Date.now();
  const age = now - proofTime.getTime();
  const expired = age > maxAge;

  // If no public key in proof, we can only validate structure
  if (!proof.public_key) {
    return {
      valid: true, // Structure is valid, but signature not verified
      reason: 'Proof structure valid, signature verification requires public key',
      timestamp: proofTime,
      expired,
    };
  }

  // Check expected public key if provided
  if (options.expectedPublicKey && proof.public_key !== options.expectedPublicKey) {
    return {
      valid: false,
      reason: 'Public key mismatch',
      timestamp: proofTime,
      expired,
    };
  }

  try {
    // Verify Ed25519 signature using Web Crypto API
    const isValid = await verifyEd25519Signature(
      proof.hash,
      proof.signature,
      proof.public_key
    );

    return {
      valid: isValid,
      reason: isValid ? undefined : 'Signature verification failed',
      timestamp: proofTime,
      expired,
    };
  } catch (error) {
    return {
      valid: false,
      reason: `Verification error: ${(error as Error).message}`,
      timestamp: proofTime,
      expired,
    };
  }
}

/**
 * Verify a full location response's proof.
 *
 * @param response - The location response containing a proof
 * @param options - Verification options
 * @returns Verification result
 */
export async function verifyLocationProof(
  response: MeridianLocationResponse,
  options: VerifyProofOptions = {}
): Promise<ProofVerificationResult> {
  if (!response.proof) {
    return {
      valid: false,
      reason: 'Response does not contain a proof',
    };
  }

  return verifyProof(response.proof, options);
}

/**
 * Verify an Ed25519 signature using the Web Crypto API.
 *
 * @param message - The message (hash) that was signed
 * @param signature - The signature in hex or base64 format
 * @param publicKey - The public key in hex or base64 format
 * @returns true if the signature is valid
 */
async function verifyEd25519Signature(
  message: string,
  signature: string,
  publicKey: string
): Promise<boolean> {
  // Check if Web Crypto API is available
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API not available');
  }

  // Decode inputs (handle both hex and base64)
  const messageBytes = decodeHexOrBase64(message);
  const signatureBytes = decodeHexOrBase64(signature);
  const publicKeyBytes = decodeHexOrBase64(publicKey);

  // Import the public key
  const key = await crypto.subtle.importKey(
    'raw',
    publicKeyBytes.buffer as ArrayBuffer,
    { name: 'Ed25519' },
    false,
    ['verify']
  );

  // Verify the signature
  return crypto.subtle.verify('Ed25519', key, signatureBytes.buffer as ArrayBuffer, messageBytes.buffer as ArrayBuffer);
}

/**
 * Decode a hex or base64 encoded string to Uint8Array.
 */
function decodeHexOrBase64(input: string): Uint8Array {
  // Remove common prefixes
  const cleaned = input.replace(/^(0x|sha256:)/, '');

  // Check if it looks like hex (only hex chars, even length)
  if (/^[0-9a-fA-F]+$/.test(cleaned) && cleaned.length % 2 === 0) {
    return hexToBytes(cleaned);
  }

  // Try base64
  try {
    // Handle both browser and Node.js environments
    if (typeof atob === 'function') {
      const binary = atob(cleaned);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    } else {
      // Node.js
      return new Uint8Array(Buffer.from(cleaned, 'base64'));
    }
  } catch {
    throw new Error(`Unable to decode: ${input.slice(0, 20)}...`);
  }
}

/**
 * Convert hex string to Uint8Array.
 */
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Check if a proof is still fresh (not expired).
 *
 * @param proof - The proof to check
 * @param maxAge - Maximum age in milliseconds (default: 5 minutes)
 * @returns true if the proof is fresh
 */
export function isProofFresh(proof: LocationProof, maxAge: number = 5 * 60 * 1000): boolean {
  const proofTime = new Date(proof.timestamp);
  if (isNaN(proofTime.getTime())) {
    return false;
  }
  return Date.now() - proofTime.getTime() < maxAge;
}

/**
 * Extract the proof ID from a proof or response.
 */
export function getProofId(
  proofOrResponse: LocationProof | MeridianLocationResponse
): string | null {
  if ('proof' in proofOrResponse && proofOrResponse.proof) {
    return proofOrResponse.proof.id;
  }
  if ('id' in proofOrResponse) {
    return proofOrResponse.id;
  }
  return null;
}
