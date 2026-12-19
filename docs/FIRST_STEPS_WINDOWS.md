# Windows / RTX 3090: minimal-terminal setup

## First time on new PC (one-time installation)

1. Extract the ZIP. Do not move the previous machine's `artifacts`, `node_modules`, or `frontend/dist` directories. If transferring an existing PQ key chain, copy your own `demo/local-credentials.json` separately and privately; **do not** put that file in GitHub. If starting new, let the launcher create a new local test-only file.
2. Install a stable supported Node.js LTS (Node 22+), Git, VS Code, MetaMask, and [Ollama](https://ollama.com/download). An RTX 3090 is more than adequate for `qwen3:8b`; confirm that Ollama can see your GPU.
3. In the project root, run once in PowerShell:

   ```powershell
   npm install
   npm --prefix frontend install
   npm run compile
   npm test
   ollama pull qwen3:8b
   ```

   `npm test` starts its own Hardhat node. Run it only when no other Hardhat process is listening on port 8545.
4. **Every subsequent demo:** double-click `Start-QuantumGuard.cmd`. It creates demo keys if missing, starts or detects a Hardhat node, deploys if contracts are missing, starts the local agent API and Vite UI, and opens `http://127.0.0.1:5173`. Keep the launcher window open. It does not install Ollama or pull the model automatically.
5. In MetaMask choose **Hardhat Local**: RPC `http://127.0.0.1:8545`, chain `31337`, ETH. Import the publicly known *Hardhat Account #0* only for this testnet. It is normally the owner. In the browser connect MetaMask; import the *private* file `demo/local-credentials.json` with the browser file-picker (the file remains in browser memory, not posted to the agent backend).

## UI controls available during the video

| Browser UI | Action |
|---|---|
| Overview | Read vault amount, current risk policy, PQ key #, daily usage. |
| Attack Lab | Select safe, oversized, attacker payment; custom amount and contract rejection reason. |
| AI Agent | Load legitimate/injected/overspend example, ask local Ollama, review proposed structured action, optionally test it on Solidity. |
| PQ Policy | Change limits, allowlist, pause, key rotation with MetaMask confirmation. |
| Agent Rotation | Generate replacement demo key, apply PQ-gated change to revoke old agent; export updated private credentials. |
| PQ Recovery | Enter new owner address, consume PQ key to recover without old classical owner signature. |
| Funding | Mint valueless DEMO and transfer to vault. |
| Evaluation | Count allowed/blocked/escalated/error outcomes, measured gas, export JSON results. |
| Audit Trail | Read session events and transaction hashes. |

**Owner approval rule:** amount > half the current max per-payment amount requires owner ECDSA signature of the precise payment. The contract enforces the rule on BOTH execution paths. Use the owner MetaMask account if you want to show a high-risk legitimate payment.

## Migration notes

- Copy the source ZIP, not `node_modules`; npm install on the destination PC.
- Local chain storage does not move with the folder: fresh local node = fresh vault, fresh initial policy, PQ nonce 0.
- Do not regenerate keys against an existing deployment. On a fresh local chain, you may start fresh with newly generated keys or reuse the original file (but it may not have the rotated agent's current signer).
- `Start-QuantumGuard.cmd` is for local Hardhat only. **Do not use it to deploy to Sepolia**; the Sepolia deployment requires a separate `.env` and test-only credentials.
- No PowerShell is necessary in the recorded demo if you prelaunch the local services and use the browser controls.
