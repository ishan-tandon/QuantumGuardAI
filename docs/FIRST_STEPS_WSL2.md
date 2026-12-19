# QuantumGuard AI v0.3 — WSL2 Ubuntu / RTX 3090 setup

This edition runs Hardhat, the Node.js agent, Vite, and Ollama **inside one Ubuntu WSL2 distribution** on your RTX 3090 PC. Use your Windows Chrome/Edge browser with MetaMask to control the UI. No Python is required.

## Prerequisites (one-time)

1. On Windows, update WSL: `wsl --update`. Open your Ubuntu distribution and work inside its Linux home folder, e.g. `~/projects/QuantumGuard-AI`, **not** `/mnt/c/...` (better file performance and Linux permissions).
2. Install Linux Node.js **22 LTS** (or a supported newer stable LTS) within Ubuntu using `nvm`. Example after installing nvm from its official instructions: `nvm install 22 && nvm use 22`. Confirm `node -v` and `npm -v`. Do **not** rely on your Windows Node installation or use prerelease Node 27.
3. Verify the WSL GPU connection with `nvidia-smi` inside Ubuntu. NVIDIA's driver should be installed on **Windows** with WSL GPU support; do **not** install a separate Linux NVIDIA display driver inside WSL. If `nvidia-smi` is missing, try `/usr/lib/wsl/lib/nvidia-smi`. GPU support is optional for Hardhat, but useful for the local model.
4. Install **Ollama inside WSL Ubuntu**, following https://ollama.com/download/linux. Start Ollama inside Ubuntu (`ollama serve` in its own WSL terminal if it is not installed as an active service). Then `ollama pull qwen3:8b`. Verify `ollama list` contains `qwen3:8b`. All inference should remain local.
5. Extract the project ZIP inside Ubuntu, not on a Windows-mounted directory. Avoid copying an existing Windows `node_modules` into Ubuntu: native npm dependencies may be incompatible. Install fresh Linux dependencies below.

## One-time install & tests

From the project root inside Ubuntu:

```bash
node -v
npm install
npm --prefix frontend install
npm run compile
npm test
npm run build:web
```

If the npm audit output flags dependencies, **do not** blindly run `npm audit fix --force`; review the precise advisories before deployment. The v0.3 package has not been validated by a full npm install in the packaging environment.

## Start the whole demo (one terminal)

```bash
./Start-QuantumGuard.sh
```

If executable permission was lost while extracting, run `bash Start-QuantumGuard.sh` instead. On the first run the launcher generates fresh **local-only** demo credentials, starts a Hardhat local node if none exists, deploys the test contracts, starts the Node/Ollama API, and runs Vite. Leave this terminal open for the session. If Ollama is not running or the model is missing, the UI and contract Attack Lab remain available but AI proposals will fail until you start/pull the model.

Use your **Windows browser** to open **http://127.0.0.1:5173**; WSL may or may not open it automatically. WSL2 normally forwards localhost services into Windows. If the browser cannot connect, confirm `curl http://127.0.0.1:5173` works in Ubuntu and check WSL networking/firewall settings. Do not expose the local signing API publicly or change Vite/Ollama to `0.0.0.0` without security review.

In Windows MetaMask add/select **Hardhat Local** (RPC `http://127.0.0.1:8545`, chain ID **31337**, token **ETH**). Import the Hardhat **development-only owner account** for privileged actions; it is intentionally insecure and must never hold real assets. Connect the website to that account. From the QuantumGuard UI use the credentials picker to open **`demo/local-credentials.json`** from Ubuntu. In a Windows file picker, WSL files are accessible at **`\\wsl.localhost\Ubuntu\home\<linux-username>\projects\QuantumGuard-AI\demo\local-credentials.json`** (replace Ubuntu/distribution, username and path). Alternatively, copy just this demo file to a temporary private Windows folder for import; never upload it to GitHub or paste its contents into chat.

All demonstrations, attack scenarios, policy changes, PQ key backup, and metric exports are then performed through the UI and MetaMask. **No further terminal interaction is required during the video.**

## Important behavior on restart

Hardhat local node is ephemeral: stopping/restarting it loses onchain state. The launcher detects whether saved public deployment addresses still contain bytecode and redeploys if necessary. It may preserve existing local demo credentials between restarts. **Only generate new demo credentials when deliberately starting a fresh test environment**; never overwrite credentials for a wallet with live PQ commitments. Do not point the one-command demo at a real-funds RPC.

## Troubleshooting

- `EADDRINUSE :8545`: another Hardhat process already owns the port. The launcher can reuse a correctly identified Hardhat node; avoid starting a second one.
- `nvidia-smi` works but Ollama uses CPU: check `ollama ps`, WSL NVIDIA Windows-driver support, and Ollama installation logs. No CUDA toolkit is needed solely to run Ollama.
- Browser loads but MetaMask says wrong chain: select 31337 for the site; make sure Windows `127.0.0.1:8545` accesses the WSL node.
- MetaMask shows 0 ETH: use a known prefunded Hardhat local account, not a real Sepolia wallet; don't use a public Hardhat key on any real network.
- PQ button disabled: connect the actual owner account and import matching local demo credentials into the UI.
- Model not detected: in Ubuntu confirm `curl http://127.0.0.1:11434/api/tags`, `ollama list`, and that model `qwen3:8b` is available.

**Security scope:** This is an educational prototype with a custom one-time hash-based signature scheme, not an audited or standardized PQ wallet. The classical routine-payment path and Ethereum transaction layer are not quantum-resistant.
