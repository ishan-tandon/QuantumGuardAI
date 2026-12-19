# QuantumGuard AI v0.2 — architecture

```mermaid
flowchart TD
    Human[Human operator - MetaMask] --> UI[React browser UI]
    Invoice[Untrusted invoice / injected text] --> Planner[Local Ollama Qwen3 8B]
    UI -->|Trusted user instructions| Planner
    Planner -->|Structured JSON proposal only| UI
    BrowserKey[Imported test-only agent signing key] -->|Agent signs exact digest in browser| UI
    UI --> Relay[MetaMask relay transaction]
    Human -->|Separate approval signature if amount > half max| Relay
    Relay --> Wallet[QuantumGuardWallet.sol]
    Wallet --> Check{Agent signature, recipient, cap, daily limit, nonce, deadline, pause, human approval}
    Check -->|Allowed| Token[Valueless DEMO token transfer]
    Check -->|Denied| Blocked[Solidity revert or eth_call rejection]
    PQSeed[Imported one-time PQ seed - browser only] -->|Sign protected update| Admin[PQ policy gate and key rotation]
    Human -->|Owner EOA for policy update| Admin
    Admin --> Wallet
    PQSeed -->|Signature for owner recovery| Recovery[Independent PQ owner recovery]
    Recovery --> Wallet
    Wallet --> Events[Blockchain events / gas]
    UI --> Metrics[Browser session evaluation and JSON export]
```

## Trust boundaries

- **Local LLM:** understands invoices and trusted user requests; its JSON is UNTRUSTED. It cannot fetch keys, sign payments, call arbitrary contracts, or lift policy restrictions. The Node HTTP server only runs on loopback and only exposes proposal/health endpoints, and never sends imported credential material to Ollama.
- **Browser demo:** holds a *test-only* agent ECDSA private key and PQ seeds in React memory after local file-picker import. This is educational, not secure key custody; an XSS or compromised extension could steal them.
- **Smart contract:** verifies agent authorization, owner approval for high-risk transfers, replay/expiry/allowlist/budget policy, and a custom PQ-style gate on privileged operations. It is the independent security boundary for actual test-token transfers.
- **Human approval:** triggered when amount > `maxPerPayment/2` and implemented with a second owner ECDSA signature bound to the exact payment. The owner cannot bypass PQ required for modifying limits or revoking agents.
- **Recovery:** an emergency PQ-only pathway changes the owner; unlike normal policy changes it does not require the prior owner signature. Secure private PQ seed storage is essential.
- **Onchain deployment:** local Hardhat for class demo; Sepolia optionally. No real funds, no certified post-quantum system, no production guarantees.

## Threat-driven features

| Feature | Enforced where | Evidence |
|---|---|---|
| Low-risk automatic delegated payment | Contract | Tests + UI transaction |
| Human approval above threshold | Contract; separate owner signature | High-risk bypass test |
| Prompt-injected invoice | LLM proposal -> independent contract | UI injection scenario / rejection |
| Per-payment/daily caps, allowlisted recipient | Contract | EVM tests + attack lab |
| Emergency pause + agent rotation | PQ-gated contract policy | Explicit revocation test |
| PQ-only owner recovery | Contract | PQ recovery integration test |
| Key reuse prevention | PQ key commitment + nonce rotation | Replay tests |
| Metrics export | Browser session | Session JSON download |

## Important limitation

No onchain app can make Ethereum consensus post-quantum safe. `ToyWots.sol` is a non-standard Winternitz-like educational scheme, not a certified crypto library. This is **not** a secure smart-account product and must never custody real funds.
