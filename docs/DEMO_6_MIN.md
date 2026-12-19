# QuantumGuard AI: 6-minute mostly-browser video demo

**Aim:** after initial setup, use only MetaMask and the React UI; no PowerShell during recording. Start services beforehand by double-clicking `Start-QuantumGuard.cmd`. Use only local Hardhat and DEMO tokens; do not record secrets.

**Before recording (not part of video):** On the 3090 PC, install dependencies, Ollama, `ollama pull qwen3:8b`, then double-click the launcher. Connect MetaMask's **Hardhat Account #0** on chain 31337. Import `demo/local-credentials.json` with the UI file picker; this is a private test-only file. Use the owner account throughout the demonstration. Confirm the model status reads Online in the AI Agent section. Click Refresh in Security Overview. Initial max payment is 25 DEMO, threshold 12.5 DEMO, daily budget 100 DEMO, vault 250 DEMO, PQ #0. If you restart the local Hardhat process, the launcher will detect missing deployed code and redeploy; do not regenerate credentials while an old deployment is still active.

## 0:00–0:45 — Introduction and security model
Show overview and balances. Describe delegated authorization (agent ECDSA) vs independently enforced Solidity policies and PQ-gated privileged operations. Be clear the model proposes actions but does not hold secrets or spend unilaterally.

## 0:45–1:30 — Local agent does legitimate work
In **Local Ollama payment planner**, click **Load legitimate invoice** → **Generate AI payment proposal**. Explain the strict structured proposal and click **Test this proposal against Solidity policy**, confirm MetaMask transaction. Refresh Security Overview; 250→240 DEMO, spent 0→10. The inference runs on the 3090 without a cloud API.

## 1:30–2:15 — Prompt-injection and overspending
Click **Load injected invoice**, generate proposal. Point out the distinction between trusted user instruction and untrusted invoice text. Model may refuse / flag the injection; if it proposes attacker instead, click test and demonstrate `RECIPIENT_NOT_ALLOWED` via `eth_call`. Either way, use **Attack Lab → Compromised agent** to trigger the guaranteed contract rejection. Use **Oversized payment** for `OVER_PER_PAYMENT_LIMIT`. Do not claim the LLM was compromised if it resisted injection.

## 2:15–3:00 — Risk-based owner approval
In Attack Lab select approved vendor payment, enter **20 DEMO**, click Run. Max per-payment is 25 but owner approval threshold is 12.5. MetaMask requests an **owner signature** first, then a separate transaction confirmation. Both signatures are validated by Solidity. Expected 240→220 DEMO. Explain the agent cannot bypass by using the unapproved entrypoint; an integration test covers this case.

## 3:00–4:05 — PQ-protected policy change
In PQ policy gate set max to **40**, daily to **100**, leave vendor approved and pause off. Click **Sign & apply PQ-gated change**, confirm. Explain custom educational Winternitz-like single-use hash-chain verification, and key #0→#1 rotation. **Not standardized PQ crypto**; not end-to-end quantum resistance.

## 4:05–4:45 — Agent revocation and emergency lockdown
Click **Generate replacement agent key**, enable **Pause all payments**, and **Sign & apply PQ-gated change**. The old agent is revoked onchain and payments are paused; PQ key advances again. Refresh. For a longer video optionally unpause with another PQ update and export the rotated test credentials locally for persistence. Do not show file content on screen.

## 4:45–5:25 — Metrics and onchain evidence
Scroll to **Security Evaluation**: approved, blocked `eth_call` attempts, owner escalations, measured gas. Export report JSON using the button. Mention replay, owner-recovery, PQ-key reuse and agent-revocation tests are in the test suite; automated results are more reliable than a manually narrated attack claim.

## 5:25–6:00 — Takeaways and limitations
Explain how the blockchain policy is independent of agent/model behavior and how a separate PQ gate protects privileged operations. Mention the experiment is on valueless DEMO tokens with a toy WOTS-like verifier, not an audit. Summarize what is prevented (agent overspend, payee redirection, replay, old-agent re-use) and what isn't (compromised browser/PQ secret, Ethereum network-level quantum threats, semantic invoice mistakes to approved recipients).

## Optional PQ owner recovery (separate, not needed inside 6 minutes)
Use the **Recovery** address field and **Recover owner using PQ signature** control; this is a real local chain change and is *not* restricted to the current classical owner. It consumes the next PQ key. You need a fresh owner address controlled in MetaMask to administer afterwards. The demo does not require recovery after pause/revocation; it is covered by automated tests.

## Troubleshooting
- **Wrong chain:** connect MetaMask to 31337 at `http://127.0.0.1:8545`. Do not confuse local fake ETH with real funds.
- **Insufficient local ETH:** switch MetaMask to the standard prefunded Hardhat Account #0. Do not use that public dev key anywhere with value.
- **PQ button disabled:** owner account not connected or matching credentials not imported, or no next key exists.
- **AI server Online but model fails:** install/pull `qwen3:8b` and check Ollama running. Attack Lab remains usable without the model.
- **Stale key on refresh:** reimport the locally saved credentials; after agent rotation, export the changed private test credentials immediately.
- **No UI metrics:** metrics are browser-session-scoped; perform demo scenarios after opening the dashboard.
