# @meridian_iq/client

Official JavaScript/TypeScript SDK for **Meridian_IQ** — Physics-based geolocation with cryptographic proofs.

[![npm version](https://img.shields.io/npm/v/@meridian_iq/client)](https://www.npmjs.com/package/@meridian_iq/client)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Status: Beta](https://img.shields.io/badge/Status-Beta-orange.svg)](https://meridian-iq.com/beta)

> **Sub-10km accuracy demonstrated.** Physics-based geolocation without GPS. Currently in beta — [join the program](https://meridian-iq.com/beta).

## What is Meridian_IQ?

Meridian_IQ determines user location using network latency measurements to globally distributed anchors. Unlike IP geolocation databases, it uses **physics-based trilateration** — measuring the speed of light through fiber to calculate position.

**Key features:**
- **No GPS required** — Works on any device with network access
- **VPN/proxy detection** — Identifies obfuscated connections
- **Cryptographic proofs** — Tamper-evident attestations via Ed25519 signatures
- **Precision tiers** — From city-level (<25km) to country-level accuracy

## Beta Accuracy (Verified Results)

| Condition | Accuracy | Confidence |
|-----------|----------|------------|
| **Optimal** | **<10 km** | Sub-city precision achieved |
| **Typical** | 15-25 km | City-level |
| **Adverse network** | 100-600 km | VPN/congestion detected, graceful degradation |

- **75% of requests** achieve sub-25km (CITY tier) accuracy
- **25% of requests** achieve sub-10km precision
- Results improve with network stability and anchor geometry

*We're honest about what works and what doesn't. When confidence is low, we tell you.*

## Installation

```bash
npm install @meridian_iq/client
```

```bash
yarn add @meridian_iq/client
```

```bash
pnpm add @meridian_iq/client
```

## Quick Start

```typescript
import { Meridian_IQ } from '@meridian_iq/client';

const miq = new Meridian_IQ({ apiKey: 'miq_live_xxx' });

// Get location
const result = await miq.locate();
console.log(result.context.nearest_city); // "Denver"
console.log(result.confidence.tier);       // "CITY"
```

## API Reference

### Initialization

```typescript
const miq = new Meridian_IQ({
  apiKey: 'miq_live_xxx',      // Required: Your API key
  baseUrl: 'https://...',      // Optional: Custom API endpoint
  timeout: 30000,              // Optional: Request timeout (ms)
  retries: 3,                  // Optional: Retry attempts
  debug: false,                // Optional: Enable debug logging
});
```

### Methods

#### `locate(options?)`

Get the current location based on network measurements.

```typescript
// Basic locate
const location = await miq.locate();

// With cryptographic proof
const verified = await miq.locate({ include_proof: true });

// With custom timeout
const quick = await miq.locate({ timeout: 10000 });
```

**Returns:** `MeridianLocationResponse`

```typescript
{
  success: true,
  location: {
    latitude: 39.7392,
    longitude: -104.9903,
    error_radius_km: 15
  },
  confidence: {
    tier: "CITY",          // CITY | METRO | REGION | STATE | COUNTRY | ABSTAIN
    score: 87,             // 0-100
    attested: true
  },
  context: {
    nearest_city: "Denver",
    region: "Colorado",
    timezone: "America/Denver",
    isp: "Comcast Cable"
  },
  proof: {                 // Only if include_proof: true
    id: "proof_xxx",
    hash: "sha256:...",
    signature: "...",
    timestamp: "2024-01-15T..."
  }
}
```

#### `verify(latitude, longitude, options?)`

Verify whether a claimed location matches network measurements.

```typescript
const check = await miq.verify(40.7128, -74.0060);

if (check.match) {
  console.log(`Verified with ${check.confidence * 100}% confidence`);
} else {
  console.log(`Mismatch: ${check.distance_km} km away`);
}
```

#### `probe()`

Get raw RTT measurements from anchors (for debugging).

```typescript
const { anchors } = await miq.probe();
anchors.forEach(a => console.log(`${a.region}: ${a.rtt_ms}ms`));
```

#### `getAnchors()`

List available measurement anchors.

```typescript
const { anchors } = await miq.getAnchors();
// [{ id: 'us-east-1', region: 'Virginia', status: 'online' }, ...]
```

#### `health()`

Check API health status.

```typescript
const { status, version } = await miq.health();
```

## Precision Tiers

| Tier | Error Radius | Use Case |
|------|--------------|----------|
| `CITY` | <25 km | City-level verification, fraud detection |
| `METRO` | <100 km | Metropolitan area, regional pricing |
| `REGION` | <300 km | Time zone, regional content |
| `STATE` | <500 km | State/province level features |
| `COUNTRY` | <1000 km | Country-level restrictions |
| `ABSTAIN` | — | Insufficient confidence, don't use |

## Helper Functions

### Tier Checks

```typescript
import {
  isCityLevel,
  isMetroLevel,
  meetsMinimumTier,
  assertMinimumTier
} from '@meridian_iq/client';

// Check specific tiers
if (isCityLevel(result)) {
  // High precision available
}

// Check minimum tier
if (meetsMinimumTier(result, 'METRO')) {
  // At least metro-level precision
}

// Assert or throw
try {
  assertMinimumTier(result, 'CITY');
} catch (e) {
  // LowConfidenceError
}
```

### Utilities

```typescript
import {
  formatLocation,
  distanceKm,
  isWithinRadius,
  isObfuscated,
  isUsable
} from '@meridian_iq/client';

// Format for display
formatLocation(result); // "Denver, Colorado (CITY precision, 87% confidence)"

// Calculate distance
distanceKm(39.7, -105.0, 40.7, -74.0); // 2622.5 km

// Check if claimed location is within error radius
isWithinRadius(result, claimedLat, claimedLon);

// Check for VPN/proxy
if (isObfuscated(result)) {
  console.log('VPN or proxy detected');
}

// Check if result is usable
if (isUsable(result)) {
  // Not ABSTAIN and success: true
}
```

## Proof Verification

Verify proofs client-side without contacting the API:

```typescript
import { verifyProof, verifyLocationProof, isProofFresh } from '@meridian_iq/client';

const result = await miq.locate({ include_proof: true });

// Verify the proof
const verification = await verifyLocationProof(result);
if (verification.valid) {
  console.log('Cryptographically verified');
}

// Check freshness
if (isProofFresh(result.proof, 60000)) { // 60 second max age
  console.log('Proof is fresh');
}
```

## Error Handling

```typescript
import {
  MeridianError,
  AuthenticationError,
  RateLimitError,
  LowConfidenceError,
  isMeridianError,
  isRetryable
} from '@meridian_iq/client';

try {
  const result = await miq.locate();
} catch (error) {
  if (error instanceof RateLimitError) {
    // Wait and retry
    await sleep(error.retryAfter);
  } else if (error instanceof AuthenticationError) {
    // Invalid API key
  } else if (error instanceof LowConfidenceError) {
    // Could not determine location with confidence
  } else if (isMeridianError(error) && isRetryable(error)) {
    // Generic retryable error
  }
}
```

## Browser Usage

The SDK works in browsers with the Fetch API:

```html
<script type="module">
  import { Meridian_IQ } from 'https://unpkg.com/@meridian_iq/client';

  const miq = new Meridian_IQ({ apiKey: 'miq_live_xxx' });
  const location = await miq.locate();
</script>
```

## TypeScript

Full TypeScript support with exported types:

```typescript
import type {
  MeridianLocationResponse,
  PrecisionTier,
  LocationProof,
  MeridianConfig,
  VerifyResult
} from '@meridian_iq/client';
```

## How It Works

Meridian_IQ uses the **physics of light** to determine location — no GPS, no IP databases.

### The Science

Light travels through fiber at ~200,000 km/s. When you ping a server in Virginia and one in Tokyo, the round-trip times encode your position. But raw RTT is noisy — routing, congestion, and processing delays corrupt the signal.

**We solve this with:**

1. **Time Difference of Arrival (TDoA)** — Instead of using absolute RTT (which includes unknown client-side delays), we use *differences* between anchor pairs. This cancels common-mode bias automatically.

2. **Physics-Constrained Solving** — Any measurement implying faster-than-light travel is impossible. We reject it. Any location estimate requiring you to teleport since your last request is impossible. We flag it.

3. **Evolutionary Calibration** — We don't assume a fixed "speed of light in fiber." Instead, we learn the effective propagation speed for each route — accounting for routing topology, peering agreements, and backbone architecture.

4. **Geometric Dilution of Precision (GDOP)** — Four anchors in a line give you a line, not a point. We score anchor geometry and only report high confidence when the math supports it.

5. **Cryptographic Attestation** — Every measurement is signed with Ed25519. You can verify proofs client-side without trusting our API.

### The Result

Traditional IP geolocation: ~50-200km accuracy, easily spoofed.

**Meridian_IQ: <10km demonstrated, cryptographically attested, VPN-detectable.**

```
Your location isn't where your IP says you are.
It's where physics proves you must be.
```

## Pricing

| Tier | Price | Requests/mo | Precision |
|------|-------|-------------|-----------|
| Dev | Free | 1,000 | City only |
| Pro | $99/mo | 500,000 | Full |
| Business | $499/mo | 5,000,000 | Full + SLA |
| Enterprise | Custom | Unlimited | Full + Support |

## Beta Program

We're seeking partners to validate Meridian_IQ across diverse conditions:

- **Geographic diversity** — Different regions, ISPs, network topologies
- **Use cases** — Fraud detection, compliance, content delivery, gaming
- **Edge cases** — Mobile networks, satellite internet, enterprise proxies

**Beta partners receive:**
- Early API access
- Direct engineering support
- Input on roadmap priorities
- Extended free tier

**[Join the Beta →](https://meridian-iq.com/beta)**

## Links

- [Documentation](https://docs.meridian-iq.com)
- [Dashboard](https://meridian-iq.com/console)
- [API Reference](https://docs.meridian-iq.com/api)
- [GitHub](https://github.com/Aeonica-Labs/Meridian_IQ-js)

## Part of the Aeonica Labs Platform

Meridian_IQ joins the Aeonica verification stack:

| Package | Proves |
|---------|--------|
| `aeonica-memory` | **What** — Governed AI memory |
| `nebula-proof-kit` | **Validity** — Cryptographic proofs |
| `nebula-reconstruction-kit` | **Recoverability** — Backup integrity |
| **`@meridian_iq/client`** | **Where** — Location attestation |

## License

MIT © [Aeonica Labs](https://aeonica.com)
