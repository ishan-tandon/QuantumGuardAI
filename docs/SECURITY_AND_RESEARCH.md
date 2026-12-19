# Security model and research plan

## Research question

Can independent onchain agent-payment policies and a separate one-time hash-based authorization gate protect privileged treasury changes when an agent signing key — or even the classical owner's key — is compromised, without making normal micropayments prohibitively expensive?

## What is protected, and what is NOT

| Threat | Intended outcome | Caveat |
|---|---|---|
| Agent attempts to pay unapproved recipient | `RECIPIENT_NOT_ALLOWED` | Onchain recipient whitelist, no generic arbitrary calldata. |
| Agent exceeds payment cap | `OVER_PER_PAYMENT_LIMIT` | Daily budget additionally enforced. |
| Agent replays an old signed authorization | `BAD_PAYMENT_NONCE` | Monotonic sequential nonce scoped to wallet; chain ID and contract bound in digest. |
| Agent submits expired permission | `PAYMENT_EXPIRED` | Requires timestamps provided by chain. |
| Classical owner wants to raise budget without PQ key | `INVALID_PQ_SIGNATURE` | Owner key by itself cannot modify spending policy. |
| Attacker replays previously accepted PQ signature | `BAD_NEXT_PQ_KEY` or invalid commitment | Atomic key rotation + PQ nonce. |
| Classical owner key inaccessible | PQ-authorized `recoverOwner` | Recovery signature is powerful; secure PQ seed management is critical. |
| Browser/device/PQ seed compromise | **NOT PROTECTED** | This is not an audited key manager. |
| Hypothetical quantum attacker forges ECDSA agent authorization | Can produce agent-approved payments subject to policy | This is NOT full quantum-safe delegated auth. |
| Quantum attack on Ethereum network itself | **NOT PROTECTED** | Requires network upgrades; no onchain app can guarantee full-chain PQ security. |

## Hash-chain prototype details

- Each public key consists of a 32-byte commitment to 67 chain endpoints.
- A message is 32 bytes (digest), converted into 64 hexadecimal nibbles, plus a three-nibble Winternitz-style checksum.
- A one-time signing key derives 67 secret chain starts from a 32-byte seed, using index- and domain-separated Keccak hashing.
- For a message digit `d` in `0..15`, the signature is chain step `d`; verification hashes from step `d` through step `14` and recomputes the committed endpoints.
- The maximum checksum is `64 × 15 = 960`, which fits three hexadecimal digits.
- Onchain signature bytes: **67 × 32 = 2,144 bytes**, excluding ABI encoding overhead.
- Security is informal. This algorithm is **not WOTS+, XMSS or standardized SLH-DSA**. Its quantum resistance is NOT established by NIST certification, a reduction, or external audit.
- One-time keys must never sign two distinct messages. `pqNonce` and key rotation reduce accidental replay at contract level, but do not substitute for safe seed storage or formal cryptographic security.

## Empirical tests to include in report

1. Valid / invalid payments (approved vendor, unauthorized vendor, >per-tx cap, >daily cap, paused wallet).
2. ECDSA agent forged signature rejection; expiry; payment nonce replay; chain / wallet separation.
3. Invalid PQ signature, altered signed payload, stale signature after key rotation.
4. Owner key compromise simulation: owner ECDSA action fails without PQ; PQ-only owner recovery succeeds.
5. Measure transaction gas and calldata size. Compare:
   - ECDSA + onchain policy for regular payments.
   - Owner action lacking PQ proof (rejected).
   - Owner policy update with PQ signature + key rotation.
6. Time browser-side WOTS signing and commitment creation for a few random seeds; record median across several runs.

## Limitations and extensions

- **Do not claim production quantum security.** Formalize and replace custom signature with a vetted standard, and eventually consider EIP-based native account abstraction as it becomes available.
- For serious protection, protect ECDSA recovery, token permit / allowance paths, and any contract upgrade hooks. In this prototype there is no upgradeability or unrestricted withdraw function.
- Standard ERC-20 tokens can have malicious callbacks or unexpected transfer behavior; the demo uses a deliberately simple test token. The nonReentrant modifier and state-before-external-call ordering are only partial defenses.
- Expand integration tests to daily-window rollover, multiple recipient updates, policy pause transitions, and full E2E UI automation before presenting broader reliability claims.
- Compare against real commercial tools by feature and verified benchmark; do not claim a previously unimplemented market gap without external evidence.

## Contemporary background sources (reviewed December 2026)

- Ethereum post-quantum transition: https://pq.ethereum.org/transition/
- Ethereum warning about legacy ECDSA authorization paths: https://pq.ethereum.org/for-you/
- Ethereum PQAI research: https://blog.ethereum.org/en/2026/12/08/pqai-2
- NIST FIPS 205: https://csrc.nist.gov/pubs/fips/205/final
- Hardhat 3: https://hardhat.org/docs/getting-started
