# QuantumGuard AI v0.3 — PQ experiments and limitations

## Local setup
Install Node.js LTS, npm, and Ollama as documented in `FIRST_STEPS_WINDOWS.md`. After installing dependencies, run `npm run compile`, `npm test`, `npm run build:web`. Launch through `Start-QuantumGuard.cmd`. **v0.3 is packaged source, not a security-audited release**.

## Six-minute visual demo
1. Import test credentials using the dashboard file picker; verify chain and 250 DEMO vault.
2. Run one ordinary AI payment and prompt-injection/unauthorized recipient block.
3. Use the PQ Key Vault to show current key, consumed keys and remaining reserve.
4. Download an encrypted backup and restore it via password using the UI. Do not show or reveal the password or seed file while recording.
5. Run the read-only classical compromise exercise. Explain simulated owner-address eth_call is an authorization boundary test, **not quantum key cracking**.
6. Show PQ-gated policy change, key rotation, and the cryptography benchmark. Export the session JSON for the report.

## Test design
The compromise panel tests: missing PQ authorization rejected even when caller address is owner; reused pre-rotation PQ key rejected (after at least one real rotation); correctly signed current PQ policy accepted in read-only simulation; PQ recovery independently succeeds via read-only simulation without ECDSA owner signature. Before live policy update, copy encrypted backup safely.

## Security limitations
- ToyWots is a custom WOTS-like construction **not NIST-standard or audited**. It is unsuitable for real funds.
- UI benchmark measures offchain browser time; ML-DSA-44's 2420-byte signature is a FIPS 204 reference, not implemented.
- Merely protecting policy edits with a PQ-style signature does not make agent payments or Ethereum itself post-quantum secure.
- Security depends on physically retaining the next one-time PQ seed and never reusing signing material. A credential backup may contain previously consumed seeds—**verify chain state before use**.
- The local impersonation demo does not change network state. An actual classical-key compromise is not performed.
- The browser holds demo agent secrets in memory; the browser environment must be treated as untrusted for production assets.

Reference: NIST FIPS 204: https://nvlpubs.nist.gov/nistpubs/fips/NIST.FIPS.204.pdf
