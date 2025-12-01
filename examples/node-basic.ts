/**
 * Meridian_IQ Node.js Example
 *
 * Basic usage of the Meridian_IQ SDK in a Node.js environment.
 *
 * Run with:
 *   npx ts-node examples/node-basic.ts
 */

import {
  Meridian_IQ,
  isCityLevel,
  meetsMinimumTier,
  formatLocation,
  verifyLocationProof,
  MeridianError,
  RateLimitError,
} from '@meridian_iq/client';

async function main() {
  // Initialize the client
  const miq = new Meridian_IQ({
    apiKey: process.env.MERIDIAN_IQ_API_KEY || 'miq_test_xxx',
    // baseUrl: 'http://localhost:3000', // For local development
  });

  console.log('Meridian_IQ SDK Example\n');

  try {
    // -------------------------------------------------
    // Example 1: Basic location
    // -------------------------------------------------
    console.log('1. Getting location...');
    const location = await miq.locate();

    console.log(`   Location: ${formatLocation(location)}`);
    console.log(`   Coordinates: ${location.location.latitude}, ${location.location.longitude}`);
    console.log(`   Error radius: ${location.location.error_radius_km} km`);
    console.log();

    // -------------------------------------------------
    // Example 2: Check precision tier
    // -------------------------------------------------
    console.log('2. Checking precision tier...');

    if (isCityLevel(location)) {
      console.log('   ✓ City-level precision achieved (<25km)');
    } else if (meetsMinimumTier(location, 'METRO')) {
      console.log('   ✓ Metro-level precision achieved (<100km)');
    } else if (meetsMinimumTier(location, 'REGION')) {
      console.log('   ~ Regional precision only (<300km)');
    } else {
      console.log('   ✗ Low precision - consider abstaining');
    }
    console.log();

    // -------------------------------------------------
    // Example 3: Location with cryptographic proof
    // -------------------------------------------------
    console.log('3. Getting location with proof...');
    const verifiedLocation = await miq.locate({ include_proof: true });

    if (verifiedLocation.proof) {
      console.log(`   Proof ID: ${verifiedLocation.proof.id}`);
      console.log(`   Hash: ${verifiedLocation.proof.hash.slice(0, 20)}...`);

      // Verify the proof client-side
      const verification = await verifyLocationProof(verifiedLocation);
      console.log(`   Verification: ${verification.valid ? '✓ Valid' : '✗ Invalid'}`);
      if (verification.expired) {
        console.log('   ⚠ Proof has expired');
      }
    }
    console.log();

    // -------------------------------------------------
    // Example 4: Verify a claimed location
    // -------------------------------------------------
    console.log('4. Verifying a claimed location...');
    const claimedLat = 40.7128;
    const claimedLon = -74.006;

    const verification = await miq.verify(claimedLat, claimedLon);

    if (verification.match) {
      console.log(`   ✓ Location verified (${(verification.confidence * 100).toFixed(1)}% confidence)`);
    } else {
      console.log(`   ✗ Location mismatch (distance: ${verification.distance_km.toFixed(1)} km)`);
    }
    console.log();

    // -------------------------------------------------
    // Example 5: Get available anchors
    // -------------------------------------------------
    console.log('5. Listing anchors...');
    const { anchors } = await miq.getAnchors();
    console.log(`   ${anchors.length} anchors available:`);
    anchors.slice(0, 5).forEach((anchor) => {
      console.log(`   - ${anchor.id} (${anchor.region}) [${anchor.status}]`);
    });
    if (anchors.length > 5) {
      console.log(`   ... and ${anchors.length - 5} more`);
    }
    console.log();

    // -------------------------------------------------
    // Example 6: Using helper methods on the client
    // -------------------------------------------------
    console.log('6. Using client helper methods...');

    // These are available directly on the client instance
    if (miq.isCityLevel(location)) {
      console.log('   Client method: isCityLevel() = true');
    }

    try {
      miq.assertMinimumTier(location, 'CITY');
      console.log('   Client method: assertMinimumTier(CITY) passed');
    } catch (e) {
      console.log('   Client method: assertMinimumTier(CITY) failed');
    }

  } catch (error) {
    if (error instanceof RateLimitError) {
      console.error(`Rate limited. Retry after ${error.retryAfter}ms`);
    } else if (error instanceof MeridianError) {
      console.error(`Meridian_IQ error: ${error.code} - ${error.message}`);
      if (error.retryable) {
        console.error('This error is retryable');
      }
    } else {
      throw error;
    }
  }
}

main().catch(console.error);
